import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, rank, stopper, svg, type Open, type Spot, type Tool } from './shared';

/** Walk through a small network plan. Every step you take, the guards take one too. Busy roads hide you, quiet ones give you away. */

export interface Plan { cols: number; rows: number; edges: Map<number, Map<number, boolean>>; start: number; goal: number; guards: number[][]; best: { cost: number; steps: number; quiet: number } }
export interface Walk { at: number; t: number; steps: number; quiet: number; seen: number; trail: number[] }
/** Each guard walks a round of four steps. */
export const BEAT = 4;
const cost = (busy: boolean, seen: boolean) => (busy ? 0.1 : 1) + (seen ? 4 : 0);
export const guardAt = (g: number[], t: number) => g[t % BEAT];
export const met = (p: Plan, from: number, to: number, t: number) => p.guards.some((g) => guardAt(g, t + 1) === to || (guardAt(g, t + 1) === from && guardAt(g, t) === to));

/** The cheapest way through, counting the guards. With `blind` the guards and the quiet roads are ignored, as a careless person would. */
export function solve(p: Plan, blind = false): { path: number[]; cost: number; steps: number } | undefined {
  const n = p.cols * p.rows, best = new Array<number>(n * BEAT).fill(Infinity), back = new Array<number>(n * BEAT).fill(-1), open = [p.start * BEAT]; best[p.start * BEAT] = 0;
  while (open.length) {
    let i = 0; for (let k = 1; k < open.length; k++) if (best[open[k]] < best[open[i]]) i = k; const q = open.splice(i, 1)[0], at = Math.floor(q / BEAT), t = q % BEAT;
    if (at === p.goal) { const path: number[] = []; for (let k = q; k >= 0; k = back[k]) path.unshift(Math.floor(k / BEAT)); return { path, cost: best[q], steps: path.length - 1 }; }
    for (const [to, busy] of [...p.edges.get(at)!, [at, true] as const]) { if (blind && to === at) continue; const k = to * BEAT + ((t + 1) % BEAT), c = best[q] + (blind ? 1 : cost(busy, met(p, at, to, t)) + 0.02); if (c < best[k] - 1e-9) { best[k] = c; back[k] = q; open.push(k); } }
  }
  return undefined;
}
const walkCost = (p: Plan, path: number[]) => path.slice(1).reduce((a, to, i) => a + cost(to === path[i] || p.edges.get(path[i])!.get(to)!, met(p, path[i], to, i)), 0);

export function makePlan(seed: number, level: 0 | 1 | 2): Plan {
  const r = dice(seed), cols = [4, 5, 5][level], rows = 4, n = cols * rows, count = [1, 2, 3][level]; let last: Plan | undefined;
  for (let tries = 0; tries < 400; tries++) {
    const edges = new Map(Array.from({ length: n }, (_, i) => [i, new Map<number, boolean>()])), link = (a: number, b: number) => { const busy = r() < 0.5; edges.get(a)!.set(b, busy); edges.get(b)!.set(a, busy); };
    for (let i = 0; i < n; i++) { if ((i + 1) % cols && r() > 0.16) link(i, i + 1); if (i + cols < n && r() > 0.16) link(i, i + cols); }
    const start = Math.floor(r() * rows) * cols, goal = Math.floor(r() * rows) * cols + cols - 1, near = new Set([start, goal, ...edges.get(start)!.keys()]), guards: number[][] = [];
    for (const i of shuffle(Array.from({ length: n }, (_, k) => k), r)) {
      if (guards.length >= count) break; const a = i, b = i + 1, c = i + cols + 1, d = i + cols, square = b % cols && d < n && edges.get(a)!.has(b) && edges.get(b)!.has(c) && edges.get(c)!.has(d) && edges.get(d)!.has(a), line = i % cols < cols - 2 && edges.get(a)!.has(b) && edges.get(b)!.has(b + 1), drop = d + cols < n && edges.get(a)!.has(d) && edges.get(d)!.has(d + cols);
      const rounds = [square && [a, b, c, d], line && [a, b, b + 1, b], drop && [a, d, d + cols, d]].filter((x): x is number[] => !!x); if (!rounds.length) continue; const g = rounds[Math.floor(r() * rounds.length)], turn = Math.floor(r() * BEAT), beat = g.map((_, k) => g[(k + turn) % BEAT]);
      if (!beat.some((x) => near.has(x)) && !guards.some((o) => o.some((x, k) => x === beat[k]))) guards.push(beat);
    }
    const p: Plan = { cols, rows, edges, start, goal, guards, best: { cost: 0, steps: 0, quiet: 0 } }, best = solve(p); if (!best) continue; const clean = walkCost(p, best.path); p.best = { cost: clean, steps: best.steps, quiet: best.path.slice(1).filter((to, i) => edges.get(best.path[i])!.get(to) === false).length }; const careless = solve(p, true)!;
    if (guards.length === count && clean < 2.6 && best.steps <= [8, 10, 11][level]) { last = p; if (walkCost(p, careless.path) > clean + 1.5) return p; }
  }
  return last!;
}
export const begin = (p: Plan): Walk => ({ at: p.start, t: 0, steps: 0, quiet: 0, seen: 0, trail: [p.start] });
/** One step, or one moment of waiting. Returns false when no road goes there. */
export function step(p: Plan, w: Walk, to: number): boolean {
  if (to !== w.at && !p.edges.get(w.at)!.has(to)) return false; const busy = to === w.at || p.edges.get(w.at)!.get(to)!; if (!busy) w.quiet++; if (met(p, w.at, to, w.t)) w.seen++; w.at = to; w.t++; w.steps++; w.trail.push(to); return true;
}
export const walkSkill = (p: Plan, w: Walk) => clamp((w.at === p.goal ? 1 : 0.25) - Math.max(0, w.quiet - p.best.quiet) * 0.11 - w.seen * 0.27 - Math.max(0, w.steps - p.best.steps - 2) * 0.03, 0.05);
export const LIMIT = 26;

const open: Open = (job, stage, done) => {
  const f = family(job.move), money = f === 'move-money', p = makePlan(job.seed, rank(job.level)), w = begin(p), b = bench('routes', job, stage, done, money ? 'Pass the money on, account by account. Thick roads look normal.' : 'Reach the green door. On thick, busy roads nobody notices you.'), { life } = b;
  const X = (i: number) => ((i % p.cols) + 0.5) / p.cols, Y = (i: number) => (Math.floor(i / p.cols) + 0.5) / p.rows, roads = svg('svg', { class: 'r-roads', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), trail = svg('polyline', { class: 'trail', points: '' });
  for (const [a, m] of p.edges) for (const [to, busy] of m) if (a < to) roads.append(svg('line', { x1: X(a) * 100, y1: Y(a) * 100, x2: X(to) * 100, y2: Y(to) * 100, class: busy ? 'busy' : 'quiet' })); roads.append(trail);
  const spots = Array.from({ length: p.cols * p.rows }, (_, i) => h('button', { class: `r-spot${i === p.goal ? ' goal' : ''}`, type: 'button', style: `left:${X(i) * 100}%;top:${Y(i) * 100}%`, onclick: (e: MouseEvent) => { if (!e.detail) go(i); } }, h('i')));
  const me = h('div', { class: 'r-me', 'aria-hidden': 'true' }), patrol = p.guards.map(() => h('div', { class: 'r-guard', 'aria-hidden': 'true' }, h('i'))), map = h('div', { class: 'r-map', role: 'group', 'aria-label': 'Network plan. Arrow keys move, Space waits.' }, roads as unknown as Node, ...spots, ...patrol, me), noise = gauge('Noise', 0.5), wait = h('button', { class: 'k-key', type: 'button', onclick: () => go(w.at) }, 'Wait a step');
  b.root.append(h('div', { class: 'r-work' }, map), h('div', { class: 'r-foot' }, noise.el, wait)); let lock = 0, told = 0;
  const show = () => {
    const put = (el: HTMLElement, i: number) => { el.style.left = `${X(i) * 100}%`; el.style.top = `${Y(i) * 100}%`; }; put(me, w.at); patrol.forEach((g, k) => { const a = guardAt(p.guards[k], w.t), n = guardAt(p.guards[k], w.t + 1); put(g, a); g.style.setProperty('--a', `${n === a + 1 ? 0 : n === a - 1 ? 180 : n > a ? 90 : 270}deg`); });
    trail.setAttribute('points', w.trail.map((i) => `${X(i) * 100},${Y(i) * 100}`).join(' ')); noise.set(w.quiet * 0.11 + w.seen * 0.27);
    spots.forEach((s, i) => { const near = p.edges.get(w.at)!.get(i), g = p.guards.some((q) => guardAt(q, w.t) === i), row = String.fromCharCode(65 + Math.floor(i / p.cols)); s.toggleAttribute('data-near', near !== undefined); s.toggleAttribute('data-me', i === w.at); s.tabIndex = i === w.at ? 0 : -1; s.setAttribute('aria-label', `${row}${(i % p.cols) + 1}${i === p.goal ? ', the goal' : ''}${i === w.at ? ', you are here' : ''}${near === undefined ? '' : near ? ', busy road' : ', quiet road'}${g ? ', guard' : ''}`); });
  }; show(); spots[w.at].focus({ preventScroll: true });
  const end = () => { const k = walkSkill(p, w), over = w.quiet - p.best.quiet; b.end(k, w.at !== p.goal ? 'You wandered too long, and every extra step inside a network is one more chance to be noticed.' : money ? (w.seen ? 'A bank check crossed the money on its way, and a fast call to the bank is often what brings it back.' : 'The money hopped through ordinary looking accounts, and after a few hops it is very hard to call back.') : w.seen ? 'A guard crossed your path, and checkpoints inside a network are what stop one lost laptop from becoming a lost company.' : over > 0 ? 'You got there on quiet roads, and two laptops that never talk to each other suddenly talking is a strong alarm.' : 'You stayed on roads that people use all day, and an intruder in normal traffic is very hard to tell from staff.'); };
  function go(i: number) { if (life.over || performance.now() < lock) return; const q = w.quiet, s = w.seen; if (!step(p, w, i)) return; lock = performance.now() + (job.calm ? 90 : 170); show(); spots[w.at].focus({ preventScroll: true }); if (w.seen > s) { job.sound.bad(); map.classList.remove('hit'); void map.offsetWidth; map.classList.add('hit'); b.say(money ? 'The bank looked at that one. Keep moving.' : 'A guard saw you. Keep moving.'); } else { job.sound.tap(); if (w.quiet > q && told < 1) { told++; b.say('A quiet road. That stands out a little.'); } } if (w.at === p.goal || w.steps >= LIMIT) end(); }
  // Drawing the way with one finger is the same as walking it.
  let down: Spot | undefined, walked = false; const at = (q: Spot, far: number) => { const d = spots.map((_, i) => Math.hypot(q.x - 6 - X(i) * map.clientWidth, q.y - 6 - Y(i) * map.clientHeight)), k = d.indexOf(Math.min(...d)); return d[k] < far ? k : -1; };
  drag(life, map, { start(q) { down = q; walked = false; }, move(q) { const k = at(q, 20); if (k >= 0 && k !== w.at && Math.hypot(q.x - down!.x, q.y - down!.y) > 8) { walked = true; go(k); } }, end() { if (!walked && down) { const k = at(down, 26); if (k >= 0) go(k); } down = undefined; } });
  life.on<KeyboardEvent>(map, 'keydown', (e) => { const d = { ArrowLeft: w.at % p.cols ? -1 : 0, ArrowRight: (w.at + 1) % p.cols ? 1 : 0, ArrowUp: -p.cols, ArrowDown: p.cols, ' ': 0 }[e.key]; if (d === undefined) return; e.preventDefault(); e.stopPropagation(); if (d || e.key === ' ') go(w.at + d); });
  return stopper(b);
};
export const routes: Tool = { id: 'routes', name: 'Route table', what: 'Plans a quiet way from one place to the next.', side: 'attacker', icon: 'M4.5 15.5h5v-6h6v-4M4.5 14v3M3 15.5h3M13.3 5.5l2.2-2.5 2.2 2.5M9.5 9.5v.01', fits: (m) => redTool(m) === 'routes', open };
