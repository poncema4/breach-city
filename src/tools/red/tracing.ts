import { h } from '../../ui/dom';
import { dice } from '../kit';
import { kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, rank, stopper, svg, variant, type Open, type Spot, type Tool } from './shared';

/**
 * The maker published a drawing of the fix. Lay it over the wall until every ring but one sits on a rivet. The ring that stays empty is the hole.
 * Three drawings: a sheet that slides, a strip that slides one way, and a round plate that turns.
 */

export const KINDS = ['sheet', 'strip', 'disc'] as const;
export type Kind = (typeof KINDS)[number];
export interface Pose { x: number; y: number; a: number }
export interface Wall { kind: Kind; rivets: Spot[]; rings: Spot[]; hole: number; home: Pose; start: Pose; snap: number; limit: number }
export const W = 300, H = 200, SIZE: Record<Kind, [w: number, h: number]> = { sheet: [158, 138], strip: [176, 76], disc: [0, 0] }, ON = 7;
const CX = W / 2, CY = H / 2, ARM = 80, STRIP_Y = 62;
const wrap = (a: number) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
/** Where a point of the drawing lies on the wall. */
export const place = (w: Pick<Wall, 'kind'>, p: Spot, at: Pose): Spot => (w.kind === 'disc' ? { x: CX + p.x * Math.cos(at.a) - p.y * Math.sin(at.a), y: CY + p.x * Math.sin(at.a) + p.y * Math.cos(at.a) } : { x: p.x + at.x, y: p.y + at.y });
export const matches = (w: Wall, at: Pose, slack = ON) => w.rings.map((r) => { const q = place(w, r, at); return w.rivets.some((v) => Math.hypot(v.x - q.x, v.y - q.y) <= slack); });
export const count = (w: Wall, at: Pose, slack = ON) => matches(w, at, slack).filter(Boolean).length;
/** How far the drawing still is from its place, in the units of the wall. */
export const away = (w: Wall, at: Pose) => (w.kind === 'disc' ? Math.abs(wrap(at.a - w.home.a)) * ARM : Math.hypot(at.x - w.home.x, at.y - w.home.y));
export const limits = (k: Kind, p: Pose): Pose => (k === 'disc' ? { ...p, a: wrap(p.a) } : { a: 0, x: clamp(p.x, 0, W - SIZE[k][0]), y: k === 'strip' ? STRIP_Y : clamp(p.y, 0, H - SIZE[k][1]) });
function* everywhere(k: Kind): Generator<Pose> { if (k === 'disc') for (let a = -180; a < 180; a += 2) yield { x: 0, y: 0, a: (a / 180) * Math.PI }; else for (let x = 0; x <= W - SIZE[k][0]; x += 3) { if (k === 'strip') yield { x, y: STRIP_Y, a: 0 }; else for (let y = 0; y <= H - SIZE[k][1]; y += 3) yield { x, y, a: 0 }; } }

/** Keeps drawing walls until one is fair: one place where all rings but one fit, and no other place that comes even close. */
export function makeWall(seed: number, level: 0 | 1 | 2, kind: Kind = 'sheet'): Wall {
  const r = dice(seed), n = [5, 6, 6][level], [sw, sh] = SIZE[kind], far = (p: Spot, list: Spot[], d: number) => list.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= d);
  for (let tries = 0; ; tries++) {
    // A crowded wall is harder to make fair, so it gets emptier when it takes long.
    const extra = Math.max(0, [4, 7, 10][level] - Math.floor(tries / 40)), rings: Spot[] = [], rivets: Spot[] = [];
    const home: Pose = kind === 'disc' ? { x: 0, y: 0, a: (1 + r() * 4.2) * (r() < 0.5 ? -1 : 1) } : limits(kind, { x: 8 + r() * (W - sw - 16), y: 6 + r() * (H - sh - 12), a: 0 });
    const inside = (): Spot => { if (kind === 'sheet') return { x: 20 + r() * (sw - 40), y: 20 + r() * (sh - 40) }; if (kind === 'strip') return { x: 16 + r() * (sw - 32), y: r() < 0.5 ? 22 : 54 }; const a = r() * 6.283, d = r() < 0.35 ? 40 : 76; return { x: Math.cos(a) * d, y: Math.sin(a) * d }; };
    const outside = (): Spot => { if (kind === 'sheet') return { x: 12 + r() * (W - 24), y: 12 + r() * (H - 24) }; if (kind === 'strip') return { x: 12 + r() * (W - 24), y: STRIP_Y + (r() < 0.5 ? 22 : 54) }; const a = r() * 6.283, d = r() < 0.35 ? 40 : 76; return { x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d }; };
    for (let k = 0; k < 400 && rings.length < n; k++) { const p = inside(); if (far(p, rings, kind === 'sheet' ? 42 : 30)) rings.push(p); } if (rings.length < n) continue;
    const hole = Math.floor(r() * n), gap = place({ kind }, rings[hole], home); rings.forEach((p, i) => { if (i !== hole) rivets.push(place({ kind }, p, home)); });
    for (let k = 0; k < 400 && rivets.length < n - 1 + extra; k++) { const p = outside(); if (far(p, rivets, 23) && far(p, [gap], 30)) rivets.push(p); }
    const away0 = kind === 'disc' ? 0 : home.x > (W - sw) / 2 ? 2 : W - sw - 2, w: Wall = { kind, rivets, rings, hole, home: { ...home, a: wrap(home.a) }, start: kind === 'disc' ? { x: 0, y: 0, a: 0 } : limits(kind, { x: away0, y: home.y > (H - sh) / 2 ? 2 : H - sh - 2, a: 0 }), snap: [14, 12, 10][level], limit: [0, 75, 60][level] };
    if (count(w, w.home, 0.5) !== n - 1 || matches(w, w.home, 18)[hole] || away(w, w.start) < 50) continue;
    let fair = true; for (const at of everywhere(kind)) if (away(w, at) > 16 && count(w, at) > n - 3) { fair = false; break; } if (fair) return w;
  }
}
export const wallSkill = (w: Wall, wrong: number, time: number, timed: boolean) => clamp(1 - Math.min(wrong, 4) * 0.17 - (timed ? clamp((time / w.limit - 0.6) / 0.4) * 0.3 : 0), 0.1);

const open: Open = (job, stage, done) => {
  const kind = variant('tracing', job.seed, KINDS), fresh = ['climb', 'window'].includes(kindOf(job.move)), w = makeWall(job.seed, rank(job.level), kind), need = w.rings.length - 1, move = kind === 'disc' ? 'Turn' : 'Slide', b = bench('tracing', job, stage, done, `${move} the drawing until ${need} rings sit on rivets. One ring stays empty: that is the hole. Press it.`), { life } = b;
  let at = { ...w.start }, hits = 0, wrong = 0, time = 0, set = false, hold: Spot | undefined, moved = 0, close = false, best = Infinity;
  const dot = (p: Spot) => svg('g', {}, svg('circle', { cx: p.x, cy: p.y + 1.2, r: 7, fill: '#1d2d38' }), svg('circle', { cx: p.x, cy: p.y, r: 6.5, fill: '#8ea3ae' }), svg('circle', { cx: p.x - 1.6, cy: p.y - 1.8, r: 2.4, fill: '#cfdadd' })), [sw, sh] = SIZE[kind];
  const back = kind === 'disc' ? [svg('circle', { cx: CX, cy: CY, r: 97, fill: '#3b5565' }), svg('circle', { cx: CX, cy: CY, r: 58, fill: 'none', stroke: '#2a4150', 'stroke-width': 2.5 }), svg('circle', { cx: CX, cy: CY, r: 13, fill: '#2a4150' })] : kind === 'strip' ? [svg('rect', { y: STRIP_Y - 12, width: W, height: 100, fill: '#3b5565' }), svg('path', { d: `M0 ${STRIP_Y + 38}H300M60 ${STRIP_Y - 12}v100M150 ${STRIP_Y - 12}v100M240 ${STRIP_Y - 12}v100`, stroke: '#2a4150', 'stroke-width': 2.5 })] : [svg('rect', { width: W, height: H, fill: '#3b5565' }), svg('path', { d: 'M0 66H300M0 133H300M100 0V66M210 0V66M60 66V133M170 66V133M250 66V133M120 133V200M220 133V200', stroke: '#2a4150', 'stroke-width': 2.5, fill: 'none' })];
  const shape = (cls: string) => (kind === 'disc' ? svg('path', { class: cls, d: 'M0-94A94 94 0 1 1 0 94A94 94 0 1 1 0-94M-9-94L0-80L9-94' }) : svg('rect', { class: cls, width: sw, height: sh, rx: 4 })), pose = (el: Element, p: Pose) => el.setAttribute('transform', kind === 'disc' ? `translate(${CX} ${CY}) rotate(${(p.a * 180) / Math.PI})` : `translate(${p.x} ${p.y})`);
  const mid = kind === 'disc' ? { x: CX + Math.sin(w.home.a) * 80, y: CY - Math.cos(w.home.a) * 80 } : { x: w.home.x + sw / 2, y: w.home.y + sh / 2 }, glow = svg('ellipse', { class: 'glow', cx: mid.x, cy: mid.y, rx: kind === 'disc' ? 26 : sw * 0.52, ry: kind === 'disc' ? 26 : sh * 0.55 }), ghost = shape('ghost'), sheetArt = shape('paper'); pose(ghost, w.home);
  const wall = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, ...back, ...w.rivets.map(dot), glow, ghost, sheetArt), rings = w.rings.map((_, i) => h('button', { class: 'r-ring', type: 'button', onclick: (e: MouseEvent) => { if (!e.detail) pry(i); } }, h('i')));
  const box = h('div', { class: 'r-wall', tabindex: 0, role: 'group', 'aria-label': `Drawing of the fix over the wall. Arrow keys ${kind === 'disc' ? 'turn' : 'slide'} it. When ${need} rings sit on rivets, choose the empty one.` }, wall as unknown as Node, ...rings), info = h('p', { class: 'r-you' }), bar = h('div', { class: 'r-crew' }, h('span', {}, !b.timed ? 'No hurry' : fresh ? 'Someone may notice' : 'Repair crew'), h('i')); b.root.toggleAttribute('data-slow', !b.timed);
  b.root.append(h('div', { class: 'r-work' }, box), h('div', { class: 'r-foot' }, info, bar));
  const show = () => {
    pose(sheetArt, at); const m = matches(w, at), n = m.filter(Boolean).length, gap = away(w, at), ok = gap < 0.5; w.rings.forEach((p, i) => { const q = place(w, p, at); rings[i].style.left = `${(q.x / W) * 100}%`; rings[i].style.top = `${(q.y / H) * 100}%`; rings[i].toggleAttribute('data-hit', m[i]); rings[i].toggleAttribute('data-empty', ok && i === w.hole); rings[i].setAttribute('aria-label', `Ring ${i + 1}, ${m[i] ? 'on a rivet' : 'empty'}`); });
    if (n > hits) job.sound.tap(); hits = n; info.textContent = ok ? `All ${need} sit. One is empty.` : `${Math.min(n, need)} of ${need} on rivets`; box.style.setProperty('--warm', String(clamp(1 - gap / 44)));
    if (gap < best - 12) { best = gap; if (gap < 60) b.progress(); }
    if (ok !== set) { set = ok; box.toggleAttribute('data-set', ok); if (ok) { b.progress(); job.sound.good(); navigator.vibrate?.(18); b.say(`It fits. ${need} rings sit on rivets. Press the empty one.`); } else b.say('It slipped off again. Bring the rings back onto the rivets.'); } else if (!ok && gap < 34 !== close) { close = gap < 34; if (close) b.say('Very close. A little more.'); }
  };
  const put = (p: Pose) => { at = limits(kind, p); if (away(w, at) < w.snap) at = { ...w.home }; show(); };
  const angle = (p: Spot) => Math.atan2(p.y * (W / box.clientWidth) - CY, p.x * (W / box.clientWidth) - CX); let raw = { ...at }, last = 0;
  drag(life, box, { start(p) { hold = p; moved = 0; raw = { ...at }; last = angle(p); }, move(p) { if (!hold) return; const k = W / box.clientWidth; moved = Math.max(moved, Math.hypot(p.x - hold.x, p.y - hold.y)); if (moved <= 4) return; if (kind === 'disc') { raw.a += wrap(angle(p) - last); last = angle(p); put(raw); } else put({ a: 0, x: raw.x + (p.x - hold.x) * k, y: raw.y + (p.y - hold.y) * k }); },
    end() { const p = hold; hold = undefined; if (!p || moved > 8) return; const k = W / box.clientWidth, d = w.rings.map((r) => { const q = place(w, r, at); return Math.hypot(q.x - p.x * k, q.y - p.y * k); }), i = d.indexOf(Math.min(...d)); if (d[i] < 26) pry(i); } });
  const keys = holdKeys(life, box, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']); box.focus({ preventScroll: true });
  const finish = (found: boolean) => { box.setAttribute('data-open', ''); b.end(found ? wallSkill(w, wrong, time, b.timed) : 0.1, fresh ? (!found ? 'Somebody noticed the knocking in time, and that is why it pays to watch the doors that have no fix yet.' : wrong ? 'You found the gap after some knocking, and those knocks are what defenders can see even when there is no fix.' : 'You found a gap that nobody has closed yet, and until a fix exists the best defense is having little behind that wall.') : !found && wrong >= 4 ? 'You knocked on solid wall too often, and strange knocks on a public website are something defenders can see.' : !found ? 'The repair crew closed the hole first, and installing updates quickly is exactly how a company wins this race.' : wrong ? 'You found the hole after some knocking, and strange knocks on a public website are something defenders can see.' : 'The published fix showed you where the hole was, and that is why an update that waits a month is an open window.'); };
  let busy = 0; function pry(i: number) { if (life.over || performance.now() < busy) return; busy = performance.now() + 250; if (set && i === w.hole) { rings[i].setAttribute('data-found', ''); finish(true); return; } wrong++; job.sound.bad(); rings[i].classList.remove('no'); void rings[i].offsetWidth; rings[i].classList.add('no'); b.say(set ? 'That one sits on a rivet. Press the ring that is empty.' : `Not yet. First ${kind === 'disc' ? 'turn' : 'slide'} the drawing until ${need} rings turn green.`); if (b.timed && wrong >= 4) finish(false); }
  b.assist(() => b.say(set ? 'The empty ring is the hole. Press it.' : kind === 'disc' ? 'Turn the arrow on the plate toward the glow.' : 'Try the part of the wall that glows.'), () => { b.say(set ? 'Press the ring that blinks.' : 'Bring the drawing onto the dashed outline.'); if (set) rings[w.hole].classList.add('r-hint'); });
  life.tick((dt) => {
    if (life.over) return; if (b.live) time += dt; const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) { raw = kind === 'disc' ? { ...raw, a: raw.a + (kx || ky) * 0.8 * dt } : limits(kind, { a: 0, x: raw.x + kx * 60 * dt, y: raw.y + ky * 60 * dt }); put(raw); } else if (!hold) raw = { ...at };
    if (b.timed) { (bar.lastElementChild as HTMLElement).style.setProperty('--p', String(clamp(time / w.limit))); if (time >= w.limit) finish(false); }
  });
  show(); return stopper(b);
};
export const tracing: Tool = { id: 'tracing', name: 'Tracing sheet', what: 'Lays a published fix over a wall to find the hole nobody closed.', side: 'attacker', icon: 'M3 3h10v10H3zM7 7h10v10H7zM12 12v.01', fits: (m) => redTool(m) === 'tracing', open };
