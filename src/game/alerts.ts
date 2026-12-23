import { HOSTS } from '../sim/world';
import type { Alert } from './types';
import { personAt } from '../content/inside';
import { cap, clock, host, name, the, type State, type TrueAlert } from './state';

/**
 * What the tools show. Real alerts and false alarms are written from the same templates,
 * so the text alone never gives the answer away.
 */

interface Template {
  severity: Alert['severity'];
  title: (h: string) => string;
  raw: (h: string, t: string) => string;
  plain: string;
  /** What it turns out to be when it is nothing. */
  innocent: string[];
}

const T = {
  script: { severity: 'medium', title: (h) => `A document started a program on ${the(h)}`, raw: (h) => `Process alert. Host ${name(h)}. Parent: document reader. Child: script host. User: standard.`,
    plain: 'Documents should only be read. This one started a program by itself, which is how many break-ins begin.', innocent: ['It was a spreadsheet the finance team built years ago. It really does start a small program.', 'A form from the shipping company runs a small helper program. IT knows about it.'] },
  memory: { severity: 'high', title: (h) => `Something read the password memory on ${the(h)}`, raw: (h) => `Credential access alert. Host ${name(h)}. Protected login process opened by an unknown program.`,
    plain: 'A program looked at the place where the computer keeps passwords of people who logged in.', innocent: ['It was the antivirus program checking the same memory. The vendor confirmed it.', 'A help desk repair tool did this, with a ticket to prove it.'] },
  remote: { severity: 'medium', title: (h) => `Remote control session on ${the(h)}`, raw: (h, t) => `Admin session opened. Target ${name(h)}. Source ${t}. Outside the usual pattern.`,
    plain: 'Somebody is steering this machine from another computer. IT does this for repairs, and so do intruders.', innocent: ['The help desk was fixing a fault here. The ticket matches.', 'An administrator was installing a new program, as planned.'] },
  login: { severity: 'medium', title: (h) => `Unusual login on ${the(h)}`, raw: (h, t) => `Login accepted. Target ${name(h)}. Source ${t}. Time and place differ from history.`,
    plain: 'The password was right, but the time or the place is odd for this account.', innocent: ['A manager logged in from a hotel. She answered the phone and confirmed it.', 'Someone started work early to beat the traffic. It was really them.'] },
  scan: { severity: 'low', title: (h) => `${cap(the(h))} is asking about other machines`, raw: (h) => `Discovery pattern. Host ${name(h)} contacted 20 or more addresses in two minutes.`,
    plain: 'This computer knocked on many doors in a short time. It may be lost, or it may be looking for something.', innocent: ['A new program was searching for printers.', 'The inventory tool counts machines every week. This was that.'] },
  web: { severity: 'low', title: (h) => `Steady web traffic from ${the(h)}`, raw: (h) => `Proxy log. Source ${name(h)}. Regular small requests to a new address every few minutes.`,
    plain: 'It keeps calling the same unknown address, like a clock. Many apps do this. So does a hidden remote control.', innocent: ['A program was checking for its own updates.', 'A monitoring tool was reporting that all is well.'] },
  share: { severity: 'low', title: (h) => `Something new can leave from ${the(h)}`, raw: (h) => `Cloud audit. Source ${name(h)}. New outside connection or sharing link.`,
    plain: 'This part of the cloud can now send files to a new place, or let strangers open them. Teams do this for good reasons. So do thieves.', innocent: ['Sales had shared a brochure with a customer through a public link.', 'The portal team had connected a new map service, as planned.'] },
  bulk: { severity: 'high', title: (h) => `Large upload from ${the(h)}`, raw: (h) => `Data volume alert. Source ${name(h)}. Outbound traffic 40 times the daily normal.`,
    plain: 'A lot of data is going out to the internet from here.', innocent: ['A planned copy was going to a storage service the company pays for.', 'A yearly report was being shared with the accountants.'] },
  copy: { severity: 'medium', title: (h) => `Many files opened on ${the(h)}`, raw: (h) => `File access alert. Host ${name(h)}. 4,000 files read by one account in ten minutes.`,
    plain: 'One account opened more files in ten minutes than most people open in a year.', innocent: ['Someone was moving a department folder to a new place.', 'The search tool was rebuilding its index overnight.'] },
  change: { severity: 'high', title: (h) => `New rule for every machine on ${the(h)}`, raw: (h) => `Configuration change. Host ${name(h)}. A setting that applies to all computers was added.`,
    plain: 'Someone prepared an instruction that every computer in the company will follow.', innocent: ['IT changed the company wallpaper for the holidays.', 'A planned change to the screen lock time.'] },
  backup: { severity: 'high', title: () => 'Backup settings were touched', raw: () => 'Backup vault. Delete request received for multiple restore points.',
    plain: 'Someone tried to change or delete the safety copies.', innocent: ['Old copies were removed on schedule to make room.'] },
  update: { severity: 'low', title: (h) => `Supplier update behaved oddly on ${the(h)}`, raw: (h) => `Update service. Host ${name(h)}. Signed package made a network request that is not in its notes.`,
    plain: 'A trusted update did something its maker did not mention. That can be sloppy paperwork, or something hiding inside.', innocent: ['The supplier forgot to mention a new feature. They have sent an apology.', 'The update was downloading a language pack.'] },
  assistant: { severity: 'medium', title: () => 'The AI assistant did something nobody asked for', raw: () => 'Assistant log. Tool call made with no matching question from a user.',
    plain: 'The assistant read or fetched something, and no employee asked it to. Text inside an email may have told it to.', innocent: ['A user had asked for a summary and then closed the window. The request was real.', 'The assistant was refreshing its daily news page.'] },
  cloudkey: { severity: 'medium', title: (h) => `A program key was used in a new way on ${the(h)}`, raw: (h) => `Cloud audit. Key used against ${name(h)} from an address not seen before.`,
    plain: 'Keys like this belong to programs, and programs are creatures of habit. This one just changed its habits.', innocent: ['The developers moved their job to a new machine and forgot to say so.', 'A yearly report used the key for the first time since last January.'] },
  weblog: { severity: 'low', title: (h) => `Strange requests to ${the(h)}`, raw: (h) => `Web log. Target ${name(h)}. Malformed requests followed by one normal answer.`,
    plain: 'Someone sent this machine oddly shaped questions. The internet is full of robots trying old tricks. Sometimes one works.', innocent: ['A robot tried a trick for software this company does not even use.', 'A search engine was reading the pages in a clumsy way.'] },
  account: { severity: 'medium', title: () => 'A new account was created', raw: (h) => `Directory log. New remote access account created from ${name(h)}.`,
    plain: 'Someone made a new login that can connect from outside. HR should know who it is for.', innocent: ['It is for a new driver manager who starts on Monday.'] },
  wiped: { severity: 'high', title: (h) => `The records on ${the(h)} were erased`, raw: (h) => `Event log cleared. Host ${name(h)}. A copy is held in central logging.`,
    plain: 'Someone deleted the diary of this machine. Honest people almost never do that.', innocent: ['The disk was full and a technician cleared some space the wrong way.'] },
  mass: { severity: 'high', title: (h) => `Files are being scrambled on ${the(h)}`, raw: (h) => `Ransomware pattern. Host ${name(h)}. Rapid file changes.`, plain: 'Files here are being locked one after another.', innocent: ['A backup program was compressing old files.'] },
  report: { severity: 'medium', title: (h) => `Strange email reported from ${the(h)}`, raw: (h) => `User report. Mailbox ${name(h)}. Subject: urgent document.`, plain: 'A person looked at an email, did not trust it and told you. That is exactly what you want people to do.', innocent: ['It was a clumsy newsletter from a real supplier.', 'It was a real message from the bank, written badly.'] },
  desk: { severity: 'medium', title: () => 'A security key was replaced by phone', raw: () => 'Help desk ticket. Administrator reported a lost key. New key registered after a call.', plain: 'Someone called, said they lost their key and had a new one registered. The voice on the phone could be anyone.', innocent: ['The administrator really did leave the key in a taxi.'] },
  blocked: { severity: 'low', title: (h) => `Blocked attempt near ${the(h)}`, raw: (h) => `Denied by policy. Related host ${name(h)}. One attempt.`, plain: 'One of your defenses said no to something. It worked. The question is who was asking.', innocent: ['A wrongly configured printer keeps knocking on doors it may not use.', 'Someone typed an old password three times.'] },
} satisfies Record<string, Template>;
export type AlertKind = keyof typeof T;
const TEMPLATES: Record<AlertKind, Template> = T;

/** Alarms about something a person did, or would remember. */
const ASKABLE = new Set<AlertKind>(['login', 'report', 'script']);

export function makeAlert(s: State, kind: AlertKind, h: string, real: boolean, source?: string, stopped = false): TrueAlert {
  const t = TEMPLATES[kind], src = !source || source === 'internet' ? 'an outside address' : name(source);
  return { id: '', minute: s.minute, host: h, title: t.title(h), raw: t.raw(h, src), plain: t.plain, severity: t.severity, state: 'new', real, stopped, kind,
    ...(kind === 'mass' ? { urgent: true } : {}), ...(ASKABLE.has(kind) && personAt(h) ? { ask: true } : {}) };
}

export function deliver(s: State, a: TrueAlert): void {
  // Tools group repeats, so one noisy machine does not bury the list.
  if (s.alerts.some((x) => x.state === 'new' && x.kind === a.kind && x.host === a.host)) return;
  // Nothing new can be learned from a machine that is already off the network.
  if (s.status[a.host] === 'isolated') return;
  a.minute = s.minute;
  a.id = `a${s.alerts.length + 1}`;
  s.alerts.push(a);
}

const FALSE_KINDS: AlertKind[] = ['web', 'share', 'scan', 'scan', 'login', 'login', 'login', 'remote', 'remote', 'script', 'script', 'weblog', 'blocked', 'copy', 'cloudkey', 'report', 'memory', 'bulk', 'update', 'assistant'];
const byZone = (z: string) => HOSTS.filter((h) => h.segment === z).map((h) => h.id);
const OFFICE = byZone('office'), CORE = ['wms', 'erp-app', 'files', 'hr-app', 'intranet', 'print', 'patch'], CLOUD = ['cloud-app', 'storage', 'data', 'build'];

export function falseAlarm(s: State): void {
  const pick = <X>(xs: X[]) => xs[Math.floor(s.roll() * xs.length)];
  const kind = pick(FALSE_KINDS), a = s.roll();
  const h = kind === 'assistant' ? 'assistant' : kind === 'weblog' ? pick(['website', 'partner', 'cloud-app', 'intranet']) : kind === 'cloudkey' ? pick(CLOUD) : kind === 'share' ? pick(['assistant', ...CLOUD]) : kind === 'copy' ? pick(['files', 'wms', 'storage'])
    : kind === 'script' || kind === 'report' ? pick(OFFICE) : a < 0.7 ? pick(OFFICE) : pick(CORE);
  const source = pick(OFFICE);
  if (s.status[h] === 'isolated' || s.status[h] === 'encrypted') return;
  // A false alarm on a machine that really is infected is not false, so leave it out.
  if (s.infected.has(h)) return;
  deliver(s, makeAlert(s, kind, h, false, source === h ? undefined : source));
}

/** Explanations that fit almost any alarm, for when the usual ones have been used today. */
const ANY = ['A test that somebody forgot to announce.', 'A new laptop was being set up in the next room.', 'A program had been updated overnight and behaved a little differently.', 'A colleague was covering for someone on holiday.', 'A visitor from the auditors was working with permission.', 'A clock was set wrong, so everything looked late.', 'A trainee was following the handbook, one step at a time.',
  'A meeting room screen had been signed in all morning.', 'A cable had come loose, and the machine kept trying again.', 'A yearly license check, right on schedule.', 'Someone was clearing out old files before the holidays.', 'A long job had restarted by itself after a power dip.', 'The rule behind this alarm is too strict. It has been noted.', 'A supplier was fixing something, and the visit was in the calendar.', 'Two people were sharing a screen for training.', 'A shortcut pointed at a machine that no longer exists.'];
/** The reason a false alarm was false. No two in one game are the same. */
export function innocentReason(s: State, a: TrueAlert): string {
  const own = TEMPLATES[a.kind as AlertKind].innocent, start = a.minute + host(a.host).lot[0];
  const all = [...own.map((_, i) => own[(start + i) % own.length]), ...ANY.map((_, i) => ANY[(start + i) % ANY.length])];
  const text = all.find((x) => !s.excuses.has(x)) ?? `A repair ticket from ${clock(a.minute)} explains it. Everything was planned.`;
  s.excuses.add(text);
  return text;
}
/** What a person says when a harmless alarm really was them. */
const MINE = ['Yes, that was me. I logged in from the train.', 'Oh, that. I was trying a new program that IT sent round.', 'That was me, I started early today.', 'Sorry, I pressed the wrong button twice.', 'Yes, I was helping a colleague with a form.', 'That was me. I forgot my password and tried a few.', 'I opened the big spreadsheet. It always does that.', 'Yes, that was me working through lunch.', 'I moved my files to the new folder, as we were asked.', 'That was my second screen. It does odd things.'];
export function ownsUp(s: State, a: TrueAlert): string {
  const text = MINE.map((_, i) => MINE[(a.minute + i) % MINE.length]).find((x) => !s.excuses.has(x)) ?? `That was me, at ${clock(a.minute)}. I had asked IT first.`;
  s.excuses.add(text);
  return text;
}
