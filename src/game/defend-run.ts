import type { DefenseId, SegmentId } from '../sim/types';
import { deliver, innocentReason, letterFor, makeAlert, ownsUp, type AlertKind } from './alerts';
import { DEFENSE_BY_ID } from './defenses';
import { importance } from './rules';
import { classic, storyOf } from './stories';
import type { StepAct } from './story';
import { untie } from './steps';
import type { Show } from './types';
import type { Evidence } from '../tools/types';
import { FOUND, HUNT, LOST, SHUT } from './setup';
import { personAt } from '../content/inside';
import { addHeat, alarm, alive, cap, clock, luck, emit, host, KEYS, listed, moment, plural, span, the, whoLong, type Act, type KeyId, type State, type TrueAlert } from './state';

/** Carries out defender moves against the real city. */

export function sell(s: State, id: DefenseId): void {
  s.budget += DEFENSE_BY_ID[id].cost;
  s.defenses.delete(id);
  s.bought.delete(id);
}
export function buy(s: State, id: DefenseId): void {
  s.bought.add(id);
  s.budget -= DEFENSE_BY_ID[id].cost;
  s.defenses.add(id);
}

/** A machine is proven to be in the wrong hands. */
function confirm(s: State, h: string): void {
  if (!s.confirmed.has(h)) { if (s.side === 'attacker') alarm(s, FOUND, `security found you on ${the(h)}`); else addHeat(s, 9 * s.tuning.heat); }
  s.confirmed.add(h);
  s.suspected.delete(h);
  if (!s.knewAt.has(h)) s.knewAt.set(h, s.minute);
  s.cutAt.delete(h);
  if (!hidden(s, h)) s.proven.set(h, [...(s.stolen.get(h) ?? [])]);
  for (const a of s.alerts) if (a.host === h && a.state === 'new' && a.real) { a.state = 'confirmed'; a.handled ??= s.minute; a.finding ??= `${a.stopped ? 'This try was stopped, and somebody got in another way. ' : ''}${story(s, h)}`; }
}

/** Whether the records of a machine say where somebody went next. */
export const trailOf = (s: State) => s.difficulty === 'guided' || s.defenses.has('logging');
export const hidden = (s: State, h: string) => s.wiped.has(h) && !s.defenses.has('logging');
/** The records name another machine, so it deserves a look unless it was already cleared. */
function point(s: State, h: string, minute: number): void {
  if (s.confirmed.has(h) || s.status[h] === 'isolated' || s.status[h] === 'encrypted' || (s.checked.get(h)?.minute ?? -1) >= minute) return;
  s.suspected.add(h);
}

/** What the traces on a machine say: how they came, what they took and where they went next. */
function story(s: State, h: string): string {
  if (hidden(s, h)) return `Someone else controls ${the(h)}. The records were erased, so nobody can say what they took or where they went.`;
  const from = s.hops.filter((x) => x.to === h).at(-1), next = [...new Set(s.hops.filter((x) => x.from === h).map((x) => x.to))];
  const trail = trailOf(s);
  if (from) point(s, from.from, from.minute);
  if (trail) for (const x of s.hops) if (x.from === h) point(s, x.to, x.minute);
  const took = [...(s.stolen.get(h) ?? [])], strong = took.some((k) => k === 'helpdesk' || k === 'domain-admin' || k === 'local-admin'), program = took.some((k) => k === 'service' || k === 'build-key' || k === 'cloud-key');
  return [`Someone else controls ${the(h)}.`, from ? `They came from ${the(from.from)}.` : h === s.first ? 'This is where they first got in.' : 'They came straight in from outside, through a new door.',
    next.length ? (trail ? `From here they moved on to ${listed(next.map(the))}.` : 'They moved on to another machine, but the records here do not say which. Central logging would have told you.') : 'There is no sign that they moved on from here yet.',
    strong ? 'Administrator passwords were taken.' : program ? 'Keys that programs use were taken.' : ''].filter(Boolean).join(' ');
}

const visible = (s: State, h: string) => s.side === 'defender' || (s.infected.get(h) === 'admin' && s.status[h] === 'compromised');

/** Jobs that finish or fail. Looking and asking are not among them, and neither are the big levers. */
const FIDDLY = new Set(['isolate', 'restore', 'reset', 'disable', 'lock-backups', 'care']);
/** Careful work leaves people their tools, clumsy work takes a few more away. At 0.5 nothing changes. */
const price = (s: State) => 1 - (s.skill - 0.5) * 1.4;

/** Does the job, and lets the quality of the work show in the result. */
export function finishDefend(s: State, a: Act): void {
  const n = s.events.length, mine = s.side === 'defender', d = mine ? s.skill - 0.5 : 0, looks = a.group === 'investigate';
  if (d < 0 && !looks && FIDDLY.has(a.kind) && s.roll() < -d * (s.difficulty === 'guided' ? 0.3 : 0.5)) {
    emit(s, 'defender', 'defender', { title: 'That did not work', detail: `${a.kind === 'isolate' ? `The wrong cable. ${cap(the(a.to!))} is still online.` : 'One step was skipped, so nothing has changed.'} The time is gone. Try again, and take it slowly.`, seen: true, failed: true, from: 'soc', to: a.to || 'soc' });
    return;
  }
  if (d) for (const k of [a.kind === 'isolate' ? a.to! : a.kind === 'care' ? 'story' : a.kind]) if (['isolate', 'care', 'bridge', 'cables', 'outside'].includes(a.kind) && !looks) s.weight.set(k, price(s));
  const lost = s.lostWork;
  carryOut(s, a);
  if (d && s.lostWork > lost) s.lostWork = lost + (s.lostWork - lost) * price(s);
  const e = s.events[n];
  if (!e || !d) return;
  if (d > 0.15 && a.kind === 'isolate') e.detail += ' You did it cleanly, so fewer people lost their work.';
  if (d < -0.15 && a.kind === 'isolate') e.detail += ' You did not warn anyone, and more people lost their work than necessary.';
  if (d > 0 && looks && s.phase === 'live') e.detail += secondLook(s, d);
}

/** In these records the name and the deed make one sentence. */
const JOINED = new Set(['login', 'proof', 'traffic', 'blocked']);
/** What even hasty eyes have seen. It never says whether somebody is there. */
function glimpseOf(ev: Evidence, a: Act, n: number): string | undefined {
  if (ev.kind === 'call' && a.kind !== 'check') return undefined;
  const calm = ev.lines.filter((l) => !l.odd), lines = a.kind === 'check' ? [...ev.lines.filter((l) => l.odd).slice(0, 1), ...calm] : calm, l = lines[n];
  if (!l) return undefined;
  if (a.kind === 'look') return `${cap(l.what)} starts by itself here, and that is normal.`;
  const who = l.who && (a.kind !== 'check' || JOINED.has(ev.kind)) && !/^(an?|the|one|\d+) /i.test(l.what) ? `${l.who} ` : '';
  return `${cap(`${who}${l.what}`)}.${l.usual ? ` Usual: ${l.usual}.` : ''}`;
}
/** Below ordinary work the tool says that nothing is proven, and so does the game. The question stays open, and the next look is quicker. */
export function finishUnsure(s: State, a: Act, ev: Evidence): void {
  const was = s.glimpses.get(a.id) ?? { times: 0, seen: [] }, seen = glimpseOf(ev, a, was.times);
  s.glimpses.set(a.id, { times: was.times + 1, seen: seen ? [...was.seen, seen] : was.seen });
  emit(s, 'defender', 'defender', { title: `You are not sure yet about ${ev.where}`, detail: `Something was missed, so this proves nothing either way.${seen ? ` One thing you did see. ${seen}` : ''}${s.difficulty === 'guided' ? '' : heavyHands(s, 0.5 - s.skill)}`, seen: true, from: 'soc', to: a.to || 'soc' });
}
/** Nobody is left alone with a question for ever. After a few tries a colleague reads the same thing, and that takes longer. */
export const HELP_AFTER = (s: State) => (s.difficulty === 'guided' ? 2 : 3);
export function colleagueLooks(s: State, a: Act, where: string): void {
  s.glimpses.delete(a.id);
  emit(s, 'defender', 'defender', { title: 'A colleague looks with you', detail: `You ask somebody with fresh eyes about ${where}. It costs a few more minutes, and now you know.`, seen: true, from: 'soc', to: a.to || 'soc' });
  carryOut(s, a);
}

/** Clumsy searching can be felt on the other side, and whoever is there starts to hurry. Said whether or not somebody is. */
function heavyHands(s: State, d: number): string {
  if (s.roll() >= d * (classic(s) ? 0.5 : 2)) return '';
  const minutes = Math.round((classic(s) ? 8 : 20) + d * 60);
  s.attackIdleUntil = Math.min(s.attackIdleUntil, s.minute + 1);
  if (s.attackJob) s.attackJob.doneAt = Math.max(s.minute + 1, s.attackJob.doneAt - minutes);
  return ' You left the lights on while you looked. If somebody is watching, they will hurry now.';
}

/** What careful eyes find beside the thing they were looking for. */
function secondLook(s: State, d: number): string {
  const live = s.missed.filter((m) => (!classic(s) || s.infected.has(m.at)) && s.minute - m.minute < 240 && s.status[m.at] !== 'isolated' && s.status[m.at] !== 'encrypted' && !s.confirmed.has(m.at));
  if (!live.length || s.roll() >= d * 0.7) return '';
  const m = live.at(-1)!, before = s.alerts.length;
  s.missed = s.missed.filter((x) => x !== m);
  deliver(s, makeAlert(s, m.kind as AlertKind, m.at, true, m.from));
  return s.alerts.length > before ? ` You take your time, and one more thing catches your eye. It is about ${the(m.at)}, and no tool had reported it.` : '';
}

export function carryOut(s: State, a: Act): void {
  const to = a.to ?? '', mine = s.side === 'defender';
  const say = (title: string, detail: string, seen = mine, effects?: Parameters<typeof emit>[3]['effects']) =>
    emit(s, 'defender', 'defender', { title, detail, seen, effects, ...(to ? { from: 'soc', to } : { from: 'soc', to: 'soc' }) });

  if (a.kind === 'care') {
    const show = (title: string, detail: string, act?: Show) => emit(s, 'defender', 'defender', { title: mine ? title : FROM_OUTSIDE[a.id]?.[0] ?? asSecurity(title), detail: mine ? detail : FROM_OUTSIDE[a.id]?.[1] ?? detail, seen: true, show: act, from: 'soc', to: to || 'soc' });
    const kept = new Set(s.facts);
    // Asking somebody has one true answer at this moment, however often it is looked at.
    const roll = s.roll; let n = 0;
    if (a.group === 'investigate') s.roll = () => luck(s, `${a.id}${n++}`);
    (a as StepAct).care!.run(s, show);
    const p = mine ? storyOf(s)?.proven?.(s) : undefined;
    if (p && !s.alerts.some((x) => x.state === 'confirmed' && x.cure === p.cure)) s.alerts.push({ ...makeAlert(s, p.kind, p.host, true), minute: s.minute, id: `a${s.alerts.length + 1}`, state: 'confirmed', handled: s.minute, finding: p.finding, cure: p.cure });
    s.roll = roll;
    if (!mine && [...kept].some((f) => !s.facts.has(f))) alarm(s, LOST, `security decided to ${a.label[0].toLowerCase()}${a.label.slice(1).replace('you know', 'they know')}`);
    return;
  }
  switch (a.kind) {
    case 'check': {
      const alert = s.alerts.find((x) => x.id === a.id.slice(6))!;
      if (alert.state !== 'new') return say('Already explained', 'The machine behind this alert has been dealt with.');
      alert.handled = s.minute;
      return verdict(s, alert, say);
    }
    case 'look': {
      const infected = s.infected.has(to) && s.status[to] === 'compromised';
      const missed = infected && s.wiped.has(to) && !s.defenses.has('logging') && luck(s, a.id) < 0.5;
      if (infected && !missed) {
        confirm(s, to);
        note(s, to, 'Intruder found', false);
        if (to === 'vpn' && s.scenario.id === 'forgotten-login') s.oldLoginFound = true;
        return say(`${mine ? 'You find' : 'Security finds'} ${mine ? 'an intruder' : 'you'} on ${the(to)}`, mine ? story(s, to) : NOTICED, visible(s, to));
      }
      s.suspected.delete(to);
      note(s, to, missed ? 'Nothing found, but the records have holes' : 'Clean', !missed);
      const here = infected ? [] : s.alerts.filter((x) => x.host === to && x.state === 'new'), real = here.filter((x) => x.real), open = real.filter((x) => settleReal(s, x));
      for (const x of here) if (!x.real) { x.state = 'false-alarm'; x.handled = s.minute; x.finding = innocentReason(s, x); }
      if (!mine) return say(`Security searches ${the(to)} and misses you`, 'They went through every corner that they could think of. Your traces were not in any of them.', visible(s, to));
      if (open.length) return say(`Nobody is on ${the(to)}, and the alert is real`, [...new Set(open.map((x) => x.finding))].join(' '), visible(s, to));
      if (real.length) return say(`${cap(the(to))} looks clean`, `Every corner was searched. ${[...new Set(real.map((x) => x.finding))].join(' ')}`, visible(s, to));
      return say(`${cap(the(to))} looks clean`, missed ? 'Nothing found. Part of the diary on this machine is missing, which is strange.' : 'Every corner was searched. Nobody is hiding here.', visible(s, to));
    }
    case 'call': {
      const gone = storyOf(s)?.absent?.(s, to); if (gone) { s.facts.add(gone.fact); return say(gone.title, gone.detail, mine); }
      for (const x of s.alerts) if (x.host === to && x.state === 'new') { const v = storyOf(s)?.verdict?.(s, x); if (v?.said) {
        s.staffSaid.set(to, v.said); prove(s, x, v);
        // One call is enough for everything this person was asked about.
        for (const y of s.alerts) if (y !== x && y.host === to && y.state === 'new' && y.ask) { const w = storyOf(s)?.verdict?.(s, y); if (w) prove(s, y, w); else if (y.real) settleReal(s, y); else { y.state = 'false-alarm'; y.handled = s.minute; y.finding = innocentReason(s, y); } }
        return say(`${personAt(to) ? whoLong(to) : cap(the(to))} answers the phone`, `"${v.said}"`, mine); } }
      const odd = s.alerts.filter((x) => x.host === to && x.state === 'new' && x.ask);
      if (odd.length) {
        // The alarm is about something this person did or saw, so the answer is worth more than a guess.
        const inside = s.infected.has(to) && s.status[to] === 'compromised', failed = odd.find((x) => x.real && x.stopped);
        const said = inside ? (odd.some((x) => x.kind === 'login') ? 'No, that was not me. I was at lunch.' : s.hops.some((x) => x.to === to) ? 'The mouse moved by itself for a second. I thought it was the battery.' : 'I opened a document this morning. It was blank, so I closed it. Is that bad?')
          : failed ? REFUSED[failed.kind] ?? 'That was not me, and nothing came of it.' : odd[0].real ? sorry(odd[0]) : ownsUp(s, odd[0]);
        s.staffSaid.set(to, said);
        if (inside) { confirm(s, to); note(s, to, 'Intruder found', false); for (const x of odd) if (x.state === 'new') { x.state = 'confirmed'; x.handled = s.minute; if (x.real) x.finding = story(s, to); else { x.beside = true; x.finding = `The alert itself was harmless. ${innocentReason(s, x)} But you found something else there. ${story(s, to)}`; } } }
        else for (const x of odd) if (x.real) settleReal(s, x); else { x.state = 'false-alarm'; x.handled = s.minute; x.finding = x === odd[0] && !failed ? `${personAt(to) ?? 'The person at the desk'} explained it. "${said}"` : innocentReason(s, x); }
        if (!inside) note(s, to, 'The person explained the alert', true);
        return say(`${personAt(to) ? whoLong(to) : cap(the(to)).replace(' laptop', '')} answers the phone`, `"${said}"${odd.length > 1 ? ` That settles ${odd.length} alerts about ${the(to)}.` : ''}`, mine);
      }
      const bad = s.infected.has(to) && s.status[to] === 'compromised', first = !s.hops.some((h) => h.to === to), tells = bad && (first || luck(s, a.id) < 0.5);
      // Somebody who has already told everything does not say that nothing ever happened.
      const told = !tells && s.staffSaid.has(to) && s.alerts.some((x) => x.host === to && x.real && x.ask && (x.state === 'confirmed' || x.state === 'closed'));
      const said = told ? 'I have told you everything I know. Nothing new has happened since then.' : !tells ? 'Nothing strange today. The computer works fine.' : first ? 'I opened a document this morning. It was blank, so I closed it. Is that bad?' : 'The mouse moved by itself for a second. I thought it was the battery.';
      s.staffSaid.set(to, said);
      if (tells) confirm(s, to);
      const left = !tells && s.alerts.some((x) => x.host === to && x.state === 'new');
      return say(`${personAt(to) ? whoLong(to) : cap(the(to)).replace(' laptop', '')} answers the phone`, `"${said}"${left ? ' People do not see everything a computer does, so the alert stays open. Check the machine to settle it.' : ''}`, mine);
    }
    case 'hunt': {
      const zone = a.id.slice(5) as SegmentId, p = HUNT[s.difficulty] + (s.defenses.has('logging') ? 0.2 : 0) + (s.defenses.has('edr') ? 0.15 : 0);
      const found = alive(s).filter((h) => host(h).segment === zone && !s.confirmed.has(h) && luck(s, h) < p);
      found.forEach((h) => { confirm(s, h); note(s, h, 'Intruder found', false); });
      if (found.includes('vpn') && s.scenario.id === 'forgotten-login') s.oldLoginFound = true;
      if (found.length) moment(s, { title: 'The hunt paid off', learn: 'threat-hunting', good: mine, weight: 7, tag: 'hunt', lesson: `At ${clock(s.minute)} a search nobody had to ask for found an intruder on ${listed(found.map(the))}. No alarm had proved it before.` });
      return say(found.length ? `${mine ? 'Your' : 'The security team\'s'} hunt finds ${found.length === 1 ? 'an intruder' : 'intruders'}` : `${mine ? 'Your' : 'The security team\'s'} hunt finds nothing`, found.length ? `Traces of a stranger on ${listed(found.map(the))}.` : 'Every machine there looks normal. A careful intruder can still slip past a hunt.', mine);
    }
    case 'review':
      if (s.scenario.id === 'forgotten-login' && !s.closed.has('contractor')) { s.oldLoginFound = true; return say('One name matches nobody', 'A contractor who left two years ago still has a working login for the VPN and the warehouse system.', mine); }
      s.accountsChecked = true;
      return say('The list of accounts is tidy', s.keys.has('spare') && s.keys.delete('spare') ? 'One account had no owner. It was made today, and now it is closed.' : 'Every login belongs to someone who works here.', mine);
    case 'isolate': {
      if (s.status[to] === 'encrypted' || s.status[to] === 'isolated') return;
      const bad = s.infected.has(to), named = s.alerts.some((x) => x.host === to && x.cure && x.state === 'confirmed');
      const cost = importance(to);
      say(`${mine ? 'You cut' : 'Security cuts'} off ${the(to)}`, !mine ? 'You lose this machine. They know someone is here now.' : s.confirmed.has(to) ? 'Whoever was steering it is holding a dead rope.' : 'It cannot reach anything, and nothing can reach it.', mine || bad, [{ host: to, status: 'isolated' }]);
      if (mine && bad && s.attackJob?.act.kind === 'encrypt' && s.attackJob.act.from === to) moment(s, { title: 'You kept the lights on', learn: 'network-isolation', good: true, weight: 11, tag: 'saved', lesson: `Machines were about to be locked from ${the(to)}, and you cut it off in time. When files are being scrambled, acting first is right.` });
      s.cutAt.set(to, s.minute);
      s.suspected.delete(to);
      settleAlerts(s, to, `${mine ? 'You' : 'Security'} cut this machine off at ${clock(s.minute)}.`);
      // Losing a machine means they are certain, and the meter should say so.
      if (!mine && bad) alarm(s, LOST, `security cut off ${the(to)}`);
      const knew = s.knewAt.get(to), late = knew === undefined ? 0 : s.minute - knew, since = knew === undefined ? 0 : new Set(s.hops.filter((x) => x.from === to && x.minute > knew).map((x) => x.to)).size;
      if (mine && bad && late >= 20) moment(s, { minute: knew, title: `You knew about ${the(to)}, and waited`, learn: 'network-isolation', good: false, weight: 8 + since, tag: `late:${to}`,
        lesson: `At ${clock(knew!)} you had proof of an intruder on ${the(to)}. You cut it off ${span(late)} later. ${since ? `In that time they reached ${plural(since, 'more machine')} from there.` : 'They could have used every one of those minutes.'}` });
      else if (bad) moment(s, { title: `${cap(the(to))} was cut off`, learn: 'network-isolation', good: mine, weight: 6 + (host(to).segment === 'core' ? 2 : 0), tag: `cut:${s.moments.filter((m) => m.tag?.startsWith('cut:')).length < 2 ? to : 'more'}`,
        lesson: `At ${clock(s.minute)} ${the(to)} was taken off the network with the intruder still inside. ${mine ? 'That ended their hold on this one machine. The next question was where else they were.' : 'A second foothold somewhere else is what keeps an attack alive after this.'}` });
      else if (mine && named) moment(s, { title: `${cap(the(to))} was not the way in`, learn: 'network-isolation', good: false, weight: 5, tag: 'clean', lesson: `At ${clock(s.minute)} you cut off ${the(to)}. The alert was real, but they were using somebody's name and not this machine. Taking the name away is what ends that.` });
      else if (mine && !s.confirmed.has(to)) moment(s, { title: `${cap(the(to))} was healthy`, learn: 'network-isolation', good: false, weight: cost >= 5 ? 8 : 3, tag: cost >= 5 ? `clean:${to}` : 'clean', lesson: `At ${clock(s.minute)} you cut off ${the(to)}, and nobody was in it. ${cost >= 5 ? 'Many people lost their tools for nothing.' : 'One team lost time.'} A quick check would have told you.` });
      return;
    }
    case 'reconnect': {
      const bad = s.infected.has(to);
      s.cutAt.delete(to);
      say(`${mine ? 'You reconnect' : 'Security reconnects'} ${the(to)}`, 'Its connections are open again.', mine || bad, [{ host: to, status: bad ? 'compromised' : 'healthy' }]);
      if (bad) { s.confirmed.delete(to); moment(s, { title: 'The door was opened again', learn: 'incident-response', good: !mine, weight: 8, tag: 'reopen', lesson: `At ${clock(s.minute)} ${the(to)} went back on the network without being cleaned, and the intruder was still in it. Rebuild first, then reconnect.` }); }
      return;
    }
    case 'restore':
      if ((s.status[to] === 'encrypted' || s.status[to] === 'damaged') && s.backupsDead) return;
      s.infected.delete(to); s.confirmed.delete(to); s.wiped.delete(to);
      [`memory:${to}`, `search:${to}`, `look:${to}`, `loud:${to}`].forEach((k) => s.done.delete(k));
      for (const [d, at] of s.packed) if (at === to && !s.sent.has(d)) s.packed.delete(d);
      if (s.rigged === to) s.rigged = undefined;
      untie(s, storyOf(s), 'rebuilt', to);
      settleAlerts(s, to, `${mine ? 'You' : 'Security'} wiped and rebuilt this machine at ${clock(s.minute)}.`);
      s.stolen.delete(to); s.proven.delete(to); s.suspected.delete(to); s.cutAt.set(to, s.cutAt.get(to) ?? s.minute);
      note(s, to, 'Rebuilt from scratch', true);
      return say(`${mine ? 'You rebuild' : 'Security rebuilds'} ${the(to)}`, 'Everything on it was erased and set up fresh from a safe copy. It is back at work.', mine || s.known.has(to), [{ host: to, status: 'healthy' }]);
    case 'disable':
      s.closed.add('contractor');
      killKeys(s, ['contractor'], say, mine ? 'You close the old account' : 'Security closes the old account', 'It was forgotten for two years. Now it opens nothing.');
      if (mine) moment(s, { title: 'The forgotten account was closed', learn: 'T1078', good: true, weight: 6, tag: 'closed', lesson: `At ${clock(s.minute)} you closed a login that belonged to nobody. Doing this every month would have stopped the attack before it began.` });
      return;
    case 'reset': {
      const which = a.id.slice(6), sets: Record<string, KeyId[]> = { staff: ['staff'], admins: ['local-admin', 'helpdesk', 'domain-admin', 'spare', 'token'], programs: ['service', 'build-key', 'cloud-key'] };
      s.lostWork += which === 'staff' ? 1.5 : 3.5;
      if (which === 'admins') s.deskFooled = false;
      untie(s, storyOf(s), 'reset', which);
      killKeys(s, sets[which], say, `${mine ? 'You change' : 'Security changes'} ${which === 'staff' ? 'the office passwords' : which === 'admins' ? 'the administrator passwords' : 'the program keys'}`, `${which === 'programs' ? 'The old keys open nothing now.' : 'The old passwords are dead, and open sessions were closed too.'} Anyone already inside a machine is still there.`);
      return;
    }
    case 'bridge': s.bridgeUp = !s.bridgeUp; return say(`${mine ? 'You' : 'Security'} ${s.bridgeUp ? (mine ? 'raise' : 'raises') : mine ? 'lower' : 'lowers'} the server bridge`, s.bridgeUp ? 'Nothing crosses to the server island. Most of the company is waiting.' : 'The offices and the servers are joined again.', true);
    case 'cables': s.cablesStopped = !s.cablesStopped; return say(`${mine ? 'You' : 'Security'} ${s.cablesStopped ? (mine ? 'stop' : 'stops') : mine ? 'start' : 'starts'} the cable cars`, s.cablesStopped ? 'Nothing moves between the city and the cloud.' : 'The way up to the cloud is open.', true);
    case 'outside': s.outsideBlocked = !s.outsideBlocked; return say(`${mine ? 'You' : 'Security'} ${s.outsideBlocked ? (mine ? 'block' : 'blocks') : mine ? 'open' : 'opens'} the outside connection`, s.outsideBlocked ? 'Web, VPN and partner connections are cut. Orders from outside no longer arrive.' : 'The city talks to the world again.', true);
    case 'updates': s.updatesOff = !s.updatesOff; return say(`${mine ? 'You' : 'Security'} ${s.updatesOff ? (mine ? 'stop' : 'stops') : mine ? 'allow' : 'allows'} updates and the supplier's program`, s.updatesOff ? 'Nothing new is installed, and copies that came in with an update cannot wake.' : 'Machines get their fixes again.', true);
    case 'check-backups': {
      s.backupsChecked = true;
      const safe = s.defenses.has('immutable-backups') || s.backupsLocked;
      return say(s.backupsDead ? 'The backups are gone' : 'The backups work', s.backupsDead ? 'Every copy has been deleted.' : safe ? 'The copies are complete, and nobody can delete them.' : 'The copies are complete. But anyone with an administrator login could delete them all in one minute.', mine);
    }
    case 'lock-backups':
      if (s.backupsDead) return say('Too late for the backups', 'The copies were deleted before you could unplug one.', mine);
      s.backupsLocked = true;
      if (mine) moment(s, { title: 'A copy went offline', learn: 'immutable-backups', good: true, weight: 6, tag: 'offline', lesson: `At ${clock(s.minute)} you unplugged a full backup. From then on they could not take away your way back.` });
      return say('One full backup is offline', 'It sits in a locked cupboard. No password in the world can reach it.', mine);
  }
}

const note = (s: State, h: string, text: string, good: boolean) => s.checked.set(h, { minute: s.minute, note: text, good });
const stoppedText = (s: State, a: TrueAlert) => (s.side === 'attacker' ? 'They found traces of your attempt. It got you nowhere, and now they know that somebody tried.' : a.kind === 'report' ? `The letter said "${letterFor(s, a)?.from}", and somebody else had sent it. A person stopped it, and nobody got in this way.` : a.kind === 'desk' ? 'A real attack, and a person stopped it. Nobody got in this way.' : 'A real attack, and it did not work. Nobody got in this way. They may try another.');
/** A real alert whose cause is gone was still real, and nobody may call it stopped or harmless. */
/** What was carried out does not come back, and nobody may be told that all is well again. */
const carried = (s: State, a: TrueAlert) => a.kind === 'bulk' && !a.stopped && (s.sent.size > 0 || s.facts.has('out'));
const pastText = (s: State, a: TrueAlert) => (s.side === 'attacker' || a.stopped ? stoppedText(s, a) : carried(s, a) ? `It was real, and what left then is gone for good. ${inside(s) ? 'Whoever took it may still be somewhere else.' : 'Nobody is inside any more.'}` : inside(s) ? `It was real. Nobody is on ${the(a.host)} now, and whoever did it may still be somewhere else.` : 'It was real, and nobody is inside because of it now.');
/** Whether the attackers hold anything at all, a machine or somebody's trust. */
const inside = (s: State) => alive(s).length > 0 || !!storyOf(s)?.foothold?.(s);
const sorry = (a: TrueAlert) => (['odd-request', 'new-number', 'desk', 'new-payee', 'split-pay', 'big-pay'].includes(a.kind) ? 'Somebody asked me for something, and I helped. Now I think it was a stranger.' : 'That was not me. It has not happened again since.');

/** A person or an account turned out to be the way in. There is no machine to cut off, and the story decides what follows. */
function prove(s: State, a: TrueAlert, v: { finding: string; about?: string; cure?: string; then?: () => void }): void {
  a.state = 'confirmed'; a.handled = s.minute; a.finding = v.finding; if (v.about) a.about = v.about; if (v.cure) a.cure = v.cure;
  if (s.side === 'defender' && a.kind !== 'notice') note(s, a.host, 'An alert here was real', false);
  for (const x of s.alerts) if (x !== a && x.host === a.host && x.kind === a.kind && x.state === 'new' && x.real) { x.state = 'confirmed'; x.handled = s.minute; x.finding = v.finding; if (v.about) x.about = v.about; if (v.cure) x.cure = v.cure; }
  if (s.side === 'attacker') alarm(s, FOUND, `security understood an alert about ${the(a.host)}`);
  if (s.side === 'defender' && a.kind !== 'notice') moment(s, { title: 'You saw through it', learn: 'incident-response', good: true, weight: 7, tag: 'asked', lesson: `At ${clock(s.minute)} you found out that an alert about ${the(a.host)} was real. ${v.finding}` });
  v.then?.();
}
/** What an attacker can tell from the outside. They see that somebody acts, and never hear the answer. */
const FROM_OUTSIDE: Record<string, [title: string, detail: string]> = {
  'paper:port': ['Security has the port work from paper', 'Clipboards and radios come out of a cupboard. The port will feel a stop less now.'], 'screens:port': ['Security brings the port back to its screens', 'The clipboards go back into the cupboard.'],
  'ring:margot': ['Security rings the real Margot', 'You cannot hear what she says. If you used her name, your story may be over.'], 'release:payments': ['Security lets payments go out again', 'Finance is back at work.'],
  'recall:bank': ['Security rings the bank', 'They ask about every payment of the last hours. Money that is still on its way can be stopped.'], 'warn:finance': ['Security warns finance about fake faces', 'From now on, people there ask one more question.'],
  'ring:ruben': ['Security rings the real Ruben', 'You cannot hear what he says. If you are using his name, they may know it now.'], 'signout:admins': ['Security signs out every administrator', 'All sessions end at once. New keys are handed out in person, at the desk.'], 'freeze:phones': ['Security refuses new sign-in phones', 'Nobody can add a phone today, honest or not.'],
  'unshield:partner': ['Security opens the partner door again', 'Partners and customs papers move again.'], 'clear:partner': ['Security clears old files off the gateway', 'Most of the shelves are empty now.'],
};
/** "You pause every payment" is "Security pauses every payment" when the other side does it. */
const asSecurity = (t: string) => t.replace(/^You (\w+)/, (_, w: string) => `Security ${/(s|sh|ch|x)$/.test(w) ? `${w}es` : `${w}s`}`);

/** Closes every alert about a machine that has been dealt with, and says so. */
function settleAlerts(s: State, h: string, what: string): void {
  // Switching a machine off does not end a stolen login, so that alert stays open until the login is dealt with.
  const named = (x: TrueAlert) => s.side === 'defender' && x.state === 'new' && x.real && !x.stopped && x.kind !== 'notice' && !!storyOf(s)?.verdict?.(s, x);
  for (const x of s.alerts) if ((x.host === h && !x.about || x.about === h) && !named(x) && (x.state === 'new' || x.state === 'confirmed' && (!x.cure || x.kind === 'notice'))) {
    x.finding = x.finding ? `${x.finding} ${x.about ? what.replace('this machine', the(h)) : what}` : `${what} ${s.glimpses.has(`check:${x.id}`) ? 'You had looked at this alert, and you were not sure.' : 'Nobody had looked at this alert before that.'}`;
    x.state = 'closed'; x.handled ??= s.minute;
  }
}

/** What the attacker can tell from a machine they still control. */
const NOTICED = 'Someone from security just looked through this machine. Expect them to cut it off soon.';
/**
 * The one judgment about a real alert whose own machine is clean. A check, a search and a call all end here, so they can never disagree.
 * True when something still has to be done: a stolen name, or the machine that the alert came from.
 */
function settleReal(s: State, x: TrueAlert): boolean {
  x.handled = s.minute;
  const mine = s.side === 'defender', own = mine ? storyOf(s)?.verdict?.(s, x) : undefined;
  if (own) { prove(s, x, own); return true; }
  const from = x.stopped || !mine ? undefined : x.source;
  if (from && s.infected.has(from) && s.status[from] === 'compromised') {
    x.finding = `Nobody is on ${the(x.host)}. It came from ${the(from)}. ${story(s, from)}`; x.state = 'confirmed'; x.about = from;
    confirm(s, from); note(s, from, 'Intruder found', false); return true;
  }
  x.state = 'closed'; x.finding = pastText(s, x); return false;
}
/** What people say about a trick that they did not fall for. */
const REFUSED: Record<string, string> = { report: 'I did not trust that email, so I sent it to you. I never opened it.', script: 'A document wanted something from me, and I closed it.', login: 'That was not me. My screen asked for a second proof, and I said no.', desk: 'Somebody rang and wanted a new key. I asked for proof, and they hung up.', push: 'My phone asked me to say yes, again and again. I never did.', 'new-phone': 'I have only one phone, and it is here. I did not add another.', 'new-number': 'Somebody sent me a new number for a manager. I did not save it.', 'odd-request': 'Somebody asked me for something strange, and I said no.', 'new-payee': 'Somebody sent me a new bank account. I did not use it.', 'big-pay': 'Somebody wanted a lot of money at once. I asked first, and I did not pay.', 'split-pay': 'Somebody wanted many small payments. I asked first, and I did not pay.' };
type Say = (title: string, detail: string, seen?: boolean) => void;

function killKeys(s: State, keys: KeyId[], say: Say, title: string, detail: string): void {
  const dead = keys.filter((k) => s.keys.delete(k));
  // New logins get used on the same machines, so a machine the intruder still holds can give them up again.
  if (dead.length) for (const k of [...s.done]) if (k.startsWith('memory:')) s.done.delete(k);
  if (dead.length) moment(s, { title: 'Stolen passwords stopped working', learn: 'password-reset', good: s.side === 'defender', weight: 6, tag: 'reset', lesson: `At ${clock(s.minute)} ${dead.map((k) => KEYS[k].name[0].toLowerCase() + KEYS[k].name.slice(1)).join(' and ')} stopped working when the locks were changed.` });
  if (dead.length && s.side === 'attacker') alarm(s, SHUT, 'security changed a password that you were using');
  say(title, detail, s.side === 'defender' || dead.length > 0);
}

function verdict(s: State, alert: TrueAlert, say: Say): void {
  const mine = s.side === 'defender';
  const own = storyOf(s)?.verdict?.(s, alert);
  if (own) {
    prove(s, alert, own);
    // A stolen name and a taken machine are two problems, so each gets its own card and its own way out.
    if (mine && s.infected.has(alert.host) && s.status[alert.host] === 'compromised') {
      const h = alert.host, what = story(s, h); confirm(s, h); note(s, h, 'Intruder found', false); own.finding = `${own.finding} The machine itself is taken as well. ${what}`;
      if (!s.alerts.some((x) => x.host === h && x.state === 'confirmed' && !x.cure)) s.alerts.push({ ...makeAlert(s, 'remote', h, true), minute: s.minute, id: `a${s.alerts.length + 1}`, state: 'confirmed', handled: s.minute, finding: what });
    }
    return say(mine ? (alert.kind === 'notice' ? 'The warning is about your program' : `The alert is real: ${own.name ?? the(alert.host)}`) : alert.kind === 'notice' ? 'Security read about the hole' : 'Security is onto your story', mine ? own.finding : 'They asked the right person the right question. Expect them to act.', true);
  }
  const h = alert.host, inside = s.infected.has(h) && s.status[h] === 'compromised', seen = visible(s, h);
  const beside = !alert.real && inside;
  if (beside) { alert.beside = true; alert.finding = `The alert itself was harmless. ${innocentReason(s, alert)} But you found something else there. ${story(s, h)}`; }
  if (!alert.real && !inside) {
    alert.state = 'false-alarm';
    alert.finding = innocentReason(s, alert);
    note(s, h, 'Alert explained, nothing wrong', true);
    return say('A false alarm', alert.finding, s.side === 'defender');
  }
  if (inside) {
    alert.finding ??= `${alert.real && alert.stopped ? 'This try was stopped, and somebody got in another way. ' : ''}${story(s, h)}`;
    alert.state = 'confirmed';
    confirm(s, h);
    note(s, h, 'Intruder found', false);
    if (h === 'vpn' && s.scenario.id === 'forgotten-login' && !s.closed.has('contractor')) { s.oldLoginFound = true; alert.finding += ' They used the login of a contractor who left two years ago.'; }
    return say(mine ? (beside ? `You find an intruder on ${the(h)}` : `The alert is real: ${the(h)}`) : `Security finds you on ${the(h)}`, mine ? alert.finding! : NOTICED, seen);
  }
  // The records name the machine it came from, and somebody may still be sitting there.
  if (settleReal(s, alert)) return say(`The alert is real, and it leads to ${the(alert.about!)}`, alert.finding!, seen);
  if (s.side === 'attacker') alarm(s, 2, `security followed an alert about ${the(h)}`); else addHeat(s, 3 * s.tuning.heat);
  return say(carried(s, alert) ? `Files were stolen from ${the(h)}` : alert.stopped || !mine ? `Someone tried ${the(h)}` : `The alert was real: ${the(h)}`, alert.finding!, s.side === 'defender');
}
