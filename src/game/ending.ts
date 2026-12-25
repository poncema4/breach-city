import { alive, cap, clock, emit, listed, moment, plural, span, the, type Moment, type State } from './state';
import { spokenName } from './defenses';
import { finishDefend } from './defend-run';
import { storyOf } from './stories';
import { goals, uptime } from './rules';
import type { Ending, Side } from './types';

export type Reason = 'goal' | 'lights-out' | 'settled' | 'caught' | 'time' | 'locked-out' | 'gave-up' | 'stopped-work' | 'no-way';

export function finishGame(s: State, winner: Side, reason: Reason): void {
  if (s.phase === 'over') return;
  // Whoever is setting up a machine when the attackers leave gets to finish it.
  const job = s.atWork;
  s.atWork = undefined;
  if (job && winner === 'defender' && s.status[job.to ?? ''] === 'isolated' && (job.kind === 'restore' || job.kind === 'reconnect' && !s.infected.has(job.to!))) finishDefend(s, job);
  s.phase = 'over';
  const encrypted = Object.values(s.status).filter((x) => x === 'encrypted' || x === 'damaged').length;
  const stillIn = alive(s).length, stolen = s.sent.size > 0, work = uptime(s);
  const lost = encrypted + stillIn;
  const how = outcome(s, winner === s.side, reason, work);
  const mark = grade(s, winner, encrypted, work, how), missed = missedBy(s, winner, encrypted, work, mark);
  const e: Ending = {
    winner, ...core(s, winner, reason), grade: mark, ...(missed ? { missed } : {}),
    machinesLost: lost, dataStolen: stolen || s.facts.has('out'), recoverable: !s.backupsDead, uptime: work, turningPoints: [],
  };
  const facts = storyOf(s)?.report?.(s, work, lost);
  if (facts) e.facts = facts;
  e.outcome = how;
  const said = tale(s, winner === s.side, how, work, reason);
  if (said.title) e.title = said.title;
  // The day gets a word when it really changed something.
  // The first words after an attack that worked say so, and say what it was all for.
  const won = s.side === 'attacker' && winner === 'attacker' ? `You won. This is what you came for: ${s.aim.prize}.` : '';
  const caught = s.side === 'attacker' && (reason === 'caught' || reason === 'locked-out') ? `They caught you.${s.blame ? ` ${lastSign(s.blame)}` : ''}` : '';
  e.summary = [won || caught, e.summary, said.text, s.dayHits > 1 ? s.day.after : ''].filter(Boolean).join(' ');
  if (s.side === 'defender') defenderMoments(s, winner, work, reason); else attackerMoments(s, winner, reason);
  e.turningPoints = choose(s.moments, winner === s.side).map(({ minute, title, lesson, learn, good }) => ({ minute, title, lesson: untimed(lesson), learn, good }));
  s.ending = e;
  if (s.side === 'defender' && ['gave-up', 'time', 'settled', 'stopped-work'].includes(reason)) closing(s, reason);
}

/** What tipped the scales. A step is named by its label, and everything else is a sentence of its own. */
const lastSign = (b: string) => (/^[A-Z]/.test(b) ? `What gave you away in the end was ${b.startsWith('Try ') ? `trying ${b.slice(4)}` : `trying to ${b[0].toLowerCase()}${b.slice(1)}`}.` : `It was over when ${b}.`);

/** The day never just stops. Somebody says why it is over, and what still lies on the desk. */
function closing(s: State, reason: Reason): void {
  const { alerts, machines } = leftOpen(s), late = alerts > 1 ? `${alerts} alerts are still unanswered` : alerts ? 'One alert is still unanswered' : '';
  const off = machines.length ? `${machines.length < 4 ? listed(machines.map(the)) : plural(machines.length, 'machine')} still ${machines.length > 1 ? 'wait' : 'waits'} to be rebuilt` : '';
  const inside = alive(s), found = inside.length ? `Your own people find somebody still inside ${listed(inside.map(the))} and throw them out.` : '';
  const rest = found ? `${found}${late ? ` ${cap(late)}.` : ''}${off ? ` ${cap(off)}.` : ''}` : late && off ? `${late}, and ${off}. The night shift takes over from here.` : late || off ? `${cap(late || off)}. The night shift takes over from here.` : 'Nothing is left open on your desk.';
  const why = reason === 'gave-up' ? ['They pack up and leave', 'The strange traffic stops, and nobody knocks any more.'] : reason === 'time' ? ['The outside experts arrive', inside.length ? 'They go through every machine.' : 'They go through every machine, and they find no way back in for the attackers.']
    : reason === 'settled' ? ['They take what they can and leave', 'After that, the strange traffic stops.'] : ['The company calls it a day', 'Too much has been switched off for too long, and people are sent home.'];
  emit(s, 'defender', 'info', { title: why[0], detail: `${why[1]} ${rest}`, from: 'soc', to: 'soc', seen: true });
}

/** What happened, in the words of the story or of the assignment. */
function core(s: State, winner: Side, reason: Reason): { title: string; summary: string } {
  if (reason === 'goal' && s.aim.won) return { title: s.aim.won[0], summary: s.aim.won[s.side === 'attacker' ? 1 : 2] };
  return storyOf(s)?.ending?.(s, winner === s.side, reason) ?? words(s, winner, reason);
}
const cuts = (s: State) => s.events.filter((e) => e.side === 'defender' && e.effects[0]?.status === 'isolated' && s.everInfected.has(e.effects[0].host));
const broken = (s: State) => !!s.task.kept && (!s.task.kept(s) || s.task.floor !== undefined && Math.round(uptime(s)) < s.task.floor);
/** Something was taken back from the attacker on the way, a machine aside: a password, a phone, somebody's trust. */
const tookBack = (s: State) => [...s.ever].some((f) => !s.facts.has(f)) || s.facts.has('thrown-out') || (s.tries.get('exposed') ?? 0) > 0 || s.moments.some((m) => m.tag === 'reset');

/** Five ways a game can go. Read from what really happened in it. */
function outcome(s: State, won: boolean, reason: Reason, work: number): NonNullable<Ending['outcome']> {
  if (s.side === 'attacker') {
    if (won) return cuts(s).length >= 2 || s.peakHeat >= 78 || s.minute > s.deadline * 0.75 ? 'price' : 'clean';
    const left = s.aim.goals!(s).filter((g) => !g.done).length;
    return s.reached >= 3 || left < s.aim.goals!(s).length ? 'near' : s.reached <= 1 && s.minute < 420 ? 'early' : 'over';
  }
  if (won) return broken(s) || work < 80 || s.everInfected.size >= 5 || s.facts.has('saved') ? 'price' : 'clean';
  if (reason === 'stopped-work') return 'over';
  return s.knewAt.size || s.facts.has('seen-admin') || s.alerts.some((a) => a.real && a.kind !== 'notice' && (a.state === 'confirmed' || a.finding?.includes('Someone else controls') || a.finding?.includes('Someone is pretending'))) ? 'near' : 'early';
}

/** Why nobody knew. An alert that was answered is never called a riddle, and a try that was stopped is not what lost the day. */
function unread(s: State, time: string): string {
  const real = s.alerts.filter((a) => a.real && a.kind !== 'notice'), worked = real.filter((a) => !a.stopped), open = worked.find((a) => a.state === 'new'), stopped = real.length - worked.length;
  if (open) return `The alert that mattered came after ${span(open.minute)}, from ${the(open.host)}. Nobody ever found out what it meant.`;
  if (worked.length) return 'You dealt with the alerts that mattered, and they still found another way.';
  if (stopped) return `${stopped === 1 ? 'One try was' : `${cap(plural(stopped, 'try', 'tries'))} were`} stopped. The one that worked never rang a bell, so nobody knew about it.`;
  return s.alerts.length ? `Only harmless alarms rang in ${time}. What they did made no sound at all.` : `No alarm rang in ${time}.`;
}

/** One or two sentences that belong to this game and to no other. */
function tale(s: State, won: boolean, how: NonNullable<Ending['outcome']>, work: number, reason: Reason): { title?: string; text: string } {
  const lost = [...new Set(cuts(s).map((e) => e.effects[0].host))], last = cuts(s).at(-1)?.effects[0].host, inside = alive(s), first = s.first ? the(s.first) : undefined, time = span(s.minute), peak = Math.round(s.peakHeat);
  const open = s.aim.goals!(s).find((g) => !g.done), low = (t: string) => t[0].toLowerCase() + t.slice(1), plain = s.aim.id === 'classic';
  if (s.side === 'attacker') {
    const took = plain && won ? '' : ` It took ${time}.`;
    if (how === 'clean') return { text: `${took} ${lost.length ? `They cut you off once, at ${the(last!)}, and it changed nothing.` : tookBack(s) ? 'They took something back from you on the way, and it changed nothing.' : peak < 45 ? `Suspicion never went above ${peak} of 100, and nobody ever cut you off.` : 'Nobody ever cut you off.'}`.trim() };
    if (how === 'price') return { title: 'You did it, and they will remember you', text: `${took} ${lost.length ? `They threw you out of ${plural(lost.length, 'machine')} on the way, the last time out of ${the(last!)}.` : `Suspicion reached ${peak} of 100, and somebody has your traces on a list.`}`.trim() };
    if (how === 'near') return { title: 'One step short', text: `It ended after ${time}, ${s.facts.has('saved') ? 'and the bank had called the money back' : `and this was still open: ${low(open!.text)}`}.${last && reason === 'locked-out' && !s.blame ? ` Losing ${the(last)} decided it.` : ''}` };
    const talked = !s.everInfected.size && ['contact', 'believes', 'clerk', 'admin', 'guest'].some((f) => s.ever.has(f));
    if (how === 'early') return { title: s.everInfected.size || talked ? 'Over before it began' : 'You never got in', text: talked ? `After ${time} somebody had believed you, and you had nothing in your hands.` : s.everInfected.size ? `After ${time} you had ${plural(s.everInfected.size, 'machine')} behind you and nothing in your hands.` : `After ${time} no door had opened for you.` };
    return { text: `After all that time you were still busy with this: ${low(s.aim.plan[s.reached])}.` };
  }
  const promise = s.task.kept ? (broken(s) ? (won ? s.task.sorry! : s.task.lost ?? s.task.sorry!) : won ? (!s.first && s.task.none) || s.task.proud! : '') : '';
  if (won) {
    const later = [...new Set(s.doors)].filter((h) => h !== s.first).at(-1);
    const story = first ? `It began at ${first}${later ? `, they found another way in at ${the(later)}` : ''}, and ${lost.length ? `you cut off ${lost.length === 1 ? the(last!) : plural(lost.length, 'machine')} ${inside.length ? `along the way. ${inside.some((h) => lost.includes(h)) ? `They came back later, and they still held ${listed(inside.map(the))} until the very end` : `They still held ${listed(inside.map(the))} until the very end`}` : reason === 'gave-up' ? 'to end it' : 'along the way'}` : inside.length ? `they still held ${listed(inside.map(the))} until the very end` : Object.values(s.status).includes('encrypted') ? 'they locked what they could reach before they left' : 'it ended there'}.` : s.entriesUsed ? `They tried ${plural(s.entriesUsed, 'time')} to get in during ${time}.` : `They never found a way in during ${time}.`;
    return { ...(how === 'price' ? { title: broken(s) ? 'You won the day and lost the promise' : 'Saved, with a few scars' } : {}), text: `${story} ${promise || (work < 80 ? `Only ${work}% of the work got done.` : '')}`.trim() };
  }
  if (how === 'near') { const h = [...s.knewAt.entries()].at(-1); return { title: 'So close', text: `${h ? `You had found them on ${the(h[0])} after ${span(h[1])}, and they were still faster.` : `You knew who was behind it, and they were still faster.`} ${promise}`.trim() }; }
  if (how === 'early') return { title: 'They were faster', text: `${unread(s, time)} ${promise}`.trim() };
  return { text: promise };
}

/** Clean hands lift a grade, clumsy ones cost one. Ordinary work changes nothing. */
const hands = (s: State) => (s.workCount ? s.workSum / s.workCount : 0.5);
/** How many choices were close to the best one on offer. */
const sense = (s: State) => (s.picks ? s.wise / s.picks : 1);
/** What the same work is worth in each story, so that ordinary work with good choices is a B everywhere. */
const PAR: Record<State['scenario']['id'], Record<Side, number>> = {
  invoice: { attacker: 0, defender: -23 }, 'forgotten-login': { attacker: 1, defender: -23 }, 'trusted-update': { attacker: 1, defender: -24 }, 'helpful-assistant': { attacker: -11, defender: -26 },
  'cold-port': { attacker: -1, defender: -25 }, 'help-desk-call': { attacker: 1, defender: -28 }, 'familiar-face': { attacker: -11, defender: -19 }, 'unlocked-window': { attacker: -5, defender: -27 },
};
/** Defending gets much harder with the level, so the same result is worth more there. A win by ordinary work is a C, and clean work makes it an A or a B. */
const HARDER: Record<State['difficulty'], number> = { guided: 0, standard: 16, expert: 20 };
/** On Standard the attackers spread quickly in these two, whatever anybody does, so machines lost there weigh a little less. */
const SPREADS: Partial<Record<State['scenario']['id'], number>> = { 'forgotten-login': 9, 'trusted-update': 6 };
/** Alerts nobody answered and machines nobody cleaned, when the day ends. */
export const leftOpen = (s: State) => ({ alerts: s.alerts.filter((a) => a.state === 'new').length, machines: Object.entries(s.status).filter(([, x]) => x === 'isolated').map(([h]) => h) });

/** The one thing that cost the most points, in one sentence. It counts with the same numbers as the grade. */
function missedBy(s: State, winner: Side, encrypted: number, work: number, mark: Ending['grade']): string | undefined {
  if (mark === 'S' || mark === 'D') return undefined;
  if (winner !== s.side) return 'You lost this one, and only a win earns more than a C.';
  const next = mark === 'A' ? 'an S' : mark === 'B' ? 'an A' : 'a B', cost: [number, string][] = [
    [(0.9 - hands(s)) * 36, `Steadier hands with the tools were missing for ${next}.`],
    [(1 - sense(s)) * 30, `Better choices were missing for ${next}, because a stronger move was often on offer.`]];
  // The very best grade has two gates of its own, and points alone do not open them.
  if (mark === 'A' && hands(s) < 0.7) return cost[0][1];
  if (mark === 'A' && sense(s) < 0.75) return cost[1][1];
  if (s.side === 'attacker') {
    const cut = s.moments.filter((m) => m.tag?.startsWith('cut:')).length, walls = s.moments.filter((m) => m.tag?.startsWith('block:')).length;
    cost.push([(s.peakHeat - 25) * 0.5, `Suspicion climbed to ${Math.round(s.peakHeat)} of 100, and that kept you from ${next}.`], [(s.minute / s.deadline - 0.2) * 12, `It took ${span(s.minute)}, and a quicker attack would have come closer to ${next}.`], [cut * 2, `They cut you off on the way, and that kept you from ${next}.`], [walls * 2, `You ran into ${plural(walls, 'defense')}, and that kept you from ${next}.`]);
  } else {
    const open = leftOpen(s), left = open.alerts + open.machines.length, n = s.everInfected.size;
    cost.push([n * 2.5 + encrypted * 2, `They got into ${plural(n, 'machine')}, and that kept you from ${next}.`], [(100 - work) * 0.9, `Only ${work}% of the work got done, and that kept you from ${next}.`], [Math.min(12, left * 2), `${left === 1 ? 'One alert or machine was' : `${left} alerts and machines were`} still open at the end, and that kept you from ${next}.`], [broken(s) ? 14 : 0, `You had promised something and could not keep it, and that kept you from ${next}.`],
      [s.sent.size * 20 + (storyOf(s)?.harm?.(s) ?? 0), s.sent.size || ['out', 'gone', 'paid', 'spare-gone', 'got-pay', 'got-customs', 'got-quotes'].some((f) => s.facts.has(f)) ? `Something got lost that you cannot get back, and that kept you from ${next}.` : `The strangers were believed for a while before you found out, and that kept you from ${next}.`]);
  }
  return cost.sort((a, b) => b[0] - a[0])[0][1];
}

function grade(s: State, winner: Side, encrypted: number, work: number, how: Ending['outcome']): Ending['grade'] {
  // A game that was lost before it really began is the one thing that always gets the lowest grade, and a win never does.
  if (winner !== s.side && how === 'early') return 'D';
  const won = winner === s.side, own = (hands(s) - 0.5) * 36 - (1 - sense(s)) * 30 + PAR[s.scenario.id][s.side];
  let x: number;
  if (s.side === 'attacker') {
    if (!won) return goals(s).some((g) => g.done) || s.done.has('took-dc') ? 'C' : 'D';
    const cut = s.moments.filter((m) => m.tag?.startsWith('cut:')).length, walls = s.moments.filter((m) => m.tag?.startsWith('block:')).length;
    x = 100 - s.peakHeat * 0.5 - (s.minute / s.deadline) * 12 - cut * 2 - walls * 2 + own;
  } else {
    if (!won) return !s.backupsDead && s.sent.size === 0 && !s.facts.has('gone') && !s.facts.has('out') && work > 60 ? 'C' : 'D';
    const open = leftOpen(s);
    x = 100 - s.everInfected.size * 2.5 - encrypted * 2 - s.sent.size * 20 - (storyOf(s)?.harm?.(s) ?? 0) - (100 - work) * 0.9 - Math.min(12, (open.alerts + open.machines.length) * 2) - (broken(s) ? 14 : 0) + own + HARDER[s.difficulty] + (s.difficulty === 'standard' ? SPREADS[s.scenario.id] ?? 0 : 0);
  }
  // The best grade asks for all of it: a good result, clean hands and good choices.
  if (x >= 85 && hands(s) >= 0.7 && sense(s) >= 0.75) return 'S';
  return x >= 70 ? 'A' : x >= 50 ? 'B' : 'C';
}

function words(s: State, winner: Side, r: Reason): { title: string; summary: string } {
  const me = s.side === 'attacker', t = span(s.minute), n = plural(s.everInfected.size, 'machine'), dark = Object.values(s.status).filter((x) => x === 'encrypted').length;
  const dark0 = me && s.backupsDead, open = me ? s.aim.goals!(s).find((g) => !g.done)?.text : undefined;
  const toll = s.done.has('encrypted') ? `${n} to break in, ${dark} locked` : n;
  switch (r) {
    case 'goal':
      if (me) return { title: s.done.has('encrypted') ? 'The city goes dark' : 'You got what you came for', summary: `It took ${t}: ${toll}. ${backups(s)}Now look at the moments where one ordinary defense would have ended it.` };
      return { title: s.done.has('encrypted') ? 'The city goes dark' : 'They got what they came for', summary: `The attack took ${t}: ${toll}. ${s.done.has('encrypted') ? 'Every screen shows the same message.' : 'The stolen data cannot be called back.'} ${backups(s)}There were moments when it could have been stopped.` };
    case 'no-way': return { title: 'The way is closed', summary: s.deadEnd ?? 'Nothing you can still do leads to your goal.' };
    case 'lights-out': if (s.backupsDead) return dark0 ? { title: 'Dark, and too early', summary: `The machines are locked and the backups are gone. But one thing was still open: ${open![0].toLowerCase()}${open!.slice(1)}. Nobody gets another step after the lights go out.` } : { title: 'Dark, but not beaten', summary: 'The machines were locked and the backups are gone. Still, the attackers left without what they came for, and the company builds everything up again by hand.' };
      return me ? { title: 'Dark, but not beaten', summary: 'You locked the machines without finishing the job. They restore from clean copies and never pay you.' } : { title: 'Dark, but not beaten', summary: 'The machines were locked, but the attackers did not get everything they needed. You have clean copies, so the company rebuilds instead of paying.' };
    case 'settled': if (!dark) return me ? { title: 'You settle for scraps', summary: 'You leave with what you have. It is a bad day for a few people and not the end of the company.' } : { title: 'They leave with little', summary: 'Every way forward was closed, so they gave up and left. The company keeps going.' };
      return me ? { title: 'You settle for scraps', summary: `You lock ${plural(Object.values(s.status).filter((x) => x === 'encrypted').length, 'machine')} and leave. It is a bad day for a few people and not the end of the company.` } : { title: 'They leave with little', summary: 'Every way forward was closed, so they locked what they could reach and left. The company keeps going.' };
    case 'caught': return { title: 'They found you', summary: `The security team had seen enough. They cut every line at once, and you are out.` };
    case 'time': return me ? { title: 'The night is over', summary: 'You ran out of time. A full check of every machine found what you left behind.' } : { title: 'You held on', summary: 'Outside experts arrive and sweep the city from end to end. The attackers never reached their goal.' };
    case 'locked-out': return { title: 'Every door is closed', summary: s.everInfected.size ? `You held ${n} and lost ${s.everInfected.size === 1 ? 'it' : 'them all'}, and no way back in is left.` : 'You never held a machine, and no way in is left.' };
    case 'gave-up': return { title: 'They gave up', summary: alive(s).length ? `They got into ${n} and found no way to go on. After ${t} they went looking for an easier city.` : s.everInfected.size ? `They got into ${n}, and you pushed them out again.${dark ? ` ${plural(dark, 'machine')} ${dark === 1 ? 'stays' : 'stay'} locked until somebody rebuilds ${dark === 1 ? 'it' : 'them'}.` : ''} After ${t} they went looking for an easier city.` : `They tried ${plural(s.entriesUsed, 'way')} in and ${s.entriesUsed === 1 ? 'it did not work' : 'none of them worked'}. After ${t} they went looking for an easier city.` };
    case 'stopped-work': return { title: 'The city stopped itself', summary: 'So much was switched off for so long that the company could not work. The attackers did not need to do it for you.' };
  }
  return winner === 'attacker' ? { title: 'The attack succeeds', summary: '' } : { title: 'The attack fails', summary: '' };
}

/** A dark city with living backups is a very different morning. */
function backups(s: State): string {
  if (!s.done.has('encrypted')) return '';
  if (s.backupsDead) return 'The backups are gone too, so there is nothing to rebuild from. ';
  return `The backups survived, so the company can rebuild its machines in weeks or months without paying for a key. ${s.sent.size ? 'What was stolen stays stolen, and that is the threat that remains. ' : ''}`;
}

function defenderMoments(s: State, winner: Side, work: number, reason: Reason): void {
  // Knowing and not acting costs more than never having seen it, so say which one it was.
  const known = [...s.knewAt].filter(([h, at]) => s.infected.has(h) && !s.cutAt.has(h) && s.minute - at >= 10 && !cuts(s).some((e) => e.effects[0].host === h))
    .map(([h, at]) => ({ h, at, since: new Set(s.hops.filter((x) => x.from === h && x.minute > at).map((x) => x.to)).size })).sort((a, b) => b.since - a.since);
  for (const { h, at, since } of known.slice(0, 2)) moment(s, { minute: at, title: `You knew about ${the(h)}, and left it connected`, learn: 'network-isolation', good: false, weight: 10 + since, tag: `knew:${h}`,
    lesson: `At ${clock(at)} you had proof of an intruder on ${the(h)}. It was still connected ${span(s.minute - at)} later. ${since ? `From there they reached ${plural(since, 'more machine')}.` : 'Cutting it off takes a few minutes.'}` });

  let waits = 0;
  for (const a of s.alerts) if (a.real && !a.stopped) {
    const knew = s.knewAt.get(a.host);
    if (a.handled === undefined && knew !== undefined) continue;
    const until = a.handled ?? s.minute, wait = until - a.minute, spread = new Set(s.hops.filter((h) => h.minute > a.minute && h.minute <= until).map((h) => h.to)).size;
    const later = s.hops.some((h) => h.from === a.host && h.minute > until);
    const more = spread ? `While it waited they reached ${plural(spread, 'more machine')}.` : later ? 'They moved on from there later, before anyone stopped them.' : 'You were lucky that they did not move on from there.';
    const tag = `wait:${waits < 2 ? a.host : 'more'}`;
    const tried = s.glimpses.get(`check:${a.id}`)?.times;
    if (a.handled === undefined && tried && wait >= 10) { waits++; moment(s, { minute: a.minute, title: `${cap(the(a.host))} stayed a question`, learn: 'incident-response', good: false, weight: 8 + spread, tag, lesson: `At ${clock(a.minute)} an alert about ${the(a.host)} came in, and it was real. You read it ${tried > 1 ? `${tried} times` : 'once'} in a hurry and never knew for certain. ${spread ? more : 'A slower look would have told you.'}` }); }
    else if (a.handled === undefined && wait >= 25) { waits++; moment(s, { minute: a.minute, title: `Nobody looked at ${the(a.host)}`, learn: 'incident-response', good: false, weight: 8 + spread, tag, lesson: `At ${clock(a.minute)} an alert about ${the(a.host)} came in, and it was real. It was never checked. ${spread ? more : 'The attackers were free to carry on.'}` }); }
    else if (a.handled !== undefined && wait >= (s.difficulty === 'guided' ? 45 : 20)) { // guided advice takes one thing at a time, and nobody is blamed for following it
      waits++; moment(s, { minute: a.minute, title: `${cap(the(a.host))} had to wait`, learn: 'incident-response', good: false, weight: 6 + spread, tag, lesson: `The alert about ${the(a.host)} waited ${span(wait)}. ${more}` }); }
    else if (a.handled !== undefined && a.finding?.includes('Someone else controls')) moment(s, { minute: until, title: `Quick eyes on ${the(a.host)}`, learn: 'incident-response', good: true, weight: 5, tag: 'quick', lesson: `The alert about ${the(a.host)} was checked within ${span(Math.max(1, wait))}. The faster you know, the less there is to clean up.` });
  }
  // Guided advice keeps doors shut for a while, and nobody is blamed for following it.
  if (s.shutAll >= 180 && s.difficulty !== 'guided') moment(s, { title: 'You kept the city shut', learn: 'network-isolation', good: false, weight: 12, tag: 'shut', lesson: `For ${span(s.shutAll)} the big switches were off. That stops an attack, and it does not end one, because attackers simply wait. The quiet is there to clean machines and change passwords, and then the city has to open again.` });
  // Silence is not safety, and nobody can know that from the silence itself.
  const rang = new Set(s.alerts.filter((a) => a.real).map((a) => a.host)), silent = [...s.everInfected].filter((h) => !rang.has(h));
  if (silent.length >= 2 && !s.defenses.has('edr')) moment(s, { title: `Silence took ${plural(silent.length, 'machine')}`, learn: 'edr', good: false, weight: 9, tag: 'silent', lesson: `Nothing rang when they took ${listed(silent.slice(0, 4).map(the))}${silent.length > 4 ? ' and others' : ''}. Endpoint detection watches every machine and would have reported most of it. During the day, a hunt is the way to look where nothing rings.` });
  const blind = winner === 'attacker' ? storyOf(s)?.overlooked?.(s) : undefined;
  if (blind) moment(s, { ...blind, good: false, weight: 12, tag: 'overlooked' });
  // Only the last cut ends an attack, and only when it really did.
  const last = s.moments.filter((m) => m.tag?.startsWith('cut:')).at(-1);
  if (reason === 'gave-up' && last && !alive(s).length) { last.lesson = last.lesson.replace(/That ended their hold.*$/, 'By the end they had nothing left to hold on to.'); last.weight += 2; }
  const dark = Object.values(s.status).filter((x) => x === 'encrypted' || x === 'damaged').length;
  if (work < 80 && s.lostWork < (100 - work) / 2) moment(s, { title: 'The attackers stopped the work', learn: 'immutable-backups', good: false, weight: 7, tag: 'work', lesson: `${dark ? `They locked ${plural(dark, 'machine')}, and only` : 'Only'} ${work}% of normal work got done. ${s.backupsDead ? 'The backups were gone as well, so there was no quick way back.' : 'Safe backups shorten a day like this from weeks to days.'}` });
  else if (work < 80) moment(s, { title: 'The company paid for the safety', learn: 'network-isolation', good: false, weight: 7, tag: 'work', lesson: `Only ${work}% of normal work got done. Cutting everything off does stop an attacker, and it stops everyone else too. Cut small, cut early, and reconnect clean machines quickly.` });
  else if (winner === 'defender') moment(s, { title: 'Work went on', learn: 'incident-response', good: true, weight: 3, tag: 'work', lesson: `${work}% of normal work got done during an attack. Most people went home without knowing how close it was.` });
  if (!s.defenses.has('logging')) fill(s, { title: 'Too many alarms, too little detail', learn: 'logging', good: false, weight: 1, lesson: 'Without central logging every tool tells its own small story, and false alarms eat the time you need for real ones.' });
  fill(s, { title: 'Alarms are not the only eyes', learn: 'threat-hunting', good: winner === 'defender', weight: 0.5, lesson: 'Some steps of this attack never raised an alarm. Searching without waiting for one is how quiet intruders are found.' });
  fill(s, { title: 'What you bought set the stage', learn: s.defenses.size ? [...s.defenses][0] : 'least-privilege', good: s.defenses.size > 0, weight: 0.4, lesson: s.defenses.size ? `Before the day began you chose ${spokenName([...s.defenses][0])}. Good preparation makes the attacker slower, and slow attackers get caught.` : 'You opened the city with no defenses at all. Even one of them would have forced the attackers to find another way.' });
}

function attackerMoments(s: State, winner: Side, r: Reason): void {
  if (r === 'caught') moment(s, { title: 'The noise added up', learn: 'edr', good: false, weight: 9, tag: 'end', lesson: `By ${clock(s.minute)} too many loud steps had come too close together. Lying low, or choosing the slower move, would have let the alerts grow old.` });
  if (r === 'time') moment(s, { title: 'Too slow', learn: 'threat-hunting', good: false, weight: 9, tag: 'end', lesson: 'Waiting is safe for a while. But every hour inside is another hour in which somebody might look, and sooner or later somebody does.' });
  if (r === 'lights-out' && s.backupsDead) moment(s, { title: 'Too early', learn: 'T1486', good: false, weight: 9, tag: 'end', lesson: 'You turned out the lights before the job was done. It is the loudest step of all, and there is nothing after it.' });
  else if (r === 'lights-out') moment(s, { title: 'They had a way back', learn: 'immutable-backups', good: false, weight: 9, tag: 'end', lesson: 'You turned out the lights while clean backups still existed. A company that can restore does not have to pay.' });
  if (r === 'no-way') moment(s, { title: 'The door closed for good', learn: 'emergency-patching', good: false, weight: 9, tag: 'end', lesson: 'An attack that lives from one hole ends with the fix. Whoever leaves nothing behind in time has to start over somewhere else.' });
  if (r === 'locked-out') moment(s, { title: 'No second way in', learn: 'incident-response', good: false, weight: 9, tag: 'end', lesson: `At ${clock(s.minute)} ${cuts(s).length ? 'the last machine was cut off' : 'the last way in was closed'} and there was nothing to fall back on. Defenders win by finding every foothold, not only the first.` });
  if (r === 'settled') moment(s, { title: 'You stopped early', learn: 'T1486', good: false, weight: 8, tag: 'end', lesson: 'Locking a few laptops hurts, but the company goes on. That is why defenders work so hard to keep one lost laptop from becoming a lost company.' });
  if (winner === 'attacker' && s.peakHeat < 50 && !s.events.some((e) => e.side === 'defender' && e.seen && /^Security (finds you|cuts off)/.test(e.title))) moment(s, { title: 'Nobody noticed', learn: 'logging', good: true, weight: 6, tag: 'quiet', lesson: `Suspicion never went above ${Math.round(s.peakHeat)} out of 100. Some real intruders stay inside for weeks this way, which is why defenders search without waiting for an alarm.` });
  else if (s.peakHeat > 60) moment(s, { title: 'It got warm', learn: 'threat-hunting', good: false, weight: 5, tag: 'warm', lesson: `Suspicion climbed to ${Math.round(s.peakHeat)} out of 100. Quieter moves and a pause now and then keep the security team busy with something else.` });
  if (!s.everInfected.size) {
    fill(s, { title: 'It was about people', learn: 'call-back', good: winner === 'attacker', weight: 1, lesson: 'You did not break into a single computer. Everything depended on what people believed, and one call to a number they already know can end that.' });
    fill(s, { title: 'Trust runs out', learn: 'deepfakes', good: false, weight: 0.5, lesson: 'A false name works only while nobody asks the real person. The longer it is used, the more likely that somebody does.' });
  } else fill(s, { title: 'One machine was never the point', learn: 'segmentation', good: winner === 'attacker', weight: 1, lesson: 'The first machine you touched was worth almost nothing. The danger is in what it can reach, and that is exactly what walls inside a network limit.' });
  if (s.everInfected.size) fill(s, { title: 'Real logins did most of the work', learn: 'least-privilege', good: winner === 'attacker', weight: 0.5, lesson: 'Once inside, an attacker mostly uses ordinary logins that belong to someone else. The fewer powerful logins lie around, the harder the next step gets.' });
  fill(s, { title: 'Someone was watching', learn: 'logging', good: false, weight: 0.4, lesson: 'Every step leaves a trace somewhere. If the records are kept in one safe place, the whole story can be read later.' });
}

const fill = (s: State, m: Omit<Moment, 'minute'>) => { if (s.moments.length < 3) moment(s, m); };

/** The screen prints the time beside each moment, so the text does not have to say it again. */
const untimed = (t: string) => cap(t.replace(/^(At|By) \d+h \d\dm,? /, ''));

/** The heaviest six, never all of one kind, in the order they happened. */
function choose(all: Moment[], won: boolean): Moment[] {
  // The same headline twice says nothing new, so the heavier one stays.
  const sorted = [...all].sort((a, b) => b.weight - a.weight || a.minute - b.minute).filter((m, i, xs) => xs.findIndex((x) => x.title === m.title) === i), out: Moment[] = [];
  for (const good of [won, !won]) out.push(...sorted.filter((m) => m.good === good).slice(0, good === won ? 3 : 2));
  for (const m of sorted) if (out.length < 5 && !out.includes(m)) out.push(m);
  return out.sort((a, b) => a.minute - b.minute);
}
