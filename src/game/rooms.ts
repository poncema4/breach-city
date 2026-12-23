import { spotIn, type Spot } from '../content/inside';
import type { Act, Dataset, State } from './state';
import { host } from './state';
import type { Move, RoomState, Side } from './types';

/** What a player may know about the inside of a machine, and which thing in a room a move touches. */

const MEMORY = new Set(['jump', 'dc', 'erp-app', 'wms']);
const FILES = new Set(['files', 'intranet', 'wms', 'erp-app', 'cloud-app', 'build', 'vault']);
export const hasMemory = (id: string) => host(id).kind === 'workstation' || MEMORY.has(id);
export const hasNotes = (id: string) => FILES.has(id) || host(id).dept === 'IT';

export function roomFor(s: State, id: string, side: Side): RoomState {
  const locked = s.status[id] === 'encrypted' || s.status[id] === 'damaged' ? { locked: true } : {};
  const backups = id === 'backup' && s.backupsDead ? { backups: 'gone' as const } : {};
  const changed = (keys: string[]) => { const gone = keys.filter((k) => !s.keys.has(k as never)); return gone.length ? { changed: gone } : {}; };
  if (side === 'defender') {
    const taken = [...(s.proven.get(id) ?? [])];
    return {
      staff: true, certain: true, defenses: [...s.defenses], ...(taken.length ? { taken, ...changed(taken) } : {}), ...locked, ...backups,
      ...(id === 'backup' && s.backupsLocked && !s.backupsDead ? { backups: 'offline' as const } : {}),
      ...(s.closed.has('contractor') ? { oldLogin: 'closed' as const } : s.oldLoginFound ? { oldLogin: 'found' as const } : s.accountsChecked ? { oldLogin: 'tidy' as const } : {}),
    };
  }
  const inside = s.everInfected.has(id), seen: ('memory' | 'files')[] = [];
  if (s.done.has(`memory:${id}`)) seen.push('memory');
  if (s.done.has(`search:${id}`)) seen.push('files');
  const taken: string[] = [...(s.stolen.get(id) ?? [])];
  if ((id === 'vpn' || id === 'wms') && s.keys.has('contractor')) taken.push('contractor');
  const copied = [...s.packed.keys(), ...s.sent].some((d: Dataset) => d === id);
  return {
    ...(!inside ? { unsearched: true, outside: true } : (hasMemory(id) || hasNotes(id)) && !seen.length ? { unsearched: true } : {}),
    defenses: [...s.knownDefenses], ...(s.done.has('study') ? { certain: true } : {}),
    ...(seen.length ? { seen, found: taken.filter((k) => k !== 'contractor') } : {}), ...(taken.length ? { taken, ...changed(taken) } : {}), ...(copied ? { copied: true } : {}), ...locked, ...backups,
  };
}

/** Which side of a move the thing is on, and what it is. */
const TOUCHES: Record<string, [side: 'from' | 'to' | string, spot: Spot]> = {
  memory: ['from', 'memory'], search: ['from', 'files'], copy: ['to', 'loot'], wreck: ['to', 'backups'], rig: ['from', 'orders'], encrypt: ['from', 'orders'], forge: ['from', 'names'],
  mail: ['to', 'mail'], thread: ['to', 'mail'], note: ['to', 'mail'], probe: ['to', 'door'], research: ['to', 'door'], flaw: ['to', 'hole'], poison: ['to', 'update'], prep: ['to', 'update'], support: ['to', 'support'], listen: ['from', 'update'],
  look: ['from', 'pipe'], study: ['from', 'guard'], clean: ['from', 'guard'], bait: ['files', 'trap'], desk: ['to', 'voicemail'], wake: ['to', 'door'], go: ['to', 'door'],
  'ask-where': ['to', 'robot'], 'ask-secrets': ['from', 'robot'], 'ask-data': ['from', 'robot'], 'ask-wide': ['from', 'robot'], remember: ['from', 'robot'], door: ['from', 'pipe'], send: ['from', 'pipe'], drip: ['from', 'pipe'],
  check: ['to', 'guard'], isolate: ['to', 'door'], reconnect: ['to', 'door'], call: ['to', 'person'], review: ['vpn', 'account'], disable: ['vpn', 'account'],
  'check-backups': ['backup', 'backups'], 'lock-backups': ['backup', 'backups'], updates: ['patch', 'update'],
};

export function itemOf(m: Act): Move['item'] {
  const t = TOUCHES[m.kind];
  if (m.kind === 'look' && m.side === 'defender') return m.to ? spotIn(m.to, 'guard') : undefined;
  if (!t) return undefined;
  const id = t[0] === 'from' ? m.from : t[0] === 'to' ? m.to : t[0];
  return !id || id === 'internet' ? undefined : spotIn(id, t[1]);
}

const FAMILY: Record<string, string> = {
  mail: 'send-document', thread: 'send-document', look: 'look-around', memory: 'take-passwords', search: 'search-notes', wake: 'wake-copy', clean: 'wipe-tracks', note: 'hidden-orders',
  check: 'check-alert', call: 'call-person', isolate: 'cut-off', reconnect: 'reconnect', restore: 'rebuild', hunt: 'hunt', reset: 'reset-passwords', buy: 'buy-defense', sell: 'sell-defense',
};
/** Moves that differ only in their target share a family, so a screen can fold them into one. */
export function familyOf(m: Act): string | undefined {
  if (m.kind === 'look' && m.side === 'defender') return 'search-machine';
  if (m.kind === 'go') return m.label.startsWith('Take over') && host(m.to!).kind === 'workstation' ? 'take-over-laptop' : undefined;
  return FAMILY[m.kind];
}
