import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, cap, clamp, drag, pick, rank, stopper, type Open, type Spot, type Tool } from './shared';

/** Turn over the papers on somebody's desk, understand their habit, and set the wheels to the password they would choose. */

export interface Paper { text: string; kind: 'habit' | 'word' | 'year' | 'end' | 'decoy' }
export interface Desk { papers: Paper[]; wheels: string[][]; answer: number[]; start: number[]; tries: number }
const NAMES = ['Biscuit', 'Rufus', 'Pepper', 'Mango', 'Olive', 'Tango', 'Clover', 'Waffles', 'Pickle', 'Hazel'];
const THINGS: [what: string, fact: string][] = [['my dog', 'Vet on Thursday. Bring {x} the dog.'], ['my cat', '{x} the cat needs new food.'], ['my boat', 'Paint the boat. {x} looks sad.'], ['my son', '{x} has a school play. My little boy!'], ['my parrot', '{x} the parrot learned a new word.']];
const YEARS: [what: string, fact: string][] = [['the year we married', 'Wedding photo, {y}'], ['the year we moved here', 'House keys! Our first day here, {y}'], ['the year I started', 'Welcome to Orlo Freight, {y}'], ['the year I got my license', 'Truck license, valid from {y}'], ['the year we won the cup', 'Office football cup, winners {y}']];
const ENDS = ['', '!', '!!', '!!!', '!!!!'];

export function makeDesk(seed: number, level: 0 | 1 | 2, junk: string[] = ['Lunch at noon. Soup again.', 'Buy stamps.', 'Printer is broken again.']): Desk {
  const r = dice(seed), names = shuffle(NAMES, r), things = shuffle(THINGS, r), years = shuffle(YEARS, r), pool = shuffle(Array.from({ length: 22 }, (_, i) => String(1999 + i)), r), times = 1 + Math.floor(r() * 4), more = [1, 2, 3][level];
  const word = (i: number) => things[i][1].replace('{x}', names[i]), year = (i: number) => years[i][1].replace('{y}', pool[i]);
  const extra = [word(1), year(1), pick(junk, r)].slice(0, more).map((text): Paper => ({ text, kind: 'decoy' }));
  const papers = shuffle<Paper>([{ kind: 'habit', text: `Login: ${things[0][0]} + ${years[0][0]}` }, { kind: 'word', text: word(0) }, { kind: 'year', text: year(0) }, { kind: 'end', text: `And ${['one', 'two', 'three', 'four'][times - 1]} ! at the end, one for each time I had to change it.` }, ...extra], r);
  const wheel = (right: string, others: string[], n: number, sort = false) => { const w = [right, ...others.slice(0, n - 1)]; return sort ? w.sort() : shuffle(w, r); }, size = [5, 6, 8][level];
  const wheels = [wheel(names[0], names.slice(1), size), wheel(pool[0], pool.slice(1), size, true), ENDS], answer = [wheels[0].indexOf(names[0]), wheels[1].indexOf(pool[0]), times];
  return { papers, wheels, answer, start: answer.map((a, i) => (a + 1 + Math.floor(r() * (wheels[i].length - 1))) % wheels[i].length), tries: [4, 3, 3][level] };
}
export const opens = (d: Desk, at: number[]) => at.every((v, i) => v === d.answer[i]);
export const deskSkill = (used: number, open: boolean, time: number, calm = false) => clamp(!open ? 0.1 : 1 - (used - 1) * 0.27 - (calm ? 0 : clamp((time - 40) / 40) * 0.25), 0.05);

const open: Open = (job, stage, done) => {
  const real = family(job.move) === 'search-notes' ? job.evidence : undefined, plain = real?.lines.filter((l) => !l.who).map((l) => `${cap(l.what)}.`) ?? [], prize = real?.lines.filter((l) => l.who) ?? [], d = makeDesk(job.seed, rank(job.level), plain.length ? plain : undefined), b = bench('lockbench', job, stage, done, 'Move the papers. How would this person make a password?'), { life } = b, at = [...d.start]; let used = 0, time = 0, top = 10;
  const n = d.papers.length, cols = Math.ceil(n / 2), desk = h('div', { class: 'r-desk', role: 'group', 'aria-label': 'Papers on the desk' }), r = dice(job.seed + 5), pos: Spot[] = d.papers.map((_, i) => ({ x: clamp((i % cols) / Math.max(1, (i < cols ? cols : n - cols) - 1) + (r() - 0.5) * 0.08), y: i < cols ? r() * 0.18 : 0.82 + r() * 0.18 }));
  const sheets = d.papers.map((p, i) => { const el = h('button', { class: `r-note ${p.kind === 'habit' || p.kind === 'end' ? 'sticky' : ''}`, type: 'button', style: `--r:${(r() - 0.5) * 7}deg` }, p.text), place = () => { el.style.left = `calc(${pos[i].x} * (100% - var(--w)))`; el.style.top = `calc(${pos[i].y} * (100% - var(--h)))`; }, up = () => { el.style.zIndex = String(++top); }; let from: Spot | undefined, base: Spot = pos[i];
    drag(life, el, { start(_, e) { up(); from = { x: e.clientX, y: e.clientY }; base = { ...pos[i] }; el.setAttribute('data-up', ''); job.sound.tap(); }, move(_, e) { if (!from) return; pos[i] = { x: clamp(base.x + (e.clientX - from.x) / Math.max(1, desk.clientWidth - el.offsetWidth)), y: clamp(base.y + (e.clientY - from.y) / Math.max(1, desk.clientHeight - el.offsetHeight)) }; place(); }, end() { from = undefined; el.removeAttribute('data-up'); } }); life.on(el, 'focus', up); place(); return el; });
  desk.append(...sheets);
  const drums = d.wheels.map((list, i) => {
    const el = h('div', { class: 'r-drum', role: 'spinbutton', tabindex: 0, 'aria-label': ['Word', 'Year', 'Ending'][i], 'aria-valuemin': 1, 'aria-valuemax': list.length }), faces = [-1, 0, 1].map(() => h('span')); el.append(h('div', {}, ...faces)); const box = el.firstElementChild as HTMLElement, tall = () => el.clientHeight / 2.6;
    const show = (off = 0) => { faces.forEach((f, k) => { f.textContent = list[(at[i] + k - 1 + list.length) % list.length] || 'none'; }); box.style.transform = `translateY(${off}px)`; el.setAttribute('aria-valuenow', String(at[i] + 1)); el.setAttribute('aria-valuetext', list[at[i]] || 'nothing added'); };
    const turn = (n: number) => { if (life.over || !n) return; at[i] = (((at[i] + n) % list.length) + list.length) % list.length; job.sound.tap(); delete el.dataset.ok; show(); }; let y0 = 0, moved = 0;
    drag(life, el, { start(p) { y0 = p.y; moved = 0; el.focus({ preventScroll: true }); }, move(p) { const dy = p.y - y0; moved = Math.max(moved, Math.abs(dy)); if (Math.abs(dy) > tall() * 0.6) { turn(dy > 0 ? -1 : 1); y0 += Math.sign(dy) * tall(); } show(p.y - y0); }, end() { if (moved < 5) turn(y0 > el.clientHeight * 0.62 ? 1 : y0 < el.clientHeight * 0.38 ? -1 : 0); show(); } });
    life.on<KeyboardEvent>(el, 'keydown', (e) => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); turn(k); }); let roll = 0; life.on<WheelEvent>(el, 'wheel', (e) => { e.preventDefault(); roll += e.deltaY; if (Math.abs(roll) > 40) { turn(Math.sign(roll)); roll = 0; } }, { passive: false }); show(); return el;
  });
  const go = h('button', { class: 'k-key r-go', type: 'button', onclick: () => attempt() }), label = () => { go.replaceChildren(h('b', {}, 'Try'), h('small', {}, `${d.tries - used} left`)); }; label();
  b.root.append(desk, h('div', { class: 'r-bench' }, ...drums, go)); life.tick((dt) => { if (!life.over && b.live) time += dt; });
  function attempt() {
    if (life.over) return; used++; label(); if (opens(d, at)) { b.root.setAttribute('data-open', ''); if (real) { desk.append(h('div', { class: 'r-inside' }, h('b', {}, 'In the box'), ...(prize.length ? prize.map((l) => h('p', {}, `${l.who}. ${l.usual ?? ''}`)) : [h('p', {}, `Only ${plain[0]?.toLowerCase() ?? 'old papers.'} No login here.`)]))); b.say(prize.length ? (prize.some((l) => /new/.test(l.because ?? '')) ? 'Open. There is a login inside.' : 'Open. You have this login already.') : 'Open, but there is no login in it.'); } b.end(deskSkill(used, true, time, job.calm), used === 1 ? 'A pet, a year and a few marks is a habit, not a secret, and a long random password would have left you nothing to guess.' : 'It opened after a few tries, and a limit on wrong tries plus a long random password would have stopped you.'); return; }
    drums.forEach((q, i) => { q.dataset.ok = String(at[i] === d.answer[i]); }); job.sound.bad(); go.classList.remove('no'); void go.offsetWidth; go.classList.add('no'); if (used >= d.tries) b.end(deskSkill(used, false, time), 'The lock froze after too many tries, and that simple limit is what makes guessing so slow in real life.'); else { const bad = [0, 1, 2].filter((i) => at[i] !== d.answer[i]).map((i) => ['word', 'year', 'ending'][i]); b.say(`No. The ${bad.join(' and the ')} ${bad.length > 1 ? 'feel' : 'feels'} wrong. Read the yellow notes again.`); }
  }
  return stopper(b);
};
export const lockbench: Tool = { id: 'lockbench', name: 'Lock bench', what: 'Works out a password from the notes and habits people leave behind.', side: 'attacker', icon: 'M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9M10 12v2', fits: (m) => redTool(m) === 'lockbench', open };
