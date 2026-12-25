import { h } from '../../ui/dom';
import { dice } from '../kit';
import { film } from './art';
import { family, kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, INK, rank, stopper, surface, variant, type Open, type Spot, type Tool } from './shared';

/**
 * Copy something by hand. The line has to stay close, and the hand has to stay even.
 * What there is to copy fits the job: papers have signatures, seals and the company ship, voices have waves, lips and a melody, and traffic has its own rhythm.
 */

export interface Line { pts: Spot[]; length: number; tol: number; limit: number }
export interface Trace { at: Spot; i: number; miss: number; ink: Spot[]; time: number; off: number; pace: number }
export const PW = 300, PH = 150;

export const KINDS = ['name', 'seal', 'ship', 'steps', 'wave', 'lips', 'beats'] as const;
export type Kind = (typeof KINDS)[number];
export const FITS = { paper: ['name', 'seal', 'ship'], voice: ['wave', 'lips', 'steps'], traffic: ['steps', 'wave', 'beats'] } as const satisfies Record<string, readonly Kind[]>;
export type Subject = keyof typeof FITS;
const CALLED: Record<Subject, Partial<Record<Kind, string>>> = { paper: { name: 'signature', seal: 'seal', ship: 'company ship' }, voice: { wave: 'wave of the voice', lips: 'lips as they speak', steps: 'melody of the voice' }, traffic: { steps: 'busy and quiet hours', wave: 'daily wave', beats: 'beat of the traffic' } };
/** Goes through the corners of a drawing in straight strokes with round ends. */
const strokes = (corners: [number, number][], N: number): Spot[] => { const run = [0]; for (let k = 1; k < corners.length; k++) run.push(run[k - 1] + Math.hypot(corners[k][0] - corners[k - 1][0], corners[k][1] - corners[k - 1][1])); let q = 0; return Array.from({ length: N + 1 }, (_, i) => { const at = (run.at(-1)! * i) / N; while (q < corners.length - 2 && run[q + 1] < at) q++; const f = clamp((at - run[q]) / (run[q + 1] - run[q] || 1)); return { x: corners[q][0] + (corners[q + 1][0] - corners[q][0]) * f, y: corners[q][1] + (corners[q + 1][1] - corners[q][1]) * f }; }); };
export function makeLine(seed: number, level: 0 | 1 | 2, kind: Kind = 'name'): Line {
  const r = dice(seed), N = 320, pts: Spot[] = []; let length = 0;
  if (kind === 'name') { const loops = [3, 4, 5][level], size = [20, 16, 13.5][level] + r() * 3, tall = 15 + r() * 9, wave = 1 + r() * 0.8, phase = r() * 6.283, second = r() * 6.283; for (let k = 0; k <= N; k++) { const t = k / N, a = t * loops * 6.283, env = Math.min(1, t * 6, (1 - t) * 6); pts.push({ x: 30 + t * 240 + Math.sin(a) * size * env * 1.15, y: 75 + Math.sin(t * wave * 6.283 + phase) * tall * (0.55 + 0.45 * env) - (Math.cos(a) - 1) * size * env * (0.75 + 0.35 * Math.sin(t * 9 + second)) - size * 0.6 + Math.sin(t * 13 + second) * 3 }); } }
  else if (kind === 'steps') { const n = [5, 6, 7][level], hs: number[] = []; for (let i = 0; i < n; i++) { let y = 0; do y = 34 + r() * 78; while (i && Math.abs(y - hs[i - 1]) < 24); hs.push(y); } const wide = 244 / n; for (let k = 0; k <= N; k++) { const u = (k / N) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, y0 = hs[i], y1 = hs[Math.min(n - 1, i + 1)], s = clamp((f - 0.62) / 0.38); pts.push({ x: 28 + (k / N) * n * wide, y: y0 + (y1 - y0) * s * s * (3 - 2 * s) }); } }
  else if (kind === 'wave') { const n = [3, 4, 5][level], tall = 27 + r() * 6, swell = r() * 6.283; for (let k = 0; k <= N; k++) { const t = k / N, env = Math.min(1, t * 7, (1 - t) * 7) * (0.72 + 0.28 * Math.sin(t * 7 + swell)); pts.push({ x: 28 + t * 244, y: 75 + Math.sin(t * n * 6.283) * tall * env }); } }
  else if (kind === 'beats') { const n = [3, 3, 4][level], corners: [number, number][] = [[26, 92]], wide = 248 / n; for (let i = 0; i < n; i++) { const x = 26 + i * wide, up = 40 + r() * 22; corners.push([x + wide * 0.3, 92], [x + wide * 0.5, 92 - up], [x + wide * 0.72, 92 + 10 + r() * 12], [x + wide * 0.86, 92], [x + wide, 92]); } pts.push(...strokes(corners, N)); }
  else if (kind === 'lips') { const open2 = 0.75 + r() * 0.4, dip = 0.2 + r() * 0.12, wide = 82 + r() * 12; for (let k = 0; k <= N; k++) { const a = (k / N) * 6.12, up = Math.sin(a) > 0, c = Math.cos(a), bow = up ? 1 - dip * Math.exp(-((c / 0.2) ** 2)) : 1; pts.push({ x: 150 - c * wide, y: 75 - Math.sin(a) * (up ? 36 * bow : 40 * open2) * (0.6 + 0.4 * Math.abs(Math.sin(a))) }); } }
  else if (kind === 'ship') { const mast = 140 + r() * 26, top = 20 + r() * 8, bow2 = 238 + r() * 14; pts.push(...strokes([[52, 92], [76, 124], [218, 124], [bow2, 92], [mast + 4, 92], [mast + 4, top], [mast + 62, 78], [mast + 4, 78]].map(([x, y]): [number, number] => [x, y]), N)); if (level > 0) pts.splice(0, pts.length, ...strokes([[52, 92], [76, 124], [218, 124], [bow2, 92], [mast + 4, 92], [mast + 4, top], [mast + 62, 78], [mast + 4, 78], [mast - 10, 78], [mast - 54, 78], [mast - 10, top + 12]], N)); }
  else { const points = [4, 5, 6][level] + Math.floor(r() * 2), deep = 0.13 + r() * 0.06, turn = r() * 6.283; for (let k = 0; k <= N; k++) { const a = (k / N) * 6.1, d = 50 * (1 + deep * Math.cos(points * a + turn)); pts.push({ x: 150 - Math.cos(a) * d * 1.25, y: 75 - Math.sin(a) * d }); } }
  const run = [0]; for (let k = 1; k < pts.length; k++) run.push(length += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
  // The same distance between all points, so the hand moves evenly even in the tight turns.
  let q = 0; const even = pts.map((_, i) => { const at = (length * i) / (pts.length - 1); while (q < pts.length - 2 && run[q + 1] < at) q++; const f = clamp((at - run[q]) / (run[q + 1] - run[q] || 1)); return { x: pts[q].x + (pts[q + 1].x - pts[q].x) * f, y: pts[q].y + (pts[q + 1].y - pts[q].y) * f }; });
  return { pts: even, length, tol: [18, 17, 16][level], limit: [0, 55, 48][level] };
}
export const beginTrace = (l: Line): Trace => ({ at: { ...l.pts[0] }, i: 0, miss: 0, ink: [], time: 0, off: 0, pace: 0 });
/** Moves the pen to `p`. It only gets further along the line from where it is, so loops cannot be cut short. */
export function trace(l: Line, t: Trace, p: Spot): void {
  const d0 = Math.hypot(p.x - t.at.x, p.y - t.at.y); if (d0 < 0.01) return; const n = Math.max(1, Math.ceil(d0 / 3)), from = t.at;
  for (let k = 1; k <= n; k++) {
    const q = { x: from.x + ((p.x - from.x) * k) / n, y: from.y + ((p.y - from.y) * k) / n }; let best = t.i, d = Infinity; for (let i = Math.max(0, t.i - 4); i < Math.min(l.pts.length, t.i + 26); i++) { const e = Math.hypot(l.pts[i].x - q.x, l.pts[i].y - q.y); if (e < d - 1e-6) { d = e; best = i; } }
    if (d <= l.tol * 1.15) t.i = Math.max(t.i, best); t.off = d; t.miss += Math.max(0, d - l.tol * 0.7) * (d0 / n); if (t.ink.length < 4000) t.ink.push(q);
  }
  t.at = p;
}
/** Arrow keys only know eight directions, so the pen follows the line while the keys point roughly along it, and waits when they do not. */
export function steer(l: Line, t: Trace, kx: number, ky: number, far: number): Spot {
  const n = Math.hypot(kx, ky) || 1, a = l.pts[Math.min(l.pts.length - 1, t.i + 3)], dx = a.x - t.at.x, dy = a.y - t.at.y, d = Math.hypot(dx, dy) || 1;
  // Tight turns change direction within a few points, so it is enough when the keys fit any of the next ones.
  const fits = [2, 3, 5, 8].some((q) => { const p = l.pts[Math.min(l.pts.length - 1, t.i + q)], x = p.x - t.at.x, y = p.y - t.at.y; return (x * kx + y * ky) / (Math.hypot(x, y) || 1) / n > 0.1; });
  return fits || t.off > l.tol ? { x: t.at.x + (dx / d) * Math.min(far, d), y: t.at.y + (dy / d) * Math.min(far, d) } : t.at; // a key that points the wrong way makes the pen wait
}
export const progress = (l: Line, t: Trace) => t.i / (l.pts.length - 1);
export const drawn = (l: Line, t: Trace) => progress(l, t) > 0.985;
export const penSkill = (l: Line, t: Trace, lifts: number) => clamp(progress(l, t) * (1 - clamp(t.miss / (l.length * l.tol * 0.3)) * 0.75 - Math.max(0, lifts - 3) * 0.03), 0.03);

const TEXT: Record<string, { top: string; good: string; bad: string }> = {
  'plant-update': { top: 'Software update, approved', good: 'The copy passed, and that is why a signature proves who sent an update but never that the sender is healthy.', bad: 'The signature looked shaky, and comparing an update with what the maker really built is how such a trick is caught.' },
  'fake-page': { top: 'Orlo Freight, staff entrance', good: 'The copy looks right to the eye, and only a sign-in method that checks the real address would refuse it.', bad: 'The copy looks a little off, and people who pause at small oddities on a login page save their company.' },
  'forge-pass': { top: 'Staff pass, approved', good: 'The pass looks real to every door, and that is why the machine that signs passes must be guarded best of all.', bad: 'The signature wobbles, and passes that nobody remembers handing out are what a careful team looks for.' },
  'add-access': { top: 'New staff account, approved', good: 'Your second way in looks approved, and only a regular check of every account and phone would find it.', bad: 'The approval looks odd, and a way in that no manager asked for is easy to close when someone checks.' },
  voice: { top: 'Her voice, from a public talk', good: 'The copy sounds right, and since a voice can be copied from a public talk it proves nothing on its own.', bad: 'The copy sounds a little flat, and a strange pause or tone is a good reason to hang up and call back.' },
  'open-way-out': { top: 'Everyday traffic, one morning', good: 'Your traffic now moves like everyone else\'s, and only somebody who knows the normal rhythm would see it.', bad: 'Your rhythm is a little wrong, and traffic that does not look like the rest is what network watchers search for.' },
};
/** The paper that is signed, for a second way in. */
const TOPS: Record<string, string> = { 'own-phone': 'New sign-in phone, confirmed', raise: 'Highest role, approved', page: 'Ordinary web page, checked' };
const open: Open = (job, stage, done) => {
  const id = kindOf(job.move), subject: Subject = id === 'voice' ? 'voice' : family(job.move) === 'open-way-out' ? 'traffic' : 'paper', words = { ...(TEXT[id] ?? TEXT[family(job.move) ?? ''] ?? TEXT['forge-pass']), ...(TOPS[id] ? { top: TOPS[id] } : {}) }, kind = variant(`pen-${subject}`, job.seed, FITS[subject]), l = makeLine(job.seed, rank(job.level), kind), t = beginTrace(l), ask = `Trace the ${CALLED[subject][kind]} from the red dot to its very end. Stay inside the pale band.`, b = bench('pen', job, stage, done, ask), { life } = b; let lifts = 0, down = false, sec = 0, warned = false;
  const box = h('div', { class: 'r-sign', tabindex: 0, role: 'group', 'aria-label': 'Signature. Hold the arrow keys that point along the line and the pen follows it.' }), info = h('p', { class: 'r-you' }, 'Start at the dot'), steady = h('div', { class: 'r-steady' }, h('i')); b.root.append(h('div', { class: 'r-work k-paper' }, h('b', {}, words.top), box), h('div', { class: 'r-foot' }, info, h('span', { class: 'r-off' }, 'Off the line'), steady, h('button', { class: 'k-key', type: 'button', onclick: () => end() }, 'Hand it in')));
  const c = surface(life, box), fit = () => { const k = Math.min(c.w / PW, c.h / PH); return { k, x: (c.w - PW * k) / 2, y: (c.h - PH * k) / 2 }; }, at = (p: Spot): Spot => { const f = fit(); return { x: clamp((p.x - f.x) / f.k, 0, PW), y: clamp((p.y - f.y) / f.k, 0, PH) }; };
  const put = (p0: Spot) => { let p = p0; if (aid === 2) { const q = l.pts.slice(t.i, t.i + 14).reduce((m, v) => (Math.hypot(v.x - p0.x, v.y - p0.y) < Math.hypot(m.x - p0.x, m.y - p0.y) ? v : m)); if (Math.hypot(q.x - p0.x, q.y - p0.y) < l.tol * 2.2) p = { x: p0.x * 0.15 + q.x * 0.85, y: p0.y * 0.15 + q.y * 0.85 }; } trace(l, t, p); if (t.i > far + 12) { far = t.i; if (aid < 2) { b.progress(); aid = 0; } } if (t.off > l.tol && !warned) { warned = true; b.say('Too far from the line. Let go, and the pen returns to the ink.'); } if (t.off < l.tol * 0.6 && warned) { warned = false; b.say(ask); } if (drawn(l, t)) end(); };
  drag(life, box, { start(p) { const q = at(p); if (Math.hypot(q.x - t.at.x, q.y - t.at.y) > 34) { b.say(t.i ? 'Go on where the ink stops.' : 'Start at the red dot.'); return; } down = true; lifts++; }, move(p) { if (down) put(at(p)); }, end() { down = false; } });
  let far = 0, aid = 0, side = 2.62, lean = l.pts[Math.min(26, l.pts.length - 1)].y - l.pts[0].y > 7 ? 0.52 : 2.62; b.assist(() => { aid = 1; b.say(t.i ? 'Put the pen back on the ring where the ink stops, then follow the arrow.' : 'Press on the red dot, hold, and follow the arrow.'); }, () => { aid = 2; b.say('The line now guides your hand. Hold and follow the arrow.'); });
  const keys = holdKeys(life, box, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']); box.focus({ preventScroll: true });
  const end = () => { const s = penSkill(l, t, lifts); b.end(s, progress(l, t) < 0.6 ? 'You handed in half a signature, and even a tired clerk would send this one back.' : s > 0.68 ? words.good : words.bad); };
  life.tick((dt) => { if (!life.over) { if (b.live) sec += dt; const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) put(steer(l, t, kx, ky, 38 * dt)); else if (!down && t.off > l.tol * 0.7) { const q = l.pts[t.i], dx = q.x - t.at.x, dy = q.y - t.at.y, d = Math.hypot(dx, dy), go2 = Math.min(d, 90 * dt); t.at = d < 0.5 ? { ...q } : { x: t.at.x + (dx / d) * go2, y: t.at.y + (dy / d) * go2 }; t.off = Math.max(0, d - go2); if (t.off < l.tol * 0.6 && warned) { warned = false; b.say('Back on the line. Go on.'); } } /* a pen that is let go finds its way back to the ink */ if (b.timed && sec > l.limit) end(); info.textContent = t.i ? `${Math.round(progress(l, t) * 100)}% done` : 'Start at the dot'; (steady.firstChild as HTMLElement).style.setProperty('--x', String(clamp(t.off / (l.tol * 1.6)))); } draw(); });
  function draw() {
    const { g, w, h: H } = c, f = fit(); g.clearRect(0, 0, w, H); g.save(); g.translate(f.x, f.y); g.scale(f.k, f.k); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#cbb994'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, 132); g.lineTo(286, 132); g.stroke(); const path = (a: number, z: number) => { g.beginPath(); for (let i = a; i < z; i++) g.lineTo(l.pts[i].x, l.pts[i].y); g.stroke(); };
    g.strokeStyle = '#e0d1b1'; g.lineWidth = l.tol; path(0, l.pts.length); g.strokeStyle = '#a8946c'; g.lineWidth = 1.6; path(0, l.pts.length);
    // The next part is darker, so it is clear which way a loop goes.
    g.strokeStyle = '#8b5a1c'; g.lineWidth = 2.6; path(t.i, Math.min(l.pts.length, t.i + 26)); const e = l.pts[Math.min(l.pts.length - 1, t.i + 26)], e0 = l.pts[Math.min(l.pts.length - 2, t.i + 22)], a = Math.atan2(e.y - e0.y, e.x - e0.x); if (!life.over) { g.fillStyle = '#8b5a1c'; g.beginPath(); g.moveTo(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8); g.lineTo(e.x + Math.cos(a + 2.4) * 6, e.y + Math.sin(a + 2.4) * 6); g.lineTo(e.x + Math.cos(a - 2.4) * 6, e.y + Math.sin(a - 2.4) * 6); g.fill(); }
    g.strokeStyle = '#1b2f55'; g.lineWidth = 3; g.beginPath(); for (const p of t.ink) g.lineTo(p.x, p.y); g.stroke();
    const p = t.at; g.fillStyle = t.i ? '#1b2f55' : '#c7391f'; g.beginPath(); g.arc(p.x, p.y, t.i ? 4 : 6, 0, 7); g.fill(); g.strokeStyle = t.off > l.tol ? '#c7391f' : INK.brassDark; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, aid && !life.over ? 15 : 11, 0, 7); g.stroke();
    // The pen leans away from where the line goes next, so it never hides the way ahead.
    const nib = film('pen-pen'), down2 = e.y - p.y; if (down2 > 7) side = 0.52; else if (down2 < -7) side = 2.62; lean += (side - lean) * (job.calm ? 1 : 0.1); if (nib && !life.over) { g.translate(p.x, p.y); g.rotate(lean); g.shadowColor = 'rgba(42, 33, 23, .35)'; g.shadowBlur = 5 * f.k; g.shadowOffsetX = -3 * f.k; g.shadowOffsetY = 3 * f.k; g.drawImage(nib, -5, -71, 10, 71.6); }
    g.restore();
  }
  return stopper(b);
};
export const pen: Tool = { id: 'pen', name: 'Forger\'s pen', what: 'Copies a signature so that something false looks approved.', side: 'attacker', icon: 'M13.5 3.5l3 3L7.5 15.5l-4 1 1-4zM11.5 5.5l3 3M10 16.5h7', fits: (m) => redTool(m) === 'pen', open };
