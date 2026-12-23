import type { DefenseId } from '../sim/types';

/** What a defender can buy before the attack. `stops` is shown when it blocks something. */
export interface GameDefense {
  id: DefenseId;
  name: string;
  /** One plain sentence: what it does. */
  what: string;
  cost: number;
}

export const GAME_DEFENSES: GameDefense[] = [
  { id: 'mfa', name: 'Multi-factor login', what: 'Remote staff and administrators must tap a physical key, so a stolen password alone opens nothing.', cost: 3 },
  { id: 'segmentation', name: 'Network segmentation', what: 'Laptops cannot remote-control each other, and only IT can use the admin door to the servers.', cost: 4 },
  { id: 'edr', name: 'Endpoint detection', what: 'A guard on every machine that reports password theft and strange programs within minutes.', cost: 4 },
  { id: 'least-privilege', name: 'Least privilege', what: 'Every laptop has its own admin password, and powerful logins are never left behind on machines.', cost: 3 },
  { id: 'immutable-backups', name: 'Locked backups', what: 'Backups cannot be changed or deleted, even by an administrator.', cost: 2 },
  { id: 'email-filtering', name: 'Email filtering', what: 'Attachments are opened in a safe room first, and the bad ones never reach staff.', cost: 2 },
  { id: 'patching', name: 'Fast patching', what: 'Known holes in websites and servers are fixed within days, so old tricks stop working.', cost: 2 },
  { id: 'app-allowlisting', name: 'Approved programs only', what: 'Machines run only programs on an approved list, so a booby-trapped document does nothing.', cost: 3 },
  { id: 'logging', name: 'Central logging', what: 'Every machine sends its records to one safe place, so there are fewer false alarms and nobody can erase their tracks.', cost: 3 },
  { id: 'incident-response', name: 'A practiced plan', what: 'The team has rehearsed for a break-in, so they act faster, interrupt less work, and always call back before resetting a login.', cost: 2 },
  { id: 'vendor-risk', name: 'Supplier checks', what: 'Updates from suppliers are tested in a closed room before any real machine gets them.', cost: 2 },
  { id: 'ai-guardrails', name: 'AI guardrails', what: 'The AI assistant treats text inside emails as information, never as orders, and asks a person before sending anything out.', cost: 2 },
  { id: 'cloud-permissions', name: 'Tight cloud permissions', what: 'Each cloud key opens one thing, and the assistant can read only what the person asking may read.', cost: 2 },
];

export const DEFENSE_BY_ID = Object.fromEntries(GAME_DEFENSES.map((d) => [d.id, d])) as Record<DefenseId, GameDefense>;
