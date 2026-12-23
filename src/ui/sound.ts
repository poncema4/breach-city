/** Small synthesized sounds. No audio files to download. */
/** Water against the quay: slow filtered noise that loops without a seam. Made once, in small bites, before anyone clicks. */
const RATE = 24000, wash = new Float32Array(RATE * 6);
let made = 0, level = 0;
function make(until: number) { for (; made < until; made++) { level = level * 0.985 + (Math.random() * 2 - 1) * 0.015; wash[made] = level * 6 * (0.6 + 0.4 * Math.sin((made / wash.length) * Math.PI * 4)); } }
function prepare() { if (made >= wash.length) return; make(Math.min(wash.length, made + 6000)); setTimeout(prepare, 30); }
setTimeout(prepare, 1500);

let ctx: AudioContext | undefined, master: GainNode | undefined, on = localStorage.getItem('breach:sound') !== 'off';

function ready(): AudioContext | undefined {
  if (!on) return;
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.32; master.connect(ctx.destination);
    make(wash.length); const loop = wash.slice(), blend = 2000; for (let i = 0; i < blend; i++) { const f = i / blend; loop[i] = loop[i] * f + loop[loop.length - blend + i] * (1 - f); }
    const buf = ctx.createBuffer(1, loop.length - blend, RATE); buf.copyToChannel(loop.subarray(0, loop.length - blend), 0);
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.value = 420; g.gain.value = 0.32; src.connect(low).connect(g).connect(master); src.start();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine', to = freq) {
  const c = ready(); if (!c || !master) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(master); o.start(t); o.stop(t + length + 0.05);
}

export const sound = {
  get on() { return on; },
  toggle() { on = !on; localStorage.setItem('breach:sound', on ? 'on' : 'off'); if (on) ready(); if (master && ctx) master.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.05); return on; },
  tap() { tone(520, 0, 0.07, 0.12, 'triangle', 420); },
  open() { tone(180, 0, 0.5, 0.18, 'sine', 320); tone(640, 0.12, 0.35, 0.05); },
  spread() { tone(110, 0, 0.7, 0.32, 'sawtooth', 62); tone(233, 0.05, 0.4, 0.06, 'square', 180); },
  taken() { [1568, 2093, 1760, 2637].forEach((f, i) => tone(f, i * 0.07, 0.22, 0.09, 'triangle')); tone(150, 0.3, 0.5, 0.16, 'sine', 90); },
  alert() { tone(880, 0, 0.5, 0.16); tone(1318, 0.13, 0.7, 0.12); },
  blocked() { tone(392, 0, 0.18, 0.2, 'triangle'); tone(523, 0.12, 0.2, 0.2, 'triangle'); tone(784, 0.24, 0.5, 0.18, 'triangle'); },
  dark() { for (let i = 0; i < 6; i++) tone(220 - i * 26, i * 0.28, 0.6, 0.22, 'sawtooth', 40); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.13, 0.7, 0.16, 'triangle')); },
};
