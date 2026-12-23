import { h } from '../../ui/dom';
import { dice } from '../kit';
import type { Tool } from '../types';
import { odds, SURE, told } from './evidence';
import { bench, guide, between, clamp, covers, draw, LEVELS, paint } from './parts';

/** The tripwire net: a few listening posts have to stand where the roads come together. */

export const ROWS = 4;
/** Every walk is one row per column. Column 0 is a way in, the last one is something worth stealing. */
export interface Plan { cols: number; walks: number[][]; posts: number; best: number }
export const caught = (walks: number[][], posts: Iterable<number>) => { const set = new Set(posts); return walks.filter((w) => w.some((row, c) => c > 0 && c < w.length - 1 && set.has(c * ROWS + row))).length; };
export function bestPosts(p: Pick<Plan, 'cols' | 'walks' | 'posts'>): { count: number; at: number[] } {
  const used = [...new Set(p.walks.flatMap((w) => w.slice(1, -1).map((row, c) => (c + 1) * ROWS + row)))]; let best = { count: -1, at: [] as number[] };
  const go = (from: number, at: number[]) => { if (at.length === p.posts || from === used.length) { const count = caught(p.walks, at); if (count > best.count) best = { count, at: [...at] }; return; } for (let i = from; i < used.length; i++) go(i + 1, [...at, used[i]]); if (used.length < p.posts) go(used.length, at); };
  go(0, []); return best;
}
export function plan(seed: number, level: 0 | 1 | 2): Plan {
  const r = dice(seed), cols = [5, 6, 6][level], n = [7, 9, 11][level], posts = 2;
  for (;;) {
    // In one or two columns the ground is narrow, so most roads squeeze through the same corners.
    const open = Array.from({ length: cols }, () => [0, 1, 2, 3]), tight = 1 + Math.floor(r() * (cols - 2)); const a = Math.floor(r() * 3); open[tight] = level === 0 ? [a, a + 1] : r() < 0.5 ? [a, a + 1] : [0, 1, 2, 3].filter((x) => x !== a);
    const walks: number[][] = [];
    for (let tries = 0; walks.length < n && tries < 400; tries++) { const w = [Math.floor(r() * ROWS)]; while (w.length < cols) { const from = w.at(-1)!, next = open[w.length].filter((x) => Math.abs(x - from) <= 1); if (!next.length) break; w.push(next[Math.floor(r() * next.length)]); } if (w.length === cols) walks.push(w); }
    const p = { cols, walks, posts, best: 0 }; p.best = bestPosts(p).count;
    // Past the first level, watching one whole column must never be the answer.
    const column = Math.max(...Array.from({ length: cols - 2 }, (_, i) => { const load = [0, 1, 2, 3].map((x) => walks.filter((w) => w[i + 1] === x).length).sort((x, y) => y - x); return load.slice(0, posts).reduce((x, y) => x + y, 0); })); if (walks.length === n && p.best >= n * [0.7, 0.65, 0.6][level] && (level === 0 || column < p.best) && new Set(walks.map((w) => w[0])).size > 1) return p;
  }
}
export const netSkill = (p: Plan, got: number) => clamp((got / p.best) ** 1.6, 0.05);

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
    const p = plan(job.seed, LEVELS[job.level]), isle = job.move.id.split(':')[1], zone = ZONE[isle] ?? 'the island', [ways, goals] = ENDS[isle] ?? ENDS.office, b = bench(job, stage, done, 'net', `Wide roads carry more people. Place ${p.posts} posts on ${zone}, where most of them must pass.`);
    const X = (c: number) => 8 + (c / (p.cols - 1)) * 84, Y = (row: number) => 13 + row * 24.7, r = dice(job.seed ^ 77), jig = Array.from({ length: p.cols * ROWS }, () => [between(r, -1.6, 1.6), between(r, -2.6, 2.6)]);
    const at = (c: number, row: number): [number, number] => { const e = c === 0 || c === p.cols - 1; return [X(c) + (e ? 0 : jig[c * ROWS + row][0]), Y(row) + (e ? 0 : jig[c * ROWS + row][1])]; };
    const roads = draw('0 0 100 100', '', 'n-roads'); roads.setAttribute('preserveAspectRatio', 'none'); const wide = new Map<string, number>(); p.walks.forEach((w) => w.slice(1).forEach((row, c) => { const k = `${c},${w[c]},${row}`; wide.set(k, (wide.get(k) ?? 0) + 1); }));
    for (const inside of [false, true]) for (const [k, n] of wide) { const [c, a, z] = k.split(',').map(Number), [x1, y1] = at(c, a), [x2, y2] = at(c + 1, z); paint(roads, 'path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: inside ? 'in' : 'out', 'stroke-width': 4 + n * 3.4 - (inside ? 3 : 0) }); }
    const posts: number[] = [], map = h('div', { class: 'n-map' }, roads); const nodes: HTMLButtonElement[] = [];
    const load = (c: number, row: number) => p.walks.filter((w) => w[c] === row).length;
    for (let c = 0; c < p.cols; c++) for (let row = 0; row < ROWS; row++) {
      const n = load(c, row); if (!n) continue; const [x, y] = at(c, row), style = `left:${x}%;top:${y}%`;
      if (c === 0) map.append(h('i', { class: 'n-gate', style }), h('b', { class: 'n-name', style }, ways[row])); else if (c === p.cols - 1) map.append(h('i', { class: 'n-goal', style }), h('b', { class: 'n-name n-far', style }, goals[row]));
      else { const id = c * ROWS + row, el = h('button', { class: 'n-spot', style, 'aria-pressed': 'false', 'aria-label': `Corner ${c}, row ${row + 1}, ${n} of ${p.walks.length} people pass`, onclick: () => toggle(id, el) }); nodes.push(el); map.append(el); el.dataset.id = String(id); }
    }
    const left = h('p', { class: 'n-left' }), go = h('button', { class: 'k-key b-main', disabled: true, onclick: () => listen() }, 'Listen for a night');
    b.root.append(h('div', { class: 'n-paper k-paper' }, h('p', { class: 'n-ends', 'aria-hidden': 'true' }, h('span', {}, 'Ways in'), h('span', {}, 'What thieves want')), map), h('div', { class: 'k-row b-foot' }, left, go));
    const tell = () => { const n = p.posts - posts.length; left.textContent = n ? `${n} ${n === 1 ? 'post' : 'posts'} left to place` : 'All posts are out'; go.toggleAttribute('disabled', n > 0); };
    const toggle = (id: number, el: HTMLElement) => {
      if (b.over) return; const i = posts.indexOf(id); if (i >= 0) posts.splice(i, 1); else { if (posts.length === p.posts) { const old = posts.shift()!; nodes.find((x) => x.dataset.id === String(old))?.setAttribute('aria-pressed', 'false'); } posts.push(id); }
      el.setAttribute('aria-pressed', String(i < 0)); job.sound.tap(); tell();
    };
    const listen = () => {
      if (b.over || posts.length < p.posts) return; const got = caught(p.walks, posts), s = netSkill(p, got); go.setAttribute('disabled', ''); nodes.forEach((n) => n.setAttribute('disabled', ''));
      const ev = job.evidence, text = ev ? `${got} of ${p.walks.length} people passed a post. ${s >= SURE && !odds(ev).length ? 'Nobody strange was among them. A careful intruder can still slip past a hunt.' : told(ev, s >= SURE)}` : got === p.best ? `${got} of ${p.walks.length} people passed a post, and no other spot does better. A few good places to listen beat a guard on every corner.` : `${got} of ${p.walks.length} people passed a post. ${p.best} were possible, because the roads come together elsewhere. Watch the narrow places first.`;
      const finish = () => { if (s < 1) bestPosts(p).at.forEach((id) => nodes.find((n) => n.dataset.id === String(id))?.classList.add('better')); left.textContent = `${got} of ${p.walks.length} heard`; const odd = ev && s >= SURE ? odds(ev)[0] : undefined, one = map.querySelector('.n-walker.heard'); if (ev && odd && one) { one.classList.add(ev.leads === 'intruder' ? 'thief' : 'plain'); left.textContent = `One of them is odd: ${odd.who ?? ev.where}`; } b.end(s, text, 1300); };
      if (job.calm) return finish();
      const people = p.walks.map((w) => { const [x, y] = at(0, w[0]), el = h('i', { class: 'n-walker', style: `left:${x}%;top:${y}%` }); map.append(el); return el; }); let step = 0;
      const walk = () => { step++; if (step >= p.cols) return finish(); people.forEach((el, i) => { const [x, y] = at(step, p.walks[i][step]); el.style.left = `${x}%`; el.style.top = `${y}%`; });
        b.after(330, () => { let rang = false; people.forEach((el, i) => { const id = step * ROWS + p.walks[i][step]; if (posts.includes(id)) { if (!el.classList.contains('heard')) rang = true; el.classList.add('heard'); nodes.find((n) => n.dataset.id === String(id))?.classList.add('ring'); } }); if (rang) job.sound.tap(); walk(); }); };
      b.after(60, walk);
    };
    b.on(map, 'keydown', (e: KeyboardEvent) => {
      const v = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key], from = document.activeElement as HTMLElement; if (!v || !nodes.includes(from as HTMLButtonElement)) return; e.preventDefault(); const a = Number(from.dataset.id), c0 = Math.floor(a / ROWS), r0 = a % ROWS;
      const near = nodes.map((n) => { const id = Number(n.dataset.id), dc = Math.floor(id / ROWS) - c0, dr = (id % ROWS) - r0, along = dc * v[0] + dr * v[1]; return { n, along, d: along + Math.abs(dc * v[1] + dr * v[0]) * 1.5 }; }).filter((q) => q.along > 0).sort((q, w) => q.d - w.d)[0]; near?.n.focus();
    });
    tell(); guide(b, map, [Number.parseFloat(nodes[Math.floor(nodes.length / 2)].style.left), Number.parseFloat(nodes[Math.floor(nodes.length / 2)].style.top)], 'press'); nodes[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
