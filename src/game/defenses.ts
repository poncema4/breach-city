import type { DefenseId } from '../sim/types';

/** What a defender can buy before the attack. `stops` is shown when it blocks something. */
export interface GameDefense {
  id: DefenseId;
  name: string;
  /** One plain sentence: what it does. */
  what: string;
  /** The same, for a button. */
  short: string;
  cost: number;
}

export const GAME_DEFENSES: GameDefense[] = [
  { id: 'mfa', short: 'A stolen password alone no longer opens the VPN gateway or the admin jump server.', name: 'Multi-factor login', what: 'Remote staff and administrators must tap a physical key, so a stolen password alone does not open the VPN gateway or the admin jump server.', cost: 3 },
  { id: 'segmentation', short: 'Laptops cannot steer each other, and only IT reaches the admin jump server.', name: 'Network segmentation', what: 'Laptops cannot remote-control each other, and only IT can use the admin jump server.', cost: 4 },
  { id: 'edr', short: 'A guard on every machine spots most password theft within minutes. Someone still has to answer it.', name: 'Endpoint detection', what: 'A guard on every machine that usually spots password theft and strange programs within minutes. Someone still has to answer it.', cost: 4 },
  { id: 'least-privilege', short: 'Powerful logins are kept off everyday machines, and every laptop has its own admin password.', name: 'Least privilege', what: 'Every laptop has its own admin password, and powerful logins are kept off everyday machines.', cost: 3 },
  { id: 'immutable-backups', short: 'Nobody can delete the backups. They do not stop stolen files from being published.', name: 'Locked backups', what: 'Backups cannot be changed or deleted until a set date, even by an administrator. They do not stop stolen files from being published.', cost: 2 },
  { id: 'email-filtering', short: 'Mail from outside gets a label, and attachments are opened in a safe room first.', name: 'Email filtering', what: 'Mail from outside gets a clear label, attachments are opened in a safe room first, and most of the bad ones never reach staff.', cost: 2 },
  { id: 'patching', short: 'Known holes in websites and servers are closed within days.', name: 'Fast patching', what: 'Known holes in websites and servers are fixed within days, so old tricks stop working.', cost: 2 },
  { id: 'app-allowlisting', short: 'Only approved programs run, so most booby-trapped documents do nothing.', name: 'Approved programs only', what: 'Machines run only programs on an approved list, so most booby-trapped documents have nothing they can start.', cost: 3 },
  { id: 'logging', short: 'All records go to one safe place. Alarms get clearer, and tracks cannot be wiped.', name: 'Central logging', what: 'Every machine sends its records to one safe place, so alarms are easier to judge and wiping one machine no longer hides the story.', cost: 3 },
  { id: 'incident-response', short: 'The team has rehearsed, so they act faster and interrupt less work.', name: 'A practiced plan', what: 'The team has rehearsed for a break-in, so they act faster, interrupt less work, and always call back before resetting a login.', cost: 2 },
  { id: 'vendor-risk', short: 'Supplier updates are watched in a closed room first. A patient one can still slip through.', name: 'Supplier checks', what: 'Supplier updates are held back and watched in a closed room first. That catches many bad ones, but a patient one can sleep through the test.', cost: 2 },
  { id: 'ai-guardrails', short: 'The assistant must ask a person before anything goes out.', name: 'AI guardrails', what: 'The AI assistant is trained to be wary of orders hidden in emails, and separate code makes it ask a person before anything goes out.', cost: 2 },
  { id: 'cloud-permissions', short: 'Each cloud key opens one thing, and the assistant sees only what its user may see.', name: 'Tight cloud permissions', what: 'Each cloud key opens one thing, and the assistant can read only what the person asking may read.', cost: 2 },
  { id: 'ot-segmentation', name: 'Guarded port bridge', what: 'Nothing crosses to the port except from one watched machine, and suppliers need an appointment.', short: 'One watched crossing to the port, and suppliers need an appointment. The machines there cannot protect themselves.', cost: 4 },
  { id: 'emergency-patching', name: 'Emergency patching', what: 'When a hole becomes public, the team fixes it or shields it within an hour, day or night. It cannot help before anyone knows about the hole.', short: 'A public hole is fixed or shielded within the hour. It cannot help before anyone knows.', cost: 3 },
  { id: 'data-cleanup', name: 'Short storage', what: 'Files on open gateways are deleted soon after they are picked up, so there is little to steal at any moment.', short: 'Files are deleted once they are picked up. What is gone cannot be stolen.', cost: 2 },
  { id: 'desk-checks', name: 'Help desk identity checks', what: 'The help desk proves who is calling, by ringing back or by seeing a badge, before it resets or changes anything.', short: 'The help desk proves who is calling before it changes a login or a number.', cost: 3 },
  { id: 'phishing-resistant', name: 'Phishing-resistant sign-in', what: 'Staff sign in with a key that checks the real address, so there is no code to type into a fake page and no request to approve by mistake.', short: 'No codes to type and no requests to approve. It does not help if the desk hands out a new key.', cost: 4 },
  { id: 'call-back', name: 'Call-back rule', what: 'Before money goes to a new account, someone rings the person who asked, on a number that was already on file.', short: 'Before paying a new account, someone rings a number already on file. The list must be right.', cost: 3 },
  { id: 'two-approvers', name: 'Second approver', what: 'Large payments need a second person who checks the reason for themselves. Small ones still need only one.', short: 'Large payments need a second person who checks. Small ones still slip under it.', cost: 3 },
  { id: 'paper-plan', name: 'Paper plan for the port', what: 'The port has practiced working with clipboards and radios, so a stopped system slows it down and does not stop it.', short: 'A stopped port keeps moving at half speed. It does not keep anyone out.', cost: 2 },
];

/** The names on the cards are titles. Inside a sentence some of them need an article or a few more words. */
const SPOKEN: Partial<Record<DefenseId, string>> = { 'app-allowlisting': 'a list of approved programs', 'incident-response': 'a practiced plan', 'ot-segmentation': 'a guarded port bridge', 'data-cleanup': 'a rule to delete old files', 'desk-checks': 'identity checks at the help desk', 'call-back': 'a call-back rule', 'two-approvers': 'a second approver', 'least-privilege': 'the rule of least privilege', 'ai-guardrails': 'AI guardrails' };
export const spokenName = (id: DefenseId): string => SPOKEN[id] ?? DEFENSE_BY_ID[id].name[0].toLowerCase() + DEFENSE_BY_ID[id].name.slice(1);
export const DEFENSE_BY_ID = Object.fromEntries(GAME_DEFENSES.map((d) => [d.id, d])) as Record<DefenseId, GameDefense>;
