import type { DefenseId } from '../sim/types';
import { HOSTS } from '../sim/world';
import { deliver, makeAlert, type AlertKind } from './alerts';
import { READERS } from './attack-moves';
import { DEFENSE_BY_ID, spokenName } from './defenses';
import { beginStep, finishStep, loudness } from './steps';
import { FAIL, foeOf } from './setup';
import { heatToday, oddsToday } from './day';
import { heatNow, oddsNow, TO_PEOPLE } from './surprises';
import type { StepAct } from './story';
import type { LessonId } from './lessons';
import { attackHolds, cutOff, DATASETS, memoryOf, neighbours, opens, pathAllowed, portWall, protocolFor, writtenOn } from './rules';
import { personAt } from '../content/inside';
import { alarm, rise, convinced, share, addHeat, cap, clock, emit, held, host, KEYS, listed, moment, plural, the, them, their, They, they, whoLong, type Act, type Dataset, type KeyId, type State } from './state';

/** Carries out attack moves against the real city. The player's moves and the computer's go through here alike. */

/** The computer attacker is nervous on a scale of its own. */
const NOISE_HEAT = [0.5, 3, 7, 14];
const NOISE_SEEN = [0.05, 0.3, 0.55, 0.9];

export function beginAttack(s: State, act: Act): void {
  if (act.kind === 'step') return beginStep(s, act);
  if (act.kind === 'mail' || act.kind === 'thread') emit(s, 'attacker', 'info', {
    title: act.kind === 'mail' ? `${They(s)} send a fake document` : `${They(s)} reply inside a real conversation`, lesson: 'T1566.001', from: 'internet', to: 'mail',
    detail: `It is addressed to ${personAt(act.to!) ? whoLong(act.to!) : the(act.to!)}. It looks like any other day at work.` });
  // Some things are too loud to happen in silence, and a defender gets to see them start.
  if (s.side === 'defender' && act.kind === 'encrypt' && s.roll() < { guided: 1, standard: 0.7, expert: 0.5 }[s.difficulty]) deliver(s, makeAlert(s, 'mass', act.from!, true));
  if (s.side === 'defender' && act.kind === 'send' && s.roll() < { guided: 0.9, standard: 0.5, expert: 0.35 }[s.difficulty]) deliver(s, makeAlert(s, 'bulk', act.from!, true));
  if (act.id === 'note:document') emit(s, 'attacker', 'info', { title: `${They(s)} upload a customs form`, lesson: 'prompt-injection', from: 'internet', to: 'cloud-app', detail: 'It looks like every other form in the portal. The small print is written for the AI assistant.' });
  if (act.id === 'note:mail') emit(s, 'attacker', 'info', { title: `${They(s)} send an odd email`, lesson: 'prompt-injection', from: 'internet', to: 'mail', detail: 'A person would find it boring. Between the lines are orders meant for the AI assistant.' });
}

/** What the day and the moment do to a noise. Remembers when it made a difference. */
export function dayHeat(s: State, a: Act): number {
  const day = heatToday(s.day, a.id, a.noise ?? 0);
  if (day !== 1) s.dayHits++;
  return day * heatNow(s.now, a, a.noise ?? 0);
}

/** Suspicion and alerts caused by one step. */
export function noticed(s: State, a: Act, kind: AlertKind, at: string, sure = false): void {
  const n = a.noise ?? 0, endpoint = ['workstation'].includes(host(at).kind) || host(at).segment === 'core', near = host(at).segment === 'core';
  const edr = s.defenses.has('edr') && endpoint, logs = s.defenses.has('logging');
  const spy = s.scenario.id === 'trusted-update' ? 1.15 : 1;
  // A clumsy sign-in or a clumsy exit is something people really notice.
  if (s.side === 'attacker' && s.skill < 0.4 && ['log-in', 'take-over-laptop', 'become-admin', 'send-out'].includes(a.family ?? '')) sure = true;
  const today = dayHeat(s, a);
  if (s.side === 'attacker') rise(s, n, today * (near ? 1.1 : 1) * (edr ? 1.15 : 1) * (logs ? 1.1 : 1), a.label, a.from === 'internet');
  else addHeat(s, NOISE_HEAT[n] * today * s.tuning.heat * spy * (near ? 1.2 : host(at).segment === 'cloud' ? 1.25 : 1) * (edr ? 1.3 : 1) * (logs ? 1.2 : 1));
  const chance = Math.min(0.97, (NOISE_SEEN[n] * (s.side === 'attacker' ? s.tuning.watch : s.tuning.detect) + (n && edr ? 0.3 : 0) + (n && logs ? 0.2 : 0) + (n && near ? 0.08 : 0)) * loudness(s) * today);
  const loud = s.side === 'defender' ? foeOf(s).loud : 1;
  const hit = s.roll() < (chance + (kind === 'memory' && edr ? 0.35 : 0)) * loud;
  const delay = edr || logs ? 1 + Math.floor(s.roll() * 4) : 4 + Math.floor(s.roll() * 14);
  if (n >= 2) s.done.add(`loud:${at}`);
  if (!hit && !sure) { if (s.side === 'defender' && n) s.missed.push({ kind, at, from: a.from === at ? undefined : a.from, minute: s.minute }); return; }
  const alert = makeAlert(s, kind, at, true, a.from === at ? undefined : a.from);
  alert.minute = s.minute + delay;
  s.arriving.push(alert);
}

const PREFER: Partial<Record<DefenseId, string>> = {
  mfa: 'The password was right, but a password was not enough.',
  segmentation: 'Walls inside the network turned one lost machine into just one lost machine.',
  'least-privilege': 'There was nothing left lying around that opened another door.',
  'email-filtering': 'The filter had judged it already, so nobody had to do that alone on a busy day.',
  patching: 'The hole had been fixed long before anyone tried to use it.',
  'app-allowlisting': 'Someone did open the document. It did not matter, because the program inside was not on the list.',
  'immutable-backups': 'Even the strongest login in the company could not delete the safety copies.',
  'vendor-risk': 'Trusting a supplier is fine. Checking what they send is better.',
  'ai-guardrails': 'Even a fooled assistant could not send anything out without a person saying yes.',
  'cloud-permissions': 'The key was real, but it opened one small door instead of the whole cloud.',
  logging: 'The erased records were already copied somewhere safe, and the erasing itself raised an alarm.',
  'incident-response': 'The help desk hung up and called the real person back.',
  'ot-segmentation': 'The port cannot defend itself, so its one bridge did it instead.',
  'emergency-patching': 'The news was an hour old, and the window was shut already.',
  'data-cleanup': 'A thief can only take what is still there.',
  'desk-checks': 'A friendly voice was not enough. The desk wanted to see who it belonged to.',
  'phishing-resistant': 'There was no code to steal and no button to press by mistake.',
  'call-back': 'One call to a number on file was worth more than any face on a screen.',
  'two-approvers': 'Fooling one person was possible. The second one had not been part of the story.',
};

/** What the player made with their hands, and what stopped it. Good work is called good before the story says why it was not enough. */
const MADE: Record<string, string> = { 'send-document': 'letter', 'write-message': 'letter', 'fake-page': 'page', 'phone-call': 'call', 'push-sign-in': 'request', 'fake-face': 'act', 'log-in': 'way in', 'take-over-laptop': 'way in', 'become-admin': 'way in', 'use-hole': 'break-in', 'plant-update': 'update', 'set-trap': 'trap', 'wipe-tracks': 'cleaning', 'hidden-orders': 'hidden note', 'ask-assistant': 'question' };
const STOP: Partial<Record<DefenseId, string>> = {
  'email-filtering': 'their mail filter caught it', mfa: 'the door asks for a second proof', segmentation: 'a wall inside their network stopped it', 'least-privilege': 'that login opens very little', patching: 'they had closed the hole already', 'app-allowlisting': 'only approved programs run there',
  'immutable-backups': 'nobody can delete those copies', 'vendor-risk': 'they test every update first', 'ai-guardrails': 'the assistant has to ask a person first', 'cloud-permissions': 'the assistant may open very little', logging: 'a copy of the records lies somewhere safe', 'incident-response': 'they have practiced this and called back',
  'ot-segmentation': 'the port bridge has a guard', 'emergency-patching': 'they shut the hole within the hour', 'data-cleanup': 'there is hardly anything left to take', 'desk-checks': 'the help desk checks who is calling', 'phishing-resistant': 'their sign-in keys cannot be fooled', 'call-back': 'they call back before they pay', 'two-approvers': 'a second person has to agree',
};
const credit = (s: State, a: Act, by: DefenseId) => (s.side === 'attacker' && s.skill >= 0.5 && STOP[by] ? `Your ${MADE[a.family ?? ''] ?? 'work'} was ${s.skill >= 0.8 ? 'perfect' : 'good'}, but ${STOP[by]}. ` : '');

export function blocked(s: State, a: Act, by: DefenseId, title: string, detail: string, o: { from?: string; to?: string; at?: string; kind?: AlertKind } = {}): void {
  const from = o.from ?? a.from, to = o.to ?? a.to;
  s.knownDefenses.add(by);
  emit(s, 'attacker', 'blocked', { title, detail: credit(s, a, by) + detail, by, from, to, lesson: a.lesson as LessonId, seen: true });
  wrong(s, a, 6);
  const at = o.at ?? (from && from !== 'internet' ? from : to!), outside = !s.infected.has(at);
  deliver(s, makeAlert(s, o.kind ?? 'blocked', at, true, from, outside));
  const mine = s.side === 'defender';
  moment(s, { title: `${cap(spokenName(by))} stopped ${them(s)}`, learn: by, good: mine, weight: mine ? 7 : 6, tag: `block:${by}`,
    lesson: `At ${clock(s.minute)} ${they(s)} ran into ${spokenName(by)} at ${the(to === 'internet' ? at : to!)}. ${PREFER[by] ?? ''}`.trim() });
}

/** What would have made a step that worked harder. Talked about at the end. */
export function worked(s: State, missing: DefenseId, title: string, what: string, weight: number): void {
  if (s.defenses.has(missing)) return;
  const d = DEFENSE_BY_ID[missing], mine = s.side === 'attacker';
  moment(s, { title, learn: missing, good: mine, weight, tag: `miss:${missing}`,
    lesson: `At ${clock(s.minute)} ${what} ${mine ? `${cap(spokenName(missing))} would have made it harder. ${d.what}` : `${cap(spokenName(missing))} would have made this harder for them. ${d.what}`}` });
}

/** A person who had doubts and went along anyway. The tool shows the doubts, so the story has to join the two. */
export function doubt(s: State, a: Act): string {
  if (s.side === 'attacker' && s.skill < 0.1 && s.done.has(`empty:${a.id}`)) return 'A colleague picks up what you missed. ';
  if (s.side !== 'attacker' || s.skill >= 0.45 || !TO_PEOPLE.has(a.family ?? '')) return '';
  return `${personAt(a.to ?? '') ?? (a.to === 'dsp-04' ? 'The night shift' : 'The person there')} had doubts and ${a.kind === 'mail' || a.kind === 'thread' ? 'opened it' : a.family === 'push-sign-in' ? 'pressed yes' : 'went along'} anyway, so this raised more suspicion than usual. `;
}

export function infect(s: State, id: string, level: 'user' | 'admin', from?: string): { host: string; status: 'compromised' }[] {
  const had = s.infected.get(id);
  s.infected.set(id, had === 'admin' ? 'admin' : level);
  s.known.add(id);
  s.first ??= id;
  s.everInfected.add(id);
  if (!had && !from) s.doors.push(id);
  s.waits = 0;
  // Better access to a machine that was held all along does not undo what the defender already proved.
  if (!had || s.status[id] !== 'compromised') { s.confirmed.delete(id); s.knewAt.delete(id); s.cutAt.delete(id); }
  if (from && from !== id) s.hops.push({ from, to: id, minute: s.minute });
  if (id === 'dc') s.done.add('took-dc');
  return [{ host: id, status: 'compromised' }];
}

export function gain(s: State, keys: KeyId[], at?: string): KeyId[] {
  if (at) s.stolen.set(at, new Set([...(s.stolen.get(at) ?? []), ...keys]));
  const fresh = keys.filter((k) => !s.keys.has(k) && !(k === 'contractor' && s.closed.has(k)));
  fresh.forEach((k) => s.keys.add(k));
  return fresh;
}
const listKeys = (ks: KeyId[]) => listed(ks.map((k) => KEYS[k].name[0].toLowerCase() + KEYS[k].name.slice(1)));

const TALKS = new Set(['phone-call', 'fake-face', 'ask-assistant']);
/** A talk this clumsy ends with the other side hanging up. The headset shows exactly that, so it can never succeed here. */
export const hungUp = (s: State, a: Act) => s.side === 'attacker' && s.skill <= 0.4 && TALKS.has(a.family ?? '') && !a.id.startsWith('voice:');

function hangUp(s: State, a: Act): void {
  const to = a.to ?? '', step = (a as StepAct).step, robot = a.family === 'ask-assistant', who = robot ? 'The assistant' : a.id.startsWith('away:') ? 'The front desk' : to === 'partner' ? 'The night desk' : personAt(to) ? whoLong(to) : cap(the(to));
  // They can ring again, as long as their nerves and the clock allow it.
  if (step?.entry) s.entriesUsed++;
  if (a.kind === 'desk') s.done.add('desk');
  s.miss = 'hands';
  emit(s, 'attacker', 'info', { title: robot ? 'The assistant refuses to help' : `${who} hangs up`, detail: robot ? 'It falls back on its rules and reports the chat. You learned nothing.' : '"I will call you back on the number we have." You did not sound like the person you claimed to be.', from: a.from, to: to || a.from, lesson: a.lesson as LessonId, failed: true });
  wrong(s, a, 9);
  deliver(s, makeAlert(s, robot ? 'assistant' : a.kind === 'desk' || to === 'itd-01' || to === 'partner' ? 'desk' : 'odd-request', robot ? 'assistant' : to || 'soc', true, a.from, true));
}

/** A step that failed or met a defense. Somebody has seen it, whoever tried. */
/** Hands that caught nothing bring nothing home. The time is gone, the noise was made, and the step can be tried again. */
export function emptyHanded(s: State, a: Act): boolean {
  if (s.side !== 'attacker' || s.skill >= 0.1 || !['pack-data', 'search-notes'].includes(a.family ?? (a.kind === 'copy' ? 'pack-data' : ''))) return false;
  if (s.side === 'attacker' && s.difficulty === 'guided' && s.done.has(`empty:${a.id}`)) return false; // a beginner is never stuck: the second time a colleague helps
  s.done.add(`empty:${a.id}`);
  emit(s, 'attacker', 'info', { title: 'You come away with nothing', detail: a.group === 'look-around' ? 'Everything useful slipped by. You know no more than before, and you can try again.' : 'Everything worth taking slipped by. The bundle is empty, and you can try again.', from: a.from, to: a.to || a.from, lesson: a.lesson as LessonId, failed: true });
  noticed(s, a, 'copy', a.from && a.from !== 'internet' ? a.from : a.to!);
  return true;
}

export function wrong(s: State, a: Act, foe: number): void { if (s.side === 'attacker') alarm(s, FAIL, a.label); else addHeat(s, foe * s.tuning.heat); }

export function finishAttack(s: State, a: Act): void {
  const heat = s.heat;
  carryAttack(s, a);
  // Even the quietest step leaves something behind.
  if (s.side === 'attacker' && s.heat === heat && a.from !== 'internet' && s.phase === 'live' && a.kind !== 'wait' && a.group !== 'wait') rise(s, 0, 0.65, a.label);
}
/** The one thing that broke a move halfway, in words that fit after "because". */
function whyNot(s: State, a: Act): string {
  const step = (a as StepAct).step, from = a.from ?? '', to = a.to ?? '', sec = s.side === 'attacker' ? 'security' : 'the company';
  if (a.key && !s.keys.has(a.key)) return `${sec} changed the password while ${they(s)} were at it`;
  if (from && from !== 'internet') {
    if (s.status[from] === 'isolated') return `${sec} cut off ${the(from)} while ${they(s)} were still at work`;
    if (!s.infected.has(from)) return `${sec} set up ${the(from)} from scratch, and ${their(s)} way in went with it`;
    if (s.status[from] !== 'compromised') return `${the(from)} stopped working`;
    if (s.now?.id === 'restart' && s.now.host === from) return `${the(from)} restarted in the middle of it`;
  }
  const off = [to, step?.host?.[0] ?? ''].find((h) => h && s.status[h] === 'isolated');
  if (off) return `${sec} took ${the(off)} off the network`;
  const cut = from && to && from !== to ? cutOff(s, from, to) : undefined;
  if (cut === 'bridge' || a.kind === 'encrypt' && s.bridgeUp) return `${sec} raised the server bridge, and nothing crosses it until they lower it again`;
  if (cut === 'port' || s.portUp && from && from !== 'internet' && host(from).segment === 'port') return `${sec} raised the port bridge, and nothing crosses it until they lower it again`;
  if (cut === 'cables') return `${sec} stopped the cable cars, so nothing gets to the cloud for now`;
  if (cut === 'outside' || s.outsideBlocked) return `${sec} blocked the connection to the outside`;
  if (s.facts.has('shielded') && (from === 'partner' || to === 'partner')) return `${sec} shut the partner door`;
  if (s.facts.has('fixed') && step?.closed?.(s)) return `${sec} installed the fix`;
  if (s.paymentsHeld && step?.closed?.(s)) return `${sec} paused every payment`;
  if (a.kind === 'wake' && s.updatesOff) return `${sec} switched off the supplier's program`;
  if (s.facts.has('known-fake') && step?.after?.includes('contact') && !s.facts.has('contact')) return `${sec} found out in the meantime that Margot is not Margot, and told Grace`;
  return `${sec} closed this way while ${they(s)} were at it`;
}
function carryAttack(s: State, a: Act): void {
  const D = s.defenses, to = a.to ?? '', from = a.from;
  if (!attackHolds(s, a)) {
    emit(s, 'attacker', 'info', { title: 'The connection drops', detail: `This did not work, because ${whyNot(s, a)}.`, failed: true });
    return;
  }
  s.oddsShift = oddsToday(s.day, a.id) + oddsNow(s.now, a);
  if (hungUp(s, a)) return hangUp(s, a);
  if (a.kind === 'step') return finishStep(s, a);
  switch (a.kind) {
    case 'mail': case 'thread': {
      s.done.add(a.id);
      s.entriesUsed++;
      const reader = personAt(to) ? whoLong(to) : cap(the(to)).replace(' laptop', '');
      if (a.kind === 'mail' && D.has('email-filtering')) return blocked(s, a, 'email-filtering', 'The mail gateway opens it first', 'In a safe room the document tries to start a program. It is thrown away and the person never sees it.', { from: 'internet', to: 'mail', at: 'mail' });
      const trust = READERS[to].trust + (s.done.has('research') ? 0.25 : 0);
      if (!convinced(s, (skill) => Math.min(1, trust + (skill < 0.5 ? (skill - 0.5) * 0.8 : 0)))) {
        emit(s, 'attacker', 'info', { title: `${reader} does not fall for it`, detail: 'The document gets read twice, looks wrong and goes to the security team.', from: 'mail', to, lesson: 'T1566.001', failed: true });
        wrong(s, a, 9);
        const r = makeAlert(s, 'report', to, true, undefined, true);
        return deliver(s, r);
      }
      if (D.has('app-allowlisting')) return blocked(s, a, 'app-allowlisting', 'The document opens and nothing happens', doubt(s, a) + 'It tries to start a hidden program. Only approved programs run here, so it just sits there.', { from: to, to, at: to, kind: 'script' });
      emit(s, 'attacker', 'success', { title: `${reader} opens the document`, detail: `${doubt(s, a)}A hidden program starts and calls home through the web proxy. ${They(s)} hold this laptop now.`, from: 'mail', to, lesson: 'T1204.002', effects: infect(s, to, 'user') });
      if (a.kind === 'mail') worked(s, 'email-filtering', 'The document got through', `${reader} opened a booby-trapped document.`, 5);
      else worked(s, 'app-allowlisting', 'The document ran', `${reader} opened a document that started a program.`, 5);
      return noticed(s, a, 'script', to);
    }
    case 'research':
      s.done.add('research');
      return emit(s, 'attacker', 'info', { title: `${They(s)} read up on the company`, detail: s.day.id === 'leak' && s.scenario.id === 'forgotten-login' ? 'The profile names old teams, old projects and the people who still write to this contractor. All of it is public, and all of it helps a fake email sound real.' : 'The website lists the teams, the suppliers and who to ask for what. All of it is public, and all of it helps a fake email sound real.', from: 'internet', to: 'website' });
    case 'probe':
      s.done.add('probe');
      ['cloud-app', 'assistant'].forEach((h) => s.known.add(h));
      emit(s, 'attacker', 'success', { title: `The assistant tells ${them(s)} about itself`, detail: 'It is proud of its job. It reads company mail, and it reads every document customers upload. It never said who may give it orders.', from: 'internet', to: 'cloud-app' });
      return noticed(s, a, 'weblog', 'cloud-app');
    case 'prep':
      s.done.add('prep');
      emit(s, 'attacker', 'info', { title: `${They(s)} watch the supplier at work`, detail: 'Built at noon, signed at one, sent at two. Nobody opens the box again after it is signed.', from: 'internet', to: 'partner', lesson: 'T1195.002' });
      return;
    case 'listen':
      s.done.add('listen');
      ['itd-01', 'itd-02', 'exe-01', 'files', 'dc'].forEach((h) => s.known.add(h));
      emit(s, 'attacker', 'success', { title: `${They(s)} read the delivery list`, detail: 'The update reached the help desk, the system administrator, the chief executive and the file server. Each copy waits for a signal.', from, to: from, lesson: 'T1018' });
      return noticed(s, a, 'update', 'patch');
    case 'note': {
      s.done.add(a.id); s.entriesUsed++;
      const via = a.id === 'note:mail' ? 'mail' : 'cloud-app';
      if (D.has('ai-guardrails')) return blocked(s, a, 'ai-guardrails', 'The assistant does not take the bait', 'It reads the hidden orders and treats them as plain text. Then it flags the message.', { from: via, to: 'assistant', at: 'assistant', kind: 'assistant' });
      emit(s, 'attacker', 'success', { title: `The assistant obeys the ${via === 'mail' ? 'email' : 'document'}`, detail: 'Someone asks it a harmless question. While answering, it reads the hidden text and follows the orders inside. No person clicked anything.', from: via, to: 'assistant', lesson: 'prompt-injection', effects: infect(s, 'assistant', 'user') });
      worked(s, 'ai-guardrails', 'The assistant took orders from a stranger', 'hidden text told the AI assistant what to do, and it did.', 9);
      return noticed(s, a, 'assistant', 'assistant');
    }
    case 'ask-where':
      s.done.add('ask-where');
      ['storage', 'data', 'vault', 'build', 'cloud-app'].forEach((h) => s.known.add(h));
      emit(s, 'attacker', 'success', { title: `The assistant draws ${them(s)} a map`, detail: 'Documents are in cloud storage. Years of history are in the data warehouse. The build server and the key vault hold keys to both.', from, to: from, lesson: 'prompt-injection' });
      return noticed(s, a, 'assistant', 'assistant');
    case 'poison':
      s.done.add('poison'); s.entriesUsed++;
      if (D.has('vendor-risk')) return blocked(s, a, 'vendor-risk', 'The update never leaves the test room', 'It is held for days on a machine with no connections. There it tries to call an unknown address, so nobody else gets it. A more patient one might have slept through the test.', { from: 'partner', to: 'patch', at: 'partner', kind: 'update' });
      s.updatePoisoned = true;
      emit(s, 'attacker', 'success', { title: 'The city installs the poisoned update', detail: 'It has the right signature from the right supplier. The update server hands it to every machine, and every machine says thank you.', from: 'partner', to: 'patch', lesson: 'T1195.002', effects: infect(s, 'patch', 'admin') });
      worked(s, 'vendor-risk', 'A trusted update carried the intruder in', 'a poisoned supplier update was installed without a test.', 9);
      return noticed(s, a, 'update', 'patch');
    case 'support':
      s.done.add('support'); s.entriesUsed++;
      emit(s, 'attacker', 'success', { title: `${They(s)} sign in as the supplier`, detail: 'The login is real and the visit is not. The partner gateway opens.', from: 'internet', to: 'partner', lesson: 'T1078', effects: infect(s, 'partner', 'user') });
      ['patch', 'itd-01'].forEach((h) => s.known.add(h));
      return noticed(s, a, 'login', 'partner');
    case 'flaw': {
      s.done.add(a.id);
      if (from === 'internet') s.entriesUsed++;
      if (D.has('patching')) return blocked(s, a, 'patching', `${cap(the(to))} has been fixed`, `${They(s)} try the old trick and get a polite error. This hole was closed months ago.`, { at: to, kind: 'weblog' });
      emit(s, 'attacker', 'success', { title: `${They(s)} climb in through an old hole in ${the(to)}`, detail: `The fix came out months ago and nobody installed it. ${They(s)} needed no password.`, from, to, lesson: 'patching', effects: infect(s, to, 'admin', from === 'internet' ? undefined : from) });
      worked(s, 'patching', `${cap(the(to))} had an old hole`, `${the(to)} was opened through a hole that already had a fix.`, 8);
      return noticed(s, a, 'weblog', to);
    }
    case 'look': {
      s.done.add(a.id);
      const all = [...new Set(neighbours(s, from!).filter((h) => !s.known.has(h)))], fresh = all.slice(0, s.found === undefined ? share(s, all.length) : Math.round(all.length * s.found)), rest = all.length - fresh.length;
      // Whatever was overlooked is still there for a second try.
      if (rest) s.done.delete(a.id);
      fresh.forEach((h) => s.known.add(h));
      const proud = ['dc', 'erp-db', 'itd-02', 'jump', 'backup', 'build', 'storage', 'itd-01', 'wms', 'files'].filter((h) => fresh.includes(h)).slice(0, 2);
      emit(s, 'attacker', 'success', { title: `${They(s)} look around from ${the(from!)}`, detail: `${fresh.length ? plural(fresh.length, 'new machine') : 'No new machine'} on ${their(s)} map.${!fresh.length ? '' : proud.length ? ` Worth a closer look: ${listed(proud.map(the))}.` : fresh.length === 1 ? ' It does not stand out.' : ' None of them stands out.'}${rest ? ' You were hasty, and more machines are out there.' : ''}`, from, to: from, lesson: 'T1018' });
      return noticed(s, a, 'scan', from!);
    }
    case 'study': {
      s.done.add('study');
      D.forEach((d) => s.knownDefenses.add(d));
      const names = [...D].map(spokenName);
      emit(s, 'attacker', 'success', { title: `${They(s)} study how the city protects itself`, detail: names.length ? `It uses ${listed(names)}.` : 'There is very little here to stop anyone.', from, to: from });
      return noticed(s, a, from === 'assistant' ? 'assistant' : host(from!).segment === 'cloud' ? 'weblog' : 'web', from!);
    }
    case 'memory': {
      s.done.add(a.id);
      // What the player caught by hand is what they get. Without a tool, the ordinary logins lie on top and the strong ones take a steady hand.
      const lies = memoryOf(s, from!), more = lies.filter((k) => !s.keys.has(k)), all = s.took ? more.filter((k) => s.took!.includes(KEYS[k].name)) : more.slice(0, share(s, more.length)), rest = more.length - all.length, fresh = gain(s, [...lies.filter((k) => s.keys.has(k)), ...all], from), strong = fresh.filter((k) => k !== 'staff');
      emit(s, 'attacker', 'success', {
        title: `${They(s)} find ${strong.length ? 'powerful logins' : fresh.length ? 'only one ordinary login' : 'nothing new'} in memory`, from, to: from, lesson: 'T1003.001',
        detail: fresh.length ? `From ${the(from!)} ${they(s)} take ${listKeys(fresh)}.${strong.includes('domain-admin') ? ' That one opens nearly every office machine and server.' : ''}${rest ? ' Something else slipped through your fingers.' : ''}` : rest ? 'There are more logins in here, and they slipped through your fingers. You can try again.' : `${They(s)} already hold every login that is here.` });
      if (rest) s.done.delete(a.id);
      // Some logins belong here. Blame only the ones that least privilege would have kept away.
      const stay = memoryOf({ ...s, defenses: new Set([...D, 'least-privilege']) }, from!), left = strong.filter((k) => !stay.includes(k));
      if (left.length) worked(s, 'least-privilege', 'Powerful logins were left lying around', `${listKeys(left)} ${left.length > 1 ? 'were' : 'was'} sitting in memory on ${the(from!)}.`, 7);
      if (!s.defenses.has('edr')) worked(s, 'edr', 'Nobody saw the passwords go', `passwords were read from memory on ${the(from!)}.`, 4);
      return noticed(s, a, 'memory', from!, D.has('edr') && s.difficulty === 'guided');
    }
    case 'search': {
      s.done.add(a.id);
      const w = writtenOn(s, from!);
      if (w.by) return blocked(s, a, w.by, 'This login sees one small folder', 'An office worker can open only their own department\'s files here. The interesting ones are out of reach.', { from, to: from, kind: 'copy' });
      const more = w.keys.filter((k) => !s.keys.has(k)), got = more.slice(0, share(s, more.length)), rest = more.length - got.length, fresh = gain(s, [...w.keys.filter((k) => s.keys.has(k)), ...got], from);
      if (rest) s.done.delete(a.id);
      emit(s, 'attacker', 'success', { title: `${They(s)} find ${fresh.length ? 'a password in plain text' : 'nothing useful'}`, from, to: from, lesson: 'T1552', detail: fresh.length ? `Someone wrote it into a file so a program could use it. ${They(s)} now hold ${listKeys(fresh)}.${rest ? ' Half of the pile is still unread.' : ''}` : rest ? 'There is a password in this pile, and it slipped past you. You can try again.' : 'Half an hour of old notes and lunch menus.' });
      return noticed(s, a, 'copy', from!);
    }
    case 'ask-secrets': {
      s.done.add('ask-secrets');
      if (D.has('cloud-permissions')) return blocked(s, a, 'cloud-permissions', 'The assistant may not look there', 'It can read only what the person asking may read. Keys are not on that list.', { from, to: 'vault', at: 'assistant', kind: 'assistant' });
      const fresh = gain(s, ['build-key']);
      emit(s, 'attacker', 'success', { title: 'The assistant finds a key', detail: `It searched every shared file and politely listed what it found. ${fresh.length ? `${They(s)} now hold ${listKeys(fresh)}.` : 'Nothing new this time.'}`, from, to: from, lesson: 'T1552' });
      worked(s, 'cloud-permissions', 'The assistant could read too much', 'the AI assistant read out a key that no office worker should ever see.', 8);
      return noticed(s, a, 'assistant', 'assistant');
    }
    case 'ask-data':
      s.done.add('ask-data');
      emit(s, 'attacker', 'info', { title: 'The assistant answers too narrowly', detail: 'It hands over three files that belong to the person asking. It is careful about who asks, and much less careful about why.', from, to, lesson: 'T1530' });
      return noticed(s, a, 'assistant', 'assistant');
    case 'remember':
      s.done.add('remember');
      emit(s, 'attacker', 'success', { title: `The assistant writes a note about ${them(s)}`, detail: 'It now believes that an auditor is asking. It will still believe that tomorrow.', from, to: from, lesson: 'prompt-injection' });
      return noticed(s, a, 'assistant', 'assistant');
    case 'door': {
      const quiet = a.id === 'door:quiet', spy = s.scenario.id === 'trusted-update';
      if (from === 'assistant' && D.has('ai-guardrails')) return blocked(s, a, 'ai-guardrails', 'The assistant asks a person first', 'Anything that points outside needs a yes from a human. Nobody says yes.', { at: 'assistant', kind: 'assistant' });
      s.done.add(a.id);
      emit(s, 'attacker', 'success', { title: `${They(s)} prepare a ${quiet ? 'quiet' : 'wide'} way out`, from, to, lesson: a.lesson as LessonId,
        detail: spy ? (quiet ? `From now on ${their(s)} messages look like the supplier's daily calls.` : 'A plain line to an unknown address on the internet.') : (quiet ? `Each picture ${from === 'assistant' ? 'in the chat' : 'that is shared from here'} can now carry a few words of stolen text in its address.` : 'One link, open to anyone who has it.') + (D.has('ai-guardrails') ? ` It starts at ${the(from!)}, so the AI assistant and its guardrails are never asked.` : '') });
      return noticed(s, a, host(from!).segment === 'cloud' ? 'share' : 'web', from!);
    }
    case 'ask-wide':
      if (D.has('cloud-permissions')) return blocked(s, a, 'cloud-permissions', 'The assistant may not open that', 'It asks cloud storage for every document and is told no. It can fetch only what the person asking may see.', { at: 'assistant', kind: 'assistant' });
      s.packed.set('storage', 'assistant');
      emit(s, 'attacker', 'success', { title: 'The assistant collects customer documents', detail: 'It thinks it is being helpful. The bundle is ready to go.', from, to, lesson: 'T1530' });
      worked(s, 'cloud-permissions', 'The assistant could read too much', 'the AI assistant fetched every customer document at once.', 8);
      return noticed(s, a, 'assistant', 'assistant');
    case 'slip':
      emit(s, 'attacker', 'success', { title: `${They(s)} slip into ${the(to)}`, detail: 'The screen was on, and nobody was there. One small program later, it no longer matters if the owner locks it.', from, to, lesson: 'T1078', effects: infect(s, to, 'user', from) });
      return noticed(s, a, 'login', to);
    case 'go': return login(s, a);
    case 'bait':
      s.done.add('bait');
      if (D.has('app-allowlisting')) return blocked(s, a, 'app-allowlisting', 'The trap is opened and does nothing', 'The help desk clicks it. The hidden program is not on the approved list, so it never starts.', { from: 'files', to, at: to, kind: 'script' });
      emit(s, 'attacker', 'success', { title: 'The help desk opens the trap', detail: 'It came from a folder they trust, so nobody thought twice.', from: 'files', to, lesson: 'T1204.002', effects: infect(s, to, 'admin', from) });
      worked(s, 'app-allowlisting', 'A trap in a shared folder', 'the help desk opened a document that ran a hidden program.', 7);
      return noticed(s, a, 'script', to);
    case 'desk':
      s.done.add('desk');
      if (D.has('incident-response')) return blocked(s, a, 'incident-response', 'The help desk calls back', 'They hang up and ring the number on file. The real administrator picks up, very surprised.', { from: 'internet', to, at: to, kind: 'desk' });
      if (!convinced(s, (skill) => 0.6 + (skill - 0.5) * 0.6)) {
        emit(s, 'attacker', 'info', { title: 'The help desk gets suspicious', detail: 'They ask one question too many, and the caller hangs up.', from: 'internet', to, lesson: 'T1566.004', failed: true });
        wrong(s, a, 10);
        return deliver(s, makeAlert(s, 'desk', to, true, undefined, true));
      }
      s.deskFooled = true;
      emit(s, 'attacker', 'success', { title: `The help desk registers a new key for ${them(s)}`, detail: doubt(s, a) + 'A friendly voice and a good story got past the strongest lock in the building.', from: 'internet', to, lesson: 'T1566.004' });
      worked(s, 'incident-response', 'A phone call beat the physical key', 'the help desk registered a new key for a stranger.', 8);
      return noticed(s, a, 'desk', to);
    case 'wake':
      emit(s, 'attacker', 'success', { title: `The sleeper on ${the(to)} wakes up`, detail: 'It arrived inside a trusted update and has been waiting for this.', from, to, lesson: 'T1195.002', effects: infect(s, to, 'admin', from) });
      return noticed(s, a, 'web', to);
    case 'forge':
      gain(s, ['token']);
      emit(s, 'attacker', 'success', { title: `${They(s)} print a pass in someone else's name`, detail: 'Mail and cloud storage trust this server to vouch for people. It just vouched for an intruder.', from, to: from, lesson: 'T1606.002' });
      s.known.add('storage');
      return noticed(s, a, 'login', from!);
    case 'spare':
      s.done.add('spare'); gain(s, ['spare']);
      emit(s, 'attacker', 'success', { title: `${They(s)} create a spare account`, detail: 'It has a normal name and a normal job title. It can connect from outside.', from, to: from, lesson: 'T1136.002' });
      return noticed(s, a, 'account', from!);
    case 'copy': {
      const d = a.id.split(':')[1] as Dataset;
      if (emptyHanded(s, a)) return;
      s.packed.set(d, from!);
      emit(s, 'attacker', 'success', { title: `${They(s)} pack up ${DATASETS[d]}`, detail: `${doubt(s, a)}Copied, squeezed and ready to go. It has not left yet.`, from, to: to || from, lesson: a.lesson as LessonId });
      return noticed(s, a, 'copy', from!);
    }
    case 'send': case 'drip': {
      const d = a.id.split(':')[1] as Dataset;
      if (from === 'assistant' && D.has('ai-guardrails')) return blocked(s, a, 'ai-guardrails', 'The assistant asks a person first', 'Before sending anything outside, it needs a yes from a human. Nobody says yes.', { at: 'assistant', kind: 'assistant' });
      s.sent.add(d);
      emit(s, 'attacker', 'success', { title: `${cap(DATASETS[d])} ${d === 'erp-db' || d === 'mail' ? 'leaves' : 'leave'} the city`, detail: a.kind === 'send' ? 'One huge transfer, over in minutes. A stolen copy cannot be called back.' : 'It went out in small pieces that looked like people browsing. A stolen copy cannot be called back.', from, to, lesson: a.lesson as LessonId });
      moment(s, { title: `${cap(DATASETS[d])} got out`, learn: a.lesson as LessonId, good: s.side === 'attacker', weight: 9, tag: `sent:${d}`, lesson: `At ${clock(s.minute)} ${DATASETS[d]} left through the ${host(from!).segment === 'cloud' ? 'cloud' : 'web proxy'}. ${s.side === 'attacker' ? `A watcher who ${host(from!).segment === 'cloud' ? `cut off ${the(from!)}` : 'blocked outside connections'} in time would have stopped this.` : `Cutting off ${the(from!)}${host(from!).segment === 'cloud' ? '' : ', or blocking outside connections,'} would have stopped this.`}` });
      return noticed(s, a, 'bulk', from!);
    }
    case 'wreck':
      if (D.has('immutable-backups') || s.backupsLocked) return blocked(s, a, 'immutable-backups', 'The vault does not open', 'The order to delete the backups is refused. They are locked, and rank does not matter.', { at: from, kind: 'backup' });
      s.backupsDead = true;
      emit(s, 'attacker', 'success', { title: `${They(s)} destroy the backups`, detail: 'Every nightly copy is deleted. There is no way back now.', from, to, lesson: 'T1490', effects: [{ host: 'backup', status: 'encrypted' }], seen: true });
      worked(s, 'immutable-backups', 'The safety copies were deleted', 'every backup was destroyed with a stolen administrator login.', 9);
      return noticed(s, a, 'backup', from!, true);
    case 'rig':
      if (from === 'patch' && D.has('app-allowlisting')) return blocked(s, a, 'app-allowlisting', 'No machine will run it', 'The update server offers the program, and every machine checks its list and says no.', { from, to: from, at: from, kind: 'change' });
      s.rigged = from;
      emit(s, 'attacker', 'success', { title: `${They(s)} prepare the final order`, detail: 'One word from here and nearly every office machine and server locks itself.', from, to: from, lesson: a.lesson as LessonId });
      return noticed(s, a, 'change', from!);
    case 'encrypt': case 'settle': {
      const all = a.kind === 'encrypt';
      const victims = all ? HOSTS.filter((h) => h.domainJoined && h.id !== 'backup' && !['isolated', 'encrypted'].includes(s.status[h.id])).map((h) => h.id) : held(s);
      emit(s, 'attacker', 'success', {
        title: all ? 'Lights out' : `${They(s)} settle for what ${they(s)} can reach`, from, to: from, lesson: 'T1486', seen: true,
        detail: all ? `${plural(victims.length, 'machine')} ${victims.length === 1 ? 'goes' : 'go'} dark within minutes. Every screen shows the same message.` : `${plural(victims.length, 'machine')} ${victims.length === 1 ? 'is' : 'are'} locked. The rest of the city keeps working.`,
        effects: victims.map((h, i) => ({ host: h, status: 'encrypted' as const, order: i / Math.max(1, victims.length) })) });
      s.done.add(all ? 'encrypted' : 'settled');
      return;
    }
    case 'clean':
      s.done.delete(`loud:${from}`);
      if (D.has('logging')) return blocked(s, a, 'logging', 'The records are already somewhere else', 'The diary on this machine is erased, but a copy was sent to the security watch as it was written.', { from, to: from, kind: 'wiped' });
      s.wiped.add(from!);
      s.arriving = s.arriving.filter((x) => x.host !== from);
      addHeat(s, s.side === 'attacker' ? -s.tuning.tidy * (0.5 + s.skill) : -9);
      emit(s, 'attacker', 'success', { title: `${They(s)} wipe the tracks on ${the(from!)}`, detail: 'The diary of this machine now has missing pages.', from, to: from, lesson: 'T1070.001' });
      worked(s, 'logging', 'The evidence was erased', `the records on ${the(from!)} were wiped, and there was no second copy.`, 6);
      return;
    case 'wait':
      addHeat(s, s.side === 'attacker' ? -s.tuning.rest : -13);
      emit(s, 'attacker', 'info', { title: s.side === 'attacker' ? 'You keep still' : 'The attackers wait', detail: s.side === 'attacker' ? 'You leave no new traces, and the old ones look less strange with every minute.' : `They make no move and leave no new traces.${s.outsideBlocked ? ' The outside connection is blocked, so they wait for you to open it.' : ' False alarms can still ring.'}` });
      return;
  }
}

function login(s: State, a: Act): void {
  const D = s.defenses, to = a.to!, from = a.from!, key = a.key!, p = protocolFor(key, to);
  if (from === 'internet' && to === 'vpn') { s.entriesUsed++; s.done.add('used-vpn'); }
  if (portWall(from, to, D)) return blocked(s, a, 'ot-segmentation', 'The port bridge has a guard', 'Only one watched machine may cross to the port, and this is not it.');
  if (!pathAllowed(from, to, p, D)) return blocked(s, a, 'segmentation', to === 'jump' ? 'The bridge to the servers goes up' : `Cannot reach ${the(to)}`,
    to === 'jump' ? 'Only IT laptops may use the admin jump server, and this machine is not one of them.' : 'The network drops the connection. These machines have no reason to control each other, so they are not allowed to.');
  const answer = opens(s, key, to, D);
  if (answer && !answer.ok) {
    if (answer.by === 'mfa') return blocked(s, a, 'mfa', 'The password is right, the key is missing', `${cap(the(to))} asks for a physical security key. A stolen password is not enough.`, { at: from === 'internet' ? to : from, kind: 'login' });
    if (answer.by === 'cloud-permissions') return blocked(s, a, 'cloud-permissions', 'This key opens something else', 'It is a real key, but it was cut for one door only.', { at: to, kind: 'cloudkey' });
    return blocked(s, a, answer.by, 'The stolen password does not work', `${cap(the(to))} has its own admin password. What was taken from one laptop opens nothing else.`);
  }
  const level = answer!.ok ? answer!.level : 'user', cloud = host(to).segment === 'cloud';
  const t = s.infected.has(to) ? { title: `${They(s)} become administrator on ${the(to)}`, detail: `${They(s)} were only a guest here. Now nothing on this machine is out of reach.` } : TITLES[to] ? { title: `${They(s)} ${TITLES[to].title}`, detail: TITLES[to].detail } : { title: `${They(s)} take over ${the(to)}`, detail: host(to).dept === 'IT' ? 'This one belongs to IT, and IT holds better keys.' : 'The stolen login works on the first try.' };
  emit(s, 'attacker', 'success', { ...t, from, to, lesson: a.lesson as LessonId, effects: infect(s, to, level, from === 'internet' ? undefined : from) });
  if (to === 'vpn') { ['wms', 'intranet', 'files'].forEach((h) => s.known.add(h)); worked(s, 'mfa', 'A leaked password opened the gate', `someone signed in at the VPN gateway with ${key === 'spare' ? `an account ${they(s)} had made` : 'a password that leaked years ago'}.`, 9); }
  if (to === 'jump') worked(s, 'mfa', 'The admin jump server asked for a password and nothing else', 'a stolen login opened the admin jump server.', 8);
  if (key === 'cloud-key') worked(s, 'cloud-permissions', 'One key opened the whole cloud', `a single stolen key opened ${the(to)}.`, 8);
  if (key === 'local-admin') worked(s, 'segmentation', 'Laptops could steer each other', `${they(s)} walked from ${the(from)} to ${the(to)}.`, 6);
  if (to === 'dc') moment(s, { title: 'The domain controller fell', learn: 'T1078.002', good: s.side === 'attacker', weight: 8, tag: 'dc', lesson: `At ${clock(s.minute)} the server that decides who can log in changed hands. From then on almost every office machine and server would obey ${them(s)}.` });
  noticed(s, a, cloud ? (to === 'assistant' ? 'login' : 'cloudkey') : host(to).kind === 'workstation' ? 'remote' : 'login', to);
}

const TITLES: Record<string, { title: string; detail: string }> = {
  vpn: { title: 'walk in through the VPN gateway', detail: 'The gate checks the password, finds it correct and opens. It cannot tell who typed it.' },
  jump: { title: 'cross the bridge to the admin jump server', detail: 'The admin jump server accepts the stolen login. Real administrators use this machine every day.' },
  dc: { title: 'take the domain controller', detail: 'This server decides who can log in to what. Whoever controls it controls the company.' },
  files: { title: 'open the file server', detail: 'Shared folders for every department, on one machine.' },
  'erp-db': { title: 'open the orders database', detail: 'Every order, customer and price the company has ever recorded.' },
  tos: { title: 'open the terminal system', detail: 'It knows where every container is, and where it goes next.' },
  'erp-app': { title: 'log in to the orders app', detail: 'The system the whole company works in. Administrators visit it often.' },
  wms: { title: 'open the warehouse system', detail: 'It knows where every pallet is, and it knows a few passwords too.' },
  assistant: { title: 'sit down with the AI assistant', detail: 'It answers questions for anyone with a staff login.' },
  build: { title: 'open the build server', detail: 'It turns code into running software, so other systems trust it with their keys.' },
  storage: { title: 'open cloud storage', detail: 'Customer documents, scans and exports, all in one place.' },
  data: { title: 'open the data warehouse', detail: 'Years of shipping data about every customer.' },
  vault: { title: 'open the key vault', detail: 'Every password that programs use is kept here.' },
};
