import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, holdKeys, rank, stopper, svg, type Open, type Tool } from './shared';

/** Switches that watch each other. Follow the wires to see which one must go first, then wait for the load to drop and pull. */

export interface Board { n: number; /** Who watches whom. */ wires: [from: number, to: number][]; off: boolean[]; pos: number[]; hold: number; noise: number; slips: number; sparks: number; time: number; beat: [number, number] }
export const BITE = 0.45, SAFE = 0.56, CALM_PULL = 1.25;
export function makeBoard(seed: number, level: 0 | 1 | 2): Board {
  const r = dice(seed), n = [3, 4, 5][level], order = shuffle(Array.from({ length: n }, (_, i) => i), r), wires: [number, number][] = order.slice(1).map((to, i) => [order[Math.floor(r() * (i + 1))], to]);
  // Every wire runs from an earlier switch to a later one, so there is always an order that works, and often more than one.
  for (let k = 0; k < 20 && wires.length < n - 1 + level; k++) { const a = Math.floor(r() * (n - 1)), b = a + 1 + Math.floor(r() * (n - a - 1)); if (!wires.some(([x, y]) => x === order[a] && y === order[b])) wires.push([order[a], order[b]]); }
  return { n, wires, off: new Array<boolean>(n).fill(false), pos: new Array<number>(n).fill(0), hold: 0, noise: 0, slips: 0, sparks: 0, time: 0, beat: [r() * 6.283, r() * 6.283] };
}
/** The switches that still watch `i`. */
export const watching = (b: Board, i: number) => b.wires.filter(([a, z]) => z === i && !b.off[a]).map(([a]) => a);
/** How much current runs right now. Throwing a switch under load makes a spark. */
export const load = (b: Board, t = b.time) => clamp(0.52 + 0.33 * Math.sin(t * 1.25 + b.beat[0]) + 0.17 * Math.sin(t * 2.1 + b.beat[1]));
export function pull(b: Board, i: number, want: number, dt: number, calm = false): 'bite' | 'watched' | 'spark' | 'bang' | undefined {
  b.time += dt; b.pos.forEach((p, k) => { if (!b.off[k] && k !== i) b.pos[k] = Math.max(0, p - dt * 2.4); }); if (i < 0 || b.off[i]) { b.hold = 0; return; }
  // The lever is heavy and trails the hand, so a fast pull bangs.
  const v = clamp((want - b.pos[i]) * 9, -4, 3.4); let bang = false; b.pos[i] = clamp(b.pos[i] + v * dt); if (v > 2.4) { b.noise = clamp(b.noise + (v - 2.4) * dt * 0.6); bang = true; }
  if (b.pos[i] > 0.45 && watching(b, i).length) { b.pos[i] = 0; b.hold = 0; b.slips++; b.noise = clamp(b.noise + 0.2); return 'watched'; }
  if (b.pos[i] < 0.92) { b.hold = 0; return bang ? 'bang' : undefined; } b.hold += dt; if (b.hold < BITE) return;
  b.pos[i] = 1; b.hold = 0; b.off[i] = true; if (calm || load(b) <= SAFE) return 'bite'; b.sparks++; b.noise = clamp(b.noise + 0.17); return 'spark';
}
export const thrown = (b: Board) => b.off.filter(Boolean).length;
export const boardDone = (b: Board) => thrown(b) === b.n;
export const boardSkill = (b: Board) => clamp((thrown(b) / b.n) * (1 - 0.95 * b.noise));

interface Scene { names: string[]; hurt: string[]; end: string; clumsy: string }
const PORT = { names: ['Cranes', 'Gate', 'Cold store', 'Ship plan', 'Belts'], hurt: ['The cranes hang still.', 'Trucks queue down the road.', 'Medicine is getting warm.', 'Ships wait outside.', 'Night workers are sent home.'] };
const SCENES: Record<string, Scene> = {
  'delete-backups': { names: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], hurt: ['Monday\'s copy is gone.', 'Tuesday\'s copy is gone.', 'Wednesday\'s copy is gone.', 'Thursday\'s copy is gone.', 'Friday\'s copy is gone.'], end: 'The copies are gone, and for real people that means weeks without pay slips, records or answers. A copy kept offline prevents it.', clumsy: 'The copies are gone but everybody heard it, and mass deletion is an alarm no company should ever ignore.' },
  'prepare-order': { names: ['Offices', 'Trucks', 'Money', 'Servers', 'Phones'], hurt: ['The offices will obey.', 'Dispatch will obey.', 'Finance will obey.', 'The servers will obey.', 'The phones will obey.'], end: 'Every machine now waits for one word, and that is why few people should be able to give orders to all machines at once.', clumsy: 'The order is ready but it made noise, and a new rule for every machine at night is a sign worth waking up for.' },
  'final-strike': { names: ['Trucks', 'Payroll', 'Orders', 'Phones', 'Cold store'], hurt: ['Drivers do not know where to go.', 'Two hundred people will not get paid.', 'Shops wait for food and medicine.', 'Nobody can call for help.', 'Medicine is getting warm.'], end: 'It is done, and in real attacks this is when hospitals turn patients away and ordinary people lose wages, sleep and jobs.', clumsy: 'It went dark in fits and starts, so some people saved their machines, and that is how much a fast reaction is worth.' },
  'order-machine': { names: ['Power', 'Hoist', 'Arm', 'Rails', 'Lights'], hurt: ['The crane hums.', 'The hook moves by itself.', 'The arm swings over people.', 'The crane rolls along the quay.', 'The warning lights go out.'], end: 'The crane obeyed, because old machines trust whoever is on their network, and near heavy loads that can kill somebody.', clumsy: 'The crane jerked and the crew noticed, and trained people with a stop button are the last and best safety net.' },
  'give-up': { names: ['Laptops', 'Folders', 'Labels', 'Screens', 'Mail'], hurt: ['A few laptops go dark.', 'A team loses its week.', 'The labels stop.', 'Screens go black.', 'Mail stops.'], end: 'A small attack is still a bad week for the people in that office, and it is still a crime.', clumsy: 'You left in a hurry and left traces, and those traces are what investigators follow for years.' },
};
const open: Open = (job, stage, done) => {
  const f = family(job.move) ?? 'final-strike', port = job.to?.segment === 'port' && f === 'final-strike', level = rank(job.level), scene = { ...(SCENES[f] ?? SCENES['final-strike']), ...(port ? PORT : {}) }, s = makeBoard(job.seed, level), b = bench('breakers', job, stage, done, job.calm ? 'An eye watches where its arrow points. Pull the eye first.' : 'An eye watches where its arrow points. Pull the eye first, at low load.'), { life } = b; let grab = -1, want = 0, told = 0; const key = new Set<number>(), names = scene.names;
  const noise = gauge('Noise', 0.5), hum = gauge(job.calm ? 'Load, steady' : 'Load', SAFE), city = h('div', { class: 'r-lights', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, i) => h('i', { style: `height:${18 + ((i * 37) % 23)}px` }))), panel = h('div', { class: 'r-board', role: 'group', 'aria-label': 'Switchboard' });
  const spot = (i: number, k: number) => { const mine = s.wires.flatMap((w, q) => (w.includes(i) ? [q] : [])); return ((i + 0.5) / s.n) * 100 + (mine.indexOf(k) - (mine.length - 1) / 2) * Math.min(6, 15 / mine.length); };
  const art = svg('svg', { class: 'r-wires', viewBox: '0 0 100 40', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), ends = h('div', { class: 'r-ends', 'aria-hidden': 'true' });
  const wires = s.wires.map(([a, z], k) => { const x0 = spot(a, k), x1 = spot(z, k), up = 30 - Math.min(40, 10 + Math.abs(a - z) * 11), line = svg('path', { d: `M${x0} 34C${x0} ${up} ${x1} ${up} ${x1} 34` }), eye = h('i', { class: 'eye', style: `left:${x0}%` }), tip = h('i', { class: 'tip', style: `left:${x1}%` }); art.append(line); ends.append(eye, tip); return { a, parts: [line, eye, tip] as Element[] }; });
  const levers = Array.from({ length: s.n }, (_, i) => {
    const knob = h('i'), slot = h('span', { class: 'slot', 'aria-hidden': 'true' }, knob), el = h('button', { class: 'r-lever', type: 'button' }, slot, h('b', {}, names[i])), reach = () => Math.max(30, slot.clientHeight - knob.offsetHeight - 6); let y0 = 0;
    drag(life, el, { start(p) { grab = i; y0 = p.y - s.pos[i] * reach(); want = s.pos[i]; }, move(p) { if (grab === i) want = clamp((p.y - y0) / reach()); }, end() { if (grab === i) grab = -1; } }); const keys = holdKeys(life, el, ['Space', 'ArrowDown', 'Enter']);
    life.on<KeyboardEvent>(el, 'keydown', (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); e.stopPropagation(); levers[(i + n + levers.length) % levers.length].el.focus(); }); return { el, keys, slot, knob, reach };
  });
  const paint = () => { for (const w of wires) for (const p of w.parts) p.toggleAttribute('data-dead', s.off[w.a]); levers.forEach((l, i) => { const by = watching(s, i); l.el.toggleAttribute('data-armed', s.off[i]); l.el.setAttribute('aria-label', `${names[i]}${s.off[i] ? ', off' : by.length ? `, watched by ${by.map((k) => names[k]).join(' and ')}` : ', nobody watches it'}. Hold Space to pull.`); }); };
  panel.append(...levers.map((l) => l.el)); b.root.append(h('div', { class: 'r-work' }, city, h('div', { class: 'r-hang' }, art as unknown as Node, ends), panel), h('div', { class: 'r-foot' }, noise.el, hum.el)); paint(); levers[0].el.focus({ preventScroll: true });
  const end = () => { const k = boardSkill(s); b.end(k, k > 0.65 ? scene.end : scene.clumsy, 1700); }, shake = (i: number) => { levers[i].el.classList.remove('no'); void levers[i].el.offsetWidth; levers[i].el.classList.add('no'); };
  life.tick((dt) => {
    levers.forEach((l, i) => { if (l.keys.size) { if (!key.has(i)) { key.add(i); want = s.pos[i]; } grab = i; want = clamp(want + CALM_PULL * dt); } else if (key.delete(i) && grab === i) grab = -1; });
    if (!life.over) {
      const i = grab, e = pull(s, i, want, dt, job.calm); hum.set(job.calm ? 0.3 : load(s)); noise.set(s.noise);
      if (e === 'bang' && told < 1) { told++; b.say('Slower. A bang wakes the whole building.'); }
      if (e === 'watched') { const by = watching(s, i); job.sound.bad(); grab = -1; shake(i); by.forEach(shake); b.say(`${names[by[0]]} still watches ${names[i]}. It sprang back.`); }
      if (e === 'bite' || e === 'spark') { grab = -1; if (e === 'bite') job.sound.good(); else { job.sound.bad(); levers[i].el.setAttribute('data-spark', ''); } paint(); b.say(e === 'spark' ? `${scene.hurt[i]} It sparked, because the load was high.` : scene.hurt[i]); const gone = Math.round((thrown(s) / s.n) * 24); [...city.children].forEach((w, k) => w.toggleAttribute('data-off', (k * 7) % 24 < gone)); if (!job.calm) { city.classList.remove('flick'); void city.offsetWidth; city.classList.add('flick'); } if (boardDone(s)) end(); }
    }
    levers.forEach((l, i) => { l.knob.style.transform = `translateY(${s.pos[i] * l.reach()}px)`; l.el.style.setProperty('--h', String(i === grab ? clamp(s.hold / BITE) : 0)); l.el.toggleAttribute('data-grab', i === grab); });
  });
  return stopper(b);
};
export const breakers: Tool = { id: 'breakers', name: 'Breaker board', what: 'Throws the heavy switches at the end of an attack.', side: 'attacker', icon: 'M4 3h12v14H4zM8 6v8M12 6v8M6.5 8.5h3M10.5 11.5h3', fits: (m) => redTool(m) === 'breakers', open };
