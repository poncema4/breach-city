import type { Evidence, ToolJob } from '../types';

/** What the rules say is really there, in the form the tools need. A puzzle never adds anything hostile of its own to it. */

export type Real = Evidence['lines'][number];
export const odds = (ev?: Evidence): Real[] => ev?.lines.filter((l) => l.odd) ?? [];
/** In these records the name and the deed make one sentence. In all others the deed stands alone, and the name is the machine. */
const JOINED = new Set(['login', 'proof', 'traffic', 'blocked']);
export const doer = (l: Real, kind: Evidence['kind']) => (l.who && JOINED.has(kind) && !l.what.startsWith(l.who) && !/^(an?|the|one|\d+) /i.test(l.what) ? l.who : '');
/** "1h 05m, Nadia signed in from the VPN gateway" */
export const spoken = (l: Real, kind: Evidence['kind']) => { const who = doer(l, kind), text = kind === 'call' && !l.odd ? `"${l.what}"` : `${who ? `${who} ` : ''}${l.what}`; return `${l.at ? `${l.at}, ${text}` : text[0].toUpperCase() + text.slice(1)}`; };
/** A busy day has many honest alerts, and the same sentence after each of them would be tiring. */
const PLAIN_ENDS = ['Odd is not the same as bad.', 'Now you know, and nobody has to worry.', 'Most strange things at work turn out like this.', 'You can close it and look at the next one.', 'It was worth a look, and it was honest.'];
const plainEnd = (ev: Evidence) => PLAIN_ENDS[[...`${ev.where}${odds(ev)[0]?.what ?? ''}${odds(ev)[0]?.at ?? ''}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % PLAIN_ENDS.length];
/** What the finished work adds up to. It agrees with what the game says next. */
export function told(ev: Evidence, found: boolean): string {
  if (!found) return 'You looked, and you cannot be sure yet. Reading it once more costs less than being wrong.';
  if (ev.kind === 'call' && !odds(ev).length) return ev.leads === 'unclear' ? 'No answer is not an answer. Try somebody who sits nearby.' : 'You asked, you listened and you wrote it down. Nothing in it sounds strange.';
  if (!odds(ev).length) return ev.leads === 'intruder' ? 'The records show nothing odd, and still something is wrong here.' : 'You looked at everything, and nothing is out of place. Knowing that for certain is worth the time.';
  if (ev.letter && ev.leads === 'harmless') return 'Every part of the letter matches the list. A strange letter can still be an honest one.';
  if (ev.over && ev.kind === 'call') return 'That was real. A stranger was at work there, and that is over now.';
  if (ev.over) return 'You found a real trace. Nobody is on this machine now, and that says nothing about the others.';
  if (ev.beside) return 'The alert has a plain reason. Beside it you found something that does not belong.';
  return ev.leads === 'intruder' ? 'You found the part that does not belong, and no honest reason explains it.' : ev.leads === 'tried' ? 'You found a real attempt, and it was stopped. Nobody got in this way.' : ev.leads === 'harmless' ? `You found the odd part, and it has a plain reason. ${plainEnd(ev)}` : 'You found the odd part. The records do not say why it is there, so somebody has to ask.';
}
/** From here on the engine trusts the work. Below it, a careful person would say "I am not sure". */
export const SURE = 0.5;
export function summary(job: ToolJob, skill: number): { title: string; lines: { text: string; because?: string; odd?: boolean }[] } | undefined {
  const ev = job.evidence;
  if (ev) {
    if (skill < SURE) return { title: 'Not sure yet', lines: [{ text: 'Something was missed, so this proves nothing either way.' }] };
    const said = ev.kind === 'call' ? ev.lines.filter((l) => !l.odd && !ev.lines.some((o) => o.because?.includes(l.what))) : [], found = [...odds(ev), ...said], title = ev.kind === 'call' && ev.leads === 'harmless' ? 'What you wrote down' : !found.length ? 'Nothing out of place' : ev.beside ? 'A harmless alert, and an intruder' : ev.leads === 'intruder' ? 'What gives them away' : ev.over ? (ev.kind === 'call' ? 'Real, and over by now' : 'Real, and gone from here') : ev.leads === 'tried' ? 'A real attempt, stopped in time' : ev.leads === 'harmless' ? (ev.letter ? 'Strange, and honest' : 'Odd, with a plain reason') : 'Odd, and still open';
    return { title, lines: found.length ? found.slice(0, 3).map((l, i) => ({ text: ev.letter && ev.kind === 'mail' ? `${ev.letter.from}, sent from ${ev.letter.reallyFrom}` : ev.kind === 'account' && l.who && /^review/.test(job.move.id) ? `${l.who}, ${l.what}` : ev.kind === 'search' && /^hunt/.test(job.move.id) && l.who ? `${l.who} ${l.what}` : spoken(l, ev.kind), because: found.findIndex((x) => x.because === l.because) === i ? l.because : undefined, odd: ev.leads === 'intruder' && !l.plain })) : [{ text: /^hunt/.test(job.move.id) ? `Nothing strange passed your posts on ${ev.where}.` : `Everything about ${ev.where} is as it should be.` }] };
  }
  const lines = (job.move.clues ?? []).slice(0, 4).map((c) => ({ text: /^Line \d/.test(c.label) ? c.text : `${c.label}: ${c.text}`, odd: c.odd }));
  return lines.length ? { title: /^check/.test(job.move.id) ? 'What the records say' : 'What you know so far', lines } : undefined;
}
/** Minutes from "1h 05m" or "09:14". */
export const minutes = (at = '') => { const m = /(\d+)(?:h |:)(\d+)/.exec(at); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
export const stamp = (m: number, like = '0h') => (like.includes('h') ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
/** Ordinary life of other people, to lie around the real lines. */
export const DAILY: [what: string, usual: string][] = [['opened the orders app', 'many times a day'], ['printed shipping labels', 'many times a day'], ['read the company news', 'most people do'], ['saved a file to the shared folder', 'many times a day'], ['locked the screen', 'at every break'], ['checked the company mail', 'many times a day'], ['booked a truck', 'part of the job'], ['joined a video meeting', 'most days'], ['signed in at the usual desk', 'always this one'], ['opened the route map', 'part of the job'], ['asked for the weather', 'most days'], ['searched for a customer', 'many times a day'], ['closed a delivery', 'part of the job'], ['opened the lunch menu', 'most people do']];
const CLOCK = /breakfast|lunch|morning|evening|night|noon|day\b|week|month|quarter|spring|year|first of|after \d+ days/i, PLAIN = ['nothing new here', 'seen many times before', 'part of the job', 'happens all the time'];
/** An ordinary line must never look odd because of a clock the player cannot check. */
export const habit = (l: Real, i: number) => (l.odd ? (/help desk/.test(l.usual ?? '') && /ITD-\u2060?\d|help desk/i.test(l.what) ? 'these two rarely talk to each other' : l.usual ?? 'never seen before') : l.usual && !CLOCK.test(l.usual) ? l.usual : l.usual && /all day|every day|many times|several times/.test(l.usual) ? l.usual : PLAIN[i % PLAIN.length]);
