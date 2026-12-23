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
  { id: 'mfa', name: 'Multi-factor login', what: 'Remote staff and administrators must tap a physical key, so a stolen password alone does not open the front gate or the admin door.', cost: 3 },
  { id: 'segmentation', name: 'Network segmentation', what: 'Laptops cannot remote-control each other, and only IT can use the admin door to the servers.', cost: 4 },
  { id: 'edr', name: 'Endpoint detection', what: 'A guard on every machine that usually spots password theft and strange programs within minutes. Someone still has to answer it.', cost: 4 },
  { id: 'least-privilege', name: 'Least privilege', what: 'Every laptop has its own admin password, and powerful logins are kept off everyday machines.', cost: 3 },
  { id: 'immutable-backups', name: 'Locked backups', what: 'Backups cannot be changed or deleted until a set date, even by an administrator. They do not stop stolen files from being published.', cost: 2 },
  { id: 'email-filtering', name: 'Email filtering', what: 'Attachments are opened in a safe room first, and most of the bad ones never reach staff.', cost: 2 },
  { id: 'patching', name: 'Fast patching', what: 'Known holes in websites and servers are fixed within days, so old tricks stop working.', cost: 2 },
  { id: 'app-allowlisting', name: 'Approved programs only', what: 'Machines run only programs on an approved list, so most booby-trapped documents have nothing they can start.', cost: 3 },
  { id: 'logging', name: 'Central logging', what: 'Every machine sends its records to one safe place, so alarms are easier to judge and wiping one machine no longer hides the story.', cost: 3 },
  { id: 'incident-response', name: 'A practiced plan', what: 'The team has rehearsed for a break-in, so they act faster, interrupt less work, and always call back before resetting a login.', cost: 2 },
  { id: 'vendor-risk', name: 'Supplier checks', what: 'Supplier updates are held back and watched in a closed room first. That catches many bad ones, but a patient one can sleep through the test.', cost: 2 },
  { id: 'ai-guardrails', name: 'AI guardrails', what: 'The AI assistant is trained to be wary of orders hidden in emails, and separate code makes it ask a person before anything goes out.', cost: 2 },
  { id: 'cloud-permissions', name: 'Tight cloud permissions', what: 'Each cloud key opens one thing, and the assistant can read only what the person asking may read.', cost: 2 },
];

export const DEFENSE_BY_ID = Object.fromEntries(GAME_DEFENSES.map((d) => [d.id, d])) as Record<DefenseId, GameDefense>;
