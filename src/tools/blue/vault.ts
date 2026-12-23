import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, clamp, covers, drag, draw, LEVELS, shake } from './parts';

/** The vault: wind a copy through the reader to prove that it opens, or carry one full copy out of everyone's reach. */

export const BLOCKS = [18, 22, 26], LIMIT = [6, 5.4, 4.8];
/** Marks what the reader saw between two positions. Too fast, and it leaves gaps. Going back over a gap fills it. */
export function wind(read: boolean[], from: number, to: number, speed: number, limit: number): void { if (speed > limit) return; for (let i = Math.max(0, Math.floor(Math.min(from, to))); i < Math.max(from, to) && i < read.length; i++) read[i] = true; }
export const checkSkill = (read: boolean[]) => clamp(1 - (read.filter((x) => !x).length / read.length) * 1.6, 0.08);

export interface Copy { ago: number; full: boolean; busy: boolean }
export function rack(seed: number, level: 0 | 1 | 2): Copy[] {
  const r = dice(seed), n = [3, 4, 4][level], full = 1 + Math.floor(r() * (n - 1)), busyFull = level > 0 && r() < 0.4, list = Array.from({ length: n }, (_, i): Copy => ({ ago: i + 1, full: i === (busyFull ? 0 : full) || (i > full && r() < 0.6), busy: false }));
  if (busyFull) list[0].busy = true; return shuffle(list, r);
}
export const bestCopy = (c: Copy[]) => c.filter((x) => x.full).sort((a, b) => a.ago - b.ago)[0];
export const lockupSkill = (c: Copy[], x: Copy, busy: boolean) => (busy ? 0.3 : !x.full ? 0.2 : clamp(1 - (x.ago - bestCopy(c).ago) * 0.18, 0.5));

function check(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const lv = LEVELS[job.level], n = BLOCKS[lv], limit = job.calm ? Infinity : LIMIT[lv], read = Array<boolean>(n).fill(false), b = bench(job, stage, done, 'crank', job.calm ? 'Turn the crank to wind the whole copy through the reader.' : 'Turn the crank and wind the whole copy through the reader. Too fast leaves gaps.');
  const cells = read.map(() => h('i')), tape = h('div', { class: 'v-tape', role: 'img', 'aria-label': 'The copy' }, ...cells), head = h('u'); tape.append(head); const speedo = gauge('Speed', 0.7), count = h('p', { class: 'v-count', role: 'status' }), end = h('button', { class: 'k-key', disabled: true, onclick: () => finish() }, 'Good enough');
  const crank = h('div', { class: 'v-crank', tabindex: '0', role: 'slider', 'aria-label': 'Crank. Hold right to wind on, left to wind back.', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': 0 }, draw('-80 -80 160 160', '<circle class="v-rim" r="70"/><circle class="v-hub" r="16"/><path class="v-arm" d="M-7 0-9-52a9 9 0 0 1 18 0L7 0z"/><circle class="v-knob" cy="-52" r="21"/>'));
  b.root.append(tape, h('div', { class: 'v-mid' }, crank, h('div', { class: 'v-side' }, !job.calm && speedo.el, count, end))); let pos = 0, target = 0, last = 0, speed = 0, key = 0, push = 0, ended = false, warned = 0;
  const put = () => { crank.firstElementChild!.setAttribute('style', `transform:rotate(${pos * 90}deg)`); head.style.left = `${(pos / n) * 100}%`; cells.forEach((c, i) => { c.classList.toggle('on', read[i]); c.classList.toggle('gap', !read[i] && i < pos - 0.6); }); const k = read.filter(Boolean).length; count.textContent = `${k} of ${n} parts opened`; crank.setAttribute('aria-valuenow', String(k)); };
  const finish = () => { if (b.over) return; const miss = read.filter((x) => !x).length; b.end(checkSkill(read), miss ? `${miss} of ${n} parts were never opened. A copy can be broken for months before anyone notices, and it is always the worst day to find out.` : 'You opened every part instead of trusting the label. A backup is only a backup once somebody has restored it.', 700); };
  let angle = 0; const angleAt = (x: number, y: number) => { const q = crank.getBoundingClientRect(); return Math.atan2(y - q.top - q.height / 2, x - q.left - q.width / 2) / (Math.PI / 2); };
  drag(b, crank, { down(q) { angle = angleAt(q.x, q.y); target = pos; }, move(q) { const a = angleAt(q.x, q.y); let d = a - angle; if (d > 2) d -= 4; if (d < -2) d += 4; angle = a; target = clamp(target + d, 0, n); } });
  b.on(crank, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); key = d; } }); b.on(crank, 'keyup', () => { key = 0; }); b.on(crank, 'blur', () => { key = 0; });
  b.frames((dt) => {
    if (b.over) return; push += ((key ? (job.calm ? key * 5 : key * 9) : 0) - push) * Math.min(1, dt * (key ? 1.6 : 5)); if (Math.abs(push) > 0.15) target = clamp(target + push * dt, 0, n);
    const from = pos; pos += (target - pos) * Math.min(1, dt * 18); if (Math.abs(target - pos) < 0.02) pos = target; const now = Math.abs(pos - from) / Math.max(dt, 0.001); speed += (now - speed) * Math.min(1, dt * 7);
    wind(read, from, pos, speed, limit); if (pos >= n - 0.02) read[n - 1] ||= speed <= limit; speedo.set((speed / (Number.isFinite(limit) ? limit : 10)) * 0.7);
    if (speed > limit && performance.now() - warned > 1500) { warned = performance.now(); job.sound.bad(); b.say('Too fast. The reader skips, so wind back over the gaps.'); } if (Math.floor(pos) !== last) { last = Math.floor(pos); if (speed <= limit) job.sound.tap(); }
    if (pos >= n - 0.05 && !ended) { ended = true; end.disabled = false; if (read.some((x) => !x)) b.say('The end of the copy. Wind back over the gaps, or leave it at that.'); } put(); if (ended && read.every(Boolean)) finish();
  });
  put(); crank.focus({ preventScroll: true }); return { stop: b.stop };
}

function lockup(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const p = rack(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'vault', 'Carry the newest full copy into the cupboard. Never pull one while its lamp is blinking.');
  const copies = p.map((c, i) => h('button', { class: 'o-copy', 'data-busy': c.busy, onclick: () => { if (!pulled) store(i); } }, h('i', { class: 'o-lamp' }), h('b', {}, c.full ? 'Full copy' : 'Changes only'), h('span', {}, c.ago === 1 ? 'Last night' : `${c.ago} nights ago`), h('span', { class: 'sr' }, c.busy ? 'The lamp is blinking, it is still being written.' : 'The lamp is steady.'))); let pulled = false, inside = -1, wasBusy = false;
  const door = h('div', { class: 'o-door' }), slot = h('div', { class: 'o-slot' }, h('span', {}, 'No network in here')), turn = h('button', { class: 'o-key', disabled: true, 'aria-label': 'Turn the key', onclick: () => lock() }, draw('-20 -20 40 40', '<circle r="17"/><path d="M-3-12h6l2 24h-10z"/>')), cup = h('div', { class: 'o-cup' }, slot, door, turn); b.root.append(h('div', { class: 'o-room' }, h('div', { class: 'o-rack' }, ...copies), cup));
  p.forEach((c, i) => { if (c.busy) b.after(job.calm ? 1500 : 4200, () => { if (inside === i) return; c.busy = false; copies[i].removeAttribute('data-busy'); copies[i].lastElementChild!.textContent = 'The lamp is steady.'; job.sound.tap(); }); });
  const store = (i: number) => { if (b.over || inside >= 0) return; inside = i; wasBusy = p[i].busy; copies[i].style.transform = ''; copies[i].classList.add('gone'); slot.replaceChildren(h('b', {}, p[i].full ? 'Full copy' : 'Changes only'), h('span', {}, p[i].ago === 1 ? 'Last night' : `${p[i].ago} nights ago`)); slot.classList.add('full'); cup.classList.remove('near'); if (wasBusy) { shake(b, cup); job.sound.bad(); } else job.sound.tap(); cup.classList.add('shut'); turn.disabled = false; b.say('Now turn the key.'); turn.focus({ preventScroll: true }); };
  const lock = () => {
    if (b.over || inside < 0) return; cup.classList.add('locked'); const c = p[inside], s = lockupSkill(p, c, wasBusy), best = bestCopy(p);
    b.end(s, wasBusy ? 'You pulled it out while it was still being written, so it may never open. Waiting for the lamp costs seconds and saves the copy.' : !c.full ? 'This one holds only the changes of a single night. Without a full copy under it, there is nothing to rebuild from.' : c.ago > best.ago ? 'A full copy is safe in the cupboard. There was a newer one, so a few more days of work could have been saved.' : 'The newest full copy is out of reach of every network. Nobody can delete what they cannot touch.', 700);
  };
  copies.forEach((el, i) => drag(b, el, { down() { pulled = false; el.classList.add('held'); }, move(q) { if (!q.moved || inside >= 0) return; pulled = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; const x = cup.getBoundingClientRect(); cup.classList.toggle('near', q.x > x.left - 20 && q.x < x.right + 20 && q.y > x.top - 20 && q.y < x.bottom + 20); }, up(q) { el.classList.remove('held'); el.style.transform = ''; if (q.moved && cup.classList.contains('near')) store(i); b.after(30, () => { pulled = false; }); } }));
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], at = copies.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); copies[(at + d + copies.length) % copies.length].focus(); });
  copies[0].focus({ preventScroll: true }); return { stop: b.stop };
}

export const vault: Tool = {
  id: 'vault', name: 'Vault', what: 'Proves that a backup really opens, or carries one where no network can reach it.', side: 'defender', icon: 'M3 4h14v12H3zM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 7V5.5M13 10h1.5M5 16v1.5M15 16v1.5',
  fits: covers(['check-backups', 'lock-backups'], /^(check|lock)-backups/),
  open: (job, stage, done) => (job.move.family === 'lock-backups' || /^lock/.test(job.move.id) ? lockup : check)(job, stage, done),
};
