import type { Move } from '../../game/types';
import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool } from '../types';
import { SURE, told } from './evidence';
import { bench, guide, clamp, covers, drag, LEVELS, pick, shake } from './parts';
import { turn } from './variety';
import { STAFF, the } from './who';

/** The card index: a board of hooks and a hand full of tags. Every tag has its place, and what is left over needs a question. */

export type Theme = 'accounts' | 'files' | 'port' | 'screens';
export interface Card { text: string; sub: string; listed: boolean; /** The hook it belongs on. */ hook?: string }
export interface Stack { list: string[]; cards: Card[] }
/** Not one of them works here. They only sound like people who do. */
const GONE = ['Nadine Brandt', 'Samuel Whitmore', 'Yusra Demir', 'Marcel Vale', 'Ingo Solberg', 'Greta Hollis', 'Theresa Marsh', 'Pavla Dvorak', 'Sophie March', 'Helen Orwell', 'Hanna Seto', 'Thomas Boyle', 'Jonas Beck', 'Priya Ramos', 'Diego Romero', 'Lena Fischer'];
const JOBS = [...new Set(STAFF.map((x) => x.dept))], initial = (full: string) => full.replace(/^(\w)\S*/, '$1.');
const FILES = ['Open orders', 'Driver rota', 'Price list', 'Customs, this year', 'Fuel cards', 'Dock plan', 'Repair log', 'Staff contacts'], OLD = ['Orders 2014', 'Rota 2016', 'Price list 2015', 'Customs 2013', 'Old fuel cards', 'Dock plan, draft', 'Repairs 2012', 'Former staff', 'Contracts 2011', 'Scans, unsorted'];
export function stack(seed: number, level: 0 | 1 | 2, theme: Theme): Stack {
  const r = dice(seed), count = [6, 8, 10][level], off = [2, 2 + Math.floor(r() * 2), 3 + Math.floor(r() * 2)][level], on = Math.min(count - off, 8);
  if (theme === 'accounts') {
    const who = shuffle(STAFF, r), here = who.slice(0, 8), rest = shuffle(GONE, r).slice(0, off);
    return { list: here.map((x) => x.full).sort(), cards: shuffle([...here.slice(0, on).map((x) => ({ text: level > 0 && r() < 0.45 ? initial(x.full) : x.full, sub: x.dept, listed: true, hook: x.full })), ...rest.map((text) => ({ text, sub: pick(JOBS, r), listed: false }))], r) };
  }
  if (theme === 'files') { const need = shuffle(FILES, r), old = shuffle(OLD, r).slice(0, off); return { list: [...need], cards: shuffle([...need.slice(0, on).map((text) => ({ text, sub: 'Folder', listed: true, hook: text })), ...old.map((text) => ({ text, sub: 'Folder', listed: false }))], r) }; }
  const codes = new Set<string>(); while (codes.size < 8) codes.add(String(1000 + Math.floor(r() * 9000))); const list = [...codes], swap = (c: string) => { const k = Math.floor(r() * 3); return c.slice(0, k) + c[k + 1] + c[k] + c.slice(k + 2); }, other = new Set<string>();
  while (other.size < off) { const c = level === 0 ? String(1000 + Math.floor(r() * 9000)) : swap(pick(list, r)); if (!codes.has(c)) other.add(c); }
  return { list: [...list].sort(), cards: shuffle([...shuffle(list, r).slice(0, on).map((text) => ({ text, sub: 'Container', listed: true, hook: text })), ...[...other].map((text) => ({ text, sub: 'Container', listed: false }))], r) };
}
/** The real logins from the rules, with a few ordinary ones beside them. A login without an owner has no hook. */
export function realStack(seed: number, level: 0 | 1 | 2, ev: Evidence): Stack {
  const r = dice(seed), base = stack(seed, level, 'accounts'), own = (n = '') => STAFF.find((x) => n.includes(x.full) || n.split(' ')[0] === x.first || n === initial(x.full));
  const real = ev.lines.slice(0, 7).map((l): Card => { const p = l.odd ? undefined : own(l.who ?? l.what), text = (l.who ?? l.what).split(',')[0]; return { text: p ? p.full : text, sub: p?.dept ?? l.usual ?? 'No department noted', listed: !!p, hook: p?.full }; });
  const names = new Set(real.map((c) => c.hook)), more = base.cards.filter((c) => c.listed && !names.has(c.hook)).slice(0, Math.max(0, 6 - real.length)), cards = shuffle([...real, ...more], r), hooks = cards.flatMap((c) => c.hook ?? []);
  return { list: [...new Set([...hooks, ...base.list])].slice(0, 8).sort(), cards };
}
export const ledgerSkill = (cards: number, wrong: number) => clamp(1 - (wrong / cards) * 1.5, 0.15);
/** The three faces: a board of hooks with one tag at a time, a floor plan with rooms, and a table with every tag laid out at once. */
export const FACES = ['board', 'rooms', 'table'] as const;
export const themeOf = (m: Pick<Move, 'family' | 'id'>): Theme => (m.family === 'clear-files' || /file/.test(m.id) ? 'files' : m.family === 'paper-plan' || /paper/.test(m.id) ? (/^screens/.test(m.id) ? 'screens' : 'port') : 'accounts');

const T: Record<Theme, { brief: string; list: string; keep: string; move: string; good: string; bad: string; missed: string }> = {
  accounts: { brief: 'Hang every login on the hook of its owner. A login without an owner goes in the dish. You are done when your hand is empty.', list: 'Staff list', keep: 'On the list', move: 'No owner', good: 'Every login has a person, or a question. The lists drift apart whenever someone leaves, so this is worth an hour every month.', bad: 'You put someone who works here in the dish first. A first letter instead of a name fools a quick eye, and a locked-out colleague calls you within minutes.', missed: 'You tried to hang a login that has no owner. Old accounts are popular with thieves, because nobody notices when they are used.' },
  files: { brief: 'Put each folder in its place. What has no place on {it} goes in the crate. Done when no folder is left.', list: 'Needed this month', keep: 'Keep it here', move: 'Move away', good: 'Only what is needed stays on the exposed machine. What is not there cannot be stolen from there.', bad: 'You nearly moved a folder that people need this month. Cleaning up works when the people who use the files are asked first.', missed: 'You tried to keep old files on the exposed machine. They help nobody today, and a thief would be glad to have them.' },
  port: { brief: 'The screens are off. Put each container on the spot with its number. A box without a spot stays here. Done when none is left.', list: 'On today\'s ship', keep: 'Load it', move: 'Stays here', good: 'The ship is loaded from paper, and not one box is wrong. A plan that works without computers keeps a port alive while they are repaired.', bad: 'A box that belongs on the ship nearly stayed behind. On paper, every number deserves a second look.', missed: 'A wrong box nearly went on the ship. Two digits changed places, which is easy to miss on paper and expensive at sea.' },
  screens: { brief: 'The screens are back. Match each container to its number on paper, and set the wrong ones aside. Done when none is left.', list: 'On paper', keep: 'It matches', move: 'Wrong', good: 'Screen and paper agree again, and the wrong ones are marked. One check by hand comes before you trust a system that was under attack.', bad: 'You marked a container that was right. The list has it, so the trucks now wait for nothing.', missed: 'A container that is not on paper nearly slipped through. Someone may have changed the screens while they were out of your hands.' },
};
export const ledger: Tool = {
  id: 'card-index', name: 'Card index', what: 'Goes through a stack of cards against one honest list, and pulls out what does not belong.', side: 'defender', icon: 'M3 7h14v9H3zM5 7V4h5v3M6 11h8M6 13.5h5',
  fits: covers(['review-accounts', 'clear-files', 'paper-plan'], /^(review|clear|paper|screens)/),
  open(job, stage, done) {
    const theme = themeOf(job.move), t = T[theme], ev = theme === 'accounts' ? job.evidence : undefined, p = ev?.lines.length ? realStack(job.seed, LEVELS[job.level], ev) : stack(job.seed, LEVELS[job.level], theme), face = FACES[turn('ledger', job.seed, 3)], b = bench(job, stage, done, `ledger b-${face}`, t.brief.replace('{it}', the(job.to?.id ?? job.move.to)));
    const table = face === 'table', order = face === 'rooms' && theme === 'accounts' ? [...p.list].sort((x, y) => (deptOf(x) + x).localeCompare(deptOf(y) + y)) : p.list; let bad = 0, missed = 0, busy = false, on = 0; const todo = new Set(p.cards.keys());
    const hooks = order.map((x) => h('button', { class: 'd-hook', onclick: () => put(x) }, h('i'), h('span', {}, x, face === 'rooms' && theme === 'accounts' && h('small', {}, deptOf(x))))), dish = h('button', { class: 'd-dish', onclick: () => put(null) }, h('span', {}, t.move)), pile = h('div', { class: 'd-pile', tabindex: table ? undefined : '0', role: 'group', 'aria-label': 'Tags in your hand' }), left = h('p', { class: 'sr', role: 'status' });
    const cards = p.cards.map((c, i) => h(table ? 'button' : 'div', { class: 'd-card', ...(table ? { onclick: () => { if (!moved) choose(i); } } : {}) }, h('b', {}, c.text), h('span', {}, c.sub))); let moved = false;
    b.root.append(h('div', { class: 'd-board' }, ...hooks), h('div', { class: 'd-low' }, pile, dish), left);
    const choose = (i: number) => { on = i; cards.forEach((c, k) => c.classList.toggle('held', k === i)); say(); }, say = () => { left.textContent = todo.size ? `${todo.size} left. ${p.cards[on].text}, ${p.cards[on].sub}` : ''; };
    const deal = () => {
      const rest = [...todo]; if (!todo.has(on) && rest.length) on = rest[0]; say(); if (table) { cards.forEach((c, i) => { c.classList.toggle('used', !todo.has(i)); c.classList.toggle('held', i === on && todo.has(i)); c.style.transform = ''; }); return; }
      const near = [on, ...rest.filter((i) => i !== on)].filter((i) => todo.has(i)).slice(0, 3); pile.replaceChildren(...near.map((i) => cards[i]).reverse()); near.forEach((i, k) => { cards[i].style.transform = `translate(${k * 4}px, ${k * 4}px)`; cards[i].classList.toggle('back', k > 0); });
    };
    if (table) pile.append(...cards);
    const put = (name: string | null) => {
      if (b.over || busy || !todo.has(on)) return; const c = p.cards[on], el = cards[on], spot = name === null ? dish : hooks[order.indexOf(name)];
      if ((c.hook ?? null) !== name) { if (c.listed) bad++; else missed++; job.sound.bad(); shake(b, spot); deal(); b.say(name === null ? `${c.text} has a place above. Look for the same ${theme === 'accounts' ? 'last name' : theme === 'files' ? 'words' : 'number'}.` : `That is the place of ${name}. This tag says ${c.text}.`); if ((bad + missed) % 3 === 0) b.after(900, () => b.stuck()); return; }
      busy = true; job.sound.tap(); b.progress(); if (!table) el.remove(); spot.classList.add('full'); if (name === null) spot.append(h('em', {}, c.text)); todo.delete(on);
      b.after(job.calm ? 40 : 140, () => { busy = false; deal(); if (todo.size) return; const k = b.grade(ledgerSkill(p.cards.length, bad + missed)); b.end(k, ev?.lines.length ? told(ev, k >= SURE) : missed ? t.missed : bad ? t.bad : t.good, 600); });
    };
    const over = (x: number, y: number) => [...hooks, dish].find((el) => { const q = el.getBoundingClientRect(); return x > q.left && x < q.right && y > q.top && y < q.bottom; }), near = (hit?: Element) => [...hooks, dish].forEach((x) => x.classList.toggle('near', x === hit));
    const carry = (at: HTMLElement, i: () => number) => drag(b, at, { down() { moved = false; }, move(q) { if (busy || !todo.has(i())) return; moved = q.moved; if (!q.moved) return; if (on !== i()) choose(i()); const el = cards[i()]; el.style.transition = 'none'; el.style.transform = `translate(${q.dx}px, ${q.dy}px) scale(.86)`; near(over(q.x, q.y)); },
      up(q) { near(); const el = cards[i()]; if (busy || !todo.has(i())) return; el.style.transition = ''; const hit = q.moved ? over(q.x, q.y) : undefined; if (!hit) deal(); else put(hit === dish ? null : order[hooks.indexOf(hit as HTMLButtonElement)]); b.after(30, () => { moved = false; }); } });
    if (table) cards.forEach((c, i) => carry(c, () => i)); else carry(pile, () => on);
    b.on(b.root, 'keydown', (e: KeyboardEvent) => {
      const wide = hooks.length > 4 && hooks[0].offsetTop === hooks[2]?.offsetTop ? 4 : 2, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[e.key]; if (!d) return; e.preventDefault(); const all = [...hooks, dish], i = all.indexOf(document.activeElement as HTMLButtonElement); all[i < 0 ? 0 : clamp(i + d, 0, all.length - 1)].focus();
    });
    b.help(() => ({ say: theme === 'accounts' ? 'Read the last name first. "N. Brandt" and "Nadia Brandt" are the same person, but another first name is somebody else.' : 'Compare from the first sign to the last. Two that change places make another number.', ring: table ? cards[on] : pile }), () => { const c = p.cards[on]; return { say: c.hook ? `${c.text} belongs here.` : `Nothing above matches ${c.text}. It goes on the right below.`, ring: c.hook ? hooks[order.indexOf(c.hook)] : dish }; });
    deal(); guide(b, b.root, [24, 84], [30, 34]); (table ? cards[0] : pile).focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
const deptOf = (full: string) => STAFF.find((x) => x.full === full)?.dept ?? '';
