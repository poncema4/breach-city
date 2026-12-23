import type { Move } from '../../game/types';
import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, drag, LEVELS, pick } from './parts';

/** The card index: a stack of cards against one honest list. Used for logins, for old files and for a port that runs on paper. */

export type Theme = 'accounts' | 'files' | 'port' | 'screens';
export interface Card { text: string; sub: string; listed: boolean }
export interface Stack { list: string[]; cards: Card[] }
const PEOPLE: [string, string][] = [['Samuel Ortiz', 'Sam Ortiz'], ['Katarina Voss', 'Kat Voss'], ['Benjamin Hale', 'Ben Hale'], ['Theodora Lind', 'Thea Lind'], ['Matthew Osei', 'Matt Osei'], ['Alexandra Roy', 'Alex Roy'], ['Joseph Tan', 'Joe Tan'], ['Elizabeth Marsh', 'Liz Marsh'], ['Nicolas Ferro', 'Nico Ferro'], ['Victoria Bloom', 'Vicky Bloom']];
const GONE = ['Samir Orman', 'Karla Voss', 'Bernard Hale', 'Theo Lindt', 'Mateo Osa', 'Alec Royce', 'Josef Tarn', 'Lisa March', 'Nick Farrow', 'Viktor Blume'];
const JOBS = ['Dispatch', 'Sales', 'Finance', 'People', 'Warehouse', 'Drivers'];
const FILES = ['Open orders', 'Driver rota', 'Price list', 'Customs, this year', 'Fuel cards', 'Dock plan', 'Repair log', 'Staff contacts'], OLD = ['Orders 2014', 'Rota 2016', 'Price list 2015', 'Customs 2013', 'Old fuel cards', 'Dock plan, draft', 'Repairs 2012', 'Former staff', 'Contracts 2011', 'Scans, unsorted'];
export function stack(seed: number, level: 0 | 1 | 2, theme: Theme): Stack {
  const r = dice(seed), count = [6, 8, 10][level], off = [2, 2 + Math.floor(r() * 2), 3 + Math.floor(r() * 2)][level], on = Math.min(count - off, 8);
  if (theme === 'accounts') {
    const who = shuffle(PEOPLE, r), here = who.slice(0, 8), rest = shuffle(GONE, r).slice(0, off);
    return { list: here.map((x) => x[0]).sort(), cards: shuffle([...here.slice(0, on).map(([full, short]) => ({ text: level > 0 && r() < 0.45 ? short : full, sub: pick(JOBS, r), listed: true })), ...rest.map((text) => ({ text, sub: pick(JOBS, r), listed: false }))], r) };
  }
  if (theme === 'files') { const need = shuffle(FILES, r), old = shuffle(OLD, r).slice(0, off); return { list: [...need], cards: shuffle([...need.slice(0, on).map((text) => ({ text, sub: 'Folder', listed: true })), ...old.map((text) => ({ text, sub: 'Folder', listed: false }))], r) }; }
  const codes = new Set<string>(); while (codes.size < 8) codes.add(String(1000 + Math.floor(r() * 9000))); const list = [...codes], swap = (c: string) => { const k = Math.floor(r() * 3); return c.slice(0, k) + c[k + 1] + c[k] + c.slice(k + 2); }, other = new Set<string>();
  while (other.size < off) { const c = level === 0 ? String(1000 + Math.floor(r() * 9000)) : swap(pick(list, r)); if (!codes.has(c)) other.add(c); }
  return { list: [...list].sort(), cards: shuffle([...shuffle(list, r).slice(0, on).map((text) => ({ text, sub: 'Container', listed: true })), ...[...other].map((text) => ({ text, sub: 'Container', listed: false }))], r) };
}
export const ledgerSkill = (cards: number, wrong: number) => clamp(1 - (wrong / cards) * 1.9, 0.05);
export const themeOf = (m: Pick<Move, 'family' | 'id'>): Theme => (m.family === 'clear-files' || /file/.test(m.id) ? 'files' : m.family === 'paper-plan' || /paper/.test(m.id) ? (/^screens/.test(m.id) ? 'screens' : 'port') : 'accounts');

const T: Record<Theme, { brief: string; list: string; keep: string; move: string; good: string; bad: string; missed: string }> = {
  accounts: { brief: 'Each card is a login. Is the person on the staff list? Slide the card to its tray.', list: 'Staff list', keep: 'On the list', move: 'Ask about it', good: 'Every login has a person, or a question. The lists drift apart whenever someone leaves, so this is worth an hour every month.', bad: 'You put someone who works here on the question pile. Short names fool a quick eye, and a locked-out colleague calls you within minutes.', missed: 'A login without a person went back in the box. Old accounts are popular with thieves, because nobody notices when they are used.' },
  files: { brief: 'Which folders are still needed on this machine? Slide each card to its tray.', list: 'Needed this month', keep: 'Keep it here', move: 'Move it away', good: 'Only what is needed stays on the exposed machine. What is not there cannot be stolen from there.', bad: 'You moved a folder that people need this month. Cleaning up works when the people who use the files are asked first.', missed: 'Old files stayed on the exposed machine. They help nobody today, and a thief would be glad to have them.' },
  port: { brief: 'The screens are off. Check each container against the paper list for the ship.', list: 'On today\'s ship', keep: 'Load it', move: 'Leave it here', good: 'The ship is loaded from paper, and not one box is wrong. A plan that works without computers keeps a port alive while they are repaired.', bad: 'A box that belongs on the ship stays behind. On paper, every number deserves a second look.', missed: 'A wrong box went on the ship. Two digits changed places, which is easy to miss on paper and expensive at sea.' },
  screens: { brief: 'The screens are back. Check each container they show against your paper list.', list: 'On paper', keep: 'It matches', move: 'It is wrong', good: 'Screen and paper agree again, and the wrong ones are marked. One check by hand comes before you trust a system that was under attack.', bad: 'You marked a container that was right. The list has it, so the trucks now wait for nothing.', missed: 'A container that is not on paper slipped through. Someone may have changed the screens while they were out of your hands.' },
};
export const ledger: Tool = {
  id: 'card-index', name: 'Card index', what: 'Goes through a stack of cards against one honest list, and pulls out what does not belong.', side: 'defender', icon: 'M3 7h14v9H3zM5 7V4h5v3M6 11h8M6 13.5h5',
  fits: covers(['review-accounts', 'clear-files', 'paper-plan'], /^(review|clear|paper|screens)/),
  open(job, stage, done) {
    const theme = themeOf(job.move), t = T[theme], p = stack(job.seed, LEVELS[job.level], theme), b = bench(job, stage, done, 'ledger', t.brief); let at = 0, bad = 0, missed = 0, busy = false;
    const list = h('div', { class: 'd-list k-paper' }, h('b', {}, t.list), h('ul', {}, ...p.list.map((x) => h('li', {}, x)))), pile = h('div', { class: 'd-pile', tabindex: '0', role: 'group', 'aria-label': `Stack of cards. Left arrow for ${t.keep.toLowerCase()}, right arrow for ${t.move.toLowerCase()}.` }), left = h('p', { class: 'sr', role: 'status' });
    const trays = [h('button', { class: 'd-tray', onclick: () => send(true) }, t.keep), h('button', { class: 'd-tray', onclick: () => send(false) }, t.move)]; b.root.append(h('div', { class: 'd-top' }, list, pile), h('div', { class: 'd-trays' }, ...trays), left);
    const cards = p.cards.map((c) => h('div', { class: 'd-card' }, h('b', {}, c.text), h('span', {}, c.sub)));
    const deal = () => { pile.replaceChildren(...cards.slice(at, at + 3).reverse()); cards.slice(at, at + 3).forEach((c, i) => { c.style.transform = `translate(${i * 5}px, ${i * 5}px)`; c.classList.toggle('back', i > 0); }); left.textContent = at < p.cards.length ? `Card ${at + 1} of ${p.cards.length}: ${p.cards[at].text}, ${p.cards[at].sub}` : ''; };
    const send = (keep: boolean) => {
      if (b.over || busy || at >= p.cards.length) return; busy = true; const c = p.cards[at], el = cards[at], ok = c.listed === keep; el.classList.add('fly', ok ? 'yes' : 'no'); el.style.transform = `translate(${keep ? -130 : 130}%, 60px) rotate(${keep ? -16 : 16}deg)`;
      if (!ok) { if (keep) missed++; else bad++; b.say(keep ? `${c.text} is not on the list.` : `${c.text} is on the list.`); job.sound.bad(); } else job.sound.tap(); const tray = trays[keep ? 0 : 1]; tray.classList.add(ok ? 'yes' : 'no');
      b.after(job.calm ? 120 : 230, () => { busy = false; tray.classList.remove('yes', 'no'); at++; deal(); if (at === p.cards.length) b.end(ledgerSkill(p.cards.length, bad + missed), missed ? t.missed : bad ? t.bad : t.good, 500); });
    };
    drag(b, pile, { move(q) { if (busy || !cards[at]) return; const el = cards[at]; el.style.transition = 'none'; el.style.transform = `translate(${q.dx}px, ${q.dy * 0.4}px) rotate(${q.dx / 14}deg)`; trays[0].classList.toggle('near', q.dx < -46); trays[1].classList.toggle('near', q.dx > 46); }, up(q) { trays.forEach((x) => x.classList.remove('near')); const el = cards[at]; if (busy || !el) return; el.style.transition = ''; if (Math.abs(q.dx) > 46) send(q.dx < 0); else deal(); } });
    b.on(b.root, 'keydown', (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) send(e.key === 'ArrowLeft'); } });
    deal(); pile.focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
