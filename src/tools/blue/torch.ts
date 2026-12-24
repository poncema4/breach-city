import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool } from '../types';
import { spoken, SURE, told } from './evidence';
import { bench, guide, clamp, covers, drag, draw, LEVELS, pick, shake } from './parts';
import { turn } from './variety';
import { STAFF, the } from './who';

/** The torch: everything that belongs on a machine carries the company stamp. The rest has to be found in the dark. */

export type Stamp = 'anchor' | 'none' | 'other' | 'star';
/** The three faces of the search: a beam in the dark, a long corridor, and closed lockers. */
export const FACES = ['beam', 'corridor', 'lockers'] as const;
export interface Thing { shape: number; name: string; stamp: Stamp; note?: string }
const NAMES: [string, string[]][] = [
  ['pump', ['Mail pump', 'Print pump', 'Sync pump']], ['clock', ['Time clock', 'Alarm clock']], ['lamp', ['Screen lamp', 'Status lamp']], ['crate', ['Photo crate', 'Font crate', 'Map crate']],
  ['gear', ['Orders gear', 'Warehouse gear', 'Update gear', 'Route gear']], ['barrel', ['Copy barrel', 'Cache barrel']], ['horn', ['Call horn', 'Sound horn']], ['valve', ['Network valve', 'Paper valve']],
  ['phone', ['Phone program', 'Phone list']], ['shield', ['Door shield', 'Mail shield']], ['printer', ['Label printer', 'Spare printer']], ['paper', ['Handbook', 'Price list', 'Holiday form']], ['key', ['Locker key', 'Printer key']], ['letter', ['Newsletter', 'Saved letter']], ['laptop', ['Spare laptop', 'Old laptop']], ['door', ['Door to the printer', 'Door to the intranet']], ['copies', ['Copy of the photos', 'Copy of the mail']],
];
export function room(seed: number, level: 0 | 1 | 2, owner = ''): { things: Thing[]; odd: number } {
  const r = dice(seed), count = [10, 15, 15][level], odd = [2, 2 + Math.floor(r() * 2), 3][level], bad = new Set(shuffle([...Array(count).keys()], r).slice(0, odd));
  return { odd, things: Array.from({ length: count }, (_, i) => { const shape = Math.floor(r() * NAMES.length); return { shape, name: `${owner && [2, 3, 5].includes(shape) ? `${owner}'s ` : ''}${pick(NAMES[shape][1], r)}`.replace(/'s ([A-Z])/, (_, c: string) => `'s ${c.toLowerCase()}`), stamp: !bad.has(i) ? 'anchor' : level === 0 || r() < 0.4 ? 'none' : level === 1 || r() < 0.5 ? 'star' : 'other' }; }) };
}
/** The picture that goes with what the rules call a thing. */
const LOOKS: [RegExp, string][] = [[/letter/, 'letter'], [/key|highest role/, 'key'], [/phone|approve/, 'phone'], [/^the antivirus/, 'shield'], [/backup/, 'copies'], [/clock/, 'clock'], [/printer/, 'printer'], [/container/, 'crate'], [/document|\bpages?\b|files|question|order|payment|account/, 'paper'], [/door|way out|let in/, 'door'], [/program|update|assistant/, 'gear'], [/^(called|asked|sent)/, 'horn'], [/laptop|signed in|entered|steered|machine|session|address/, 'laptop']];
export const looks = (what: string) => { const kind = LOOKS.find(([x]) => x.test(what))?.[1] ?? 'crate'; return NAMES.findIndex(([k]) => k === kind); };
/** The same shelves, with what the rules say is really there. Everything else is stamped. */
export function realRoom(seed: number, level: 0 | 1 | 2, owner: string | undefined, ev: Evidence): { things: Thing[]; odd: number } {
  const base = room(seed, level, owner), r = dice(seed ^ 303), things = base.things.map((t): Thing => ({ ...t, stamp: 'anchor' })), spots = shuffle([...things.keys()], r);
  ev.lines.slice(0, things.length).forEach((l, i) => { const t = things[spots[i]]; things[spots[i]] = { ...t, shape: looks(l.what), name: l.what[0].toUpperCase() + l.what.slice(1), note: spoken(l, ev.kind), stamp: !l.odd ? 'anchor' : level === 0 || r() < 0.4 ? 'none' : level === 1 || r() < 0.5 ? 'star' : 'other' }; });
  return { things, odd: things.filter((t) => t.stamp !== 'anchor').length };
}
export const torchSkill = (misses: number) => clamp(1 - misses * 0.2, 0.2);

const SHAPES = [
  '<path d="M8 44V26h22v18zM30 32h12v-8h6v20h-6v-6H30z"/><circle cx="19" cy="20" r="9"/><path class="d" d="M19 14v6l4 3"/>', '<circle cx="28" cy="27" r="17"/><circle class="l" cx="28" cy="27" r="12"/><path class="d" d="M28 19v8l6 4M16 45l4-5M40 45l-4-5"/>',
  '<path d="M18 44h20v-5h-7V28h-6v11h-7z"/><path class="l" d="M14 28 21 9h14l7 19z"/>', '<path d="M8 14h40v31H8z"/><path class="d" d="M8 24h40M22 14v31M34 14v31"/>',
  '<path d="m24 8 8 0 1 5 5 2 4-3 5 6-3 4 1 4 5 2-1 8-5 1-2 4 2 4-6 4-4-3h-7l-4 3-6-5 2-4-2-4-5-2v-7l5-2 2-4-3-4 6-6 4 3 3-1z"/><circle class="k" cx="28" cy="27" r="7"/>', '<path d="M14 10c8-4 20-4 28 0 4 11 4 24 0 34-8 3-20 3-28 0-4-10-4-23 0-34z"/><path class="d" d="M11 20h34M11 34h34"/>',
  '<path d="M10 24h10l20-13v32L20 32H10z"/><path class="d" d="M44 20c4 4 4 10 0 14M15 32v12h7V33"/>', '<path d="M6 30h44v12H6z"/><path d="M25 18h6v12h-6z"/><circle class="l" cx="28" cy="15" r="9"/><path class="d" d="M28 6v18M19 15h18"/>',
  '<path d="M19 6h18a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path class="l" d="M19.5 11h17v24h-17z"/><circle class="k" cx="28" cy="40.5" r="2.5"/>', '<path d="M28 5c6 4 11 5 17 5 0 17-5 29-17 36C16 39 11 27 11 10c6 0 11-1 17-5z"/><path class="d" d="m20 25 6 6 11-12"/>',
  '<path d="M8 20h40v18H8z"/><path class="l" d="M16 6h24v14H16zM16 32h24v13H16z"/><path class="d" d="M20 37h16M20 41h12"/>', '<path d="M13 5h22l9 9v32H13z"/><path class="d" d="M20 20h17M20 27h17M20 34h11"/>',
  '<circle cx="17" cy="26" r="11"/><path d="M26 22h24v7h-4v7h-6v-7H26z"/><circle class="k" cx="17" cy="26" r="4"/>', '<path d="M7 12h42v28H7z"/><path class="d" d="m7 13 21 16 21-16"/>',
  '<path d="M12 9h32v24H12z"/><path class="l" d="M16 13h24v16H16z"/><path d="M6 36h44l-4 7H10z"/>', '<path d="M15 5h26v41H15z"/><path class="l" d="M20 10h16v13H20z"/><circle class="k" cx="35" cy="29" r="2.5"/>', '<path d="M18 5h28v28H18z"/><path class="l" d="M10 15h28v30H10z"/><path class="d" d="M16 25h16M16 32h16"/>',
];
const ANCHOR = '<path d="M9 5.5v8M6 8h6M4.5 10.5c.5 3 2.3 4 4.5 4s4-1 4.5-4"/><circle cx="9" cy="4" r="1.5"/>', STAR = '<path d="m9 3 1.8 4 4.4.5-3.2 3 .9 4.3L9 12.6 5.1 14.8l.9-4.3-3.2-3L7.2 7z"/>', OTHER = '<path d="M9 14.5v-8M6 12h6M4.5 9.5c.5-3 2.3-4 4.5-4s4 1 4.5 4"/><circle cx="9" cy="16" r="1.5"/>';

export const torch: Tool = {
  id: 'torch', name: 'Torch', what: 'Lights up the dark inside of a machine, to find whatever has no company stamp.', side: 'defender', icon: 'M4 8h6l6-3v10l-6-3H4zM7 8v4M18 7v6',
  fits: covers(['search-machine'], /^look:/),
  open(job, stage, done) {
    const id = job.to?.id ?? job.move.to, ev = job.evidence, owner = STAFF.find((x) => x.id === id)?.first, p = ev ? realRoom(job.seed, LEVELS[job.level], owner, ev) : room(job.seed, LEVELS[job.level], owner), face = FACES[turn('torch', job.seed, 3)], n = p.things.length;
    const how = { beam: 'Shine on everything', corridor: 'Walk past everything', lockers: 'Open every locker' }[face], b = bench(job, stage, done, `torch b-${face}`, ev ? `${how} in ${the(id)}. Tap a thing to tag it when it has no anchor stamp. If all have one, say so.` : `${how} in ${the(id)}. Tap the ${p.odd} things without an anchor stamp to tag them.`);
    const tagged = new Set<number>(), seen = new Set<number>(); let misses = 0, lit = -1, armed = true, touched = false;
    const mark = (s: Stamp) => (s === 'none' ? false : draw('0 0 18 18', s === 'anchor' ? ANCHOR : s === 'star' ? STAR : OTHER)), said = (s: Stamp) => (s === 'anchor' ? 'Anchor stamp' : s === 'none' ? 'No stamp' : s === 'star' ? 'A star instead of an anchor' : 'An anchor upside down');
    const things = p.things.map((t, i) => h('button', { class: 't-thing', 'aria-label': face === 'lockers' ? `Locker ${i + 1}, closed` : `${t.name}. ${said(t.stamp)}.`, ...(face === 'corridor' ? { 'data-raw': true } : {}), onclick: (e: MouseEvent) => { if (face !== 'corridor' || e.detail === 0) tag(i); } }, draw('0 0 56 50', SHAPES[t.shape], 't-shape'), h('span', { class: 't-plate', 'data-stamp': t.stamp }, mark(t.stamp)), face === 'lockers' && h('i', { class: 't-door' }, String(i + 1))));
    const read = h('p', { class: 't-read' }, 'The anchor is the stamp of the company.'), big = h('span', { class: 't-big', 'data-stamp': 'anchor', 'aria-hidden': 'true' }, mark('anchor')), stop = h('button', { class: 'k-key', disabled: true, onclick: () => finish() });
    const track = h('div', { class: 't-track' }, ...things), cave = h('div', { class: 't-cave b-drag', ...(face === 'beam' ? { 'data-hover': true } : {}), style: '--n:5' }, ...(face === 'corridor' ? [track, h('i', { class: 't-lamp', 'aria-hidden': 'true' })] : things), face === 'beam' && h('div', { class: 't-dark' }));
    b.root.append(cave, h('div', { class: 'k-row b-foot' }, h('div', { class: 't-glass k-screen' }, big, read), stop));
    const label = () => { const all = seen.size === n; stop.disabled = !all || (!ev && tagged.size < p.odd); stop.textContent = !ev ? `${tagged.size} of ${p.odd} tagged` : all ? 'Nothing more is strange' : `${seen.size} of ${n} seen`; };
    /** The glass at the bottom shows the stamp of whatever is in the light, large enough for any eye. */
    const light = (i: number) => { if (i < 0 || i === lit) return; lit = i; const t = p.things[i]; read.textContent = `${t.name}. ${said(t.stamp)}.`; big.setAttribute('data-stamp', t.stamp); big.replaceChildren(...[mark(t.stamp)].filter((x): x is SVGSVGElement => !!x)); if (!b.begun && face !== 'lockers') return; if (!seen.has(i)) { seen.add(i); b.progress(); label(); } };
    const finish = () => {
      if (b.over || stop.disabled) return; if (tagged.size < p.odd) { misses++; job.sound.bad(); shake(b, cave); b.say('Something without the right stamp is still in here. Go through it again.'); if (misses >= 3) b.after(900, () => b.stuck()); return; }
      cave.classList.add('day'); const k = b.grade(torchSkill(misses)); b.end(k, ev ? told(ev, k >= SURE) : misses ? 'You found them, and you also tagged things that belong here. Every wrong tag sends someone to check a program that was fine.' : 'You found everything without a stamp. Often it is only a forgotten little program, but these are the ones worth a second look.', 1000);
    };
    const tag = (i: number) => {
      if (b.over || tagged.has(i)) return; const t = p.things[i];
      if (face === 'lockers' && !things[i].classList.contains('open')) { things[i].classList.add('open'); things[i].setAttribute('aria-label', `${t.name}. ${said(t.stamp)}.`); job.sound.tap(); lit = -1; light(i); return; }
      if (face === 'corridor' && lit !== i) { walk(i); return; } if (!armed) { armed = true; read.textContent = `${t.name}. ${said(t.stamp)}. Tap again to tag it.`; return; }
      if (t.stamp === 'anchor') { misses++; shake(b, things[i]); job.sound.bad(); lit = -1; light(i); b.say(`${t.name} has the anchor. It belongs here.`); if (misses >= 3) b.after(900, () => b.stuck()); return; }
      tagged.add(i); things[i].classList.add('hit'); job.sound.tap(); b.progress(); read.textContent = `${t.name}. Tagged.`; label(); if (tagged.size === p.odd) { stop.disabled = false; finish(); }
    };
    let walk = (_: number) => {};
    if (face === 'beam') {
      let spot = [0, 0]; const shine = (x: number, y: number) => { spot = [x, y]; cave.style.setProperty('--x', `${x}px`); cave.style.setProperty('--y', `${y}px`); light(things.findIndex((el) => x >= el.offsetLeft && x < el.offsetLeft + el.offsetWidth && y >= el.offsetTop && y < el.offsetTop + el.offsetHeight)); };
      const follow = (e: PointerEvent) => { if (b.over) return; const box = cave.getBoundingClientRect(); shine(e.clientX - box.left, e.clientY - box.top); }; b.on(cave, 'pointermove', follow);
      // A finger has to touch a thing to light it, so the first touch only looks. The next one on the same thing tags it.
      b.on(cave, 'pointerdown', (e: PointerEvent) => { const was = touched ? lit : -1; touched = true; follow(e); armed = e.pointerType !== 'touch' || was === lit; });
      things.forEach((el) => b.on(el, 'focus', () => { if (el.matches(':focus-visible')) shine(el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2); })); shine(60, 50); guide(b, cave, [12, 20], [88, 78]); b.first(() => { lit = -1; shine(spot[0], spot[1]); });
    } else if (face === 'corridor') {
      let pos = 0, base = 0, goal = 0; const step = () => things[1] ? Math.max(60, things[1].offsetLeft - things[0].offsetLeft) : 100, place = () => { track.style.transform = `translateX(${cave.clientWidth / 2 - step() / 2 - pos * step()}px)`; const i = clamp(Math.round(pos), 0, n - 1); things.forEach((x, k) => x.classList.toggle('near', k === i)); light(i); };
      walk = (i) => { goal = clamp(i, 0, n - 1); if (job.calm) { pos = goal; place(); } }; if (!job.calm) b.frames((dt) => { if (Math.abs(goal - pos) > 0.004) { pos += (goal - pos) * Math.min(1, dt * 12); place(); } });
      drag(b, cave, { down() { base = pos; }, move(q) { if (!q.moved) return; pos = goal = clamp(base - q.dx / step(), -0.3, n - 0.7); place(); }, up(q) { if (q.moved) { walk(Math.round(pos)); return; } const x = cave.getBoundingClientRect(), d = Math.round((q.x - x.left - x.width / 2) / step()); if (d) walk(Math.round(goal) + d); else tag(clamp(Math.round(goal), 0, n - 1)); } });
      things.forEach((el, i) => { b.on(el, 'focus', () => { if (el.matches(':focus-visible')) walk(i); }); }); b.on(window, 'resize', place); place(); guide(b, cave, [78, 50], [24, 50]); b.first(() => { lit = -1; place(); });
    } else guide(b, cave, [10, 18], 'press');
    b.help(() => ({ say: 'Look at the round plate on each thing. The glass below shows it large. Only a proper anchor is right.', ring: big }), () => { const i = p.things.findIndex((t, k) => t.stamp !== 'anchor' && !tagged.has(k)), open = things.filter((_, k) => !seen.has(k)); return i >= 0 ? { say: `${p.things[i].name}: ${said(p.things[i].stamp).toLowerCase()}. That is the one to tag.`, ring: things[i] } : open.length ? { say: 'Nothing strange so far. Look at the rest, and then say so.', ring: open } : { say: 'You have seen everything, and all of it is stamped. Say so.', ring: stop }; });
    b.on(cave, 'keydown', (e: KeyboardEvent) => { const wide = face === 'corridor' ? 1 : 5, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[e.key], at = things.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); const next = clamp(at + d, 0, n - 1); things[next].focus({ preventScroll: true }); if (face === 'corridor') walk(next); });
    label(); things[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
