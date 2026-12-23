import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool } from '../types';
import { spoken, SURE, told } from './evidence';
import { bench, guide, clamp, covers, draw, LEVELS, pick, shake } from './parts';
import { STAFF, the } from './who';

/** The torch: everything that belongs on a machine carries the company stamp. The rest has to be found in the dark. */

export type Stamp = 'anchor' | 'none' | 'other';
export interface Thing { shape: number; name: string; stamp: Stamp; note?: string }
const NAMES: [string, string[]][] = [
  ['pump', ['Mail pump', 'Print pump', 'Sync pump']], ['clock', ['Time clock', 'Alarm clock']], ['lamp', ['Screen lamp', 'Status lamp']], ['crate', ['Photo crate', 'Font crate', 'Map crate']],
  ['gear', ['Orders gear', 'Warehouse gear', 'Update gear', 'Route gear']], ['barrel', ['Copy barrel', 'Cache barrel']], ['horn', ['Call horn', 'Sound horn']], ['valve', ['Network valve', 'Paper valve']],
];
export function room(seed: number, level: 0 | 1 | 2, owner = ''): { things: Thing[]; odd: number } {
  const r = dice(seed), count = [10, 15, 15][level], odd = [2, 2 + Math.floor(r() * 2), 3][level], bad = new Set(shuffle([...Array(count).keys()], r).slice(0, odd));
  return { odd, things: Array.from({ length: count }, (_, i) => { const shape = Math.floor(r() * NAMES.length); return { shape, name: `${owner && [2, 3, 5].includes(shape) ? `${owner}'s ` : ''}${pick(NAMES[shape][1], r)}`.replace(/'s ([A-Z])/, (_, c: string) => `'s ${c.toLowerCase()}`), stamp: !bad.has(i) ? 'anchor' : level === 0 || (level === 1 && r() < 0.5) ? 'none' : 'other' }; }) };
}
/** The same shelves, with what the rules say is really there. Everything else is stamped. */
export function realRoom(seed: number, level: 0 | 1 | 2, owner: string | undefined, ev: Evidence): { things: Thing[]; odd: number } {
  const base = room(seed, level, owner), r = dice(seed ^ 303), things = base.things.map((t): Thing => ({ ...t, stamp: 'anchor' })), spots = shuffle([...things.keys()], r);
  ev.lines.slice(0, things.length).forEach((l, i) => { const t = things[spots[i]]; things[spots[i]] = { ...t, name: l.what[0].toUpperCase() + l.what.slice(1), note: spoken(l, ev.kind), stamp: !l.odd ? 'anchor' : level === 0 || r() < 0.5 ? 'none' : 'other' }; });
  return { things, odd: things.filter((t) => t.stamp !== 'anchor').length };
}
export const torchSkill = (found: number, odd: number, misses: number, seconds: number, calm: boolean) => clamp((odd ? found / odd : 1) - misses * 0.22 - (calm ? 0 : clamp((seconds - 22) / 100, 0, 0.2)), 0.05);

const SHAPES = [
  '<path d="M8 44V26h22v18zM30 32h12v-8h6v20h-6v-6H30z"/><circle cx="19" cy="20" r="9"/><path class="d" d="M19 14v6l4 3"/>', '<circle cx="28" cy="27" r="17"/><circle class="l" cx="28" cy="27" r="12"/><path class="d" d="M28 19v8l6 4M16 45l4-5M40 45l-4-5"/>',
  '<path d="M18 44h20v-5h-7V28h-6v11h-7z"/><path class="l" d="M14 28 21 9h14l7 19z"/>', '<path d="M8 14h40v31H8z"/><path class="d" d="M8 24h40M22 14v31M34 14v31"/>',
  '<path d="m24 8 8 0 1 5 5 2 4-3 5 6-3 4 1 4 5 2-1 8-5 1-2 4 2 4-6 4-4-3h-7l-4 3-6-5 2-4-2-4-5-2v-7l5-2 2-4-3-4 6-6 4 3 3-1z"/><circle class="k" cx="28" cy="27" r="7"/>', '<path d="M14 10c8-4 20-4 28 0 4 11 4 24 0 34-8 3-20 3-28 0-4-10-4-23 0-34z"/><path class="d" d="M11 20h34M11 34h34"/>',
  '<path d="M10 24h10l20-13v32L20 32H10z"/><path class="d" d="M44 20c4 4 4 10 0 14M15 32v12h7V33"/>', '<path d="M6 30h44v12H6z"/><path d="M25 18h6v12h-6z"/><circle class="l" cx="28" cy="15" r="9"/><path class="d" d="M28 6v18M19 15h18"/>',
];
const ANCHOR = '<path d="M9 5.5v8M6 8h6M4.5 10.5c.5 3 2.3 4 4.5 4s4-1 4.5-4"/><circle cx="9" cy="4" r="1.5"/>', OTHER = '<path d="M9 14.5v-8M6 12h6M4.5 9.5c.5-3 2.300-4 4.5-4s4 1 4.5 4"/><circle cx="9" cy="16" r="1.5"/>';

export const torch: Tool = {
  id: 'torch', name: 'Torch', what: 'Lights up the dark inside of a machine, to find whatever has no company stamp.', side: 'defender', icon: 'M4 8h6l6-3v10l-6-3H4zM7 8v4M18 7v6',
  fits: covers(['search-machine'], /^look:/),
  open(job, stage, done) {
    const id = job.to?.id ?? job.move.to, ev = job.evidence, owner = STAFF.find((x) => x.id === id)?.first, p = ev ? realRoom(job.seed, LEVELS[job.level], owner, ev) : room(job.seed, LEVELS[job.level], owner), b = bench(job, stage, done, 'torch', ev ? `Shine into every corner of ${the(id)}. Tag anything without the company stamp. There may be nothing.` : `Shine around in ${the(id)}. ${p.odd} things in here have no company stamp, or the wrong one. Tag them.`);
    const tagged = new Set<number>(), seen = new Set<number>(); let misses = 0, seconds = 0, lit = -1, armed = true;
    const things = p.things.map((t, i) => h('button', { class: 't-thing', 'aria-label': `${t.name}. ${t.stamp === 'anchor' ? 'Anchor stamp' : t.stamp === 'none' ? 'No stamp' : 'A stamp that is upside down'}.`, onclick: () => tag(i) },
      draw('0 0 56 50', SHAPES[t.shape], 't-shape'), h('span', { class: 't-plate', 'data-stamp': t.stamp }, t.stamp !== 'none' && draw('0 0 18 18', t.stamp === 'anchor' ? ANCHOR : OTHER))));
    const dark = h('div', { class: 't-dark' }), cave = h('div', { class: 't-cave b-drag', 'data-hover': true, style: `--n:${5}` }, ...things, dark), read = h('p', { class: 't-read' }, 'Orlo Freight stamps everything it installs.'), tags = h('span', { class: 't-tags', 'aria-hidden': 'true' }, ...Array.from({ length: ev ? 0 : p.odd }, () => h('i')));
    const stop = h('button', { class: 'k-key', disabled: !!ev, onclick: () => finish() }, ev ? `0 of ${p.things.length} seen` : 'Close the hatch');
    b.root.append(cave, h('div', { class: 'k-row b-foot' }, h('div', { class: 't-glass k-screen' }, read, tags), stop));
    let spot = [0, 0]; const shine = (x: number, y: number) => { spot = [x, y];
      cave.style.setProperty('--x', `${x}px`); cave.style.setProperty('--y', `${y}px`);
      const i = things.findIndex((el) => x >= el.offsetLeft && x < el.offsetLeft + el.offsetWidth && y >= el.offsetTop && y < el.offsetTop + el.offsetHeight);
      if (i >= 0 && i !== lit) { lit = i; read.textContent = p.things[i].name; if (b.begun) { seen.add(i); if (ev) { const all = seen.size === p.things.length; stop.disabled = !all; stop.textContent = all ? 'Nothing more here' : `${seen.size} of ${p.things.length} seen`; } } }
    };
    const finish = () => {
      if (b.over) return; cave.classList.add('day'); p.things.forEach((t, i) => { if (t.stamp !== 'anchor' && !tagged.has(i)) things[i].classList.add('late'); }); const all = tagged.size === p.odd;
      if (ev) { const k = torchSkill(tagged.size, p.odd, misses, seconds, job.calm); return b.end(k, told(ev, k >= SURE), all ? 1000 : 1700); }
      b.end(torchSkill(tagged.size, p.odd, misses, seconds, job.calm), !all ? `You closed the hatch with ${p.odd - tagged.size} still in the dark. A list of what belongs on a machine makes the rest stand out.` : misses ? 'You found them, and you also tagged things that belong here. Every wrong tag sends someone to check a program that was fine.' : 'You found everything without a stamp. Often it is only a forgotten little program, but these are the ones worth a second look.', all ? 1000 : 1700);
    };
    const tag = (i: number) => {
      if (b.over || tagged.has(i)) return; const t = p.things[i]; if (!armed) { armed = true; read.textContent = `${t.name}. Touch again to tag it.`; return; }
      if (t.stamp === 'anchor') { misses++; shake(b, things[i]); job.sound.bad(); read.textContent = `${t.name} has the anchor stamp. It belongs here.`; return; }
      tagged.add(i); things[i].classList.add('hit'); tags.children[tagged.size - 1]?.classList.add('on'); job.sound.tap(); read.textContent = t.stamp === 'none' ? `${t.name}, no stamp. Tagged.` : `${t.name}, upside-down anchor. Tagged.`; if (tagged.size === p.odd) finish();
    };
    const follow = (e: PointerEvent) => { if (b.over) return; const box = cave.getBoundingClientRect(); shine(e.clientX - box.left, e.clientY - box.top); };
    b.on(cave, 'pointermove', follow);
    // A finger has to touch a thing to light it, so the first touch only looks. The next one on the same thing tags it.
    b.on(cave, 'pointerdown', (e: PointerEvent) => { const was = lit; follow(e); armed = e.pointerType !== 'touch' || was === lit; });
    things.forEach((el, i) => b.on(el, 'focus', () => { if (el.matches(':focus-visible')) { lit = -1; shine(el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2); if (lit < 0) read.textContent = p.things[i].name; } }));
    b.on(cave, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5 }[e.key], at = things.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); things[clamp(at + d, 0, things.length - 1)].focus(); });
    if (!job.calm) b.frames((dt) => { if (!b.begun) return; seconds += dt; cave.style.setProperty('--r', `${64 - clamp((seconds - 12) / 30) * 22}px`); });
    shine(60, 50); guide(b, cave, [12, 20], [88, 78]); b.first(() => { lit = -1; shine(spot[0], spot[1]); }); things[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
