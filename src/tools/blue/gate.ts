import type { Move } from '../../game/types';
import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, between, clamp, covers, drag, draw, guide, LEVELS, pick, shake } from './parts';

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
export const traffic = (seed: number, level: 0 | 1 | 2): number[] => { const r = dice(seed), out = [between(r, 215, 300)]; for (let i = 1; i < 14; i++) out.push(out[i - 1] - (i % 2 ? between(r, 70, 88) : between(r, [150, 128, 112][level], [200, 170, 150][level]))); return out; };
export const under = (xs: number[]) => xs.some((x) => Math.abs(x - SPAN.gate) < HALF + 4);
export const onSpan = (xs: number[]) => xs.some((x) => x > SPAN.gate && x - HALF < SPAN.to + 8);
export const closeSkill = (hits: number, crossed: number, calm: boolean) => clamp(1 - hits * 0.32 - (calm ? 0 : clamp((crossed - 3) * 0.08, 0, 0.35)), 0.08);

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
export const ruleSkill = (p: Rule, set: number[], tries: number) => { const wrong = p.carts.filter((c) => fitsRule(c, p, set) !== c.good).length; return clamp(1 - (wrong / p.carts.length) * 1.5 - tries * 0.25, 0.08); };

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
const LANE: Record<Lane, { brief: string; hold: string; thing: string }> = {
  bridge: { brief: 'Drop the barrier between two trucks. When the bridge is empty, hold to raise it.', hold: 'Hold to raise the bridge', thing: 'truck' },
  cables: { brief: 'Close the station between two cabins. When the rope is empty, hold the brake.', hold: 'Hold the brake', thing: 'cabin' },
  outside: { brief: 'Drop the barrier between two boats. When the harbor mouth is empty, hold to lift the chain.', hold: 'Hold to lift the chain', thing: 'boat' },
  money: { brief: 'Drop the barrier between two payments. When the belt is empty, hold to shut the blind.', hold: 'Hold to shut the blind', thing: 'payment' },
};

function close(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2], lane: Lane) {
  const L = LANE[lane], b = bench(job, stage, done, 'gate', L.brief), xs = traffic(job.seed, LEVELS[job.level]), speed = job.calm ? 58 : [82, 92, 104][LEVELS[job.level]];
  const tall = (stage.clientWidth || 700) < 520, art = draw(tall ? '28 -62 400 362' : '0 -40 600 280', `${SCENE[lane]}<g class="cars">${xs.map(() => `<g>${CAR[lane]}</g>`).join('')}</g><g class="post"><path class="tower" d="M172 96h12v54h-12z"/></g><g class="arm"><path d="M178 100h-86v9h86z"/><path class="w" d="M160 100h-18v9h18zM124 100h-18v9h18z"/></g>`, `g-art ${lane}`);
  const cars = [...art.querySelectorAll<SVGGElement>('.cars > g')], arm = art.querySelector<SVGGElement>('.arm'), moving = [...art.querySelectorAll<SVGGElement>('.leaf, .clamp, .boom, .blind')], state = h('p', { class: 'g-state' }, 'The road is open'), key = h('button', { class: 'k-key b-main', 'data-raw': true }, 'Drop the barrier');
  art.setAttribute('preserveAspectRatio', tall ? 'xMinYMid slice' : 'xMidYMid slice'); b.root.append(h('div', { class: 'g-scene' }, art), h('div', { class: 'k-row b-foot' }, state, key));
  let down = false, swing = 0, held = false, lift = 0, hits = 0, crossed = 0, warned = false, jolt = 0;
  const put = () => {
    cars.forEach((c, i) => { c.style.transform = `translate(${xs[i].toFixed(1)}px, 150px)`; });
    arm?.setAttribute('transform', `rotate(${(1 - swing) * 78} 178 104)`);
    for (const m of moving) m.setAttribute('transform', m.classList.contains('lf') ? `rotate(${-lift * 62} 190 155)` : m.classList.contains('rt') ? `rotate(${lift * 62} 410 155)` : m.classList.contains('clamp') ? `translate(0 ${lift * 8 - 24 * (1 - lift)})` : m.classList.contains('boom') ? `translate(0 ${(1 - lift) * 60})` : `translate(0 66) scale(1 ${0.02 + lift * 0.98})`);
  };
  const drop = () => {
    if (b.over || down) return;
    if (under(xs)) { hits++; swing = 0.55; jolt = 1; job.sound.bad(); shake(b, art); b.say(`The barrier hit a ${L.thing}. Wait for a gap.`); if (hits > 3) { down = true; } return; }
    down = true; job.sound.tap(); key.textContent = L.hold; state.textContent = 'Closed for new traffic'; key.classList.add('wait');
  };
  const press = () => { if (!down) drop(); else held = true; };
  b.on(key, 'pointerdown', (e: PointerEvent) => { if (e.button > 0) return; press(); }); b.on(window, 'pointerup', () => { held = false; }); b.on(window, 'pointercancel', () => { held = false; });
  b.on(key, 'keydown', (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } }); b.on(key, 'keyup', () => { held = false; }); b.on(key, 'blur', () => { held = false; });
  b.on(key, 'click', (e: MouseEvent) => { if (e.detail === 0 && !held) { if (!down) drop(); else { held = true; b.after(1400, () => { held = false; }); } } }); // screen readers click without a press
  b.on(key, 'contextmenu', (e: Event) => e.preventDefault());
  b.frames((dt) => {
    if (b.over) { put(); return; }
    jolt = Math.max(0, jolt - dt * 2); swing += ((down ? 1 : 0) - swing) * Math.min(1, dt * 11);
    for (let i = 0; i < xs.length; i++) { const next = xs[i] + speed * dt, front = Math.min(...xs.filter((v) => v > xs[i])), stop = front <= SPAN.gate ? front - HALF * 2 - 8 : Infinity, wall = down && xs[i] <= SPAN.gate - HALF - 3 ? SPAN.gate - HALF - 4 : Infinity, was = xs[i]; xs[i] = Math.max(was, Math.min(next, stop, wall)); if (b.begun && was < SPAN.gate && xs[i] >= SPAN.gate) crossed++; }
    // Until the first press the traffic never ends, so nobody has to hurry while reading.
    if (!b.begun) for (let i = 0; i < xs.length; i++) if (xs[i] > SPAN.end) xs[i] = Math.min(...xs) - 150;
    const busy = onSpan(xs);
    if (!down && xs.every((x) => x > SPAN.gate + HALF)) { crossed = 14; drop(); }
    if (down) { key.classList.toggle('wait', busy); state.textContent = busy ? `A ${L.thing} is still on the way` : lift > 0 ? 'Closing' : 'Empty. Go.'; }
    if (held && busy && !warned) { warned = true; hits++; job.sound.bad(); shake(b, art); b.say(`Someone is still on it. Let the last ${L.thing} get across first.`); held = false; b.after(900, () => { warned = false; }); }
    if (held && !busy) lift = Math.min(1, lift + dt / 0.9); else if (lift > 0 && lift < 1) lift = Math.max(0, lift - dt * 0.7);
    put();
    if (lift >= 1) { state.textContent = 'Closed'; const s = closeSkill(hits, crossed, job.calm); b.end(s, hits ? `It is closed, and ${hits === 1 ? `one ${L.thing} was` : `${hits} ${L.thing}s were`} caught in it. Work that is cut off halfway leaves broken orders to repair later.` : crossed > 5 && !job.calm ? `Closed without damage, but ${crossed} went across while you waited. When someone is inside, every minute an open road stays open helps them.` : 'First you stopped what was new, then you let the rest get across. Nothing was cut in half, so nothing has to be repaired tomorrow.', 700); }
  });
  guide(b, key.parentElement!, [82, 50], 'press'); put(); key.focus({ preventScroll: true }); return { stop: b.stop };
}

const SAY: Record<Road, [string, string, string]> = {
  bridge: ['Trucks', 'Set the wheels so that only the trucks with a flag may cross first.', 'Open for these'], cables: ['Cabins', 'Set the wheels so that only the cabins with a flag may ride first.', 'Open for these'], outside: ['Boats', 'Set the wheels so that only the boats with a flag may enter first.', 'Open for these'],
  money: ['Payments', 'Set the wheels so that only the payments with a flag go out first.', 'Pay these first'], updates: ['Packages', 'Set the wheels so that the rule catches every package with a flag, and nothing else.', 'Use this rule'], phones: ['Requests', 'Set the wheels so that the rule catches every request with a flag, and nothing else.', 'Use this rule'],
};
function open(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2], road: Road) {
  const p = rule(job.seed, LEVELS[job.level], road), stops = job.move.group === 'contain', live = job.level !== 'expert', set = p.wheels.map(() => 0); let tries = 0;
  const b = bench(job, stage, done, 'rule', SAY[road][1]), carts = p.carts.map((c) => h('li', { class: 'c-cart', 'data-flag': c.good }, h('i', { class: 'c-flag' }), ...c.tags.map((t, i) => h(i ? 'span' : 'b', {}, t)), h('span', { class: 'sr' }))), list = h('ul', { class: 'c-carts', 'data-live': live, 'data-hold': stops, 'aria-label': SAY[road][0] }, ...carts);
  const wheels = p.wheels.map((w, i) => {
    const reel = h('div', { class: 'c-reel' }, ...w.values.map((v) => h('span', {}, v))), el = h('div', { class: 'c-wheel', role: 'spinbutton', tabindex: '0', 'aria-label': w.name, 'aria-valuemin': 0, 'aria-valuemax': 3, 'aria-valuenow': 0, 'aria-valuetext': ANY }, reel); let base = 0;
    const turn = (n: number) => { const v = ((n % 4) + 4) % 4; if (b.over || v === set[i]) { put(); return; } set[i] = v; job.sound.tap(); put(); update(); }, put = () => { reel.style.transition = ''; reel.style.transform = `translateY(${-set[i] * 100}%)`; el.setAttribute('aria-valuenow', String(set[i])); el.setAttribute('aria-valuetext', w.values[set[i]]); };
    drag(b, el, { down() { base = set[i]; }, move(q) { if (!q.moved) return; const h1 = el.clientHeight || 60, at = clamp(base - q.dy / h1, -0.3, 3.3); reel.style.transition = 'none'; reel.style.transform = `translateY(${-at * 100}%)`; }, up(q) { if (!q.moved) turn(set[i] + 1); else turn(clamp(Math.round(base - q.dy / (el.clientHeight || 60)), 0, 3)); } });
    b.on(el, 'keydown', (e: KeyboardEvent) => { const d = { ArrowUp: -1, ArrowDown: 1, Enter: 1, ' ': 1 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); turn(set[i] + d); } else if (s) { e.preventDefault(); wheels[(i + s + wheels.length) % wheels.length].querySelector<HTMLElement>('.c-wheel')?.focus(); } });
    b.on(el, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (Math.abs(e.deltaY) > 20) turn(clamp(set[i] + Math.sign(e.deltaY), 0, 3)); });
    return h('div', { class: 'c-col' }, h('b', {}, w.name), el);
  });
  const state = h('p', { class: 'c-state', role: 'status' }), go = h('button', { class: 'k-key b-main', onclick: () => commit() }, SAY[road][2]);
  const mark = (on: boolean) => p.carts.forEach((c, i) => { const hit = on && fitsRule(c, p, set); carts[i].classList.toggle('in', hit); carts[i].lastElementChild!.textContent = `${c.good ? 'Has a flag. ' : ''}${on ? (hit ? 'The rule catches it.' : 'The rule leaves it out.') : ''}`; });
  const update = () => { mark(live); const n = p.carts.filter((c) => fitsRule(c, p, set)).length; state.textContent = live ? `The rule catches ${n} of ${p.carts.length}` : 'Think it through, then try it'; };
  const commit = () => {
    if (b.over) return; mark(true); const wide = p.carts.filter((c) => fitsRule(c, p, set) && !c.good).length, tight = p.carts.filter((c) => !fitsRule(c, p, set) && c.good).length;
    if (wide + tight && tries < 1) { tries++; shake(b, list); job.sound.bad(); b.say(wide ? `Too wide. It also catches ${wide} without a flag.` : `Too narrow. It leaves out ${tight} with a flag.`); return; }
    const s = ruleSkill(p, set, tries); list.classList.add('sent');
    b.end(s, !(wide + tight) ? (stops ? 'The rule catches what it should, and nothing else. Honest work goes on beside it, so nobody will ask you to switch it off.' : 'You opened for what you know and nothing more. The rest can follow once someone has looked at it.') : wide ? (stops ? 'The rule was too wide, so honest work got stuck in it. People then look for a way around your rule.' : 'The rule was too wide, so unchecked traffic came along with the rest. After an attack, open a little at a time.') : 'The rule was too narrow, so work that should have moved is waiting. It is safe, and it costs goodwill.', 1200);
  };
  b.root.append(list, h('div', { class: 'c-wheels', 'data-n': wheels.length }, ...wheels), h('div', { class: 'k-row b-foot' }, state, go)); update(); guide(b, wheels[0].parentElement!, [16, 80], [16, 40]); wheels[0].querySelector<HTMLElement>('.c-wheel')?.focus({ preventScroll: true });
  return { stop: b.stop };
}

export const gate: Tool = {
  id: 'gatekeeper', name: 'Gatekeeper', what: 'Closes a road without hurting the people on it, or opens one with a rule that fits.', side: 'defender', icon: 'M3 17V8h3v9M6 10h11v3H6M9 10l-1.5 3M13 10l-1.5 3M2 17h16',
  fits: (m) => covers(['switch-path', 'stop-updates', 'hold-payments', 'block-phones'], /bridge|cables|outside|updates|payments|:phones|^(raise|lower)-/)(m) || reopens(m),
  open: (job, stage, done) => (byHand(job.move) ? close(job, stage, done, roadOf(job.move) as Lane) : open(job, stage, done, roadOf(job.move))),
};
