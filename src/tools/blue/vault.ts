import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, shake } from './parts';
import { turn } from './variety';

/** The vault: wind a copy through the reader to prove that it opens, or carry one full copy out of everyone's reach. */

/** Three ways to prove that a copy opens, and three ways to put a full set away. */
export const PROOF = ['crank', 'tanks', 'picture'] as const, STORE = ['cupboard', 'train', 'calendar'] as const;
export const BLOCKS = [16, 20, 24], LIMIT = [7.5, 6.6, 6];
/** Marks what the reader saw between two positions. Too fast, and it leaves gaps. Going back over a gap fills it. */
export function wind(read: boolean[], from: number, to: number, speed: number, limit: number): void { if (speed > limit) return; for (let i = Math.max(0, Math.floor(Math.min(from, to))); i < Math.max(from, to) && i < read.length; i++) read[i] = true; }
export const checkSkill = (rushed: number) => clamp(1 - Math.max(0, rushed - 1) * 0.06, 0.5);
/** Tanks: how full each one has to be, and how wide the mark is. */
export function tanksOf(seed: number, level: 0 | 1 | 2): { goal: number; room: number }[] { const r = dice(seed ^ 88); return Array.from({ length: [2, 3, 3][level] }, () => ({ goal: 0.45 + r() * 0.4, room: [0.1, 0.085, 0.075][level] })); }
/** Picture: tiles that have to change places. The number is the place where a tile belongs. */
export function pictureOf(seed: number, level: 0 | 1 | 2): number[] { const r = dice(seed ^ 89), n = [4, 6, 6][level]; let order = shuffle([...Array(n).keys()], r); while (order.filter((x, i) => x === i).length > 1) order = shuffle(order, r); return order; }

export interface Copy { ago: number; full: boolean; busy: boolean }
/** Copies in a rack. The set that can bring everything back is the newest full copy and every night of changes after it. */
export function rack(seed: number, level: 0 | 1 | 2): Copy[] {
  const r = dice(seed), base = [2, 3, 3][level], list: Copy[] = Array.from({ length: base }, (_, i) => ({ ago: i + 1, full: i === base - 1, busy: level > 0 && i === 0 && r() < 0.5 }));
  list.push({ ago: base + 1 + Math.floor(r() * 3), full: true, busy: false }); if (level === 2) list.push({ ago: base + 5, full: false, busy: false }); return shuffle(list, r);
}
export const chain = (c: Copy[]): Copy[] => { const base = c.filter((x) => x.full).sort((a, b) => a.ago - b.ago)[0]; return c.filter((x) => x.ago <= base.ago).sort((a, b) => b.ago - a.ago); };
export const lockupSkill = (misses: number) => clamp(1 - misses * 0.22, 0.12);

const OPENED = 'You opened every part instead of trusting the label. A backup is only a backup once somebody has restored it.';
function crankJob(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const lv = LEVELS[job.level], n = BLOCKS[lv], limit = job.calm ? Infinity : LIMIT[lv], read = Array<boolean>(n).fill(false), b = bench(job, stage, done, 'crank', `Turn the crank until every part of the copy is green.${job.calm ? '' : ' Too fast leaves red gaps, and winding back over them closes them.'}`);
  const cells = read.map(() => h('i')), tape = h('div', { class: 'v-tape', role: 'img', 'aria-label': 'The copy' }, ...cells), head = h('u'); tape.append(head); const speedo = gauge('Speed', 0.7), count = h('p', { class: 'v-count', role: 'status' });
  const crank = h('div', { class: 'v-crank', tabindex: '0', role: 'slider', 'aria-label': 'Crank. Hold right to wind on, left to wind back.', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': 0 }, draw('-80 -80 160 160', '<circle class="v-rim" r="70"/><circle class="v-hub" r="16"/><path class="v-arm" d="M-7 0-9-52a9 9 0 0 1 18 0L7 0z"/><circle class="v-knob" cy="-52" r="21"/>'));
  b.root.append(tape, h('div', { class: 'v-mid' }, crank, h('div', { class: 'v-side' }, !job.calm && speedo.el, count))); let pos = 0, target = 0, last = 0, speed = 0, key = 0, push = 0, warned = 0, rushed = 0, had = 0, aid = 1;
  const gaps = () => read.filter((x, i) => !x && i < pos - 0.6).length;
  const put = () => { crank.firstElementChild!.setAttribute('style', `transform:rotate(${pos * 90}deg)`); head.style.left = `${(pos / n) * 100}%`; cells.forEach((c, i) => { c.classList.toggle('on', read[i]); c.classList.toggle('gap', !read[i] && i < pos - 0.6); }); const k = read.filter(Boolean).length, g = gaps(); if (k > had) { had = k; b.progress(); } count.textContent = g ? `${g} ${g === 1 ? 'gap' : 'gaps'} behind you. Wind back` : k < n ? `${k} of ${n} parts are fine` : 'All of it opens'; crank.setAttribute('aria-valuenow', String(k)); if (k === n) b.end(b.grade(checkSkill(rushed)), OPENED, 700); };
  let angle = 0; const angleAt = (x: number, y: number) => { const q = crank.getBoundingClientRect(); return Math.atan2(y - q.top - q.height / 2, x - q.left - q.width / 2) / (Math.PI / 2); };
  drag(b, crank, { down(q) { angle = angleAt(q.x, q.y); target = pos; }, move(q) { const a = angleAt(q.x, q.y); let d = a - angle; if (d > 2) d -= 4; if (d < -2) d += 4; angle = a; target = clamp(target + d, 0, n); } });
  b.on(crank, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); key = d; } }); b.on(crank, 'keyup', () => { key = 0; }); b.on(crank, 'blur', () => { key = 0; });
  b.frames((dt) => {
    // Held keys turn at a steady pace just under the limit, so nobody needs a rhythm.
    if (b.over) return; push += (key * (Number.isFinite(limit) ? limit * 0.8 : 6) - push) * Math.min(1, dt * 5); if (Math.abs(push) > 0.15) target = clamp(target + push * dt, 0, n);
    const from = pos; pos += (target - pos) * Math.min(1, dt * 18); if (Math.abs(target - pos) < 0.02) pos = target; const now = Math.abs(pos - from) / Math.max(dt, 0.001), top = limit * aid; speed += (now - speed) * Math.min(1, dt * 5);
    wind(read, from, pos, speed, top); if (pos >= n - 0.02) read[n - 1] ||= speed <= top; speedo.set((speed / (Number.isFinite(top) ? top : 10)) * 0.7);
    if (speed > top && performance.now() - warned > 1500) { warned = performance.now(); rushed++; job.sound.bad(); b.say('Too fast. The reader skips. Wind back over the red gaps, a little slower.'); } if (Math.floor(pos) !== last) { last = Math.floor(pos); if (speed <= top) job.sound.tap(); }
    put();
  });
  b.help(() => ({ say: gaps() ? 'Turn the other way until the marker stands on the red parts.' : 'Hold the red knob and go around the wheel, clockwise.', ring: crank }), () => { aid = 1.6; return { say: 'The reader copes with more speed now. Hold the right arrow key, or turn in even circles.', ring: crank }; });
  guide(b, crank, [50, 50], 'turn'); put(); crank.focus({ preventScroll: true }); return { stop: b.stop };
}
/** Pour the copy into test tanks. Each has to reach its mark, no less and no more. */
function tanksJob(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const p = tanksOf(job.seed, LEVELS[job.level]), full = p.map(() => 0), ok = p.map(() => false), b = bench(job, stage, done, 'tanks', 'Hold a tap open until the copy fills its tank up to the green mark. Too much? Drain it and pour again. Done when every tank is on its mark.'); let on = -1, spills = 0, slow = 1;
  const NAMES = ['Orders', 'Customers', 'Files'], level = p.map(() => h('i', { class: 'v-fill' })), taps = p.map((_, i) => h('button', { class: 'k-key b-main', 'data-raw': true, 'aria-label': `Fill ${NAMES[i]}` }, 'Hold to pour')), drains = p.map((_, i) => h('button', { class: 'k-key', 'aria-label': `Drain ${NAMES[i]}`, onclick: () => { if (b.over || !full[i]) return; full[i] = 0; ok[i] = false; job.sound.tap(); show(); } }, 'Drain'));
  const units = p.map((t, i) => h('div', { class: 'v-unit' }, h('b', {}, NAMES[i]), h('div', { class: 'v-tank' }, level[i], h('u', { style: `bottom:${(t.goal - t.room) * 100}%;height:${t.room * 200}%` })), taps[i], drains[i])), state = h('p', { class: 'sr', role: 'status' }); b.root.append(h('div', { class: 'v-tanks' }, ...units), state);
  const show = () => p.forEach((t, i) => { level[i].style.transform = `scaleY(${full[i]})`; const over = full[i] > t.goal + t.room; units[i].classList.toggle('hit', ok[i]); units[i].classList.toggle('over', over); taps[i].disabled = ok[i] || over; drains[i].disabled = !full[i] || ok[i]; taps[i].textContent = ok[i] ? 'On the mark' : over ? 'Too full' : 'Hold to pour'; });
  const close = () => { if (on < 0) return; const i = on, t = p[i]; on = -1; if (Math.abs(full[i] - t.goal) <= t.room) { ok[i] = true; job.sound.tap(); b.progress(); state.textContent = `${NAMES[i]} is on the mark.`; show(); if (ok.every(Boolean)) b.end(b.grade(clamp(1 - Math.max(0, spills - 1) * 0.1, 0.4)), OPENED, 700); else taps[ok.indexOf(false)].focus({ preventScroll: true }); } else if (full[i] > t.goal + t.room) { spills++; job.sound.bad(); b.say(`${NAMES[i]} ran over the mark. Drain it and let go a little earlier.`); if (spills >= 3) b.after(700, () => b.stuck()); show(); drains[i].focus({ preventScroll: true }); } else { state.textContent = 'Not enough yet.'; show(); } };
  taps.forEach((el, i) => { const start = () => { if (!b.over && !el.disabled) on = i; }; b.on(el, 'pointerdown', (e: PointerEvent) => { if (e.button > 0) return; try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } start(); }); b.on(el, 'pointerup', close); b.on(el, 'pointercancel', close); b.on(el, 'keydown', (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) start(); } }); b.on(el, 'keyup', close); b.on(el, 'blur', close); b.on(el, 'contextmenu', (e: Event) => e.preventDefault()); });
  b.frames((dt) => { if (b.over || on < 0) return; full[on] = Math.min(1, full[on] + dt * (job.calm ? 0.14 : 0.24) * slow); level[on].style.transform = `scaleY(${full[on]})`; if (full[on] >= 1) close(); });
  b.help(() => ({ say: 'Watch the top edge of the green water, and let go when it touches the mark. You can pour in small steps.', ring: units[Math.max(0, ok.indexOf(false))] }), () => { slow = 0.45; return { say: 'The taps run slower now. Several short pours work as well as a long one.', ring: units[Math.max(0, ok.indexOf(false))] }; });
  show(); guide(b, units[0], [50, 76], 'press'); taps[0].focus({ preventScroll: true }); return { stop: b.stop };
}
/** The copy of a picture came back in pieces. If all of them are there and fit, the copy is whole. */
function pictureJob(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const order = pictureOf(job.seed, LEVELS[job.level]), n = order.length, cols = n / 2, b = bench(job, stage, done, 'picture', 'The restored picture is mixed up. Swap two pieces at a time, until the harbor is whole again.'); let on = -1, moves = 0, moved = false;
  const r = dice(job.seed ^ 90), sun = 24 + Math.floor(r() * 130), ship = 40 + Math.floor(r() * 90), art = `<path class="sky" d="M0 0h180v120H0z"/><circle class="sun" cx="${sun}" cy="26" r="13"/><path class="hill" d="M0 72 40 46l34 22 38-30 68 36v46H0z"/><path class="sea" d="M0 76h180v44H0z"/><path class="boat" d="M${ship} 84h56l-9 15h-39z"/><path class="mast" d="M${ship + 26} 84V48l22 30h-22"/><path class="wave" d="M8 108h24M60 112h30M118 106h26M150 114h22"/><path class="lamp" d="M158 76V34h10v42zM154 28h18v8h-18z"/>`;
  const tiles = Array.from({ length: n }, (_, i) => h('button', { class: 'v-piece', onclick: () => { if (!moved) take(i); } })), grid = h('div', { class: 'v-picture', style: `--c:${cols}` }, ...tiles), state = h('p', { class: 'v-count', role: 'status' }); b.root.append(grid, state);
  const WHAT = (k: number) => `${['top', 'bottom'][Math.floor(k / cols)]} ${cols === 2 ? ['left', 'right'][k % cols] : ['left', 'middle', 'right'][k % cols]}`;
  const show = () => { order.forEach((piece, i) => { const w = 180 / cols; tiles[i].replaceChildren(draw(`${(piece % cols) * w} ${Math.floor(piece / cols) * 60} ${w} 60`, art)); (tiles[i].firstElementChild as SVGElement).setAttribute('preserveAspectRatio', 'none'); tiles[i].classList.toggle('near', i === on); tiles[i].setAttribute('aria-label', `Place ${WHAT(i)} holds the piece ${WHAT(piece)}${i === on ? ', in your hand' : ''}`); }); const good = order.filter((x, i) => x === i).length; state.textContent = good === n ? 'The picture is whole' : on >= 0 ? 'Now touch the piece it should change places with' : 'Touch a piece to pick it up'; };
  const swap = (a: number, z: number) => { const was = order.filter((x, i) => x === i).length; [order[a], order[z]] = [order[z], order[a]]; moves++; on = -1; job.sound.tap(); show(); const good = order.filter((x, i) => x === i).length; if (good > was) b.progress(); if (good === n) { grid.classList.add('hit'); b.end(b.grade(clamp(1 - Math.max(0, moves - n - 2) * 0.05, 0.6)), 'Every piece was there, and the picture is whole. A backup is only a backup once somebody has restored it.', 900); } };
  const take = (i: number) => { if (b.over) return; if (on < 0) { on = i; job.sound.tap(); show(); } else if (on === i) { on = -1; show(); } else swap(on, i); };
  tiles.forEach((el, i) => drag(b, el, { down() { moved = false; }, move(q) { if (!q.moved) return; moved = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; el.classList.add('held'); }, up(q) { el.style.transform = ''; el.classList.remove('held'); if (q.moved) { const to = tiles.findIndex((x) => { const o = x.getBoundingClientRect(); return q.x > o.left && q.x < o.right && q.y > o.top && q.y < o.bottom; }); if (to >= 0 && to !== i) swap(i, to); } b.after(30, () => { moved = false; }); } }));
  b.on(grid, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key], i = tiles.indexOf(document.activeElement as HTMLButtonElement); if (d && i >= 0) { e.preventDefault(); tiles[clamp(i + d, 0, n - 1)].focus(); } });
  b.help(() => ({ say: 'Sky belongs on top and water below. The lighthouse stands on the right.', ring: grid }), () => { const i = order.findIndex((x, k) => x !== k); return { say: 'One of these two belongs where the other one is. Swap them.', ring: [tiles[i], tiles[order[i]]] }; });
  show(); guide(b, grid, [25, 30], [75, 70]); tiles[0].focus({ preventScroll: true }); return { stop: b.stop };
}
const check = (job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) => ({ crank: crankJob, tanks: tanksJob, picture: pictureJob })[PROOF[turn('proof', job.seed, 3)]](job, stage, done);

const night = (n: number) => (n === 1 ? 'Last night' : `${n} nights ago`);
function lockup(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const face = STORE[turn('store', job.seed, 3)], p = rack(job.seed, LEVELS[job.level]), need = chain(p), b = bench(job, stage, done, `vault b-${face}`, { cupboard: 'Stack a set that can bring everything back: the newest full copy at the bottom, then each night after it. Then turn the key.', train: 'Couple a train that can bring everything back: first the newest full copy, then each night after it. Then turn the key.', calendar: 'Fill the empty days: the newest full copy first, then the changes of each night after it. Then turn the key.' }[face]); let placed = 0, misses = 0, pulled = false;
  const copies = p.map((c, i) => h('button', { class: 'o-copy', 'data-busy': c.busy, 'data-full': c.full, onclick: () => { if (!pulled) stow(i); } }, h('i', { class: 'o-lamp' }), h('b', {}, c.full ? 'Full copy' : 'Changes'), h('span', {}, night(c.ago)), h('span', { class: 'sr' }, c.busy ? 'The lamp is blinking, it is still being written.' : '')));
  const slots = need.map((c, i) => h('div', { class: 'o-slot' }, h('span', {}, i === 0 ? 'Full copy' : face === 'calendar' ? night(c.ago) : 'Next night'))), door = h('div', { class: 'o-door' }), turnKey = h('button', { class: 'o-key', disabled: true, 'aria-label': 'Turn the key', onclick: () => lock() }, draw('-20 -20 40 40', '<circle r="17"/><path d="M-3-12h6l2 24h-10z"/>')), cup = h('div', { class: 'o-cup' }, h('div', { class: 'o-stack' }, ...slots), door, turnKey); b.root.append(h('div', { class: 'o-room' }, h('div', { class: 'o-rack' }, ...copies), cup)); slots[0].classList.add('due');
  p.forEach((c, i) => { if (c.busy) b.first(() => b.after(job.calm ? 1500 : 3500, () => { c.busy = false; copies[i].removeAttribute('data-busy'); copies[i].lastElementChild!.textContent = ''; job.sound.tap(); })); });
  const no = (i: number, text: string) => { misses++; job.sound.bad(); shake(b, copies[i]); b.say(text); if (misses % 3 === 0) b.after(900, () => b.stuck()); };
  const stow = (i: number) => {
    if (b.over || placed >= need.length) return; const c = p[i], want = need[placed];
    if (c.busy) { shake(b, copies[i]); b.say('Its lamp is blinking, so it is still being written. It takes a moment more.'); return; }
    if (c !== want) return no(i, placed === 0 ? (c.full ? 'There is a newer full copy.' : 'Changes alone bring nothing back. Start with a full copy.') : c.ago > want.ago ? 'That one is older than the full copy below.' : 'A night is missing in between. Put the older one in first.');
    copies[i].classList.add('gone'); const at = slots[placed]; at.replaceChildren(h('b', {}, c.full ? 'Full copy' : 'Changes'), h('span', {}, night(c.ago))); at.classList.remove('due'); at.classList.add('full'); placed++; job.sound.tap(); b.progress();
    if (placed < need.length) { slots[placed].classList.add('due'); b.say('Good. Now the night right after it.'); const nextOne = copies.find((x) => !x.classList.contains('gone')); nextOne?.focus({ preventScroll: true }); return; }
    cup.classList.add('shut'); turnKey.disabled = false; b.say('The set is complete. Turn the key.'); turnKey.focus({ preventScroll: true });
  };
  const lock = () => { if (b.over || placed < need.length) return; cup.classList.add('locked'); b.end(b.grade(lockupSkill(misses)), misses ? 'The set is safe, after a few wrong grabs. In a real emergency a clear label on every copy saves an hour of guessing.' : 'A full copy and every night after it, out of reach of any network. Nobody can delete what they cannot touch.', 700); };
  copies.forEach((el, i) => drag(b, el, { down() { pulled = false; el.classList.add('held'); }, move(q) { if (!q.moved) return; pulled = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; const x = cup.getBoundingClientRect(); cup.classList.toggle('near', q.x > x.left - 20 && q.x < x.right + 20 && q.y > x.top - 20 && q.y < x.bottom + 20); }, up(q) { el.classList.remove('held'); el.style.transform = ''; const hit = cup.classList.contains('near'); cup.classList.remove('near'); if (q.moved && hit) stow(i); b.after(30, () => { pulled = false; }); } }));
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], live = copies.filter((x) => !x.classList.contains('gone')), at = live.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); live[(at + d + live.length) % live.length].focus(); });
  b.help(() => (placed >= need.length ? { say: 'The set is complete. Turn the key.', ring: turnKey } : { say: placed ? 'Look at the number of nights. Take the one that is one night newer.' : 'A full copy can stand alone. Of the full ones, take the newest.', ring: slots[placed] }), () => (placed >= need.length ? { say: 'Press the key.', ring: turnKey } : { say: 'This one comes next.', ring: copies[p.indexOf(need[placed])] }));
  guide(b, b.root, face === 'cupboard' ? [24, 34] : [20, 74], face === 'cupboard' ? [76, 74] : [20, 34]); copies[0].focus({ preventScroll: true }); return { stop: b.stop };
}

export const vault: Tool = {
  id: 'vault', name: 'Vault', what: 'Proves that a backup really opens, or carries one where no network can reach it.', side: 'defender', icon: 'M3 4h14v12H3zM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 7V5.5M13 10h1.5M5 16v1.5M15 16v1.5',
  fits: covers(['check-backups', 'lock-backups'], /^(check|lock)-backups/),
  open: (job, stage, done) => (job.move.family === 'lock-backups' || /^lock/.test(job.move.id) ? lockup : check)(job, stage, done),
};
