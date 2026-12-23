import { prefs, store } from './prefs';

/** Small synthesized effects, and the score. The effects need no files. The music is loaded only when it is first needed. */
export type Track = 'title' | 'red' | 'blue' | 'danger' | 'dark' | 'saved';
const ONCE: ReadonlySet<Track> = new Set(['dark', 'saved']);

/** Water against the quay: slow filtered noise that loops without a seam. Made once, in small bites, before anyone clicks. */
const RATE = 24000, wash = new Float32Array(RATE * 6);
let made = 0, level = 0;
function make(until: number) { for (; made < until; made++) { level = level * 0.985 + (Math.random() * 2 - 1) * 0.015; wash[made] = level * 6 * (0.6 + 0.4 * Math.sin((made / wash.length) * Math.PI * 4)); } }
function prepare() { if (made >= wash.length) return; make(Math.min(wash.length, made + 6000)); setTimeout(prepare, 30); }
setTimeout(prepare, 1500);

let ctx: AudioContext | undefined, master: GainNode | undefined, effects: GainNode | undefined, score: GainNode | undefined, on = store.get('sound') !== 'off', awake = false;
const EFFECTS = 0.46, MUSIC = 0.8;

/** Starting the sound system can take a third of a second, so it happens behind the loading screen. It stays silent until the first click. */
let broken = false;
function build() {
  if (ctx || broken) return;
  try {
    ctx = new AudioContext(); master = ctx.createGain(); effects = ctx.createGain(); score = ctx.createGain();
    effects.gain.value = prefs.effects * EFFECTS; score.gain.value = prefs.music * MUSIC; effects.connect(master); score.connect(master); master.connect(ctx.destination);
    make(wash.length); const loop = wash.slice(), blend = 2000; for (let i = 0; i < blend; i++) { const f = i / blend; loop[i] = loop[i] * f + loop[loop.length - blend + i] * (1 - f); }
    const buf = ctx.createBuffer(1, loop.length - blend, RATE); buf.copyToChannel(loop.subarray(0, loop.length - blend), 0);
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.value = 420; g.gain.value = 0.26; src.connect(low).connect(g).connect(effects); src.start();
  } catch (e) { broken = true; ctx = undefined; console.warn('This device has no sound for us. The game goes on without it.', e); } // a click must never fail because of a sound
}
function ready(): AudioContext | undefined {
  if (!on || !awake) return; build(); if (!ctx) return;
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine', to = freq) {
  const c = ready(); if (!c || !effects) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(effects); o.start(t); o.stop(t + length + 0.05);
}

// ---------------------------------------------------------------- the score
interface Deck { el: HTMLAudioElement; gain: GainNode; stop: number }
const decks = new Map<Track, Deck>();
let wanted: Track | undefined, playing: Track | undefined;

function deck(id: Track): Deck | undefined {
  const c = ready(); if (!c || !score) return; const old = decks.get(id); if (old) return old;
  const el = new Audio(`/music/${id}.m4a`); el.loop = !ONCE.has(id); el.preload = 'auto';
  const gain = c.createGain(); gain.gain.value = 0; c.createMediaElementSource(el).connect(gain).connect(score); // through the mixer: phones ignore the volume of the element itself
  const d = { el, gain, stop: 0 }; decks.set(id, d); el.addEventListener('ended', () => { if (playing === id) { playing = undefined; } }); return d;
}
function follow() {
  if (playing === wanted || !wanted || prefs.music === 0) return; const next = deck(wanted); if (!next || !ctx) return;
  const t = ctx.currentTime, fade = ONCE.has(wanted) ? 1.2 : 3;
  if (playing) { const last = decks.get(playing)!; last.gain.gain.cancelScheduledValues(t); last.gain.gain.setTargetAtTime(0, t, fade / 3); clearTimeout(last.stop); last.stop = window.setTimeout(() => last.el.pause(), fade * 1700); }
  clearTimeout(next.stop); if (ONCE.has(wanted)) next.el.currentTime = 0; next.gain.gain.cancelScheduledValues(t); next.gain.gain.setTargetAtTime(wanted === 'danger' ? 1.3 : 1, t, fade / 3); playing = wanted;
  next.el.play().catch(() => { if (playing === wanted) playing = undefined; }); // no file, or the browser wants another click first
}

/** Browsers allow sound only after the visitor has touched the page. */
const wake = () => { awake = true; ready(); follow(); };
addEventListener('pointerup', wake, { passive: true }); addEventListener('keydown', wake);
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); });

export const sound = {
  prepare() { if (on) build(); },
  get on() { return on; },
  toggle() {
    on = !on; store.set('sound', on ? 'on' : 'off'); if (on) { awake = true; ready(); follow(); }
    if (master && ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.08); } for (const [id, d] of decks) if (!on) d.el.pause(); else if (id === playing) void d.el.play().catch(() => {});
    return on;
  },
  /** Reads the volumes again after a change in the settings. */
  mix() { if (!ctx || !effects || !score) return; effects.gain.setTargetAtTime(prefs.effects * EFFECTS, ctx.currentTime, 0.05); score.gain.setTargetAtTime(prefs.music * MUSIC, ctx.currentTime, 0.05); follow(); },
  /** Asks for a piece of music. Asking again for the same one changes nothing, so this may be called every frame. */
  music(id: Track) { if (id === wanted) return; wanted = id; if (on) follow(); },
  get track() { return playing; },
  tap() { tone(520, 0, 0.07, 0.12, 'triangle', 420); },
  open() { tone(180, 0, 0.5, 0.18, 'sine', 320); tone(640, 0.12, 0.35, 0.05); },
  spread() { tone(110, 0, 0.7, 0.32, 'sawtooth', 62); tone(233, 0.05, 0.4, 0.06, 'square', 180); },
  taken() { [1568, 2093, 1760, 2637].forEach((f, i) => tone(f, i * 0.07, 0.22, 0.09, 'triangle')); tone(150, 0.3, 0.5, 0.16, 'sine', 90); },
  alert() { tone(880, 0, 0.5, 0.16); tone(1318, 0.13, 0.7, 0.12); },
  blocked() { tone(392, 0, 0.18, 0.2, 'triangle'); tone(523, 0.12, 0.2, 0.2, 'triangle'); tone(784, 0.24, 0.5, 0.18, 'triangle'); },
  dark() { for (let i = 0; i < 6; i++) tone(220 - i * 26, i * 0.28, 0.6, 0.22, 'sawtooth', 40); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.13, 0.7, 0.16, 'triangle')); },
};
