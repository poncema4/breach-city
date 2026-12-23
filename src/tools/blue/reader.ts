import { h } from '../../ui/dom';
import { HOSTS } from '../../sim/world';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool, ToolJob } from '../types';
import { DAILY, doer, minutes, odds, stamp, SURE, told } from './evidence';
import { bench, between, clamp, covers, drag, guide, LEVELS, pick, shake } from './parts';
import { openPulse } from './pulse';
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
/** The strip of a job: the real lines when the rules gave some, with ordinary life of other people around them. */
export function strip(seed: number, level: 0 | 1 | 2, theme: Theme, subject?: string, ev?: Evidence): Row[] {
  const p = records(seed, level, theme, subject), rows = p.lines.map((l, i): Row => { const q = p.habits[l.who]; return { at: time(l.at), who: l.who, what: `${p.verb} ${l.where}`, usual: `${time(q.from)} to ${time(q.to)}, ${q.where}`, odd: i === p.odd }; });
  if (!ev?.lines.length) return rows;
  const r = dice(seed ^ 41), names = `${ev.lines.map((l) => l.who).join()} ${ev.who} ${ev.where}`, real = ev.lines.map((l): Row => ({ at: l.at ?? '', who: doer(l, ev.kind).toLowerCase() === ev.where.toLowerCase() ? 'It' : doer(l, ev.kind), what: l.what, usual: l.usual ?? 'nothing noted', odd: !!l.odd }));
  const like = real.find((x) => x.at)?.at ?? '0h', last = Math.max(30, ...real.map((x) => minutes(x.at))), people = shuffle(PEOPLE.filter((x) => !names.includes(x)), r), daily = shuffle(DAILY, r);
  const other = Array.from({ length: Math.max(3, [6, 8, 11][level] - real.length) }, (_, i): Row => ({ at: stamp(Math.max(1, last - 40 + Math.floor(r() * 48)), like), who: people[i % people.length], what: daily[i % daily.length][0], usual: daily[i % daily.length][1], odd: false }));
  const out = [...real.filter((x) => x.at), ...other].sort((x, y) => minutes(x.at) - minutes(y.at));
  for (const x of real) if (!x.at) out.splice(Math.floor(r() * (out.length + 1)), 0, x);
  return out;
}
const titleOf = (job: ToolJob) => job.view.alerts.find((a) => job.move.id.endsWith(`:${a.id}`))?.title ?? job.move.why;
const STEP = 58, GLASS = 118;

function openRecords(given: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  // An alert about a phone call is still a record here, and nobody is talking.
  const job: ToolJob = given.evidence?.kind === 'call' ? { ...given, evidence: { ...given.evidence, kind: 'other' } } : given;
  const ev = job.evidence, theme = (ev && KIND[ev.kind]) ?? themeOf(titleOf(job)), id = job.to?.id ?? job.move.to, list = strip(job.seed, LEVELS[job.level], theme, subjectOf(theme, id), ev), odd = list.findIndex((x) => x.odd);
  const b = bench(job, stage, done, 'reader', `${ev ? `Records from around ${ev.where}` : caption(theme, id)}. ${ev ? 'Clip a line that breaks its habit, if there is one.' : 'Pull the strip through the glass and clip the one line that breaks a habit.'}`);
  const words = (l: Row) => [l.at && h('b', {}, l.at), h('span', {}, l.who && h('strong', {}, l.who), ` ${l.what}`)];
  const rows = list.map((l) => h('div', { class: 'lr-row' }, ...words(l)));
  const big = list.map((l) => h('div', { class: 'lr-big' }, h('p', {}, ...words(l)), h('p', { class: 'lr-usual' }, h('i', {}, 'Usual'), l.usual)));
  const inner = h('div', { class: 'lr-inner' }, ...big), glass = h('div', { class: 'lr-glass' }, inner);
  const drum = h('div', { class: 'lr-drum k-paper', tabindex: '0', role: 'slider', 'aria-orientation': 'vertical', 'aria-label': 'Record strip', 'aria-valuemin': 1, 'aria-valuemax': list.length }, ...rows, glass);
  const clip = h('button', { class: 'k-key b-main', onclick: () => mark() }, 'Clip this line'), none = h('button', { class: 'k-key', disabled: true, onclick: () => nothing() }, 'Nothing odd');
  const seen = new Set<number>(); b.root.append(drum, h('div', { class: 'k-row b-pair' }, clip, ev && none)); guide(b, drum, [82, 74], [82, 30]);
  let pos = Math.min(2, list.length - 1), goal = pos, misses = 0, base = 0, last = -1;
  const place = () => {
    const mid = drum.clientHeight / 2 || 130, now = Math.round(pos);
    rows.forEach((row, i) => { const d = i - pos, y = d * STEP + clamp(d, -1, 1) * (GLASS / 2 - STEP / 2 + 3), far = clamp(Math.abs(y) / (mid + 30)); row.style.transform = `translateY(${mid - STEP / 2 + y}px) scaleY(${1 - far * far * 0.45})`; row.style.opacity = String(1 - far * far * 0.75); });
    inner.style.transform = `translateY(${-pos * GLASS}px)`;
    if (now !== last) { last = now; seen.add(now); if (seen.size === list.length) none.disabled = false; const l = list[now]; drum.setAttribute('aria-valuenow', String(now + 1)); drum.setAttribute('aria-valuetext', `${l.at} ${l.who} ${l.what}. Usual: ${l.usual}.`); }
  };
  const go = (n: number) => { goal = clamp(n, 0, list.length - 1); if (job.calm) { pos = goal; place(); } };
  const miss = (text: string) => {
    misses++; shake(b, glass); job.sound.bad(); if (misses < 3) { b.say(text); return; }
    if (odd >= 0) { go(odd); glass.classList.add('hit'); } b.end(readerSkill(misses), ev ? told(ev, false) : 'You clipped lines that fit the habit, and the odd one nearly slipped by. Without knowing what is normal, every line looks guilty.', 1400);
  };
  const mark = () => {
    if (b.over) return; const i = clamp(Math.round(goal), 0, list.length - 1), l = list[i];
    if (l.odd) { rows[i].classList.add('hit'); glass.classList.add('hit'); return b.end(readerSkill(misses), ev ? told(ev, readerSkill(misses) >= SURE) : `This is usual for ${l.who || 'this line'}: ${l.usual}. The line breaks that habit. Odd is not the same as bad, but it tells you what to ask about.`); }
    big[i].classList.add('fine'); miss('That one fits the habit. Compare it with the usual line below.');
  };
  const nothing = () => { if (b.over) return; if (odd < 0) { glass.classList.add('hit'); b.end(readerSkill(misses), told(ev!, readerSkill(misses) >= SURE)); } else miss('One line still breaks its habit. Go through them again.'); };
  drag(b, drum, { down() { base = pos; }, move(q) { pos = goal = clamp(base - q.dy / STEP, -0.3, list.length - 0.7); place(); }, up(q) {
    if (q.moved) { go(Math.round(pos)); return; } const box = drum.getBoundingClientRect(), y = q.y - box.top - box.height / 2; if (Math.abs(y) > GLASS / 2) go(Math.round(pos) + Math.sign(y) * Math.ceil((Math.abs(y) - GLASS / 2) / STEP)); } });
  b.on(drum, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (b.over) return; pos = goal = clamp(goal + clamp(e.deltaY / 100, -1, 1), 0, list.length - 1); goal = Math.round(goal); place(); });
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 3, PageUp: -3 }[e.key]; if (d) { e.preventDefault(); go(Math.round(goal) + d); job.sound.tap(); } else if (e.key === 'Enter' && e.target === drum) { e.preventDefault(); mark(); } });
  b.on(window, 'resize', place);
  if (!job.calm) b.frames((dt) => { if (Math.abs(goal - pos) > 0.002) { pos += (goal - pos) * Math.min(1, dt * 14); place(); } });
  place(); drum.focus({ preventScroll: true });
  return { stop: b.stop };
}

const RHYTHM = /web traffic|asking about other|upload|can leave|key was used/i;
export const reader: Tool = {
  id: 'log-reader', name: 'Log reader', what: 'Runs the records of a machine past a glass, so the line that breaks a habit stands out.', side: 'defender', icon: 'M4 3h9l3 3v11H4zM13 3v3h3M7 9h6M7 12h6M7 15h3',
  fits: (m) => covers(['check-alert'], /^check:/)(m) && !isMail(m.why),
  open: (job, stage, done) => ((job.evidence ? job.evidence.kind === 'traffic' && odds(job.evidence).some((l) => /every|steady|clock|regular/i.test(l.what)) : RHYTHM.test(titleOf(job))) ? openPulse(job, stage, done) : openRecords(job, stage, done)),
};
/** Alerts that began with a message are looked at on the mail bench. */
export const isMail = (why: string) => /^(Strange email|A strange request)/i.test(why);
