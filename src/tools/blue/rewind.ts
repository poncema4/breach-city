import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, draw, guide, LEVELS } from './parts';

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
export const rewindSkill = (p: Reel, night: number) => { const d = lastClean(p) - night; return d < 0 ? 0.12 : clamp(1 - d * 0.16, 0.4); };

const BODY = ['<path d="M13 18h30v30H13z"/><path class="l" d="M16 11h24v7H16z"/>', '<path d="M16 15c-5 6-6 24-1 33h26c5-9 4-27-1-33z"/><path class="l" d="M19 8h18v7H19z"/>', '<path d="M9 22h38v26H9z"/><path class="l" d="M6 15h44v7H6z"/>', '<path d="M18 9h20l5 39H13z"/><path class="l" d="M22 5h12v4H22z"/>'];
export const rewind: Tool = {
  id: 'rewind', name: 'Rewind', what: 'Winds back through the nightly copies to the last good one.', side: 'defender', icon: 'M10 4a6 6 0 1 1-6 6M4 5v5h5M10 7v3l2 1.5',
  fits: covers(['rebuild'], /^restore:/),
  open(job, stage, done) {
    const p = reel(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'rewind', 'Red jars changed and nobody knows why. Slide back in time until no jar is red, and not one night further.');
    const items = p.looks.map((x, i) => { const el = h('div', { class: 'e-item', 'data-tone': x % 3, 'data-flag': p.changes.some((c) => c.item === i && !!p.planned[c.night]) }, draw('0 0 56 52', `${BODY[(x >> 2) % 4]}<path class="band" d="M20 27h16v10H20z"/><path class="flag" d="M40 6v18M40 6l11 4-11 5"/><path class="tk" d="m23 32 3 3 7-6"/>`)); el.style.setProperty('--i', String(i)); return el; });
    const day = h('b', {}), what = h('span', {}), range = h('input', { type: 'range', min: 0, max: p.nights - 1, step: 1, value: p.nights - 1, 'aria-label': 'Night' }), go = h('button', { class: 'k-key b-main', onclick: () => finish() }, 'Restore this copy');
    const ticks = h('div', { class: 'e-ticks', 'aria-hidden': 'true' }, ...Array.from({ length: p.nights }, (_, n) => h('i', { style: `left:${(n / (p.nights - 1)) * 100}%`, 'data-flag': !!p.planned[n] })));
    b.root.append(h('div', { class: 'e-glass k-screen' }, h('div', { class: 'e-shelf', 'aria-hidden': 'true' }, ...items), h('p', { class: 'e-day' }, day, what)), h('div', { class: 'e-strip' }, ticks, range), h('div', { class: 'k-row b-foot' }, h('p', { class: 'e-note' }, 'A flag means planned work.'), go));
    const name = (n: number) => { const ago = p.nights - 1 - n; return ago ? `${ago + 1} nights ago` : 'Last night'; }; let last = -1;
    const show = () => {
      const n = Number(range.value); if (n === last) return; last = n; items.forEach((el, i) => el.classList.toggle('new', changed(p, n, i))); day.textContent = name(n); what.textContent = p.planned[n] ? `Planned: ${p.planned[n].toLowerCase()}` : '';
      const list = items.map((x, i) => (changed(p, n, i) && !x.dataset.flag ? i + 1 : 0)).filter(Boolean); range.setAttribute('aria-valuetext', `${name(n)}. ${p.planned[n] ? `Planned work: ${p.planned[n]}. ` : ''}${list.length ? `Red jars: ${list.join(', ')}.` : 'No red jars.'}`); job.sound.tap();
    };
    b.on(range, 'input', show); b.on(range, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } });
    const finish = () => {
      if (b.over) return; const n = Number(range.value), d = lastClean(p) - n, bad = p.changes.filter((c) => c.night <= n && !p.planned[c.night]); bad.forEach((c) => items[c.item].classList.add('bad'));
      ticks.children[lastClean(p)]?.classList.add('best');
      b.end(rewindSkill(p, n), d === 0 ? 'You took the last copy from before the unexplained change. That keeps the most work and brings nothing strange back with it.' : d > 0 ? `This copy is safe, and it is ${d} ${d === 1 ? 'night' : 'nights'} older than it had to be. Everything people did since then has to be typed again.` : 'This copy already holds a change nobody planned. Restoring it can bring the intruder back along with the files.', 1500);
    };
    show(); guide(b, range.parentElement!, [92, 55], [45, 55]); range.focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
