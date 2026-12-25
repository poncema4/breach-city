import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, hint, rank, stopper, svg, variant, type Open, type Spot, type Tool } from './shared';

/**
 * Walk through a small network plan. Every step you take, the guards take one too. Busy roads hide you, quiet ones give you away.
 * Three towns: a grid of streets, a harbor built in rings, and islands joined by bridges.
 */

export const KINDS = ['grid', 'rings', 'islands'] as const;
export type Kind = (typeof KINDS)[number];
export interface Plan { kind: Kind; spots: Spot[]; edges: Map<number, Map<number, boolean>>; start: number; goal: number; guards: number[][]; best: { cost: number; steps: number; quiet: number } }
export interface Walk { at: number; t: number; steps: number; quiet: number; seen: number; trail: number[] }
/** Each guard walks a round of four steps. */
export const BEAT = 4;
const cost = (busy: boolean, seen: boolean) => (busy ? 0.1 : 1) + (seen ? 4 : 0);
export const guardAt = (g: number[], t: number) => g[t % BEAT];
export const met = (p: Plan, from: number, to: number, t: number) => p.guards.some((g) => guardAt(g, t + 1) === to || (guardAt(g, t + 1) === from && guardAt(g, t) === to));

/** The cheapest way through from any place and moment, counting the guards. With `blind` the guards and the quiet roads are ignored, as a careless person would. */
export function solve(p: Plan, blind = false, from = p.start, when = 0): { path: number[]; cost: number; steps: number } | undefined {
  const n = p.spots.length, best = new Array<number>(n * BEAT).fill(Infinity), back = new Array<number>(n * BEAT).fill(-1), first = from * BEAT + (when % BEAT), open = [first]; best[first] = 0;
  while (open.length) {
    let i = 0; for (let k = 1; k < open.length; k++) if (best[open[k]] < best[open[i]]) i = k; const q = open.splice(i, 1)[0], at = Math.floor(q / BEAT), t = q % BEAT;
    if (at === p.goal) { const path: number[] = []; for (let k = q; k >= 0; k = back[k]) path.unshift(Math.floor(k / BEAT)); return { path, cost: best[q], steps: path.length - 1 }; }
    for (const [to, busy] of [...p.edges.get(at)!, [at, true] as const]) { if (blind && to === at) continue; const k = to * BEAT + ((t + 1) % BEAT), c = best[q] + (blind ? 1 : cost(busy, met(p, at, to, t)) + 0.02); if (c < best[k] - 1e-9) { best[k] = c; back[k] = q; open.push(k); } }
  }
  return undefined;
}
const walkCost = (p: Plan, path: number[]) => path.slice(1).reduce((a, to, i) => a + cost(to === path[i] || p.edges.get(path[i])!.get(to)!, met(p, path[i], to, i)), 0);
/** Places and possible roads of a town. Positions run from 0 to 1. Places are at least a finger apart. */
function town(kind: Kind, level: 0 | 1 | 2, r: () => number): { spots: Spot[]; roads: [number, number][]; starts: number[]; goals: number[] } {
  const spots: Spot[] = [], roads: [number, number][] = [];
  if (kind === 'grid') { const cols = [4, 5, 5][level], rows = 4; for (let i = 0; i < cols * rows; i++) { spots.push({ x: ((i % cols) + 0.5) / cols, y: (Math.floor(i / cols) + 0.5) / rows }); if ((i + 1) % cols) roads.push([i, i + 1]); if (i + cols < cols * rows) roads.push([i, i + cols]); } return { spots, roads, starts: [0, 1, 2, 3].map((q) => q * cols), goals: [0, 1, 2, 3].map((q) => q * cols + cols - 1) }; }
  if (kind === 'rings') { const out = 10, inn = 5; for (let i = 0; i < out; i++) { const a = (i / out) * 6.283 + 0.314; spots.push({ x: 0.5 + Math.cos(a) * 0.43, y: 0.5 + Math.sin(a) * 0.4 }); roads.push([i, (i + 1) % out]); } for (let i = 0; i < inn; i++) { const a = (i / inn) * 6.283 + 0.628; spots.push({ x: 0.5 + Math.cos(a) * 0.215, y: 0.5 + Math.sin(a) * 0.19 }); roads.push([out + i, out + ((i + 1) % inn)], [out + i, i * 2], [out + i, i * 2 + 1]); } const s = Math.floor(r() * out); return { spots, roads, starts: [s], goals: [(s + 5) % out, (s + 4) % out] }; }
  // Three small islands. Between two of them there are only two bridges.
  const isle = (x: number, y: number) => { const n = spots.length; spots.push({ x: x - 0.075, y: y - 0.115 }, { x: x + 0.075, y: y - 0.115 }, { x: x + 0.075, y: y + 0.115 }, { x: x - 0.075, y: y + 0.115 }); roads.push([n, n + 1], [n + 1, n + 2], [n + 2, n + 3], [n + 3, n]); return n; }, a = isle(0.17, 0.24 + r() * 0.1), b = isle(0.5, 0.72 - r() * 0.06), c = isle(0.83, 0.24 + r() * 0.1), d = isle(0.5, 0.2); roads.push([a + 2, b], [a + 3, b + 3], [b + 1, c + 3], [b + 2, c + 2], [a + 1, d], [a + 2, d + 3], [d + 1, c], [d + 2, c + 3], [d + 3, b], [d + 2, b + 1]); return { spots, roads, starts: [a, a + 3], goals: [c + 1, c + 2] };
}
/** Draws towns until one has a way through that no guard sees. */
export function makePlan(seed: number, level: 0 | 1 | 2, kind: Kind = 'grid'): Plan {
  const r = dice(seed), count = [1, 2, 3][level];
  for (let tries = 0; ; tries++) {
    const { spots, roads, starts, goals } = town(kind, level, r), edges = new Map(spots.map((_, i) => [i, new Map<number, boolean>()])); for (const [a, b] of roads) if (kind === 'islands' || r() > 0.14) { const busy = r() < 0.52; edges.get(a)!.set(b, busy); edges.get(b)!.set(a, busy); }
    const start = starts[Math.floor(r() * starts.length)], goal = goals[Math.floor(r() * goals.length)], near = new Set([start, goal, ...edges.get(start)!.keys()]), guards: number[][] = [];
    for (const a of shuffle(spots.map((_, k) => k), r)) {
      if (guards.length >= count) break; const rounds: number[][] = []; for (const b of edges.get(a)!.keys()) for (const c of edges.get(b)!.keys()) if (c !== a) { rounds.push([a, b, c, b]); for (const d of edges.get(c)!.keys()) if (d !== b && edges.get(d)!.has(a)) rounds.push([a, b, c, d]); }
      const free = rounds.filter((g) => !g.some((x) => near.has(x))); if (!free.length) continue; const g = free[Math.floor(r() * free.length)], turn = Math.floor(r() * BEAT), beat = g.map((_, k) => g[(k + turn) % BEAT]); if (!guards.some((o) => o.some((x, k) => x === beat[k]))) guards.push(beat);
    }
    const p: Plan = { kind, spots, edges, start, goal, guards, best: { cost: 0, steps: 0, quiet: 0 } }, best = solve(p); if (!best) continue; const clean = walkCost(p, best.path), quiet = best.path.slice(1).filter((to, i) => edges.get(best.path[i])!.get(to) === false).length; p.best = { cost: clean, steps: best.steps, quiet };
    // A fair town: nobody has to be seen, two quiet roads at most, and not too long. Early on it also has a tempting way that is worse.
    if (clean >= 4 || quiet > 2 || best.steps > [8, 11, 12][level] || best.steps < 3 || (guards.length < count && tries < 200)) continue; if (tries > 150 || walkCost(p, solve(p, true)!.path) > clean + 1.5) return p;
  }
}
export const begin = (p: Plan): Walk => ({ at: p.start, t: 0, steps: 0, quiet: 0, seen: 0, trail: [p.start] });
/** One step, or one moment of waiting. Returns false when no road goes there. */
export function step(p: Plan, w: Walk, to: number): boolean {
  if (to !== w.at && !p.edges.get(w.at)!.has(to)) return false; const busy = to === w.at || p.edges.get(w.at)!.get(to)!; if (!busy) w.quiet++; if (met(p, w.at, to, w.t)) w.seen++; w.at = to; w.t++; w.steps++; w.trail.push(to); return true;
}
export const walkSkill = (p: Plan, w: Walk) => clamp((w.at === p.goal ? 1 : 0.25) - Math.max(0, w.quiet - p.best.quiet) * 0.13 - w.seen * 0.3 - Math.max(0, w.steps - p.best.steps - 3) * 0.03, 0.05);
export const LIMIT = 30;
/** The last words about a walk. They are true for the way that was really taken. */
export function walkNote(p: Plan, w: Walk, money = false): string {
  const over = w.quiet - p.best.quiet, roads = `${w.quiet === 1 ? 'one' : w.quiet} quiet road${w.quiet === 1 ? '' : 's'}`;
  if (w.at !== p.goal) return 'You used up all your steps, and every extra step inside a network is one more chance to be noticed.';
  if (money) return w.seen ? 'A bank check crossed the money on its way, and a fast call to the bank is often what brings it back.' : over > 0 ? `The money is through, and it used ${roads}. Accounts that are hardly ever used stand out, and a bank may look there first.` : 'The money hopped through ordinary looking accounts, and after a few hops it is very hard to call back.';
  if (w.seen) return 'A guard crossed your path, and checkpoints inside a network are what stop one lost laptop from becoming a lost company.';
  if (over > 0) return 'You got there on quiet roads, and two laptops that never talk to each other suddenly talking is a strong alarm.';
  return w.quiet ? `You took ${roads} and stayed on busy ones for the rest. An intruder in normal traffic is very hard to tell from staff.` : 'You stayed on roads that people use all day, and an intruder in normal traffic is very hard to tell from staff.';
}

const open: Open = (job, stage, done) => {
  const f = family(job.move), money = f === 'move-money', kind = variant('routes', job.seed, KINDS), p = makePlan(job.seed, rank(job.level), kind), w = begin(p), b = bench('routes', job, stage, done, `${money ? 'Bring the money' : 'Walk'} to the green door. Thick roads are busy and hide you, dotted ones do not. Never step where a lantern goes.`), { life } = b;
  const X = (i: number) => p.spots[i].x, Y = (i: number) => p.spots[i].y, roads = svg('svg', { class: 'r-roads', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), trail = svg('polyline', { class: 'trail', points: '' }), line = (a: number, z: number, cls: string) => svg('line', { x1: X(a) * 100, y1: Y(a) * 100, x2: X(z) * 100, y2: Y(z) * 100, class: cls });
  for (const [a, m] of p.edges) for (const [to, busy] of m) if (a < to) roads.append(line(a, to, busy ? 'busy' : 'quiet')); for (const g of p.guards) g.forEach((a, k) => roads.append(line(a, g[(k + 1) % BEAT], 'round'))); roads.append(trail);
  const spots = p.spots.map((q, i) => h('button', { class: `r-spot${i === p.goal ? ' goal' : ''}`, type: 'button', style: `left:${q.x * 100}%;top:${q.y * 100}%`, onclick: (e: MouseEvent) => { if (!e.detail) go(i); } }, h('i')));
  const me = h('div', { class: 'r-me', 'aria-hidden': 'true' }), patrol = p.guards.map(() => h('div', { class: 'r-guard', 'aria-hidden': 'true' }, h('i'))), map = h('div', { class: 'r-map', role: 'group', 'aria-label': 'Network plan. Arrow keys move, Space waits.' }, roads as unknown as Node, ...spots, ...patrol, me), noise = gauge('Noise', 0.5), wait = h('button', { class: 'k-key', type: 'button', onclick: () => go(w.at) }, 'Wait a step');
  b.root.append(h('div', { class: 'r-work' }, map), h('div', { class: 'r-foot' }, noise.el, wait)); let lock = 0, told = 0;
  const show = () => {
    const put = (el: HTMLElement, i: number) => { el.style.left = `${X(i) * 100}%`; el.style.top = `${Y(i) * 100}%`; }; put(me, w.at); patrol.forEach((g, k) => { const a = guardAt(p.guards[k], w.t), n = guardAt(p.guards[k], w.t + 1); put(g, a); g.style.setProperty('--a', `${(Math.atan2((Y(n) - Y(a)) * (map.clientHeight || 1), (X(n) - X(a)) * (map.clientWidth || 1)) * 180) / Math.PI}deg`); });
    trail.setAttribute('points', w.trail.map((i) => `${X(i) * 100},${Y(i) * 100}`).join(' ')); noise.set(w.quiet * 0.11 + w.seen * 0.27);
    spots.forEach((s, i) => { const near = p.edges.get(w.at)!.get(i), here = p.guards.some((q) => guardAt(q, w.t) === i), next = near !== undefined && met(p, w.at, i, w.t); s.toggleAttribute('data-near', near !== undefined); s.toggleAttribute('data-me', i === w.at); s.tabIndex = i === w.at || near !== undefined ? 0 : -1; s.setAttribute('aria-label', `Place ${i + 1}${i === p.goal ? ', the goal' : ''}${i === w.at ? ', you are here' : ''}${near === undefined ? '' : near ? ', busy road' : ', quiet road'}${here ? ', guard' : next ? ', a guard comes here next' : ''}`); });
  }; show(); life.later(60, show); spots[w.at].focus({ preventScroll: true });
  const end = () => { b.say(w.at === p.goal ? 'You are at the green door.' : 'No steps are left.'); b.end(walkSkill(p, w), walkNote(p, w, money)); };
  function go(i: number) {
    if (life.over || performance.now() < lock) return; const q = w.quiet, s = w.seen; if (!step(p, w, i)) return; lock = performance.now() + (job.calm ? 90 : 170); b.progress(); show(); spots[w.at].focus({ preventScroll: true });
    if (w.seen > s) { job.sound.bad(); map.classList.remove('hit'); void map.offsetWidth; map.classList.add('hit'); b.say(money ? 'The bank looked at that one. Keep moving.' : 'A guard saw you. Keep moving, the door is still open.'); } else { job.sound.tap(); if (w.quiet > q && told < 1) { told++; b.say('A quiet road. That stands out a little.'); } } if (b.timed && w.at !== p.goal && [10, 4].includes(LIMIT - w.steps)) b.say(`${LIMIT - w.steps} steps are left. Waiting counts as a step too.`); if (w.at === p.goal || (b.timed && w.steps >= LIMIT)) end();
  }
  b.assist(() => b.say('Wait when a lantern blocks the way. Each lantern walks its yellow line and points where it goes next.'), () => { const way = solve(p, false, w.at, w.t); if (!way) return; const to = way.path[1]; if (to === w.at) { b.say('Wait one step now. Then the way is free.'); hint(wait); } else { b.say('The place that glows is a safe next step.'); hint(spots[to]); } });
  // Drawing the way with one finger is the same as walking it. A single press walks one step.
  let down: Spot | undefined, walked = false; const at = (q: Spot, far: number) => { const d = spots.map((_, i) => Math.hypot(q.x - 6 - X(i) * map.clientWidth, q.y - 6 - Y(i) * map.clientHeight)), k = d.indexOf(Math.min(...d)); return d[k] < far ? k : -1; };
  drag(life, map, { start(q) { down = q; walked = false; }, move(q) { const k = at(q, 19); if (k >= 0 && k !== w.at && Math.hypot(q.x - down!.x, q.y - down!.y) > 14) { walked = true; go(k); } }, end() { if (!walked && down) { const k = at(down, 30); if (k >= 0) go(k); } down = undefined; } });
  life.on<KeyboardEvent>(map, 'keydown', (e) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ' ': [0, 0] } as Record<string, [number, number]>)[e.key]; if (!d) return; if (e.key === ' ' && document.activeElement !== spots[w.at] && spots.includes(document.activeElement as HTMLButtonElement)) return; e.preventDefault(); e.stopPropagation(); if (e.key === ' ') { go(w.at); return; }
    // The road that points most nearly the same way as the key.
    let to = -1, most = 0.45; for (const k of p.edges.get(w.at)!.keys()) { const x = (X(k) - X(w.at)) * map.clientWidth, y = (Y(k) - Y(w.at)) * map.clientHeight, c = (x * d[0] + y * d[1]) / (Math.hypot(x, y) || 1); if (c > most) { most = c; to = k; } } if (to >= 0) go(to);
  });
  return stopper(b);
};
export const routes: Tool = { id: 'routes', name: 'Route table', what: 'Plans a quiet way from one place to the next.', side: 'attacker', icon: 'M4.5 15.5h5v-6h6v-4M4.5 14v3M3 15.5h3M13.3 5.5l2.2-2.5 2.2 2.5M9.5 9.5v.01', fits: (m) => redTool(m) === 'routes', open };
