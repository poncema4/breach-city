import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, between, clamp, covers, drag, LEVELS, PEOPLE, pick, shake } from './parts';
import { openPulse } from './pulse';

/** The log reader. Records run past a glass that shows each line beside what is usual for that name. */

export interface Line { at: number; who: string; where: string }
export interface Habit { from: number; to: number; where: string }
export interface Records { lines: Line[]; habits: Record<string, Habit>; odd: number; verb: string }
export type Theme = 'login' | 'program' | 'files' | 'money' | 'port';
const WORDS: Record<Theme, { who: string[]; where: string[]; verb: string }> = {
  login: { who: PEOPLE, where: ['the dispatch desk', 'the finance room', 'the sales floor', 'the help desk', 'the night desk', 'the legal office'], verb: 'logged in from' },
  program: { who: ['Mail reader', 'Route planner', 'Label printer', 'Virus guard', 'Time clock', 'Map viewer', 'Copy job'], where: ['a person', 'the clock', 'an update', 'another program', 'a document'], verb: 'was started by' },
  files: { who: PEOPLE, where: ['route maps', 'price lists', 'training files', 'holiday plans', 'customs forms', 'driver files'], verb: 'opened' },
  money: { who: ['Fuel company', 'Tire shop', 'Paper mill', 'Truck wash', 'Port office', 'Tool shop'], where: ['account 4410', 'account 7025', 'account 3368', 'account 9152', 'account 6841'], verb: 'was paid into' },
  port: { who: ['Crane 1', 'Crane 2', 'Truck gate', 'Cold store', 'Harbor pump', 'Belt 3'], where: ['the control room', 'the crane cabin', 'the night desk', 'the gate office', 'the repair shop'], verb: 'got an order from' },
};
export const themeOf = (title: string): Theme => (/payment/i.test(title) ? 'money' : /order from|warm container/i.test(title) ? 'port' : /program|document|update|assistant|rule|memory|page nobody|hole in/i.test(title) ? 'program' : /file|record|backup/i.test(title) ? 'files' : 'login');
export const breaks = (l: Line, h: Habit) => l.where !== h.where || l.at < h.from || l.at >= h.to;
export function records(seed: number, level: 0 | 1 | 2, theme: Theme): Records {
  const r = dice(seed), w = WORDS[theme], names = shuffle(w.who, r).slice(0, 3 + level), count = [7, 9, 12][level], habits: Record<string, Habit> = {};
  names.forEach((n, i) => { const from = i === 0 && r() < 0.5 ? 0 : Math.floor(between(r, 6, 11)); habits[n] = { from: from * 60, to: (from ? from + Math.floor(between(r, 7, 10)) : 7) * 60, where: pick(w.where, r) }; });
  const usual = (n: string): Line => { const q = habits[n]; return { at: Math.round(between(r, q.from + 5, q.to - 5)), who: n, where: q.where }; };
  const strange = usual(pick(names, r)), q = habits[strange.who];
  if (r() < 0.5) strange.where = pick(w.where.filter((x) => x !== q.where), r);
  else { const gap = [240, 120, 50][level] + r() * 60; strange.at = Math.round(q.to + gap < 1435 ? q.to + gap : q.from - gap); }
  const rest = Array.from({ length: count - 1 }, (_, i) => usual(names[i % names.length])), lines = [...rest, strange].sort((a, b) => a.at - b.at);
  return { lines, habits, odd: lines.indexOf(strange), verb: w.verb };
}
export const readerSkill = (misses: number) => [1, 0.65, 0.35, 0.12][Math.min(3, misses)];
const time = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const titleOf = (job: ToolJob) => job.view.alerts.find((a) => job.move.id.endsWith(`:${a.id}`))?.title ?? job.move.why;
const STEP = 58, GLASS = 118;

function openRecords(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const theme = themeOf(titleOf(job));
  const p = records(job.seed, LEVELS[job.level], theme), b = bench(job, stage, done, 'reader', 'Pull the strip through the glass. Clip the one line that breaks a habit.');
  const words = (l: Line) => [h('b', {}, time(l.at)), h('span', {}, h('strong', {}, l.who), ` ${p.verb} ${l.where}`)];
  const rows = p.lines.map((l) => h('div', { class: 'lr-row' }, ...words(l)));
  const big = p.lines.map((l) => { const q = p.habits[l.who]; return h('div', { class: 'lr-big' }, h('p', {}, ...words(l)), h('p', { class: 'lr-usual' }, h('i', {}, 'Usual'), `${time(q.from)} to ${time(q.to)}, ${q.where}`)); });
  const inner = h('div', { class: 'lr-inner' }, ...big), glass = h('div', { class: 'lr-glass' }, inner);
  const drum = h('div', { class: 'lr-drum k-paper', tabindex: '0', role: 'slider', 'aria-orientation': 'vertical', 'aria-label': 'Record strip', 'aria-valuemin': 1, 'aria-valuemax': p.lines.length }, ...rows, glass);
  const clip = h('button', { class: 'k-key b-main', onclick: () => mark() }, 'Clip this line');
  b.root.append(drum, clip);
  let pos = 2, goal = 2, misses = 0, base = 0, last = -1;
  const place = () => {
    const mid = drum.clientHeight / 2 || 130, now = Math.round(pos);
    rows.forEach((row, i) => { const d = i - pos, y = d * STEP + clamp(d, -1, 1) * (GLASS / 2 - STEP / 2 + 3), far = clamp(Math.abs(y) / (mid + 30)); row.style.transform = `translateY(${mid - STEP / 2 + y}px) scaleY(${1 - far * far * 0.45})`; row.style.opacity = String(1 - far * far * 0.75); });
    inner.style.transform = `translateY(${-pos * GLASS}px)`;
    if (now !== last) { last = now; const l = p.lines[now], q = p.habits[l.who]; drum.setAttribute('aria-valuenow', String(now + 1)); drum.setAttribute('aria-valuetext', `${time(l.at)}, ${l.who} ${p.verb} ${l.where}. Usual: ${time(q.from)} to ${time(q.to)}, ${q.where}.`); }
  };
  const go = (n: number) => { goal = clamp(n, 0, p.lines.length - 1); if (job.calm) { pos = goal; place(); } };
  const mark = () => {
    if (b.over) return; const i = Math.round(goal), l = p.lines[i];
    if (i === p.odd) {
      rows[i].classList.add('hit'); glass.classList.add('hit'); const q = p.habits[l.who];
      return b.end(readerSkill(misses), `${l.who} ${l.where === q.where ? `is usually seen from ${time(q.from)} to ${time(q.to)}` : `${p.verb.startsWith('was ') ? `is usually ${p.verb.slice(4)}` : `usually ${p.verb.replace('logged', 'logs').replace('opened', 'opens').replace('got', 'gets')}`} ${q.where}`}, and this line breaks that habit. Odd is not the same as bad, but it tells you what to ask about.`);
    }
    misses++; big[i].classList.add('fine'); shake(b, glass); job.sound.bad();
    if (misses > 2) { go(p.odd); glass.classList.add('hit'); return b.end(readerSkill(misses), 'You clipped lines that fit the habit, and the odd one nearly slipped by. Without knowing what is normal, every line looks guilty.', 1400); }
    b.say('That one fits the habit. Compare the time and the place with the usual ones.');
  };
  drag(b, drum, { down() { base = pos; }, move(q) { pos = goal = clamp(base - q.dy / STEP, -0.3, p.lines.length - 0.7); place(); }, up(q) {
    if (q.moved) { go(Math.round(pos)); return; } const box = drum.getBoundingClientRect(), y = q.y - box.top - box.height / 2; if (Math.abs(y) > GLASS / 2) go(Math.round(pos) + Math.sign(y) * Math.ceil((Math.abs(y) - GLASS / 2) / STEP)); } });
  b.on(drum, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (b.over) return; pos = goal = clamp(goal + clamp(e.deltaY / 100, -1, 1), 0, p.lines.length - 1); goal = Math.round(goal); place(); });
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
  open: (job, stage, done) => (RHYTHM.test(titleOf(job)) ? openPulse(job, stage, done) : openRecords(job, stage, done)),
};
/** Alerts that began with a message are looked at on the mail bench. */
export const isMail = (why: string) => /^(Strange email|A strange request|A new bank account|A manager's new number)/i.test(why);
