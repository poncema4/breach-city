import type { DefenseId } from '../sim/types';
import { rng } from '../city/rng';
import type { Dataset, State } from './state';
import type { Ready } from './ready';
import type { ScenarioId, Side } from './types';

/**
 * The same story, another assignment. Every game draws one from its seed. It decides what counts as done,
 * which building matters, what the advice says and what the ending talks about. "classic" is always the simplest one.
 */

export interface Goal { id: string; text: string; done: boolean }
type Steps = [string, string, string, string];
export interface Task {
  id: string; title: string;
  /** What to do and why, in one or two short sentences. */
  text: string;
  /** Another text once things have changed, so that the line on the screen never tells old news. */
  later?: (s: State) => string | undefined;
  /** The building that matters. */
  want: string;
  plan: Steps;
  /** How many of the four steps are behind the player, not counting the last one, which is the end. */
  far: (s: State) => number;
  /** Attacker: what they came for, said at the end after "This is what you came for:". */
  prize?: string;
  /** How it sounds when it works: the title, for the attacker, for the defender. */
  won?: [string, string, string];
  /** Attacker: what has to be true. */
  goals?: (s: State) => Goal[];
  /** Data that counts, in the stories about machines. */
  data?: Dataset[];
  /** A company that already has these cannot be the target of this task. */
  not?: DefenseId[];
  /** Steps that this task needs more or less than usual. */
  lean?: Record<string, number>;
  /** Reasons to wait that do not hold for this task. */
  waive?: string[];
  /** Defender: whether the promise was kept, and how it sounds at the end. */
  kept?: (s: State) => boolean; proud?: string; sorry?: string;
  /** Defender: how a broken promise sounds when the day is lost as well, how a kept one sounds when nobody ever got in, and the work that has to go on. */
  lost?: string; none?: string; floor?: number;
  /** Defender: the assignment of the attackers in the same game. */
  foe?: string;
}

const dark = (s: State) => Object.values(s.status).filter((x) => x === 'encrypted').length >= 20;
const g = (id: string, text: string, done: boolean): Goal => ({ id, text, done });
const out = (s: State, ...d: Dataset[]) => d.some((x) => s.sent.has(x)), had = (s: State, ...h: string[]) => h.some((x) => s.everInfected.has(x)), fact = (s: State, ...f: string[]) => f.some((x) => s.facts.has(x));
/** Counts how many of these are true, in order. */
const count = (...xs: boolean[]) => { const i = xs.indexOf(false); return i < 0 ? xs.length : i; };
const strong = (s: State) => ['helpdesk', 'domain-admin', 'service', 'build-key', 'cloud-key', 'port-login'].some((k) => s.keys.has(k as never));
/** A login or a server that every machine obeys. */
const commands = (s: State) => strong(s) || had(s, 'dc', 'patch');
const inside = (s: State) => s.everInfected.size > 0;

const ATTACK: Record<ScenarioId, Task[]> = {
  invoice: [
    { id: 'classic', prize: 'a locked company that has to talk to you', title: 'Lock the whole company', text: 'Lock every computer at once. First destroy the backups or steal files, so that they have to talk to you.', want: 'dc', plan: ['Get into one machine', 'Find a stronger login', 'Take files, or destroy the backups', 'Lock the company'],
      far: (s) => count(inside(s), commands(s), s.backupsDead || out(s, 'files')), data: ['files'], goals: (s) => [g('leverage', 'Destroy the backups, or steal company files', s.backupsDead || out(s, 'files')), g('encrypt', 'Lock the whole company', dark(s))] },
    { id: 'payroll', prize: 'the payroll files of the whole company', won: ['The payroll files are yours', 'The payroll files are out. Nothing was locked, so most people will learn about it from the news.', 'The payroll files are out. Nothing was locked, so there was no loud moment to notice.'], title: 'Take the payroll files and leave', text: 'Somebody pays well for the payroll files. Take them from the file server and go. Nothing gets locked today.', want: 'files', plan: ['Get into one machine', 'Open the file server', 'Pack up the files', 'Get them out'],
      far: (s) => count(inside(s), had(s, 'files'), s.packed.has('files')), data: ['files'], goals: (s) => [g('steal', 'Get the payroll files out', out(s, 'files'))], lean: { 'go:staff:files': 260, 'go:helpdesk:jump': -80 } },
    { id: 'backups', prize: 'a company without a single copy to fall back on', won: ['No copy is left', 'Every backup is gone, and your partners take over tomorrow. The company still works, and it has nothing to fall back on.', 'Every backup is gone. The company still works tonight, and tomorrow somebody will come for the rest.'], title: 'Reach the backups before morning', text: 'Your partners do the rest tomorrow. Your part is to take the domain controller and delete every backup.', want: 'backup', plan: ['Get into one machine', 'Find a stronger login', 'Reach the domain controller', 'Delete the backups'],
      far: (s) => count(inside(s), strong(s), had(s, 'dc')), not: ['immutable-backups'], goals: (s) => [g('domain', 'Take the domain controller', had(s, 'dc')), g('backups', 'Delete the backups', s.backupsDead)] }],
  'forgotten-login': [
    { id: 'classic', prize: 'their orders, and a company that stands still', title: 'Steal the orders, then lock the company', text: 'Copy the orders database first. Then lock every computer, so that they pay twice.', want: 'erp-db', plan: ['Get in from outside', 'Find a stronger login', 'Steal the orders database', 'Lock the company'],
      far: (s) => count(inside(s), commands(s), out(s, 'erp-db')), data: ['erp-db'], goals: (s) => [g('steal', 'Steal the orders database', out(s, 'erp-db')), g('encrypt', 'Lock the whole company', dark(s))] },
    { id: 'copy', prize: 'every customer and every price', won: ['Every price, every customer', 'The orders database is on its way to a rival. The company still runs, and no screen went dark.', 'The orders database is with a rival now. No screen went dark, and every price is known.'], title: 'Copy the orders and vanish', text: 'A rival wants to know every customer and every price. Bring them the orders database, and leave no other trace.', want: 'erp-db', plan: ['Get in from outside', 'Find a better login', 'Open the orders database', 'Get the copy out'],
      far: (s) => count(inside(s), strong(s), had(s, 'erp-db')), data: ['erp-db'], goals: (s) => [g('steal', 'Get the orders database out', out(s, 'erp-db'))] },
    { id: 'dark', prize: 'a dark company with no way back', won: ['No way back', 'First the backups, then the lights. There is nothing left to restore from.', 'First the backups went, then the lights. There is nothing left to restore from.'], title: 'Leave them no way back', text: 'Delete the backups and lock the company. Whoever cannot recover pays faster.', want: 'dc', plan: ['Get in from outside', 'Find a better login', 'Delete the backups', 'Lock the company'],
      far: (s) => count(inside(s), commands(s), s.backupsDead), not: ['immutable-backups'], goals: (s) => [g('backups', 'Delete the backups', s.backupsDead), g('encrypt', 'Lock the whole company', dark(s))] }],
  'trusted-update': [
    { id: 'classic', prize: 'the server that decides who may log in, and their secrets', title: 'Take the key server and the secrets', text: 'Reach the domain controller, then send out company mail or files. You are a spy, so stay quiet.', want: 'dc', plan: ['Get in through a door they trust', 'Find a strong login', 'Reach the domain controller', 'Send out mail or files'],
      far: (s) => count(inside(s), strong(s), had(s, 'dc')), data: ['mail', 'files'], goals: (s) => [g('domain', 'Take the domain controller', s.done.has('took-dc')), g('steal', 'Send out company mail or files', out(s, 'mail', 'files'))] },
    { id: 'mail', prize: 'everything the chiefs write to each other', won: ['You know what they plan', 'The company mail is with your client. The chiefs still write to each other as if nobody was reading.', 'The company mail is with a rival. The chiefs still write to each other as if nobody was reading.'], title: 'Read what the chiefs write', text: 'Your client wants the company mail and nothing else. Find somebody whose mailbox opens it, and bring it out.', want: 'mail', plan: ['Get in through a door they trust', 'Find a way to the mail', 'Pack it up', 'Get it out'],
      far: (s) => count(inside(s), had(s, 'exe-01', 'exe-02') || s.keys.has('token'), s.packed.has('mail')), data: ['mail'], goals: (s) => [g('steal', 'Get the company mail out', out(s, 'mail'))], lean: { 'wake:exe-01': 230 } },
    { id: 'stay', prize: 'a key to this company that nobody knows about', won: ['A guest with a key', 'You hold the domain controller, and a spare account waits for you. You can come back whenever you like.', 'They hold the domain controller, and a spare account waits for them somewhere in the list.'], title: 'Make yourself at home', text: 'Your client wants a guest who stays for years. Take the domain controller and leave a spare account behind.', want: 'dc', plan: ['Get in through a door they trust', 'Find a strong login', 'Reach the domain controller', 'Leave a spare account'],
      far: (s) => count(inside(s), strong(s), had(s, 'dc')), goals: (s) => [g('domain', 'Take the domain controller', s.done.has('took-dc')), g('stay', 'Leave a spare account behind', s.done.has('spare'))], lean: { spare: 260 } }],
  'helpful-assistant': [
    { id: 'classic', prize: 'customer data from the cloud', title: 'Bring out customer data', text: 'Get customer data out of the cloud. The documents or the old records, both will do.', want: 'data', plan: ['Trick the assistant', 'Find what it can open', 'Pack customer data', 'Get it out'],
      far: (s) => count(inside(s), s.done.has('ask-where') || strong(s), s.packed.size > 0), data: ['storage', 'data'], goals: (s) => [g('steal', 'Get customer data out of the cloud', out(s, 'storage', 'data'))] },
    { id: 'history', prize: 'eleven years of customer records', won: ['Eleven years in one bundle', 'The old customer records are out of the cloud, and no copy of them can be called back.', 'The old customer records are out of the cloud, all eleven years of them.'], title: 'Take eleven years of history', text: 'Your client wants the data warehouse. It is guarded by keys, so talking alone will not open it.', want: 'data', plan: ['Get into the cloud', 'Find a cloud key', 'Open the data warehouse', 'Get it out'],
      far: (s) => count(inside(s), strong(s), had(s, 'data')), data: ['data'], goals: (s) => [g('steal', 'Get the old customer records out', out(s, 'data'))], lean: { 'ask-secrets': 160, 'ask-data': -900, 'ask-wide': -900, remember: -900, 'flaw:cloud-app': 60 } },
    { id: 'keys', prize: 'the box with all the keys', won: ['The box with all the keys', 'You stand in the key vault. No data was touched today, and every door is open tomorrow.', 'They stood in the key vault. No data was touched today, and every password in there has to be changed.'], title: 'Find the box with all the keys', text: 'Do not touch the data. Get into the key vault, so that your client can come back whenever they like.', want: 'vault', plan: ['Get into the cloud', 'Find a first key', 'Find the master key', 'Open the key vault'],
      far: (s) => count(inside(s), strong(s), s.keys.has('cloud-key')), goals: (s) => [g('vault', 'Get into the key vault', had(s, 'vault'))], lean: { 'ask-secrets': 160, 'go:cloud-key:vault': 400, 'flaw:cloud-app': 60 } }],
  'cold-port': [
    { id: 'classic', prize: 'a harbor that stands still', title: 'Stop the harbor', text: 'Delete the spare copy or take the control room. Then lock the terminal system, and every crane stands still.', want: 'tos', plan: ['Get in from outside', 'Find the way to the port', 'Make sure they cannot recover', 'Stop the harbor'],
      far: (s) => count(inside(s), had(s, 'tos', 'eng', 'historian', 'scada'), fact(s, 'hold')), goals: (s) => [g('hold', 'Delete the spare copy, or take the control room', fact(s, 'spare-gone', 'room')), g('stop', 'Lock the terminal system and stop the port', fact(s, 'stopped'))] },
    { id: 'blind', prize: 'the control room of the port', won: ['You see what they see', 'You hold the control room and the archive. No ship was stopped, and the picture of their own screens says enough.', 'They held the control room and the archive. No ship was stopped, and the picture of your own screens is in your mailbox.'], title: 'Show them who holds the port', text: 'No ship stops today. Take the control room and the readings archive, and send a picture of their own screens.', want: 'scada', plan: ['Get in from outside', 'Find the way to the port', 'Open the readings archive', 'Take the control room'],
      far: (s) => count(inside(s), had(s, 'tos', 'eng', 'historian', 'scada'), had(s, 'historian')), not: ['app-allowlisting'], goals: (s) => [g('room', 'Take the control room', fact(s, 'room')), g('archive', 'Open the readings archive', had(s, 'historian'))], lean: { 'room:': 210, 'reach:historian': 60, 'go:port-login:historian': 300, 'spare:': -700, 'stop:': -900 } },
    { id: 'warning', prize: 'a port that cannot bring its system back', won: ['The safe is empty', 'The spare copy is gone, and you have been inside the terminal system. Next week the port will listen.', 'The spare copy is gone, and they have been inside the terminal system. Next week they will ask for money.'], title: 'Take away their way back', text: 'Next week somebody will ask this port for money. Today you only delete the spare copy and step into the terminal system.', want: 'historian', plan: ['Get in from outside', 'Find the way to the port', 'Open the terminal system', 'Delete the spare copy'],
      far: (s) => count(inside(s), had(s, 'tos', 'eng', 'historian', 'scada'), had(s, 'tos')), not: ['immutable-backups'], goals: (s) => [g('spare', 'Delete the spare copy', fact(s, 'spare-gone')), g('tos', 'Get into the terminal system', had(s, 'tos'))], lean: { 'room:': -500, 'stop:': -900 } }],
  'help-desk-call': [
    { id: 'classic', prize: 'the customer list, and dark servers', title: 'Take the list, then lock the servers', text: 'Steal the customer list first. Then lock the servers, so that nobody can look away.', want: 'dc', plan: ['Learn who works here', 'Get an administrator\'s login', 'Take the customer list', 'Lock the servers'],
      far: (s) => count(fact(s, 'people', 'password'), fact(s, 'admin') || fact(s, 'out'), fact(s, 'out')), goals: (s) => [g('out', 'Steal the customer list', fact(s, 'out')), g('locked', 'Lock the servers', fact(s, 'locked'))] },
    { id: 'list', prize: 'the names and numbers of every customer', won: ['Names and numbers', 'The customer list is out. You never raised your voice, and you will not call again.', 'The customer list is out. The servers still run, and the letters of apology go out next week.'], title: 'Take the customer list and hang up', text: 'Your client wants names and numbers, and no drama. Get the customer list out, and never call again.', want: 'data', plan: ['Learn who works here', 'Get an administrator\'s login', 'Pack the customer list', 'Get it out'],
      far: (s) => count(fact(s, 'people', 'password'), fact(s, 'admin') || fact(s, 'bundle'), fact(s, 'bundle')), goals: (s) => [g('out', 'Get the customer list out', fact(s, 'out'))], lean: { 'servers:': -250 } },
    { id: 'lights', prize: 'one very bad day for this company', won: ['One very bad day', 'The servers are dark. You took nothing, and still nobody can work today.', 'The servers are dark. Nothing was stolen, and still nobody can work today.'], title: 'Turn off the servers', text: 'A rival pays for one bad day. Forget the data. Put your own phone on a borrowed account, reach the servers, and lock them.', want: 'dc', plan: ['Learn who works here', 'Get an administrator\'s login', 'Add your own phone', 'Lock the servers'],
      far: (s) => count(fact(s, 'people', 'password'), fact(s, 'admin', 'device', 'servers'), fact(s, 'device')), goals: (s) => [g('device', 'Put your own phone on the account', fact(s, 'device')), g('locked', 'Lock the servers', fact(s, 'locked'))], waive: ['out'], lean: { 'own-phone': 260, 'servers:': 210, 'copy:': -800, 'send:': -800, 'dump:': -800, 'raise:': -90 } }],
  'familiar-face': [
    { id: 'classic', prize: 'money that nobody can call back', title: 'Get the money and move it on', text: 'Win Grace\'s trust, get the money sent, and pass it on before the bank can call it back.', want: 'fin-01', plan: ['Learn how payments work', 'Build a face they trust', 'Get the money sent', 'Move it on'],
      far: (s) => count(fact(s, 'chain'), fact(s, 'believes', 'paid'), fact(s, 'paid')), goals: (s) => [g('paid', 'Get the company to send the money', fact(s, 'paid')), g('gone', 'Move it on before the bank can call it back', fact(s, 'gone'))] },
    { id: 'small', prize: 'fifteen payments that nobody can call back', won: ['Fifteen small signatures', 'Fifteen payments left, each too small for a second look. Together they are a fortune.', 'Fifteen payments left, each too small for a second look. Together they were a fortune.'], title: 'Many small sums', text: 'One large payment draws eyes. Have the money sent in small parts that need one signature each, and move them on.', want: 'fin-01', plan: ['Learn how payments work', 'Build a face they trust', 'Get fifteen small payments', 'Move them on'],
      far: (s) => count(fact(s, 'chain'), fact(s, 'believes', 'paid'), fact(s, 'parts')), goals: (s) => [g('parts', 'Get the money sent in small parts', fact(s, 'parts')), g('gone', 'Move it on before the bank can call it back', fact(s, 'gone'))], lean: { 'pay-big': -900, 'pay-parts': 60 } },
    { id: 'number', prize: 'your own number in their phone list', won: ['The boss in the phone book', 'Grace believes your Margot, and your number stands in the phone list. The money can wait until next time.', 'Grace believes a false Margot, and a stranger\'s number stands in the phone list. The money is next.'], title: 'Become the boss in the phone book', text: 'Take no money today. Get Grace to believe the false Margot, and put your number into the phone list for next time.', want: 'fin-05', plan: ['Learn how payments work', 'Write to Grace', 'Get your number on the list', 'Make her believe your face'],
      far: (s) => count(fact(s, 'chain'), fact(s, 'contact'), fact(s, 'number')), goals: (s) => [g('number', 'Get your number into the phone list', fact(s, 'number')), g('believes', 'Make Grace believe the false Margot', fact(s, 'believes'))], lean: { 'number:': 360, 'pay-': -900 } }],
  'unlocked-window': [
    { id: 'classic', prize: 'partner files, and a company that knows you have them', title: 'Take the files and tell them', text: 'Copy two kinds of files, get them out, and tell the company that you have them.', want: 'partner', plan: ['Get in before the repair', 'Copy two kinds of files', 'Get them out', 'Tell the company'],
      far: (s) => count(fact(s, 'inside', 'guest'), fact(s, 'two'), fact(s, 'out')), goals: (s) => [g('out', 'Carry two kinds of partner files out', fact(s, 'out')), g('demand', 'Tell the company what you have', fact(s, 'demand'))] },
    { id: 'payslips', prize: 'the payslips of 640 people', won: ['640 payslips', 'The payslips are out, and one more kind of file with them. Every line belongs to a real person.', 'The payslips of 640 people are out. Every line belongs to a real person.'], title: 'Only the payslips', text: 'Nobody wants strangers to read their pay. Take the payslips of 640 people and one more kind of file, and write to the chief executive.', want: 'partner', plan: ['Get in before the repair', 'Copy the payslips', 'Get them out', 'Tell the company'],
      far: (s) => count(fact(s, 'inside'), fact(s, 'got-pay'), fact(s, 'out')), goals: (s) => [g('pay', 'Copy the payslips', fact(s, 'got-pay') || s.ever.has('sent-pay')), g('demand', 'Tell the company that you have them', fact(s, 'demand'))], lean: { 'pass:': -420, 'link:': -420 } },
    { id: 'guest', prize: 'partner files, and a door for the next time', won: ['The door behind the page', 'The files are out, and your hidden page is still there. They can fix the hole and keep you as a guest.', 'The files are out, and a hidden page is still there. Fixing the hole does not remove the guest.'], title: 'Leave a door for later', text: 'Take two kinds of files, and leave a hidden page behind. When the hole is fixed, you can still come back.', want: 'partner', plan: ['Get in before the repair', 'Leave a hidden page', 'Copy two kinds of files', 'Get them out'],
      far: (s) => count(fact(s, 'inside'), fact(s, 'page'), fact(s, 'two')), goals: (s) => [g('page', 'Leave a hidden page behind', fact(s, 'page')), g('out', 'Carry two kinds of files out', fact(s, 'out'))], not: ['app-allowlisting'], lean: { 'page:': 420, 'send-fast:': 160, 'pass:': -420, 'link:': -420 } }],
};

const watched = (s: State): number => count(s.phase !== 'prepare', s.alerts.some((a) => a.state !== 'new'), s.alerts.some((a) => a.state === 'confirmed' || a.finding?.includes('Someone else controls')) || s.confirmed.size > 0);
/** The day without a fix does not stay one. */
const fixed = (s: State) => (s.facts.has('fixed') ? `The hole in your program is closed. ${s.facts.has('shielded') ? 'Open the partner door again, and make' : 'Make'} sure that nobody got in earlier.` : s.facts.has('fix-out') ? 'A program you use has a hole, and the fix is out now. Install it, and keep the files inside.' : undefined);
const D = (id: string, title: string, text: string, want: string, last: string, foe: string, kept: Task['kept'], proud: string, sorry: string): Task => ({ id, title, text, want, plan: ['Spend your points', 'Check what looks odd', 'Find the intruder', last], far: watched, foe, kept, proud, sorry });
const calm = (floor: number) => (s: State) => 100 - s.lostWork >= floor;
/** Whether the first machine they took was found by a person and closed for good. */
const traced = (s: State) => !s.first || s.knewAt.has(s.first) && (s.status[s.first] !== 'compromised' || !s.infected.has(s.first));
const DEFEND: Record<ScenarioId, Task[]> = {
  invoice: [D('classic', 'Keep the company alive', 'A gang wants to lock every computer here. Find them and push them out before that happens.', 'dc', 'Throw them out', 'classic', undefined, '', ''),
    D('payroll', 'Protect the payroll files', 'Payday is close, and the payroll files lie on the file server. They must not leave the company, whatever else happens.', 'files', 'Keep the files at home', 'classic', (s) => !out(s, 'files') && s.status.files !== 'encrypted', 'The payroll files never left the building, as you had promised.', 'The payroll files got out, and that was the one thing you had promised to protect.'),
    { ...D('trace', 'Find out where it began', 'Push them out, and find the first laptop they got into. Close that door for good.', 'dc', 'Close the first door', 'classic', traced, 'You found the laptop where it all began, and that door is closed.', 'Nobody ever found out where it began, so that door may still be open.'), none: 'Nobody got in today, so there was no first door to find.' }],
  'forgotten-login': [D('classic', 'Guard the orders', 'Somebody wants the orders database and then the whole company. Stop them before they get either.', 'erp-db', 'Throw them out', 'classic', undefined, '', ''),
    D('copy', 'No copy leaves the house', 'A rival would pay a lot for the orders database. Make sure that no copy ever gets out.', 'erp-db', 'Keep the orders at home', 'classic', (s) => !out(s, 'erp-db'), 'No copy of the orders left the house.', 'A copy of the orders is out there now.'),
    { ...D('steady', 'Keep the trucks rolling', 'The company cannot stop today. Fight the intruder, and keep at least 80 percent of the work going.', 'erp-app', 'Keep the work going', 'classic', calm(80), 'The trucks kept rolling the whole time.', 'You held out, and too much of the company stood still for it.'), floor: 80, lost: 'You had promised to keep the trucks rolling, and too much stood still.' }],
  'trusted-update': [D('classic', 'Find the quiet guest', 'A supplier\'s update brought a spy along. Find them before they hold the domain controller and your secrets.', 'dc', 'Throw them out', 'classic', undefined, '', ''),
    D('mail', 'Protect the company mail', 'The chiefs write about the new port. That mail must not end up with a rival.', 'mail', 'Keep the mail at home', 'classic', (s) => !out(s, 'mail'), 'The company mail stayed private.', 'The company mail is in the wrong hands now.'),
    { ...D('trace', 'Find out how they came in', 'Push the spy out, and find the first machine they used. Otherwise they return next month.', 'patch', 'Close the first door', 'classic', traced, 'You know how they came in, and that way is closed.', 'You never learned how they came in, so they may use the same way again.'), none: 'Nobody got in today, so there was no way in to find.' }],
  'helpful-assistant': [D('classic', 'Keep customer data in the cloud', 'Strangers talk to your AI assistant. Make sure that no customer data leaves.', 'data', 'Throw them out', 'classic', undefined, '', ''),
    D('history', 'Protect the old records', 'Eleven years of customer records sit in the data warehouse. Whatever happens, they stay there.', 'data', 'Keep the records safe', 'classic', (s) => !out(s, 'data'), 'The old records never moved.', 'Eleven years of records are gone, and nobody can call them back.'),
    { ...D('steady', 'Keep the assistant working', 'Everybody here needs the assistant today. Stop the intruder, and keep at least 85 percent of the work going.', 'assistant', 'Keep the work going', 'classic', calm(85), 'People kept working, and most of them noticed nothing.', 'You held out, and too much stood still for it.'), floor: 85, lost: 'You had promised to keep the assistant working, and too much stood still.' }],
  'cold-port': [D('classic', 'Keep the cranes moving', 'Somebody wants to stop the harbor. Keep them away from the terminal system.', 'tos', 'Keep the port moving', 'classic', undefined, '', ''),
    D('spare', 'Guard the spare copy', 'If the port ever stops, one copy brings it back. It lies in the readings archive. Do not lose it.', 'historian', 'Keep the spare copy', 'classic', (s) => !fact(s, 'spare-gone'), 'The spare copy is still in its safe.', 'The spare copy is gone, and a new one takes days.'),
    D('cold', 'Nothing gets warm', 'The yard is full of food and medicine today. Stop the intruder, and never let the port stand still for long.', 'reefer', 'Keep the goods cold', 'blind', (s) => !s.events.some((e) => e.title === 'The first containers get warm') && s.status.reefer === 'healthy', 'Every container stayed cold.', 'Some of the food and medicine got warm, and it goes into the trash.')],
  'help-desk-call': [D('classic', 'Find out who is real', 'Somebody borrows names to get in. Take the borrowed name away before the customer list and the servers are lost.', 'vault', 'Take the name back', 'classic', undefined, '', ''),
    D('list', 'Protect the customer list', 'Customers trusted you with their names and numbers. That list must not leave the company.', 'data', 'Keep the list at home', 'list', (s) => !fact(s, 'out'), 'The customer list never left.', 'You had promised your customers that this list would stay at home.'),
    D('servers', 'Keep the servers on', 'Everything runs on the servers behind the admin jump server. Nobody with a borrowed name may ever reach them.', 'jump', 'Keep strangers off the servers', 'classic', (s) => !had(s, 'jump'), 'No stranger ever stood among the servers.', 'A stranger stood among the servers for a while, and nobody knows what they saw.')],
  'familiar-face': [D('classic', 'Keep the money home', 'Somebody wears the face of the finance chief. Find out who is real before the money is gone.', 'fin-01', 'Keep the money home', 'classic', undefined, '', ''),
    D('clean', 'Not one false payment', 'The auditors will read every line of this day. Not a single false payment may leave, even if it comes back later.', 'fin-01', 'No false payment', 'classic', (s) => !fact(s, 'paid', 'saved', 'gone'), 'Not one false payment left the company.', 'A false payment did leave, and the auditors will ask about it.'),
    D('book', 'Keep the phone book honest', 'People here trust the phone list. Make sure that no stranger gets a number into it.', 'fin-05', 'Keep the list honest', 'classic', (s) => !s.ever.has('number'), 'Every number in the phone list belongs to who it says.', 'A stranger\'s number stood in the phone list for a while.')],
  'unlocked-window': [{ ...D('classic', 'Get through the day without a fix', 'A program you use has a hole, and there is no repair yet. Keep the files inside until there is one.', 'partner', 'Close the hole', 'classic', undefined, '', ''), later: fixed },
    D('payslips', 'Protect the payslips', 'The payslips of 640 people lie on the gateway. Whatever else happens, nobody may copy them.', 'partner', 'Keep the payslips safe', 'classic', (s) => !s.ever.has('got-pay'), 'Nobody ever touched the payslips.', 'Somebody copied the payslips of 640 people before you were done.'),
    { ...D('open', 'Keep the partners happy', 'Customs and partners need the gateway today. Fix the hole, and keep at least 88 percent of the work going.', 'partner', 'Keep the gateway open', 'classic', calm(88), 'Partners hardly noticed that anything had happened.', 'The partners waited half a day for their files.'), floor: 88, lost: 'You had promised to keep the partners happy, and they waited half a day.' }],
};

export const tasksOf = (id: ScenarioId, side: Side): readonly Task[] => (side === 'attacker' ? ATTACK : DEFEND)[id];
export const taskById = (id: ScenarioId, side: Side, task: string | undefined): Task | undefined => tasksOf(id, side).find((t) => t.id === task);
/** Which assignment a seed gets, out of those that may be dealt. A wish wins, and the one from last time is left out. */
export function taskFor(id: ScenarioId, side: Side, seed: number, wish?: string, avoid?: string, tasks: Ready['tasks'] = 'all'): Task {
  const all = tasksOf(id, side).filter((t) => tasks === 'all' || tasks.includes(t.id)), asked = all.find((t) => t.id === wish); if (asked) return asked;
  const left = all.filter((t) => t.id !== avoid), r = rng(Math.imul((Math.trunc(Number.isFinite(seed) ? seed : 0)) + 101, 2246822519) ^ id.length * 977); r(); r();
  return (left.length ? left : all)[Math.floor(r() * (left.length || all.length))];
}

/** How much an assignment wants a move. The most exact entry wins. */
export const taskLean = (id: ScenarioId, task: string, move: string): number => Object.entries(taskById(id, 'attacker', task)?.lean ?? {}).filter(([k]) => move.startsWith(k)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? 0;
/** Steps behind the player, from 0 to 4. */
export const progress = (s: State): number => (s.phase === 'over' && s.ending?.winner === s.side ? 4 : s.reached);
/**
 * Remembers how far the player has come. A step that was done stays done, even when its fruits are lost again.
 * Some days give a step away, and it counts only once the player has made something of it.
 */
export function noteProgress(s: State): void {
  const begun = s.side === 'defender' || s.events.some((e) => e.side === 'attacker' && (e.outcome === 'success' || e.outcome === 'info'));
  if (begun) s.reached = Math.max(s.reached, Math.min(3, s.task.far(s)));
}
