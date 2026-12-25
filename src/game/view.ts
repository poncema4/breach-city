import { HOSTS } from '../sim/world';
import { attackMoves } from './attack-moves';
import { cutOff, disruptionOf, goals, importance, tollOf, uptime } from './rules';
import { storyOf } from './stories';
import { progress } from './tasks';
import { hasMemory, roomFor } from './rooms';
import { clock, held, host, KEYS, mentionsIn, type State } from './state';
import type { GameView, HostView, Side } from './types';

/**
 * The only door between the truth and a player. Everything here is built fresh, and a side gets
 * only what it has learned. The computer players look through this same door.
 */
export function viewFor(s: State, side: Side, rooms = false): GameView {
  const attacker = side === 'attacker', over = s.phase === 'over', open = new Map<string, number>();
  if (!attacker) for (const a of s.alerts) if (a.state === 'new') open.set(a.host, (open.get(a.host) ?? 0) + 1);
  const ring = storyOf(s)?.ring, risk = attacker && s.phase === 'live' ? storyOf(s)?.waiting?.(s) : undefined;
  const mine = attacker ? s.aim : s.task, text = mine.later?.(s) ?? mine.text, toll = attacker || s.phase !== 'live' ? undefined : tollOf(s);
  return {
    // The goal is the one of this game, and not the usual one of the story.
    scenario: { ...s.scenario, briefing: { ...s.scenario.briefing }, goal: { ...s.scenario.goal, [side]: text }, targets: [...s.scenario.targets] },
    side, difficulty: s.difficulty, phase: s.phase, minute: s.minute,
    hosts: Object.fromEntries(HOSTS.map((h) => [h.id, attacker ? attackerHost(s, h.id) : defenderHost(s, h.id, open.get(h.id) ?? 0)])),
    defenses: attacker && !over ? [...s.knownDefenses] : [...s.defenses],
    task: { id: mine.id, title: mine.title, text },
    want: mine.want, start: s.lead,
    plan: { steps: [...mine.plan], done: attacker === (s.side === 'attacker') ? progress(s) : 0 },
    today: { id: s.day.id, title: s.day.title, text: s.day.text },
    ...(attacker && s.now && s.phase === 'live' ? { now: { id: s.now.id, title: s.now.title, text: s.now.text, tip: s.now.tip, until: s.now.until, ...(s.now.host ? { host: s.now.host } : {}), ...(!s.now.heard ? { fresh: true } : {}) } } : {}),
    keys: attacker ? [...s.keys].map((id) => ({ id, ...KEYS[id] })) : [],
    // A full bar means caught, so it never looks full a moment too early.
    heat: attacker ? Math.min(Math.round(s.heat), over || s.heat >= 100 ? 100 : 99) : 0,
    alerts: attacker ? [] : s.alerts.map((a) => ({
      id: a.id, minute: a.minute, host: a.host, title: a.title, raw: a.raw, plain: a.plain, severity: a.severity, state: a.state, ...(a.urgent ? { urgent: true } : {}), ...(a.ask && !(attacker ? undefined : storyOf(s)?.absent?.(s, a.host) && s.facts.has('heard-flying')) ? { ask: true } : {}), ...(a.finding ? { finding: a.finding } : {}), ...(a.about ? { about: a.about } : {}), ...(a.beside ? { beside: true } : {}), ...(a.cure ? { cure: a.cure } : {}), ...(a.state === 'new' && ring?.kinds.includes(a.kind as never) && !ring.off?.(s) ? { ring: ring.move } : {}), ...(rooms ? { mentions: mentionsIn(a.title, a.raw, a.plain, a.finding) } : {}) })),
    budget: attacker ? 0 : s.budget,
    uptime: uptime(s),
    ...(toll ? { toll } : {}),
    ...(attacker ? { goals: goals(s) } : {}), timeLeft: Math.max(0, s.deadline - s.minute),
    ...(risk ? { risk } : {}),
    ...(rooms ? { rooms: Object.fromEntries(HOSTS.filter((h) => !attacker || s.known.has(h.id)).map((h) => [h.id, roomFor(s, h.id, side)])) } : {}),
    ...(storyOf(s)?.meters ? { meters: storyOf(s)!.meters!(s, attacker) } : {}),
    links: { bridge: !s.bridgeUp, cables: !s.cablesStopped, outside: !s.outsideBlocked },
    ...(s.ending ? { ending: { ...s.ending, turningPoints: s.ending.turningPoints.map((t) => ({ ...t })) } } : {}),
  };
}

function attackerHost(s: State, id: string): HostView {
  if (!s.known.has(id)) return { id, known: false, status: 'healthy', access: 'none', facts: [] };
  const h = host(id), inside = s.infected.get(id), st = s.status[id], mine = inside && st === 'compromised';
  const facts: HostView['facts'] = [{ label: 'What it does', value: h.about }];
  if (mine) {
    facts.push({ label: 'Your access', value: inside === 'admin' ? 'Full control' : 'An ordinary user', good: inside === 'admin' });
    if (s.done.has(`memory:${id}`)) facts.push({ label: 'Passwords in memory', value: 'Already taken' });
    else if (hasMemory(id)) facts.push({ label: 'Passwords in memory', value: 'Not checked yet' });
    if (!held(s).includes(id)) facts.push({ label: 'Connection', value: 'Your line from outside is cut for now', good: false });
  } else if (st === 'isolated') facts.push({ label: 'Connection', value: 'Off the network', good: false });
  if (id === s.repaired && !s.knownDefenses.has('least-privilege')) facts.push({ label: 'Repair sticker', value: 'IT fixed this laptop last week and may have left a login behind', good: true });
  if (cutOff(s, 'files', id) === 'bridge' || (h.segment === 'core' && s.bridgeUp)) facts.push({ label: 'Bridge', value: 'Raised', good: false });
  return { id, known: true, status: st === 'healthy' || st === 'compromised' ? (mine ? 'compromised' : 'healthy') : st, access: mine ? inside : 'none', facts };
}

function defenderHost(s: State, id: string, open: number): HostView {
  const h = host(id), st = s.status[id];
  const status: HostView['status'] = st === 'encrypted' || st === 'isolated' || st === 'damaged' ? st : s.confirmed.has(id) ? 'compromised' : open || s.suspected.has(id) ? 'suspicious' : 'healthy';
  const facts: HostView['facts'] = [
    { label: h.kind === 'workstation' ? 'Who works here' : 'What it does', value: h.about },
    ...(st === 'isolated' ? [] : [{ label: 'If you cut it off', value: ['Nobody notices', 'A small corner stops', 'Several teams feel it', 'Much of the company stops'][disruptionOf(id)] + `, about ${Math.max(1, Math.round(importance(id)))}% of normal work. The bar drops by a quarter of that at once, and more the longer it stays off` }]),
  ];
  const shut = id === 'partner' && s.facts.has('shielded') ? 'You shut this door, and partners are waiting' : h.segment === 'port' && s.portUp ? 'The port bridge is up' : id === 'fin-01' && s.paymentsHeld ? 'You paused every payment' : h.segment === 'core' && s.bridgeUp ? 'The server bridge is up' : undefined;
  if (shut) facts.push({ label: 'Closed for now', value: shut, good: false });
  if (open) facts.push({ label: 'Open alerts', value: String(open), good: false });
  // A machine that is off the network needs no more pointing at.
  if (s.suspected.has(id) && status === 'suspicious') facts.push({ label: 'Evidence', value: 'Records on another machine point here', good: false });
  const c = s.checked.get(id);
  if (c) facts.push({ label: `Checked at ${clock(c.minute)}`, value: c.note, good: c.good });
  const said = s.staffSaid.get(id);
  if (said) facts.push({ label: 'The person said', value: said });
  if (id === 'backup' && s.backupsChecked) facts.push({ label: 'Backups', value: s.backupsDead ? 'Deleted' : s.backupsLocked || s.defenses.has('immutable-backups') ? 'Complete and locked' : 'Complete, but an administrator could delete them', good: !s.backupsDead && (s.backupsLocked || s.defenses.has('immutable-backups')) });
  return { id, known: true, status, access: 'none', facts };
}

/** True when the attacker still has something to try besides waiting. */
export const canContinue = (s: State) => s.outsideBlocked || (storyOf(s)?.steps.some((x) => !s.facts.has('fixed') && !s.facts.has(x.gives[0]) && x.closed?.(s) && (s.tries.get(x.id) ?? 0) < (x.tries ?? 1)) ?? false) || attackMoves(s).some((m) => !m.locked && m.kind !== 'wait' && m.kind !== 'settle');
