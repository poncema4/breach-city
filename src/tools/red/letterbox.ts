import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Habits } from '../types';
import { openCopy } from './copycat';
import { openHiding } from './hiding';
import { family, kindOf, redTool } from './match';
import { habitsOf, personOf, portrait } from './people';
import { bench, clamp, cap, drag, hint, rank, stopper, svg, variant, type Open, type Tool } from './shared';

/**
 * Three ways to make a message, because not every message is the same work. This file: look around on somebody's desk, take what you find,
 * and build a letter that fits their day. `copycat.ts`: copy the hand of a person they know. `hiding.ts`: hide orders where people do not look.
 */

export type Part = 'who' | 'about' | 'hurry' | 'at';
export type Way = 'none' | 'today' | 'hour' | 'threat';
export interface Desk {
  tray: { name: string; end: 'opened' | 'closed' | 'binned' | 'checked' }[];
  notes: { text: string; open: boolean }[];
  asks: { way: Way; text: string; end: 'done' | 'later' | 'checked' }[];
  /** Moments of their day: how high the mail is piled up, and how many colleagues sit near. */
  day: { when: string; mail: number; others: number }[];
  best: { who: string; about: string; hurry: Way; at: string };
}
export type Draft = Partial<{ who: string; about: string; hurry: Way; at: string }>;
export const WAYS: Record<Way, string> = { none: 'No hurry', today: 'Today, please', hour: 'Within the hour', threat: 'Now, or else' };
const ORDER: Way[] = ['none', 'today', 'hour', 'threat'];
const STRANGERS = ['Lucky Prize Office', 'Cheap Phones Ltd', 'A bank far away', 'Sunny Holidays', 'Miracle Loans'], DONE = ['A new price list', 'The parking form', 'A lunch order', 'Old holiday photos', 'The phone bill', 'A training sign-up'];

export function makeDesk(seed: number, level: 0 | 1 | 2, q: Habits): Desk {
  const r = dice(seed), trusts = cap(q.trusts.split(/, (?:whose|the) /)[0]), waits = cap(q.waitsFor);
  const others = shuffle(STRANGERS.filter((n) => n !== trusts), r), tray: Desk['tray'] = shuffle([{ name: trusts, end: 'opened' }, { name: trusts, end: 'opened' }, { name: others[0], end: 'binned' }, { name: others[1], end: 'closed' }, ...(level ? [{ name: others[2], end: 'checked' } as const] : [])], r);
  const notes = shuffle([{ text: waits, open: true }, ...shuffle(DONE.filter((t) => t !== waits), r).slice(0, 2 + level).map((text) => ({ text, open: false }))], r);
  // What came of earlier requests tells how much hurry this person takes for normal.
  const normal = ORDER.indexOf(q.hurry), asks = ORDER.map((way, i) => ({ way, text: WAYS[way], end: i === normal ? 'done' as const : i < normal ? 'later' as const : 'checked' as const }));
  const day = shuffle([{ when: cap(q.busy), mail: 1, others: 3 }, { when: cap(q.alone), mail: 0.2, others: 0 }, { when: `At ${q.starts}`.replace(/^At when/, 'When'), mail: 0.35, others: 1 }, { when: level ? 'On a slow afternoon' : 'On a quiet day', mail: 0.5, others: 2 }].filter((x, i, a) => a.findIndex((y) => y.when === x.when) === i), r);
  return { tray, notes, asks, day, best: { who: trusts, about: waits, hurry: q.hurry, at: cap(q.busy) } };
}
export interface Verdict { part: Part; fit: number; says: string; does: string; stamp: string }
/** How the reader takes each part, and what they would do about it. Whether the letter arrives at all is for the rules to say. */
export function judge(d: Desk, x: Draft, name: string): Verdict[] {
  const from = d.tray.find((t) => t.name === x.who)?.end, item = d.notes.find((n) => n.text === x.about), way = ORDER.indexOf(x.hurry ?? 'none') - ORDER.indexOf(d.best.hurry), moment = d.day.find((q) => q.when === x.at), quiet = moment?.others === 0;
  return [
    x.who === d.best.who ? { part: 'who', fit: 1, says: 'I know them.', does: 'would open this', stamp: 'Believed' } : { part: 'who', fit: from === 'checked' ? 0.25 : 0.05, says: 'Who is this?', does: from === 'binned' ? 'would drop this in the bin' : 'would not even open this', stamp: 'Binned' },
    item?.open ? { part: 'about', fit: 1, says: 'There it is at last.', does: 'would open this', stamp: 'Believed' } : { part: 'about', fit: 0.15, says: 'But that is done already.', does: 'would write back to ask what this is', stamp: 'Asked' },
    way === 0 ? { part: 'hurry', fit: 1, says: 'Sounds normal.', does: 'would open this', stamp: 'Believed' } : way < 0 ? { part: 'hurry', fit: way === -1 ? 0.55 : 0.3, says: 'This can wait.', does: 'would put this on the pile for later', stamp: 'Later' } : { part: 'hurry', fit: way === 1 ? 0.45 : 0.1, says: 'Why the rush?', does: 'would show this to a colleague', stamp: 'Checked' },
    x.at === d.best.at ? { part: 'at', fit: 1, says: 'One of forty letters. Next!', does: 'would open this', stamp: 'Believed' } : quiet ? { part: 'at', fit: 0.6, says: 'Quiet now. I will read this twice.', does: 'would read this twice', stamp: 'Read twice' } : { part: 'at', fit: (moment?.mail ?? 0) > 0.4 ? 0.55 : 0.3, says: 'I have time to look closely.', does: 'would read this twice', stamp: 'Read twice' },
  ].map((v) => ({ ...v, does: `${name} ${v.does}.` })) as Verdict[];
}
export const letterSkill = (v: Verdict[]) => clamp((v.reduce((a, q) => a + q.fit, 0) / v.length) * 0.55 + Math.min(...v.map((q) => q.fit)) * 0.45);

const ART: Record<string, [name: string, d: string]> = {
  tray: ['Mail tray', 'M4 22h40v14H4zM8 22l4-9h24l4 9M14 17h20M16 13V8h16v5'], notes: ['Notebook', 'M10 5h28v38H10zM16 5v38M21 14h12M21 21h12M21 28h8M7 11h6M7 20h6M7 29h6M7 38h6'],
  asks: ['Pinned notes', 'M6 8h16v16H6zM26 12h16v16H26zM12 28h18v14H12zM14 6v5M34 10v5M21 26v5'], day: ['Day planner', 'M5 9h38v32H5zM5 17h38M14 5v8M34 5v8M12 35v-7M19 35V23M26 35v-4M33 35v-10'],
};
const TITLE: Record<Part, string> = { who: 'From', about: 'About', hurry: 'Needed', at: 'Arrives' }, TRAP: Record<Part, string> = { who: 'Made by', about: 'File', hurry: 'Note', at: 'Placed at' };
const FIND: Record<Part, string> = { who: 'tray', about: 'notes', hurry: 'asks', at: 'day' };
const NO_ENTRY = { opened: 'opened', closed: 'never opened', binned: 'in the bin', checked: 'asked the boss first', done: 'done', later: 'forgotten for days' };

const openDesk: Open = (job, stage, done) => {
  const trap = family(job.move) === 'set-trap', q = habitsOf(job), who = personOf(job), d = makeDesk(job.seed, rank(job.level), q), names = trap ? TRAP : TITLE, b = bench('letterbox', job, stage, done, `Fill the 4 gaps with things from ${who.replace(/^The /, 'the ')}'s desk: a sender they trust, what they wait for, how urgent, and when they are busiest.`), { life } = b, draft: Draft = {}; let copies = [99, 3, 2][rank(job.level)], busy = false, view = '';
  const face = portrait(who), bubble = h('p', { class: 'r-bubble' }), stamp = h('div', { class: 'r-stamp' }), desk = h('div', { class: 'r-table', role: 'group', 'aria-label': `${who}'s desk` });
  const slots = (Object.keys(names) as Part[]).map((part) => { const what = h('span', {}), mark = h('em', { 'aria-hidden': 'true' }), el = h('button', { class: 'r-slot', type: 'button', onclick: () => { if (!busy) show(FIND[part]); } }, h('b', {}, names[part]), what, mark); return { part, el, what, mark }; });
  const paper = h('div', { class: 'r-letter' }, ...slots.map((s) => s.el)), text = (p: Part) => (p === 'hurry' ? draft.hurry && WAYS[draft.hurry] : p === 'at' ? draft.at : draft[p]);
  const paint = () => { for (const s of slots) { const t = text(s.part); s.what.textContent = t || '?'; s.el.toggleAttribute('data-full', !!t); s.el.setAttribute('aria-label', `${names[s.part]}: ${t || 'empty'}. Look for it on the desk.`); } const full = slots.every((s) => text(s.part)); test.disabled = busy || !full || copies < 1; send.disabled = busy || !full; };
  const take = (part: Part, value: string) => { if (busy || life.over) return; (draft as Record<string, unknown>)[part] = value; const s = slots.find((x) => x.part === part)!; s.mark.textContent = ''; delete s.el.dataset.fit; paint(); const v = judge(d, draft, who).find((x) => x.part === part)!, right = v.fit > 0.9; s.el.dataset.fit = right ? 'yes' : v.fit > 0.4 ? 'hm' : 'no'; s.mark.textContent = right ? '\u2713' : v.fit > 0.4 ? '?' : '\u2715'; bubble.textContent = v.says; face.mood(1 - v.fit);
    // What is wrong with a piece is said right away, and the same drawer stays open for another try.
    if (!right) { job.sound.bad(); b.say(part === 'who' ? `Not this one: ${NO_ENTRY[d.tray.find((t) => t.name === value)?.end ?? 'closed']}. Take a name whose letters were opened.` : part === 'about' ? 'That line is crossed out, so it is done already. Take the open one.' : part === 'hurry' ? (v.stamp === 'Later' ? 'Requests like that lay around for days. Take the one that got done.' : 'That made them ask the boss first. Take the one that got done.') : 'There is little mail then, so it gets read closely. Take the tallest pile.'); show(FIND[part]); return; }
    job.sound.tap(); b.progress(); const left = slots.find((x) => !text(x.part) || x.el.dataset.fit !== 'yes'); b.say(left ? 'That fits. What else is on the desk?' : `Everything fits. Try a copy or ${trap ? 'leave the file' : 'send it'}.`); show(''); };
  /** Something on the desk that can be picked up: press it, or drag it onto the letter. */
  const piece = (part: Part, value: string, label: string, extra = '', cls = '') => { const el = h('button', { class: `r-piece ${cls}`, type: 'button', 'data-value': value, 'aria-label': `${label}${extra ? `, ${extra}` : ''}. Use it.` }, h('span', {}, label), extra && h('i', {}, extra)); let x = 0, y = 0, far = 0; drag(life, el, { start(_, e) { x = e.clientX; y = e.clientY; far = 0; }, move(_, e) { far = Math.hypot(e.clientX - x, e.clientY - y); el.style.transform = `translate(${e.clientX - x}px, ${e.clientY - y}px)`; el.setAttribute('data-up', ''); }, end() { const a = el.getBoundingClientRect(), z = paper.getBoundingClientRect(), hit = a.top < z.bottom && a.bottom > z.top && a.left < z.right && a.right > z.left; el.style.transform = ''; el.removeAttribute('data-up'); if (far > 10 && hit) take(part, value); } }); el.addEventListener('click', () => { if (far <= 10) take(part, value); far = 0; }); return el; };
  function show(next: string) {
    view = next; desk.dataset.view = next || 'all'; const back = h('button', { class: 'r-back', type: 'button', onclick: () => show('') }, 'Back to the desk');
    if (!next) desk.replaceChildren(...Object.entries(ART).map(([k, [name, path]]) => h('button', { class: 'r-thing', type: 'button', onclick: () => show(k) }, svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, svg('path', { d: path })), h('span', {}, name))));
    else if (next === 'tray') desk.replaceChildren(back, h('div', { class: 'r-pile' }, ...d.tray.map((t) => piece('who', t.name, t.name, NO_ENTRY[t.end], `mail ${t.end}`))));
    else if (next === 'notes') desk.replaceChildren(back, h('div', { class: 'r-pile lined' }, ...d.notes.map((n) => piece('about', n.text, n.text, '', n.open ? 'todo' : 'todo crossed'))));
    else if (next === 'asks') desk.replaceChildren(back, h('div', { class: 'r-pile pins' }, ...d.asks.map((a) => piece('hurry', a.way, `"${a.text}"`, NO_ENTRY[a.end], a.end))));
    else desk.replaceChildren(back, h('div', { class: 'r-day' }, ...d.day.map((o) => { const el = h('button', { type: 'button', 'data-value': o.when, 'aria-label': `${o.when}, ${o.mail > 0.9 ? 'the mail piles up' : o.mail > 0.4 ? 'some mail' : 'little mail'}, ${o.others ? `${o.others} colleagues near` : 'nobody else here'}`, onclick: () => take('at', o.when) }, h('span', { class: 'heap', 'aria-hidden': 'true' }, ...Array.from({ length: Math.round(o.mail * 9) }, () => h('i'))), h('span', { class: 'folk', 'aria-hidden': 'true' }, ...Array.from({ length: o.others }, () => h('i'))), h('b', {}, o.when)); el.toggleAttribute('data-on', draft.at === o.when); return el; })));
    if (next) (desk.querySelector('button') as HTMLElement).focus({ preventScroll: true });
  }
  /** The reader goes through it part by part, and then does what a person would do. */
  const read = (then: (v: Verdict[], worst: Verdict) => void) => {
    busy = true; paint(); desk.dataset.view = 'read'; desk.replaceChildren(h('p', { class: 'r-doing' }, `${who} takes the ${trap ? 'file' : 'letter'}...`)); const v = judge(d, draft, who), worst = v.reduce((a, x) => (x.fit < a.fit ? x : a)), beat = job.calm ? 420 : 620; let doubt = 0;
    v.forEach((x, i) => life.later(150 + i * beat, () => { doubt = Math.max(doubt * 0.7, 1 - x.fit); face.mood(doubt, 1 + i * 0.6); const s = slots[i]; s.el.dataset.fit = x.fit > 0.9 ? 'yes' : x.fit > 0.4 ? 'hm' : 'no'; s.mark.textContent = x.fit > 0.9 ? '\u2713' : x.fit > 0.4 ? '?' : '\u2715'; bubble.textContent = x.says; job.sound.tap(); }));
    life.later(150 + 4 * beat, () => { face.mood(1 - worst.fit, 0); stamp.textContent = worst.stamp; stamp.dataset.good = String(worst.fit > 0.9); bubble.textContent = worst.fit > 0.9 ? 'Ah, good.' : worst.says; b.say(worst.fit > 0.9 ? 'Every part fits.' : `The part "${names[worst.part].toLowerCase()}" felt wrong.`); desk.replaceChildren(stamp, h('p', { class: 'r-doing' }, worst.does), h('button', { class: 'r-back', type: 'button', onclick: () => show('') }, 'Back to the desk')); if (worst.fit > 0.9) job.sound.good(); else job.sound.bad(); busy = false; then(v, worst); });
  };
  const tries = () => (b.guided ? 'Try a copy' : `Try a copy (${copies})`), test = h('button', { class: 'k-key', type: 'button', onclick: () => { if (busy || copies < 1) return; copies--; test.textContent = tries(); read((_, w) => { paint(); if (w.fit < 0.9) slots.find((s) => s.part === w.part)!.el.focus({ preventScroll: true }); else send.focus({ preventScroll: true }); }); } }, tries());
  const send = h('button', { class: 'k-key r-go', type: 'button', onclick: () => { if (busy) return; read((v, w) => b.end(letterSkill(v), w.fit > 0.9 ? (trap ? 'The file sits exactly where it is needed, and people open what helps them work, not what looks dangerous.' : 'It came from a known name, about a real task, in the busiest hour, and that is why good people open these.') : { who: 'The name on it meant nothing to them, and a sender nobody expects is the first thing a careful reader notices.', about: 'It asked about something that was already settled, and one wrong detail is enough to make people ask back.', hurry: w.stamp === 'Later' ? 'It sounded so relaxed that it was put aside, and a letter that lies around gets seen by more people.' : 'It pushed too hard, and sudden pressure is the best known sign of a trick.', at: 'It arrived when there was time to read it twice, and a second look is what stops most of these letters.' }[w.part], 1500)); } }, trap ? 'Leave it' : 'Send');
  // Help first points at the thing to look at, then at the piece itself.
  const open4 = () => slots.find((x) => !text(x.part) || judge(d, draft, who).find((v) => v.part === x.part)!.fit < 0.9), TELL: Record<Part, string> = { who: 'In the mail tray, look for the name whose letters were opened.', about: 'In the notebook, look for the line that is not crossed out.', hurry: 'On the pinned notes, look for the request that got done.', at: 'In the day planner, look for the tallest pile of mail. Busy people look less closely.' };
  b.assist(() => { const x = open4(); if (!x) { b.say(`Everything fits. ${trap ? 'Leave the file' : 'Send the letter'}.`); hint(send); return; } if (view !== FIND[x.part]) show(''); b.say(TELL[x.part]); hint(x.el, view ? undefined : desk.children[Object.keys(ART).indexOf(FIND[x.part])]); }, () => { const x = open4(); if (!x) { hint(send); return; } show(FIND[x.part]); b.say('Take the piece that glows.'); const right = d.best[x.part]; hint([...desk.querySelectorAll('.r-piece, .r-day button')].find((e) => (e as HTMLElement).dataset.value === String(right))); });
  b.root.append(h('div', { class: 'r-work' }, paper, desk), h('div', { class: 'r-foot' }, face.el, bubble, test, send)); bubble.textContent = ''; show(''); paint(); face.mood(0.1); void view; (desk.querySelector('button') as HTMLElement).focus({ preventScroll: true });
  return stopper(b);
};

/** A letter, a copied letter or a copied chat. The same work never comes twice in a row. Orders for a machine always need hiding. */
export const KINDS = ['desk', 'letter', 'chat'] as const;
const open: Open = (job, stage, done) => {
  const f = family(job.move); if (f === 'hidden-orders') return openHiding(job, stage, done); const kind = f === 'set-trap' ? 'desk' : kindOf(job.move) === 'demand' ? 'letter' : variant('letterbox', job.seed, KINDS); return (kind === 'desk' ? openDesk : openCopy(kind))(job, stage, done);
};
export const letterbox: Tool = { id: 'letterbox', name: 'Letterbox', what: 'Builds a message or a file that one certain reader will believe.', side: 'attacker', icon: 'M3 5h14v10H3zM3.5 5.5 10 11l6.5-5.5', fits: (m) => redTool(m) === 'letterbox', open };
