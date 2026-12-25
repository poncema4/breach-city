import type { Habits, ToolJob } from '../types';
import { habitsOf as truth } from '../../game/people';
import { h } from '../../ui/dom';
import { url } from './art';
import { cap, clamp } from './shared';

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

export interface Portrait { el: HTMLElement; mood(doubt: number, look?: number): void }
/** Which photo belongs to a name. The figures are the same ones that stand in the rooms. */
const FACES: Record<string, string> = { Hana: 'mei', Ingrid: 'helena', Wanda: 'grace', Ilse: 'grace', Kofi: 'ruben', Farid: 'yusuf', Pavel: 'marcus', Diego: 'omar', Sam: 'leo', Greta: 'helena', Lena: 'colette', Bea: 'ines', Maya: 'priya', Jonas: 'jonah', Karl: 'arthur', Bram: 'joss', Jory: 'joss', Ria: 'marta', Noor: 'marta', Anneke: 'marta' };
const KNOWN = ['nadia', 'margot', 'ruben', 'grace', 'theo', 'yusuf', 'sofia', 'amara', 'mei', 'arthur', 'joss', 'marta', 'helena', 'tamsin', 'colette', 'ines', 'priya', 'marcus', 'omar', 'jonah', 'piet', 'leo'], STAFF = ['mei', 'colette', 'jonah', 'ines', 'arthur', 'priya', 'leo', 'piet'];
export const faceOf = (name: string) => { const first = name.split(' ')[0]; return FACES[first] ?? (KNOWN.includes(first.toLowerCase()) ? first.toLowerCase() : pickBy(STAFF, number(name))); };
/** Four photos side by side: friendly, unsure, doubtful, and reading with the eyes on the paper. */
function faces(file: string, cls = ''): Portrait {
  const el = h('div', { class: `r-face${cls}`, 'aria-hidden': 'true', style: `background-image:url("${url(`face-${file}`)}")` }); let now = 0;
  return { el, mood(doubt, look = 0) { const d = clamp(doubt), k = d > 0.62 ? 2 : d > 0.32 ? 1 : look >= 1 ? 3 : 0; if (k !== now) { now = k; el.style.backgroundPositionX = `${(k * 100) / 3}%`; } } };
}
/** Head and shoulders of somebody. `doubt` changes the face, `look` lowers the eyes. */
export const portrait = (name: string): Portrait => faces(faceOf(name));
export const robotPortrait = (): Portrait => faces('robot', ' robot');
