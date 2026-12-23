import { h } from '../../ui/dom';
import { dice, gauge } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, holdKeys, INK, rank, stopper, surface, type Open, type Tool } from './shared';

/** Hold the valve and the flow rises, let go and it falls. Stay under the line that keeps moving. */

export interface Pipe { flow: number; done: number; over: number; time: number; need: number; limit: number; hill: [number, number, number][]; base: number; calm: boolean; rush: number }
export function makePipe(seed: number, level: 0 | 1 | 2, slow: boolean, calm = false): Pipe {
  const r = dice(seed), base = slow ? 0.42 : 0.6, hill = [0, 1, 2].map((i): [number, number, number] => [[0.13, 0.09, 0.05][i] * [0.8, 1, 1.15][level] * (slow ? 0.8 : 1), [0.42, 0.83, 1.7][i] * (0.85 + r() * 0.3) * (calm ? 0.45 : [0.8, 0.95, 1.1][level]), r() * 6.283]);
  return { flow: 0, done: 0, over: 0, time: 0, need: slow ? 4 : 6, limit: [30, 27, 25][level], hill, base, calm, rush: slow ? 0.8 : 1 };
}
/** The most that hides in ordinary traffic at that moment. */
export const line = (p: Pipe, t = p.time) => p.base + p.hill.reduce((a, [h, w, f]) => a + h * Math.sin(t * w + f), 0);
export function stepPipe(p: Pipe, holding: boolean, dt: number): boolean {
  p.time += dt; p.flow = clamp(p.flow + (holding ? 0.55 : -0.7) * p.rush * dt); p.done = clamp(p.done + (p.flow * dt) / p.need / 2.1); const over = p.flow > line(p); if (over) p.over = clamp(p.over + dt * (0.12 + (p.flow - line(p)) * 0.9)); return over;
}
export const pipeOver = (p: Pipe) => p.done >= 1 || p.over >= 1 || (!p.calm && p.time >= p.limit);
export const pipeSkill = (p: Pipe) => clamp(p.done * (1 - 0.75 * p.over));

const open: Open = (job, stage, done) => {
  const push = family(job.move) === 'push-sign-in', slow = push || (job.move.noise ?? 3) < 2, p = makePipe(job.seed, rank(job.level), slow, job.calm), b = bench('tap', job, stage, done, push ? 'Hold to send sign-in requests. Stay under their patience.' : 'Hold the valve. Hide your flow under the everyday traffic.', 'Hold the valve to start'), { life } = b; let hold = false, press = false, was = false, turn = 0, told = false; const past: [number, number][] = [];
  const screen = h('div', { class: 'r-flow', role: 'img', 'aria-label': 'Your flow and the line it must stay under' }), wheel = h('button', { class: 'r-valve', type: 'button', 'aria-label': 'Valve. Hold to open, let go to close.' }), out = gauge(push ? 'They are giving in' : 'Data outside'), alarm = gauge('Alarm', 0.5); b.root.append(h('div', { class: 'r-work' }, screen), h('div', { class: 'r-foot' }, h('div', { class: 'r-stack' }, out.el, alarm.el), wheel));
  const c = surface(life, screen), v = surface(life, wheel);
  for (const el of [wheel, screen]) { life.on<PointerEvent>(el, 'pointerdown', (e) => { if (e.button > 0) return; press = true; try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ } }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) life.on(el, k, () => { press = false; }); }
  const keys = holdKeys(life, wheel, ['Space', 'Enter', 'ArrowUp']); wheel.focus({ preventScroll: true });
  const end = () => { const s = pipeSkill(p); b.end(s, push ? (p.over > 0.5 ? 'You nagged too much and they called for help, and one report like that can stop an attack for everyone.' : p.done > 0.9 ? 'They said yes to make it stop, and that is why a good login asks for a number and not only for a tap.' : 'They never gave in, and saying no to a request you did not start is always right.') : p.over > 0.5 ? 'The flow stood out above normal traffic, and a sudden flood going out is one of the best alarms a company can have.' : p.done > 0.9 ? (slow ? 'Drop by drop it looked like people browsing, and only someone who adds up the whole day would notice.' : 'It all left inside the busy hours, and a limit on what may leave the company would have closed this tap.') : 'You were careful but slow, and every extra minute gives the defenders time to close the way out.'); };
  life.tick((dt) => {
    hold = !life.over && (press || keys.size > 0); if (!life.over) { const over = b.live && stepPipe(p, hold, dt); if (over && !was) { job.sound.bad(); if (!told) { told = true; b.say('Above the line. Let go for a moment.'); } } was = over; out.set(p.done); alarm.set(p.over); wheel.toggleAttribute('data-down', hold); if (pipeOver(p)) end(); } turn += job.calm ? 0 : (hold ? 2.4 : p.flow > 0.02 ? -2 : 0) * dt; draw();
  });
  function draw() {
    const { g, w, h: H } = c, now = w * 0.36, sec = (w - now) / 4.2, Y = (x: number) => H - 8 - x * (H - 24), t = p.time; g.fillStyle = INK.glass; g.fillRect(0, 0, w, H); g.fillStyle = INK.grid; for (let k = 1; k < 5; k++) g.fillRect(0, Y(k / 5), w, 1);
    g.fillStyle = '#1b4653'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(line(p, t + (x - now) / sec))); g.lineTo(w, H); g.fill(); g.strokeStyle = was ? INK.red : '#9fd3c6'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, Y(line(p, t + (x - now) / sec))); g.stroke();
    past.push([t, p.flow]); while (past.length && past[0][0] < t - 4) past.shift(); g.fillStyle = was ? 'rgba(255, 111, 77, .55)' : 'rgba(240, 180, 92, .5)'; g.beginPath(); g.moveTo(now, H); for (let i = past.length - 1; i >= 0; i--) g.lineTo(now + (past[i][0] - t) * sec, Y(past[i][1])); g.lineTo(now + ((past[0]?.[0] ?? t) - t) * sec, H); g.fill();
    g.fillStyle = '#a8cfc4'; g.font = "650 15px 'Overpass Variable', sans-serif"; g.textAlign = 'right'; g.fillText(push ? 'Their patience' : 'Everyday traffic', w - 12, H - 14); g.strokeStyle = '#4c7480'; g.lineWidth = 1; g.beginPath(); g.moveTo(now, 0); g.lineTo(now, H); g.stroke(); g.fillStyle = was ? INK.red : INK.amber; g.beginPath(); g.arc(now, Y(p.flow), 9, 0, 7); g.fill(); g.strokeStyle = INK.glass; g.lineWidth = 2; g.stroke();
    const m = v.g, s = Math.min(v.w, v.h), R = s / 2 - 3; m.clearRect(0, 0, v.w, v.h); m.save(); m.translate(v.w / 2, v.h / 2); m.rotate(turn); m.strokeStyle = INK.brassDark; m.lineWidth = s * 0.15; m.beginPath(); m.arc(0, 0, R * 0.84, 0, 7); m.stroke(); m.strokeStyle = hold ? '#f3cf85' : INK.brass; m.lineWidth = s * 0.1; m.stroke(); m.lineWidth = s * 0.08; m.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; m.moveTo(0, 0); m.lineTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); } m.stroke(); m.fillStyle = INK.brassDark; m.beginPath(); m.arc(0, 0, s * 0.12, 0, 7); m.fill(); m.restore();
  }
  return stopper(b);
};
export const tap: Tool = { id: 'tap', name: 'Smuggler\'s tap', what: 'Lets things flow without standing out from the normal day.', side: 'attacker', icon: 'M3 9h7a4 4 0 0 1 4 4v1.5M3 13h6M8 9V6M5 5h6M14 17v.01', fits: (m) => redTool(m) === 'tap', open };
