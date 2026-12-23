import { h } from '../../ui/dom';
import { dice } from '../kit';
import { family, kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, INK, rank, stopper, surface, type Open, type Spot, type Tool } from './shared';

/** Copy a signature by hand. The line has to stay close, and the hand has to stay even. */

export interface Line { pts: Spot[]; length: number; tol: number; limit: number }
export interface Trace { at: Spot; i: number; miss: number; ink: Spot[]; time: number; off: number; pace: number }
export const PW = 300, PH = 150;

export function makeLine(seed: number, level: 0 | 1 | 2): Line {
  const r = dice(seed), loops = [4, 5, 6][level], size = [15, 13, 11.5][level] + r() * 3, tall = 10 + r() * 10, wave = 1 + r() * 0.8, phase = r() * 6.283, second = r() * 6.283, pts: Spot[] = []; let length = 0;
  for (let k = 0; k <= 320; k++) { const t = k / 320, a = t * loops * 6.283, env = Math.min(1, t * 6, (1 - t) * 6); pts.push({ x: 30 + t * 240 + Math.sin(a) * size * env * 1.15, y: 75 + Math.sin(t * wave * 6.283 + phase) * tall * (0.55 + 0.45 * env) - (Math.cos(a) - 1) * size * env * (0.75 + 0.35 * Math.sin(t * 9 + second)) - size * 0.6 + Math.sin(t * 13 + second) * 3 }); }
  const run = [0]; for (let k = 1; k < pts.length; k++) run.push(length += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
  // The same distance between all points, so the hand moves evenly even in the tight turns.
  let q = 0; const even = pts.map((_, i) => { const at = (length * i) / (pts.length - 1); while (q < pts.length - 2 && run[q + 1] < at) q++; const f = clamp((at - run[q]) / (run[q + 1] - run[q] || 1)); return { x: pts[q].x + (pts[q + 1].x - pts[q].x) * f, y: pts[q].y + (pts[q + 1].y - pts[q].y) * f }; });
  return { pts: even, length, tol: [13, 11, 9][level], limit: [34, 30, 28][level] };
}
export const beginTrace = (l: Line): Trace => ({ at: { ...l.pts[0] }, i: 0, miss: 0, ink: [], time: 0, off: 0, pace: 0 });
/** Moves the pen to `p`. It only gets further along the line from where it is, so loops cannot be cut short. */
export function trace(l: Line, t: Trace, p: Spot): void {
  const d0 = Math.hypot(p.x - t.at.x, p.y - t.at.y); if (d0 < 0.01) return; const n = Math.max(1, Math.ceil(d0 / 3)), from = t.at;
  for (let k = 1; k <= n; k++) {
    const q = { x: from.x + ((p.x - from.x) * k) / n, y: from.y + ((p.y - from.y) * k) / n }; let best = t.i, d = Infinity; for (let i = Math.max(0, t.i - 4); i < Math.min(l.pts.length, t.i + 15); i++) { const e = Math.hypot(l.pts[i].x - q.x, l.pts[i].y - q.y); if (e < d - 1e-6) { d = e; best = i; } }
    if (d <= l.tol * 1.7) t.i = Math.max(t.i, best); t.off = d; t.miss += Math.max(0, d - l.tol * 0.45) * (d0 / n); if (t.ink.length < 4000) t.ink.push(q);
  }
  t.at = p;
}
/** Arrow keys only know eight directions, so the pen follows the line as long as the keys point roughly along it. */
export function steer(l: Line, t: Trace, kx: number, ky: number, far: number): Spot {
  const n = Math.hypot(kx, ky), a = l.pts[Math.min(l.pts.length - 1, t.i + 3)], dx = a.x - t.at.x, dy = a.y - t.at.y, d = Math.hypot(dx, dy) || 1, along = (dx * kx + dy * ky) / d / n;
  return along > 0.35 && t.off < l.tol ? { x: t.at.x + (dx / d) * Math.min(far, d), y: t.at.y + (dy / d) * Math.min(far, d) } : { x: clamp(t.at.x + (kx / n) * far, 0, PW), y: clamp(t.at.y + (ky / n) * far, 0, PH) };
}
export const progress = (l: Line, t: Trace) => t.i / (l.pts.length - 1);
export const drawn = (l: Line, t: Trace) => progress(l, t) > 0.985;
export const penSkill = (l: Line, t: Trace, lifts: number) => clamp(progress(l, t) * (1 - clamp(t.miss / (l.length * l.tol * 0.27)) * 0.75 - Math.max(0, lifts - 1) * 0.06), 0.03);

const TEXT: Record<string, { ask: string; top: string; good: string; bad: string }> = {
  'plant-update': { ask: 'Copy the maker\'s signature in one steady line.', top: 'Software update, signed by', good: 'The copy passed, and that is why a signature proves who sent an update but never that the sender is healthy.', bad: 'The signature looked shaky, and comparing an update with what the maker really built is how such a trick is caught.' },
  'fake-page': { ask: 'Copy the company sign in one steady line.', top: 'Orlo Freight, staff entrance', good: 'The copy looks right to the eye, and only a sign-in method that checks the real address would refuse it.', bad: 'The copy looks a little off, and people who pause at small oddities on a login page save their company.' },
  'forge-pass': { ask: 'Copy the signature on the staff pass in one steady line.', top: 'Staff pass, approved by', good: 'The pass looks real to every door, and that is why the machine that signs passes must be guarded best of all.', bad: 'The signature wobbles, and passes that nobody remembers handing out are what a careful team looks for.' },
  'add-access': { ask: 'Copy the manager\'s signature in one steady line.', top: 'New staff account, approved by', good: 'Your second way in looks approved, and only a regular check of every account and phone would find it.', bad: 'The approval looks odd, and a way in that no manager asked for is easy to close when someone checks.' },
  voice: { ask: 'Copy the melody of the voice in one steady line.', top: 'Her voice, from a public talk', good: 'The copy sounds right, and since a voice can be copied from a public talk it proves nothing on its own.', bad: 'The copy sounds a little flat, and a strange pause or tone is a good reason to hang up and call back.' },
  'open-way-out': { ask: 'Copy the rhythm of normal traffic in one steady line.', top: 'Everyday traffic, one morning', good: 'Your traffic now moves like everyone else\'s, and only somebody who knows the normal rhythm would see it.', bad: 'Your rhythm is a little wrong, and traffic that does not look like the rest is what network watchers search for.' },
};
/** The paper that is signed, for a second way in. */
const TOPS: Record<string, string> = { 'own-phone': 'New sign-in phone, confirmed by', raise: 'Highest role, approved by', page: 'Ordinary web page, made by' };
const open: Open = (job, stage, done) => {
  const kind = kindOf(job.move), words = { ...(TEXT[kind] ?? TEXT[family(job.move) ?? ''] ?? TEXT['forge-pass']), ...(TOPS[kind] ? { top: TOPS[kind] } : {}) }, l = makeLine(job.seed, rank(job.level)), t = beginTrace(l), b = bench('pen', job, stage, done, words.ask), { life } = b; let lifts = 0, down = false, sec = 0, warned = false;
  const box = h('div', { class: 'r-sign', tabindex: 0, role: 'group', 'aria-label': 'Signature. Hold the arrow keys that point along the line and the pen follows it.' }), info = h('p', { class: 'r-you' }, 'Start at the dot'), steady = h('div', { class: 'r-steady' }, h('i')); b.root.append(h('div', { class: 'r-work k-paper' }, h('b', {}, words.top), box), h('div', { class: 'r-foot' }, info, steady, h('button', { class: 'k-key', type: 'button', onclick: () => end() }, 'Hand it in')));
  const c = surface(life, box), fit = () => { const k = Math.min(c.w / PW, c.h / PH); return { k, x: (c.w - PW * k) / 2, y: (c.h - PH * k) / 2 }; }, at = (p: Spot): Spot => { const f = fit(); return { x: clamp((p.x - f.x) / f.k, 0, PW), y: clamp((p.y - f.y) / f.k, 0, PH) }; };
  const put = (p: Spot) => { trace(l, t, p); if (t.off > l.tol && !warned) { warned = true; b.say('Too far from the line. Go back to where you left it.'); } if (t.off < l.tol * 0.6 && warned) { warned = false; b.say(words.ask); } if (drawn(l, t)) end(); };
  drag(life, box, { start(p) { const q = at(p); if (Math.hypot(q.x - t.at.x, q.y - t.at.y) > 26) { b.say(t.i ? 'Go on where the ink stops.' : 'Start at the red dot.'); return; } down = true; lifts++; }, move(p) { if (down) put(at(p)); }, end() { down = false; } });
  const keys = holdKeys(life, box, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']); box.focus({ preventScroll: true });
  const end = () => { const s = penSkill(l, t, lifts); b.end(s, progress(l, t) < 0.6 ? 'You handed in half a signature, and even a tired clerk would send this one back.' : s > 0.68 ? words.good : words.bad); };
  life.tick((dt) => { if (!life.over) { if (b.live) sec += dt; const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) put(steer(l, t, kx, ky, 38 * dt)); if (!job.calm && sec > l.limit) end(); info.textContent = t.i ? `${Math.round(progress(l, t) * 100)}% done` : 'Start at the dot'; (steady.firstChild as HTMLElement).style.setProperty('--x', String(clamp(t.off / (l.tol * 1.6)))); } draw(); });
  function draw() {
    const { g, w, h: H } = c, f = fit(); g.clearRect(0, 0, w, H); g.save(); g.translate(f.x, f.y); g.scale(f.k, f.k); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#cbb994'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, 132); g.lineTo(286, 132); g.stroke(); const path = (a: number, z: number) => { g.beginPath(); for (let i = a; i < z; i++) g.lineTo(l.pts[i].x, l.pts[i].y); g.stroke(); };
    g.strokeStyle = '#e0d1b1'; g.lineWidth = l.tol; path(0, l.pts.length); g.strokeStyle = '#a8946c'; g.lineWidth = 1.6; path(0, l.pts.length);
    // The next part is darker, so it is clear which way a loop goes.
    g.strokeStyle = '#8b5a1c'; g.lineWidth = 2.6; path(t.i, Math.min(l.pts.length, t.i + 26)); const e = l.pts[Math.min(l.pts.length - 1, t.i + 26)], e0 = l.pts[Math.min(l.pts.length - 2, t.i + 22)], a = Math.atan2(e.y - e0.y, e.x - e0.x); if (!life.over) { g.fillStyle = '#8b5a1c'; g.beginPath(); g.moveTo(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8); g.lineTo(e.x + Math.cos(a + 2.4) * 6, e.y + Math.sin(a + 2.4) * 6); g.lineTo(e.x + Math.cos(a - 2.4) * 6, e.y + Math.sin(a - 2.4) * 6); g.fill(); }
    g.strokeStyle = '#1b2f55'; g.lineWidth = 3; g.beginPath(); for (const p of t.ink) g.lineTo(p.x, p.y); g.stroke();
    const p = t.at; g.fillStyle = t.i ? '#1b2f55' : '#c7391f'; g.beginPath(); g.arc(p.x, p.y, t.i ? 4 : 6, 0, 7); g.fill(); g.strokeStyle = t.off > l.tol ? '#c7391f' : INK.brassDark; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, 11, 0, 7); g.stroke();
    g.restore();
  }
  return stopper(b);
};
export const pen: Tool = { id: 'pen', name: 'Forger\'s pen', what: 'Copies a signature so that something false looks approved.', side: 'attacker', icon: 'M13.5 3.5l3 3L7.5 15.5l-4 1 1-4zM11.5 5.5l3 3M10 16.5h7', fits: (m) => redTool(m) === 'pen', open };
