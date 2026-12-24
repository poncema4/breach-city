import { h } from '../../ui/dom';
import { HOSTS } from '../../sim/world';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool, ToolJob } from '../types';
import { DAILY, doer, habit, minutes, odds, stamp, SURE, told } from './evidence';
import { bench, between, clamp, covers, drag, guide, LEVELS, pick, shake, type Bench } from './parts';
import { openPulse } from './pulse';
import { turn } from './variety';
import { byName, PEOPLE, STAFF, the } from './who';

/** The log reader. Records run past a glass that shows each line beside what is usual for that name. */

export interface Line { at: number; who: string; where: string }
export interface Habit { from: number; to: number; where: string }
export interface Records { lines: Line[]; habits: Record<string, Habit>; odd: number; verb: string }
export type Theme = 'traffic' | 'login' | 'proof' | 'remote' | 'blocked' | 'program' | 'files' | 'money' | 'port' | 'web';
const FOLDERS = [...new Set(STAFF.map((x) => x.dept))].map((d) => `the ${d} folder`), LAPTOPS = STAFF.map((x) => x.host);
/** Who can appear on a strip, what is usual for them, and how it is said. `own` is the usual thing when a name has one. */
const WORDS: Record<Theme, { who: string[]; where: string[]; verb: string; own?: (who: string) => string | undefined; about: string }> = {
  traffic: { who: LAPTOPS, where: ['the news site', 'the weather service', 'the map service', 'the supplier portal', 'the travel site'], verb: 'called', about: 'Calls to the internet around' },
  login: { who: PEOPLE, where: [...LAPTOPS, 'the VPN gateway'], verb: 'logged in from', own: (w) => byName.get(w)?.host, about: 'Logins around' },
  proof: { who: PEOPLE, where: ['a physical key', 'a phone', 'a code by mail'], verb: 'proved it with', about: 'Sign-ins around' },
  remote: { who: [...LAPTOPS, 'Print server', 'Intranet', 'HR system'], where: ['ITD-01', 'ITD-02', 'ITD-03', 'Update server', 'DSP-04', 'SAL-05'], verb: 'was steered from', about: 'Remote control around' },
  blocked: { who: [...LAPTOPS, 'Print server', 'Intranet'], where: ['Print server', 'File server', 'Intranet', 'Orders app', 'Web proxy', 'Domain controller'], verb: 'knocked on', about: 'Refused requests around' },
  program: { who: ['Mail reader', 'Route planner', 'Orders app', 'Label printer', 'Virus guard', 'Time clock', 'Copy job'], where: ['a person', 'the clock', 'an update', 'another program', 'a document'], verb: 'was started by', about: 'Programs on' },
  files: { who: PEOPLE, where: FOLDERS, verb: 'opened', own: (w) => { const d = byName.get(w)?.dept; return d && `the ${d} folder`; }, about: 'Files opened around' },
  money: { who: ['Fuel company', 'Brightwater Pallets', 'Norrland Trucking', 'Truck wash', 'Port office', 'Kestrel Cranes'], where: ['account 4410', 'account 7025', 'account 3368', 'account 9152', 'account 6841'], verb: 'was paid into', about: 'Payments around' },
  port: { who: ['Crane controller', 'Gate system', 'Cold store controller', 'Terminal system', 'Safety system'], where: ['the control room', 'the engineering station', 'the terminal system', 'the readings archive'], verb: 'got an order from', about: 'Orders around' },
  web: { who: ['Halden Foods', 'Norrland Trucking', 'The customs office', 'A search robot', 'Brightwater Pallets', 'Kestrel Cranes'], where: ['the tracking page', 'the price page', 'the contact page', 'the news page', 'the file drop'], verb: 'asked for', about: 'Visitors around' },
};
export const themeOf = (title: string): Theme => (/payment/i.test(title) ? 'money' : /order from|warm container/i.test(title) ? 'port' : /^Strange requests|page nobody|hole in/i.test(title) ? 'web' : /^Blocked/i.test(title) ? 'blocked' : /remote control|supplier signed/i.test(title) ? 'remote' : /sign-in|security key/i.test(title) ? 'proof'
  : /program|update|assistant|new rule|memory|scrambled/i.test(title) ? 'program' : /files|records|backup/i.test(title) ? 'files' : 'login');
/** The name on the strip that stands for the machine or person behind the alert. */
export const subjectOf = (theme: Theme, id?: string): string | undefined => { const w = WORDS[theme].who, p = STAFF.find((x) => x.id === id), x = HOSTS.find((q) => q.id === id); return [p?.first, p?.host, x?.name].find((n) => n && w.includes(n)); };
export const caption = (theme: Theme, id?: string) => `${WORDS[theme].about} ${the(id)}`;
export const breaks = (l: Line, h: Habit) => l.where !== h.where || l.at < h.from || l.at >= h.to;
export function records(seed: number, level: 0 | 1 | 2, theme: Theme, subject?: string): Records {
  const r = dice(seed), w = WORDS[theme], mixed = shuffle(w.who, r), names = [...(subject && w.who.includes(subject) ? [subject] : []), ...mixed.filter((n) => n !== subject)].slice(0, 3 + level), count = [7, 9, 12][level], habits: Record<string, Habit> = {};
  names.forEach((n, i) => { const from = i === 1 && !byName.has(n) && r() < 0.5 ? 0 : Math.floor(between(r, 6, 11)); habits[n] = { from: from * 60, to: (from ? from + Math.floor(between(r, 7, 10)) : 7) * 60, where: w.own?.(n) ?? pick(w.where.filter((x) => x !== n && x !== `the ${n.toLowerCase()}`), r) }; });
  const usual = (n: string): Line => { const q = habits[n]; return { at: Math.round(between(r, q.from + 5, q.to - 5)), who: n, where: q.where }; };
  const strange = usual(subject && names[0] === subject ? subject : pick(names, r)), q = habits[strange.who];
  if (r() < 0.5) strange.where = pick(w.where.filter((x) => x !== q.where && x !== strange.who && x.toLowerCase() !== `the ${strange.who.toLowerCase()}`), r);
  else { const gap = [240, 120, 50][level] + r() * 60; strange.at = Math.round(q.to + gap < 1435 ? q.to + gap : q.from - gap); }
  const rest = Array.from({ length: count - 1 }, (_, i) => usual(names[i % names.length])), lines = [...rest, strange].sort((a, b) => a.at - b.at);
  return { lines, habits, odd: lines.indexOf(strange), verb: w.verb };
}
export const readerSkill = (misses: number) => [1, 0.65, 0.35, 0.12][Math.min(3, misses)];
const time = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** One line on the strip, as it is read. */
export interface Row { at: string; who: string; what: string; usual: string; odd: boolean }
const KIND: Partial<Record<Evidence['kind'], Theme>> = { login: 'login', proof: 'proof', traffic: 'traffic', blocked: 'blocked', program: 'program', files: 'files', payment: 'money', port: 'port', web: 'web', account: 'login' };
/** Leaves out ordinary lines until the rest fits. */
const thin = (rows: Row[], most: number) => { let n = rows.length - most; return rows.filter((x, i) => x.odd || i % 2 === 0 || n-- <= 0).filter((x, _, all) => x.odd || all.length <= most || n-- <= 0); };
/** The strip of a job: the real lines when the rules gave some, with ordinary life of other people around them. */
export function strip(seed: number, level: 0 | 1 | 2, theme: Theme, subject?: string, ev?: Evidence, most = 12, now = Infinity): Row[] {
  const p = records(seed, level, theme, subject), rows = p.lines.map((l, i): Row => { const q = p.habits[l.who]; return { at: time(l.at), who: l.who, what: `${p.verb} ${l.where}`, usual: `${time(q.from)} to ${time(q.to)}, ${q.where}`, odd: i === p.odd }; });
  if (!ev?.lines.length) return thin(rows, most);
  const r = dice(seed ^ 41), names = `${ev.lines.map((l) => l.who).join()} ${ev.who} ${ev.where}`, real = ev.lines.map((l, i): Row => ({ at: l.at ?? '', who: doer(l, ev.kind).toLowerCase() === ev.where.toLowerCase() ? 'It' : doer(l, ev.kind), what: l.what, usual: habit(l, i), odd: !!l.odd }));
  const like = real.find((x) => x.at)?.at ?? '0h', timed = real.filter((x) => x.at), marks = timed.filter((x) => x.odd), hot = (marks.length ? marks : timed.slice(-1)).map((x) => Math.max(1, minutes(x.at))), base = hot[0] ?? 30, busy = Math.max(3, hot.length * 2), top = Number.isFinite(now) ? now : Math.max(base, ...timed.map((x) => minutes(x.at))), people = shuffle(PEOPLE.filter((x) => !names.includes(x)), r), daily = shuffle(DAILY, r);
  const other = Array.from({ length: Math.max(2, Math.min(most, [6, 8, 11][level]) - real.length) }, (_, i): Row => ({ at: stamp(Math.max(1, Math.min(top, i < busy ? hot[i % hot.length] ?? base : base - 14 + Math.floor(r() * 22))), like), who: people[i % people.length], what: daily[i % daily.length][0], usual: daily[i % daily.length][1], odd: false }));
  for (const x of timed) if (minutes(x.at) > top) x.at = stamp(top, like);
  // Several things happen in the minute of the alert, and nothing lies in the future. The clock gives nothing away.
  const out = shuffle([...timed, ...other], r).sort((x, y) => minutes(x.at) - minutes(y.at));
  for (const x of real) if (!x.at) out.splice(Math.floor(r() * (out.length + 1)), 0, x);
  return out;
}
const titleOf = (job: ToolJob) => job.view.alerts.find((a) => job.move.id.endsWith(`:${a.id}`))?.title ?? job.move.why;
const STEP = 58, GLASS = 118;

/** What every way of reading shares. A line is read, and then it is clipped or let go. */
interface Desk { b: Bench; list: Row[]; job: ToolJob; words(l: Row): (Node | string | false)[]; read(i: number): void; clip(i: number): void; none: HTMLButtonElement; hit(i: number): void; miss(text: string): void; solved(i: number): void }
/** The four faces of the log reader. */
export const FACES = ['strip', 'board', 'pile', 'belt'] as const;
function openRecords(given: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  // An alert about a phone call is still a record here, and nobody is talking.
  const job: ToolJob = given.evidence?.kind === 'call' ? { ...given, evidence: { ...given.evidence, kind: 'other' } } : given;
  const ev = job.evidence, face = FACES[turn('records', job.seed, 4)], theme = (ev && KIND[ev.kind]) ?? themeOf(titleOf(job)), id = job.to?.id ?? job.move.to, list = strip(job.seed, LEVELS[job.level], theme, subjectOf(theme, id), ev, face === 'strip' ? 12 : 8, job.view.minute), odd = list.findIndex((x) => x.odd);
  const where = ev ? `Records from around ${ev.where}` : caption(theme, id), sure = !!ev;
  const b = bench(job, stage, done, face === 'strip' ? 'reader' : `reader b-${face}`, `${where}. ${face === 'pile' ? (sure ? 'Throw away every line that fits its habit. Clip one that does not, or empty the pile.' : 'Throw away every line that fits its habit. Clip the one that does not.') : face === 'belt' ? (sure ? 'Tap a card to stop the belt. Clip one that breaks its habit, or say that nothing is odd.' : 'Tap a card to stop the belt. One card breaks its habit. Clip that one.') : sure ? 'Read every line. Clip one that breaks its habit, or say that nothing is odd.' : 'One line breaks its habit. Find it and clip it.'}`);
  const seen = new Set<number>(); let misses = 0;
  const none = h('button', { class: 'k-key', disabled: true, onclick: () => { if (b.over) return; if (odd < 0) desk.solved(-1); else desk.miss('One line still breaks its habit. Go through them again.'); } }, `0 of ${list.length} read`);
  const desk: Desk = {
    b, list, job, none, words: (l) => [l.at && h('b', {}, l.at), h('span', {}, l.who && (l.who === 'It' ? 'It' : h('strong', {}, l.who)), ` ${l.what}`)], hit() {},
    read(i) { if (seen.has(i)) return; seen.add(i); b.progress(); const all = seen.size === list.length; none.disabled = !all; none.textContent = all ? 'Nothing odd' : `${seen.size} of ${list.length} read`; },
    clip(i) { if (b.over) return; if (list[i].odd) desk.solved(i); else desk.miss(`${list[i].who || 'That line'} does this: ${list[i].usual}. It fits.`); },
    miss(text) { misses++; job.sound.bad(); b.say(text); if (misses === 3) b.after(900, () => b.stuck()); },
    solved(i) { if (b.over) return; if (i >= 0) desk.hit(i); const k = b.grade(readerSkill(misses)), l = list[i]; b.end(k, ev ? told(ev, k >= SURE) : `This is usual for ${l.who || 'this line'}: ${l.usual}. The line breaks that habit. Odd is not the same as bad, but it tells you what to ask about.`, 900); },
  };
  b.help(() => ({ say: 'Compare what happened with the green line below it. If the two do not agree, that is the one.' }), () => (odd >= 0 ? { say: `Look again at "${`${list[odd].who} ${list[odd].what}`.trim()}". Usual is: ${list[odd].usual}.`, ring: spotOf(odd) } : { say: 'You have not missed anything. When all lines are read, say that nothing is odd.', ring: none }));
  const spotOf = (face === 'strip' ? drumFace : face === 'board' ? boardFace : face === 'belt' ? beltFace : pileFace)(desk, sure);
  return { stop: b.stop };
}
const usualLine = (l: Row) => h('p', { class: 'lr-usual' }, h('i', {}, 'Usual'), l.usual);

/** A strip of paper runs under a glass. */
function drumFace(d: Desk, sure: boolean): (i: number) => Element {
  const { b, list, job } = d, rows = list.map((l) => h('div', { class: 'lr-row' }, ...d.words(l))), big = list.map((l) => h('div', { class: 'lr-big' }, h('p', {}, ...d.words(l)), usualLine(l)));
  const inner = h('div', { class: 'lr-inner' }, ...big), glass = h('div', { class: 'lr-glass' }, inner), drum = h('div', { class: 'lr-drum k-paper', tabindex: '0', role: 'slider', 'aria-orientation': 'vertical', 'aria-label': 'Record strip', 'aria-valuemin': 1, 'aria-valuemax': list.length }, ...rows, glass);
  b.root.append(drum, h('div', { class: 'k-row b-pair' }, h('button', { class: 'k-key b-main', onclick: () => mark() }, 'Clip this line'), sure && d.none)); guide(b, drum, [82, 74], [82, 30]);
  let pos = Math.min(2, list.length - 1), goal = pos, base = 0, last = -1;
  const place = () => {
    const mid = drum.clientHeight / 2 || 130, now = clamp(Math.round(pos), 0, list.length - 1);
    rows.forEach((row, i) => { const q = i - pos, y = q * STEP + clamp(q, -1, 1) * (GLASS / 2 - STEP / 2 + 3), far = clamp(Math.abs(y) / (mid + 30)); row.style.transform = `translateY(${mid - STEP / 2 + y}px) scaleY(${1 - far * far * 0.45})`; row.style.opacity = String(1 - far * far * 0.75); });
    inner.style.transform = `translateY(${-pos * GLASS}px)`;
    if (now !== last) { last = now; d.read(now); const l = list[now]; drum.setAttribute('aria-valuenow', String(now + 1)); drum.setAttribute('aria-valuetext', `${l.at} ${l.who} ${l.what}. Usual: ${l.usual}.`); }
  };
  const go = (n: number) => { goal = clamp(n, 0, list.length - 1); if (job.calm) { pos = goal; place(); } }, mark = () => { const i = clamp(Math.round(goal), 0, list.length - 1); if (!list[i].odd) { big[i].classList.add('fine'); shake(b, glass); } d.clip(i); };
  d.hit = (i) => { rows[i].classList.add('hit'); glass.classList.add('hit'); };
  drag(b, drum, { down() { base = pos; }, move(q) { pos = goal = clamp(base - q.dy / STEP, -0.3, list.length - 0.7); place(); }, up(q) {
    if (q.moved) { go(Math.round(pos)); return; } const box = drum.getBoundingClientRect(), y = q.y - box.top - box.height / 2; if (Math.abs(y) > GLASS / 2) go(Math.round(pos) + Math.sign(y) * Math.ceil((Math.abs(y) - GLASS / 2) / STEP)); } });
  b.on(drum, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (b.over) return; goal = Math.round(clamp(goal + clamp(e.deltaY / 100, -1, 1), 0, list.length - 1)); pos = goal; place(); });
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const v = { ArrowDown: 1, ArrowUp: -1, PageDown: 3, PageUp: -3 }[e.key]; if (v) { e.preventDefault(); go(Math.round(goal) + v); job.sound.tap(); } else if (e.key === 'Enter' && e.target === drum) { e.preventDefault(); mark(); } });
  b.on(window, 'resize', place);
  if (!job.calm) b.frames((dt) => { if (Math.abs(goal - pos) > 0.002) { pos += (goal - pos) * Math.min(1, dt * 14); place(); } });
  place(); drum.focus({ preventScroll: true });
  return (i) => { go(i); return glass; };
}

/** Eight slips hang on a board with their faces to the wall. A touch turns one over on the reading sheet. */
function boardFace(d: Desk, sure: boolean): (i: number) => Element {
  const { b, list, job } = d, short = (i: number) => String(i + 1), sheet = h('div', { class: 'lb-sheet k-paper', 'aria-live': 'polite' }, h('p', { class: 'lb-empty' }, 'Touch a slip to read it here.')); let on = -1;
  const slips = list.map((_, i) => h('button', { class: 'lb-slip', 'aria-pressed': 'false', style: `--tilt:${((i * 37) % 7) - 3}deg`, onclick: () => open(i) }, h('b', {}, h('span', { class: 'sr' }, 'Slip '), short(i)))), clip = h('button', { class: 'k-key b-main', disabled: true, onclick: () => { if (on < 0) return; if (!list[on].odd) { slips[on].classList.add('fine'); shake(b, sheet); } d.clip(on); } }, 'Clip this slip');
  const open = (i: number) => { if (b.over) return; on = i; job.sound.tap(); slips.forEach((s, k) => s.setAttribute('aria-pressed', String(k === i))); slips[i].classList.add('read'); clip.disabled = false; sheet.replaceChildren(h('div', { class: 'lr-big' }, h('p', {}, ...d.words(list[i])), usualLine(list[i]))); d.read(i); };
  b.root.append(sheet, h('div', { class: 'lb-board' }, ...slips), h('div', { class: 'k-row b-pair' }, clip, sure && d.none)); d.hit = (i) => { slips[i].classList.add('hit'); sheet.classList.add('hit'); };
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const v = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key], at = slips.indexOf(document.activeElement as HTMLButtonElement); if (!v) return; e.preventDefault(); slips[at < 0 ? 0 : clamp(at + v, 0, slips.length - 1)].focus(); });
  guide(b, b.root, [14, 62], 'press'); slips[0].focus({ preventScroll: true }); return (i) => { open(i); return slips[i]; };
}

/** A pile of cards. Whatever is ordinary gets thrown away, so only the strange one can stay. */
function pileFace(d: Desk, _sure: boolean): (i: number) => Element {
  const { b, list, job } = d, cards = list.map((l) => h('div', { class: 'lp-card k-paper' }, h('div', { class: 'lr-big' }, h('p', {}, ...d.words(l)), usualLine(l)))); let order = list.map((_, i) => i), busy = false;
  const pile = h('div', { class: 'lp-pile b-drag', tabindex: '0', role: 'group', 'aria-label': 'Pile of lines. Left arrow throws a line away, right arrow clips it.' }), left = h('p', { class: 'sr', role: 'status' }), bin = h('button', { class: 'k-key lp-bin', onclick: () => toss() }, 'It fits, away with it'), clip = h('button', { class: 'k-key b-main', onclick: () => keep() }, 'Clip it');
  const count = h('p', { class: 'lp-count' }); b.root.append(count, pile, h('div', { class: 'k-row b-pair' }, bin, clip), left);
  const deal = () => { pile.replaceChildren(...order.slice(0, 3).map((i) => cards[i]).reverse()); order.slice(0, 3).forEach((i, k) => { cards[i].style.transform = `translate(${k * 5}px, ${k * 6}px) rotate(${k ? (i % 3) - 1 : 0}deg)`; cards[i].classList.toggle('back', k > 0); }); count.textContent = order.length ? `${order.length} ${order.length === 1 ? 'line' : 'lines'} left in the pile` : 'The pile is empty'; if (order.length) { const l = list[order[0]]; left.textContent = `${l.at} ${l.who} ${l.what}. Usual: ${l.usual}.`; } };
  const toss = () => { if (b.over || busy || !order.length) return; const i = order[0]; if (list[i].odd) { shake(b, pile); deal(); d.miss(`Look twice. Usual is: ${list[i].usual}.`); order.push(order.shift()!); b.after(700, deal); return; }
    busy = true; cards[i].style.transform = 'translate(-130%, 30px) rotate(-14deg)'; job.sound.tap(); b.progress(); b.after(job.calm ? 40 : 190, () => { busy = false; order = order.filter((x) => x !== i); deal(); if (!order.length) d.solved(-1); else if (order.every((x) => list[x].odd)) b.say('Everything ordinary is gone. Clip what is left.'); }); };
  const keep = () => { if (b.over || busy || !order.length) return; const i = order[0]; if (!list[i].odd) shake(b, pile); d.clip(i); };
  d.hit = (i) => { cards[i].classList.add('hit'); };
  drag(b, pile, { move(q) { if (busy || !order.length) return; const el = cards[order[0]]; el.style.transition = 'none'; el.style.transform = `translate(${q.dx}px, ${q.dy * 0.3}px) rotate(${q.dx / 18}deg)`; bin.classList.toggle('near', q.dx < -50); clip.classList.toggle('near', q.dx > 50); }, up(q) { bin.classList.remove('near'); clip.classList.remove('near'); if (busy || !order.length) return; cards[order[0]].style.transition = ''; if (q.dx < -50) toss(); else if (q.dx > 50) { deal(); keep(); } else deal(); } });
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { if (e.repeat || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); if (e.key === 'ArrowLeft') toss(); else keep(); });
  deal(); guide(b, pile, [60, 50], [18, 56]); pile.focus({ preventScroll: true }); return (i) => { order = [i, ...order.filter((x) => x !== i)]; deal(); return cards[i]; };
}

/** Cards ride past on a belt, round and round. A touch stops it, and then the card in the frame is clipped or sent on. */
function beltFace(d: Desk, sure: boolean): (i: number) => Element {
  const { b, list, job } = d, n = list.length, cards = list.map((l) => h('div', { class: 'lc-card k-paper' }, h('div', { class: 'lr-big' }, h('p', {}, ...d.words(l)), usualLine(l)))), said = h('p', { class: 'sr', role: 'status' });
  const belt = h('div', { class: 'lc-belt', tabindex: '0', role: 'group', 'aria-label': 'Belt of cards. Left and right arrow move it, Enter clips the card in the middle.' }, ...cards, h('i', { class: 'lc-frame', 'aria-hidden': 'true' }));
  const main = h('button', { class: 'k-key b-main', onclick: () => { if (asleep) { asleep = pressing = false; show(); } else if (held) keep(); else halt(Math.round(pos)); } }), next = h('button', { class: 'k-key', onclick: () => run() }, 'It fits, send it on');
  let pos = 0, goal: number | undefined = 0, held = job.calm, base = 0, last = -1, /* the belt waits for the first touch, and its button says so */ asleep = !job.calm, pressing = false; const wrap = (i: number) => ((i % n) + n) % n, step = () => (cards[0].offsetWidth || 240) + 14;
  const place = () => { const w = step(); cards.forEach((c, i) => { let q = wrap(i - pos); if (q > n / 2) q -= n; c.style.transform = `translateX(${q * w}px)`; c.style.visibility = Math.abs(q) > 2.5 ? 'hidden' : ''; }); const at = wrap(Math.round(pos)); if (at !== last && Math.abs(pos - Math.round(pos)) < 0.2) { last = at; d.read(at); const l = list[at]; if (held) said.textContent = `${l.at} ${l.who} ${l.what}. Usual: ${l.usual}.`; } };
  const show = () => { belt.classList.toggle('held', held); main.textContent = held ? 'Clip this card' : asleep ? 'Start the belt' : 'Stop the belt'; next.hidden = !held; d.none.hidden = held && !job.calm; };
  b.on(main, 'pointerdown', () => { pressing = asleep; });
  const halt = (to: number) => { if (b.over) return; asleep = false; held = true; goal = to; job.sound.tap(); if (job.calm) { pos = to; place(); } last = -1; show(); };
  const run = () => { if (b.over) return; job.sound.tap(); if (job.calm) { halt(Math.round(pos) + 1); return; } goal = Math.round(goal ?? pos) + 1; held = false; show(); };
  const keep = () => { const i = wrap(Math.round(goal ?? pos)); if (b.over) return; if (!list[i].odd) { cards[i].classList.add('fine'); shake(b, belt); } d.clip(i); };
  d.hit = (i) => { pos = goal = i; held = true; place(); cards[i].classList.add('hit'); };
  drag(b, belt, { down() { base = pos; goal = undefined; pulled = true; }, move(q) { if (!q.moved) return; pos = base - q.dx / step(); place(); }, up(q) { pulled = false; if (q.moved) { halt(Math.round(pos)); return; } const box = belt.getBoundingClientRect(); halt(Math.round(pos + (q.x - box.left - box.width / 2) / step())); } }); let pulled = false;
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const v = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (v) { e.preventDefault(); halt(Math.round(goal ?? pos) + v); } else if (e.key === 'Enter' && e.target === belt) { e.preventDefault(); if (held) keep(); else halt(Math.round(pos)); } });
  b.root.append(belt, h('div', { class: 'k-row b-pair' }, main, next, sure && d.none), said); guide(b, belt, [50, 60], 'press'); b.on(window, 'resize', place);
  if (!job.calm) b.frames((dt) => { if (pulled || b.over || !b.begun) return; if (asleep && !pressing) { asleep = false; show(); } if (goal !== undefined && Math.abs(goal - pos) > 0.004) pos += (goal - pos) * Math.min(1, dt * 12); else if (held) { if (goal !== undefined && pos !== goal) pos = goal; } else { goal = undefined; pos += dt * [0.16, 0.2, 0.24][LEVELS[job.level]]; } place(); });
  show(); place(); belt.focus({ preventScroll: true }); return (i) => { halt(i); return cards[i]; };
}

const RHYTHM = /web traffic|asking about other|upload|can leave|key was used/i;
export const reader: Tool = {
  id: 'log-reader', name: 'Log reader', what: 'Runs the records of a machine past a glass, so the line that breaks a habit stands out.', side: 'defender', icon: 'M4 3h9l3 3v11H4zM13 3v3h3M7 9h6M7 12h6M7 15h3',
  fits: (m) => covers(['check-alert'], /^check:/)(m) && !isMail(m.why),
  open: (job, stage, done) => ((job.evidence ? job.evidence.kind === 'traffic' && odds(job.evidence).some((l) => /every|steady|clock|regular/i.test(l.what)) : RHYTHM.test(titleOf(job))) ? openPulse(job, stage, done) : openRecords(job, stage, done)),
};
/** Alerts that began with a message are looked at on the mail bench. */
export const isMail = (why: string) => /^(Strange email|A strange request)/i.test(why);
