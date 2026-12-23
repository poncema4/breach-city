import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, shake } from './parts';

/** The vault: wind a copy through the reader to prove that it opens, or carry one full copy out of everyone's reach. */

export const BLOCKS = [18, 22, 26], LIMIT = [6, 5.4, 4.8];
/** Marks what the reader saw between two positions. Too fast, and it leaves gaps. Going back over a gap fills it. */
export function wind(read: boolean[], from: number, to: number, speed: number, limit: number): void { if (speed > limit) return; for (let i = Math.max(0, Math.floor(Math.min(from, to))); i < Math.max(from, to) && i < read.length; i++) read[i] = true; }
export const checkSkill = (read: boolean[]) => clamp(1 - (read.filter((x) => !x).length / read.length) * 1.6, 0.08);

export interface Copy { ago: number; full: boolean; busy: boolean }
/** Copies in a rack. The set that can bring everything back is the newest full copy and every night of changes after it. */
export function rack(seed: number, level: 0 | 1 | 2): Copy[] {
  const r = dice(seed), base = [2, 3, 3][level], list: Copy[] = Array.from({ length: base }, (_, i) => ({ ago: i + 1, full: i === base - 1, busy: level > 0 && i === 0 && r() < 0.5 }));
  list.push({ ago: base + 1 + Math.floor(r() * 3), full: true, busy: false }); if (level === 2) list.push({ ago: base + 5, full: false, busy: false }); return shuffle(list, r);
}
export const chain = (c: Copy[]): Copy[] => { const base = c.filter((x) => x.full).sort((a, b) => a.ago - b.ago)[0]; return c.filter((x) => x.ago <= base.ago).sort((a, b) => b.ago - a.ago); };
export const lockupSkill = (misses: number) => clamp(1 - misses * 0.22, 0.12);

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
  guide(b, crank, [50, 50], 'turn'); put(); crank.focus({ preventScroll: true }); return { stop: b.stop };
}

const night = (n: number) => (n === 1 ? 'Last night' : `${n} nights ago`);
function lockup(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const p = rack(job.seed, LEVELS[job.level]), need = chain(p), b = bench(job, stage, done, 'vault', 'Stack a set that can bring everything back. The newest full copy goes at the bottom, then each night after it.'); let placed = 0, misses = 0, pulled = false;
  const copies = p.map((c, i) => h('button', { class: 'o-copy', 'data-busy': c.busy, 'data-full': c.full, onclick: () => { if (!pulled) stow(i); } }, h('i', { class: 'o-lamp' }), h('b', {}, c.full ? 'Full copy' : 'Changes'), h('span', {}, night(c.ago)), h('span', { class: 'sr' }, c.busy ? 'The lamp is blinking, it is still being written.' : '')));
  const slots = need.map((_, i) => h('div', { class: 'o-slot' }, h('span', {}, i === 0 ? 'Full copy' : 'Next night'))), door = h('div', { class: 'o-door' }), turn = h('button', { class: 'o-key', disabled: true, 'aria-label': 'Turn the key', onclick: () => lock() }, draw('-20 -20 40 40', '<circle r="17"/><path d="M-3-12h6l2 24h-10z"/>')), cup = h('div', { class: 'o-cup' }, h('div', { class: 'o-stack' }, ...slots), door, turn); b.root.append(h('div', { class: 'o-room' }, h('div', { class: 'o-rack' }, ...copies), cup)); slots[0].classList.add('next');
  p.forEach((c, i) => { if (c.busy) b.first(() => b.after(job.calm ? 1500 : 3500, () => { c.busy = false; copies[i].removeAttribute('data-busy'); copies[i].lastElementChild!.textContent = ''; job.sound.tap(); })); });
  const no = (i: number, text: string) => { misses++; job.sound.bad(); shake(b, copies[i]); b.say(text); };
  const stow = (i: number) => {
    if (b.over || placed >= need.length) return; const c = p[i], want = need[placed];
    if (c.busy) return no(i, 'Its lamp is blinking, so it is still being written. Wait until it is steady.');
    if (c !== want) return no(i, placed === 0 ? (c.full ? 'There is a newer full copy.' : 'Changes alone bring nothing back. Start with a full copy.') : c.ago > want.ago ? 'That one is older than the full copy below.' : 'A night is missing in between. Put the older one in first.');
    copies[i].classList.add('gone'); const at = slots[placed]; at.replaceChildren(h('b', {}, c.full ? 'Full copy' : 'Changes'), h('span', {}, night(c.ago))); at.classList.remove('next'); at.classList.add('full'); placed++; job.sound.tap();
    if (placed < need.length) { slots[placed].classList.add('next'); b.say('Good. Now the night right after it.'); const nextOne = copies.find((x) => !x.classList.contains('gone')); nextOne?.focus({ preventScroll: true }); return; }
    cup.classList.add('shut'); turn.disabled = false; b.say('The set is complete. Turn the key.'); turn.focus({ preventScroll: true });
  };
  const lock = () => { if (b.over || placed < need.length) return; cup.classList.add('locked'); b.end(lockupSkill(misses), misses ? 'The set is safe, after a few wrong grabs. In a real emergency a clear label on every copy saves an hour of guessing.' : 'A full copy and every night after it, out of reach of any network. Nobody can delete what they cannot touch.', 700); };
  copies.forEach((el, i) => drag(b, el, { down() { pulled = false; el.classList.add('held'); }, move(q) { if (!q.moved) return; pulled = true; el.style.transform = `translate(${q.dx}px, ${q.dy}px)`; const x = cup.getBoundingClientRect(); cup.classList.toggle('near', q.x > x.left - 20 && q.x < x.right + 20 && q.y > x.top - 20 && q.y < x.bottom + 20); }, up(q) { el.classList.remove('held'); el.style.transform = ''; const hit = cup.classList.contains('near'); cup.classList.remove('near'); if (q.moved && hit) stow(i); b.after(30, () => { pulled = false; }); } }));
  b.on(b.root, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], live = copies.filter((x) => !x.classList.contains('gone')), at = live.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); live[(at + d + live.length) % live.length].focus(); });
  guide(b, b.root, [24, 34], [76, 74]); copies[0].focus({ preventScroll: true }); return { stop: b.stop };
}

export const vault: Tool = {
  id: 'vault', name: 'Vault', what: 'Proves that a backup really opens, or carries one where no network can reach it.', side: 'defender', icon: 'M3 4h14v12H3zM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 7V5.5M13 10h1.5M5 16v1.5M15 16v1.5',
  fits: covers(['check-backups', 'lock-backups'], /^(check|lock)-backups/),
  open: (job, stage, done) => (job.move.family === 'lock-backups' || /^lock/.test(job.move.id) ? lockup : check)(job, stage, done),
};
