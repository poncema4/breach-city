import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { cover, film, strip } from './art';
import { family, kindOf, redTool } from './match';
import { bench, cap, clamp, drag, holdKeys, INK, MONO, rank, short, stopper, surface, variant, type Open, type Tool } from './shared';

/**
 * Pieces of memory go past. Take the ones that are worth keeping and let the rest go by.
 * Three machines: a sieve you slide under falling pieces, a belt with a claw that you close at the right moment, and a pool where they surface and sink.
 */

export const KINDS = ['fall', 'belt', 'pool'] as const;
export type Kind = (typeof KINDS)[number];
export interface Bit { text: string; good: boolean; old: boolean; x: number; lands: number; slot: number; done?: 'in' | 'gone' }
export interface Stream { kind: Kind; bits: Bit[]; x: number; width: number; fall: number; time: number; caught: number; junk: number; total: number; grip: number; stay: number; /** On guided a missed piece comes around again. */ again: number; gap: number }
export const SLOTS = 6;
const PEOPLE = ['nadia', 'tom', 'helpdesk', 'admin', 'jonas', 'backup', 'maya', 'night-desk', 'printer', 'scanner'];
const NOISE = ['weather 12\u00b0', 'print page 4', 'lunch 12:30', 'screen saver', 'volume 40%', 'nadia online', 'battery 81%', 'tom: hello', 'draft saved', 'song paused', 'clock 14:05', 'update later', 'admin room 3', 'helpdesk: hi'];
const CHAT = ['new phone steps', 'who approves', 'night number', 'badge questions', 'backup contact', 'desk hours', 'ticket form', 'call-back rule'], FILES = ['customer list', 'price deals', 'pay slips', 'contracts', 'passport scans', 'truck routes', 'tax papers', 'bank details'], CLUTTER = ['lunch menu', 'old logo', 'party photos', 'fonts', 'empty folder', 'funny cats', 'test page', 'manual, 2009', 'wallpaper', 'radio list', 'coffee fund', 'map of toilets'];

export function makeStream(seed: number, level: 0 | 1 | 2, files: boolean | 'chat' = false, calm = false, real: string[] = [], kind: Kind = 'fall'): Stream {
  const r = dice(seed), good = [5, 6, 7][level] - (calm ? 1 : 0), bad = [4, 6, 8][level] - (calm ? 1 : 0), old = files ? 0 : [0, 1, 2][level], yes = real.length ? real : shuffle(files === 'chat' ? CHAT : files ? FILES : PEOPLE, r), no = shuffle(files ? CLUTTER : NOISE, r), gap = [1.5, 1.3, 1.12][level] * (kind === 'belt' ? 1.9 : 1), fall = [4, 3.5, 3][level];
  const kinds = shuffle([...Array(good).fill(0), ...Array(bad).fill(1), ...Array(old).fill(2)] as number[], r); let g = 0, b = 0, x = 0.5, t = fall + 0.6;
  // One after the other, never two at the same moment and never further apart than a hand can move in time.
  const bits = kinds.map((k, i): Bit => { const step = 0.25 + r() * 0.35; x = x + step > 1 || (x - step >= 0 && r() < 0.5) ? x - step : x + step; const q = { text: k === 1 ? no[b++ % no.length] : files ? yes[g++ % yes.length] : `${yes[g++ % yes.length]} \u2022\u2022\u2022\u2022\u2022`, good: k === 0, old: k === 2, x: clamp(x), lands: t, slot: i % SLOTS }; t += gap * (0.95 + r() * 0.15); return q; });
  return { kind, bits, x: 0.5, width: [0.32, 0.29, 0.26][level], fall, time: 0, caught: 0, junk: 0, total: good, grip: [0.8, 0.68, 0.58][level], stay: gap * (SLOTS - 1), again: level === 0 ? 2 : 0, gap };
}
export const holds = (s: Stream, b: Bit) => Math.abs(b.x - s.x) <= s.width / 2 + 0.06;
export type How = 'good' | 'junk' | 'gone';
export function take(s: Stream, b: Bit, inside: boolean): How { b.done = inside ? 'in' : 'gone'; if (inside && b.good) { s.caught++; return 'good'; } if (inside) { s.junk++; return 'junk'; } if (b.good && s.again > 0) { const end = Math.max(...s.bits.map((q) => q.lands), s.time + s.fall), n = s.bits.length; s.bits.push({ ...b, done: undefined, lands: end + s.gap, slot: n % SLOTS }); } return 'gone'; }
export const settle = (s: Stream, b: Bit): How => take(s, b, s.kind === 'fall' && holds(s, b));
/** Lets time pass. Returns what just went by, or what fell into the sieve. */
export function flow(s: Stream, dt: number): (Bit & { how: How })[] { s.time += dt; const late = s.kind === 'belt' ? s.grip : 0; if (s.again > 0 && s.bits.length > 40) s.again = 0; return s.bits.filter((b) => !b.done && b.lands + late <= s.time).map((b) => ({ ...b, how: settle(s, b) })); }
/** The piece under the claw right now, if there is one. */
export const under = (s: Stream) => s.bits.find((b) => !b.done && Math.abs(b.lands - s.time) <= s.grip);
/** The pieces that float on the pool right now. */
export const afloat = (s: Stream) => s.bits.filter((b) => !b.done && s.time >= b.lands - s.stay);
export const streamSkill = (s: Stream) => clamp(s.caught / s.total - s.junk * 0.12);
export const spent = (s: Stream) => s.caught >= s.total || s.bits.every((b) => b.done);

const open: Open = (job, stage, done) => {
  const kind = variant('sieve', job.seed, KINDS), chat = kindOf(job.move) === 'chat', list = kindOf(job.move) === 'list', files = chat ? 'chat' as const : list || family(job.move) === 'pack-data', calm = job.calm, there = family(job.move) === 'take-passwords' && job.evidence?.kind === 'account' ? job.evidence.lines.filter((l) => l.who) : [], tag = (w: string) => short(w).replace(/ (login|password)\b/, '').replace('administrator', 'admin').replace("worker's", 'worker').replace('Password programs use', 'Programs').toLowerCase(), s = makeStream(job.seed, rank(job.level), files, calm, there.map((l) => tag(l.who!)), kind);
  const what = chat ? 'lines about phones and the help desk' : list ? 'folders that matter' : files ? 'papers worth money' : 'logins (a name and dots)', how = kind === 'fall' ? `Slide the sieve under all ${s.total} ${what}.` : kind === 'belt' ? `Take all ${s.total} ${what}: close the claw while one is in the frame.` : `Press all ${s.total} ${what} before they sink.`, b = bench('sieve', job, stage, done, `${how} Let the rest go by.`, 'Press to start'), { life } = b;
  const box = h('div', { class: `r-stream k-${kind}`, tabindex: kind === 'pool' ? -1 : 0, role: 'group', 'aria-label': kind === 'fall' ? `Stream. Left and right arrows move the sieve.${calm ? ' Space lets the next piece drop.' : ''}` : kind === 'belt' ? 'Belt. Space closes the claw.' : 'Pool. Press a piece to take it.' }), heard = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const meter = gauge(chat || list ? 'Time wasted' : files ? 'Bulky bundle' : 'Guard', 0.5), score = h('p', { class: 'r-count' }), act = kind === 'belt' ? h('button', { class: 'k-key r-go', type: 'button' }, 'Close the claw') : calm && kind === 'fall' ? h('button', { class: 'k-key', type: 'button', onclick: () => release() }, 'Let it drop') : false; b.root.append(h('div', { class: 'r-work' }, box), h('div', { class: 'r-foot' }, meter.el, score, act), heard);
  const c = surface(life, box), sparks: { x: number; y: number; t: number; good: boolean }[] = [], told = new Set<string>(), chips = new Map<Bit, HTMLButtonElement>(); let falling = -1, shown = -1, claw = 0, early = 0, glow: Bit | undefined;
  const half = () => Math.min(82, c.w * 0.26), X = (v: number) => half() + v * (c.w - half() * 2), move = (px: number) => { s.x = clamp((px - half()) / Math.max(1, c.w - half() * 2)); };
  if (kind === 'fall') { drag(life, box, { start: (p) => move(p.x), move: (p) => move(p.x) }); life.on<PointerEvent>(box, 'pointermove', (e) => { if (e.pointerType === 'mouse' && !life.over) move(e.clientX - box.getBoundingClientRect().left); }); }
  const keys = holdKeys(life, box, ['ArrowLeft', 'ArrowRight', 'Space', 'Enter'], (k) => { if (k === 'Space' || k === 'Enter') { if (kind === 'belt') grab(); else release(); } }); (kind === 'pool' ? b.root : box).focus({ preventScroll: true });
  if (kind === 'belt') { life.on(box, 'pointerdown', () => grab()); life.on(act as HTMLElement, 'pointerdown', () => grab()); life.on<MouseEvent>(act as HTMLElement, 'click', (e) => { if (!e.detail) grab(); }); }
  const tally = () => { score.replaceChildren(h('b', {}, `${s.caught}`), ` of ${s.total}`); meter.set(s.junk * 0.2); }; tally();
  const mark = (q: Bit, how2: How, x = X(q.x), y = c.h - 60) => {
    if (how2 === 'good') { b.progress(); job.sound.good(); const l = there.find((v) => q.text.startsWith(tag(v.who!))); if (l && !told.has(q.text)) { told.add(q.text); b.say(`${cap(l.who!)}. ${/already/.test(l.because ?? '') ? 'You have this one already.' : l.usual ?? ''}`); } }
    if (how2 === 'junk') { job.sound.bad(); b.say(q.old ? 'Crossed out means it stopped working. Leave those.' : chat || list ? 'Not useful. That only costs time.' : files ? 'Clutter. It only makes the bundle bigger.' : 'Not a login. Look for a name with dots behind it.'); }
    if (how2 === 'gone' && q.good) b.say(s.again > 0 ? 'Missed one. It comes around again.' : 'Missed one.'); if (how2 !== 'gone') sparks.push({ x, y, t: 0, good: how2 === 'good' }); tally(); if (spent(s)) end();
  };
  function release() { if (calm && kind === 'fall' && falling < 0 && !life.over) falling = 0; }
  function grab() { if (life.over || claw > 0) return; const q = calm ? s.bits.find((x) => !x.done) : under(s); if (!q) { early = 0.4; return; } early = 0; claw = 0.35; mark(q, take(s, q, true), c.w / 2, c.h / 2); }
  const end = () => { const k = streamSkill(s); b.say(s.caught >= s.total ? `You have all ${s.total}.` : `You have ${s.caught} of ${s.total}.`); b.end(k, chat ? (k > 0.75 ? 'You now know how the help desk checks people, and work instructions in an open chat are a gift to a thief.' : 'You missed much of how they work, and a chat that only the right people can read keeps it that way.') : list ? (k > 0.75 ? 'You picked out what matters, and files that were deleted after use could never have been on this list.' : 'You waded through clutter, and a gateway that keeps few old files gives an intruder little to read.') : files ? (k > 0.75 ? 'You took only what hurts to lose, and a small bundle is much harder to notice than a whole disk.' : s.junk > 1 ? 'You packed a lot of clutter, and one big new file in an odd place is something defenders can look for.' : 'Several valuable papers slipped by, and data that is stored in fewer places is harder to steal.') : k > 0.75 ? 'You caught logins that the computer still remembered, and that is why a powerful login should never touch an everyday laptop.' : s.junk > 1 ? 'You grabbed at everything, and programs that dig through memory like that are what laptop guards watch for.' : 'Many logins slipped away, and a computer that remembers fewer of them leaves less to steal.', undefined, there.length ? there.filter((l) => s.bits.some((q) => q.good && q.done === 'in' && q.text.startsWith(`${tag(l.who!)} \u2022`))).map((l) => l.who!) : undefined); };
  const right = () => s.bits.filter((q) => !q.done && q.good).sort((x, y) => x.lands - y.lands)[0];
  b.assist(() => { b.say(chat || list || files ? 'Leave jokes, menus and old pictures. Take what a thief could sell or use.' : 'A login is a name with five dots behind it. Nothing else counts.'); }, () => { glow = right(); b.say('Take the piece with the bright edge.'); });
  life.tick((dt) => {
    if (!b.root.dataset.help) glow = undefined; else if (b.root.dataset.help === '2') glow = right(); claw = Math.max(0, claw - dt); if (early > 0) { early -= dt; if (under(s)) grab(); } // pressed a moment too soon still counts
    const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'); if (!life.over && kx) s.x = clamp(s.x + kx * dt * 1.15);
    if (!life.over) {
      if (calm && kind !== 'pool') { const q = s.bits.find((x) => !x.done); if (q) { const i = s.bits.indexOf(q); if (i !== shown) { shown = i; heard.textContent = `${q.text}${q.old ? ', crossed out' : ''}. ${kind === 'belt' ? 'Under the claw.' : q.x < 0.35 ? 'Left.' : q.x > 0.65 ? 'Right.' : 'Middle.'}`; } if (falling >= 0 && (falling += dt * 1.6) >= 1) { falling = -1; mark(q, settle(s, q)); } } }
      else if (calm) { s.time = Math.max(s.time, Math.min(...s.bits.filter((q) => !q.done).map((q) => q.lands)) - 0.01); }
      else if (b.live) for (const q of flow(s, dt)) mark(q, q.how);
      if (kind === 'pool') pool();
    }
    for (const k of sparks) k.t += dt; draw();
  });
  /** Real buttons, so a finger, a mouse and the Tab key all work the same way. */
  function pool() {
    const now = calm ? s.bits.filter((q) => !q.done).slice(0, SLOTS) : b.live ? afloat(s) : []; for (const [q, el] of chips) if (q.done || !now.includes(q)) { const had = document.activeElement === el; el.remove(); chips.delete(q); if (had) (chips.values().next().value as HTMLElement | undefined)?.focus(); }
    for (const q of now) { let el = chips.get(q); if (!el) { const spot = q.slot; el = h('button', { class: `r-bit${q.old ? ' old' : ''}`, type: 'button', 'aria-label': `${q.text}${q.old ? ', crossed out' : ''}`, style: `left:${(spot % 2) * 50 + 1}%;top:${Math.floor(spot / 2) * 33.3 + 2}%` }, q.text); const mine = el; life.on(mine, 'pointerdown', () => got(q, mine)); mine.addEventListener('click', (e) => { if (!e.detail) got(q, mine); }); box.append(mine); chips.set(q, mine); } const left = calm ? 1 : clamp((q.lands - s.time) / s.stay); el.style.setProperty('--left', String(left)); el.toggleAttribute('data-late', left < 0.25); el.classList.toggle('r-hint', q === glow); }
    if (document.activeElement === b.root) (chips.values().next().value as HTMLElement | undefined)?.focus({ preventScroll: true });
    if (calm && s.bits.every((q) => q.done || !q.good)) end();
  }
  function got(q: Bit, el: HTMLElement) { if (life.over || q.done) return; mark(q, take(s, q, true), el.offsetLeft + el.offsetWidth / 2, el.offsetTop); }
  const chip = (q: Bit, x: number, y: number, lit = false) => { const { g, w } = c, tw = g.measureText(q.text).width, bw = tw + 22, cx = kind === 'belt' ? x : clamp(x, bw / 2 + 2, w - bw / 2 - 2), tag = film('sieve-tag'), hot = q === glow || lit; g.fillStyle = '#12303a'; g.strokeStyle = hot ? INK.amber : '#3f7280'; g.lineWidth = hot ? 3 : 1; g.beginPath(); g.roundRect(cx - bw / 2, y - 15, bw, 30, 6); if (tag) strip(g, tag, cx - bw / 2 - 2, y - 17, bw + 4, 34); else g.fill(); if (hot || !tag) g.stroke(); g.fillStyle = q.old ? '#86a5a5' : '#dff2ea'; g.fillText(q.text, cx, y + 1); if (q.old) { g.fillStyle = INK.red; g.fillRect(cx - tw / 2, y, tw, 2); } };
  function draw() {
    const { g, w, h: H } = c, floor = H - 32; const hall = film(kind === 'pool' ? 'sieve-pool' : 'sieve-hall'); if (hall) cover(g, hall, w, H, 0.8); else { g.fillStyle = INK.glass; g.fillRect(0, 0, w, H); } g.fillStyle = INK.grid; if (kind !== 'belt' && !hall) for (let y = 10; y < H; y += 18) g.fillRect(0, y, w, 1);
    g.font = `600 ${w > 460 ? 16 : 14}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (life.over) { // What was kept stays on the glass when the work is done.
      for (const el of chips.values()) el.remove(); chips.clear(); const kept = [...new Set(s.bits.filter((q) => q.good && q.done === 'in').map((q) => q.text))].slice(0, 7), rows = kept.length; if (hall) { g.fillStyle = 'rgba(7, 20, 26, .55)'; g.fillRect(0, 0, w, H); } g.fillStyle = '#a8cfc4'; g.fillText(rows ? 'What you took' : 'Nothing taken', w / 2, H / 2 - rows * 16 - 8); kept.forEach((t, i) => { const tw = g.measureText(t).width + 26, y = H / 2 - rows * 16 + 20 + i * 33; g.fillStyle = '#12303a'; g.strokeStyle = '#74e2bd'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(w / 2 - tw / 2, y - 14, tw, 28, 6); const tag = film('sieve-tag'); if (tag) strip(g, tag, w / 2 - tw / 2 - 2, y - 16, tw + 4, 32); else g.fill(); g.stroke(); g.fillStyle = '#dff2ea'; g.fillText(t, w / 2, y + 1); }); return;
    }
    const next = s.bits.find((q) => !q.done);
    if (kind === 'fall') {
      for (const q of s.bits) { if (q.done || (calm && q !== next)) continue; const p = calm ? 0.42 + Math.max(0, falling) * 0.58 : 1 - (q.lands - s.time) / s.fall; if (p > -0.1) chip(q, X(q.x), p * (floor - 14)); }
      const x = X(s.x), r = (s.width / 2) * (w - half() * 2) + 6, scoop = film('sieve-scoop'); if (scoop) { const k = r / 48.5, v = Math.min(k, 1.05); g.drawImage(scoop, x - 58 * k, floor - 8 - 14 * v, 116 * k, 48 * v); } else { g.strokeStyle = INK.brassDark; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, floor - 6); g.quadraticCurveTo(x, floor - 6 + r * 0.55, x + r, floor - 6); g.stroke(); g.strokeStyle = INK.brass; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#d9c08e'; g.lineWidth = 1; g.beginPath(); for (let k = -0.8; k < 0.9; k += 0.2) { g.moveTo(x + r * k, floor - 4); g.lineTo(x + r * k * 0.8, floor - 6 + r * 0.26 * (1 - k * k)); } g.stroke(); g.lineCap = 'butt'; }
    } else if (kind === 'belt') {
      // The belt runs from right to left. Pieces are spaced so that only one can be under the claw.
      const y = H * 0.62, pace = Math.max(195, w * 0.42) / s.gap, mid = w / 2, wide = s.grip * pace, belt = film('sieve-belt'), rail = film('sieve-rail'), post = film('sieve-post'), shift = -((s.time * pace) % 34);
      if (belt && rail) { for (let k = 0; k < w; k += 68) g.drawImage(rail, k, y + 26, 68.5, 18); for (let k = shift; k < w; k += 34) g.drawImage(belt, k, y + 15, 34.6, 13); } else { g.fillStyle = '#1b3b47'; g.fillRect(0, y + 17, w, 12); g.fillStyle = '#3f7280'; for (let k = shift; k < w; k += 34) g.fillRect(k, y + 20, 16, 5); }
      g.fillStyle = 'rgba(240, 180, 92, .2)'; g.fillRect(mid - wide, y - 24, wide * 2, 42); if (post) for (const side of [-1, 1]) g.drawImage(post, mid + side * (wide + 4) - 5, y - 29, 10, 48); else { g.strokeStyle = INK.amber; g.lineWidth = 2; g.strokeRect(mid - wide, y - 24, wide * 2, 42); }
      for (const q of s.bits) { if (q.done || (calm && q !== next)) continue; const x = calm ? mid : mid + (q.lands - s.time) * pace; if (x > -120 && x < w + 120) chip(q, x, y, q === under(s)); }
      const drop = claw > 0 ? 1 : 0, top = y - 70 + drop * 38, hand = film(drop ? 'sieve-claw-shut' : 'sieve-claw-open'), rod = film('sieve-rod'); film('sieve-claw-shut'); if (hand && rod) { g.drawImage(rod, mid - 5, 0, 10, Math.max(1, top - 24)); g.drawImage(hand, mid - 42, top - 30, 84, 68); } else { g.strokeStyle = INK.brass; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(mid, 0); g.lineTo(mid, top); g.moveTo(mid - 34 + drop * 10, top + 26); g.lineTo(mid - 26, top); g.lineTo(mid + 26, top); g.lineTo(mid + 34 - drop * 10, top + 26); g.stroke(); g.lineCap = 'butt'; }
    }
    for (const k of sparks) if (k.t < 0.8) { g.globalAlpha = 1 - k.t / 0.8; g.fillStyle = k.good ? '#74e2bd' : INK.red; g.fillText(k.good ? 'Got it' : 'Junk', k.x, k.y - (calm ? 0 : k.t * 26)); g.globalAlpha = 1; }
  }
  return stopper(b);
};
export const sieve: Tool = { id: 'sieve', name: 'Memory sieve', what: 'Catches what is valuable while everything else streams past.', side: 'attacker', icon: 'M3 8.5h14a7 7 0 0 1-14 0zM7 11v.01M10 12v.01M13 11v.01M6 3v2M10 2.5v3M14 3v2', fits: (m) => redTool(m) === 'sieve', open };
