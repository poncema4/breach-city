import { h } from '../../ui/dom';
import { dice } from '../kit';
import { kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, rank, stopper, svg, type Open, type Spot, type Tool } from './shared';

/** The maker published a drawing of the fix. Lay it over the wall until the rivets line up. The ring without a rivet is the hole. */

export const W = 300, H = 200, SW = 158, SH = 138, SNAP = 7;
export interface Wall { rivets: Spot[]; rings: Spot[]; hole: number; home: Spot; start: Spot; limit: number }
/** How many rings sit on a rivet when the sheet lies at `at`. */
export const matches = (w: Wall, at: Spot, slack = SNAP) => w.rings.map((r) => w.rivets.some((v) => Math.hypot(v.x - r.x - at.x, v.y - r.y - at.y) <= slack));
export const count = (w: Wall, at: Spot) => matches(w, at).filter(Boolean).length;

export function makeWall(seed: number, level: 0 | 1 | 2): Wall {
  const r = dice(seed), n = [5, 6, 6][level], extra = [4, 7, 10][level]; let last: Wall | undefined;
  for (let tries = 0; tries < 300; tries++) {
    const home = { x: 8 + r() * (W - SW - 16), y: 6 + r() * (H - SH - 12) }, rings: Spot[] = [], rivets: Spot[] = [], far = (p: Spot, list: Spot[], d: number) => list.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= d);
    for (let k = 0; k < 500 && rings.length < n; k++) { const p = { x: 20 + r() * (SW - 40), y: 20 + r() * (SH - 40) }; if (far(p, rings, 42)) rings.push(p); } if (rings.length < n) continue;
    const hole = Math.floor(r() * n), gap = { x: rings[hole].x + home.x, y: rings[hole].y + home.y }; rings.forEach((p, i) => { if (i !== hole) rivets.push({ x: p.x + home.x, y: p.y + home.y }); });
    for (let k = 0; k < 600 && rivets.length < n - 1 + extra; k++) { const p = { x: 12 + r() * (W - 24), y: 12 + r() * (H - 24) }; if (far(p, rivets, 25) && far(p, [gap], 30)) rivets.push(p); }
    // Another place where nearly everything lines up would be unfair, so such walls are thrown away.
    const w: Wall = { rivets, rings, hole, home, start: home.x > (W - SW) / 2 ? { x: 2, y: H - SH - 2 } : { x: W - SW - 2, y: 2 }, limit: [48, 42, 36][level] }; let rival = 0;
    for (let x = 0; x <= W - SW; x += 4) for (let y = 0; y <= H - SH; y += 4) if (Math.hypot(x - home.x, y - home.y) > 14) rival = Math.max(rival, count(w, { x, y })); last = w; if (rival <= n - 3) return w;
  }
  return last!;
}
export const near = (w: Wall, at: Spot) => Math.hypot(at.x - w.home.x, at.y - w.home.y) <= SNAP;
export const wallSkill = (w: Wall, wrong: number, time: number, found: boolean, calm = false) => clamp(!found ? 0.1 : 1 - wrong * 0.25 - (calm ? 0 : clamp((time / w.limit - 0.55) / 0.45) * 0.35), 0.05);

const open: Open = (job, stage, done) => {
  const fresh = ['climb', 'window'].includes(kindOf(job.move)), w = makeWall(job.seed, rank(job.level)), b = bench('tracing', job, stage, done, fresh ? 'Slide the maker\'s plan over the wall until the rivets line up.' : 'Slide the drawing of the fix over the wall until the rivets line up.'), { life } = b; let at = { ...w.start }, hits = 0, wrong = 0, time = 0, set = false, hold: Spot | undefined, moved = 0;
  const dot = (p: Spot) => svg('g', {}, svg('circle', { cx: p.x, cy: p.y + 1.2, r: 7, fill: '#1d2d38' }), svg('circle', { cx: p.x, cy: p.y, r: 6.5, fill: '#8ea3ae' }), svg('circle', { cx: p.x - 1.6, cy: p.y - 1.8, r: 2.4, fill: '#cfdadd' }));
  const seams = svg('path', { d: 'M0 66H300M0 133H300M100 0V66M210 0V66M60 66V133M170 66V133M250 66V133M120 133V200M220 133V200', stroke: '#2a4150', 'stroke-width': 2.5, fill: 'none' }), wall = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, svg('rect', { width: W, height: H, fill: '#3b5565' }), seams, ...w.rivets.map(dot));
  const rings = w.rings.map((p, i) => h('button', { class: 'r-ring', type: 'button', 'aria-label': `Ring ${i + 1}`, style: `left:${(p.x / SW) * 100}%;top:${(p.y / SH) * 100}%`, onclick: () => { if (moved < 6) pry(i); } }, h('i')));
  const sheet = h('div', { class: 'r-sheet', tabindex: 0, role: 'group', 'aria-label': 'Drawing of the fix. Arrow keys slide it. When it lines up, choose the ring without a rivet.', style: `width:${(SW / W) * 100}%;height:${(SH / H) * 100}%` }, ...rings), box = h('div', { class: 'r-wall' }, wall as unknown as Node, sheet), info = h('p', { class: 'r-you' }), bar = h('div', { class: 'r-crew' }, h('span', {}, job.calm ? 'No hurry' : fresh ? 'Someone may notice' : 'Repair crew'), h('i'));
  b.root.append(h('div', { class: 'r-work' }, box), h('div', { class: 'r-foot' }, info, bar));
  const show = () => { sheet.style.left = `${(at.x / W) * 100}%`; sheet.style.top = `${(at.y / H) * 100}%`; const m = matches(w, at), n = m.filter(Boolean).length; if (n > hits) job.sound.tap(); hits = n; m.forEach((v, i) => rings[i].toggleAttribute('data-hit', v)); info.textContent = `${n} of ${w.rings.length} on a rivet`; const ok = near(w, at); if (ok !== set) { set = ok; box.toggleAttribute('data-set', ok); if (ok) b.say('It lines up. Press the ring with no rivet under it.'); } };
  const put = (p: Spot) => { at = { x: clamp(p.x, 0, W - SW), y: clamp(p.y, 0, H - SH) }; if (Math.hypot(at.x - w.home.x, at.y - w.home.y) < SNAP) at = { ...w.home }; show(); };
  let raw = { ...at }; drag(life, box, { start(p) { hold = p; moved = 0; raw = { ...at }; }, move(p) { if (!hold) return; const k = W / box.clientWidth; moved = Math.max(moved, Math.hypot(p.x - hold.x, p.y - hold.y)); if (moved > 3) put({ x: raw.x + (p.x - hold.x) * k, y: raw.y + (p.y - hold.y) * k }); }, end() { const p = hold; hold = undefined; if (!p || moved >= 6) return; const k = W / box.clientWidth, x = p.x * k - at.x, y = p.y * k - at.y, d = w.rings.map((r) => Math.hypot(r.x - x, r.y - y)), i = d.indexOf(Math.min(...d)); if (d[i] < 24) pry(i); } });
  const keys = holdKeys(life, sheet, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']); sheet.focus({ preventScroll: true });
  const finish = (found: boolean) => { box.setAttribute('data-open', ''); b.end(wallSkill(w, wrong, time, found, job.calm), fresh ? (!found ? 'Somebody noticed the knocking in time, and that is why it pays to watch the doors that have no fix yet.' : wrong ? 'You found the gap after some knocking, and those knocks are what defenders can see even when there is no fix.' : 'You found a gap that nobody has closed yet, and until a fix exists the best defense is having little behind that wall.') : !found && wrong >= 4 ? 'You knocked on solid wall too often, and strange knocks on a public website are something defenders can see.' : !found ? 'The repair crew closed the hole first, and installing updates quickly is exactly how a company wins this race.' : wrong ? 'You found the hole after some knocking, and strange knocks on a public website are something defenders can see.' : 'The published fix showed you where the hole was, and that is why an update that waits a month is an open window.'); };
  let busy = 0; function pry(i: number) { if (life.over || performance.now() < busy) return; busy = performance.now() + 250; const under = matches(w, at)[i]; if (near(w, at) && i === w.hole) { rings[i].setAttribute('data-found', ''); finish(true); } else { wrong++; job.sound.bad(); rings[i].classList.remove('no'); void rings[i].offsetWidth; rings[i].classList.add('no'); b.say(near(w, at) ? 'That rivet holds. Look for the empty ring.' : under ? 'That rivet holds. Line up more of them.' : 'Solid wall. Line up more rivets first.'); if (wrong >= 4) finish(false); } }
  life.tick((dt) => { if (life.over) return; if (b.live) time += dt; const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) { raw = { x: clamp(raw.x + kx * 60 * dt, 0, W - SW), y: clamp(raw.y + ky * 60 * dt, 0, H - SH) }; put(raw); } else if (!hold) raw = { ...at }; if (!job.calm) { (bar.lastElementChild as HTMLElement).style.setProperty('--p', String(clamp(time / w.limit))); if (time >= w.limit) finish(false); } });
  show(); return stopper(b);
};
export const tracing: Tool = { id: 'tracing', name: 'Tracing sheet', what: 'Lays a published fix over a wall to find the hole nobody closed.', side: 'attacker', icon: 'M3 3h10v10H3zM7 7h10v10H7zM12 12v.01', fits: (m) => redTool(m) === 'tracing', open };
