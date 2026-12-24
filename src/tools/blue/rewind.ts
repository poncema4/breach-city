import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, shake } from './parts';
import { turn } from './variety';

/** The rewind: nightly copies on one long strip. The right one is the last night before a change nobody planned. */

export const ITEMS = 12;
export interface Reel { nights: number; first: number; looks: number[]; changes: { night: number; item: number }[]; planned: Record<number, string> }
const WORK = ['New labels', 'Yearly cleaning', 'A repair', 'New program', 'Moved folders'];
export function reel(seed: number, level: 0 | 1 | 2): Reel {
  const r = dice(seed), nights = [8, 11, 14][level], first = 2 + Math.floor(r() * (nights - 3)), items = shuffle([...Array(ITEMS).keys()], r), planned: Record<number, string> = {}, changes: Reel['changes'] = [];
  shuffle([...Array(nights).keys()].filter((n) => n > 0 && n !== first), r).slice(0, [1, 2, 3][level]).forEach((n, i) => { planned[n] = WORK[(i + Math.floor(r() * 5)) % 5]; changes.push({ night: n, item: items.pop()! }); });
  changes.push({ night: first, item: items.pop()! }); // whoever did it keeps going, so later nights look worse
  for (let n = first + 2; n < nights && items.length > 3; n += 2) if (!planned[n]) changes.push({ night: n, item: items.pop()! });
  return { nights, first, looks: Array.from({ length: ITEMS }, () => Math.floor(r() * 24)), changes, planned };
}
export const changed = (p: Reel, night: number, item: number) => p.changes.some((c) => c.item === item && c.night <= night);
/** The last night whose copy holds only planned changes. */
export const lastClean = (p: Reel) => { let n = p.nights - 1; while (n > 0 && p.changes.some((c) => c.night <= n && !p.planned[c.night])) n--; return n; };
export const rewindSkill = (early: number, late: number) => clamp(1 - early * 0.12 - late * 0.25, 0.2);
/** The three faces: jars on a shelf with a slide, a house whose windows change with a dial, and sheets that are peeled off one by one. */
export const FACES = ['jars', 'house', 'sheets'] as const;

const BODY = ['<path d="M13 18h30v30H13z"/><path class="l" d="M16 11h24v7H16z"/>', '<path d="M16 15c-5 6-6 24-1 33h26c5-9 4-27-1-33z"/><path class="l" d="M19 8h18v7H19z"/>', '<path d="M9 22h38v26H9z"/><path class="l" d="M6 15h44v7H6z"/>', '<path d="M18 9h20l5 39H13z"/><path class="l" d="M22 5h12v4H22z"/>'];
export const rewind: Tool = {
  id: 'rewind', name: 'Rewind', what: 'Winds back through the nightly copies to the last good one.', side: 'defender', icon: 'M10 4a6 6 0 1 1-6 6M4 5v5h5M10 7v3l2 1.5',
  fits: covers(['rebuild'], /^restore:/),
  open(job, stage, done) {
    const p = reel(job.seed, LEVELS[job.level]), face = FACES[turn('rewind', job.seed, 3)], W = { jars: ['jar', 'jars', 'Slide back in time'], house: ['window', 'windows', 'Turn the dial back'], sheets: ['stamp', 'stamps', 'Lift sheet after sheet'] }[face];
    const b = bench(job, stage, done, `rewind b-${face}`, `Red ${W[1]} changed, and nobody knows why. ${W[2]} until nothing is red, and not one night further. Then restore that night.`); let n = p.nights - 1, early = 0, late = 0;
    const flagged = (i: number) => p.changes.some((c) => c.item === i && !!p.planned[c.night]), body = (x: number, i: number) => (face === 'jars' ? `${BODY[(x >> 2) % 4]}<path class="band" d="M20 27h16v10H20z"/>` : face === 'house' ? `<path d="M8 6h40v42H8z"/><path class="band" d="M13 11h30v32H13z"/><path class="l" d="M26.5 11h3v32h-3zM13 25.500h30v3H13z"/>`.replace('25.500', '25.5') : `<path class="paper" d="M10 5h36v44H10z"/><path class="line" d="M15 12h26M15 18h${14 + ((x + i) % 3) * 6}"/><path class="band" d="M18 25h20v18H18z"/>`);
    const items = p.looks.map((x, i) => h('div', { class: 'e-item', 'data-tone': x % 3, 'data-flag': flagged(i) }, draw('0 0 56 52', `${body(x, i)}<path class="flag" d="M44 3v18M44 3l11 4-11 5"/><path class="tk" d="m23 32 3 3 7-6"/>`)));
    const day = h('b', {}), what = h('span', {}), go = h('button', { class: 'k-key b-main', onclick: () => finish() }, 'Restore this night'), older = h('button', { class: 'k-key e-step', 'aria-label': 'One night earlier', onclick: () => set(n - 1) }, face === 'sheets' ? 'Lift a sheet' : 'Earlier'), newer = h('button', { class: 'k-key e-step', 'aria-label': 'One night later', onclick: () => set(n + 1) }, face === 'sheets' ? 'Lay it back' : 'Later');
    const glass = h('div', { class: 'e-glass k-screen' }, h('div', { class: 'e-shelf', 'aria-hidden': 'true' }, ...items), h('p', { class: 'e-day' }, day, what)), name = (k: number) => { const ago = p.nights - k; return ago > 1 ? `${ago} nights ago` : 'Last night'; }, reds = (k: number) => p.changes.filter((c) => c.night <= k && !p.planned[c.night]).length;
    let lead: HTMLElement = older, turned = () => {}, told = '';
    if (face === 'jars') {
      const range = h('input', { type: 'range', min: 0, max: p.nights - 1, step: 1, value: n, 'aria-label': 'Night' }), ticks = h('div', { class: 'e-ticks', 'aria-hidden': 'true' }, ...Array.from({ length: p.nights }, (_, k) => h('i', { style: `left:${(k / (p.nights - 1)) * 100}%`, 'data-flag': !!p.planned[k] })));
      b.on(range, 'input', () => set(Number(range.value))); b.on(range, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } }); turned = () => { range.value = String(n); range.setAttribute('aria-valuetext', told); }; lead = range;
      const strip = h('div', { class: 'e-strip' }, ticks, range); b.root.append(glass, strip, h('div', { class: 'k-row b-foot' }, h('div', { class: 'k-row e-two' }, older, newer), go)); guide(b, strip, [92, 55], [45, 55]);
    } else if (face === 'house') {
      const knob = h('div', { class: 'e-dial', tabindex: '0', role: 'slider', 'aria-label': 'Dial of nights. Left goes back in time.', 'aria-valuemin': 0, 'aria-valuemax': p.nights - 1 }, h('i')); let angle = 0, rest = 0; const at = (x: number, y: number) => { const q = knob.getBoundingClientRect(); return Math.atan2(y - q.top - q.height / 2, x - q.left - q.width / 2); };
      drag(b, knob, { down(q) { angle = at(q.x, q.y); rest = 0; }, move(q) { const a = at(q.x, q.y); let d = a - angle; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; angle = a; rest += d; const step = 0.7; while (Math.abs(rest) >= step) { const s = Math.sign(rest); rest -= s * step; set(n + s); } }, up(q) { if (!q.moved) set(n - 1); } });
      b.on(knob, 'keydown', (e: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); set(n + d); } else if (e.key === 'Enter') { e.preventDefault(); finish(); } }); turned = () => { knob.style.setProperty('--turn', `${(n - p.nights + 1) * 40}deg`); knob.setAttribute('aria-valuenow', String(n)); knob.setAttribute('aria-valuetext', told); }; lead = knob;
      b.root.append(h('div', { class: 'e-side' }, glass, h('div', { class: 'e-pad' }, knob, h('div', { class: 'k-row e-two' }, older, newer))), h('div', { class: 'k-row b-foot' }, h('p', { class: 'e-note' }, 'A flag means planned work.'), go)); guide(b, knob, [50, 50], 'turn');
    } else {
      const deck = h('div', { class: 'e-deck' }, ...Array.from({ length: 4 }, () => h('i', { 'aria-hidden': 'true' })), glass); b.root.append(deck, h('div', { class: 'k-row b-foot' }, h('div', { class: 'k-row e-two' }, older, newer), go)); let dx = 0;
      drag(b, deck, { move(q) { dx = q.dx; glass.style.transition = 'none'; glass.style.transform = `translate(${q.dx}px, ${-Math.abs(q.dx) * 0.12}px) rotate(${q.dx / 40}deg)`; }, up(q) { glass.style.transition = ''; glass.style.transform = ''; if (q.moved && Math.abs(dx) > 45) set(n + (dx < 0 ? -1 : 1)); } }); turned = () => { deck.style.setProperty('--left', String(Math.min(4, n))); }; guide(b, deck, [66, 40], [16, 34]);
      b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); set(n + d); } });
    }
    const paintNight = () => {
      items.forEach((el, i) => el.classList.toggle('new', changed(p, n, i))); day.textContent = name(n); const red = reds(n); what.textContent = red ? `${red} red ${red === 1 ? W[0] : W[1]}` : p.planned[n] ? `Planned: ${p.planned[n].toLowerCase()}` : 'Nothing red'; told = `${name(n)}. ${what.textContent}.`; day.setAttribute('role', 'status'); older.disabled = n <= 0; newer.disabled = n >= p.nights - 1; turned();
    };
    const set = (k: number) => { const to = clamp(k, 0, p.nights - 1); if (b.over || to === n) { turned(); return; } const before = reds(n); n = to; job.sound.tap(); b.settle(); if (reds(n) < before) b.progress(); paintNight(); };
    const finish = () => {
      if (b.over) return; const red = reds(n), d = lastClean(p) - n;
      if (red) { late++; shake(b, glass); job.sound.bad(); b.say(`${red === 1 ? `One ${W[0]} is` : `${red} ${W[1]} are`} still red in this copy. Go further back.`); if (late >= 3) b.after(900, () => b.stuck()); return; }
      if (d > 0) { early += d; shake(b, glass); job.sound.bad(); b.say(`This night is clean, and so is a newer one. Come forward until something would turn red. Every night counts as lost work.`); if (early > 6) b.after(900, () => b.stuck()); return; }
      glass.classList.add('hit'); b.end(b.grade(rewindSkill(Math.min(3, early), late)), 'You took the last copy from before the unexplained change. That keeps the most work and brings nothing strange back with it.', 1300);
    };
    b.help(() => ({ say: `Things with a flag were planned, so they are fine. Only red ${W[1]} matter.`, ring: glass }), () => { const d = lastClean(p) - n; return d === 0 ? { say: 'This is the night. Restore it.', ring: go } : { say: `Go ${Math.abs(d)} ${Math.abs(d) === 1 ? 'night' : 'nights'} ${d < 0 ? 'back' : 'forward'}.`, ring: d < 0 ? older : newer }; });
    paintNight(); lead.focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
