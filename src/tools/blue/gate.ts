import type { Move } from '../../game/types';
import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, between, clamp, covers, drag, draw, guide, LEVELS, pick, shake } from './parts';
import { turn } from './variety';

/** The gatekeeper: closing a road without hurting who is on it, and opening one with a rule that is just wide enough. */

export type Road = 'bridge' | 'cables' | 'outside' | 'money' | 'updates' | 'phones';
export const roadOf = (m: Pick<Move, 'id' | 'family'>): Road => (/cable/.test(m.id) ? 'cables' : /outside|unshield/.test(m.id) ? 'outside' : m.family === 'hold-payments' || /payment/.test(m.id) ? 'money' : m.family === 'block-phones' || /phone/.test(m.id) ? 'phones' : m.family === 'stop-updates' || /update/.test(m.id) ? 'updates' : 'bridge');
/** Taking a shield off a hole is opening a door, so it needs a rule and not a plate. */
export const reopens = (m: Move) => m.side === 'defender' && /^unshield/.test(m.id);
/** Roads close by hand. Updates, phones and everything that opens again need a rule. */
export const byHand = (m: Move) => m.group === 'contain' && !['updates', 'phones'].includes(roadOf(m));

/* Closing: a barrier, traffic with gaps, and a span that must be empty before it moves. */
export const SPAN = { gate: 178, from: 190, to: 410, end: 660 }, HALF = 21;
/** Gaps between vehicles in units of road. Some are always wide enough to drop the barrier. */
export const traffic = (seed: number, level: 0 | 1 | 2): number[] => { const r = dice(seed), out = [between(r, 215, 300)]; for (let i = 1; i < 14; i++) out.push(out[i - 1] - (i % 2 ? between(r, 70, 88) : between(r, [165, 150, 138][level], [205, 185, 170][level]))); return out; };
/** Is somebody under the barrier? */
export const under = (xs: number[]) => xs.some((x) => Math.abs(x - SPAN.gate) < HALF + 3);
export const closeSkill = (hits: number, crossed: number, calm: boolean) => clamp(1 - hits * 0.22 - (calm ? 0 : clamp((crossed - 6) * 0.04, 0, 0.2)), 0.15);
/** Closing has three faces: one barrier, traffic from both sides with two barriers, and a flag set between two vehicles of a slow queue. */
export const CLOSE = ['one', 'both', 'flag'] as const, RULES = ['wheels', 'plates', 'dry'] as const;

/* Opening: a rule of a few wheels. Everything that fits every wheel is caught by the rule. */
export interface Cart { tags: string[]; good: boolean }
export interface Rule { wheels: { name: string; values: string[] }[]; carts: Cart[]; answer: number[] }
export const ANY = 'Any';
export const fitsRule = (c: Cart, rule: Pick<Rule, 'wheels'>, set: number[]) => c.tags.every((t, i) => set[i] === 0 || rule.wheels[i].values[set[i]] === t);
const WHEELS: Record<Road, [string, string[]][]> = {
  bridge: [['From', ['Office', 'Sales', 'Finance']], ['Carries', ['Orders', 'Mail', 'Tools']], ['Rides', ['Van', 'Truck', 'Cart']]],
  cables: [['From', ['Office', 'Portal', 'Reports']], ['Carries', ['Orders', 'Photos', 'Keys']], ['Rides', ['Cabin', 'Basket', 'Bench']]],
  outside: [['From', ['Port', 'Customs', 'Visitor']], ['Carries', ['Orders', 'Mail', 'Parts']], ['Rides', ['Ferry', 'Tug', 'Raft']]],
  money: [['Paid to', ['Drivers', 'Fuel', 'Repairs']], ['Account', ['Known', 'New', 'Changed']], ['Size', ['Small', 'Medium', 'Large']]],
  updates: [['Made by', ['Supplier', 'Us', 'Store']], ['Kind', ['Program', 'Fix', 'Font']], ['Arrived', ['Today', 'Last week', 'In May']]],
  phones: [['Phone', ['New', 'Known', 'Shared']], ['Asked', ['By phone', 'In person', 'By mail']], ['For', ['Admin', 'Driver', 'Clerk']]],
};
export function rule(seed: number, level: 0 | 1 | 2, road: Road): Rule {
  const r = dice(seed), wheels = WHEELS[road].slice(0, level === 0 ? 2 : 3).map(([name, v]) => ({ name, values: [ANY, ...v] })), count = level === 0 ? 4 : 6;
  for (;;) {
    const answer = wheels.map(() => (r() < 0.35 ? 0 : 1 + Math.floor(r() * 3))), used = answer.filter(Boolean).length; if (used < (level === 0 ? 1 : 2)) continue;
    const carts: Cart[] = [], seen = new Set<string>();
    for (let i = 0; i < 80 && carts.length < count; i++) { const hit = carts.length < count / 2, tags = wheels.map((w, k) => (answer[k] && (hit || r() < 0.55) ? w.values[answer[k]] : pick(w.values.slice(1), r))), c = { tags, good: false }; c.good = fitsRule(c, { wheels }, answer); if (seen.has(tags.join()) || c.good !== hit) continue; seen.add(tags.join()); carts.push(c); }
    if (carts.length === count) return { wheels, carts: shuffle(carts, r), answer };
  }
}
export const ruleRight = (p: Rule, set: number[]) => p.carts.every((c) => fitsRule(c, p, set) === c.good);
export const ruleSkill = (tries: number) => [1, 0.72, 0.5, 0.3][Math.min(3, tries)];

const CAR = {
  bridge: '<path d="M-21-8h27v-19h-27z"/><path class="c" d="M8-8v-14h8l6 8v6z"/><path class="g" d="M11-19h4l3.5 5H11z"/><path class="s" d="M-14-23v11M-7-23v11M0-23v11"/><circle class="k" cx="-13" cy="-5" r="5.5"/><circle class="k" cx="13" cy="-5" r="5.5"/>',
  cables: '<path d="M-19-2h38l2-15h-42z"/><path class="g" d="M-20-31h40l1 13h-42z"/><path class="c" d="M-20-36h40v5h-40zM-2-32h4v15h-4z"/><path class="s" d="M0-36v-20M-7-57H7"/>',
  outside: '<path d="M-22-10h44l-9 15h-28z"/><path class="c" d="M-12-23H4v12h-16z"/><path class="g" d="M-9-20h4v5h-4zM-2-20h4v5h-4z"/><path class="k" d="M7-29h6v18H7z"/>',
  money: '<path d="M-21-29h42V-2h-42z"/><path class="s" d="m-21-28 21 15 21-15"/><circle class="c" cy="-13" r="5"/>',
};
type Lane = keyof typeof CAR;
const row = (y: number, from: number, to: number, seed: number, cls: string) => { const r = dice(seed); let d = '', x = from, lit = ''; while (x < to) { const w = 22 + r() * 34, t = 18 + r() * 42, gable = r() < 0.4 ? `L${(x + w / 2).toFixed(0)} ${(y - t - 11).toFixed(0)}` : ''; d += `M${x.toFixed(0)} ${y}V${(y - t).toFixed(0)}${gable}L${(x + w).toFixed(0)} ${(y - t).toFixed(0)}V${y}z`; for (let q = x + 6; q < x + w - 6; q += 10) if (r() < 0.45) lit += `M${q.toFixed(0)} ${(y - t + 7 + Math.floor(r() * 2) * 11).toFixed(0)}h4v5h-4z`; x += w + r() * 8; } return `<path class="${cls}" d="${d}"/><path class="lit" d="${lit}"/>`; };
const FAR = `<circle class="moon" cx="374" cy="0" r="15"/>${row(150, -20, 178, 5, 'house')}${row(150, 424, 640, 9, 'house')}`, WAVES = '<path class="wave" d="M205 200h34M262 214h48M344 198h30M226 236h60M330 244h52"/>';
const SCENE: Record<Lane, string> = {
  bridge: `${FAR}<path class="sea" d="M-20 178h640v400H-20z"/>${WAVES}<path class="land" d="M-20 150h210v428H-20zM410 150h210v428H410z"/><path class="road" d="M-20 150h210v7H-20zM410 150h210v7H410z"/><path class="stone" d="M168 157h22v421h-22zM410 157h22v421h-22z"/><g class="leaf lf"><path class="deck" d="M190 150h110v10H190z"/><path class="truss" d="M194 160h100l-34 13h-52z"/></g><g class="leaf rt"><path class="deck" d="M300 150h110v10H300z"/><path class="truss" d="M406 160H306l34 13h52z"/></g>`,
  cables: `${FAR}<path class="land" d="M-20 206h210v372H-20zM410 206h210v372H410z"/><path class="sea" d="M190 222h220v356H190z"/><path class="stone" d="M168 206h22v372h-22zM410 206h22v372h-22z"/><path class="rope" d="M-20 93h660"/><path class="tower" d="M184 92h12v114h-12zM404 92h12v114h-12zM174 84h32v9h-32zM394 84h32v9h-32zM196 20h208v7H196zM196 20h8v66h-8zM396 20h8v66h-8z"/><g class="clamp"><path class="tower" d="M296-34h8v92h-8z"/><path class="shut" d="M278 56h44v28h-44z"/></g>`,
  outside: `${FAR}<path class="sea" d="M-20 146h640v432H-20z"/><path class="wave" d="M20 176h50M110 200h40M230 210h60M330 190h40M470 184h60M540 214h40M70 240h60M440 250h60"/><g class="boom"><path class="chain" d="M196 152h208"/><path class="float" d="M206 143h18v18h-18zM240 143h18v18h-18zM274 143h18v18h-18zM308 143h18v18h-18zM342 143h18v18h-18zM376 143h18v18h-18z"/></g><path class="stone" d="M178 112h24v466h-24zM398 112h24v466h-24z"/><path class="tower" d="M174 104h32v9h-32zM394 104h32v9h-32z"/>`,
  money: `<path class="wall" d="M-20-200h640v360H-20z"/><path class="lit" d="M30 20h60v44H30zM470 20h60v44h-60z"/><path class="land" d="M-20 226h640v352H-20z"/><path class="stone" d="M-20 160h640v12H-20z"/><path class="deck" d="M-20 150h640v10H-20z"/><path class="tower" d="M30 172h10v54H30zM120 172h10v54h-10zM470 172h10v54h-10zM560 172h10v54h-10zM186 66h12v160h-12zM402 66h12v160h-12z"/><g class="blind"><path class="shut" d="M198 0h204v84H198z"/><path class="s" d="M198 20h204M198 40h204M198 60h204"/></g><path class="tower" d="M178 44h244v24H178z"/>`,
};
const LANE: Record<Lane, { over: string; hold: string; thing: string; close: string }> = {
  bridge: { over: 'the bridge', close: 'raise the bridge', hold: 'Hold to raise the bridge', thing: 'truck' }, cables: { over: 'the rope', close: 'brake the rope', hold: 'Hold the brake', thing: 'cabin' },
  outside: { over: 'the harbor mouth', close: 'lift the chain', hold: 'Hold to lift the chain', thing: 'boat' }, money: { over: 'the belt', close: 'shut the blind', hold: 'Hold to shut the blind', thing: 'payment' },
};
const ARM = (x: number, turn: number) => `<g class="post"><path class="tower" d="M${x - 6} 96h12v54h-12z"/></g><g class="arm" data-x="${x}" data-turn="${turn}"><path d="M${x} 100h${-86 * turn}v9h${86 * turn}z"/><path class="w" d="M${x - 18 * turn} 100h${-18 * turn}v9h${18 * turn}zM${x - 54 * turn} 100h${-18 * turn}v9h${18 * turn}z"/></g>`;
const FAR_GATE = 422;

function close(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2], lane: Lane) {
  const face = CLOSE[turn('close', job.seed, 3)], L = LANE[lane], lv = LEVELS[job.level], both = face === 'both', flag = face === 'flag', speed = job.calm ? 52 : flag ? [46, 52, 58][lv] : [74, 84, 94][lv];
  const b = bench(job, stage, done, `gate b-${face}`, { one: `Drop the barrier into a gap between two ${L.thing}s. When ${L.over} is empty, hold the button to ${L.close}.`, both: `Traffic comes from both sides. Drop both barriers into gaps. When ${L.over} is empty, hold to ${L.close}.`, flag: `Touch the last ${L.thing} that may still cross. The barrier drops behind it. When ${L.over} is empty, hold to ${L.close}.` }[face]);
  // Vehicles have a place on their own road, counted from where they started. The second road runs the other way.
  interface Car { at: number; way: 1 | -1; el?: SVGGElement; hit?: SVGElement } const near = traffic(job.seed, lv), cars: Car[] = near.map((at) => ({ at, way: 1 })); if (both) traffic(job.seed ^ 909, lv).forEach((at) => cars.push({ at: at - 40, way: -1 }));
  const where = (c: Car) => (c.way === 1 ? c.at : 600 - c.at), blocks = (way: 1 | -1) => cars.some((c) => c.way === way && Math.abs(c.at - SPAN.gate) < HALF + 3);
  const tall = (stage.clientWidth || 700) < 520, box = both ? (tall ? '60 -52 480 362' : '0 -40 600 280') : tall ? '28 -62 400 362' : '0 -40 600 280';
  const art = draw(box, `${SCENE[lane]}<g class="cars">${cars.map((c) => `<g><g class="look${c.way < 0 ? ' other' : ''}">${CAR[lane]}</g></g>`).join('')}</g>${ARM(178, 1)}${both ? ARM(FAR_GATE, -1) : ''}`, `g-art ${lane}`);
  [...art.querySelectorAll<SVGGElement>('.cars > g')].forEach((g, i) => { cars[i].el = g; }); const arms = [...art.querySelectorAll<SVGGElement>('.arm')], moving = [...art.querySelectorAll<SVGGElement>('.leaf, .clamp, .boom, .blind')];
  const state = h('p', { class: 'g-state', role: 'status' }, 'The road is open'), scene = h('div', { class: 'g-scene' }, art), key = h('button', { class: 'k-key b-main', 'data-raw': true }), second = h('button', { class: 'k-key b-main', 'data-raw': true });
  art.setAttribute('preserveAspectRatio', both ? 'xMidYMid slice' : tall ? 'xMinYMid slice' : 'xMidYMid slice'); b.root.append(scene, h('div', { class: 'k-row b-foot' }, !both && state, both && second, key));
  let slow = 1; const down = [false, !both], swing = [0, both ? 0 : 1]; let held = false, lift = 0, hits = 0, crossed = 0, warned = false, cutAt: Car | undefined;
  const shut = () => down.every(Boolean), busy = () => cars.some((c) => c.at > SPAN.gate && c.at - HALF < SPAN.to + 14);
  const names = () => { if (shut()) { key.textContent = L.hold; key.classList.toggle('wait', busy()); second.hidden = true; } else if (both) { second.textContent = down[0] ? 'Left is down' : 'Drop left'; key.textContent = down[1] ? 'Right is down' : 'Drop right'; second.disabled = down[0]; key.disabled = down[1]; } else { key.textContent = flag ? (cutAt ? 'Waiting for the gap' : `Touch a ${L.thing}`) : 'Drop the barrier'; key.disabled = flag; } if (shut()) key.disabled = false; };
  const put = () => {
    for (const c of cars) if (c.el) c.el.style.transform = `translate(${where(c).toFixed(1)}px, 150px)`;
    arms.forEach((a, i) => a.setAttribute('transform', `rotate(${(1 - swing[i]) * 78 * Number(a.getAttribute('data-turn'))} ${a.getAttribute('data-x')} 104)`));
    for (const m of moving) m.setAttribute('transform', m.classList.contains('lf') ? `rotate(${-lift * 62} 190 155)` : m.classList.contains('rt') ? `rotate(${lift * 62} 410 155)` : m.classList.contains('clamp') ? `translate(0 ${lift * 8 - 24 * (1 - lift)})` : m.classList.contains('boom') ? `translate(0 ${(1 - lift) * 60})` : `translate(0 66) scale(1 ${0.02 + lift * 0.98})`);
  };
  const drop = (side: 0 | 1) => {
    if (b.over || down[side]) return; const way = side ? -1 : 1;
    if (blocks(way)) { hits++; swing[side] = 0.55; job.sound.bad(); shake(b, art); b.say(`A ${L.thing} is right under the barrier. Press when you see the road between two of them.`); if (hits >= 3) b.after(700, () => b.stuck()); return; }
    down[side] = true; job.sound.tap(); b.progress(); names(); if (shut()) { b.say(`Closed for new traffic. Wait until ${L.over} is empty, then hold the button.`); key.focus({ preventScroll: true }); } else (side ? second : key).focus({ preventScroll: true });
  };
  const press = (side: 0 | 1) => { if (shut()) held = true; else if (!flag) drop(side); };
  ([[key, both ? 1 : 0], [second, 0]] as [HTMLButtonElement, 0 | 1][]).forEach(([el, side]) => {
    b.on(el, 'pointerdown', (e: PointerEvent) => { if (e.button > 0) return; try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } press(side); });
    b.on(el, 'keydown', (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(side); } }); b.on(el, 'keyup', () => { held = false; }); b.on(el, 'blur', () => { held = false; });
    b.on(el, 'click', (e: MouseEvent) => { if (e.detail === 0 && !held) { if (!shut()) press(side); else { held = true; b.after(1400, () => { held = false; }); } } }); b.on(el, 'contextmenu', (e: Event) => e.preventDefault()); // screen readers click without a press
  });
  b.on(window, 'pointerup', () => { held = false; }); b.on(window, 'pointercancel', () => { held = false; });
  // The flag face: choose the last one, and the barrier waits for the gap behind it.
  const waiting = () => cars.filter((c) => c.at < SPAN.gate - HALF && where(c) > -10).sort((x, y) => y.at - x.at); let aim = 0; const pickLast = (c?: Car) => { if (b.over || down[0] || !c) return; cutAt = c; cars.forEach((x) => x.el?.classList.toggle('last', x === c)); job.sound.tap(); b.progress(); b.say('That is the last one. The barrier drops as soon as it has passed.'); names(); };
  if (flag) {
    b.on(scene, 'pointerdown', (e: PointerEvent) => { const q = art.getScreenCTM?.(); if (!q || down[0]) return; const x = (e.clientX - q.e) / q.a, c = [...cars].filter((v) => v.at < SPAN.gate - 4).sort((v, w) => Math.abs(where(v) - x) - Math.abs(where(w) - x))[0]; if (c && Math.abs(where(c) - x) < 60) pickLast(c); });
    scene.tabIndex = 0; scene.setAttribute('role', 'button'); scene.setAttribute('aria-label', `Choose the last ${L.thing}. Arrow keys choose, Enter sets the flag.`); b.on(scene, 'keydown', (e: KeyboardEvent) => { const list = waiting(), d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); aim = clamp(aim + d, 0, Math.max(0, list.length - 1)); cars.forEach((x) => x.el?.classList.toggle('aim', x === list[aim])); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickLast(list[Math.min(aim, list.length - 1)]); } });
  }
  b.frames((dt) => {
    if (b.over) { put(); return; }
    down.forEach((d, i) => { swing[i] += ((d ? 1 : 0) - swing[i]) * Math.min(1, dt * 11); });
    for (const c of cars) { const g = c.way === 1 ? down[0] : down[1], mine = cars.filter((v) => v.way === c.way), front = Math.min(...mine.filter((v) => v.at > c.at).map((v) => v.at)), stop = front <= SPAN.gate ? front - HALF * 2 - 8 : Infinity, wall = g && c.at <= SPAN.gate - HALF - 2 ? SPAN.gate - HALF - 3 : Infinity, was = c.at; c.at = Math.max(was, Math.min(was + speed * slow * dt, stop, wall)); if (b.begun && was < SPAN.gate && c.at >= SPAN.gate) crossed++; }
    // The road never runs empty while it is open, so nobody has to hurry and nobody waits for nothing.
    for (const way of [1, -1] as const) if (!down[way === 1 ? 0 : 1]) { const mine = cars.filter((c) => c.way === way); for (const c of mine) if (c.at > SPAN.end) { c.at = Math.min(...mine.map((v) => v.at)) - (cars.indexOf(c) % 2 ? 160 : 178); c.el?.classList.remove('last'); } }
    if (cutAt && !down[0] && cutAt.at > SPAN.gate + HALF + 6 && !blocks(1)) drop(0);
    const full = busy(); if (shut()) { key.classList.toggle('wait', full); state.textContent = full ? `A ${L.thing} is still on the way` : lift > 0 ? 'Closing' : 'Empty. Hold the button'; if (both && !full && !lift) b.say(`${L.over[0].toUpperCase() + L.over.slice(1)} is empty. Hold the button now.`); }
    if (held && full && shut() && !warned) { warned = true; hits++; job.sound.bad(); shake(b, art); b.say(`Somebody is still on it. Let the last ${L.thing} get across first.`); held = false; b.after(900, () => { warned = false; }); }
    if (held && !full && shut()) lift = Math.min(1, lift + dt / 0.9); else if (lift > 0 && lift < 1) lift = Math.max(0, lift - dt * 0.5);
    put();
    if (lift >= 1) { state.textContent = 'Closed'; const k = b.grade(closeSkill(hits, crossed, job.calm)); b.end(k, hits ? 'It is closed, and it was rough on the way. Work that is cut off halfway leaves broken orders to repair later.' : 'First you stopped what was new, then you let the rest get across. Nothing was cut in half, so nothing has to be repaired tomorrow.', 700); }
  });
  b.help(() => (shut() ? { say: `Watch ${L.over}. Hold the button when nothing is on it.`, ring: key } : flag ? { say: `Touch any ${L.thing} on the left. It becomes the last one.`, ring: scene } : { say: `The gaps come in pairs: two ${L.thing}s close together, then a wide gap. Press in the wide one.`, ring: key }), () => { if (shut()) return { say: busy() ? 'Almost empty. Get ready.' : 'It is empty. Hold the button now.', ring: key }; if (flag) { pickLast(waiting()[0]); return { say: 'The barrier drops behind the marked one.', ring: scene }; } slow = 0.45; return { say: 'The traffic goes slower now. Press as soon as the barrier has free road under it.', ring: both ? [second, key].filter((x) => !x.disabled) : key }; });
  names(); if (flag) guide(b, scene, [22, 52], 'press'); else guide(b, key.parentElement!, [82, 50], 'press'); put(); (flag ? scene : both ? second : key).focus({ preventScroll: true }); return { stop: b.stop };
}

const SAY: Record<Road, [string, string, string]> = {
  bridge: ['Trucks', 'Set the wheels so that only the trucks with a flag may cross first.', 'Open for these'], cables: ['Cabins', 'Set the wheels so that only the cabins with a flag may ride first.', 'Open for these'], outside: ['Boats', 'Set the wheels so that only the boats with a flag may enter first.', 'Open for these'],
  money: ['Payments', 'Set the wheels so that only the payments with a flag go out first.', 'Pay these first'], updates: ['Packages', 'Set the wheels so that the rule catches every package with a flag, and nothing else.', 'Use this rule'], phones: ['Requests', 'Set the wheels so that the rule catches every request with a flag, and nothing else.', 'Use this rule'],
};
/** A finished rule, and more traffic to try it on. The player says what it will catch. */
export function dryRun(seed: number, level: 0 | 1 | 2, road: Road): Rule { return rule(seed, level === 0 ? 1 : level, road); }
function open(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2], road: Road) {
  const face = RULES[turn('rule', job.seed, 3)], stops = job.move.group === 'contain'; if (face === 'dry') return dry(job, stage, done, road);
  const p = rule(job.seed, LEVELS[job.level], road), live = job.level !== 'expert', set = p.wheels.map(() => 0); let tries = 0;
  const b = bench(job, stage, done, `rule b-${face}`, `${face === 'plates' ? SAY[road][1].replace('Set the wheels so that', 'Choose words so that') : SAY[road][1]} "Any" lets everything through that line.`.replace('lets everything through that line', 'means that it does not matter')), carts = p.carts.map((c) => h('li', { class: 'c-cart', 'data-flag': c.good }, h('i', { class: 'c-flag' }), ...c.tags.map((t, i) => h(i ? 'span' : 'b', {}, t)), h('span', { class: 'sr' }))), list = h('ul', { class: 'c-carts', 'data-live': live, 'data-hold': stops, 'aria-label': SAY[road][0] }, ...carts);
  const pull = (i: number, v: number) => { if (b.over || v === set[i]) return; const before = score(); set[i] = v; job.sound.tap(); shows[i](); update(); if (live && score() > before) b.progress(); }, score = () => p.carts.filter((c) => fitsRule(c, p, set) === c.good).length, shows: (() => void)[] = [];
  const wheels = p.wheels.map((w, i) => {
    if (face === 'plates') { const chips = w.values.map((v, k) => h('button', { class: 'c-chip', role: 'radio', 'aria-checked': 'false', 'aria-label': `${w.name}: ${v}`, onclick: () => pull(i, k) }, v)); shows[i] = () => chips.forEach((c, k) => c.setAttribute('aria-checked', String(k === set[i]))); return h('div', { class: 'c-col', role: 'radiogroup', 'aria-label': w.name }, h('b', {}, w.name), ...chips); }
    const reel = h('div', { class: 'c-reel' }, ...w.values.map((v) => h('span', {}, v))), el = h('div', { class: 'c-wheel', role: 'spinbutton', tabindex: '0', 'aria-label': w.name, 'aria-valuemin': 0, 'aria-valuemax': 3, 'aria-valuenow': 0, 'aria-valuetext': ANY }, reel); let base = 0;
    const turnTo = (n: number) => { const v = ((n % 4) + 4) % 4; if (v === set[i]) shows[i](); else pull(i, v); }; shows[i] = () => { reel.style.transition = ''; reel.style.transform = `translateY(${-set[i] * 100}%)`; el.setAttribute('aria-valuenow', String(set[i])); el.setAttribute('aria-valuetext', w.values[set[i]]); };
    drag(b, el, { down() { base = set[i]; }, move(q) { if (!q.moved) return; const h1 = el.clientHeight || 60, at = clamp(base - q.dy / h1, -0.3, 3.3); reel.style.transition = 'none'; reel.style.transform = `translateY(${-at * 100}%)`; }, up(q) { if (!q.moved) turnTo(set[i] + 1); else turnTo(clamp(Math.round(base - q.dy / (el.clientHeight || 60)), 0, 3)); } });
    b.on(el, 'keydown', (e: KeyboardEvent) => { const d = { ArrowUp: -1, ArrowDown: 1, Enter: 1, ' ': 1 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); turnTo(set[i] + d); } else if (s) { e.preventDefault(); wheels[(i + s + wheels.length) % wheels.length].querySelector<HTMLElement>('.c-wheel')?.focus(); } });
    b.on(el, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (Math.abs(e.deltaY) > 20) turnTo(clamp(set[i] + Math.sign(e.deltaY), 0, 3)); });
    return h('div', { class: 'c-col' }, h('b', {}, w.name), el);
  });
  const state = h('p', { class: 'c-state', role: 'status' }), go = h('button', { class: 'k-key b-main', onclick: () => commit() }, SAY[road][2]);
  const mark = (on: boolean) => p.carts.forEach((c, i) => { const hit = on && fitsRule(c, p, set); carts[i].classList.toggle('in', hit); carts[i].lastElementChild!.textContent = `${c.good ? 'Has a flag. ' : ''}${on ? (hit ? 'The rule catches it.' : 'The rule leaves it out.') : ''}`; });
  const update = () => { mark(live); const wide = p.carts.filter((c) => fitsRule(c, p, set) && !c.good).length, tight = p.carts.filter((c) => !fitsRule(c, p, set) && c.good).length; state.textContent = !live ? 'Think it through, then try it' : wide ? `Too wide. ${wide} without a flag ${wide === 1 ? 'is' : 'are'} in` : tight ? `Too narrow. ${tight} with a flag ${tight === 1 ? 'is' : 'are'} out` : 'Exactly the ones with a flag'; };
  const commit = () => {
    if (b.over) return; mark(true); if (!ruleRight(p, set)) { tries++; shake(b, list); job.sound.bad(); const wide = p.carts.some((c) => fitsRule(c, p, set) && !c.good); b.say(wide ? 'Too wide. It also catches some without a flag. The green frames show what it catches.' : 'Too narrow. It leaves out some with a flag. The green frames show what it catches.'); if (tries >= 3) b.after(900, () => b.stuck()); return; }
    list.classList.add('sent'); const k = b.grade(ruleSkill(tries)); b.end(k, stops ? 'The rule catches what it should, and nothing else. Honest work goes on beside it, so nobody will ask you to switch it off.' : 'You opened for what you know and nothing more. The rest can follow once someone has looked at it.', 1200);
  };
  b.root.append(list, h('div', { class: 'c-wheels', 'data-n': wheels.length }, ...wheels), h('div', { class: 'k-row b-foot' }, state, go)); shows.forEach((f) => f()); update(); guide(b, wheels[0].parentElement!, [16, 80], face === 'plates' ? 'press' : [16, 40]); wheels[0].querySelector<HTMLElement>('[tabindex], button')?.focus({ preventScroll: true });
  b.help(() => ({ say: 'Read only the ones with a flag. Which word do they all share? Set that one, and leave the rest on Any.', ring: carts.filter((_, i) => p.carts[i].good) }), () => { const i = p.answer.findIndex((v, k) => v !== set[k]); return i < 0 || ruleRight(p, set) ? { say: 'This rule is right. Use it.', ring: go } : { say: `Set "${p.wheels[i].name}" to "${p.wheels[i].values[p.answer[i]]}".`, ring: face === 'plates' ? wheels[i].querySelectorAll('.c-chip')[p.answer[i]] : wheels[i] }; });
  return { stop: b.stop };
}
/** The rule is written already. Before it goes live, somebody has to say what it will catch. */
function dry(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2], road: Road) {
  const p = dryRun(job.seed, LEVELS[job.level], road), stops = job.move.group === 'contain', b = bench(job, stage, done, 'rule b-dry', `Try the rule on paper first. Touch every ${SAY[road][0].toLowerCase().replace(/s$/, '')} that it will ${stops ? 'stop' : 'let through'}, and no other. Then switch it on.`), got = p.carts.map(() => false); let tries = 0;
  const carts = p.carts.map((c, i) => h('button', { class: 'c-cart', 'aria-pressed': 'false', 'aria-label': c.tags.join(', '), onclick: () => { if (b.over) return; got[i] = !got[i]; carts[i].setAttribute('aria-pressed', String(got[i])); carts[i].classList.toggle('in', got[i]); carts[i].classList.remove('fine'); job.sound.tap(); if (got[i] === p.carts[i].good) b.progress(); tell(); } }, ...c.tags.map((t, k) => h(k ? 'span' : 'b', {}, t)))), list = h('div', { class: 'c-carts' }, ...carts);
  const words = p.wheels.map((w, i) => h('div', { class: 'c-word', 'data-any': p.answer[i] === 0 }, h('b', {}, w.name), h('span', {}, p.answer[i] ? w.values[p.answer[i]] : 'does not matter'))), state = h('p', { class: 'c-state', role: 'status' }), go = h('button', { class: 'k-key b-main', onclick: () => commit() }, 'Switch it on'), tell = () => { const n = got.filter(Boolean).length; state.textContent = n ? `${n} marked` : 'Nothing marked yet'; go.disabled = !n; };
  const commit = () => { if (b.over) return; const wrong = p.carts.findIndex((c, i) => c.good !== got[i]); if (wrong >= 0) { tries++; job.sound.bad(); shake(b, list); b.say(got[wrong] ? `One marked card does not fit the rule. Every word of the rule has to be on the card.` : 'The rule catches one more that you did not mark.'); if (tries >= 3) b.after(900, () => b.stuck()); return; } list.classList.add('sent'); b.end(b.grade(ruleSkill(tries)), 'You knew what the rule does before it was live. Most trouble with new rules comes from what they catch by accident.', 1100); };
  b.root.append(h('div', { class: 'c-rule' }, ...words), list, h('div', { class: 'k-row b-foot' }, state, go)); tell(); guide(b, list, [18, 30], 'press'); carts[0].focus({ preventScroll: true });
  b.on(list, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key], i = carts.indexOf(document.activeElement as HTMLButtonElement); if (d && i >= 0) { e.preventDefault(); carts[clamp(i + d, 0, carts.length - 1)].focus(); } });
  b.help(() => ({ say: 'Take the words of the rule one by one. A card has to carry all of them.', ring: words.filter((_, i) => p.answer[i] !== 0) }), () => { const i = p.carts.findIndex((c, k) => c.good !== got[k]); return i < 0 ? { say: 'All marked. Switch it on.', ring: go } : { say: got[i] ? 'This one does not fit. Take the mark off.' : 'This one fits every word. Mark it.', ring: carts[i] }; });
  return { stop: b.stop };
}

export const gate: Tool = {
  id: 'gatekeeper', name: 'Gatekeeper', what: 'Closes a road without hurting the people on it, or opens one with a rule that fits.', side: 'defender', icon: 'M3 17V8h3v9M6 10h11v3H6M9 10l-1.5 3M13 10l-1.5 3M2 17h16',
  fits: (m) => covers(['switch-path', 'stop-updates', 'hold-payments', 'block-phones'], /bridge|cables|outside|updates|payments|:phones|^(raise|lower)-/)(m) || reopens(m),
  open: (job, stage, done) => (byHand(job.move) ? close(job, stage, done, roadOf(job.move) as Lane) : open(job, stage, done, roadOf(job.move))),
};
