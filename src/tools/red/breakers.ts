import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { photo } from './art';
import { family, redTool } from './match';
import { bench, clamp, drag, hint, holdKeys, rank, stopper, svg, variant, type Open, type Tool } from './shared';

/**
 * Heavy switches that cannot be thrown in just any order, and that must be thrown while the load is low.
 * Three boards: switches that watch each other, a tree of branches where the ends go first, and weights on a beam that must not tip.
 */
export const KINDS = ['watch', 'tree', 'beam'] as const;
export type Kind = (typeof KINDS)[number];
export interface Board { kind: Kind; n: number; /** Watch: who watches whom. Tree: from trunk to branch. */ wires: [from: number, to: number][]; /** Beam: weight of each switch. The first half hangs on the left. */ weight: number[]; off: boolean[]; pos: number[]; hold: number; noise: number; slips: number; sparks: number; time: number; beat: [number, number] }
export const BITE = 0.45, SAFE = 0.56, CALM_PULL = 1.25, TIP = 2;
const side = (b: Pick<Board, 'n'>, i: number) => (i < b.n / 2 ? -1 : 1);
/** How far the beam hangs over to the right. What is switched off lifts its side. */
export const tilt = (b: Pick<Board, 'n' | 'weight' | 'off'>, more = -1) => b.weight.reduce((a, w, i) => (b.off[i] || i === more ? a : a + side(b, i) * w), 0);
/** Why a switch cannot be thrown right now: the switches that stand in the way, or itself when the beam would tip. */
export function blocked(b: Pick<Board, 'kind' | 'n' | 'wires' | 'weight' | 'off'>, i: number): number[] { return b.kind === 'watch' ? b.wires.filter(([a, z]) => z === i && !b.off[a]).map(([a]) => a) : b.kind === 'tree' ? b.wires.filter(([a, z]) => a === i && !b.off[z]).map(([, z]) => z) : Math.abs(tilt(b, i)) > TIP ? [i] : []; }
/** True when no order of allowed pulls ever ends in a dead end, and at least one pull is wrong at the start. */
export function fair(b: Pick<Board, 'kind' | 'n' | 'wires' | 'weight'>): boolean { const seen = new Set<number>(), walk = (mask: number): boolean => { if (mask === (1 << b.n) - 1 || seen.has(mask)) return true; seen.add(mask); const off = Array.from({ length: b.n }, (_, i) => !!(mask & (1 << i))), can = off.flatMap((o, i) => (!o && !blocked({ ...b, off }, i).length ? [i] : [])); return can.length > 0 && can.every((i) => walk(mask | (1 << i))); }; const none = new Array<boolean>(b.n).fill(false); return walk(0) && none.some((_, i) => blocked({ ...b, off: none }, i).length > 0); }
export const depthOf = (wires: [number, number][], i: number): number => { const up = wires.find(([, z]) => z === i); return up ? depthOf(wires, up[0]) + 1 : 0; };
/** A tree can be read when no branch runs through a lamp or along a branch of another switch. */
function clear(n: number, wires: [number, number][]): boolean { const span = Array.from({ length: n }, (_, i) => { const xs = [i, ...wires.filter(([a]) => a === i).map(([, z]) => z)]; return [Math.min(...xs), Math.max(...xs)]; }); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && depthOf(wires, a) === depthOf(wires, b) && span[a][0] <= span[b][1] && span[b][0] <= span[a][1]) return false; return true; }
export function makeBoard(seed: number, level: 0 | 1 | 2, kind: Kind = 'watch'): Board {
  const r = dice(seed), n = kind === 'beam' ? [4, 4, 6][level] : [3, 4, 5][level];
  for (;;) {
    const order = shuffle(Array.from({ length: n }, (_, i) => i), r), wires: [number, number][] = kind === 'beam' ? [] : order.slice(1).map((to, i) => [order[Math.floor(r() * (i + 1))], to]), weight = kind === 'beam' ? Array.from({ length: n }, () => 1 + Math.floor(r() * 3)) : [];
    // Every wire runs from an earlier switch to a later one, so there is always an order that works, and often more than one.
    if (kind === 'watch') for (let k = 0; k < 20 && wires.length < n - 1 + level; k++) { const a = Math.floor(r() * (n - 1)), b = a + 1 + Math.floor(r() * (n - a - 1)); if (!wires.some(([x, y]) => x === order[a] && y === order[b])) wires.push([order[a], order[b]]); }
    if ((kind === 'tree' && !clear(n, wires)) || (kind === 'beam' && Math.abs(tilt({ n, weight, off: [] })) > TIP) || !fair({ kind, n, wires, weight })) continue;
    return { kind, n, wires, weight, off: new Array<boolean>(n).fill(false), pos: new Array<number>(n).fill(0), hold: 0, noise: 0, slips: 0, sparks: 0, time: 0, beat: [r() * 6.283, r() * 6.283] };
  }
}
/** How much current runs right now. Throwing a switch under load makes a spark. */
export const load = (b: Board, t = b.time) => clamp(0.52 + 0.33 * Math.sin(t * 1.15 + b.beat[0]) + 0.13 * Math.sin(t * 1.9 + b.beat[1]));
export function pull(b: Board, i: number, want: number, dt: number, calm = false): 'bite' | 'blocked' | 'spark' | 'bang' | undefined {
  b.time += dt; b.pos.forEach((p, k) => { if (!b.off[k] && k !== i) b.pos[k] = Math.max(0, p - dt * 2.4); }); if (i < 0 || b.off[i]) { b.hold = 0; return; }
  // The lever is heavy and trails the hand, so a fast pull bangs.
  const v = clamp((want - b.pos[i]) * 9, -4, 3.4); let bang = false; b.pos[i] = clamp(b.pos[i] + v * dt); if (v > 2.7) { b.noise = clamp(b.noise + (v - 2.7) * dt * 0.5); bang = true; }
  if (b.pos[i] > 0.45 && blocked(b, i).length) { b.pos[i] = 0; b.hold = 0; b.slips++; b.noise = clamp(b.noise + 0.16); return 'blocked'; }
  if (b.pos[i] < 0.92) { b.hold = 0; return bang ? 'bang' : undefined; } b.hold += dt; if (b.hold < BITE) return;
  b.pos[i] = 1; b.hold = 0; b.off[i] = true; if (calm || load(b) <= SAFE) return 'bite'; b.sparks++; b.noise = clamp(b.noise + 0.09); return 'spark';
}
export const thrown = (b: Board) => b.off.filter(Boolean).length;
export const boardDone = (b: Board) => thrown(b) === b.n;
export const boardSkill = (b: Board) => clamp((thrown(b) / b.n) * (1 - 0.95 * b.noise));

interface Scene { names: string[]; hurt: string[]; end: string; clumsy: string }
const PORT = { names: ['Cranes', 'Gate', 'Cold store', 'Ship plan', 'Belts'], hurt: ['The cranes hang still.', 'Trucks queue down the road.', 'Medicine is getting warm.', 'Ships wait outside.', 'Night workers are sent home.'] };
const SCENES: Record<string, Scene> = {
  'delete-backups': { names: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], hurt: ['Monday\'s copy is marked.', 'Tuesday\'s copy is marked.', 'Wednesday\'s copy is marked.', 'Thursday\'s copy is marked.', 'Friday\'s copy is marked.'], end: 'The order to delete them is out. For real people, lost copies mean weeks without pay slips, records or answers, and a copy that nobody can delete prevents it.', clumsy: 'The order to delete them is out but everybody heard it, and mass deletion is an alarm no company should ever ignore.' },
  'prepare-order': { names: ['Offices', 'Trucks', 'Money', 'Servers', 'Phones'], hurt: ['The offices will obey.', 'Dispatch will obey.', 'Finance will obey.', 'The servers will obey.', 'The phones will obey.'], end: 'Every machine now waits for one word, and that is why few people should be able to give orders to all machines at once.', clumsy: 'The order is ready but it made noise, and a new rule for every machine at night is a sign worth waking up for.' },
  'final-strike': { names: ['Trucks', 'Payroll', 'Orders', 'Phones', 'Cold store'], hurt: ['Drivers will not know where to go.', 'Two hundred people will not get paid.', 'Shops will wait for food and medicine.', 'Nobody will be able to call for help.', 'Medicine will get warm.'], end: 'The order is on its way. In real attacks this is when hospitals turn patients away and ordinary people lose wages, sleep and jobs.', clumsy: 'The order went out in fits and starts, so people have time to notice it, and that is how much a fast reaction is worth.' },
  'order-machine': { names: ['Power', 'Hoist', 'Arm', 'Rails', 'Lights'], hurt: ['The crane hums.', 'The hook moves by itself.', 'The arm swings over people.', 'The crane rolls along the quay.', 'The warning lights go out.'], end: 'The crane obeyed, because old machines trust whoever is on their network, and near heavy loads that can kill somebody.', clumsy: 'The crane jerked and the crew noticed, and trained people with a stop button are the last and best safety net.' },
  'give-up': { names: ['Laptops', 'Folders', 'Labels', 'Screens', 'Mail'], hurt: ['A few laptops go dark.', 'A team loses its week.', 'The labels stop.', 'Screens go black.', 'Mail stops.'], end: 'A small attack is still a bad week for the people in that office, and it is still a crime.', clumsy: 'You left in a hurry and left traces, and those traces are what investigators follow for years.' },
};
const RULE: Record<Kind, string> = { watch: 'each one only when no orange arrow points at it', tree: 'each one only when nothing hangs below its lamp', beam: 'and never let left and right differ by more than 2 dots' };
const open: Open = (job, stage, done) => {
  const f = family(job.move) ?? 'final-strike', port = job.to?.segment === 'port' && f === 'final-strike', level = rank(job.level), kind = variant('breakers', job.seed, KINDS), base = { ...(SCENES[f] ?? SCENES['final-strike']), ...(port ? PORT : {}) }, sixth = f === 'delete-backups' ? ['Sat', 'Saturday\'s copy is marked.'] : ['Radio', 'The radio falls silent.'], scene = { ...base, names: [...base.names, sixth[0]], hurt: [...base.hurt, sixth[1]] }, s = makeBoard(job.seed, level, kind), names = scene.names, b = bench('breakers', job, stage, done, `Pull all ${s.n} levers down, ${RULE[kind]}.${job.calm ? '' : ' Wait for low load.'}`), { life } = b; let grab = -1, want = 0, told = 0, held = -1, reached = 0; const key = new Set<number>();
  const noise = gauge('Noise', 0.5), hum = gauge(job.calm ? 'Load, steady' : 'Load', SAFE), city = h('div', { class: 'r-lights', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, i) => h('i', { style: `--k:${(i * 5) % 12}` }))), panel = h('div', { class: 'r-board', role: 'group', 'aria-label': 'Switchboard' });
  const spot = (i: number, k: number) => { const mine = s.wires.flatMap((w, q) => (w.includes(i) ? [q] : [])); return ((i + 0.5) / s.n) * 100 + (mine.indexOf(k) - (mine.length - 1) / 2) * Math.min(6, 15 / mine.length); };
  const art = svg('svg', { class: 'r-wires', viewBox: '0 0 100 40', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), ends = h('div', { class: 'r-ends', 'aria-hidden': 'true' }), bar = photo('board-beam', 'beam');
  if (kind === 'beam') { art.append(svg('path', { class: 'mark', d: 'M8 4V14M8 26V36M92 4V14M92 26V36' })); ends.append(photo('board-foot', 'foot'), bar); }
  // In a tree every switch hangs at its own depth, so trunk and ends are easy to tell apart.
  const depth = (i: number) => depthOf(s.wires, i), deepest = Math.max(1, ...s.off.map((_, i) => depth(i))), high = (i: number) => 5 + (depth(i) / deepest) * 24, X = (i: number) => ((i + 0.5) / s.n) * 100;
  const wires = s.wires.map(([a, z], k) => { const x0 = spot(a, k), x1 = spot(z, k), up = 30 - Math.min(40, 10 + Math.abs(a - z) * 11), line = svg('path', { d: kind === 'tree' ? `M${X(a)} ${high(a)}H${X(z)}V${high(z)}` : `M${x0} 34C${x0} ${up} ${x1} ${up} ${x1} 34` }), eye = h('i', { class: 'eye', style: `left:${x0}%` }), tip = h('i', { class: 'tip', style: `left:${x1}%` }); const shine = line.cloneNode() as SVGElement; shine.classList.add('shine'); art.append(line, shine); if (kind === 'watch') ends.append(eye, tip); return { a, z, parts: [line, shine, eye, tip] as Element[] }; });
  const lamps = kind === 'tree' ? s.off.map((_, i) => { const e = h('i', { class: `lamp${depth(i) ? '' : ' trunk'}`, style: `left:${X(i)}%;top:${(high(i) / 40) * 100}%` }); ends.append(e); return e; }) : [];
  const levers = Array.from({ length: s.n }, (_, i) => {
    const knob = h('i'), slot = h('span', { class: 'slot', 'aria-hidden': 'true' }, knob), el = h('button', { class: `r-lever${kind === 'beam' && i === s.n / 2 ? ' mid' : ''}`, type: 'button' }, slot, h('b', {}, names[i]), kind === 'beam' && h('span', { class: 'r-weigh', 'aria-hidden': 'true' }, ...Array.from({ length: s.weight[i] }, () => h('i')))), reach = () => Math.max(30, slot.clientHeight - knob.offsetHeight - 6); let y0 = 0;
    drag(life, el, { start(p) { grab = i; y0 = p.y - s.pos[i] * reach(); want = s.pos[i]; }, move(p) { if (grab === i) want = clamp((p.y - y0) / reach()); }, end() { if (grab === i) grab = -1; } }); const keys = holdKeys(life, el, ['Space', 'ArrowDown', 'Enter']);
    life.on<KeyboardEvent>(el, 'keydown', (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); e.stopPropagation(); levers[(i + n + levers.length) % levers.length].el.focus(); }); return { el, keys, slot, knob, reach };
  });
  const paint = () => { for (const w of wires) for (const p of w.parts) p.toggleAttribute('data-dead', s.off[kind === 'tree' ? w.z : w.a]); lamps.forEach((e, i) => e.toggleAttribute('data-dead', s.off[i])); bar.style.transform = `rotate(${Math.atan2(Math.sin(clamp(tilt(s) / TIP, -1.8, 1.8) * 0.122) * ((ends.parentElement?.clientHeight ?? 0) / 40), (ends.parentElement?.clientWidth || 100) / 100)}rad)`; levers.forEach((l, i) => { const by = blocked(s, i); l.el.toggleAttribute('data-armed', s.off[i]); l.el.setAttribute('aria-label', `${names[i]}${s.off[i] ? ', off' : by.length ? (kind === 'watch' ? `, watched by ${by.map((k) => names[k]).join(' and ')}` : kind === 'tree' ? `, still feeds ${by.map((k) => names[k]).join(' and ')}` : ', the beam would tip') : ', free'}${kind === 'beam' ? `, weight ${s.weight[i]}, ${i < s.n / 2 ? 'left' : 'right'}` : ''}. Hold Space to pull.`); }); };
  panel.append(...levers.map((l) => l.el)); b.root.append(h('div', { class: 'r-work' }, city, h('div', { class: 'r-hang' }, art as unknown as Node, ends), panel), h('div', { class: 'r-foot' }, noise.el, hum.el)); paint(); levers[0].el.focus({ preventScroll: true });
  const end = () => { const k = boardSkill(s); b.end(k, k > 0.65 ? scene.end : scene.clumsy, 1700); }, shake = (i: number) => { levers[i].el.classList.remove('no'); void levers[i].el.offsetWidth; levers[i].el.classList.add('no'); };
  const free = () => levers.findIndex((_, i) => !s.off[i] && !blocked(s, i).length);
  b.assist(() => b.say(kind === 'watch' ? 'Follow each orange wire. A switch that no arrow points at can go now.' : kind === 'tree' ? 'Find a lamp with nothing hanging below it. That switch can go now.' : 'Count the dots left and right of the line. Take weight off the heavier side first.'), () => { hint(levers[free()]?.el); b.say(`${names[free()]} can go now. Pull it down slowly and hold it until it stays.`); });
  life.tick((dt) => {
    levers.forEach((l, i) => { if (l.keys.size) { if (!key.has(i)) { key.add(i); want = s.pos[i]; } grab = i; want = clamp(want + CALM_PULL * dt); } else if (key.delete(i) && grab === i) grab = -1; });
    if (!life.over) {
      const i = grab, e = pull(s, i, want, dt, job.calm); hum.set(job.calm ? 0.3 : load(s)); noise.set(s.noise);
      // Letting go before it clicks makes the lever spring back. That needs a reason too.
      if (held >= 0 && i !== held && !s.off[held] && e !== 'blocked' && reached > 0.4) b.say(`${names[held]} sprang back. Hold it at the bottom until it clicks.`); if (i !== held) reached = 0; held = e ? (e === 'bang' ? i : -1) : i; if (i >= 0) reached = Math.max(reached, s.pos[i]);
      if (e === 'bang' && told < 1) { told++; b.say('Slower. A bang wakes the whole building.'); }
      if (e === 'blocked') { const by = blocked(s, i); job.sound.bad(); grab = -1; shake(i); by.forEach(shake); b.say(kind === 'watch' ? `${names[by[0]]} still watches ${names[i]}. Pull ${names[by[0]]} first.` : kind === 'tree' ? `${names[i]} still feeds ${names[by[0]]}. Pull ${names[by[0]]} first.` : `Without ${names[i]} the beam tips to the ${tilt(s, i) > 0 ? 'right' : 'left'}. Take weight off that side first.`); }
      if (e === 'bite' || e === 'spark') { grab = -1; b.progress(); if (e === 'bite') job.sound.good(); else { job.sound.bad(); levers[i].el.setAttribute('data-spark', ''); } paint(); b.say(e === 'spark' ? `${scene.hurt[i]} It sparked, because the load was high.` : scene.hurt[i]); const gone = Math.round((thrown(s) / s.n) * 24); [...city.children].forEach((w, k) => w.toggleAttribute('data-off', (k * 7) % 24 < gone)); if (!job.calm) { city.classList.remove('flick'); void city.offsetWidth; city.classList.add('flick'); } if (boardDone(s)) end(); }
    }
    levers.forEach((l, i) => { l.knob.style.transform = `translateY(${s.pos[i] * l.reach()}px)`; l.el.style.setProperty('--h', String(i === grab ? clamp(s.hold / BITE) : 0)); l.el.toggleAttribute('data-grab', i === grab); });
  });
  return stopper(b);
};
export const breakers: Tool = { id: 'breakers', name: 'Breaker board', what: 'Throws the heavy switches at the end of an attack.', side: 'attacker', icon: 'M4 3h12v14H4zM8 6v8M12 6v8M6.5 8.5h3M10.5 11.5h3', fits: (m) => redTool(m) === 'breakers', open };
