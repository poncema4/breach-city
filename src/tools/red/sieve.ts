import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, INK, MONO, rank, stopper, surface, type Open, type Tool } from './shared';

/** Pieces of memory fall past. Slide the sieve under the ones that are worth keeping and let the rest go by. */

export interface Bit { text: string; good: boolean; old: boolean; x: number; lands: number; done?: 'in' | 'gone' }
export interface Stream { bits: Bit[]; x: number; width: number; fall: number; time: number; caught: number; junk: number; total: number }
const PEOPLE = ['nadia', 'tom', 'helpdesk', 'admin', 'jonas', 'backup', 'maya', 'night-desk', 'printer', 'scanner'];
const NOISE = ['weather 12\u00b0', 'print page 4', 'lunch 12:30', 'screen saver', 'volume 40%', 'nadia online', 'battery 81%', 'tom: hello', 'draft saved', 'song paused', 'clock 14:05', 'update later', 'admin room 3', 'helpdesk: hi'];
const CHAT = ['new phone steps', 'who approves', 'night number', 'badge questions', 'backup contact', 'desk hours', 'ticket form', 'call-back rule'], FILES = ['customer list', 'price deals', 'pay slips', 'contracts', 'passport scans', 'truck routes', 'tax papers', 'bank details'], CLUTTER = ['lunch menu', 'old logo', 'party photos', 'fonts', 'empty folder', 'funny cats', 'test page', 'manual, 2009', 'wallpaper', 'radio list', 'coffee fund', 'map of toilets'];

export function makeStream(seed: number, level: 0 | 1 | 2, files: boolean | 'chat' = false, calm = false): Stream {
  const r = dice(seed), good = [5, 6, 7][level] - (calm ? 1 : 0), bad = [5, 7, 10][level] - (calm ? 2 : 0), old = files ? 0 : [0, 1, 2][level], yes = shuffle(files === 'chat' ? CHAT : files ? FILES : PEOPLE, r), no = shuffle(files ? CLUTTER : NOISE, r), gap = [1.35, 1.2, 1.02][level], fall = [3.6, 3.1, 2.6][level];
  const kinds = shuffle([...Array(good).fill(0), ...Array(bad).fill(1), ...Array(old).fill(2)] as number[], r); let g = 0, b = 0, x = 0.5, t = fall + 0.4;
  const bits = kinds.map((k): Bit => { const step = 0.28 + r() * 0.42; x = x + step > 1 || (x - step >= 0 && r() < 0.5) ? x - step : x + step; const q = { text: k === 1 ? no[b++ % no.length] : files ? yes[g++ % yes.length] : `${yes[g++ % yes.length]} \u2022\u2022\u2022\u2022\u2022`, good: k === 0, old: k === 2, x: clamp(x), lands: t }; t += gap * (0.92 + r() * 0.2); return q; });
  return { bits, x: 0.5, width: [0.3, 0.26, 0.22][level], fall, time: 0, caught: 0, junk: 0, total: good };
}
export const holds = (s: Stream, b: Bit) => Math.abs(b.x - s.x) <= s.width / 2 + 0.06;
export function settle(s: Stream, b: Bit): 'good' | 'junk' | 'gone' { const inside = holds(s, b); b.done = inside ? 'in' : 'gone'; if (inside && b.good) { s.caught++; return 'good'; } if (inside) { s.junk++; return 'junk'; } return 'gone'; }
export function flow(s: Stream, dt: number): (Bit & { how: 'good' | 'junk' | 'gone' })[] { s.time += dt; return s.bits.filter((b) => !b.done && b.lands <= s.time).map((b) => ({ ...b, how: settle(s, b) })); }
export const streamSkill = (s: Stream) => clamp(s.caught / s.total - s.junk * 0.13);
export const spent = (s: Stream) => s.bits.every((b) => b.done);

const open: Open = (job, stage, done) => {
  const chat = kindOf(job.move) === 'chat', list = kindOf(job.move) === 'list', files = chat ? 'chat' as const : list || family(job.move) === 'pack-data', calm = job.calm, s = makeStream(job.seed, rank(job.level), files, calm), b = bench('sieve', job, stage, done, chat ? 'Catch the lines about lost phones and the help desk.' : list ? 'Catch the folders that matter. Let the boring ones go.' : files ? 'Catch what is worth money. Let the clutter go.' : 'Catch the logins: a name with a hidden password.'), { life } = b, box = h('div', { class: 'r-stream', tabindex: 0, role: 'group', 'aria-label': calm ? 'Stream. Arrow keys move the sieve. Space lets the next piece drop.' : 'Stream. Arrow keys move the sieve.' }), heard = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const meter = gauge(chat || list ? 'Time wasted' : files ? 'Bulky bundle' : 'Guard program', 0.5), score = h('p', { class: 'r-count' }), drop = calm && h('button', { class: 'k-key', type: 'button', onclick: () => release() }, 'Let it drop'); b.root.append(h('div', { class: 'r-work' }, box), h('div', { class: 'r-foot' }, meter.el, score, drop), heard); const c = surface(life, box), sparks: { x: number; t: number; good: boolean; text: string }[] = []; let falling = -1, shown = -1;
  const half = () => Math.min(82, c.w * 0.26), X = (v: number) => half() + v * (c.w - half() * 2), move = (px: number) => { s.x = clamp((px - half()) / Math.max(1, c.w - half() * 2)); }; drag(life, box, { start: (p) => move(p.x), move: (p) => move(p.x) }); if (matchMedia('(hover: hover)').matches) life.on<PointerEvent>(box, 'pointermove', (e) => { if (e.pointerType === 'mouse' && !life.over) move(e.clientX - box.getBoundingClientRect().left); });
  const keys = holdKeys(life, box, ['ArrowLeft', 'ArrowRight', 'Space'], (k) => { if (k === 'Space') release(); }); box.focus({ preventScroll: true });
  const tally = () => { score.replaceChildren(h('b', {}, `${s.caught}`), ` of ${s.total}`); meter.set(s.junk * 0.2); }; tally();
  const mark = (q: Bit, how: string) => { if (how === 'good') job.sound.good(); if (how === 'junk') { job.sound.bad(); b.say(q.old ? 'Crossed out means it stopped working.' : chat || list ? 'Not useful. That only costs time.' : files ? 'That only makes the bundle bigger.' : 'Not a login. Every wrong grab makes noise.'); } if (how !== 'gone') sparks.push({ x: q.x, t: 0, good: how === 'good', text: how === 'good' ? 'Got it' : 'Junk' }); tally(); if (spent(s)) end(); };
  function release() { if (calm && falling < 0 && !life.over) falling = 0; }
  const end = () => { const k = streamSkill(s); b.end(k, chat ? (k > 0.75 ? 'You now know how the help desk checks people, and work instructions in an open chat are a gift to a thief.' : 'You missed much of how they work, and a chat that only the right people can read keeps it that way.') : list ? (k > 0.75 ? 'You picked out what matters, and files that were deleted after use could never have been on this list.' : 'You waded through clutter, and a gateway that keeps few old files gives an intruder little to read.') : files ? (k > 0.75 ? 'You took only what hurts to lose, and a small bundle is much harder to notice than a whole disk.' : s.junk > 1 ? 'You packed a lot of clutter, and one big new file in an odd place is something defenders can look for.' : 'Several valuable papers slipped by, and data that is stored in fewer places is harder to steal.') : k > 0.75 ? 'You caught logins that the computer still remembered, and that is why a powerful login should never touch an everyday laptop.' : s.junk > 1 ? 'You grabbed at everything, and programs that dig through memory like that are what laptop guards watch for.' : 'Many logins slipped away, and a computer that remembers fewer of them leaves less to steal.'); };
  life.tick((dt) => {
    const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'); if (!life.over && kx) s.x = clamp(s.x + kx * dt * 1.15);
    if (!life.over) { if (calm) { const q = s.bits.find((x) => !x.done); if (q) { const i = s.bits.indexOf(q); if (i !== shown) { shown = i; heard.textContent = `${q.text}${q.old ? ', crossed out' : ''}. ${q.x < 0.35 ? 'Left' : q.x > 0.65 ? 'Right' : 'Middle'}.`; } if (falling >= 0 && (falling += dt * 1.6) >= 1) { falling = -1; mark(q, settle(s, q)); } } } else for (const q of flow(s, dt)) mark(q, q.how); }
    for (const k of sparks) k.t += dt; draw();
  });
  function draw() {
    const { g, w, h: H } = c, floor = H - 32; g.fillStyle = INK.glass; g.fillRect(0, 0, w, H); g.fillStyle = INK.grid; for (let y = 10; y < H; y += 18) g.fillRect(0, y, w, 1);
    g.font = `600 ${c.w > 460 ? 16 : 14}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const next = s.bits.find((q) => !q.done);
    for (const q of s.bits) { if (q.done || (calm && q !== next)) continue; const p = calm ? 0.42 + Math.max(0, falling) * 0.58 : 1 - (q.lands - s.time) / s.fall; if (p < -0.1) continue; const x = X(q.x), y = p * (floor - 14), tw = g.measureText(q.text).width, bw = tw + 22; g.fillStyle = '#12303a'; g.strokeStyle = '#3f7280'; g.lineWidth = 1; g.beginPath(); g.roundRect(clamp(x - bw / 2, 2, w - bw - 2), y - 15, bw, 30, 6); g.fill(); g.stroke(); const cx = clamp(x, bw / 2 + 2, w - bw / 2 - 2); g.fillStyle = q.old ? '#86a5a5' : '#dff2ea'; g.fillText(q.text, cx, y + 1); if (q.old) { g.fillStyle = INK.red; g.fillRect(cx - tw / 2, y, tw, 2); } }
    const x = X(s.x), r = (s.width / 2) * (c.w - half() * 2) + 6; g.strokeStyle = INK.brassDark; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, floor - 6); g.quadraticCurveTo(x, floor - 6 + r * 0.55, x + r, floor - 6); g.stroke(); g.strokeStyle = INK.brass; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#d9c08e'; g.lineWidth = 1; g.beginPath(); for (let k = -0.8; k < 0.9; k += 0.2) { g.moveTo(x + r * k, floor - 4); g.lineTo(x + r * k * 0.8, floor - 6 + r * 0.26 * (1 - k * k)); } g.stroke(); g.lineCap = 'butt';
    for (const k of sparks) if (k.t < 0.8) { g.globalAlpha = 1 - k.t / 0.8; g.fillStyle = k.good ? '#74e2bd' : INK.red; g.fillText(k.text, X(k.x), floor - 24 - (calm ? 0 : k.t * 26)); g.globalAlpha = 1; }
  }
  return stopper(b);
};
export const sieve: Tool = { id: 'sieve', name: 'Memory sieve', what: 'Catches what is valuable while everything else streams past.', side: 'attacker', icon: 'M3 8.5h14a7 7 0 0 1-14 0zM7 11v.01M10 12v.01M13 11v.01M6 3v2M10 2.5v3M14 3v2', fits: (m) => redTool(m) === 'sieve', open };
