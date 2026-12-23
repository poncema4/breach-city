import type { DefenseId, SegmentId } from '../sim/types';
import { innocentReason } from './alerts';
import { DEFENSE_BY_ID } from './defenses';
import { importance } from './rules';
import { HUNT } from './setup';
import { addHeat, alive, cap, emit, host, KEYS, moment, name, the, type Act, type KeyId, type State, type TrueAlert } from './state';

/** Carries out defender moves against the real city. */

export function buy(s: State, id: DefenseId): void {
  s.budget -= DEFENSE_BY_ID[id].cost;
  s.defenses.add(id);
}

/** A machine is proven to be in the wrong hands. */
function confirm(s: State, h: string): void {
  if (!s.confirmed.has(h)) addHeat(s, 9 * s.tuning.heat);
  s.confirmed.add(h);
  for (const a of s.alerts) if (a.host === h && a.state === 'new' && a.real) { a.state = 'confirmed'; a.handled ??= s.minute; a.finding ??= story(s, h); }
}

/** What the traces on a machine say: how they came, what they took and where they went next. */
function story(s: State, h: string): string {
  if (s.wiped.has(h) && !s.defenses.has('logging')) return `Someone else controls ${the(h)}. The records were erased, so nobody can say what they took or where they went.`;
  const from = s.hops.filter((x) => x.to === h).at(-1), next = [...new Set(s.hops.filter((x) => x.from === h).map((x) => x.to))];
  const trail = s.difficulty === 'guided' || s.defenses.has('logging');
  const took = s.done.has(`memory:${h}`) || s.done.has(`search:${h}`);
  const strong = took && [...s.keys].some((k) => k === 'helpdesk' || k === 'domain-admin' || k === 'local-admin'), program = took && [...s.keys].some((k) => k === 'service' || k === 'build-key' || k === 'cloud-key');
  return [`Someone else controls ${the(h)}.`, from ? `They came from ${the(from.from)}.` : 'This is where they first got in.',
    next.length ? (trail ? `From here they moved on to ${next.map(the).join(' and ')}.` : 'They moved on to another machine, but the records here do not say which. Central logging would have told you.') : 'There is no sign that they moved on from here yet.',
    strong ? 'Administrator passwords were taken.' : program ? 'Keys that programs use were taken.' : ''].filter(Boolean).join(' ');
}

const visible = (s: State, h: string) => s.side === 'defender' || (s.infected.get(h) === 'admin' && s.status[h] === 'compromised');

export function finishDefend(s: State, a: Act): void {
  const to = a.to ?? '', mine = s.side === 'defender';
  const say = (title: string, detail: string, seen = mine, effects?: Parameters<typeof emit>[3]['effects']) =>
    emit(s, 'defender', 'defender', { title, detail, seen, effects, ...(to ? { from: 'soc', to } : { from: 'soc', to: 'soc' }) });

  switch (a.kind) {
    case 'check': {
      const alert = s.alerts.find((x) => x.id === a.id.slice(6))!;
      if (alert.state !== 'new') return say('Already explained', 'The machine behind this alert has been dealt with.', mine);
      alert.handled = s.minute;
      return verdict(s, alert, say);
    }
    case 'look': {
      const infected = s.infected.has(to) && s.status[to] === 'compromised';
      const missed = infected && s.wiped.has(to) && !s.defenses.has('logging') && s.roll() < 0.5;
      if (infected && !missed) {
        confirm(s, to);
        note(s, to, 'Intruder found', false);
        if (to === 'vpn' && s.scenario.id === 'forgotten-login') s.oldLoginFound = true;
        return say(`Intruder found on ${the(to)}`, story(s, to), visible(s, to));
      }
      note(s, to, missed ? 'Nothing found, but the records have holes' : 'Clean', !missed);
      s.alerts.filter((x) => x.host === to && x.state === 'new' && !infected).forEach((x) => { x.state = x.real ? 'closed' : 'false-alarm'; x.handled = s.minute; x.finding = x.real ? stoppedText(x) : innocentReason(s, x); });
      return say(`${cap(the(to))} looks clean`, missed ? 'Nothing found. Part of the diary on this machine is missing, which is strange.' : 'You searched every corner. Nobody is hiding here.', visible(s, to));
    }
    case 'call': {
      const bad = s.infected.has(to) && s.status[to] === 'compromised', first = !s.hops.some((h) => h.to === to), tells = bad && (first || s.roll() < 0.5);
      const said = !tells ? 'Nothing strange today. The computer works fine.' : first ? 'I opened a document this morning. It was blank, so I closed it. Is that bad?' : 'The mouse moved by itself for a second. I thought it was the battery.';
      s.staffSaid.set(to, said);
      if (tells) confirm(s, to);
      return say(`${name(to)} answers the phone`, `"${said}"`, mine);
    }
    case 'hunt': {
      const zone = a.id.slice(5) as SegmentId, p = HUNT[s.difficulty] + (s.defenses.has('logging') ? 0.2 : 0) + (s.defenses.has('edr') ? 0.15 : 0);
      const found = alive(s).filter((h) => host(h).segment === zone && !s.confirmed.has(h) && s.roll() < p);
      found.forEach((h) => { confirm(s, h); note(s, h, 'Intruder found', false); });
      if (found.includes('vpn') && s.scenario.id === 'forgotten-login') s.oldLoginFound = true;
      if (found.length) moment(s, { title: 'The hunt paid off', learn: 'threat-hunting', good: mine, weight: 7, tag: 'hunt', lesson: `At minute ${s.minute} a search nobody had to ask for found an intruder on ${found.map(the).join(' and ')}. No alarm had proved it before.` });
      return say(found.length ? `The hunt finds ${found.length === 1 ? 'an intruder' : 'intruders'}` : 'The hunt finds nothing', found.length ? `Traces of a stranger on ${found.map(the).join(' and ')}.` : 'Every machine there looks normal. A careful intruder can still slip past a hunt.', mine);
    }
    case 'review':
      if (s.scenario.id === 'forgotten-login' && !s.closed.has('contractor')) { s.oldLoginFound = true; return say('One name matches nobody', 'A contractor who left two years ago still has a working login for the VPN and the warehouse system.', mine); }
      return say('The list of accounts is tidy', s.keys.has('spare') && s.keys.delete('spare') ? 'One account had no owner. It was made today, and now it is closed.' : 'Every login belongs to someone who works here.', mine);
    case 'isolate': {
      if (s.status[to] === 'encrypted' || s.status[to] === 'isolated') return;
      const bad = s.infected.has(to);
      const cost = importance(to);
      say(`${cap(the(to))} is off the network`, bad && s.confirmed.has(to) ? 'The machine is dark on every map. Whoever was steering it is holding a dead rope.' : 'It cannot reach anything, and nothing can reach it.', mine || bad, [{ host: to, status: 'isolated' }]);
      if (bad) moment(s, { title: `${cap(the(to))} was cut off`, learn: 'network-isolation', good: mine, weight: 6 + (host(to).segment === 'core' ? 2 : 0), tag: `cut:${s.moments.filter((m) => m.tag?.startsWith('cut:')).length < 2 ? to : 'more'}`,
        lesson: `At minute ${s.minute} ${the(to)} was taken off the network with the intruder still inside. ${mine ? 'That ends their hold on this machine. The next question is where else they are.' : 'A second foothold somewhere else is what keeps an attack alive after this.'}` });
      else if (mine && !s.confirmed.has(to)) moment(s, { title: `${cap(the(to))} was healthy`, learn: 'network-isolation', good: false, weight: cost >= 5 ? 8 : 3, tag: cost >= 5 ? `clean:${to}` : 'clean', lesson: `At minute ${s.minute} you cut off ${the(to)}, and nobody was in it. ${cost >= 5 ? 'Many people lost their tools for nothing.' : 'One team lost time.'} Ten minutes of checking would have told you.` });
      return;
    }
    case 'reconnect': {
      const bad = s.infected.has(to);
      say(`${cap(the(to))} is back`, 'Its connections are open again.', mine || bad, [{ host: to, status: bad ? 'compromised' : 'healthy' }]);
      if (bad) { s.confirmed.delete(to); moment(s, { title: 'The door was opened again', learn: 'incident-response', good: !mine, weight: 8, tag: 'reopen', lesson: `At minute ${s.minute} ${the(to)} went back on the network without being cleaned, and the intruder was still in it. Rebuild first, then reconnect.` }); }
      return;
    }
    case 'restore':
      if ((s.status[to] === 'encrypted' || s.status[to] === 'damaged') && s.backupsDead) return;
      s.infected.delete(to); s.confirmed.delete(to); s.wiped.delete(to);
      [`memory:${to}`, `search:${to}`, `look:${to}`, `loud:${to}`].forEach((k) => s.done.delete(k));
      for (const [d, at] of s.packed) if (at === to && !s.sent.has(d)) s.packed.delete(d);
      if (s.rigged === to) s.rigged = undefined;
      for (const x of s.alerts) if (x.host === to && x.state === 'new') { x.state = 'closed'; x.handled = s.minute; x.finding = 'The machine was wiped before anyone looked, so nobody will ever know.'; }
      note(s, to, 'Rebuilt from scratch', true);
      return say(`${cap(the(to))} is clean and back at work`, 'Everything on it was erased and set up fresh from a safe copy.', mine || s.known.has(to), [{ host: to, status: 'healthy' }]);
    case 'disable':
      s.closed.add('contractor');
      killKeys(s, ['contractor'], say, 'The old account is closed', 'It was forgotten for two years. Now it opens nothing.');
      if (mine) moment(s, { title: 'The forgotten account was closed', learn: 'T1078', good: true, weight: 6, tag: 'closed', lesson: `At minute ${s.minute} you closed a login that belonged to nobody. Doing this every month would have stopped the attack before it began.` });
      return;
    case 'reset': {
      const which = a.id.slice(6), sets: Record<string, KeyId[]> = { staff: ['staff'], admins: ['local-admin', 'helpdesk', 'domain-admin', 'spare', 'token'], programs: ['service', 'build-key', 'cloud-key'] };
      s.lostWork += which === 'staff' ? 1.5 : 3.5;
      if (which === 'admins') s.deskFooled = false;
      killKeys(s, sets[which], say, which === 'staff' ? 'Office passwords changed' : which === 'admins' ? 'Administrator passwords changed' : 'Program keys changed', `${which === 'programs' ? 'The old keys open nothing now.' : 'The old passwords are dead, and open sessions were closed too.'} Anyone already inside a machine is still there.`);
      return;
    }
    case 'bridge': s.bridgeUp = !s.bridgeUp; return say(s.bridgeUp ? 'The server bridge goes up' : 'The server bridge comes down', s.bridgeUp ? 'Nothing crosses to the server island. Most of the company is waiting.' : 'The offices and the servers are joined again.', true);
    case 'cables': s.cablesStopped = !s.cablesStopped; return say(s.cablesStopped ? 'The cable cars stop' : 'The cable cars run again', s.cablesStopped ? 'Nothing moves between the city and the cloud.' : 'The way up to the cloud is open.', true);
    case 'outside': s.outsideBlocked = !s.outsideBlocked; return say(s.outsideBlocked ? 'The harbor closes' : 'The harbor opens', s.outsideBlocked ? 'Web, VPN and partner connections are cut. Orders from outside no longer arrive.' : 'The city talks to the world again.', true);
    case 'updates': s.updatesOff = !s.updatesOff; return say(s.updatesOff ? 'Updates and the supplier\'s program stop' : 'Updates and the supplier\'s program run again', s.updatesOff ? 'Nothing new is installed, and copies that came in with an update cannot wake.' : 'Machines get their fixes again.', true);
    case 'check-backups': {
      s.backupsChecked = true;
      const safe = s.defenses.has('immutable-backups') || s.backupsLocked;
      return say(s.backupsDead ? 'The backups are gone' : 'The backups work', s.backupsDead ? 'Every copy has been deleted.' : safe ? 'The copies are complete, and nobody can delete them.' : 'The copies are complete. But anyone with an administrator login could delete them all in one minute.', mine);
    }
    case 'lock-backups':
      if (s.backupsDead) return say('Too late for the backups', 'The copies were deleted before you could unplug one.', mine);
      s.backupsLocked = true;
      if (mine) moment(s, { title: 'A copy went offline', learn: 'immutable-backups', good: true, weight: 6, tag: 'offline', lesson: `At minute ${s.minute} you unplugged a full backup. From then on they could not take away your way back.` });
      return say('One full backup is offline', 'It sits in a locked cupboard. No password in the world can reach it.', mine);
  }
}

const note = (s: State, h: string, text: string, good: boolean) => s.checked.set(h, { minute: s.minute, note: text, good });
const stoppedText = (a: TrueAlert) => (a.kind === 'report' || a.kind === 'desk' ? 'A real attack, and a person stopped it. Nobody got in this way.' : 'A real attack, and your defenses stopped it. Nobody got in this way. They may try another.');

type Say = (title: string, detail: string, seen?: boolean) => void;

function killKeys(s: State, keys: KeyId[], say: Say, title: string, detail: string): void {
  const dead = keys.filter((k) => s.keys.delete(k));
  // New logins get used on the same machines, so a machine the intruder still holds can give them up again.
  if (dead.length) for (const k of [...s.done]) if (k.startsWith('memory:')) s.done.delete(k);
  if (dead.length) moment(s, { title: 'Stolen passwords stopped working', learn: 'password-reset', good: s.side === 'defender', weight: 6, tag: 'reset', lesson: `At minute ${s.minute} ${dead.map((k) => KEYS[k].name[0].toLowerCase() + KEYS[k].name.slice(1)).join(' and ')} stopped working when the locks were changed.` });
  say(title, detail, s.side === 'defender' || dead.length > 0);
}

function verdict(s: State, alert: TrueAlert, say: Say): void {
  const h = alert.host, inside = s.infected.has(h) && s.status[h] === 'compromised', seen = visible(s, h);
  if (!alert.real && inside) alert.finding = `This alert was nothing. But while you were there, you found something else. ${story(s, h)}`;
  if (!alert.real && !inside) {
    alert.state = 'false-alarm';
    alert.finding = innocentReason(s, alert);
    note(s, h, 'Alert explained, nothing wrong', true);
    return say('A false alarm', alert.finding, s.side === 'defender');
  }
  if (inside) {
    alert.finding ??= story(s, h);
    alert.state = 'confirmed';
    confirm(s, h);
    note(s, h, 'Intruder found', false);
    if (h === 'vpn' && s.scenario.id === 'forgotten-login' && !s.closed.has('contractor')) { s.oldLoginFound = true; alert.finding += ' They used the login of a contractor who left two years ago.'; }
    return say(`The alert is real: ${name(h)}`, alert.finding, seen);
  }
  alert.state = 'closed';
  alert.finding = stoppedText(alert);
  if (!alert.stopped) alert.finding = 'It was real, but the machine has been dealt with since.';
  addHeat(s, 3 * s.tuning.heat);
  return say(`Someone tried: ${name(h)}`, alert.finding, s.side === 'defender');
}
