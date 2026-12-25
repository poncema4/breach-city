import { HOSTS } from '../sim/world';
import type { Alert } from './types';
import { storyOf } from './stories';
import { personAt } from '../content/inside';
import { TRACES, type Harmless, type Letter } from './traces';
import { actor, cap, clock, host, name, the, type State, type TrueAlert } from './state';

/**
 * What the tools show. Real alerts and false alarms are written from the same templates,
 * so the text alone never gives the answer away.
 */

interface Template {
  severity: Alert['severity'];
  title: (h: string) => string;
  raw: (h: string, t: string) => string;
  plain: string;
}

const T = {
  script: { severity: 'medium', title: (h) => `A document wanted to start a program on ${the(h)}`, raw: (h) => `Process alert. Host ${name(h)}. Parent: document reader. Child: script host. User: standard.`,
    plain: 'Documents should only be read. This one reached for a program by itself, which is how many break-ins begin.' },
  memory: { severity: 'high', title: (h) => `Something read the password memory on ${the(h)}`, raw: (h) => `Credential access alert. Host ${name(h)}. Protected login process opened by an unknown program.`,
    plain: 'A program looked at the place where the computer keeps passwords of people who logged in.' },
  remote: { severity: 'medium', title: (h) => `Remote control session on ${the(h)}`, raw: (h, t) => `Admin session opened. Target ${name(h)}. Source ${t}. Outside the usual pattern.`,
    plain: 'Somebody is steering this machine from another computer. IT does this for repairs, and so do intruders.' },
  login: { severity: 'medium', title: (h) => `Unusual login on ${the(h)}`, raw: (h, t) => `Right password used. Target ${name(h)}. Source ${t}. Time and place differ from history.`,
    plain: 'The password was right, but the time or the place is odd for this account.' },
  scan: { severity: 'low', title: (h) => `${cap(the(h))} is asking about other machines`, raw: (h) => `Discovery pattern. Host ${name(h)} contacted 20 or more addresses in two minutes.`,
    plain: 'This computer knocked on many doors in a short time. It may be lost, or it may be looking for something.' },
  web: { severity: 'low', title: (h) => `Steady web traffic from ${the(h)}`, raw: (h) => `Proxy log. Source ${name(h)}. Regular small requests to a new address every few minutes.`,
    plain: 'It keeps calling the same unknown address, like a clock. Many apps do this. So does a hidden remote control.' },
  share: { severity: 'low', title: (h) => `Something new can leave from ${the(h)}`, raw: (h) => `Cloud audit. Source ${name(h)}. New outside connection or sharing link.`,
    plain: 'This part of the cloud can now send files to a new place, or let strangers open them. Teams do this for good reasons. So do thieves.' },
  bulk: { severity: 'high', title: (h) => `Large upload from ${the(h)}`, raw: (h) => `Data volume alert. Source ${name(h)}. Outbound traffic 40 times the daily normal.`,
    plain: 'A lot of data is going out to the internet from here.' },
  copy: { severity: 'medium', title: (h) => `Many files asked for on ${the(h)}`, raw: (h) => `File access alert. Host ${name(h)}. 4,000 files asked for by one account in ten minutes.`,
    plain: 'One account asked for more files in ten minutes than most people open in a year.' },
  change: { severity: 'high', title: (h) => `New rule for every machine on ${the(h)}`, raw: (h) => `Configuration change. Host ${name(h)}. A setting that applies to all computers was added.`,
    plain: 'Someone prepared an instruction that every computer in the company will follow.' },
  backup: { severity: 'high', title: () => 'Backup settings were touched', raw: () => 'Backup vault. Delete request received for multiple restore points.',
    plain: 'Someone tried to change or delete the safety copies.' },
  update: { severity: 'low', title: (h) => `Supplier update behaved oddly on ${the(h)}`, raw: (h) => `Update service. Host ${name(h)}. Signed package made a network request that is not in its notes.`,
    plain: 'A trusted update did something its maker did not mention. That can be sloppy paperwork, or something hiding inside.' },
  assistant: { severity: 'medium', title: () => 'The AI assistant got an order without a name on it', raw: () => 'Assistant log. Order received with no matching question from a user.',
    plain: 'Something told the assistant to read or fetch a thing, and the records show no employee behind it. Text inside an email can do that.' },
  cloudkey: { severity: 'medium', title: (h) => `A program key was used in a new way on ${the(h)}`, raw: (h) => `Cloud audit. Key used against ${name(h)} from an address not seen before.`,
    plain: 'Keys like this belong to programs, and programs are creatures of habit. This one just changed its habits.' },
  weblog: { severity: 'low', title: (h) => `Strange requests to ${the(h)}`, raw: (h) => `Web log. Target ${name(h)}. Malformed requests, one after another.`,
    plain: 'Someone sent this machine oddly shaped questions. The internet is full of robots trying old tricks. Sometimes one works.' },
  account: { severity: 'medium', title: () => 'A new account was created', raw: (h) => `Directory log. New remote access account created from ${name(h)}.`,
    plain: 'Someone made a new login that can connect from outside. HR should know who it is for.' },
  wiped: { severity: 'high', title: (h) => `The records on ${the(h)} were erased`, raw: (h) => `Event log cleared. Host ${name(h)}. A copy is held in central logging.`,
    plain: 'Someone deleted the diary of this machine. Honest people almost never do that.' },
  mass: { severity: 'high', title: (h) => `Files are being scrambled on ${the(h)}`, raw: (h) => `Ransomware pattern. Host ${name(h)}. Rapid file changes.`, plain: 'Files here are being locked one after another.' },
  report: { severity: 'medium', title: (h) => `Strange email reported from ${the(h)}`, raw: (h) => `User report. Mailbox ${name(h)}. One letter was handed in.`, plain: 'A person looked at an email, did not trust it and told you. That is exactly what you want people to do.' },
  desk: { severity: 'medium', title: () => 'Someone asked for a new security key by phone', raw: () => 'Help desk ticket. A caller reported a lost administrator key and asked for a new one.', plain: 'Someone called, said they had lost their key and asked for a new one. The voice on the phone could be anyone.' },
  blocked: { severity: 'low', title: (h) => `Blocked attempt near ${the(h)}`, raw: (h) => `Denied by policy. Related host ${name(h)}. One attempt.`, plain: 'One of your defenses said no to something. It worked. The question is who was asking.' },
  notice: { severity: 'high', title: () => 'A hole in the file transfer program was made public', raw: () => 'Supplier notice. File transfer program. Strangers can get in without a login. No fix yet.', plain: 'The maker of a program you use says that strangers can get in. A hole that is known before a fix exists is called a zero-day.' },
  webpage: { severity: 'medium', title: (h) => `A page nobody ordered appeared on ${the(h)}`, raw: (h) => `File watch. Host ${name(h)}. New web page created outside a planned release.`, plain: 'There is a new page on this machine, and nobody planned one. It may be a forgotten test, or a hidden door.' },
  'odd-request': { severity: 'medium', title: (h) => `A strange request reached ${the(h)}`, raw: (h) => `Staff report. Desk ${name(h)}. Caller or sender claims to be a manager or a partner.`, plain: 'Someone asked for something outside the normal routine. It may be a hurried colleague, or somebody who only sounds like one.' },
  'new-number': { severity: 'low', title: (h) => `A manager's new number turned up at ${the(h)}`, raw: (h) => `Contact change. Desk ${name(h)}. New number for a manager, not confirmed.`, plain: 'A message says that a manager has a new phone number. That happens, and it is also a very common trick.' },
  'new-payee': { severity: 'medium', title: (h) => `A new bank account was added at ${the(h)}`, raw: (h) => `Payments. New payee created by ${name(h)}. First use today.`, plain: 'Money may soon go to an account that nobody has used before. New suppliers look the same.' },
  'split-pay': { severity: 'high', title: (h) => `Many payments just below the limit from ${the(h)}`, raw: (h) => `Payments. ${name(h)}. A series of transfers, each slightly under the approval limit.`, plain: 'Each payment is just small enough to need only one signature. That can be chance, and it can be a plan.' },
  'big-pay': { severity: 'high', title: (h) => `One very large payment from ${the(h)}`, raw: (h) => `Payments. ${name(h)}. Transfer far above the yearly average.`, plain: 'A lot of money is leaving at once. A bank can sometimes stop it, if you ask quickly.' },
  push: { severity: 'medium', title: (h) => `Many sign-in requests for ${the(h)}`, raw: (h) => `Sign-in log. User of ${name(h)}. More than ten approval requests in one hour.`, plain: 'Someone keeps asking this person to approve a sign-in. Tired people sometimes press yes to make it stop.' },
  'new-phone': { severity: 'medium', title: (h) => `A new sign-in phone for ${the(h)}`, raw: (h) => `Account change. User of ${name(h)}. A second proof was registered on a new device.`, plain: 'A new phone may now approve sign-ins for this person. It could be their own, or a thief\'s.' },
  role: { severity: 'high', title: () => 'An account was given the highest role', raw: () => 'Role change. An account can now manage every person and every system.', plain: 'One account can now do everything. That should be rare, planned and known to at least two people.' },
  'vendor-login': { severity: 'medium', title: (h) => `A supplier signed in at ${the(h)}`, raw: (h, t) => `Remote service login. Target ${name(h)}. Source ${t}. No repair is booked.`, plain: 'The company that built your machines came in from far away. They do that for repairs, and nobody told you about one.' },
  'port-order': { severity: 'high', title: (h) => `${cap(the(h))} got an order from an unusual place`, raw: (h) => `Control network. Device ${name(h)}. Command received from an address that does not normally send any.`, plain: 'A machine that moves real things was told to do something by someone new. Machines like this obey whoever speaks to them.' },
  cold: { severity: 'medium', title: (h) => `${cap(the(h))} reports a warm container`, raw: (h) => `Temperature watch. ${name(h)}. One unit is two degrees above its limit.`, plain: 'Food or medicine is getting warmer than it should. It may be a broken plug, or somebody changing settings.' },
} satisfies Record<string, Template>;
export type AlertKind = keyof typeof T;
const TEMPLATES: Record<AlertKind, Template> = T;

/** Alarms about something a person did, or would remember. */
const ASKABLE = new Set<AlertKind>(['login', 'report', 'script', 'push', 'new-phone', 'odd-request', 'new-number', 'new-payee', 'split-pay', 'big-pay', 'desk']);

export function makeAlert(s: State, kind: AlertKind, h: string, real: boolean, source?: string, stopped = false): TrueAlert {
  const t = TEMPLATES[kind], src = !source || source === 'internet' ? 'an outside address' : name(source);
  return { id: '', minute: s.minute, host: h, title: t.title(h), raw: t.raw(h, src), plain: t.plain, severity: t.severity, state: 'new', real, stopped, kind, ...(source ? { source } : {}),
    ...(kind === 'mass' ? { urgent: true } : {}), ...(ASKABLE.has(kind) && personAt(h) ? { ask: true } : {}) };
}

export function deliver(s: State, a: TrueAlert): void {
  // Tools group repeats, so one noisy machine does not bury the list.
  const open = s.alerts.find((x) => x.state === 'new' && x.kind === a.kind && x.host === a.host);
  // A real one must never vanish behind a harmless one, or the defender reads that all is well while somebody is inside.
  if (open && s.side === 'defender' && a.real && !a.stopped && !open.real && s.status[a.host] !== 'isolated') { Object.assign(open, a, { id: open.id, minute: s.minute }); s.glimpses.delete(`check:${open.id}`); }
  if (open) return;
  // Nothing new can be learned from a machine that is already off the network.
  if (s.status[a.host] === 'isolated') return;
  // A record can arrive after its source was switched off, and then it has to say so.
  if (a.source && s.status[a.source] === 'isolated') a.raw += ` Recorded before ${the(a.source)} was cut off.`;
  a.minute = s.minute;
  a.id = `a${s.alerts.length + 1}`;
  s.alerts.push(a);
}

const FALSE_KINDS: AlertKind[] = ['web', 'share', 'scan', 'scan', 'login', 'login', 'login', 'remote', 'remote', 'script', 'script', 'weblog', 'blocked', 'copy', 'cloudkey', 'report', 'memory', 'bulk', 'update', 'assistant'];
const byZone = (z: string) => HOSTS.filter((h) => h.segment === z).map((h) => h.id);
const OFFICE = byZone('office'), CORE = ['wms', 'erp-app', 'files', 'hr-app', 'intranet', 'print', 'patch'], CLOUD = ['cloud-app', 'storage', 'data', 'build'];

/** Something that was explained a moment ago does not ring again, a closed door lets nobody in, and a machine that is off sends nothing. */
function pointless(s: State, kind: AlertKind, h: string, source?: string): boolean {
  if (s.status[h] === 'isolated' || s.status[h] === 'encrypted') return true;
  if (s.side !== 'defender') return false;
  if (s.alerts.some((x) => !x.real && x.kind === kind && x.host === h && s.minute - x.minute < 200)) return true;
  if (s.paymentsHeld && ['big-pay', 'split-pay'].includes(kind)) return true; // nothing is paid while payments wait
  if (s.phonesFrozen && kind === 'new-phone' || s.defenses.has('phishing-resistant') && kind === 'push') return true; // nobody can add a phone today, and a key sends no requests
  const far = kind === 'vendor-login' || kind === 'weblog' || ['login', 'cloudkey', 'remote'].includes(kind) && (!source || source === h);
  return far && s.outsideBlocked && host(h).segment !== 'cloud' || h === 'vpn' && !!s.day.shut?.some((x) => x.move === 'hole:' && s.minute < x.until);
}
export function falseAlarm(s: State): void {
  // A defender who would hear the same thing twice hears about something else instead, so the day stays as busy as it should be.
  for (let i = 0; i < (s.side === 'defender' ? 5 : 1); i++) if (tryFalseAlarm(s)) return;
}
/** False when this one makes no sense right now and another should be tried. */
function tryFalseAlarm(s: State): boolean {
  const pick = <X>(xs: X[]) => xs[Math.floor(s.roll() * xs.length)];
  const own = storyOf(s)?.falseAlarms, theirs = own && pick(own);
  const kind = theirs?.[0] ?? pick(FALSE_KINDS), a = s.roll();
  const h = theirs ? pick(theirs[1]) : kind === 'assistant' ? 'assistant' : kind === 'weblog' ? pick(['website', 'partner', 'cloud-app', 'intranet']) : kind === 'cloudkey' ? pick(CLOUD) : kind === 'share' ? pick(['assistant', ...CLOUD]) : kind === 'copy' ? pick(['files', 'wms', 'storage'])
    : kind === 'script' || kind === 'report' ? pick(OFFICE) : a < 0.7 ? pick(OFFICE) : pick(CORE);
  // A machine that is off the network sends nothing.
  const awake = (own ? ['fin-02', 'itd-03', 'dsp-02'] : OFFICE).filter((x) => s.status[x] !== 'isolated' && s.status[x] !== 'encrypted'), source = awake.length ? pick(awake) : undefined;
  if (pointless(s, kind, h, source)) return false;
  // News about an account that a stranger is using right now is not harmless, so it rings as what it is.
  const real = makeAlert(s, kind, h, true);
  if (s.side === 'defender' && storyOf(s)?.stolen?.includes(h) && storyOf(s)?.verdict?.(s, real)) { deliver(s, real); return true; }
  // A false alarm on a machine that really is infected is not false, so leave it out.
  if (!s.infected.has(h)) deliver(s, makeAlert(s, kind, h, false, source === h ? undefined : source));
  return true;
}

/** Text that was already used goes to the back, so no two in one game are the same as long as there is a choice. */
export function harmlessFor(s: State, a: TrueAlert): Harmless {
  const t = TRACES[a.kind as AlertKind], inside = !!a.source && a.source !== 'internet', fits = t.good.filter((g) => !g.from || (g.from === 'inside') === inside), start = a.minute + host(a.host).lot[0];
  const turn = fits.map((_, i) => fits[(start + i) % fits.length]), g = turn.find((x) => !s.excuses.has(x.why));
  if (g) return g;
  const late = clock(a.minute);
  if (t.kind === 'mail') return { ...turn[0], why: `${turn[0].why} It came again at ${late}.`, said: `The same message came again at ${late}. It is still harmless.` };
  return { why: ['payment', 'proof', 'call'].includes(t.kind) ? `The paperwork from ${late} explains it. Everything was planned.` : `A repair ticket for ${the(a.host)} from ${late} explains it. Everything was planned.`, said: `That was me, at ${late}. I had asked IT first.` };
}
/** The words of a record, with the names filled in. */
export const said = (text: string, a: { host: string; source?: string }) => text.replace(/\{(p|h|s)\}/g, (_, k: string) => (k === 'h' ? the(a.host) : k === 's' ? (!a.source || a.source === 'internet' ? 'an outside address' : the(a.source)) : actor(a.host))).replace(/^./, (c) => c.toUpperCase());

/** The reason a false alarm was false. */
export function innocentReason(s: State, a: TrueAlert): string {
  const g = harmlessFor(s, a);
  s.excuses.add(g.why);
  return said(g.why, a);
}
/** What a person says when a harmless alarm really was them. */
export function ownsUp(s: State, a: TrueAlert): string {
  const g = harmlessFor(s, a);
  s.excuses.add(g.why);
  return g.said ?? 'Yes, that was me. It is all in order.';
}
/** The letter behind a report, the same one every time somebody asks. */
export function letterFor(s: State, a: TrueAlert): Letter | undefined {
  const t = TRACES[a.kind as AlertKind];
  if (!a.real) return harmlessFor(s, a).letter;
  const l = t.letter; if (!l) return undefined;
  return a.kind === 'odd-request' ? l[a.host === 'leg-02' ? 1 : 0] : l[(a.minute + host(a.host).lot[0]) % l.length];
}
