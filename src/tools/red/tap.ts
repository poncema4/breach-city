import { h } from '../../ui/dom';
import { dice, gauge } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, holdKeys, INK, rank, stopper, surface, variant, type Open, type Tool } from './shared';

/**
 * Hold the valve and the flow rises, let go and it falls. Hide it under what is normal.
 * Three pipes: under rolling traffic, inside passing convoys, and a thin stream that must neither stand out nor break off.
 */
export const KINDS = ['hills', 'convoy', 'band'] as const;
export type Kind = (typeof KINDS)[number];
export interface Pipe { kind: Kind; flow: number; done: number; over: number; time: number; need: number; limit: number; hill: [number, number, number][]; base: number; calm: boolean; rush: number; width: number; /** For convoys: when each one starts and ends. */ trucks: [number, number][]; ready: boolean }
export function makePipe(seed: number, level: 0 | 1 | 2, slow: boolean, calm = false, kind: Kind = 'hills'): Pipe {
  const r = dice(seed), base = kind === 'band' ? 0.42 : slow ? 0.46 : 0.6, size = kind === 'band' ? 1.5 : 1, hill = [0, 1, 2].map((i): [number, number, number] => [[0.13, 0.09, 0.05][i] * [0.75, 0.85, 0.92][level] * (slow ? 0.8 : 1) * size, [0.42, 0.83, 1.5][i] * (0.85 + r() * 0.3) * (calm ? 0.45 : [0.75, 0.85, 0.95][level]), r() * 6.283]);
  const trucks: [number, number][] = []; for (let t = 1.2; t < 400; ) { const long = [3.4, 3, 2.7][level] + r() * 1.2; trucks.push([t, t + long]); t += long + [1.5, 1.7, 1.9][level] + r() * 0.8; }
  return { kind, flow: 0, done: 0, over: 0, time: 0, need: kind === 'convoy' ? 3.2 : kind === 'band' ? 3.4 : slow ? 3.6 : 5.2, limit: [0, 48, 42][level], hill, base, calm, rush: slow || kind === 'band' ? 0.8 : 1, width: [0.38, 0.34, 0.31][level], trucks, ready: false };
}
/** The most that hides in what is normal at that moment. */
export const line = (p: Pipe, t = p.time): number => (p.kind === 'convoy' ? (p.trucks.some(([a, z]) => t >= a && t <= z) ? 0.86 : 0.2) : clamp(p.base + p.hill.reduce((a, [h, w, f]) => a + h * Math.sin(t * w + f), 0) + (p.kind === 'band' ? p.width / 2 : 0), 0.2, 0.96));
/** Only for the thin stream: below this it breaks off. */
export const least = (p: Pipe, t = p.time) => (p.kind === 'band' ? Math.max(0.03, line(p, t) - p.width) : 0);
export function stepPipe(p: Pipe, holding: boolean, dt: number): 'over' | 'under' | undefined {
  p.time += dt; p.flow = clamp(p.flow + (holding ? 0.55 : -0.95) * p.rush * dt); const over = p.flow > line(p), thin = p.flow < least(p); if (!thin) { p.ready = true; if (!over || p.kind !== 'band') p.done = clamp(p.done + ((p.kind === 'band' ? 0.42 : p.flow) * dt) / p.need / 2.1); }
  if (over) p.over = clamp(p.over + dt * (0.1 + (p.flow - line(p)) * 0.7)); else if (thin && p.ready) p.over = clamp(p.over + dt * 0.1); return over ? 'over' : thin && p.ready ? 'under' : undefined;
}
export const pipeOver = (p: Pipe, timed: boolean) => p.done >= 1 || (timed && (p.over >= 1 || p.time >= p.limit));
export const pipeSkill = (p: Pipe) => clamp(p.done * (1 - 0.75 * p.over));

const open: Open = (job, stage, done) => {
  const push = family(job.move) === 'push-sign-in', slow = push || (job.move.noise ?? 3) < 2, kind = variant('tap', job.seed, KINDS), p = makePipe(job.seed, rank(job.level), slow, job.calm, kind), top = push ? 'their patience' : kind === 'convoy' ? 'the trucks' : 'the blue traffic', b = bench('tap', job, stage, done, `Fill "${push ? 'They are giving in' : 'Data outside'}". Hold the valve to raise your flow, let go to lower it. ${kind === 'band' ? 'Keep it inside the blue band.' : kind === 'convoy' ? 'Only let it rise while a convoy passes.' : `Stay under ${top}.`}`, 'Hold the valve to start'), { life } = b; let hold = false, press = false, was = false, turn = 0, told = 0, mark = 0, tell = false, before: string | undefined; const past: [number, number][] = [];
  const screen = h('div', { class: 'r-flow', role: 'img', 'aria-label': 'Your flow and the line it must stay under' }), wheel = h('button', { class: 'r-valve', type: 'button', 'aria-label': 'Valve. Hold to open, let go to close.' }), out = gauge(push ? 'They are giving in' : 'Data outside'), alarm = gauge('Alarm', 0.5); b.root.append(h('div', { class: 'r-work' }, screen), h('div', { class: 'r-foot' }, h('div', { class: 'r-stack' }, out.el, alarm.el), wheel));
  const c = surface(life, screen), v = surface(life, wheel);
  for (const el of [wheel, screen]) { life.on<PointerEvent>(el, 'pointerdown', (e) => { if (e.button > 0) return; press = true; try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ } }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) life.on(el, k, () => { press = false; }); }
  const keys = holdKeys(life, wheel, ['Space', 'Enter', 'ArrowUp']); wheel.focus({ preventScroll: true });
  const end = () => { const s = pipeSkill(p); b.end(s, push ? (p.over > 0.5 ? 'You nagged too much and they called for help, and one report like that can stop an attack for everyone.' : p.done > 0.9 ? 'They said yes to make it stop, and that is why a good login asks for a number and not only for a tap.' : 'They never gave in, and saying no to a request you did not start is always right.') : p.over > 0.5 ? 'The flow stood out above normal traffic, and a sudden flood going out is one of the best alarms a company can have.' : p.done > 0.9 ? (slow ? 'Drop by drop it looked like people browsing, and only someone who adds up the whole day would notice.' : 'It all left inside the busy hours, and a limit on what may leave the company would have closed this tap.') : 'You were careful but slow, and every extra minute gives the defenders time to close the way out.'); };
  b.assist(() => b.say('Watch the line on the right, that is what comes next. Let go a moment before it drops.'), () => { b.say('Now press while the word Hold shows, and let go when it says Let go.'); tell = true; });
  life.tick((dt) => {
    if (!b.root.dataset.help) tell = false; hold = !life.over && (press || keys.size > 0); if (!life.over) { const off = b.live ? stepPipe(p, hold, dt) : undefined, over = off === 'over'; if (b.guided) p.over = Math.min(p.over, 0.6); if (off && off !== before) { if (over) job.sound.bad(); if (told < 3) { told++; b.say(over ? 'Too high, it stands out. Let go until it is below the line.' : 'Too thin, it breaks off. Hold the valve.'); } } before = off; was = over; if (p.done > mark + 0.08) { mark = p.done; b.progress(); } out.set(p.done); alarm.set(p.over); wheel.toggleAttribute('data-down', hold); if (pipeOver(p, b.timed)) end(); } turn += job.calm ? 0 : (hold ? 2.4 : p.flow > 0.02 ? -2 : 0) * dt; draw();
  });
  function draw() {
    const { g, w, h: H } = c, now = w * 0.36, sec = (w - now) / 4.2, Y = (x: number) => H - 8 - x * (H - 24), t = p.time; g.fillStyle = INK.glass; g.fillRect(0, 0, w, H); g.fillStyle = INK.grid; for (let k = 1; k < 5; k++) g.fillRect(0, Y(k / 5), w, 1);
    g.fillStyle = '#1b4653'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(line(p, t + (x - now) / sec))); g.lineTo(w, H); g.fill(); g.strokeStyle = was ? INK.red : '#9fd3c6'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(line(p, t + (x - now) / sec))); g.stroke();
    if (kind === 'band') { g.fillStyle = INK.glass; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(least(p, t + (x - now) / sec))); g.lineTo(w, H); g.fill(); g.strokeStyle = '#5f8c86'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(least(p, t + (x - now) / sec))); g.stroke(); }
    past.push([t, p.flow]); while (past.length && past[0][0] < t - 4) past.shift(); g.fillStyle = was ? 'rgba(255, 111, 77, .55)' : 'rgba(240, 180, 92, .5)'; g.beginPath(); g.moveTo(now, H); for (let i = past.length - 1; i >= 0; i--) g.lineTo(now + (past[i][0] - t) * sec, Y(past[i][1])); g.lineTo(now + ((past[0]?.[0] ?? t) - t) * sec, H); g.fill();
    g.fillStyle = '#a8cfc4'; g.font = "650 15px 'Overpass Variable', sans-serif"; g.textAlign = 'right'; g.fillText(push ? 'Their patience' : kind === 'convoy' ? 'Convoys' : 'Everyday traffic', w - 12, kind === 'band' ? 22 : H - 14); g.strokeStyle = '#4c7480'; g.lineWidth = 1; g.beginPath(); g.moveTo(now, 0); g.lineTo(now, H); g.stroke(); g.fillStyle = was ? INK.red : INK.amber; g.beginPath(); g.arc(now, Y(p.flow), 9, 0, 7); g.fill(); g.strokeStyle = INK.glass; g.lineWidth = 2; g.stroke(); if (tell && !life.over) { const soon = Math.min(line(p, t + 0.25), line(p, t + 0.5), line(p, t + 0.75)), up = p.flow < soon - 0.08; g.fillStyle = INK.text; g.textAlign = 'left'; g.font = "800 22px 'Overpass Variable', sans-serif"; g.fillText(up ? 'Hold' : 'Let go', 14, 30); }
    const m = v.g, s = Math.min(v.w, v.h), R = s / 2 - 3; m.clearRect(0, 0, v.w, v.h); m.save(); m.translate(v.w / 2, v.h / 2); m.rotate(turn); m.strokeStyle = INK.brassDark; m.lineWidth = s * 0.15; m.beginPath(); m.arc(0, 0, R * 0.84, 0, 7); m.stroke(); m.strokeStyle = hold ? '#f3cf85' : INK.brass; m.lineWidth = s * 0.1; m.stroke(); m.lineWidth = s * 0.08; m.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; m.moveTo(0, 0); m.lineTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); } m.stroke(); m.fillStyle = INK.brassDark; m.beginPath(); m.arc(0, 0, s * 0.12, 0, 7); m.fill(); m.restore();
  }
  return stopper(b);
};
export const tap: Tool = { id: 'tap', name: 'Smuggler\'s tap', what: 'Lets things flow without standing out from the normal day.', side: 'attacker', icon: 'M3 9h7a4 4 0 0 1 4 4v1.5M3 13h6M8 9V6M5 5h6M14 17v.01', fits: (m) => redTool(m) === 'tap', open };
