import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { the } from './who';
import { odds, SURE, spoken, told } from './evidence';
import { bench, between, clamp, drag, draw, guide, LEVELS, paint } from './parts';
import { turn } from './variety';

/**
 * Part of the log reader: every mark is one call to the outside, and one line calls like a clock.
 * Three ways to find it: a comb with even teeth, a strip wound around a drum, and a copy of the strip pushed over itself.
 */

export type Way = 'comb' | 'drum' | 'echo';
export const WAYS: Way[] = ['comb', 'drum', 'echo'];
export interface Strip { ticks: number[]; even: boolean }
export interface Pulse { strips: Strip[]; period: number; way: Way }
export const MIN = 0.07, MAX = 0.165;
/** How far a mark may lie beside its place. The search for the best fit near the finger does the fine work. */
export const TOL = 0.012;
const off = (t: number, gap: number) => { const n = t / gap; return Math.abs(n - Math.round(n)) * gap; };
export function touched(ticks: number[], gap: number, way: Way = 'comb'): boolean[] {
  if (way !== 'echo') return ticks.map((t) => off(t - ticks[0], gap) <= TOL);
  // The copy starts one step later, so its last mark hangs over the edge and has nothing to meet.
  return ticks.map((t, i) => i === 0 || ticks.some((u) => Math.abs(u + gap - t) <= TOL));
}
export const full = (ticks: number[], gap: number, way: Way = 'comb') => touched(ticks, gap, way).every(Boolean);
export const share = (ticks: number[], gap: number, way: Way = 'comb') => { const m = touched(ticks, gap, way).slice(1); return m.filter(Boolean).length / m.length; };
/** The most any setting can light. */
export const top = (ticks: number[], way: Way) => { let best = 0; for (let g = MIN; g <= MAX; g += 0.0005) best = Math.max(best, share(ticks, g, way)); return best; };
/** A hand is never exact. When a perfect fit lies within reach of the finger, the slide clicks into it. */
export function snap(ticks: number[], gap: number, reach: number, way: Way = 'comb'): number {
  let at = gap, near = Infinity; for (let d = -reach; d <= reach; d += 0.0004) { const g = clamp(gap + d, MIN, MAX); if (Math.abs(d) < near && full(ticks, g, way)) { near = Math.abs(d); at = g; } }
  if (near === Infinity) return gap; let lo = at, hi = at; while (lo > MIN && full(ticks, lo - 0.0003, way)) lo -= 0.0003; while (hi < MAX && full(ticks, hi + 0.0003, way)) hi += 0.0003; return (lo + hi) / 2;
}
export function pulse(seed: number, level: 0 | 1 | 2, way: Way = 'comb'): Pulse {
  const r = dice(seed), period = between(r, 0.088, 0.14), even: number[] = [], wobble = [0, 0.001, 0.002][level];
  for (let x = between(r, 0.03, 0.05); x < 0.955; x += period) even.push(x + (r() - 0.5) * wobble);
  // Later on some calls are missing, so the eye alone cannot see the beat. The echo needs every call, so there nothing is missing.
  if (way !== 'echo') for (let n = [0, 1, 2][level]; n > 0 && even.length > 5; n--) even.splice(1 + Math.floor(r() * (even.length - 2)), 1);
  const strips: Strip[] = [{ ticks: even, even: true }];
  while (strips.length < [3, 4, 4][level]) {
    const ticks: number[] = []; let x = between(r, 0.03, 0.05);
    while (x < 0.955) { ticks.push(x); x += level === 0 ? (r() < 0.45 ? between(r, 0.035, 0.06) : between(r, 0.1, 0.21)) : r() < 0.7 ? period * between(r, 0.7, 1.32) : period * between(r, 1.5, 2.2); }
    if (ticks.length >= 5 && ticks.length <= 11 && top(ticks, way) <= [0.6, 0.67, 0.72][level]) strips.push({ ticks, even: false });
  }
  return { strips: shuffle(strips, r), period, way };
}
export const pulseSkill = (tried: number, lines: number) => clamp(1 - Math.max(0, tried - lines) * 0.05, 0.7);

const NAMES = ['A', 'B', 'C', 'D'];
const SAY: Record<Way, { one: string; done: string; knob: string }> = {
  comb: { one: 'Slide the knob until the teeth meet every mark of a line. Only one line can do that.', done: 'Every tooth meets a mark', knob: 'Spread of the comb' },
  drum: { one: 'Wind a line around the drum with the slide until all its marks stand in one row. Only one line can do that.', done: 'All marks stand in one row', knob: 'Size of the drum' },
  echo: { one: 'Push the copy to the right until every mark lies on a mark again. Only one line can do that.', done: 'Every mark meets its copy', knob: 'Place of the copy' },
};
export function openPulse(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const way = WAYS[turn('pulse', job.seed, 3)], p = pulse(job.seed, LEVELS[job.level], way), S = SAY[way], b = bench(job, stage, done, 'pulse', `Calls from ${the(job.to?.id ?? job.move.to)}. ${S.one}`), goal = p.strips.findIndex((x) => x.even);
  let on = -1, gap = MIN + (MAX - MIN) * 0.06, base = 0, changes = 0, was = 0; const swept = p.strips.map(() => new Set<number>());
  const marks = p.strips.map((s) => s.ticks.map((t) => h('i', { style: `left:${t * 100}%` }))), lanes = p.strips.map((_, i) => h('span', {}, ...marks[i]));
  const strips = p.strips.map((s, i) => h('button', { class: 'u-strip', role: 'radio', 'aria-checked': 'false', 'aria-label': `Line ${NAMES[i]}, ${s.ticks.length} calls`, onclick: () => choose(i) }, h('b', {}, NAMES[i]), lanes[i]));
  const teeth = h('div', { class: 'u-teeth' }), knob = h('button', { class: 'u-knob', role: 'slider', 'aria-label': S.knob, 'aria-valuemin': 0, 'aria-valuemax': 100 }), comb = h('div', { class: 'u-comb' }, teeth, ...(way === 'comb' ? [knob] : []));
  const status = h('p', { class: 'u-count', role: 'status' }), take = h('button', { class: 'k-key b-main', disabled: true, onclick: () => commit() }, 'Take the reading');
  const area = h('div', { class: 'u-area', role: 'radiogroup', 'aria-label': 'Traffic lines' }, ...strips), drum = draw('-100 -100 200 200', '', 'u-drum'), rail = h('div', { class: 'u-rail' }, way !== 'comb' && knob);
  if (way === 'comb') b.root.append(area); else if (way === 'echo') b.root.append(area, rail); else b.root.append(h('div', { class: 'u-wide' }, area, drum), rail);
  b.root.append(h('div', { class: 'k-row b-foot' }, status, take));
  const room = () => Math.max(120, (way === 'comb' ? lanes[Math.max(0, on)].clientWidth || area.clientWidth - 40 : rail.clientWidth - 48));
  /** Pixels of the hand to spread, and back. */
  const perPixel = () => (way === 'comb' ? 1 / room() / 3 : (MAX - MIN) / room());
  const show = () => {
    const t = p.strips[on].ticks, hit = touched(t, gap, way), n = hit.filter(Boolean).length, all = hit.every(Boolean);
    marks.forEach((m, i) => m.forEach((x, k) => x.classList.toggle('on', i === on && hit[k])));
    const places: number[] = []; if (way === 'comb') for (let x = t[0]; x < 0.985; x += gap) places.push(x); else if (way === 'echo') places.push(...t.map((x) => x + gap).filter((x) => x < 0.995));
    teeth.replaceChildren(...places.map((x) => h('i', { style: `left:${x * 100}%` })));
    if (way === 'drum') { drum.replaceChildren(); paint(drum, 'circle', { r: 92, class: 'rim' }); paint(drum, 'path', { d: 'M0-20V-96', class: 'row' }); t.forEach((x, i) => { const a = ((x - t[0]) / gap) * Math.PI * 2, d = 28 + (i / (t.length - 1)) * 58; paint(drum, 'circle', { cx: (Math.sin(a) * d).toFixed(1), cy: (-Math.cos(a) * d).toFixed(1), r: 7, class: hit[i] ? 'on' : '' }); }); }
    knob.style.left = way === 'comb' ? `${(t[0] + gap * 3) * 100}%` : `calc(24px + (100% - 48px) * ${((gap - MIN) / (MAX - MIN)).toFixed(4)})`;
    swept[on].add(Math.round(((gap - MIN) / (MAX - MIN)) * 14)); const dull = !p.strips[on].even && swept[on].size >= 13; strips[on].classList.toggle('dull', dull || strips[on].classList.contains('dull'));
    status.textContent = all ? `${S.done}. Take the reading.` : dull ? 'This line keeps no beat. Try another.' : n / t.length > 0.6 ? 'Close, or only chance' : 'No beat yet';
    take.disabled = !all; strips[on].classList.toggle('fit', all); if (all && was !== n) { job.sound.tap(); b.progress(); } else if (dull && was !== -1) b.progress(); was = all ? n : dull ? -1 : 0;
    knob.setAttribute('aria-valuenow', String(Math.round(((gap - MIN) / (MAX - MIN)) * 100))); knob.setAttribute('aria-valuetext', `Line ${NAMES[on]}. ${n} of ${t.length} marks lit. ${status.textContent}`);
  };
  const choose = (i: number) => { if (b.over || i === on) return; on = i; changes++; was = 0; strips.forEach((s, k) => { s.setAttribute('aria-checked', String(k === i)); s.classList.remove('fit'); }); if (way !== 'drum') lanes[i].append(comb); show(); job.sound.tap(); };
  const set = (g: number, reach: number) => { gap = snap(p.strips[on].ticks, clamp(g, MIN, MAX), reach, way); show(); };
  const commit = () => { if (b.over || !full(p.strips[on].ticks, gap, way)) return; strips[on].classList.add('hit'); const k = b.grade(pulseSkill(changes, p.strips.length)), ev = job.evidence; b.end(k, ev && odds(ev).length ? `Line ${NAMES[on]} it is. ${spoken(odds(ev)[0], ev.kind)}. ${told(ev, k >= SURE)}`.slice(0, 260) : `Line ${NAMES[on]} calls at even gaps, like a clock. No person clicks that evenly. A program does, and now you know which one to ask about.`); };
  if (way === 'comb') drag(b, knob, { down() { base = gap; }, move(q) { set(base + q.dx * perPixel(), 14 * perPixel()); } });
  else drag(b, rail, { down(q) { if ((document.activeElement as Element) !== knob) knob.focus({ preventScroll: true }); const x = rail.getBoundingClientRect(); base = MIN + clamp((q.x - x.left - 24) / Math.max(1, x.width - 48)) * (MAX - MIN); set(base, 14 * perPixel()); }, move(q) { set(base + q.dx * perPixel(), 14 * perPixel()); } });
  b.on(b.root, 'keydown', (e: KeyboardEvent) => {
    const v = { ArrowDown: 1, ArrowUp: -1 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (v) { e.preventDefault(); choose((on + v + strips.length) % strips.length); knob.focus({ preventScroll: true }); } else if (s) { e.preventDefault(); const from = gap, step = e.shiftKey ? 0.008 : 0.003; set(gap + s * step, 0.0022); if ((gap - from) * s < 0.0008) set(from + s * step * 2, 0.0001); } else if (e.key === 'Enter' && e.target === knob) { e.preventDefault(); commit(); }
  });
  choose((goal + 1 + (job.seed % (strips.length - 1))) % strips.length); changes = 1;
  b.help(() => ({ say: `Try each line once from end to end. ${S.done.replace('Every', 'Only in one line every').replace('All', 'Only in one line all')}.`, ring: knob }), () => ({ say: `It is line ${NAMES[goal]}. Slide slowly, and it clicks into place.`, ring: strips[goal] }));
  if (way === 'comb') guide(b, area, [38, 26], [60, 26]); else guide(b, rail, [12, 50], [70, 50]); knob.focus({ preventScroll: true });
  return { stop: b.stop };
}
