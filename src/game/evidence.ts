import { personAt } from '../content/inside';
import type { Evidence, Habits } from '../tools/types';
import { harmlessFor, letterFor, said, type AlertKind } from './alerts';
import { memoryOf, neighbours, writtenOn } from './rules';
import { carryOut, hidden, trailOf } from './defend-run';
import { DEFENSE_BY_ID } from './defenses';
import { habitsOf } from './people';
import type { StepAct } from './story';
import { TRACES } from './traces';
import { actor, alive, cap, clock, host, KEYS, the, whoLong, type Act, type State, type TrueAlert } from './state';

/**
 * What a tool shows. It is worked out by doing the job once on a copy of the game, so the hands find exactly
 * what the game will say afterwards. Nothing in the real game changes.
 */

type Line = Evidence['lines'][number];

/** A copy deep enough to play one move on. */
function twin(s: State): State {
  const c = { ...s } as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(c)) c[k] = v instanceof Map ? new Map(v) : v instanceof Set ? new Set(v) : k === 'alerts' || k === 'arriving' ? (v as TrueAlert[]).map((a) => ({ ...a })) : Array.isArray(v) ? [...v] : k === 'status' ? { ...(v as object) } : v;
  c.usual = new Map(); c.skill = 0.5;
  return c as unknown as State;
}

const before = (minute: number, n: number) => clock(Math.max(1, minute - n));
const byKind = (a: TrueAlert): { who?: string; ordinary: Line[]; odd: Line } => {
  const t = TRACES[a.kind as AlertKind], who = personAt(a.host), name = cap(t.who === 'person' ? actor(a.host) : the(a.host));
  return { ...(who ? { who: whoLong(a.host) } : {}),
    ordinary: (host(a.host).kind !== 'workstation' && t.calmServer || t.calm).map(([what, usual], i) => ({ at: before(a.minute, 34 - i * 21), who: name, what, usual })),
    odd: { at: clock(a.minute), who: name, what: said(t.odd, a).replace(/^./, (c) => c.toLowerCase()), usual: t.usual, odd: true } };
};
/** The steps an intruder left on a machine, no more and no less than the finding tells. */
const spots = (s: State, h: string): Line[] => {
  const who = cap(the(h)), usual = 'these two never talk';
  if (hidden(s, h)) return [{ who, what: 'lost some pages of its diary', usual: 'the diary has no gaps', odd: true, because: 'The records were erased, so nobody can say where they came from or where they went.' }];
  const from = s.hops.filter((x) => x.to === h).at(-1), next = [...new Map(s.hops.filter((x) => x.from === h).map((x) => [x.to, x])).values()];
  return [
    ...(from ? [{ at: clock(from.minute), who, what: `was entered from ${the(from.from)}`, usual, odd: true, because: `This is how they came in, from ${the(from.from)}.` }] : []),
    ...(!next.length ? [] : trailOf(s) ? next.map((x) => ({ at: clock(x.minute), who, what: `went on to ${the(x.to)}`, usual, odd: true, because: `From here they moved on to ${the(x.to)}.` }))
      : [{ at: clock(next[0].minute), who, what: 'went on to another machine, and its name is missing', usual, odd: true, because: 'The records here do not say which machine it was. Central logging would have told you.' }])];
};
const STARTERS: [string, string][] = [['the clock in the corner', 'starts with every machine'], ['the antivirus', 'starts first, and should'], ['the printer helper', 'came with the printer'], ['the update service', 'IT put it there'], ['the backup helper', 'runs once a night'], ['the phone program', 'opens every morning']];

/** A line without a name in front of it is a sentence of its own, so it begins with a capital letter. */
export function evidenceFor(s: State, a: Act): Evidence | undefined {
  const ev = look(s, a), alone = (l: Line) => !l.who || !NAMED.has(ev!.kind) || l.what.startsWith(l.who) || /^(an?|the|one|\d+) /i.test(l.what);
  return ev && { ...ev, lines: ev.lines.map((l) => (alone(l) ? { ...l, what: cap(l.what) } : l)) };
}
/** In these records the name and the deed make one sentence. */
const NAMED = new Set<Evidence['kind']>(['login', 'proof', 'traffic', 'blocked']);
function look(s: State, a: Act): Evidence | undefined {
  if (s.phase !== 'live') return undefined;
  if (a.side === 'attacker') return forAttacker(s, a);
  if (a.group !== 'investigate') return undefined;
  const t = twin(s), n = t.events.length;
  carryOut(t, a);
  const told = t.events[n], to = a.to ?? '', where = a.to ? the(a.to) : a.label, who = a.to && personAt(a.to) ? whoLong(a.to) : undefined;
  if (!told) return undefined;
  const wasIn = (h: string) => t.confirmed.has(h) && !s.confirmed.has(h), after = (x: TrueAlert) => t.alerts.find((y) => y.id === x.id)!;

  if (a.kind === 'check') {
    const alert = s.alerts.find((x) => x.id === a.id.slice(6))!, x = after(alert), k = byKind(alert), tr = TRACES[alert.kind as AlertKind], letter = letterFor(s, alert), lines = [...k.ordinary];
    if (!alert.real) lines.push({ ...k.odd, because: said(harmlessFor(s, alert).why, alert), ...(x.beside ? { plain: true } : {}) });
    else lines.push({ ...k.odd, because: alert.stopped && x.state === 'confirmed' ? 'This try was stopped, and somebody got in another way.' : alert.stopped || x.state === 'closed' ? (alert.stopped ? 'It was a real attempt, and it was stopped before anyone got in.' : 'It was real, and nobody is on this machine now.') : tr.bad });
    if (s.day.marks?.includes(alert.kind)) lines.unshift({ what: `note for today: ${DAY_LINE[s.day.id] ?? s.day.title.toLowerCase()}`, usual: 'only today' });
    const intruder = x.state === 'confirmed' || wasIn(alert.host);
    // The trail can lead to another machine, and then its records are the ones that tell the story.
    const there = x.about ?? alert.host;
    if (intruder && s.infected.has(there)) lines.push(...spots(s, there));
    if (intruder && !alert.real && !spots(s, alert.host).length) lines.push(STRANGER);
    return { kind: tr.kind, where, ...(k.who ? { who: k.who } : {}), lines, ...(letter ? { letter } : {}), ...(x.beside ? { beside: true } : {}), leads: intruder ? 'intruder' : alert.real ? 'tried' : 'harmless', ...(alert.real && !alert.stopped && !intruder ? { over: true } : {}), says: told.detail };
  }
  if (a.kind === 'look') {
    const found = wasIn(to) || told.title.includes('intruder'), gap = told.detail.includes('diary'), pick = host(to).lot[0] + s.seed;
    const lines: Line[] = [0, 1, 2, 3].map((i) => STARTERS[(pick + i) % STARTERS.length]).map(([what, usual]) => ({ who: cap(the(to)), what, usual }));
    for (const x of s.alerts) if (x.host === to && x.state === 'new' && !found && !gap) lines.push({ ...byKind(x).odd, because: after(x).finding ?? 'Nothing came of it.' });
    if (found) lines.push(STRANGER, ...spots(s, to));
    // A clean machine can still hold a real alert, and the search says what the check would say.
    const was = found || gap ? [] : s.alerts.filter((x) => x.host === to && x.state === 'new' && x.real), leads = was.some((x) => after(x).state === 'confirmed'), over = !leads && was.some((x) => !x.stopped);
    for (const there of new Set(was.map((x) => after(x).about))) if (there && s.infected.has(there)) lines.push(...spots(s, there));
    if (gap) lines.push({ who: cap(the(to)), what: 'some pages of the diary are missing', usual: 'the diary has no gaps', odd: true, because: 'Somebody or something erased them. That proves nothing yet.' });
    return { kind: 'search', where, ...(who ? { who } : {}), lines, ...(over ? { over: true } : {}), leads: found || leads ? 'intruder' : gap ? 'unclear' : was.length ? 'tried' : 'harmless', says: told.detail };
  }
  if (a.kind === 'hunt') {
    const zone = a.id.slice(5), found = alive(s).filter((h) => host(h).segment === zone && wasIn(h)), quiet = Object.keys(s.status).filter((h) => host(h).segment === zone && !found.includes(h) && !['isolated', 'encrypted'].includes(s.status[h])).slice(0, 6);
    return { kind: 'search', where: a.label.replace(/^Hunt across /, ''), leads: found.length ? 'intruder' : 'harmless', says: told.detail, lines: [
      ...quiet.map((h, i): Line => ({ who: cap(the(h)), what: ['does what it does every day', 'answers the usual questions', 'talks to its usual neighbors'][i % 3], usual: 'the same as last week' })),
      ...found.map((h): Line => ({ who: cap(the(h)), what: 'talks to somebody outside in a steady beat', usual: 'it is quiet at this hour', odd: true, because: `Someone else controls ${the(h)}.` }))] };
  }
  if (a.kind === 'review') {
    const odd = told.title.includes('nobody') ? { who: 'J. Tillman, contractor', what: 'can still sign in at the VPN gateway and the warehouse system', usual: 'left the company two years ago', odd: true, because: 'Nobody works under this name any more.' }
      : told.detail.includes('no owner') ? { who: 'S. Miller, consultant', what: 'can sign in from outside', usual: 'was made today', odd: true, because: 'Nobody in the company knows this person.' } : undefined;
    const staff = ['fin-03', 'dsp-01', 'sal-02', 'hrs-01', 'itd-03', 'leg-02'].map((h): Line => ({ who: whoLong(h), what: 'has one login', usual: 'works here' }));
    if (odd) staff.splice((s.seed + s.minute) % staff.length, 0, odd);
    return { kind: 'account', where: 'the list of accounts', lines: staff, leads: odd ? 'intruder' : 'harmless', says: told.detail };
  }
  // Somebody picks up the phone. What they say is what the game will write down.
  const quote = told.detail.match(/"([^"]+)"/)?.[1] ?? told.detail, open = s.alerts.filter((x) => x.state === 'new' && (x.host === to || a.kind === 'care')), closed = open.filter((x) => after(x).state !== 'new');
  const bad = wasIn(to) || [...t.facts].some((f) => f.startsWith('seen-') && !s.facts.has(f)) || closed.some((x) => after(x).state === 'confirmed') || told.detail.includes('Someone is pretending') || told.detail.includes('Somebody else is using');
  const tried = !bad && closed.some((x) => x.real);
  // What turned out to be harmless gives nobody away, so it does not stand beside the proof.
  const telling = bad ? closed.filter((x) => after(x).state === 'confirmed') : [...closed].sort((x, y) => Number(y.real) - Number(x.real));
  return { kind: 'call', where, ...(who ? { who } : {}), says: told.detail, ...(tried && closed.some((x) => x.real && !x.stopped) ? { over: true } : {}), leads: bad ? 'intruder' : tried ? 'tried' : /not pick up/.test(told.title) ? 'unclear' : 'harmless',
    lines: [...telling.slice(0, 2).map((x): Line => ({ ...byKind(x).odd, because: after(x).finding })), { who: who ? personAt(to) : cap(where), what: quote, ...(bad ? { odd: true, because: 'That does not fit, and somebody else is behind it.' } : {}) }] };
}
/** What a log says about a special day. It explains a lot, and it proves nothing. */
const DAY_LINE: Record<string, string> = {
  payday: 'pay letters go out to everybody', audit: 'the auditors sign in and read along', analyst: 'the new analyst has set the alarms to very strict', storm: 'half the company works from home', 'open-day': 'the new staff page has thousands of visitors', training: 'people report letters after the course',
  updates: 'updates run and machines restart', 'new-phones': 'new phones are handed out', leak: 'a list of leaked passwords went around', flu: 'half the security team is ill', move: 'the VPN gateway is being moved', holiday: 'a stand-in does the work of a colleague', visit: 'a supplier visit is booked', customer: 'a new customer sends hundreds of papers',
};
const STRANGER: Line = { what: 'a program without a maker starts with the machine', usual: 'every other one has a name you know', odd: true, because: 'Nobody here installed it. It opens a line to a stranger.' };

/** For the attacker: whose passwords lie here, which machines can be seen, who reads the letter. */
function forAttacker(s: State, a: Act): Evidence | undefined {
  const at = a.from && a.from !== 'internet' ? a.from : a.to ?? '', where = at ? the(at) : a.label, who = a.to && personAt(a.to) ? whoLong(a.to) : undefined;
  const logins = (ks: readonly string[], what: string): Line[] => ks.map((k) => ({ who: KEYS[k as keyof typeof KEYS].name, what, usual: `Opens: ${KEYS[k as keyof typeof KEYS].opens[0].toLowerCase()}${KEYS[k as keyof typeof KEYS].opens.slice(1)}`, odd: true, because: s.keys.has(k as never) ? 'You have this one already.' : 'This is new to you.' }));
  switch (a.kind) {
    case 'memory': { const ks = memoryOf(s, a.from!); return { kind: 'account', where, ...(personAt(at) ? { who: whoLong(at) } : {}), lines: logins(ks, 'was left in memory'), leads: ks.some((k) => !s.keys.has(k)) ? 'intruder' : 'harmless' }; }
    case 'search': { const w = writtenOn(s, a.from!); return { kind: 'files', where, lines: [{ what: 'a lunch menu from spring' }, { what: 'notes about a printer' }, ...(w.by ? [] : logins(w.keys, 'is written in a settings file'))], leads: !w.by && w.keys.some((k) => !s.keys.has(k)) ? 'intruder' : 'harmless' }; }
    case 'study': return { kind: 'files', where, leads: 'intruder', lines: [...s.defenses].map((d) => ({ who: DEFENSE_BY_ID[d].name, what: 'protects this company' })) };
    case 'look': return { kind: 'traffic', where, leads: 'intruder', lines: neighbours(s, a.from!).filter((h, i, all) => !s.known.has(h) && all.indexOf(h) === i).map((h) => ({ who: cap(the(h)), what: host(h).about })) };
    case 'go': return a.key ? { kind: 'login', where: the(a.to!), ...(who ? { who } : {}), leads: a.locked ? 'harmless' : 'intruder', lines: logins([a.key], 'you hold this login') } : undefined;
  }
  if (!who && !(a as StepAct).step) return undefined;
  const h = a.to && habitsOf(a.to);
  return h ? { kind: a.kind === 'mail' || a.family === 'write-message' ? 'mail' : 'call', where: the(a.to!), ...(who ? { who } : {}), leads: 'unclear', lines: [{ who: h.name, what: `trusts ${h.trusts}` }, { who: h.name, what: `waits for ${h.waitsFor}` }, { who: h.name, what: `is busy ${h.busy} and alone ${h.alone}` }] } : undefined;
}
export type { Evidence, Habits };
