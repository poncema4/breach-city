import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, cap, clamp, drag, hint, rank, stopper, variant, type Open, type Spot, type Tool } from './shared';

/**
 * Turn over the papers on somebody's desk, understand their habit, and set the wheels to the password they would choose.
 * Three habits: a name with a year, a date used as a door code, and the first letters of a saying.
 */

export const KINDS = ['name', 'date', 'saying'] as const;
export type Kind = (typeof KINDS)[number];
/** `rule` papers say how the password is made, `fact` papers hold a piece of it, `decoy` papers do not matter. */
export interface Paper { text: string; kind: 'rule' | 'fact' | 'decoy' }
export interface Desk { kind: Kind; papers: Paper[]; wheels: string[][]; labels: string[]; answer: number[]; start: number[]; tries: number }
const NAMES = ['Biscuit', 'Rufus', 'Pepper', 'Mango', 'Olive', 'Tango', 'Clover', 'Waffles', 'Pickle', 'Hazel'];
const THINGS: [what: string, fact: string][] = [['my dog', 'Vet on Thursday. Bring {x} the dog.'], ['my cat', '{x} the cat needs new food.'], ['my boat', 'Paint my boat. {x} looks sad.'], ['my son', '{x} has a school play. My little boy!'], ['my parrot', '{x} the parrot learned a new word.']];
const YEARS: [what: string, fact: string][] = [['the year we married', 'Wedding photo, we married in {y}'], ['the year we moved here', 'House keys! We moved here in {y}'], ['the year I started', 'My badge. I started here in {y}'], ['the year I got my license', 'Truck license, I got it in {y}'], ['the year we won the cup', 'Football cup, we won it in {y}']];
const ENDS = ['', '!', '!!', '!!!', '!!!!'], WORD = ['one', 'two', 'three', 'four'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS: [what: string, fact: string][] = [['Mum\'s birthday', 'Card for Mum, birthday on {d}'], ['our wedding day', 'Our wedding day, {d}. Book a table!'], ['the day the shop opened', 'The day the shop opened: {d}'], ['the big race', 'The big race is on {d}'], ['Leo\'s birthday', 'Cake for Leo, birthday on {d}']];
const SAYINGS: [about: string, text: string][] = [['coffee', 'No coffee means trouble'], ['ships', 'Good ships need harbors'], ['rain', 'After rain comes sun'], ['money', 'Save money for later'], ['bread', 'Fresh bread is happiness'], ['tea', 'Hot tea before work'], ['trucks', 'Old trucks run forever']];
const two = (n: number) => String(n).padStart(2, '0');

export function makeDesk(seed: number, level: 0 | 1 | 2, junk: string[] = ['Lunch at noon. Soup again.', 'Buy stamps.', 'Printer is broken again.'], kind: Kind = 'name'): Desk {
  const r = dice(seed), more = [1, 2, 3][level], fill = shuffle(junk, r), papers: Paper[] = [], add = (kind2: Paper['kind'], text: string) => papers.push({ kind: kind2, text }); let wheels: string[][], labels: string[], right: string[];
  if (kind === 'name') {
    const names = shuffle(NAMES, r), things = shuffle(THINGS, r), years = shuffle(YEARS, r), pool = shuffle(Array.from({ length: 22 }, (_, i) => String(1999 + i)), r), times = 1 + Math.floor(r() * 4), size = [5, 6, 8][level], word = (i: number) => things[i][1].replace('{x}', names[i]), year = (i: number) => years[i][1].replace('{y}', pool[i]);
    add('rule', `Password: ${things[0][0]}, then ${years[0][0]}`); add('rule', `And ${WORD[times - 1]} ! at the end, one for each time I had to change it.`); add('fact', word(0)); add('fact', year(0)); for (const t of [word(1), year(1), fill[0]].slice(0, more)) add('decoy', t);
    right = [names[0], pool[0], ENDS[times]]; labels = ['Word', 'Year', 'Ending']; wheels = [shuffle(names.slice(0, size), r), pool.slice(0, size).sort(), ENDS];
  } else if (kind === 'date') {
    const days = shuffle(DAYS, r), used = new Set<string>(), date = () => { for (;;) { const d = 1 + Math.floor(r() * 28), m = Math.floor(r() * 12), code = two(d) + two(m + 1); if (used.has(code)) continue; used.add(code); return { code, text: `${d} ${MONTHS[m]}` }; } }, dates = days.map(date), back = level > 0 && r() < 0.5, note = (i: number) => days[i][1].replace('{d}', dates[i].text);
    add('rule', `Door code: ${days[0][0]}`); add('rule', back ? 'Codes: month first, then day, two digits each. 3 May = 0503' : 'Codes: day first, then month, two digits each. 3 May = 0305'); add('fact', note(0)); for (const t of [note(1), level > 1 ? note(2) : fill[0], fill[0]].slice(0, more)) add('decoy', t);
    const c = dates[0].code; right = [...(back ? c.slice(2) + c.slice(0, 2) : c)]; labels = ['1st digit', '2nd digit', '3rd digit', '4th digit']; wheels = right.map(() => [...'0123456789']);
  } else {
    const list = shuffle(SAYINGS, r), size = [5, 6, 7][level]; add('rule', `Password: the saying about ${list[0][0]}`); add('rule', 'Only the first letter of each word.'); add('fact', `"${list[0][1]}."`); for (const t of [`"${list[1][1]}."`, level > 1 ? `"${list[2][1]}."` : fill[0], fill[0]].slice(0, more)) add('decoy', t);
    right = list[0][1].split(' ').map((w) => w[0].toUpperCase()); labels = ['1st letter', '2nd letter', '3rd letter', '4th letter']; wheels = right.map((c) => shuffle([c, ...shuffle([...'ABCDEFGHJKLMNOPRSTUW'].filter((x) => x !== c), r).slice(0, size - 1)], r).sort());
  }
  const answer = right.map((t, i) => wheels[i].indexOf(t)); return { kind, papers: shuffle(papers, r), wheels, labels, answer, start: answer.map((a, i) => (a + 1 + Math.floor(r() * (wheels[i].length - 1))) % wheels[i].length), tries: [99, 4, 3][level] };
}
export const opens = (d: Desk, at: number[]) => at.every((v, i) => v === d.answer[i]);
export const deskSkill = (used: number, open: boolean, time: number, timed: boolean) => (!open ? 0.1 : clamp(1 - (used - 1) * 0.17 - (timed ? clamp((time - 70) / 60) * 0.25 : 0), 0.3));

const open: Open = (job, stage, done) => {
  const kind = variant('lockbench', job.seed, KINDS), real = family(job.move) === 'search-notes' ? job.evidence : undefined, plain = real?.lines.filter((l) => !l.who).map((l) => `${cap(l.what)}.`) ?? [], prize = real?.lines.filter((l) => l.who) ?? [], d = makeDesk(job.seed, rank(job.level), plain.length ? plain : undefined, kind), b = bench('lockbench', job, stage, done, `Yellow notes say how the ${kind === 'date' ? 'code' : 'password'} is made, white papers hold the pieces. Set all ${d.wheels.length} wheels, then press Try.`), { life } = b, at = [...d.start]; let used = 0, time = 0, top = 10;
  const n = d.papers.length, cols = Math.ceil(n / 2), desk = h('div', { class: 'r-desk', role: 'group', 'aria-label': 'Papers on the desk' }), r = dice(job.seed + 5), pos: Spot[] = d.papers.map((_, i) => ({ x: clamp((i % cols) / Math.max(1, (i < cols ? cols : n - cols) - 1) + (r() - 0.5) * 0.08), y: i < cols ? r() * 0.18 : 0.82 + r() * 0.18 }));
  const sheets = d.papers.map((p, i) => { const el = h('button', { class: `r-note ${p.kind === 'rule' ? 'sticky' : ''}`, type: 'button', style: `--r:${(r() - 0.5) * 7}deg` }, p.text), place = () => { el.style.left = `calc(${pos[i].x} * (100% - var(--w)))`; el.style.top = `calc(${pos[i].y} * (100% - var(--h)))`; }, up = () => { el.style.zIndex = String(++top); }; let from: Spot | undefined, base: Spot = pos[i];
    drag(life, el, { start(_, e) { up(); from = { x: e.clientX, y: e.clientY }; base = { ...pos[i] }; el.setAttribute('data-up', ''); job.sound.tap(); }, move(_, e) { if (!from) return; pos[i] = { x: clamp(base.x + (e.clientX - from.x) / Math.max(1, desk.clientWidth - el.offsetWidth)), y: clamp(base.y + (e.clientY - from.y) / Math.max(1, desk.clientHeight - el.offsetHeight)) }; place(); }, end() { from = undefined; el.removeAttribute('data-up'); } }); life.on(el, 'focus', up); place(); return el; });
  desk.append(...sheets);
  const drums = d.wheels.map((list, i) => {
    const el = h('div', { class: 'r-drum', role: 'spinbutton', tabindex: 0, 'aria-label': d.labels[i], 'aria-valuemin': 1, 'aria-valuemax': list.length }), faces = [-1, 0, 1].map(() => h('span')); el.append(h('div', {}, ...faces)); const box = el.firstElementChild as HTMLElement, tall = () => el.clientHeight / 2.6;
    const show = (off = 0) => { faces.forEach((f, k) => { f.textContent = list[(at[i] + k - 1 + list.length) % list.length] || 'none'; }); box.style.transform = `translateY(${off}px)`; el.setAttribute('aria-valuenow', String(at[i] + 1)); el.setAttribute('aria-valuetext', list[at[i]] || 'nothing added'); };
    const turn = (n: number) => { if (life.over || !n) return; at[i] = (((at[i] + n) % list.length) + list.length) % list.length; if (at[i] === d.answer[i]) b.progress(); job.sound.tap(); delete el.dataset.ok; show(); }; let y0 = 0, moved = 0;
    drag(life, el, { start(p) { y0 = p.y; moved = 0; el.focus({ preventScroll: true }); }, move(p) { const dy = p.y - y0; moved = Math.max(moved, Math.abs(dy)); if (Math.abs(dy) > tall() * 0.6) { turn(dy > 0 ? -1 : 1); y0 += Math.sign(dy) * tall(); } show(p.y - y0); }, end() { if (moved < 8) turn(y0 > el.clientHeight * 0.55 ? 1 : y0 < el.clientHeight * 0.45 ? -1 : 0); show(); } });
    life.on<KeyboardEvent>(el, 'keydown', (e) => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); turn(k); }); let spin = 0; life.on<WheelEvent>(el, 'wheel', (e) => { e.preventDefault(); spin += e.deltaY; if (Math.abs(spin) > 40) { turn(Math.sign(spin)); spin = 0; } }, { passive: false }); show(); return el;
  });
  const go = h('button', { class: 'k-key r-go', type: 'button', onclick: () => attempt() }), label = () => { go.replaceChildren(h('b', {}, 'Try'), ...(b.guided ? [] : [h('small', {}, `${d.tries - used} left`)])); }; label();
  b.root.append(desk, h('div', { class: `r-bench n${d.wheels.length}` }, ...drums, go)); life.tick((dt) => { if (!life.over && b.live) time += dt; });
  const wrong = () => d.answer.findIndex((v, i) => at[i] !== v), facts = d.papers.flatMap((p, i) => (p.kind === 'decoy' ? [] : [i]));
  b.assist(() => { facts.forEach((i) => { sheets[i].style.zIndex = String(++top); hint(sheets[i]); }); b.say('Only the papers that glow matter. Drag the others aside.'); }, () => { const i = wrong(); if (i < 0) { b.say('All wheels are right. Press Try.'); hint(go); return; } hint(drums[i]); b.say(`The ${d.labels[i].toLowerCase()} is ${d.wheels[i][d.answer[i]] || 'empty, nothing is added'}. Now the others in the same way.`); });
  function attempt() {
    if (life.over) return; used++; label();
    if (opens(d, at)) { b.root.setAttribute('data-open', ''); if (real) { desk.append(h('div', { class: 'r-inside' }, h('b', {}, 'In the box'), ...(prize.length ? prize.map((l) => h('p', {}, `${l.who}. ${l.usual ?? ''}`)) : [h('p', {}, `Only ${plain[0]?.toLowerCase() ?? 'old papers.'} No login here.`)]))); b.say(prize.length ? (prize.some((l) => /new/.test(l.because ?? '')) ? 'Open. There is a login inside.' : 'Open. You have this login already.') : 'Open, but there is no login in it.'); } else b.say('It opens.'); b.end(deskSkill(used, true, time, b.timed), used === 1 ? `${{ name: 'A name from home, a year and a few marks', date: 'A date from the family calendar', saying: 'The first letters of a favorite saying on the wall' }[kind]} is a habit, not a secret, and a long random password would have left you nothing to guess.` : 'It opened after a few tries, and a limit on wrong tries plus a long random password would have stopped you.'); return; }
    drums.forEach((q, i) => { q.dataset.ok = String(at[i] === d.answer[i]); }); job.sound.bad(); go.classList.remove('no'); void go.offsetWidth; go.classList.add('no');
    if (!b.guided && used >= d.tries) b.end(deskSkill(used, false, time, b.timed), 'The lock froze after too many tries, and that simple limit is what makes guessing so slow in real life.'); else b.say(`Not yet. Red wheels are wrong, green ones are right. Read the yellow notes again.`);
  }
  return stopper(b);
};
export const lockbench: Tool = { id: 'lockbench', name: 'Lock bench', what: 'Works out a password from the notes and habits people leave behind.', side: 'attacker', icon: 'M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9M10 12v2', fits: (m) => redTool(m) === 'lockbench', open };
