import type { SegmentId } from '../sim/types';
import { HOSTS } from '../sim/world';
import { GAME_DEFENSES } from './defenses';
import type { LessonId } from './lessons';
import { disruptionOf } from './rules';
import { host, the, who, whoIn, type Act, type State } from './state';

/** Everything the defender can do right now. Uses only what their tools have told them. */

type Init = Omit<Act, 'side'> & { side?: 'defender'; lesson: LessonId };
const ZONES: Record<SegmentId, string> = { office: 'the office island', core: 'the server island', edge: 'the harbor gate', cloud: 'the cloud platform' };
export const START = 'open-doors';

/** `brief` leaves out machines that nothing has pointed at. The computer defender uses it to think faster. */
export function defendMoves(s: State, brief = false): Act[] {
  const list: Act[] = [];
  const quick = s.defenses.has('incident-response') ? 0.7 : 1;
  const add = (m: Init) => { m.side = 'defender'; m.minutes = Math.round(m.minutes * quick * (m.group === 'investigate' && s.side === 'defender' ? s.tuning.effort : 1)); list.push(m as Act); };

  /** Looking, calling and cutting off read the same all game long, so they are written once per machine. */
  const usual = (id: string): Act[] => {
    const known = s.usual.get(id);
    if (known) return known;
    const from = list.length, h = host(id), cut = disruptionOf(id);
    add({ id: `look:${h.id}`, kind: 'look', group: 'investigate', to: h.id, minutes: 15, disruption: 0, lesson: 'threat-hunting', label: `Search ${whoIn(h.id)} for intruders`, why: 'Go through the machine by hand. It takes time and gives a clear answer more often than any tool.' });
    if (h.kind === 'workstation') add({ id: `call:${h.id}`, kind: 'call', group: 'investigate', to: h.id, minutes: 5, disruption: 0, lesson: 'T1204.002', label: `Call the person at ${who(h.id)}`, why: 'Ask if anything odd happened today. People often know, and it takes five minutes.' });
    add({ id: `isolate:${h.id}`, kind: 'isolate', group: 'contain', to: h.id, minutes: 3, disruption: cut, lesson: 'network-isolation', label: `Take ${whoIn(h.id)} off the network`,
      why: `Cut its connections so nobody can use it from outside. ${cut === 3 ? 'A large part of the company stops while it is off.' : cut === 2 ? 'Several teams will feel it.' : 'One small corner of the company stops work.'}` });
    const made = list.splice(from);
    s.usual.set(id, made);
    return made;
  };

  if (s.phase === 'prepare') {
    for (const d of GAME_DEFENSES) if (!s.defenses.has(d.id)) add({
      id: `buy:${d.id}`, kind: 'buy', group: 'prepare', label: d.name, why: d.what, lesson: d.id, minutes: 0, cost: d.cost,
      ...(d.cost > s.budget ? { locked: `Costs ${d.cost}. You have ${s.budget} left.` } : {}) });
    add({ id: START, kind: 'start', group: 'prepare', label: 'Open the city for business', why: 'The working day begins with whatever you have chosen. From here on, time runs.', lesson: 'incident-response', minutes: 0 });
    return list;
  }
  if (s.phase !== 'live') return list;

  for (const a of s.alerts) if (a.state === 'new') add({
    id: `check:${a.id}`, kind: 'check', group: 'investigate', to: a.host, minutes: 10, disruption: 0, lesson: 'incident-response',
    label: `Check the alert on ${who(a.host)}`, why: `${a.title}. ${a.plain} Find out if it is real before you act.` });

  const story = brief ? s.alerts.map((a) => `${a.host} ${a.finding ?? ''}`).join(' ') : '';
  for (const h of HOSTS) {
    if (brief && s.status[h.id] !== 'isolated' && !s.confirmed.has(h.id) && !story.includes(h.id) && !story.includes(the(h.id))) continue;
    const st = s.status[h.id], sure = s.confirmed.has(h.id);
    if (st === 'encrypted' || st === 'damaged') {
      add({ id: `restore:${h.id}`, kind: 'restore', group: 'recover', to: h.id, minutes: 60, disruption: 0, lesson: 'immutable-backups', label: `Restore ${whoIn(h.id)} from backup`, why: 'Wipe it clean and bring back the newest copy from before the intruder arrived.', ...(s.backupsDead ? { locked: 'There is no backup left to restore from.' } : {}) });
      continue;
    }
    if (st === 'isolated') {
      add({ id: `restore:${h.id}`, kind: 'restore', group: 'recover', to: h.id, minutes: 40, disruption: 0, lesson: 'immutable-backups', label: `Wipe and rebuild ${who(h.id)}`, why: 'Save a copy for the investigators, then erase everything and set it up fresh, so nothing can hide in it. Then it goes back on the network.' });
      add({ id: `reconnect:${h.id}`, kind: 'reconnect', group: 'recover', to: h.id, minutes: 3, disruption: 0, lesson: 'network-isolation', label: `Reconnect ${who(h.id)}`, why: sure ? 'The intruder was in here. If you plug it back in without cleaning it, you let them back in too.' : 'Work can continue here. Be sure it is clean first.' });
      continue;
    }
    list.push(...usual(h.id));
  }

  for (const z of ['office', 'core', 'edge', 'cloud'] as SegmentId[]) add({ id: `hunt:${z}`, kind: 'hunt', group: 'investigate', minutes: 35, disruption: 0, lesson: 'threat-hunting', label: `Hunt across ${ZONES[z]}`, why: 'Do not wait for an alarm. Search every machine there for traces of someone who should not be. It may miss a careful one.' });
  add({ id: 'review-accounts', kind: 'review', group: 'investigate', minutes: 45, disruption: 0, lesson: 'T1078', label: 'Review old accounts', why: 'Compare the list of logins with the list of people who work here. Names that match nobody are open doors.', ...(s.oldLoginFound ? { locked: 'You have already found the odd one out.' } : {}) });
  if (s.oldLoginFound && !s.closed.has('contractor')) add({ id: 'disable:contractor', kind: 'disable', group: 'contain', minutes: 5, disruption: 0, lesson: 'T1078', label: 'Close the old contractor account', why: 'Nobody works under this name any more. Closing it hurts nobody but the intruder.' });
  add({ id: 'reset:staff', kind: 'reset', group: 'contain', minutes: 10, disruption: 1, lesson: 'password-reset', label: 'Reset office passwords', why: 'Stolen staff logins stop working. It does not push out someone who is already inside a machine.' });
  add({ id: 'reset:admins', kind: 'reset', group: 'contain', minutes: 20, disruption: 2, lesson: 'password-reset', label: 'Reset every administrator password', why: 'Help desk, laptop and domain administrator logins all change. So does the key that signs staff passes, and accounts nobody can explain are closed. Do it after you cut off the infected machines, or they will simply steal the new ones.' });
  add({ id: 'reset:programs', kind: 'reset', group: 'contain', minutes: 25, disruption: 2, lesson: 'T1552', label: 'Change the keys that programs use', why: 'Cloud keys and program passwords are replaced. Some systems will stumble for a while.' });
  if (s.bridgeUp) add({ id: 'lower-bridge', kind: 'bridge', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Lower the server bridge', why: 'The offices can work with the servers again. So can anyone hiding in the offices.' });
  else add({ id: 'raise-bridge', kind: 'bridge', group: 'contain', minutes: 2, disruption: 3, lesson: 'network-isolation', label: 'Raise the server bridge', why: 'Nothing crosses to the server island until you lower it. It buys time, and most of the company waits.' });
  if (s.cablesStopped) add({ id: 'start-cables', kind: 'cables', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Start the cable cars', why: 'The offices can reach the cloud again.' });
  else add({ id: 'stop-cables', kind: 'cables', group: 'contain', minutes: 2, disruption: 2, lesson: 'network-isolation', label: 'Stop the cable cars', why: 'Nothing moves between the city and the cloud. The cloud can still be reached from the internet by someone with a key.' });
  if (s.outsideBlocked) add({ id: 'open-outside', kind: 'outside', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Open the outside connection', why: 'Web, remote work and partners come back.' });
  else add({ id: 'block-outside', kind: 'outside', group: 'contain', minutes: 2, disruption: 3, lesson: 'network-isolation', label: 'Block the outside connection', why: 'An intruder steers from outside, so this cuts their strings and keeps stolen files in. Customers and partners are cut off too. The cloud keeps its own door.' });
  if (s.updatesOff) add({ id: 'start-updates', kind: 'updates', group: 'recover', minutes: 2, disruption: 0, lesson: 'vendor-risk', label: 'Allow updates and the supplier\'s program again', why: 'Machines get their fixes again. Any copy still asleep on them can wake.' });
  else add({ id: 'stop-updates', kind: 'updates', group: 'contain', minutes: 5, disruption: 1, lesson: 'vendor-risk', label: 'Stop updates and switch off the supplier\'s program', why: 'No new copies arrive, and the ones already installed cannot wake while the program is off.' });
  if (!s.backupsChecked) add({ id: 'check-backups', kind: 'check-backups', group: 'recover', minutes: 15, disruption: 0, lesson: 'immutable-backups', label: 'Check that the backups work', why: 'A backup nobody has tested is only a hope. See if the copies are there and if someone could delete them.' });
  if (!s.backupsLocked && !s.defenses.has('immutable-backups')) add({ id: 'lock-backups', kind: 'lock-backups', group: 'recover', minutes: 30, disruption: 1, lesson: 'immutable-backups', label: 'Take a backup copy offline', why: 'Unplug one full copy and lock it in a cupboard. Nobody can delete what they cannot reach.', ...(s.backupsDead ? { locked: 'The backups are already gone.' } : {}) });
  return list;
}

