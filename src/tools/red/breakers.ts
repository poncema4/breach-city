import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, holdKeys, rank, stopper, type Open, type Tool } from './shared';

/** Heavy switches, thrown in the right order. Watch the lamps, then pull each lever down slowly and hold it until it bites. */

export interface Board { order: number[]; at: number; pos: number[]; hold: number; noise: number; slips: number; time: number }
export const BITE = 0.55, CALM_PULL = 1.25;
export function makeBoard(seed: number, level: 0 | 1 | 2): Board { const r = dice(seed), n = [3, 4, 5][level]; return { order: shuffle(Array.from({ length: n }, (_, i) => i), r), at: 0, pos: new Array<number>(n).fill(0), hold: 0, noise: 0, slips: 0, time: 0 }; }
/** Pulls lever `i` toward `want`, with 0 up and 1 down. Fast pulls bang. */
export function pull(b: Board, i: number, want: number, dt: number): 'bite' | 'wrong' | 'bang' | undefined {
  b.time += dt; let bang = false; b.pos.forEach((p, k) => { const armed = b.order.indexOf(k) < b.at; if (!armed && k !== i) b.pos[k] = Math.max(0, p - dt * 2.4); }); if (i < 0) { b.hold = 0; return; } if (b.order.indexOf(i) < b.at) return;
  const d = want - b.pos[i], v = clamp(d / Math.max(dt, 0.001), -4, 3.4); b.pos[i] = clamp(b.pos[i] + v * dt); if (v > 2.2) { b.noise = clamp(b.noise + (v - 2.2) * dt * 0.7); bang = true; }
  if (b.pos[i] > 0.6 && b.order[b.at] !== i) { b.pos[i] = 0; b.slips++; b.noise = clamp(b.noise + 0.16); b.hold = 0; return 'wrong'; }
  if (b.pos[i] < 0.93) { b.hold = 0; return bang ? 'bang' : undefined; } b.hold += dt; if (b.hold < BITE) return; b.pos[i] = 1; b.hold = 0; b.at++; return 'bite';
}
export const boardDone = (b: Board) => b.at >= b.order.length;
export const boardSkill = (b: Board) => clamp((b.at / b.order.length) * (1 - 0.9 * b.noise));

interface Scene { ask: string; names: string[]; hurt: string[]; end: string; clumsy: string }
const PORT = { names: ['Cranes', 'Gate', 'Cold store', 'Ship plan', 'Belts'], hurt: ['The cranes hang still.', 'Trucks queue down the road.', 'Medicine is getting warm.', 'Ships wait outside.', 'Night workers are sent home.'] };
const SCENES: Record<string, Scene> = {
  'delete-backups': { ask: 'Watch the lamps, then pull the levers in that order. Slowly.', names: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], hurt: ['Monday\'s copy is gone.', 'Tuesday\'s copy is gone.', 'Wednesday\'s copy is gone.', 'Thursday\'s copy is gone.', 'Friday\'s copy is gone.'], end: 'The copies are gone, and for real people that means weeks without pay slips, records or answers. A copy kept offline prevents it.', clumsy: 'The copies are gone but everybody heard it, and mass deletion is an alarm no company should ever ignore.' },
  'prepare-order': { ask: 'Watch the lamps, then arm the levers in that order. Slowly.', names: ['Offices', 'Trucks', 'Money', 'Servers', 'Phones'], hurt: ['The offices will obey.', 'Dispatch will obey.', 'Finance will obey.', 'The servers will obey.', 'The phones will obey.'], end: 'Every machine now waits for one word, and that is why few people should be able to give orders to all machines at once.', clumsy: 'The order is ready but it made noise, and a new rule for every machine at night is a sign worth waking up for.' },
  'final-strike': { ask: 'Watch the lamps, then cut the power in that order. Slowly.', names: ['Trucks', 'Payroll', 'Orders', 'Phones', 'Cold store'], hurt: ['Drivers do not know where to go.', 'Two hundred people will not get paid.', 'Shops wait for food and medicine.', 'Nobody can call for help.', 'Medicine is getting warm.'], end: 'It is done, and in real attacks this is when hospitals turn patients away and ordinary people lose wages, sleep and jobs.', clumsy: 'It went dark in fits and starts, so some people saved their machines, and that is how much a fast reaction is worth.' },
  'order-machine': { ask: 'Watch the lamps, then pull the levers in that order. Slowly.', ...PORT, end: 'The machines obeyed, because old machines trust whoever is on their network, and near heavy loads that can hurt people.', clumsy: 'The machines jerked and the crew noticed, and trained people with a stop button are the last and best safety net.' },
  'give-up': { ask: 'Watch the lamps, then pull the levers in that order. Slowly.', names: ['Laptops', 'Folders', 'Labels', 'Screens', 'Mail'], hurt: ['A few laptops go dark.', 'A team loses its week.', 'The labels stop.', 'Screens go black.', 'Mail stops.'], end: 'A small attack is still a bad week for the people in that office, and it is still a crime.', clumsy: 'You left in a hurry and left traces, and those traces are what investigators follow for years.' },
};
const open: Open = (job, stage, done) => {
  const f = family(job.move) ?? 'final-strike', port = job.to?.segment === 'port' || /port/.test(job.move.id), level = rank(job.level), scene = { ...(SCENES[f] ?? SCENES['final-strike']), ...(port && f === 'final-strike' ? PORT : {}) }, s = makeBoard(job.seed, level), b = bench('breakers', job, stage, done, scene.ask), { life } = b; let grab = -1, want = 0, showing = false, shows = 0, told = 0; const key = new Set<number>();
  const noise = gauge('Noise', 0.5), again = h('button', { class: 'k-key', type: 'button', onclick: () => { if (!showing && !life.over) { s.noise = clamp(s.noise + 0.05); lamps(); } } }, 'Show again');
  const city = h('div', { class: 'r-lights', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, i) => h('i', { style: `height:${18 + ((i * 37) % 23)}px` }))), panel = h('div', { class: 'r-board', role: 'group', 'aria-label': 'Switchboard' });
  const levers = s.order.map((_, i) => { const knob = h('i'), el = h('button', { class: 'r-lever', type: 'button', 'aria-label': `${scene.names[i]}. Hold Space or the down arrow to pull.` }, h('em', { 'aria-hidden': 'true' }), h('span', { class: 'slot', 'aria-hidden': 'true' }, knob), h('b', {}, scene.names[i])); let y0 = 0; const slot = el.children[1] as HTMLElement;
    drag(life, el, { start(p) { if (showing) return; grab = i; y0 = p.y - s.pos[i] * reach(); want = s.pos[i]; }, move(p) { if (grab === i) want = clamp((p.y - y0) / reach()); }, end() { if (grab === i) grab = -1; } }); const reach = () => Math.max(30, slot.clientHeight - knob.offsetHeight - 6), keys = holdKeys(life, el, ['Space', 'ArrowDown', 'Enter']);
    life.on<KeyboardEvent>(el, 'keydown', (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); e.stopPropagation(); levers[(i + n + levers.length) % levers.length].el.focus(); }); return { el, keys, slot, knob, reach }; });
  panel.append(...levers.map((l) => l.el)); b.root.append(h('div', { class: 'r-work' }, city, panel), h('div', { class: 'r-foot' }, noise.el, again));
  /** The lamps show what is left of the order. The first time it is free. */
  function lamps() { showing = true; shows++; again.disabled = true; panel.setAttribute('data-show', ''); const left = s.order.slice(s.at), beat = [700, 600, 520][level]; left.forEach((k, n) => { life.later(350 + n * beat, () => { levers[k].el.setAttribute('data-lamp', ''); if (!level) levers[k].el.children[0].textContent = String(s.at + n + 1); job.sound.tap(); }); life.later(350 + n * beat + beat * 0.8, () => { if (level) levers[k].el.removeAttribute('data-lamp'); else levers[k].el.setAttribute('data-dim', ''); }); }); life.later(350 + left.length * beat + (level ? 0 : 300), () => { showing = false; again.disabled = false; panel.removeAttribute('data-show'); if (shows === 1) b.say(level ? 'Your turn. Same order, one slow pull at a time.' : 'Your turn. Follow the numbers, one slow pull at a time.'); (document.activeElement && panel.contains(document.activeElement) ? document.activeElement as HTMLElement : levers[0].el).focus({ preventScroll: true }); }); }
  const end = () => { const k = boardSkill(s); b.end(k, k > 0.7 ? scene.end : scene.clumsy, 1500); };
  life.tick((dt) => {
    levers.forEach((l, i) => { if (l.keys.size && !showing) { if (!key.has(i)) { key.add(i); want = s.pos[i]; } grab = i; want = clamp(want + CALM_PULL * dt); } else if (key.delete(i) && grab === i) grab = -1; });
    if (!life.over && !showing) { const i = grab, e = pull(s, i, want, dt); if (e === 'bang' && told < 1) { told++; b.say('Slower. A bang wakes the whole building.'); } if (e === 'wrong') { job.sound.bad(); grab = -1; levers[i].el.classList.remove('no'); void levers[i].el.offsetWidth; levers[i].el.classList.add('no'); b.say('Wrong lever. It sprang back.'); }
      if (e === 'bite') { grab = -1; job.sound.good(); levers[i].el.setAttribute('data-armed', ''); levers[i].el.removeAttribute('data-lamp'); levers[i].el.removeAttribute('data-dim'); b.say(scene.hurt[i]); const gone = Math.round((s.at / s.order.length) * 24); [...city.children].forEach((w, k) => w.toggleAttribute('data-off', (k * 7) % 24 < gone)); if (!job.calm) { city.classList.remove('flick'); void city.offsetWidth; city.classList.add('flick'); } if (boardDone(s)) end(); } noise.set(s.noise); if (!job.calm && s.time > 60 && !life.over) end(); }
    levers.forEach((l, i) => { l.knob.style.transform = `translateY(${s.pos[i] * l.reach()}px)`; l.el.style.setProperty('--h', String(i === grab ? clamp(s.hold / BITE) : 0)); l.el.toggleAttribute('data-grab', i === grab); });
  });
  life.later(300, lamps); return stopper(b);
};
export const breakers: Tool = { id: 'breakers', name: 'Breaker board', what: 'Throws the heavy switches at the end of an attack.', side: 'attacker', icon: 'M4 3h12v14H4zM8 6v8M12 6v8M6.5 8.5h3M10.5 11.5h3', fits: (m) => redTool(m) === 'breakers', open };
