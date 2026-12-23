import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { reopens } from './gate';
import { bench, clamp, covers, drag, draw, guide, LEVELS, pick, shake } from './parts';

/** The patch kit: a fix has to fit the hole exactly. Then it is riveted down and tested. */

/** Cells of a 3 by 3 grid, as numbers 0 to 8. */
export type Shape = number[];
const SHAPES: Shape[] = [[0, 1, 2, 3], [0, 1, 4, 5], [0, 1, 2, 4], [0, 1, 2, 3, 6], [0, 1, 2, 4, 7], [0, 3, 4, 7, 8], [1, 3, 4, 7, 8], [0, 1, 3, 4, 6], [0, 2, 3, 4, 5], [0, 1, 4, 7], [0, 3, 4, 5, 7]];
export const spin = (s: Shape, n: number): Shape => { let out = s; for (let i = 0; i < ((n % 4) + 4) % 4; i++) out = out.map((c) => (c % 3) * 3 + (2 - Math.floor(c / 3))); return [...out].sort((a, b) => a - b); };
export const flip = (s: Shape): Shape => s.map((c) => Math.floor(c / 3) * 3 + (2 - (c % 3))).sort((a, b) => a - b);
/** Same shape after moving it into the corner, so a shifted plate still counts as the same plate. */
const corner = (s: Shape) => { const r = Math.min(...s.map((c) => Math.floor(c / 3))), k = Math.min(...s.map((c) => c % 3)); return s.map((c) => c - r * 3 - k).join(); };
export const congruent = (a: Shape, b: Shape) => [0, 1, 2, 3].some((n) => corner(spin(a, n)) === corner(b));
export const fitsHole = (hole: Shape, plate: Shape, turn: number) => corner(spin(plate, turn)) === corner(hole);
export interface Kit { hole: Shape; plates: Shape[]; right: number }
export function kit(seed: number, level: 0 | 1 | 2): Kit {
  const r = dice(seed), base = pick(SHAPES, r), hole = spin(base, Math.floor(r() * 4)), turned = shuffle([1, 2, 3], r).map((n) => spin(hole, n)), plates: Shape[] = [turned.find((s) => corner(s) !== corner(hole)) ?? turned[0]]; // never the right way round from the start
  if (level === 2 && !congruent(flip(hole), hole)) plates.push(spin(flip(hole), Math.floor(r() * 4)));
  for (const s of shuffle(SHAPES, r)) if (plates.length < 3 && plates.every((q) => !congruent(s, q))) plates.push(spin(s, Math.floor(r() * 4)));
  const right = plates[0], mixed = shuffle(plates, r); return { hole, plates: mixed, right: mixed.indexOf(right) };
}
export const patchSkill = (wrong: number) => clamp(1 - wrong * 0.3, 0.1);
const cells = (s: Shape, cls: string, g = 40) => s.map((c) => `<path class="${cls}" d="M${(c % 3) * g - g * 1.5} ${Math.floor(c / 3) * g - g * 1.5}h${g}v${g}h-${g}z"/>`).join('');
const ONE = (s: Shape) => { const xs = s.map((c) => c % 3), ys = s.map((c) => Math.floor(c / 3)); return [(Math.min(...xs) + Math.max(...xs)) / 2 - 1, (Math.min(...ys) + Math.max(...ys)) / 2 - 1]; };

export const patch: Tool = {
  id: 'patch-kit', name: 'Patch kit', what: 'Closes a known hole with the one plate that fits it, then tests the seam.', side: 'defender', icon: 'M4 4h12v12H4zM7 7h6v6H7zM5.5 5.5v.01M14.5 5.5v.01M5.5 14.5v.01M14.5 14.5v.01',
  fits: (m) => covers(['patch-hole'], /^(patch|fix|shield)/)(m) && !reopens(m),
  open(job, stage, done) {
    const shield = /^shield/.test(job.move.id), p = kit(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'patch', (shield ? 'There is no fix yet, so a cover has to do. ' : '') + 'Pick the plate that fits the hole. Turn it until it matches, then press it in.'), turns = p.plates.map(() => 0), [hx, hy] = ONE(p.hole); let on = -1, wrong = 0, set = false, rivets = 0;
    const art = draw('-100 -100 200 200', `<path class="q-steel" d="M-96-96H96V96H-96z"/><path class="q-seam" d="M-96-74H96M-96 74H96"/>${cells(p.hole, 'q-hole')}<g class="q-spray"><path d="M-14-30c-6-16-20-18-30-30M10-34c4-14 14-22 30-26M-2-36c-2-14 0-22-2-36"/></g><g class="q-in"></g>`, 'q-art'), slot = art.querySelector<SVGGElement>('.q-in');
    const wall = h('div', { class: 'q-wall' }, art), plates = p.plates.map((s, i) => h('button', { class: 'q-plate', 'aria-pressed': 'false', 'aria-label': `Plate ${i + 1}`, onclick: () => { if (!pulled) take(i); } }, draw('-66 -66 132 132', cells(s, 'q-cell')))); let pulled = false;
    const turn = h('button', { class: 'k-key', disabled: true, onclick: () => rotate() }, 'Turn it'), press = h('button', { class: 'k-key b-main', disabled: true, onclick: () => fix() }, 'Press it in'), foot = h('div', { class: 'k-row b-foot' }, turn, press);
    b.root.append(h('div', { class: 'q-room' }, wall, h('div', { class: 'q-tray' }, ...plates)), foot);
    const show = () => { plates.forEach((el, i) => { el.setAttribute('aria-pressed', String(i === on)); (el.firstElementChild as SVGElement).style.transform = `rotate(${turns[i] * 90}deg)`; }); turn.disabled = press.disabled = on < 0; if (!slot) return; if (on < 0) { slot.innerHTML = ''; return; } const s = spin(p.plates[on], turns[on]), [x, y] = ONE(s); slot.innerHTML = cells(s, 'q-cell'); slot.setAttribute('transform', `translate(${(hx - x) * 40} ${(hy - y) * 40})`); slot.classList.toggle('fast', set); const at = plates[on]; at.setAttribute('aria-label', `Plate ${on + 1}, turned ${turns[on] % 4} times, ${fitsHole(p.hole, p.plates[on], turns[on]) ? 'its outline lies on the hole' : 'its outline does not lie on the hole'}`); };
    const take = (i: number) => { if (b.over || set) return; if (on === i) rotate(); else { on = i; job.sound.tap(); show(); } }, rotate = () => { if (b.over || set || on < 0) return; turns[on]++; job.sound.tap(); show(); };
    const fix = () => {
      if (b.over || set || on < 0) return; if (!fitsHole(p.hole, p.plates[on], turns[on])) { wrong++; shake(b, wall); job.sound.bad(); b.say('It does not sit flat. Turn it, or try another plate.'); if (wrong > 3) b.end(patchSkill(wrong), 'None of the plates sat right in the end, so the crew put a board over it. A fix for the wrong version leaves the hole open.'); return; }
      set = true; show(); art.classList.add('dry'); job.sound.tap(); b.say('It fits. Drive in the four rivets.'); const spots = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], i) => h('button', { class: 'q-rivet', 'aria-label': `Rivet ${i + 1}`, style: `left:${50 + x * 39}%;top:${50 + y * 39}%`, onclick: (e: Event) => drive(e.currentTarget as HTMLButtonElement) })); wall.append(...spots); foot.classList.add('quiet'); spots[0].focus({ preventScroll: true });
    };
    const drive = (el: HTMLButtonElement) => { if (b.over || el.classList.contains('in')) return; el.classList.add('in'); rivets++; job.sound.tap(); if (rivets < 4) { wall.querySelector<HTMLElement>('.q-rivet:not(.in)')?.focus({ preventScroll: true }); return; } art.classList.add('test'); b.say('Water on. The seam is dry.'); b.end(patchSkill(wrong), wrong ? 'The hole is closed after a few plates that did not fit. Check the exact version first, because the wrong fix leaves the door open.' : shield ? 'The cover holds, and nothing comes through while you wait for the real fix. It is a stopgap, so put a date on it.' : 'The right fix, for exactly this version, and tested. Many break-ins use holes for which a fix was free and waiting.', 1100); };
    plates.forEach((el, i) => drag(b, el, { down() { pulled = false; }, move(q) { if (!q.moved || set) return; pulled = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; el.classList.add('held'); }, up(q) { el.style.transform = ''; el.classList.remove('held'); if (q.moved && !set) { const x = wall.getBoundingClientRect(); if (on !== i) { on = i; show(); } if (q.x > x.left && q.x < x.right && q.y > x.top && q.y < x.bottom) fix(); } b.after(30, () => { pulled = false; }); } }));
    b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], at = plates.indexOf(document.activeElement as HTMLButtonElement); if (d && at >= 0) { e.preventDefault(); plates[(at + d + 3) % 3].focus(); } else if (e.key === 'r' || e.key === 'R') rotate(); });
    show(); guide(b, wall.parentElement!, [84, 18], [42, 50]); plates[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
