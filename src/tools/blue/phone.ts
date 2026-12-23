import { h, icon } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool, ToolJob } from '../types';
import { SURE, told } from './evidence';
import { bench, guide, clamp, covers, firstName, LEVELS, PEOPLE, pick, shake } from './parts';

/** The phone: ring the number from your own list, then let people talk and write down what matters. */

export interface Said { text: string; fact?: number }
export interface Call { list: { name: string; number: string }[]; right: number; note?: string; said: Said[]; heads: string[]; bank: boolean }
const FACTS: [string, string[]][] = [
  ['Where', ['I am at my own desk right now.', 'I am in the meeting room upstairs.', 'I am working from home today.']],
  ['Who else', ['Nobody else uses my computer.', 'A colleague borrows it on Fridays.', 'The trainee sat here last week.']],
  ['Restarted', ['I last restarted it on Monday.', 'It has been on since last week.', 'I turned it off last night.']],
];
const BANK: [string, string[]][] = [
  ['Case', ['Your case number is 7204.', 'I opened case 3318 for you.', 'This is case number 5096.']],
  ['Who decides', ['The payments desk decides that.', 'My team leader has to sign it.', 'The night team takes these.']],
  ['Until when', ['We can act until five today.', 'The next cut-off is at noon.', 'After six it gets much harder.']],
];
const TALK = ['One second, the kettle is on.', 'Is this about the parking?', 'It is so busy this week.', 'Sorry, the other line rang.', 'You sound far away.', 'Did you see the ferry today?', 'My chair is broken again.', 'I like that you call yourself.', 'Hold on, I need my glasses.', 'The heating is far too warm.', 'Lunch was very good today.', 'Let me close the window.'];
const BUSY = ['Please hold for a moment.', 'I am looking for the right screen.', 'The system is slow this morning.', 'You are the ninth caller today.', 'Let me fetch a pen.', 'Is it raining there too?', 'Thank you for waiting.', 'I have to spell that slowly.', 'My colleague waves hello.', 'One more second, please.'];
export function call(seed: number, level: 0 | 1 | 2, name: string, bank = false, ev?: Evidence): Call {
  const r = dice(seed), number = () => String(200 + Math.floor(r() * 800)), used = new Set<string>(), fresh = (like?: string) => { for (;;) { const n = like ? shuffle([...like], r).join('') : number(), m = used.has(n) || new Set(n).size < 2 ? number() : n; if (!used.has(m)) { used.add(m); return m; } } };
  const target = fresh(), others = shuffle(PEOPLE.filter((x) => x !== name), r).slice(0, 2).map((n) => ({ name: bank ? pick(['Port office', 'Insurance', 'Tax office', 'Fuel company'], r) : n, number: fresh(level === 2 ? target : undefined) }));
  if (bank && others[0].name === others[1].name) others[1].name = 'Print shop';
  const list = shuffle([{ name, number: target }, ...others], r), real = !bank && ev ? spokenBy(ev) : undefined, facts = real ? real.map((text, i) => ({ text, fact: i })) : (bank ? BANK : FACTS).map(([, t], i) => ({ text: pick(t, r), fact: i })), talk = shuffle(bank ? BUSY : TALK, r).slice(0, [3, 4, 6][level]).map((text) => ({ text }));
  // Something small comes first, so nobody has to catch a fact in the first second.
  if (real && !real.length) return { list, right: list.findIndex((x) => x.name === name), said: [], heads: [], bank };
  const said: Said[] = [talk[0], ...(real ? weave(facts, talk.slice(1), r) : shuffle([...facts, ...talk.slice(1)], r))];
  return { list, right: list.findIndex((x) => x.name === name), ...(level > 0 ? { note: fresh() } : {}), said, heads: real ? real.map((_, i) => `Note ${i + 1}`) : (bank ? BANK : FACTS).map(([k]) => k), bank };
}
/** The words of the person, sentence by sentence. Nothing when nobody picks up. */
export const spokenBy = (ev: Evidence): string[] => (ev.says && !ev.says.includes('"') ? [] : (ev.lines.at(-1)?.what ?? '').match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()).filter(Boolean).slice(0, 4) ?? []);
/** What the person really says keeps its order. Small talk falls between. */
function weave(facts: Said[], talk: Said[], r: () => number): Said[] { const out = [...facts]; for (const t of talk) out.splice(Math.floor(r() * (out.length + 1)), 0, t); return out; }
export const phoneSkill = (facts: number, wrong: number, misdialed: number, trap: boolean, again: number, all = 3) => clamp(0.15 + (facts / all) * 0.85 - wrong * 0.16 - misdialed * 0.08 - (trap ? 0.3 : 0) - again * 0.1, 0.05);

const nameOf = (job: ToolJob, bank: boolean) => { if (bank) return 'The bank'; const team = /the (night shift|sales team)/i.exec(job.move.label)?.[1]; if (team) return team[0].toUpperCase() + team.slice(1); const m = /(?:ring|call) (?:the (?:real )?)?([A-Z][a-z]+)/i.exec(job.move.label)?.[1], first = firstName(job); return /laptop|system|server|[a-z]-\u2060?\d|^the /i.test(first) || !first ? (m && /^[A-Z]/.test(m) ? m : 'Night shift') : m && /^[A-Z]/.test(m) && m !== first ? m : first; };
export const phone: Tool = {
  id: 'phone', name: 'Phone', what: 'Calls a real person on the number you already have, and listens.', side: 'defender', icon: 'M5 3h3l1.5 4-2 1.5a10 10 0 0 0 4 4l1.5-2 4 1.5v3c0 1-1 2-2 2C8.5 17 3 11.5 3 5c0-1 1-2 2-2z',
  fits: covers(['call-person', 'recall-money'], /^(call|ring|recall):/),
  open(job, stage, done) {
    const bank = job.move.family === 'recall-money' || /^recall/.test(job.move.id), name = nameOf(job, bank), ev = bank ? undefined : job.evidence, letters = !ev || /^ring/.test(job.move.id), p = call(job.seed, LEVELS[job.level], name, bank, ev), all = p.heads.length, target = p.list[p.right];
    const b = bench(job, stage, done, 'phone', `Dial ${bank ? 'the bank' : name}. Use the number from your own phone list.`); let dialed = '', misdialed = 0, trap = false, wrong = 0, again = 0;
    const screen = h('output', { class: 'p-screen k-screen', 'aria-label': 'Number' }), key = (d: string) => h('button', { class: 'k-key', 'aria-label': d === '<' ? 'Delete' : d, onclick: () => press(d) }, d === '<' ? icon('back') : d);
    const list = h('div', { class: 'p-list k-paper' }, h('b', {}, 'Company phone list'), ...p.list.map((x) => h('p', {}, h('span', {}, x.name), h('strong', {}, x.number)))), note = letters && p.note && h('p', { class: 'p-note' }, 'From the message: ', h('strong', {}, p.note));
    const desk = h('div', { class: 'p-dial' }, h('div', { class: 'p-side' }, list, note), h('div', { class: 'p-pad' }, screen, h('div', { class: 'p-keys' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '<', '0'].map(key))));
    const typed = () => { screen.textContent = dialed.padEnd(3, '\u2013').split('').join(' '); };
    const press = (d: string) => {
      if (b.over || dialed.length > 2) return; job.sound.tap(); dialed = d === '<' ? dialed.slice(0, -1) : dialed + d; typed(); if (dialed.length < 3) return;
      const ok = dialed === target.number, own = letters && dialed === p.note, retry = (t: string) => { b.say(t); shake(b, desk); job.sound.bad(); b.after(600, () => { dialed = ''; typed(); }); };
      if (ok) { b.say(`Ringing. ${bank ? 'The bank' : name} picks up.`); b.after(job.calm ? 200 : 700, talk); } else if (own) { trap = true; retry('That number came with the message, so it may lead to whoever wrote it. Use your own list.'); } else { misdialed++; retry('Wrong number. Read the list once more.'); }
    };
    b.on(b.root, 'keydown', (e: KeyboardEvent) => { if (!desk.isConnected) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') { e.preventDefault(); press('<'); } });
    b.root.append(desk); typed(); guide(b, list, [88, 20 + (p.right + 1) * 22], 'press'); desk.querySelector('button')?.focus({ preventScroll: true });

    const talk = () => {
      if (ev && !p.said.length) { b.say('It rings and rings. Nobody picks up.'); b.end(phoneSkill(1, 0, misdialed, trap, 0, 1), told(ev, true), 1200); return; }
      b.say(ev ? 'Say hello, then touch what matters for your notes. Leave the small talk alone.' : 'Say hello, then catch the three things for your notes. Leave the small talk alone.'); const got = new Set<number>(), blanks = p.heads.map((k) => h('p', {}, h('span', {}, k), h('strong', {}, '')));
      const air = h('div', { class: 'p-air', tabindex: '-1' }), pad = h('div', { class: 'p-notes k-paper' }, ...blanks); const hello = h('button', { class: 'k-key b-main p-hello', onclick: () => { hello.remove(); talking = true; air.focus({ preventScroll: true }); if (job.calm) { air.classList.add('still'); p.said.forEach(add); } } }, 'Say hello'); let talking = false; air.append(hello); desk.replaceWith(air, pad); hello.focus({ preventScroll: true }); interface Slip { el: HTMLButtonElement; y: number; said: Said } const slips: Slip[] = []; const queue = [...p.said]; let wait = 0;
      const finish = () => { const n = got.size, s = phoneSkill(n, wrong, misdialed, trap, again, all); b.end(s, ev ? told(ev, s >= SURE) : trap ? 'You first dialed the number from the message. A call only proves something when you choose the number yourself.' : n === 3 && !wrong ? (bank ? 'You wrote down who decides and until when. With money on its way, the right desk and a case number save precious minutes.' : 'You let them talk and wrote down the facts. People at ease remember more than people who feel blamed.') : n === 3 ? 'You have the facts, and you broke in a few times. People who are interrupted tend to leave things out.' : `You caught ${n} of 3 things. Notes made during the call are worth more than what you remember an hour later.`, 1000); };
      const drop = (x: Slip) => { slips.splice(slips.indexOf(x), 1); const held = document.activeElement === x.el; x.el.remove(); if (held) slips[0]?.el.focus({ preventScroll: true }); };
      const hear = (x: Slip) => {
        if (b.over || !slips.includes(x)) return; const f = x.said.fact;
        if (f === undefined) { wrong++; shake(b, x.el); job.sound.bad(); x.el.classList.add('fine'); x.el.disabled = true; b.say(pick(['"Sorry, what?" That was only small talk. Let it pass.', '"Hm? Where was I?" That was small talk.'], Math.random)); return; }
        got.add(f); blanks[f].querySelector('strong')!.textContent = x.said.text; blanks[f].classList.add('on'); job.sound.tap(); drop(x); if (got.size === all) finish();
      };
      const add = (s: Said) => { const x: Slip = { y: -50, said: s, el: h('button', { class: 'p-slip', onclick: () => hear(x) }, s.text) }; if (slips.length && !slips.at(-1)!.el.classList.contains('p-right')) x.el.classList.add('p-right'); slips.push(x); air.append(x.el); if (!air.contains(document.activeElement)) x.el.focus({ preventScroll: true }); return x; };
      b.on(air, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: -1, ArrowUp: 1 }[e.key]; if (!d || !slips.length) return; e.preventDefault(); const at = slips.findIndex((x) => x.el === document.activeElement); slips[clamp(at + d, 0, slips.length - 1)].el.focus({ preventScroll: true }); });
      if (job.calm) return;
      const speed = [30, 34, 40][LEVELS[job.level]];
      b.frames((dt) => {
        if (b.over || !talking) return; const floor = air.clientHeight; wait -= dt * speed; if (wait <= 0 && queue.length) { add(queue.shift()!); wait = 56; }
        for (const x of [...slips]) { x.y += dt * speed; x.el.style.transform = `translateY(${x.y}px)`; x.el.style.opacity = String(clamp((floor - x.y) / 40)); if (x.y > floor) { drop(x); if (x.said.fact !== undefined && again < 3) { again++; queue.push({ text: x.said.text, fact: x.said.fact }); } } }
        if (!queue.length && !slips.length) finish();
      });
    };
    return { stop: b.stop };
  },
};
