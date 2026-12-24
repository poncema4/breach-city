import type { Habits, ToolJob } from '../types';
import { habitsOf as truth } from '../../game/people';
import { cap, clamp, svg } from './shared';

/** The people behind the machines. The same name always has the same face and the same habits. */

type Hair = 'side' | 'bun' | 'bob' | 'short' | 'cap' | 'curls' | 'long' | 'bald' | 'crop';
export interface Look { skin: string; hair: string; style: Hair; top: string; collar: string; glasses?: boolean; beard?: boolean; tie?: string; earrings?: boolean }
const SKIN = ['#e3ac85', '#c98d63', '#8c5a3c', '#f0c4a2', '#6d452f', '#b87b54'], HAIR = ['#2a1c15', '#5b3521', '#15161a', '#a0672f', '#b9b2a6', '#7c3420'], TOPS = ['#2f6d6a', '#eadcc0', '#27435c', '#b4553a', '#cf943b', '#6b7f6b'], STYLES: Hair[] = ['side', 'bun', 'bob', 'short', 'cap', 'curls', 'long', 'crop'];
const LOOKS: Record<string, Look> = {
  Nadia: { skin: '#e3ac85', hair: '#7c3420', style: 'bob', top: '#2f6d6a', collar: '#f1e7d2', glasses: true }, Theo: { skin: '#6d452f', hair: '#15161a', style: 'short', top: '#cf943b', collar: '#22394f', beard: true },
  Tamsin: { skin: '#f0c4a2', hair: '#a0672f', style: 'curls', top: '#27435c', collar: '#f1e7d2', earrings: true }, Ruben: { skin: '#8c5a3c', hair: '#2a1c15', style: 'crop', top: '#6b7f6b', collar: '#40332b', glasses: true },
  Grace: { skin: '#8c5a3c', hair: '#15161a', style: 'bun', top: '#b4553a', collar: '#f1e7d2', earrings: true }, Yusuf: { skin: '#c98d63', hair: '#15161a', style: 'side', top: '#eadcc0', collar: '#a8402c', beard: true, tie: '#a8402c' },
  Margot: { skin: '#f0c4a2', hair: '#b9b2a6', style: 'bob', top: '#22394f', collar: '#f1e7d2', earrings: true }, Helena: { skin: '#e3ac85', hair: '#5b3521', style: 'long', top: '#3a4a5c', collar: '#eadcc0', earrings: true },
  Sam: { skin: '#f0c4a2', hair: '#7c3420', style: 'side', top: '#6b7f6b', collar: '#f1e7d2' }, Ingrid: { skin: '#f0c4a2', hair: '#d2a65c', style: 'long', top: '#b4553a', collar: '#f1e7d2', glasses: true },
  Sofia: { skin: '#c98d63', hair: '#2a1c15', style: 'curls', top: '#eadcc0', collar: '#a8402c', glasses: true }, Hana: { skin: '#e3ac85', hair: '#15161a', style: 'bob', top: '#27435c', collar: '#f1e7d2' },
  Marcus: { skin: '#6d452f', hair: '#b9b2a6', style: 'bald', top: '#27303a', collar: '#f1e7d2', tie: '#2f6d6a', beard: true }, Pavel: { skin: '#f0c4a2', hair: '#5b3521', style: 'cap', top: '#2f6d6a', collar: '#f1e7d2' },
};
const number = (name: string) => [...name].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
export function lookOf(name: string): Look {
  const n = number(name), at = <T,>(list: readonly T[], by: number) => list[Math.floor(n / by) % list.length]; return LOOKS[name] ?? { skin: at(SKIN, 1), hair: at(HAIR, 7), style: at(STYLES, 53), top: at(TOPS, 11), collar: '#f1e7d2', glasses: n % 3 === 0, beard: false };
}

const pickBy = <T,>(list: readonly T[], n: number) => list[n % list.length];
export const personOf = (job: ToolJob) => cap(job.habits?.name ?? (job.to && job.to.kind !== 'workstation' && job.to.id !== 'assistant' ? 'The person on duty' : job.toName.split(/[,(]/)[0].replace(/'s .*/, '').trim() || 'The reader'));
/** What is true about this person. The rules know it for everyone in the company. Strangers get habits from their name, so even they never change. */
export function habitsOf(job: ToolJob): Habits {
  const name = personOf(job), known = job.habits ?? truth(job.to?.id ?? '') ?? truth(name); if (known) return known; const n = number(name);
  return { name, starts: pickBy(['7 in the morning', '8 in the morning', '9 in the morning'], n), busy: pickBy(['before lunch', 'on Mondays', 'until ten'], n >> 3), alone: pickBy(['after five', 'over lunch', 'late in the evening'], n >> 5), hurry: pickBy(['today', 'hour', 'none'] as const, n >> 7), trusts: pickBy(['the law firm', 'the port office', 'the paper supplier'], n >> 9), waitsFor: pickBy(['a signed form', 'a price list', 'a missing slip'], n >> 11), mood: { warm: n & 1 ? 0.8 : 0.3, quick: n & 2 ? 0.8 : 0.3 } };
}

export interface Portrait { el: SVGElement; mood(doubt: number, look?: number): void }
/** Head and shoulders, dressed like the figures in the rooms. `doubt` raises a brow and turns the mouth, `look` lowers the eyes. */
export function portrait(name: string): Portrait {
  const q = lookOf(name), g = (...k: SVGElement[]) => svg('g', {}, ...k), p = (d: string, fill: string) => svg('path', { d, fill }), back: SVGElement[] = [], front: SVGElement[] = [], H = q.hair;
  if (q.style === 'long') back.push(p('M15 27C13 6 51 6 49 27l3 24H12z', H)); if (q.style === 'bob') back.push(p('M15 26C13 7 51 7 49 26l1 14c-6 5-30 5-36 0z', H)); if (q.style === 'bun') back.push(svg('circle', { cx: 32, cy: 7, r: 7, fill: H }));
  if (q.style === 'curls') for (const [x, y, r] of [[17, 22, 7], [15, 32, 6], [47, 22, 7], [49, 32, 6], [23, 12, 7], [32, 9, 8], [41, 12, 7]]) back.push(svg('circle', { cx: x, cy: y, r, fill: H }));
  const fringe: Record<Hair, string> = { side: 'M17 25C16 6 47 5 47 25 45 17 40 14 28 16 22 17 19 19 17 25z', bun: 'M17 25C16 7 48 7 47 25 43 15 21 15 17 25z', bob: 'M16 27C15 7 49 7 48 27 46 17 38 15 25 18 20 19 18 22 16 27z', short: 'M17 23C16 7 48 7 47 23 44 14 20 14 17 23z', cap: 'M16 20C16 4 48 4 48 20l8 2c-6 2-30 1-40 0z', curls: 'M17 24C16 8 48 8 47 24 42 14 22 14 17 24z', long: 'M16 28C15 7 49 7 48 28 46 18 40 15 33 13 26 16 18 18 16 28z', bald: '', crop: 'M18 20C18 9 46 9 46 20 41 14 23 14 18 20z' };
  if (fringe[q.style]) front.push(p(fringe[q.style], q.style === 'cap' ? q.top : H)); if (q.beard) front.push(p('M18 31c1 17 27 17 28 0-2 5-5 6-8 5-3-1-9-1-12 0-3 1-6 0-8-5z', H)); if (q.earrings) front.push(svg('circle', { cx: 17, cy: 35, r: 1.7, fill: '#d3a452' }), svg('circle', { cx: 47, cy: 35, r: 1.7, fill: '#d3a452' }));
  const brows = [-1, 1].map((s) => svg('path', { d: s < 0 ? 'M22 22.5q3.500-2 7-.6' : 'M35 21.900q3.500-1.400 7 .6' })), mouth = svg('path', { d: 'M27 38q5 3 10 0' }), eyes = g(svg('circle', { cx: 25.7, cy: 27, r: 1.9 }), svg('circle', { cx: 38.3, cy: 27, r: 1.9 }));
  const el = svg('svg', { viewBox: '0 0 64 64', class: 'r-face', 'aria-hidden': 'true' }, ...back, p('M4 64c0-12 11-17 28-17s28 5 28 17z', q.top), p('M26 38h12v10l-6 5-6-5z', q.skin), p('M23 47l9 8 9-8 3 2-12 12-12-12z', q.collar), ...(q.tie ? [p('M30.500 55h3l2 9h-7z', q.tie)] : [p('M20 49l-3 15h1.600l3-14.500zM44 49l3 15h-1.600l-3-14.500z', '#2f8a7c')]),
    svg('circle', { cx: 17, cy: 29, r: 3, fill: q.skin }), svg('circle', { cx: 47, cy: 29, r: 3, fill: q.skin }), svg('ellipse', { cx: 32, cy: 27, rx: 15, ry: 17, fill: q.skin }), ...front, svg('path', { d: 'M32 28.500l-1.500 4h2.600', fill: 'none', stroke: '#2a2117', 'stroke-opacity': 0.45, 'stroke-width': 1.2 }),
    svg('g', { fill: 'none', stroke: '#1f1610', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, ...brows, mouth), eyes, ...(q.glasses ? [svg('g', { fill: 'none', stroke: '#d3a452', 'stroke-width': 1.4 }, svg('circle', { cx: 25.7, cy: 27, r: 5 }), svg('circle', { cx: 38.3, cy: 27, r: 5 }), svg('path', { d: 'M30.700 26.500h2.600' }))] : []));
  eyes.setAttribute('fill', '#1f1610');
  return { el, mood(doubt, look = 0) { const d = clamp(doubt); brows[1].setAttribute('transform', `translate(0 ${-d * 3.5}) rotate(${d * 10} 38 22)`); brows[0].setAttribute('transform', `translate(0 ${d * 1.6}) rotate(${d * 12} 26 22)`); mouth.setAttribute('d', `M27 ${38 + d}q5 ${3 - d * 6} 10 ${d * 0.6}`); eyes.setAttribute('transform', `translate(0 ${look})`); } };
}
export function robotPortrait(): Portrait {
  const lids = [16, 35].map((x) => svg('rect', { x, y: 25, width: 13, height: 12, rx: 3, fill: '#b9e0d2' })), mouth = svg('path', { d: 'M23 47h18', stroke: '#b9e0d2', 'stroke-width': 3, 'stroke-linecap': 'round' });
  const el = svg('svg', { viewBox: '0 0 64 64', class: 'r-face', 'aria-hidden': 'true' }, svg('path', { d: 'M32 14V6', stroke: '#7d5a24', 'stroke-width': 3 }), svg('circle', { cx: 32, cy: 6, r: 4, fill: '#d3a452' }), svg('rect', { x: 7, y: 13, width: 50, height: 44, rx: 10, fill: '#24424c' }), ...lids, mouth);
  return { el, mood(doubt, look = 0) { const d = clamp(doubt); lids.forEach((l) => { l.setAttribute('height', String(12 - d * 8)); l.setAttribute('y', String(25 + d * 4 + look)); l.setAttribute('fill', d > 0.5 ? '#ff6f4d' : '#b9e0d2'); }); } };
}
