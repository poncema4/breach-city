import type { DefenseId, SegmentId } from '../sim/types';
import { HOSTS } from '../sim/world';
import { GAME_DEFENSES } from './defenses';
import { personAt } from '../content/inside';
import { cluesFor } from './clues';
import { storyOf } from './stories';
import type { StepAct } from './story';
import { familyOf, itemOf } from './rooms';
import type { LessonId } from './lessons';
import { disruptionOf } from './rules';
import { host, the, whoLong, type Act, type State } from './state';

/** Everything the defender can do right now. Uses only what their tools have told them. */

type Init = Omit<Act, 'side'> & { side?: 'defender'; lesson: LessonId };
const ZONES: Record<SegmentId, string> = { office: 'the office island', core: 'the server island', edge: 'the harbor gate', cloud: 'the cloud platform', port: 'the port' };
export const START = 'open-doors';
/** What the shop sells in the four cases about machines and passwords. */
const BASIC: DefenseId[] = ['mfa', 'segmentation', 'edr', 'least-privilege', 'immutable-backups', 'email-filtering', 'patching', 'app-allowlisting', 'logging', 'incident-response', 'vendor-risk', 'ai-guardrails', 'cloud-permissions'];

/** `brief` leaves out machines that nothing has pointed at. The computer defender uses it to think faster. */
export function defendMoves(s: State, brief = false): Act[] {
  const list: Act[] = [];
  const quick = s.defenses.has('incident-response') ? 0.7 : 1;
  const add = (m: Init) => { m.side = 'defender'; m.minutes = Math.round(m.minutes * quick * (m.group === 'investigate' && s.side === 'defender' ? s.tuning.effort : 1)); const act = m as Act; act.family = familyOf(act); act.item = itemOf(act); list.push(act); };
  const story = storyOf(s), tools = story?.tools && new Set(story.tools), cast = story?.cast && new Set(story.cast);

  /** Looking, calling and cutting off read the same all game long, so they are written once per machine. */
  const usual = (id: string): Act[] => {
    const known = s.usual.get(id);
    if (known) return known;
    const from = list.length, h = host(id), cut = disruptionOf(id);
    add({ id: `look:${h.id}`, kind: 'look', group: 'investigate', to: h.id, minutes: 15, disruption: 0, lesson: 'threat-hunting', label: `Search ${the(h.id)} for intruders`, why: 'Go through the machine by hand. It is slow, and clearer than any tool.' });
    if (h.kind === 'workstation') add({ id: `call:${h.id}`, kind: 'call', group: 'investigate', to: h.id, minutes: 5, disruption: 0, lesson: 'T1204.002', label: `Call ${personAt(h.id) ? whoLong(h.id) : `the ${h.id === 'dsp-04' ? 'night shift' : 'sales team'} (${h.name})`}`, why: 'Ask if anything odd happened today. People often know, and it is quick.' });
    add({ id: `isolate:${h.id}`, kind: 'isolate', group: 'contain', to: h.id, minutes: 3, disruption: cut, lesson: 'network-isolation', label: `Take ${the(h.id)} off the network`,
      why: `Nobody can steer it from outside any more. ${cut === 3 ? 'A large part of the company stops while it is off.' : cut === 2 ? 'Several teams will feel it.' : 'One small corner of the company stops work.'}` });
    const made = list.splice(from);
    s.usual.set(id, made);
    return made;
  };

  if (s.phase === 'prepare') {
    const shop = new Set(storyOf(s)?.shop ?? BASIC);
    for (const d of GAME_DEFENSES) if (shop.has(d.id) && !s.defenses.has(d.id)) add({
      id: `buy:${d.id}`, kind: 'buy', group: 'prepare', label: d.name, why: d.short, lesson: d.id, minutes: 0, cost: d.cost,
      ...(d.cost > s.budget ? { locked: `Costs ${d.cost}. You have ${s.budget} left.` } : {}) });
    for (const d of GAME_DEFENSES) if (s.bought.has(d.id)) add({
      id: `sell:${d.id}`, kind: 'sell', group: 'prepare', label: `Give back ${/^(AI)/.test(d.name) ? d.name : d.name[0].toLowerCase() + d.name.slice(1)}`, why: `You get ${d.cost} points back and can spend them on something else.`, lesson: d.id, minutes: 0, cost: -d.cost });
    add({ id: START, kind: 'start', group: 'prepare', label: 'Open the city for business', why: 'The working day begins with what you have chosen. From here on, time runs.', lesson: 'incident-response', minutes: 0 });
    return list;
  }
  if (s.phase !== 'live') return list;

  for (const a of s.alerts) if (a.state === 'new') add({
    id: `check:${a.id}`, kind: 'check', group: 'investigate', to: a.host, minutes: 10, disruption: 0, lesson: 'incident-response',
    label: `Check the alert on ${the(a.host)}`, why: `${a.title}. Find out if it is real before you act.` });

  const talk = brief ? s.alerts.map((a) => `${a.host} ${a.finding ?? ''}`).join(' ') : '';
  for (const c of story?.cares ?? []) if (c.shown(s)) {
    const locked = c.locked?.(s);
    add({ id: c.id, kind: 'care', care: c, group: c.group, to: c.to, minutes: c.minutes, disruption: c.disruption, lesson: c.lesson, label: c.label, why: c.why, ...(locked ? { locked } : {}) } as Init & StepAct);
  }
  for (const h of HOSTS) {
    // A story about a few people and machines does not ask about all the others, unless an alarm does.
    if (cast && !cast.has(h.id) && s.status[h.id] === 'healthy' && !s.suspected.has(h.id) && !s.alerts.some((a) => a.host === h.id && a.state === 'new')) continue;
    if (brief && s.status[h.id] !== 'isolated' && !s.confirmed.has(h.id) && !talk.includes(h.id) && !talk.includes(the(h.id))) continue;
    const st = s.status[h.id], sure = s.confirmed.has(h.id);
    if (st === 'encrypted' || st === 'damaged') {
      add({ id: `restore:${h.id}`, kind: 'restore', group: 'recover', to: h.id, minutes: 60, disruption: 0, lesson: 'immutable-backups', label: `Restore ${the(h.id)} from backup`, why: 'Wipe it clean and bring back the newest copy from before the intruder.', ...(s.backupsDead ? { locked: 'There is no backup left to restore from.' } : {}) });
      continue;
    }
    if (st === 'isolated') {
      add({ id: `restore:${h.id}`, kind: 'restore', group: 'recover', to: h.id, minutes: 40, disruption: 0, lesson: 'immutable-backups', label: `Wipe and rebuild ${the(h.id)}`, why: 'Erase everything and set it up fresh, so nothing can hide. Then it goes back to work.' });
      add({ id: `reconnect:${h.id}`, kind: 'reconnect', group: 'recover', to: h.id, minutes: 3, disruption: 0, lesson: 'network-isolation', label: `Reconnect ${the(h.id)}`, why: sure ? 'The intruder was in here. Plug it back in uncleaned, and they come back too.' : 'Work can continue here. Be sure it is clean first.' });
      continue;
    }
    list.push(...usual(h.id));
  }

  for (const z of ['office', 'core', 'edge', 'cloud', 'port'] as SegmentId[]) add({ id: `hunt:${z}`, kind: 'hunt', group: 'investigate', minutes: 35, disruption: 0, lesson: 'threat-hunting', label: `Hunt across ${ZONES[z]}`, why: 'Search every machine there without waiting for an alarm. A careful intruder can still slip past.' });
  add({ id: 'review-accounts', kind: 'review', group: 'investigate', minutes: 45, disruption: 0, lesson: 'T1078', label: 'Review old accounts', why: 'Compare the logins with the people who work here. A name that matches nobody is an open door.', ...(s.oldLoginFound ? { locked: 'You have already found the odd one out.' } : {}) });
  if (s.oldLoginFound && !s.closed.has('contractor')) add({ id: 'disable:contractor', kind: 'disable', group: 'contain', minutes: 5, disruption: 0, lesson: 'T1078', label: 'Close the old contractor account', why: 'Nobody works under this name any more. Closing it hurts only the intruder.' });
  add({ id: 'reset:staff', kind: 'reset', group: 'contain', minutes: 10, disruption: 1, lesson: 'password-reset', label: 'Reset office passwords', why: 'Stolen office logins stop working. It does not push out someone already inside.' });
  add({ id: 'reset:admins', kind: 'reset', group: 'contain', minutes: 20, disruption: 2, lesson: 'password-reset', label: 'Reset every administrator password', why: 'Stolen administrator logins stop working. Cut off infected machines first, or the new ones get stolen too.' });
  add({ id: 'reset:programs', kind: 'reset', group: 'contain', minutes: 25, disruption: 2, lesson: 'T1552', label: 'Change the keys that programs use', why: 'Stolen program keys stop working. Some systems will stumble for a while.' });
  if (s.bridgeUp) add({ id: 'lower-bridge', kind: 'bridge', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Lower the server bridge', why: 'The offices can reach the servers again. So can anyone hiding in the offices.' });
  else add({ id: 'raise-bridge', kind: 'bridge', group: 'contain', minutes: 2, disruption: 3, lesson: 'network-isolation', label: 'Raise the server bridge', why: 'Nothing crosses to the server island. It buys time, and most of the company waits.' });
  if (s.cablesStopped) add({ id: 'start-cables', kind: 'cables', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Start the cable cars', why: 'The offices can reach the cloud again.' });
  else add({ id: 'stop-cables', kind: 'cables', group: 'contain', minutes: 2, disruption: 2, lesson: 'network-isolation', label: 'Stop the cable cars', why: 'Nothing moves between city and cloud. Someone with a stolen key can still come in from outside.' });
  if (s.outsideBlocked) add({ id: 'open-outside', kind: 'outside', group: 'recover', minutes: 2, disruption: 0, lesson: 'network-isolation', label: 'Open the outside connection', why: 'Web, remote work and partners come back.' });
  else add({ id: 'block-outside', kind: 'outside', group: 'contain', minutes: 2, disruption: 3, lesson: 'network-isolation', label: 'Block the outside connection', why: 'An intruder steers from outside, so this cuts the strings. Customers are cut off too, and the cloud stays open.' });
  if (s.updatesOff) add({ id: 'start-updates', kind: 'updates', group: 'recover', minutes: 2, disruption: 0, lesson: 'vendor-risk', label: 'Allow updates and the supplier\'s program again', why: 'Machines get their fixes again. A copy still asleep on them can wake.' });
  else add({ id: 'stop-updates', kind: 'updates', group: 'contain', minutes: 5, disruption: 1, lesson: 'vendor-risk', label: 'Stop updates and switch off the supplier\'s program', why: 'No new copies arrive, and those already installed cannot wake.' });
  if (!s.backupsChecked) add({ id: 'check-backups', kind: 'check-backups', group: 'recover', minutes: 15, disruption: 0, lesson: 'immutable-backups', label: 'Check that the backups work', why: 'A backup nobody has tested is only a hope. See if someone could delete it.' });
  if (!s.backupsLocked && !s.defenses.has('immutable-backups')) add({ id: 'lock-backups', kind: 'lock-backups', group: 'recover', minutes: 30, disruption: 1, lesson: 'immutable-backups', label: 'Take a backup copy offline', why: 'Unplug one full copy. Nobody can delete what they cannot reach.', ...(s.backupsDead ? { locked: 'The backups are already gone.' } : {}) });
  // Whoever has looked once knows where to begin.
  if (s.glimpses.size) for (let i = 0; i < list.length; i++) if (s.glimpses.has(list[i].id)) list[i] = { ...list[i], minutes: Math.max(2, Math.round(list[i].minutes * 0.7)) };
  const shown = tools ? list.filter((m) => m.kind === 'care' || tools.has(m.kind)) : list;
  if (!brief) for (const m of shown) if (m.kind === 'check' || ((m.kind === 'look' || m.kind === 'call') && (m.clues || s.checked.has(m.to!) || s.alerts.some((a) => a.host === m.to && a.state === 'new')))) m.clues = cluesFor(s, m);
  return shown;
}

