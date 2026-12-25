import { h } from '../../ui/dom';
import { dice } from '../kit';
import type { Tool } from '../types';
import { odds, SURE, told } from './evidence';
import { bench, guide, between, clamp, covers, draw, LEVELS, paint } from './parts';
import { turn } from './variety';

/** The tripwire net: a few listening posts have to stand where the roads come together. */

/** The three maps: streets from left to right, streams that join on the way down, and rings around a square. */
export const FACES = ['streets', 'streams', 'rings'] as const;
export type Face = typeof FACES[number];
export interface Spot { x: number; y: number; kind: 'gate' | 'spot' | 'goal'; row: number }
/** Every walk is a list of places, from a way in to something worth stealing. */
export interface Plan { face: Face; spots: Spot[]; walks: number[][]; posts: number; best: number }
export const caught = (p: Pick<Plan, 'walks' | 'spots'>, posts: Iterable<number>) => { const set = new Set(posts); return p.walks.filter((w) => w.some((i) => p.spots[i].kind === 'spot' && set.has(i))).length; };
export function bestPosts(p: Pick<Plan, 'walks' | 'spots' | 'posts'>): { count: number; at: number[] } {
  const used = [...new Set(p.walks.flat())].filter((i) => p.spots[i].kind === 'spot'); let best = { count: -1, at: [] as number[] };
  for (let i = 0; i < used.length; i++) for (let k = i + 1; k < used.length; k++) { const count = caught(p, [used[i], used[k]]); if (count > best.count) best = { count, at: [used[i], used[k]] }; } return best;
}
/** Places in layers. Whoever stands in one layer can go to a near place in the next. */
function ground(face: Face, level: 0 | 1 | 2, r: () => number): { layers: number[][]; spots: Spot[]; next(a: number, layer: number): number[] } {
  const spots: Spot[] = [], layers: number[][] = [], add = (x: number, y: number, kind: Spot['kind'], row: number) => { spots.push({ x, y, kind, row }); return spots.length - 1; };
  if (face === 'rings') {
    const ring = (n: number, rx: number, ry: number, kind: Spot['kind'], from: number) => Array.from({ length: n }, (_, i) => { const a = ((i + from) / n) * Math.PI * 2; return add(50 + Math.sin(a) * rx, 50 - Math.cos(a) * ry, kind, i); });
    layers.push(ring(6, 45, 43, 'gate', 0), ring(6, 32, 30, 'spot', 0.5), ring(4, 15, 24, 'spot', 0), [add(50, 50, 'goal', 0)]);
    const angle = (i: number) => Math.atan2(spots[i].x - 50, 50 - spots[i].y), far = (a: number, z: number) => Math.abs(((angle(a) - angle(z) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    return { layers, spots, next: (a, k) => (k === 3 ? layers[3] : layers[k].filter((z) => far(a, z) < 0.95)) };
  }
  const flow = face === 'streams', sizes = flow ? [[5, 4, 3, 3], [5, 4, 4, 3, 3], [5, 4, 4, 4, 3]][level] : [[4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4]][level], deep = sizes.length - 1;
  sizes.forEach((n, k) => layers.push(Array.from({ length: n }, (_, i) => { const end = k === 0 || k === deep, along = 8 + (k / deep) * 84, over = flow ? 10 + ((i + 0.5) / n) * 80 : 13 + i * 24.7, jig = end ? 0 : between(r, -1.8, 1.8); return flow ? add(over + jig, along, k === 0 ? 'gate' : k === deep ? 'goal' : 'spot', i) : add(along + jig, over + jig, k === 0 ? 'gate' : k === deep ? 'goal' : 'spot', i); })));
  return { layers, spots, next: (a, k) => { const key = flow ? 'x' : 'y', reach = flow ? 24 : 30; return layers[k].filter((z) => Math.abs(spots[z][key] - spots[a][key]) < reach); } };
}
export function plan(seed: number, level: 0 | 1 | 2, face: Face = 'streets'): Plan {
  const r = dice(seed), n = [7, 9, 11][level];
  for (let round = 0; ; round++) {
    const g = ground(face, level, r), inner = g.layers.slice(1, -1), open = new Set(g.spots.keys());
    // Some corners are closed today, so the roads squeeze together in places.
    for (const l of inner) for (const i of l) if (l.length > 2 && r() < (level === 0 ? 0.45 : 0.3)) open.delete(i);
    const walks: number[][] = [];
    for (let t = 0; walks.length < n && t < 300; t++) { const w = [g.layers[0][Math.floor(r() * g.layers[0].length)]]; for (let k = 1; k < g.layers.length; k++) { const to = g.next(w[k - 1], k).filter((i) => open.has(i)); if (!to.length) break; w.push(to[Math.floor(r() * to.length)]); } if (w.length === g.layers.length) walks.push(w); }
    if (walks.length < n) continue;
    const p: Plan = { face, spots: g.spots, walks, posts: 2, best: 0 }; p.best = bestPosts(p).count;
    const pair = Math.max(...inner.map((l) => { const load = l.map((x) => walks.filter((w) => w.includes(x)).length).sort((x, y) => y - x); return load[0] + (load[1] ?? 0); })), floor = Math.ceil(n * 0.65), one = Math.max(...inner.flat().map((x) => caught(p, [x])));
    // One post must never do the work of two.
    // Watching the two busiest corners of one row must not be the whole answer, once the first level is behind the player.
    if (one < p.best && p.best >= floor && p.best < n + (level === 0 ? 1 : 0) && (level === 0 || pair < p.best || round > 50) && new Set(walks.map((w) => w[0])).size > 1) return p;
  }
}
/** Trying a few places is part of the job. Only wild guessing costs something. */
export const netSkill = (placed: number) => clamp(1 - Math.max(0, placed - 12) * 0.015, 0.8);

const ZONE: Record<string, string> = { office: 'the office island', core: 'the server island', edge: 'the harbor gate', cloud: 'the cloud platform', port: 'the port' };
/** The way onto each island, and what is worth taking there. */
const ENDS: Record<string, [ways: string[], goals: string[]]> = {
  office: [['Mail gateway', 'VPN gateway', 'Web proxy', 'Server bridge'], ['Grace, FIN-01', 'Helena, EXE-01', 'Ruben, ITD-02', 'Tamsin, HRS-01']], core: [['Server bridge', 'Jump server', 'VPN gateway', 'Update server'], ['Domain controller', 'Backup vault', 'File server', 'Orders database']],
  edge: [['Customers', 'Remote staff', 'Partners', 'Suppliers'], ['VPN gateway', 'Mail gateway', 'Website', 'Partner gateway']], cloud: [['Cable cars', 'Customer login', 'Program keys', 'AI assistant'], ['Key vault', 'Cloud storage', 'Data warehouse', 'Build server']],
  port: [['Port bridge', 'Supplier line', 'Truck gate', 'Archive link'], ['Control room', 'Crane controller', 'Cold store', 'Safety system']],
};
export const net: Tool = {
  id: 'tripwire', name: 'Tripwire net', what: 'Sets a few listening posts on the plan of an island, to see who passes in the night.', side: 'defender', icon: 'M3 16V8M17 16V8M3 10c4 4 10 4 14 0M10 13v3M8 16h4',
  fits: covers(['hunt'], /^hunt:/),
  open(job, stage, done) {
    const face = FACES[turn('net', job.seed, 3)], p = plan(job.seed, LEVELS[job.level], face), isle = job.move.id.split(':')[1], zone = ZONE[isle] ?? 'the island', [ways, goals] = ENDS[isle] ?? ENDS.office, all = p.walks.length;
    const b = bench(job, stage, done, `net b-${face}`, `Place 2 posts on ${zone}, so that ${p.best === all ? `all ${all}` : `at least ${p.best} of ${all}`} people pass one. Wide ${face === 'streams' ? 'streams' : 'roads'} carry more people.`); let placed = 0;
    const roads = draw('0 0 100 100', '', 'n-roads'), wide = new Map<string, number>(); roads.setAttribute('preserveAspectRatio', 'none'); p.walks.forEach((w) => w.slice(1).forEach((z, k) => { const key = `${w[k]},${z}`; wide.set(key, (wide.get(key) ?? 0) + 1); }));
    const way = (a: Spot, z: Spot) => (face === 'streams' ? `M${a.x} ${a.y}C${a.x} ${(a.y + z.y) / 2} ${z.x} ${(a.y + z.y) / 2} ${z.x} ${z.y}` : `M${a.x} ${a.y}L${z.x} ${z.y}`);
    for (const inside of [false, true]) for (const [key, n] of wide) { const [a, z] = key.split(',').map(Number); paint(roads, 'path', { d: way(p.spots[a], p.spots[z]), class: inside ? 'in' : 'out', 'stroke-width': 4 + n * 3.4 - (inside ? 3 : 0) }); }
    const posts: number[] = [], map = h('div', { class: 'n-map', 'data-face': face }, roads), nodes: HTMLButtonElement[] = [], good = () => caught(p, posts) >= p.best, load = (i: number) => p.walks.filter((w) => w.includes(i)).length, node = (id: number) => nodes.find((x) => x.dataset.id === String(id));
    p.spots.forEach((s, i) => {
      const n = load(i); if (!n) return; const style = `left:${s.x}%;top:${s.y}%`;
      if (s.kind !== 'spot') map.append(h('i', { class: s.kind === 'gate' ? 'n-gate' : 'n-goal', style }), ...(face === 'streets' ? [h('b', { class: `n-name${s.kind === 'goal' ? ' n-far' : ''}`, style }, (s.kind === 'gate' ? ways : goals)[s.row])] : []));
      else { const el = h('button', { class: 'n-spot', style, 'aria-pressed': 'false', 'aria-label': `Corner ${nodes.length + 1}, ${n} of ${all} people pass`, onclick: () => toggle(i, el) }); el.dataset.id = String(i); nodes.push(el); map.append(el); }
    });
    const left = h('p', { class: 'n-left', role: 'status' }), go = h('button', { class: 'k-key b-main', disabled: true, onclick: () => listen() }, 'Listen for a night'), ends = face === 'streams' ? ['In from the top', 'What thieves want is below'] : face === 'rings' ? ['In from outside', `${goals[0]} sits in the middle`] : ['Ways in', 'What thieves want'];
    b.root.append(h('div', { class: 'n-paper k-paper' }, h('p', { class: 'n-ends', 'aria-hidden': 'true' }, ...ends.map((x) => h('span', {}, x))), map), h('div', { class: 'k-row b-foot' }, left, go));
    const tell = () => { const got = caught(p, posts), ok = got >= p.best; go.disabled = !ok; left.textContent = !posts.length ? 'Touch a corner to put a post there' : ok ? `${got} people pass your posts. That is enough.` : posts.length < 2 ? `${got} pass this post. One more to place.` : `${got} pass your posts. Move one and get to ${p.best === all ? `all ${all}` : p.best}.`; };
    const toggle = (id: number, el: HTMLElement) => {
      if (b.over) return; const before = caught(p, posts), i = posts.indexOf(id); if (i >= 0) posts.splice(i, 1); else { placed++; if (posts.length === 2) node(posts.shift()!)?.setAttribute('aria-pressed', 'false'); posts.push(id); }
      el.setAttribute('aria-pressed', String(i < 0)); job.sound.tap(); if (good() || caught(p, posts) > before && placed < 7 && !b.root.hasAttribute('data-help')) b.progress(); tell();
    };
    const listen = () => {
      const got = caught(p, posts); if (b.over || got < p.best) return; const k = b.grade(netSkill(placed)); go.disabled = true; nodes.forEach((x) => x.setAttribute('disabled', '')); b.progress();
      const ev = job.evidence, text = ev ? `${got} of ${all} people passed a post. ${k >= SURE && !odds(ev).length ? 'Nobody strange was among them. A careful intruder can still slip past a hunt.' : told(ev, k >= SURE)}` : `${got} of ${all} people passed a post, and no other place does better. A few good places to listen beat a guard on every corner.`;
      const finish = () => { left.textContent = `${got} of ${all} heard`; const odd = ev && k >= SURE ? odds(ev)[0] : undefined, one = map.querySelector('.n-walker.heard'); if (ev && odd && one) { one.classList.add(ev.leads === 'intruder' ? 'thief' : 'honest'); left.textContent = `One of them is odd: ${odd.who ?? ev.where}`; } b.end(k, text, 1300); };
      if (job.calm) return finish();
      const people = p.walks.map((w) => { const s = p.spots[w[0]], el = h('i', { class: 'n-walker', style: `left:${s.x}%;top:${s.y}%` }); map.append(el); return el; }); let step = 0;
      const walk = () => { step++; if (step >= p.walks[0].length) return finish(); people.forEach((el, i) => { const s = p.spots[p.walks[i][step]]; el.style.left = `${s.x}%`; el.style.top = `${s.y}%`; });
        b.after(330, () => { let rang = false; people.forEach((el, i) => { const id = p.walks[i][step]; if (posts.includes(id)) { if (!el.classList.contains('heard')) rang = true; el.classList.add('heard'); node(id)?.classList.add('ring'); } }); if (rang) job.sound.tap(); walk(); }); };
      b.after(60, walk);
    };
    b.on(map, 'keydown', (e: KeyboardEvent) => {
      const v = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key], from = p.spots[Number((document.activeElement as HTMLElement)?.dataset?.id ?? -1)]; if (!v || !from) return; e.preventDefault();
      const near = nodes.map((el) => { const s = p.spots[Number(el.dataset.id)], dx = s.x - from.x, dy = s.y - from.y, along = dx * v[0] + dy * v[1]; return { el, along, d: along + Math.abs(dx * v[1] + dy * v[0]) * 1.6 }; }).filter((q) => q.along > 3).sort((q, w) => q.d - w.d)[0]; near?.el.focus();
    });
    const enough = () => ({ say: 'Your posts stand well. Press "Listen for a night".', ring: go });
    b.help(() => { if (good()) return enough(); const top = Math.max(...nodes.map((x) => load(Number(x.dataset.id)))); return { say: `Start with a corner where the widest ${face === 'streams' ? 'streams' : 'roads'} meet. Then find the second one on ${face === 'streams' ? 'streams' : 'roads'} that miss the first.`, ring: nodes.filter((x) => load(Number(x.dataset.id)) === top).slice(0, 2) }; }, () => (good() ? enough() : { say: 'Put your posts on the two marked corners.', ring: bestPosts(p).at.map(node) }));
    const mid = p.spots[Number(nodes[Math.floor(nodes.length / 2)].dataset.id)]; tell(); guide(b, map, [mid.x, mid.y], 'press'); nodes[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
