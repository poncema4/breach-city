import { spotIn, type Spot } from '../content/inside';
import type { Act, Dataset, State } from './state';
import type { StepAct } from './story';
import { host } from './state';
import type { Move, RoomState, Side } from './types';

/** What a player may know about the inside of a machine, and which thing in a room a move touches. */

const MEMORY = new Set(['jump', 'dc', 'erp-app', 'wms']);
const FILES = new Set(['files', 'intranet', 'wms', 'erp-app', 'cloud-app', 'build', 'vault']);
export const hasMemory = (id: string) => host(id).kind === 'workstation' || MEMORY.has(id);
export const hasNotes = (id: string) => FILES.has(id) || host(id).dept === 'IT';

export function roomFor(s: State, id: string, side: Side): RoomState {
  const locked = s.status[id] === 'encrypted' || s.status[id] === 'damaged' ? { locked: true } : {};
  const backups = id === 'backup' && s.backupsDead || id === 'historian' && s.facts.has('spare-gone') && (side === 'attacker' || s.phase === 'over') ? { backups: 'gone' as const } : {}, cleared = id === 'partner' && s.facts.has('cleared') ? { cleared: true } : {};
  const changed = (keys: string[]) => { const gone = keys.filter((k) => !s.keys.has(k as never)); return gone.length ? { changed: gone } : {}; };
  if (side === 'defender') {
    const taken = [...(s.proven.get(id) ?? [])];
    return {
      staff: true, certain: true, defenses: [...s.defenses], ...(taken.length ? { taken, ...changed(taken) } : {}), ...locked, ...backups, ...cleared,
      ...(id === 'backup' && s.backupsLocked && !s.backupsDead ? { backups: 'offline' as const } : {}),
      ...(s.closed.has('contractor') ? { oldLogin: 'closed' as const } : s.oldLoginFound ? { oldLogin: 'found' as const } : s.accountsChecked ? { oldLogin: 'tidy' as const } : {}),
    };
  }
  const inside = s.everInfected.has(id), seen: ('memory' | 'files')[] = [];
  if (s.done.has(`memory:${id}`)) seen.push('memory');
  if (s.done.has(`search:${id}`)) seen.push('files');
  const taken: string[] = [...(s.stolen.get(id) ?? [])];
  if ((id === 'vpn' || id === 'wms') && s.keys.has('contractor')) taken.push('contractor');
  // In some stories the loot is a fact and not a bundle on a machine.
  const took = (...f: string[]) => f.some((x) => s.facts.has(x)), copied = [...s.packed.keys(), ...s.sent].some((d: Dataset) => d === id) || (id === 'partner' && took('got-pay', 'got-customs', 'got-quotes')) || (took('bundle', 'out') && id === (s.tries.has('dump:jump') && !s.tries.has('copy:data') ? 'erp-db' : 'data'));
  return {
    ...(!inside ? { unsearched: true, outside: true } : (hasMemory(id) || hasNotes(id)) && !seen.length ? { unsearched: true } : {}),
    defenses: [...s.knownDefenses], ...(s.done.has('study') ? { certain: true } : {}),
    ...(seen.length ? { seen, found: taken.filter((k) => k !== 'contractor') } : {}), ...(taken.length ? { taken, ...changed(taken) } : {}), ...(copied ? { copied: true } : {}), ...locked, ...backups, ...cleared,
  };
}

/** Which side of a move the thing is on, and what it is. */
const TOUCHES: Record<string, [side: 'from' | 'to' | string, spot: Spot]> = {
  memory: ['from', 'memory'], search: ['from', 'files'], copy: ['to', 'loot'], wreck: ['to', 'backups'], rig: ['from', 'orders'], encrypt: ['from', 'orders'], forge: ['from', 'names'],
  mail: ['to', 'mail'], thread: ['to', 'mail'], note: ['to', 'mail'], probe: ['to', 'door'], research: ['to', 'door'], flaw: ['to', 'hole'], poison: ['to', 'update'], prep: ['to', 'update'], support: ['to', 'support'], listen: ['from', 'update'],
  look: ['from', 'pipe'], study: ['from', 'guard'], clean: ['from', 'guard'], bait: ['files', 'trap'], desk: ['to', 'voicemail'], wake: ['to', 'door'], slip: ['to', 'door'], go: ['to', 'door'],
  'ask-where': ['to', 'robot'], 'ask-secrets': ['from', 'robot'], 'ask-data': ['from', 'robot'], 'ask-wide': ['from', 'robot'], remember: ['from', 'robot'], door: ['from', 'pipe'], send: ['from', 'pipe'], drip: ['from', 'pipe'],
  check: ['to', 'guard'], isolate: ['to', 'door'], reconnect: ['to', 'door'], call: ['to', 'person'], review: ['vpn', 'account'], disable: ['vpn', 'account'],
  'check-backups': ['backup', 'backups'], 'lock-backups': ['backup', 'backups'], updates: ['patch', 'update'],
};

export function itemOf(m: Act): Move['item'] {
  const own = (m as StepAct).step?.spot ?? (m as StepAct).care?.spot;
  if (own) return spotIn(own[0], own[1] as Spot);
  const t = TOUCHES[m.kind];
  if (m.kind === 'look' && m.side === 'defender') return m.to ? spotIn(m.to, 'guard') : undefined;
  if (!t) return undefined;
  const id = t[0] === 'from' ? m.from : t[0] === 'to' ? m.to : t[0];
  return !id || id === 'internet' ? undefined : spotIn(id, t[1]);
}

/** Every kind of work in the game, and what the player does in it. The tools on the belt are built on this list. */
export const FAMILIES = {
  attacker: {
    research: 'read public pages', 'send-document': 'write a fake email with an attachment', 'write-message': 'pretend to be someone in writing', 'phone-call': 'play a role on the phone', 'fake-face': 'use a copied voice or face',
    'hidden-orders': 'write text that the AI assistant obeys', 'ask-assistant': 'question the AI assistant', 'fake-page': 'copy a sign-in page', 'push-sign-in': 'send sign-in requests until someone says yes', 'log-in': 'use a stolen login or key', 'take-over-laptop': 'use a stolen login on a laptop',
    'become-admin': 'turn guest access into full control', 'use-hole': 'get in through an unfixed flaw', 'plant-update': 'poison a supplier update', 'wake-copy': 'wake a sleeping copy', 'set-trap': 'leave a tempting file', 'look-around': 'map what is reachable', 'study-defenses': 'learn what protects the company',
    'take-passwords': 'pull logins from memory', 'search-notes': 'search files for passwords', 'forge-pass': 'make a false staff pass', 'add-access': 'leave a second way in', 'pack-data': 'choose and bundle files', 'open-way-out': 'prepare how the bundle leaves', 'send-out': 'move the bundle out',
    'delete-backups': 'destroy the copies', 'prepare-order': 'load the final order', 'final-strike': 'lock everything', 'order-machine': 'give a port machine an order', 'move-money': 'pass stolen money on', 'wipe-tracks': 'erase records', 'listen-in': 'read what the security team writes', 'lay-low': 'wait', 'give-up': 'settle for what you have',
  },
  defender: {
    'check-alert': 'judge the evidence behind an alert', 'call-person': 'ring someone and ask', 'search-machine': 'go through one machine by hand', hunt: 'search a whole island', 'review-accounts': 'compare logins with people', 'cut-off': 'take a machine off the network', reconnect: 'plug it back in', rebuild: 'wipe and set it up again',
    'reset-passwords': 'change a group of logins', 'close-account': 'close one account', 'switch-path': 'raise or lower a bridge or a connection', 'stop-updates': 'switch the supplier\'s program off or on', 'patch-hole': 'close a flaw', 'clear-files': 'move old files away', 'check-backups': 'test the copies', 'lock-backups': 'take a copy offline',
    'hold-payments': 'pause or release payments', 'recall-money': 'ask the bank to stop a payment', 'warn-people': 'warn a team', 'block-phones': 'refuse new sign-in phones', 'paper-plan': 'switch the port to paper or back', 'buy-defense': 'buy', 'sell-defense': 'give back', 'open-city': 'start the day',
  },
} as const;

const FAMILY: Record<string, string> = {
  mail: 'send-document', thread: 'send-document', research: 'research', probe: 'ask-assistant', note: 'hidden-orders', 'ask-where': 'ask-assistant', 'ask-secrets': 'ask-assistant', 'ask-data': 'ask-assistant', 'ask-wide': 'ask-assistant', remember: 'ask-assistant',
  prep: 'plant-update', poison: 'plant-update', support: 'log-in', listen: 'look-around', wake: 'wake-copy', flaw: 'use-hole', look: 'look-around', study: 'study-defenses', memory: 'take-passwords', search: 'search-notes', bait: 'set-trap', desk: 'phone-call', forge: 'forge-pass', spare: 'add-access',
  slip: 'take-over-laptop', copy: 'pack-data', door: 'open-way-out', send: 'send-out', drip: 'send-out', wreck: 'delete-backups', rig: 'prepare-order', encrypt: 'final-strike', settle: 'give-up', clean: 'wipe-tracks', wait: 'lay-low',
  check: 'check-alert', call: 'call-person', isolate: 'cut-off', reconnect: 'reconnect', restore: 'rebuild', hunt: 'hunt', review: 'review-accounts', disable: 'close-account', reset: 'reset-passwords', bridge: 'switch-path', cables: 'switch-path', outside: 'switch-path', updates: 'stop-updates',
  'check-backups': 'check-backups', 'lock-backups': 'lock-backups', buy: 'buy-defense', sell: 'sell-defense', start: 'open-city',
};
/** What kind of work a move is. Moves of one family use the same tool. */
export function familyOf(m: Act): string {
  const own = (m as StepAct).step?.family ?? (m as StepAct).care?.family;
  if (own) return own;
  if (m.kind === 'look' && m.side === 'defender') return 'search-machine';
  if (m.kind === 'go') return m.label.startsWith('Take over') && host(m.to!).kind === 'workstation' ? 'take-over-laptop' : m.label.startsWith('Become') ? 'become-admin' : 'log-in';
  return FAMILY[m.kind];
}
