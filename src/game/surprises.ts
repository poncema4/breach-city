import { rng } from '../city/rng';
import { personAt } from '../content/inside';
import { classic } from './stories';
import { addHeat, cap, emit, held, KEYS, the, whoLong, type KeyId, type State } from './state';
import type { ScenarioId } from './types';

/**
 * Small things that happen while somebody attacks. They come at another time in every game,
 * last a while, and make another move the wise one until they are over.
 */

export interface Now { id: string; title: string; text: string; tip: string; since: number; until: number; host?: string; /** The player has made a move since it came up, so the advice does not say it again. */ heard?: boolean }
interface Surprise {
  id: string; lasts: number;
  /** Where it happens, or false when it cannot happen right now. */
  at: (s: State, pick: <T>(xs: T[]) => T) => string | true | false;
  title: (h: string) => string; text: (h: string) => string; tip: string;
  start?: (s: State, h: string) => void;
}

const DESKS = ['hrs-02', 'dsp-02', 'sal-03', 'fin-02', 'itd-03', 'leg-01', 'sal-04', 'dsp-03'];
const TALK: Partial<Record<ScenarioId, string>> = { 'help-desk-call': 'itd-01', 'familiar-face': 'fin-01', 'unlocked-window': 'leg-02' };
const up = (s: State, h: string) => s.status[h] === 'healthy' || s.status[h] === 'compromised';

export const SURPRISES: Surprise[] = [
  { id: 'drill', lasts: 25, at: () => true, title: () => 'The fire alarm rings', text: () => 'It is only a drill. Everybody stands outside for a while, and nobody looks at a screen.', tip: 'There is a fire drill, and nobody sits at a desk. If you have something loud to do, do it now.' },
  { id: 'meeting', lasts: 40, at: () => true, title: () => 'The security team sits down for its meeting', text: () => 'The door is closed, there is cake, and alarms wait outside.', tip: 'Their security team is in a meeting. We have a quiet half hour.' },
  { id: 'sweep', lasts: 45, at: (s) => s.minute > 40, title: () => 'Security reads the records of the whole day', text: () => 'Somebody goes through every line since this morning. Whatever you do now will be seen sooner.', tip: 'Somebody reads all the records of today. Keep it quiet until they are done.', start: (s) => addHeat(s, 5) },
  { id: 'lunch', lasts: 35, at: (s, pick) => { const h = held(s).filter((x) => personAt(x)); return h.length ? pick(h) : false; }, title: (h) => `${personAt(h)} comes back from lunch`, text: (h) => `${cap(the(h))} has its owner in front of it again. Loud work on it will be noticed.`, tip: 'Somebody sits at that laptop again. Work from another machine, or do something quiet.' },
  { id: 'unlocked', lasts: 60, at: (s, pick) => { if (!classic(s) || !held(s).length) return false; const free = [s.repaired, ...DESKS].filter((h) => !s.everInfected.has(h) && up(s, h)); return !free.length ? false : free[0] === s.repaired ? s.repaired : pick(free); },
    title: (h) => `${personAt(h)} leaves a laptop unlocked`, text: (h) => `${whoLong(h)} runs off to a meeting, and the screen stays on. For an hour, anybody could use it.`, tip: 'Somebody left a laptop unlocked. That is an open door, and it closes soon.', start: (s, h) => { s.known.add(h); } },
  { id: 'changed', lasts: 20, at: (s) => classic(s) && (s.keys.has('staff') || s.keys.has('local-admin')), title: () => 'Passwords are changed today', text: () => 'It is the day of the month when old passwords end.', tip: 'One of our logins has just stopped working. If we still need it, we take the new one.',
    start: (s) => { for (const k of ['staff', 'local-admin'] as KeyId[]) if (s.keys.delete(k)) { for (const d of [...s.done]) if (d.startsWith('memory:')) s.done.delete(d); s.events.at(-1)!.detail += ` This one is worthless now: ${KEYS[k].name[0].toLowerCase()}${KEYS[k].name.slice(1)}.`; break; } } },
  { id: 'restart', lasts: 25, at: (s, pick) => { const h = held(s); return classic(s) && h.length > 1 ? pick(h) : false; }, title: (h) => `An update restarts ${the(h)}`, text: (h) => `${cap(the(h))} is off for a while. You are still in it, and you get it back when it is up again.`, tip: 'One of our machines is restarting. Use another one until it is back.' },
  { id: 'visitor', lasts: 30, at: (s) => TALK[s.scenario.id] ?? false, title: (h) => `${personAt(h)} has a visitor`, text: () => 'A colleague stands at the desk and listens to everything. A strange call or letter would be talked over at once.', tip: 'Somebody is standing next to the person we need. Give it half an hour, or do something else first.' },
  { id: 'alone', lasts: 35, at: (s) => TALK[s.scenario.id] ?? false, title: (h) => `${personAt(h)} is alone in the office`, text: () => 'Everybody else has gone to eat. There is nobody to ask for a second opinion.', tip: 'The person we need is alone right now. This is a good moment to talk to them.' },
];
const BY_ID = new Map(SURPRISES.map((x) => [x.id, x]));

/** Two of them in every attack, at times and in an order drawn from the seed. */
export function plan(id: ScenarioId, seed: number): { at: number; order: string[] }[] {
  const r = rng(Math.imul(seed + 17, 1597334677) ^ id.length * 131); r(); r();
  const mix = () => { const xs = SURPRISES.map((x) => x.id); for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
  const short = id === 'unlocked-window';
  return [{ at: Math.round((short ? 16 : 28) + r() * (short ? 26 : 60)), order: mix() }, { at: Math.round((short ? 58 : 112) + r() * (short ? 34 : 100)), order: mix() }];
}

export function surprise(s: State): void {
  if (s.now && s.minute >= s.now.until) s.now = undefined;
  const next = s.ahead[0];
  if (s.side !== 'attacker' || !next || s.minute < next.at || s.now) return;
  const roll = rng(s.seed * 31 + s.minute), pick = <T,>(xs: T[]) => xs[Math.floor(roll() * xs.length)];
  for (const id of next.order) {
    if (s.surprised.has(id)) continue;
    const x = BY_ID.get(id)!, where = x.at(s, pick);
    if (!where) continue;
    const h = where === true ? '' : where;
    s.ahead.shift(); s.surprised.add(id);
    s.now = { id, title: x.title(h), text: x.text(h), tip: x.tip, since: s.minute, until: s.minute + x.lasts, ...(h ? { host: h } : {}) };
    emit(s, 'defender', 'info', { title: x.title(h), detail: x.text(h), from: h || 'soc', to: h || 'soc', seen: true });
    x.start?.(s, h);
    return;
  }
  // Nothing fits at this moment, so it waits for a better one.
  next.at = s.minute + 6;
}

/** How a surprise changes what is noticed, and what people believe. */
export const heatNow = (n: Now | undefined, m: { from?: string }, noise: number) => (!n ? 1 : n.id === 'drill' ? (noise >= 2 ? 0.5 : 0.8) : n.id === 'meeting' ? 0.65 : n.id === 'sweep' ? 1.3 : n.id === 'lunch' && m.from === n.host ? (noise >= 2 ? 1.7 : 1.1) : 1);
const TO_PEOPLE = new Set(['phone-call', 'fake-face', 'write-message', 'fake-page', 'push-sign-in', 'send-document']);
export const oddsNow = (n: Now | undefined, m: { to?: string; family?: string }) => (n?.host && m.to === n.host && TO_PEOPLE.has(m.family ?? '') ? (n.id === 'visitor' ? -0.3 : n.id === 'alone' ? 0.15 : 0) : 0);
/** How much better or worse a move is while it lasts. */
export function leanNow(n: Now | undefined, m: { id: string; from?: string; to?: string; noise?: number; family?: string }, heat: number): number {
  if (!n) return 0;
  const loud = (m.noise ?? 0) >= 2;
  switch (n.id) {
    case 'drill': return loud ? 60 : 0;
    case 'meeting': return loud ? 35 : 0;
    case 'sweep': return m.id === 'lay-low' ? (heat > 45 ? 500 : 0) : loud ? -90 : 0;
    case 'lunch': return m.from === n.host && loud ? -220 : 0;
    case 'visitor': case 'alone': return m.to === n.host && TO_PEOPLE.has(m.family ?? '') ? (n.id === 'visitor' ? -260 : 60) : 0;
    default: return 0;
  }
}
export const offline = (s: State, id: string) => s.now?.id === 'restart' && s.now.host === id;

