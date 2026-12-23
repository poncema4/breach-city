/** Small synthesized sounds. No audio files to download. */
let ctx: AudioContext | undefined, master: GainNode | undefined, on = localStorage.getItem('breach:sound') !== 'off';

function ready(): AudioContext | undefined {
  if (!on) return;
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.32; master.connect(ctx.destination);
    // Water against the quay: slow filtered noise.
    const len = ctx.sampleRate * 6, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = b * 6 * (0.6 + 0.4 * Math.sin((i / len) * Math.PI * 4)); }
    for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[len - 4000 + i] * (1 - f); }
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
  alert() { tone(880, 0, 0.5, 0.16); tone(1318, 0.13, 0.7, 0.12); },
  blocked() { tone(392, 0, 0.18, 0.2, 'triangle'); tone(523, 0.12, 0.2, 0.2, 'triangle'); tone(784, 0.24, 0.5, 0.18, 'triangle'); },
  dark() { for (let i = 0; i < 6; i++) tone(220 - i * 26, i * 0.28, 0.6, 0.22, 'sawtooth', 40); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.13, 0.7, 0.16, 'triangle')); },
};
