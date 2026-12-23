import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import { redTool } from './match';
import { personOf } from './people';
import { bench, clamp, drag, hint, pick, rank, stopper, svg, variant, type Open, type Spot, type Tool } from './shared';

/**
 * Rub your own traces out and leave everybody else's.
 * Three places: lines in a logbook, footprints on a floor, and fingerprints on a keypad.
 */
export const KINDS = ['book', 'floor', 'keypad'] as const;
export type Kind = (typeof KINDS)[number];
/** A print on the floor or on a key. `mark` is its pattern. */
export interface Print { x: number; y: number; mark: number; mine: boolean; turn: number; ink: number }
export interface Room { kind: Kind; prints: Print[]; mark: number; limit: number }
export const COLS = 4, ROWS = 3;
export function makeRoom(seed: number, level: 0 | 1 | 2, kind: Kind): Room {
  const r = dice(seed), mark = Math.floor(r() * 4), n = [7, 9, 11][level], own = [3, 4, 5][level], cells = shuffle(Array.from({ length: COLS * ROWS }, (_, i) => i), r).slice(0, n), loose = kind === 'floor' ? 0.14 : 0;
  return { kind, mark, limit: [0, 55, 50][level], prints: cells.map((c, i) => ({ x: ((c % COLS) + 0.5 + (r() - 0.5) * loose) / COLS, y: (Math.floor(c / COLS) + 0.5 + (r() - 0.5) * loose) / ROWS, mark: i < own ? mark : (mark + 1 + Math.floor(r() * 3)) % 4, mine: i < own, turn: kind === 'floor' ? r() * 360 : (r() - 0.5) * 24, ink: 1 })) };
}
export const gone = (p: Print) => p.ink < 0.3;
export const roomSkill = (m: Room) => { const mine = m.prints.filter((p) => p.mine); return clamp(mine.filter(gone).length / mine.length - m.prints.filter((p) => !p.mine && p.ink < 0.7).length * 0.17, 0.03); };

export interface Entry { time: string; text: string; mine: boolean; ink: number[] }
export interface Book { pages: Entry[][]; tell: string; name: string; limit: number }
export const CELLS = 12, GONE = 0.35, TORN = -0.75;
const DAILY = ['printed a delivery slip', 'opened the calendar', 'read the news page', 'saved a truck route', 'signed in', 'signed out', 'opened a price list', 'changed a photo'], MINE = ['read saved passwords', 'opened a locked folder', 'started a strange program', 'looked at every machine', 'copied the staff list', 'turned off a warning'], STAFF = ['Maya', 'Jonas', 'Ines', 'Karl', 'Priya', 'Leo'];

/** `owner` is the person who works at that machine, because that is whose login was used there. */
export function makeBook(seed: number, level: 0 | 1 | 2, owner = ''): Book {
  const r = dice(seed), pages = [2, 2, 3][level], drawn = pick(STAFF, r), name = owner || drawn, others = STAFF.filter((n) => n !== name), hour = 1 + Math.floor(r() * 3), from = 60 * hour + 10 * Math.floor(r() * 3), to = from + 40, clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, odd = shuffle(MINE, r), day = shuffle(DAILY, r);
  // Each page has one or two lines of yours. The rest looks close: the same name at another time, or somebody else at your time.
  const out = Array.from({ length: pages }, (_, p): Entry[] => { const own = p === 0 || r() < 0.5 ? 2 : 1, a = from + Math.floor((40 / pages) * p) + 1, b = from + Math.floor((40 / pages) * (p + 1)) - 1; const list: [number, string, boolean][] = Array.from({ length: own }, (_, i) => [a + Math.floor(r() * Math.max(1, b - a)), `${name} ${level === 2 && i ? day.pop() ?? 'signed in' : odd.pop() ?? 'signed in'}`, true]);
    while (list.length < 4) { const same = level > 0 && list.length === 3; list.push(same ? [p === 0 ? from - 5 - Math.floor(r() * 40) : to + 5 + Math.floor(r() * 40), `${name} ${day.pop() ?? 'signed out'}`, false] : [p === 0 ? from - 10 + Math.floor(r() * 30) : p === pages - 1 ? to - 15 + Math.floor(r() * 40) : a + Math.floor(r() * 12), `${pick(others, r)} ${day.pop() ?? pick(DAILY, r)}`, false]); }
    return list.sort((x, y) => x[0] - y[0]).map(([m, text, mine]) => ({ time: clock(m), text, mine, ink: new Array<number>(CELLS).fill(1) })); });
  return { pages: out, name, tell: `You used ${name}'s login from ${clock(from)} to ${clock(to)}.`, limit: [0, 62, 72][level] };
}
export function rub(e: Entry, x: number, amount: number): boolean { let torn = false; for (let i = 0; i < CELLS; i++) { const d = Math.abs((i + 0.5) / CELLS - x); if (d < 0.11) { e.ink[i] = Math.max(-1, e.ink[i] - amount * (1 - d * 5)); if (e.ink[i] < TORN) torn = true; } } return torn; }
export const inkLeft = (e: Entry) => e.ink.filter((v) => v > GONE).length / CELLS;
export const erased = (e: Entry) => inkLeft(e) < 0.2;
export const torn = (e: Entry) => e.ink.some((v) => v < TORN);
export function bookSkill(b: Book): number { const all = b.pages.flat(), mine = all.filter((e) => e.mine), clean = mine.filter(erased).length / mine.length, harm = all.filter((e) => !e.mine && inkLeft(e) < 0.75).length, holes = all.filter(torn).length; return clamp(clean - harm * 0.2 - holes * 0.12, 0.03); }

const openBook: Open = (job, stage, done) => {
  const book = makeBook(job.seed, rank(job.level), job.to?.kind === 'workstation' && !personOf(job).includes(' ') ? personOf(job) : ''), b = bench('eraser', job, stage, done, `${book.tell} Rub out only those lines, about two strokes each. Then close the book.`), { life } = b; let page = 0, time = 0, row = -1, last: Spot | undefined, lastTear = false; const paper = h('div', { class: 'r-book' }), copy = h('div', { class: 'r-crew' }, h('span', {}, !b.timed ? 'No hurry' : 'Copy to security'), h('i')), next = h('button', { class: 'k-key', type: 'button', onclick: () => turn() }), rubber = h('div', { class: 'r-rubber', 'aria-hidden': 'true' });
  b.root.append(h('div', { class: 'r-work' }, paper), h('div', { class: 'r-foot' }, copy, next)); let lines: { el: HTMLElement; cells: HTMLElement[]; e: Entry }[] = [];
  const paint = (l: (typeof lines)[number]) => { l.cells.forEach((c, i) => { const v = l.e.ink[i]; c.style.opacity = String(v >= 0 ? clamp(1 - v) : 1); c.toggleAttribute('data-torn', v < TORN); c.toggleAttribute('data-thin', v < -0.25 && v >= TORN); }); l.el.setAttribute('aria-valuetext', `${Math.round(inkLeft(l.e) * 100)}% still readable`); l.el.setAttribute('aria-valuenow', String(Math.round(inkLeft(l.e) * 100))); };
  const show = () => {
    lines = book.pages[page].map((e, i) => { const cells = e.ink.map(() => h('i')), el = h('div', { class: 'r-entry', role: 'slider', tabindex: 0, 'aria-label': `${e.time} ${e.text}. Press Space to rub.`, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('time', {}, e.time), h('span', {}, e.text), h('div', {}, ...cells)); let sweep = 0;
      el.addEventListener('keydown', (k) => { if (k.key === ' ' || k.key === 'Enter') { k.preventDefault(); k.stopPropagation(); for (let q = 0; q < 3; q++) { work(i, (sweep % 13) / 12, 0.3); sweep++; } } else if (k.key === 'ArrowDown' || k.key === 'ArrowUp') { k.preventDefault(); k.stopPropagation(); lines[clamp(i + (k.key === 'ArrowDown' ? 1 : -1), 0, lines.length - 1)].el.focus(); } }); const l = { el, cells, e }; paint(l); return l; });
    paper.replaceChildren(...lines.map((l) => l.el), rubber); next.textContent = page < book.pages.length - 1 ? 'Next page' : 'Close the book'; paper.setAttribute('aria-label', `Logbook page ${page + 1} of ${book.pages.length}`);
  };
  function work(i: number, x: number, amount: number) { if (life.over) return; const l = lines[i], before = erased(l.e), t = rub(l.e, x, amount); paint(l); if (t && !lastTear) { lastTear = true; job.sound.bad(); b.say('You tore the paper. A hole is a clue too.'); life.later(900, () => { lastTear = false; }); } else if (!before && erased(l.e)) { job.sound.tap(); b.progress(); if (l.e.mine) b.say(lines.some((q) => q.e.mine && !erased(q.e)) ? 'Gone. There is another one of yours on this page.' : 'Gone. Nothing of yours is left on this page.'); if (!l.e.mine) b.say('That line was not yours. Somebody may miss it.'); } }
  drag(life, paper, { start(p) { row = lines.findIndex((l) => p.y >= l.el.offsetTop && p.y < l.el.offsetTop + l.el.offsetHeight); last = p; put(p); rubber.setAttribute('data-on', ''); }, move(p) { if (row < 0 || !last) return; const d = Math.hypot(p.x - last.x, p.y - last.y), w = paper.clientWidth, n = Math.max(1, Math.ceil(d / (w * 0.05))); for (let k = 1; k <= n; k++) work(row, (last.x + ((p.x - last.x) * k) / n) / w, (d / n / w) * 2.6); last = p; put(p); }, end() { row = -1; last = undefined; rubber.removeAttribute('data-on'); } });
  const put = (p: Spot) => { rubber.style.transform = `translate(${p.x - 20}px, ${p.y - 12}px)`; };
  const end = (late = false) => { const s = bookSkill(book), all = book.pages.flat(), missed = all.filter((e) => e.mine && !erased(e)).length; b.end(s, late && missed ? 'A copy left before you were done, and logs that are copied elsewhere at once are the reason tracks can be found.' : missed ? `You left ${missed === 1 ? 'one line' : `${missed} lines`} behind, and a single line with the wrong time is often how a break-in is discovered.` : all.some(torn) ? 'Your lines are gone but the paper is torn, and a gap in a logbook makes a good investigator ask why.' : s < 0.9 ? 'You also rubbed out somebody else\'s work, and missing records make people look closer.' : 'Only your lines are gone and the page looks whole, so without a second copy nobody could tell what happened.'); };
  function turn() { if (life.over) return; if (page < book.pages.length - 1) { page++; show(); b.say(`${book.tell} Page ${page + 1} of ${book.pages.length}.`); lines[0].el.focus({ preventScroll: true }); job.sound.tap(); } else end(); }
  b.assist(() => b.say(`Yours are the lines that say ${book.name}, with a time between the two at the top. Other names are not yours.`), () => { const left = lines.filter((l) => l.e.mine && !erased(l.e)); if (left.length) { b.say('Rub the line that glows.'); hint(left[0].el); } else { b.say('This page is clean. Go on.'); hint(next); } }); b.root.toggleAttribute('data-slow', !b.timed);
  life.tick((dt) => { if (life.over || !b.timed || !b.live) return; time += dt; (copy.lastElementChild as HTMLElement).style.setProperty('--p', String(clamp(time / book.limit))); if (time >= book.limit) end(true); }); show(); lines[0].el.focus({ preventScroll: true });
  return stopper(b);
};

const SOLE = ['M-7-9H7M-7-3H7M-7 3H7M-7 9H7', 'M-5-8v.1M5-8v.1M0-3v.1M-5 2v.1M5 2v.1M0 8v.1', 'M-7-7L0-12L7-7M-7 0L0-5L7 0M-7 7L0 2L7 7', 'M-6-6L6 6M6-6L-6 6M0-9V9'], TIP = ['M-8 8A9 10 0 0 1 8 8M-4 9A5 6 0 0 1 4 9M-11 5A12 14 0 0 1 11 5', 'M0 0A2 2 0 1 1 0 .1M0 0M5 0A5 6 0 1 1 5-.1M9 0A9 11 0 1 1 9-.1', 'M-9 4Q-4-9 0-2T9-3M-9 9Q-3-3 1 3T9 3M-8-2Q-4-13 1-7T8-9', 'M-9-6Q0 4 9-6M-9 0Q0 10 9 0M-9-11Q0-1 9-11'], SHAPE = ['stripes', 'dots', 'arrows', 'crosses'], WHORL = ['arches', 'circles', 'waves', 'bowls'];
const openRoom = (kind: 'floor' | 'keypad'): Open => (job, stage, done) => {
  const m = makeRoom(job.seed, rank(job.level), kind), floor = kind === 'floor', word = (floor ? SHAPE : WHORL)[m.mark], own = m.prints.filter((p) => p.mine), b = bench('room', job, stage, done, `Your ${floor ? 'soles' : 'fingers'} leave ${word}. Rub out all ${own.length} prints with ${word}, then press Leave. The others are not yours.`), { life } = b; let time = 0, last: Spot | undefined;
  const art = (mark: number, mine = false) => svg('svg', { viewBox: '-17 -21 34 42', 'aria-hidden': 'true', class: mine ? 'mine' : '' }, ...(floor ? [svg('path', { class: 'sole', d: 'M-9-9C-10-20 10-20 9-9C8-2 7 2 8 9C9 19-9 19-8 9C-7 2-8-2-9-9Z' })] : [svg('ellipse', { class: 'sole', rx: 13, ry: 16 })]), svg('path', { class: 'mark', d: (floor ? SOLE : TIP)[mark] }));
  const map = h('div', { class: `r-room2 ${kind}`, role: 'group', 'aria-label': floor ? 'Floor' : 'Keypad' }, ...(floor ? [] : Array.from({ length: COLS * ROWS }, (_, i) => h('i', { class: 'cap', 'aria-hidden': 'true', style: `left:${((i % COLS) / COLS) * 100}%;top:${(Math.floor(i / COLS) / ROWS) * 100}%` }, '123A456B789C'[i]))));
  const els = m.prints.map((p) => { const el = h('button', { class: 'r-print', type: 'button', style: `left:${p.x * 100}%;top:${p.y * 100}%;--t:${p.turn}deg` }); el.append(art(p.mark)); el.addEventListener('click', (e) => { if (!e.detail) wipe(p, 0.36); }); map.append(el); return el; }), rag = h('div', { class: 'r-rubber', 'aria-hidden': 'true' }); map.append(rag);
  const sample = h('div', { class: 'r-sample' }, h('span', {}, 'Yours'), art(m.mark, true) as unknown as Node), count = h('p', { class: 'r-count' }), clockBar = h('div', { class: 'r-crew' }, h('span', {}, b.timed ? 'Patrol' : 'No hurry'), h('i')), leave = h('button', { class: 'k-key', type: 'button', onclick: () => end() }, 'Leave'); b.root.toggleAttribute('data-slow', !b.timed);
  b.root.append(h('div', { class: 'r-work' }, map), h('div', { class: 'r-foot' }, sample, clockBar, count, leave));
  const paint = () => { m.prints.forEach((p, i) => { els[i].style.opacity = String(0.06 + clamp(p.ink) * 0.94); els[i].setAttribute('aria-label', `Print with ${(floor ? SHAPE : WHORL)[p.mark]}${gone(p) ? ', gone' : ''}. Press to rub.`); }); count.replaceChildren(h('b', {}, String(own.filter(gone).length)), ` of ${own.length}`); }; paint();
  function wipe(p: Print, amount: number) { if (life.over || gone(p)) return; const was = p.ink; p.ink = Math.max(0, p.ink - amount); if (was >= 0.7 && p.ink < 0.7 && !p.mine) { job.sound.bad(); b.say(`That one has ${(floor ? SHAPE : WHORL)[p.mark]}, so it is not yours. Leave it.`); } if (gone(p)) { job.sound.tap(); if (p.mine) { b.progress(); b.say(own.every(gone) ? 'All of yours are gone. Press Leave.' : 'Gone. Next one.'); } } paint(); }
  drag(life, map, { start(q) { last = q; rag.setAttribute('data-on', ''); put(q); }, move(q) { if (!last) return; const d = Math.hypot(q.x - last.x, q.y - last.y); put(q); let best: Print | undefined, far = 30; for (const p of m.prints) { const e = Math.hypot(q.x - p.x * map.clientWidth, q.y - p.y * map.clientHeight); if (e < far) { far = e; best = p; } } if (best) wipe(best, d / 85); last = q; }, end() { last = undefined; rag.removeAttribute('data-on'); } });
  const put = (q: Spot) => { rag.style.transform = `translate(${q.x - 20}px, ${q.y - 12}px)`; }, end = () => { const s = roomSkill(m), missed = own.filter((p) => !gone(p)).length, harm = m.prints.some((p) => !p.mine && p.ink < 0.7); b.end(s, missed ? `You left ${missed} of your own prints behind, and one forgotten trace is often how a break-in is discovered.` : harm ? 'You also wiped prints that belong here, and a spot that is too clean makes people look closer.' : floor ? 'Only your steps are gone and the floor looks lived in, so without a second record nobody could tell you were here.' : 'Only your prints are gone from the keys, so without a second record nobody could tell who opened this.'); };
  b.assist(() => b.say(`Look at the sample below. Yours show ${word}, whichever way they are turned.`), () => { const i = m.prints.findIndex((p) => p.mine && !gone(p)); if (i >= 0) { b.say('Rub the print that glows, back and forth.'); hint(els[i]); } else { b.say('All of yours are gone. Press Leave.'); hint(leave); } });
  life.tick((dt) => { if (life.over || !b.timed || !b.live) return; time += dt; (clockBar.lastElementChild as HTMLElement).style.setProperty('--p', String(clamp(time / m.limit))); if (time >= m.limit) end(); }); els[0].focus({ preventScroll: true }); return stopper(b);
};
const open: Open = (job, stage, done) => { const kind = variant('eraser', job.seed, KINDS); return (kind === 'book' ? openBook : openRoom(kind))(job, stage, done); };
export const eraser: Tool = { id: 'eraser', name: 'Eraser', what: 'Rubs your own lines out of the logbook.', side: 'attacker', icon: 'M4 12.5 11.5 5l4 4L9 15.5H6.5zM8 8.5l4 4M5 17h11', fits: (m) => redTool(m) === 'eraser', open };
