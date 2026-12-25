import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { reopens } from './gate';
import { bench, between, clamp, covers, drag, draw, guide, LEVELS, paint, pick, shake } from './parts';
import { photo } from './pics';
import { turn } from './variety';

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
export const patchSkill = (wrong: number) => clamp(1 - wrong * 0.22, 0.15);
/** The three faces: a plate for a hole, tiles that have to be turned until the pipe runs through, and a crack to weld shut. */
export const FACES = ['plate', 'tiles', 'weld'] as const;

/* Tiles: a pipe runs from the left edge to the right edge of a 3 by 3 wall. */
/** Which sides a tile opens to, as numbers from 0 at the top, clockwise. */
export interface Tile { sides: number[]; turned: number }
export interface Wall { tiles: Tile[]; inRow: number; outRow: number }
export const open4 = (t: Tile) => t.sides.map((x) => (x + t.turned) % 4);
/** Follows the water from the left. Gives the tiles it reaches, and whether it gets out on the right. */
export function flow(w: Wall): { wet: number[]; through: boolean } {
  let at = w.inRow * 3, from = 3; const wet: number[] = [];
  for (let i = 0; i < 9; i++) { const sides = open4(w.tiles[at]); if (!sides.includes(from)) return { wet, through: false }; wet.push(at); const to = sides.find((x) => x !== from)!, col = at % 3, r = Math.floor(at / 3); if (to === 1 && col === 2) return { wet, through: r === w.outRow }; const nr = r + [-1, 0, 1, 0][to], nc = col + [0, 1, 0, -1][to]; if (nr < 0 || nr > 2 || nc < 0 || nc > 2) return { wet, through: false }; at = nr * 3 + nc; from = (to + 2) % 4; if (wet.includes(at)) return { wet, through: false }; }
  return { wet, through: false };
}
export function wall3(seed: number, level: 0 | 1 | 2): Wall & { path: number[] } {
  const r = dice(seed), long = [4, 5, 6][level];
  for (;;) {
    const inRow = Math.floor(r() * 3), path = [inRow * 3], sides: number[][] = []; let from = 3, ok = false;
    while (path.length < 9) { const at = path.at(-1)!, row = Math.floor(at / 3), col = at % 3, ways = [0, 1, 2, 3].filter((d) => d !== from).filter((d) => { if (d === 1 && col === 2) return path.length >= long; const nr = row + [-1, 0, 1, 0][d], nc = col + [0, 1, 0, -1][d]; return nr >= 0 && nr < 3 && nc >= 0 && nc < 3 && !path.includes(nr * 3 + nc); }); if (!ways.length) break; const d = pick(ways, r); sides.push([from, d]); if (d === 1 && col === 2) { ok = true; break; } path.push((row + [-1, 0, 1, 0][d]) * 3 + col + [0, 1, 0, -1][d]); from = (d + 2) % 4; }
    if (!ok) continue; const tiles = Array.from({ length: 9 }, (_, i): Tile => { const k = path.indexOf(i); return k >= 0 ? { sides: sides[k], turned: Math.floor(r() * 4) } : { sides: r() < 0.5 ? [0, 2] : [0, 1], turned: Math.floor(r() * 4) }; }), w = { tiles, inRow, outRow: Math.floor(path.at(-1)! / 3), path };
    if (!flow(w).through && flow(w).wet.length < 3) return w;
  }
}
/* Weld: a crack from one side to the other. The torch has to pass near every part of it. */
export function crack(seed: number, level: 0 | 1 | 2): [number, number][] { const r = dice(seed), n = [6, 8, 10][level], out: [number, number][] = []; let y = 30 + r() * 40; for (let i = 0; i < n; i++) { out.push([8 + (i / (n - 1)) * 84, y]); const step = 14 + r() * 16; y += y > 66 || (y > 34 && r() < 0.5) ? -step : step; } return out; }
/** Points along the crack, close enough that a thumb covers several. */
export const beadsOf = (line: [number, number][]): [number, number][] => line.slice(1).flatMap(([x, y], i) => { const [a, c] = line[i]; return [0, 1 / 3, 2 / 3].map((t): [number, number] => [a + (x - a) * t, c + (y - c) * t]); }).concat([line.at(-1)!]);
const cells = (s: Shape) => s.map((c) => `<path d="M${(c % 3) * 40 - 60} ${Math.floor(c / 3) * 40 - 60}h40v40h-40z"/>`).join('');
/** A plate of brass, one stamped square for each cell, so that the squares can be counted. */
const brass = (s: Shape) => s.map((c) => photo('patch-cell', (c % 3) * 40 - 60, Math.floor(c / 3) * 40 - 60, 40, 40)).join('');
const ONE = (s: Shape) => { const xs = s.map((c) => c % 3), ys = s.map((c) => Math.floor(c / 3)); return [(Math.min(...xs) + Math.max(...xs)) / 2 - 1, (Math.min(...ys) + Math.max(...ys)) / 2 - 1]; };

export const patch: Tool = {
  id: 'patch-kit', name: 'Patch kit', what: 'Closes a known hole with the one plate that fits it, then tests the seam.', side: 'defender', icon: 'M4 4h12v12H4zM7 7h6v6H7zM5.5 5.5v.01M14.5 5.5v.01M5.5 14.5v.01M14.5 14.5v.01',
  fits: (m) => covers(['patch-hole'], /^(patch|fix|shield)/)(m) && !reopens(m),
  open(job, stage, done) { return { plate, tiles, weld }[FACES[turn('patch', job.seed, 3)]](job, stage, done); },
};
const DONE = (shield: boolean) => (shield ? 'The cover holds, and nothing comes through while you wait for the real fix. It is a stopgap, so put a date on it.' : 'The right fix, for exactly this version, and tested. Many break-ins use holes for which a fix was free and waiting.');
const shielded = (job: ToolJob) => /^shield/.test(job.move.id), before = (job: ToolJob) => (shielded(job) ? 'There is no fix yet, so a cover has to do. ' : '');

/** Turn the tiles until the water runs through the pipe and no longer into the room. */
function tiles(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const p = wall3(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'patch b-tiles', `${before(job)}Press tiles to turn them, until the pipe leads from the left arrow to the right arrow without a gap.`); let turns = 0;
  const els = p.tiles.map((t, i) => { const corner = Math.abs(t.sides[0] - t.sides[1]) !== 2; return h('button', { class: 'q-tile', onclick: () => spinIt(i) }, draw('-20 -20 40 40', `${photo(`patch-${corner ? 'bend' : 'pipe'}-dry`, -20, -20, 40, 40)}${photo(`patch-${corner ? 'bend' : 'pipe'}-wet`, -20, -20, 40, 40, 'water')}`)); });
  /** The drawing of a bend joins top and right, so a tile starts at the turn that puts it there. */
  const lead = (t: Tile) => { const [a, z] = t.sides; return Math.abs(a - z) === 2 ? Math.min(a, z) : (a + 1) % 4 === z ? a : z; };
  const grid = h('div', { class: 'q-grid' }, ...els), arrow = (row: number, side: string) => h('i', { class: `q-arrow ${side}`, style: `--row:${row - 1}`, 'aria-hidden': 'true' }), state = h('p', { class: 'q-state', role: 'status' }); b.root.append(h('div', { class: 'q-pipes' }, grid, arrow(p.inRow, 'in'), arrow(p.outRow, 'out')), state);
  const show = () => { const f = flow(p), side = ['up', 'right', 'down', 'left']; els.forEach((el, i) => { (el.firstElementChild as SVGElement).style.transform = `rotate(${(lead(p.tiles[i]) + p.tiles[i].turned) * 90}deg)`; el.classList.toggle('wet', f.wet.includes(i)); el.setAttribute('aria-label', `Tile ${i + 1}, opens ${open4(p.tiles[i]).map((x) => side[x]).join(' and ')}${f.wet.includes(i) ? ', has water' : ''}`); }); state.textContent = f.through ? 'The water runs through' : f.wet.length ? 'The water gets this far and leaks out' : 'The water does not get in yet'; };
  let far = flow(p).wet.length; const spinIt = (i: number) => { if (b.over) return; turns++; p.tiles[i].turned++; job.sound.tap(); show(); const f = flow(p); if (f.wet.length > far) b.progress(); far = f.wet.length; if (f.through) { grid.classList.add('hit'); b.end(b.grade(clamp(1 - Math.max(0, turns - 26) * 0.01, 0.6)), DONE(shielded(job)), 1200); } };
  b.on(grid, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key], i = els.indexOf(document.activeElement as HTMLButtonElement); if (d && i >= 0) { e.preventDefault(); els[clamp(i + d, 0, 8)].focus(); } });
  const next = () => p.path.find((i) => p.tiles[i].turned % 4 !== 0 && !(Math.abs(p.tiles[i].sides[0] - p.tiles[i].sides[1]) === 2 && p.tiles[i].turned % 2 === 0));
  b.help(() => ({ say: 'Start at the left arrow. Turn that tile until it takes the water, then go on to the one it points at.', ring: els[p.inRow * 3] }), () => { const i = next(); return i === undefined ? { say: 'It is right.' } : { say: `This tile is part of the way. It has to open ${p.tiles[i].sides.map((x) => ['up', 'right', 'down', 'left'][x]).join(' and ')}.`, ring: els[i] }; });
  show(); guide(b, b.root, [50, 40], 'press'); els[p.inRow * 3].focus({ preventScroll: true }); return { stop: b.stop };
}

/** Draw the torch along the crack. */
function weld(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const line = crack(job.seed, LEVELS[job.level]), beadsAt = beadsOf(line), hot = beadsAt.map(() => false), b = bench(job, stage, done, 'patch b-weld', `${before(job)}Hold and draw the torch along the whole crack. When all of it glows, it is shut. You can lift off and go on.`); let away = 0, aim = 0;
  const art = draw('0 0 100 100', '', 'q-crack'); art.setAttribute('preserveAspectRatio', 'none'); const r = dice(job.seed ^ 77), rough = beadsAt.map(([x, y], i) => (i % 3 ? [x + between(r, -0.6, 0.6), y + between(r, -2.6, 2.6)] : [x, y])), d = `M${rough.map((q) => q.join(' ')).join('L')}`, split = rough.filter((_, i) => i % 3 === 1).map(([x, y]) => { const up = r() < 0.5 ? -1 : 1, z = between(r, 1.5, 4); return `M${x} ${y}l${z} ${up * between(r, 3, 5)}l${between(r, -0.5, 2.5)} ${up * between(r, 3, 6)}`; }).join(''); paint(art, 'path', { d: split, class: 'split' }); for (const part of ['lip', 'gap', 'deep']) paint(art, 'path', { d, class: part });
  const segs = rough.slice(1).map(([x, y], i) => { const one = paint(art, 'g', { class: 'seam' }), way = `M${rough[i][0]} ${rough[i][1]}L${x} ${y}`; for (const part of ['heat', 'metal', 'ripple']) paint(one, 'path', { d: way, class: part }); return one; });
  const torch = h('i', { class: 'q-flame', 'aria-hidden': 'true' }), plate = h('div', { class: 'q-plain b-drag', tabindex: '0', role: 'slider', 'aria-label': 'Crack. Hold the right arrow to weld along it.', 'aria-valuemin': 0, 'aria-valuemax': hot.length, 'aria-valuenow': 0 }, art, torch), state = h('p', { class: 'q-state', role: 'status' }); b.root.append(plate, state);
  const tell = () => { const n = hot.filter(Boolean).length; segs.forEach((s, i) => s.classList.toggle('on', hot[i] && hot[i + 1])); plate.setAttribute('aria-valuenow', String(n)); state.textContent = !n ? 'The crack is open' : n < hot.length ? (n > hot.length * 0.7 ? 'Nearly shut' : 'It is closing') : 'Shut'; if (n === hot.length) b.end(b.grade(clamp(1 - Math.max(0, away - 2) * 0.05, 0.6)), DONE(shielded(job)), 900); };
  const burn = (x: number, y: number) => { const w = plate.clientWidth || 300, z = plate.clientHeight || 200; torch.style.left = `${x}px`; torch.style.top = `${y}px`; let any = false; beadsAt.forEach(([a, c], i) => { if (!hot[i] && Math.hypot((a / 100) * w - x, (c / 100) * z - y) < 24) { hot[i] = true; any = true; } }); if (any) { b.progress(); tell(); } return any; };
  let out = 0, last = [0, 0]; const near = (x: number, y: number) => { const w = plate.clientWidth || 300, z = plate.clientHeight || 200; return beadsAt.some(([a, c]) => Math.hypot((a / 100) * w - x, (c / 100) * z - y) < 40); };
  drag(b, plate, { down(q) { const o = plate.getBoundingClientRect(); torch.classList.add('on'); last = [q.x - o.left, q.y - o.top]; burn(last[0], last[1]); }, move(q) { const o = plate.getBoundingClientRect(), x = q.x - o.left, y = q.y - o.top, far = Math.hypot(x - last[0], y - last[1]); for (let k = 1; k <= Math.ceil(far / 10); k++) burn(last[0] + ((x - last[0]) * k) / Math.ceil(far / 10), last[1] + ((y - last[1]) * k) / Math.ceil(far / 10)); last = [x, y]; if (near(x, y)) out = 0; else if (++out === 12) { away++; job.sound.bad(); b.say('You are beside the crack. Come back to the dark line.'); } }, up() { torch.classList.remove('on'); } });
  b.on(plate, 'keydown', (e: KeyboardEvent) => { const v = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, Enter: 1, ' ': 1 }[e.key]; if (!v) return; e.preventDefault(); torch.classList.add('on'); for (const step of [0, v]) { aim = clamp(aim + step, 0, beadsAt.length - 1); burn((beadsAt[aim][0] / 100) * plate.clientWidth, (beadsAt[aim][1] / 100) * plate.clientHeight); } });
  b.help(() => ({ say: 'Put your finger on the dark line, hold it there and follow the line to the other side.', ring: plate }), () => { segs.forEach((s, i) => s.classList.toggle('open', !hot[i] || !hot[i + 1])); return { say: 'The bright parts are still open. Go over them once more.', ring: state }; });
  tell(); guide(b, plate, [line[0][0], line[0][1]], [line[1][0], line[1][1]]); plate.focus({ preventScroll: true }); return { stop: b.stop };
}

/** Cut the one plate that fits, press it in and rivet it down. */
function plate(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
    const shield = shielded(job), p = kit(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'patch b-plate', `${before(job)}Pick the plate that fits the hole and turn it until it covers the hole exactly. Then press it in and drive four rivets.`), turns = p.plates.map(() => 0), [hx, hy] = ONE(p.hole); let on = -1, wrong = 0, set = false, rivets = 0;
    const art = draw('-100 -100 200 200', `${photo('patch-wall', -100, -100, 200, 200)}<g class="q-edge">${cells(p.hole)}</g><clipPath id="q-hole">${cells(p.hole)}</clipPath><g clip-path="url(#q-hole)">${photo('patch-dark', -60, -60, 120, 120)}<g class="q-shade">${cells(p.hole)}</g></g><g class="q-spray">${photo('patch-spray', -60, -96, 120, 82)}</g><g class="q-in"></g><path class="q-fine" d="M-100-100H100V100H-100z"/>`, 'q-art'), slot = art.querySelector<SVGGElement>('.q-in');
    const wall = h('div', { class: 'q-wall' }, art), plates = p.plates.map((s, i) => h('button', { class: 'q-plate', 'aria-pressed': 'false', 'aria-label': `Plate ${i + 1}`, onclick: () => { if (!pulled) take(i); } }, draw('-66 -66 132 132', brass(s)))); let pulled = false;
    const turn = h('button', { class: 'k-key', disabled: true, onclick: () => rotate() }, 'Turn it'), press = h('button', { class: 'k-key b-main', disabled: true, onclick: () => fix() }, 'Press it in'), foot = h('div', { class: 'k-row b-foot' }, turn, press);
    b.root.append(h('div', { class: 'q-room' }, wall, h('div', { class: 'q-tray' }, ...plates)), foot);
    const show = () => { plates.forEach((el, i) => { el.setAttribute('aria-pressed', String(i === on)); (el.firstElementChild as SVGElement).style.transform = `rotate(${turns[i] * 90}deg)`; }); turn.disabled = press.disabled = on < 0; if (!slot) return; if (on < 0) { slot.innerHTML = ''; return; } const s = spin(p.plates[on], turns[on]), [x, y] = ONE(s); slot.innerHTML = brass(s); slot.setAttribute('transform', `translate(${(hx - x) * 40} ${(hy - y) * 40})`); slot.classList.toggle('fast', set); const at = plates[on]; at.setAttribute('aria-label', `Plate ${on + 1}, turned ${turns[on] % 4} times, ${fitsHole(p.hole, p.plates[on], turns[on]) ? 'its outline lies on the hole' : 'its outline does not lie on the hole'}`); };
    const take = (i: number) => { if (b.over || set) return; if (on === i) rotate(); else { on = i; job.sound.tap(); show(); } }, rotate = () => { if (b.over || set || on < 0) return; turns[on]++; job.sound.tap(); show(); };
    const fix = () => {
      if (b.over || set || on < 0) return; if (!fitsHole(p.hole, p.plates[on], turns[on])) { wrong++; shake(b, wall); job.sound.bad(); b.say('It does not sit flat. Some of the dark hole still shows, or the plate lies on the wall. Turn it, or try another.'); if (wrong >= 3) b.after(900, () => b.stuck()); return; }
      set = true; show(); art.classList.add('dry'); job.sound.tap(); b.progress(); b.say('It fits. Drive in the four rivets.'); const spots = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], i) => h('button', { class: 'q-rivet', 'aria-label': `Rivet ${i + 1}`, style: `left:${50 + x * 39}%;top:${50 + y * 39}%`, onclick: (e: Event) => drive(e.currentTarget as HTMLButtonElement) })); wall.append(...spots); foot.classList.add('hushed'); spots[0].focus({ preventScroll: true });
    };
    const drive = (el: HTMLButtonElement) => { if (b.over || el.classList.contains('in')) return; el.classList.add('in'); rivets++; job.sound.tap(); b.progress(); if (rivets < 4) { wall.querySelector<HTMLElement>('.q-rivet:not(.in)')?.focus({ preventScroll: true }); return; } art.classList.add('test'); b.say('Water on. The seam is dry.'); b.end(b.grade(patchSkill(wrong)), wrong ? 'The hole is closed after a few plates that did not fit. Check the exact version first, because the wrong fix leaves the door open.' : DONE(shield), 1100); };
    plates.forEach((el, i) => drag(b, el, { down() { pulled = false; }, move(q) { if (!q.moved || set) return; pulled = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; el.classList.add('held'); }, up(q) { el.style.transform = ''; el.classList.remove('held'); if (q.moved && !set) { const x = wall.getBoundingClientRect(); if (on !== i) { on = i; show(); } if (q.x > x.left && q.x < x.right && q.y > x.top && q.y < x.bottom) fix(); } b.after(30, () => { pulled = false; }); } }));
    b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], at = plates.indexOf(document.activeElement as HTMLButtonElement); if (d && at >= 0) { e.preventDefault(); plates[(at + d + 3) % 3].focus(); } else if (e.key === 'r' || e.key === 'R') rotate(); });
    b.help(() => ({ say: 'Count the squares of the hole, then look for the plate with as many squares in the same order.', ring: wall }), () => { if (set) return { say: 'Press the four rivets in the corners.', ring: [...wall.querySelectorAll('.q-rivet:not(.in)')] }; const want = [0, 1, 2, 3].find((n) => fitsHole(p.hole, p.plates[p.right], n))!; return on !== p.right ? { say: 'This is the plate that fits.', ring: plates[p.right] } : fitsHole(p.hole, p.plates[on], turns[on]) ? { say: 'It lies right. Press it in.', ring: press } : { say: `Turn it ${(want - (turns[on] % 4) + 4) % 4} more ${(want - (turns[on] % 4) + 4) % 4 === 1 ? 'time' : 'times'}.`, ring: turn }; });
    show(); guide(b, wall.parentElement!, [84, 18], [42, 50]); plates[0].focus({ preventScroll: true });
    return { stop: b.stop };
  }
