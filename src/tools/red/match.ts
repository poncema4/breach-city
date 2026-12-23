import type { Move } from '../../game/types';

/** Which attacker tool does which move. One place, so no move can end up with two tools. */

export type RedId = 'scanner' | 'letterbox' | 'headset' | 'keyring' | 'routes' | 'tracing' | 'lockbench' | 'sieve' | 'pen' | 'tap' | 'eraser' | 'breakers';

export const TOOL_OF = {
  research: 'scanner', 'look-around': 'scanner', 'study-defenses': 'scanner', 'listen-in': 'scanner',
  'send-document': 'letterbox', 'write-message': 'letterbox', 'set-trap': 'letterbox', 'hidden-orders': 'letterbox',
  'phone-call': 'headset', 'fake-face': 'headset', 'ask-assistant': 'headset',
  'log-in': 'keyring', 'become-admin': 'keyring',
  'take-over-laptop': 'routes', 'wake-copy': 'routes', 'move-money': 'routes',
  'use-hole': 'tracing', 'search-notes': 'lockbench', 'take-passwords': 'sieve', 'pack-data': 'sieve',
  'plant-update': 'pen', 'fake-page': 'pen', 'forge-pass': 'pen', 'add-access': 'pen', 'open-way-out': 'pen',
  'send-out': 'tap', 'push-sign-in': 'tap', 'wipe-tracks': 'eraser',
  'delete-backups': 'breakers', 'prepare-order': 'breakers', 'final-strike': 'breakers', 'order-machine': 'breakers', 'give-up': 'breakers',
} as const satisfies Record<string, RedId>;
export type Family = keyof typeof TOOL_OF;
/** Moves that are only waiting. There is nothing for the hands to do. */
export const NO_TOOL = ['lay-low'];

/** For moves that carry no family: the first part of the id tells what kind of work it is. */
const BY_ID: Record<string, Family> = {
  research: 'research', look: 'look-around', study: 'study-defenses', prep: 'plant-update', listen: 'look-around', mail: 'send-document', thread: 'send-document', bait: 'set-trap', note: 'hidden-orders',
  'ask-wide': 'ask-assistant', remember: 'ask-assistant', desk: 'phone-call', probe: 'ask-assistant', 'ask-where': 'ask-assistant', 'ask-data': 'ask-assistant', 'ask-secrets': 'ask-assistant',
  support: 'log-in', wake: 'wake-copy', flaw: 'use-hole', search: 'search-notes', memory: 'take-passwords', copy: 'pack-data', poison: 'plant-update', forge: 'forge-pass', spare: 'add-access', door: 'open-way-out',
  send: 'send-out', drip: 'send-out', clean: 'wipe-tracks', rig: 'prepare-order', wreck: 'delete-backups', encrypt: 'final-strike', settle: 'give-up',
};
export function family(m: Move): Family | undefined {
  if (m.side !== 'attacker' || m.group === 'wait' || NO_TOOL.includes(m.family ?? m.id)) return undefined;
  if (m.family && m.family in TOOL_OF) return m.family as Family;
  const kind = kindOf(m); return kind === 'go' ? (m.label.startsWith('Become') ? 'become-admin' : 'log-in') : BY_ID[kind];
}
/** A few moves share a family with work that feels quite different in the hands. They are named here by the first part of their id. */
const SPECIAL: Record<string, RedId> = { prep: 'scanner', voice: 'pen', chat: 'sieve', list: 'sieve', deeper: 'routes', reach: 'routes', visit: 'routes' };
export const kindOf = (m: Move) => m.id.split(':')[0];
export const redTool = (m: Move): RedId | undefined => { const f = family(m); return f && (SPECIAL[kindOf(m)] ?? (/^go:.*:jump$/.test(m.id) && f === 'log-in' ? 'routes' : TOOL_OF[f])); };
