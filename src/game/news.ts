import type { DefenseId } from '../sim/types';
import { spokenName } from './defenses';
import { tollOf, uptime } from './rules';
import { storyOf } from './stories';
import { cap, held, KEYS, listed, plural, the, type Act, type KeyId, type State } from './state';
import type { News } from './types';

/** What the other side did since the player's last move, said in plain words with what it costs. */

export interface Before {
  minute: number; held: string[]; infected: string[]; keys: KeyId[]; rigged?: string; packed: [string, string][];
  facts: string[]; paused: boolean; port: boolean; bridge: boolean; cables: boolean; outside: boolean; updates: boolean; moves: Act[]; status: Record<string, string>; alerts: number; events: number; uptime: number;
}

export function remember(s: State, moves: Act[]): Before {
  return {
    minute: s.minute, held: held(s), infected: [...s.infected.keys()].filter((h) => s.status[h] === 'compromised'), keys: [...s.keys], rigged: s.rigged && s.status[s.rigged] === 'compromised' ? s.rigged : undefined,
    packed: [...s.packed].filter(([d, at]) => !s.sent.has(d) && s.status[at] === 'compromised'), facts: [...s.facts], paused: s.paymentsHeld, port: s.portUp, bridge: s.bridgeUp, cables: s.cablesStopped, outside: s.outsideBlocked, updates: s.updatesOff,
    moves: moves.filter((m) => !m.locked), status: { ...s.status }, alerts: s.alerts.length, events: s.events.length, uptime: uptime(s),
  };
}

const small = (t: string) => t[0].toLowerCase() + t.slice(1);

/** Why a move that was there before is gone, when the defenders took it away. */
export function takenAway(s: State, m: Act): string | undefined {
  if (m.from && m.from !== 'internet' && s.status[m.from] === 'isolated') return `Security cut off ${the(m.from)}, so you cannot do this from there any more.`;
  if (m.from && m.from !== 'internet' && !s.infected.has(m.from) && s.everInfected.has(m.from)) return `Security rebuilt ${the(m.from)}, and your way in went with it.`;
  if (m.to && s.status[m.to] === 'isolated') return `${cap(the(m.to))} was taken off the network.`;
  if (m.key && !s.keys.has(m.key) && m.key === s.ended) return `Old passwords ended today, so ${small(KEYS[m.key].name)} opens nothing now.`;
  if (m.key && !s.keys.has(m.key)) return `Security changed the password, so ${small(KEYS[m.key].name)} opens nothing now.`;
  return undefined;
}

export function newsFor(s: State, b: Before, now: Act[]): News[] {
  const out: News[] = [];
  if (s.side === 'attacker') {
    const open = new Set(now.filter((m) => !m.locked).map((m) => m.id)), gone = b.moves.filter((m) => !open.has(m.id));
    const labels = (test: (m: Act) => boolean) => { const l = [...new Set(gone.filter(test).map((m) => m.label))].slice(0, 5); return l.length ? { lost: l } : {}; };
    for (const h of b.infected) if (s.status[h] === 'isolated') {
      const left = held(s).length;
      out.push({ title: `Security cut off ${the(h)}`, text: left ? `You can no longer use it. You still hold ${plural(left, 'other machine')}.` : 'You can no longer use it, and it was the last machine you had. You need a new way in.', ...labels((m) => m.from === h) });
    } else if (!s.infected.has(h) && s.status[h] === 'healthy') out.push({ title: `Security rebuilt ${the(h)}`, text: 'Everything you had on it was erased, and it no longer listens to you.', ...labels((m) => m.from === h) });
    if (b.rigged && s.rigged !== b.rigged || b.rigged && s.status[b.rigged] !== 'compromised' && s.status[b.rigged] !== 'encrypted') out.push({ title: 'The final order is gone', text: `It was waiting on ${the(b.rigged)}, and you lost that machine. You have to prepare it again somewhere else.` });
    for (const [, at] of b.packed) if (s.status[at] === 'isolated' || !s.infected.has(at)) out.push({ title: 'Your bundle is out of reach', text: `The stolen data was packed on ${the(at)}. It never left the city, so you have to pack it again from somewhere else.` });
    const story = storyOf(s);
    for (const f of b.facts) if (!s.facts.has(f) && story?.losses?.[f]) out.push({ ...story.losses[f] });
    if (s.portUp && !b.port) out.push({ title: 'The port bridge is up', text: 'Nothing crosses to the port until they lower it.' });
    if (s.paymentsHeld && !b.paused) out.push({ title: 'They paused every payment', text: 'Grace may believe you, and still no money leaves for now.' });
    if (s.facts.has('shielded') && !b.facts.includes('shielded')) out.push({ title: 'They shut the partner door', text: 'Nothing goes in or out through the gateway until they open it again.' });
    if (s.facts.has('public') && !b.facts.includes('public')) out.push({ title: 'The hole is in the news', text: 'The supplier warned everyone. A fix will follow in a few hours, and then your window closes.' });
    if (s.facts.has('fix-out') && !b.facts.includes('fix-out')) out.push({ title: 'The fix is out', text: 'The supplier published it. As soon as they install it, the window is a wall.' });
    const dead = b.keys.filter((k) => !s.keys.has(k));
    if (dead.length) out.push({ title: dead.includes('spare') || dead.includes('contractor') ? 'Security closed an account you used' : dead.every((k) => k === s.ended) ? 'Old passwords ended today' : 'Security changed the locks', text: `${cap(listed(dead.map((k) => small(KEYS[k].name))))} ${dead.length === 1 ? 'opens' : 'open'} nothing now. Machines you already hold stay yours.`, ...labels((m) => !!m.key && dead.includes(m.key)) });
    if (s.bridgeUp && !b.bridge) out.push({ title: 'The server bridge is up', text: 'Nothing crosses between the offices and the servers until they lower it.', ...labels((m) => m.group === 'spread') });
    if (!s.bridgeUp && b.bridge) out.push({ title: 'The server bridge is down again', text: 'You can cross to the servers once more.' });
    if (s.outsideBlocked && !b.outside) out.push({ title: 'The way outside is blocked', text: 'Your orders reach nothing except the cloud until they open it again.' });
    if (s.cablesStopped && !b.cables) out.push({ title: 'The cable cars stopped', text: 'You cannot get from the city to the cloud for now.' });
    if (s.updatesOff && !b.updates) out.push({ title: 'The supplier\'s program is switched off', text: 'Your sleeping copies cannot wake up while it is off.', ...labels((m) => m.kind === 'wake') });
    return out;
  }
  const dark = Object.keys(s.status).filter((h) => s.status[h] === 'encrypted' && b.status[h] !== 'encrypted');
  if (dark.includes('backup')) out.push({ title: 'The backups were deleted', text: 'A locked machine cannot be brought back from a copy any more.', lost: ['Restore a machine from backup'] });
  const others = dark.filter((h) => h !== 'backup');
  if (others.length) out.push({ title: `${plural(others.length, 'machine')} went dark`, text: 'Their files are scrambled, and the people who need them have stopped working.' });
  const held_ = new Map<DefenseId, number>();
  for (const e of s.events.slice(b.events)) if (e.seen && e.outcome === 'blocked' && e.by) held_.set(e.by, (held_.get(e.by) ?? 0) + 1);
  for (const [d] of held_) out.push({ title: `${cap(spokenName(d))} stopped something`, text: 'Somebody real was behind it. They now know this way is closed, so expect them to try another.' });
  const last = s.events.slice(b.events).find((e) => e.title.startsWith('You are not sure yet about '));
  if (last && !s.events.slice(b.events).some((e) => e.title === 'A colleague looks with you')) out.push({ title: 'The question is still open', text: `Nobody knows yet what is going on with ${last.title.slice(27)}. A second look is quicker than the first.` });
  const fresh = s.alerts.slice(b.alerts).filter((a) => a.state === 'new');
  if (fresh.length) out.push({ title: fresh.length === 1 ? 'A new alert came in' : `${fresh.length} new alerts came in`, text: fresh.length === 1 ? `${fresh[0].title}.` : `They are about ${listed([...new Set(fresh.map((a) => the(a.host)))].slice(0, 4))}. Decide which one comes first.` });
  // Work that goes down by itself needs a reason, or the number at the top is a riddle.
  const toll = tollOf(s), lost = b.uptime - uptime(s);
  if (toll && lost >= 3) out.push({ title: `Work went down by ${lost} percent`, text: toll });
  return out.slice(-6);
}
