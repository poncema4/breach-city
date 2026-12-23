import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { the } from './who';
import { odds, SURE, spoken, told } from './evidence';
import { bench, between, clamp, drag, guide, LEVELS, shake } from './parts';

/** Part of the log reader: every mark is one call to the outside. A comb finds the line that calls like a clock. */

export interface Strip { ticks: number[]; even: boolean }
export interface Pulse { strips: Strip[]; period: number }
export const TOL = 0.0125, MIN = 0.062, MAX = 0.17;
/** Marks that a comb with this spacing touches, when its first tooth sits on the first mark. */
export const touched = (ticks: number[], gap: number) => ticks.map((t) => { const n = (t - ticks[0]) / gap; return Math.abs(n - Math.round(n)) * gap <= TOL; });
export const share = (ticks: number[], gap: number) => touched(ticks, gap).filter(Boolean).length / ticks.length;
export const bestGap = (ticks: number[]) => { let best = 0, at = MIN; for (let g = MIN; g <= MAX; g += 0.001) { const s = share(ticks, g); if (s > best) { best = s; at = g; } } return { share: best, gap: at }; };
export function pulse(seed: number, level: 0 | 1 | 2): Pulse {
  const r = dice(seed), period = between(r, 0.086, 0.145), wobble = [0, 0.0015, 0.003][level], start = between(r, 0.03, 0.06), even: number[] = [];
  for (let x = start; x < 0.955; x += period) even.push(x + (r() - 0.5) * wobble);
  // Later on some calls are missing, so the eye alone cannot see the beat. The first mark stays, because the comb hangs on it.
  for (let n = [0, 2, 3][level]; n > 0 && even.length > 5; n--) even.splice(1 + Math.floor(r() * (even.length - 2)), 1);
  const strips: Strip[] = [{ ticks: even, even: true }];
  while (strips.length < [3, 4, 4][level]) {
    const ticks: number[] = []; let x = between(r, 0.03, 0.06);
    while (x < 0.955) { ticks.push(x); x += level === 0 ? (r() < 0.45 ? between(r, 0.026, 0.05) : between(r, 0.1, 0.23)) : r() < 0.7 ? period * between(r, 0.72, 1.3) : period * between(r, 1.5, 2.3); }
    if (ticks.length >= 5 && ticks.length <= 12 && bestGap(ticks).share <= [0.6, 0.7, 0.72][level]) strips.push({ ticks, even: false });
  }
  return { strips: shuffle(strips, r), period };
}
export const pulseSkill = (even: boolean, fit: number, misses: number) => clamp((even ? (fit >= 0.88 ? 1 : fit * 0.75) : 0.1) - misses * 0.35, 0.08);

export function openPulse(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const p = pulse(job.seed, LEVELS[job.level]), b = bench(job, stage, done, 'pulse', `Each mark is one call from ${the(job.to?.id ?? job.move.to)}. ${job.level === 'guided' ? 'Find the line that the comb fits exactly.' : 'One line keeps a steady beat, but some calls are missing. Find it with the comb.'}`);
  const names = ['A', 'B', 'C', 'D', 'E']; let on = 0, gap = MIN + (MAX - MIN) * 0.12, misses = 0, touching = 0, base = 0;
  const marks = p.strips.map((s) => s.ticks.map((t) => h('i', { style: `left:${t * 100}%` })));
  const strips = p.strips.map((_, i) => h('button', { class: 'u-strip', role: 'radio', 'aria-checked': 'false', 'aria-label': `Line ${names[i]}, ${p.strips[i].ticks.length} calls`, onclick: () => choose(i) }, h('b', {}, names[i]), h('span', {}, ...marks[i])));
  const teeth = h('div', { class: 'u-teeth' }), knob = h('button', { class: 'u-knob', role: 'slider', 'aria-label': 'Spread of the comb', 'aria-valuemin': 0, 'aria-valuemax': 100 }), comb = h('div', { class: 'u-comb' }, teeth, knob);
  const count = h('p', { class: 'u-count' }), take = h('button', { class: 'k-key b-main', onclick: () => commit() }, 'Take the reading');
  const area = h('div', { class: 'u-area', role: 'radiogroup', 'aria-label': 'Traffic lines' }, ...strips);
  b.root.append(area, h('div', { class: 'k-row b-foot' }, count, take));
  const show = (quiet = false) => {
    const t = p.strips[on].ticks, hit = touched(t, gap), n = hit.filter(Boolean).length; strips.forEach((s, i) => s.setAttribute('aria-checked', String(i === on)));
    marks.forEach((m, i) => m.forEach((x, k) => x.classList.toggle('on', i === on && hit[k])));
    const list: HTMLElement[] = []; for (let x = t[0]; x < 0.985; x += gap) list.push(h('i', { style: `left:${x * 100}%` })); teeth.replaceChildren(...list);
    knob.style.left = `${(t[0] + gap * 3) * 100}%`; knob.setAttribute('aria-valuenow', String(Math.round(((gap - MIN) / (MAX - MIN)) * 100))); knob.setAttribute('aria-valuetext', `${n} of ${t.length} marks touched`);
    count.textContent = `${n} of ${t.length} marks touched`; if (!quiet && n > touching && n / t.length > 0.6) job.sound.tap(); touching = n;
  };
  const choose = (i: number) => { if (b.over) return; on = i; strips[i].querySelector('span')?.append(comb); show(true); job.sound.tap(); };
  const set = (g: number) => { gap = clamp(g, MIN, MAX); show(); };
  const commit = () => {
    if (b.over) return; const s = p.strips[on], fit = share(s.ticks, gap);
    if (s.even && fit >= 0.75) { strips[on].classList.add('hit'); const k = pulseSkill(true, fit, misses), ev = job.evidence; return b.end(k, ev ? `${k >= SURE ? `Line ${names[on]} it is. ${spoken(odds(ev)[0], ev.kind)}. ` : ''}${told(ev, k >= SURE)}`.slice(0, 260) : `Line ${names[on]} calls at even gaps, like a clock. No person clicks that evenly. A program does, and now you know which one to ask about.`); }
    misses++; shake(b, strips[on]); job.sound.bad();
    if (misses > 1) { choose(p.strips.findIndex((x) => x.even)); gap = p.period; show(true); strips[on].classList.add('hit'); return b.end(pulseSkill(false, fit, 0), job.evidence ? told(job.evidence, false) : `The clockwork was in line ${names[on]}. Hidden programs often call home on a timer, and a quick look at the amount of traffic misses that.`, 1500); }
    b.say(s.even ? 'Close. Spread the comb until every tooth meets a mark.' : 'Too many marks fall between the teeth. That is how people click. Try another line.');
  };
  drag(b, knob, { down() { base = gap; }, move(q) { set(base + q.dx / (area.clientWidth - 40) / 3); } });
  b.on(b.root, 'keydown', (e: KeyboardEvent) => {
    const v = { ArrowDown: 1, ArrowUp: -1 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (v) { e.preventDefault(); choose((on + v + strips.length) % strips.length); knob.focus({ preventScroll: true }); } else if (s) { e.preventDefault(); set(gap + s * (e.shiftKey ? 0.004 : 0.001)); } else if (e.key === 'Enter' && e.target === knob) { e.preventDefault(); commit(); }
  });
  choose(0); guide(b, area, [38, 26], [60, 26]); knob.focus({ preventScroll: true });
  return { stop: b.stop };
}
