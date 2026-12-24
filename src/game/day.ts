import type { DefenseId } from '../sim/types';
import { READY, type Ready } from './ready';
import type { Difficulty, ScenarioId, Side } from './types';

/**
 * No two games are the same day. Every game draws one situation from its seed. It changes what is wise,
 * for both sides, and it says so at the start. Moves are named by the first part of their id.
 */

type By<T> = Record<string, T>;
export interface Day {
  id: string; title: string;
  /** One sentence: what it means today. Read by both sides. */
  text: string;
  fits: ScenarioId[];
  /** Said once in the first advice, to the attacker and to the defender. */
  tip: [attacker: string, defender: string];
  /** Said at the end, when it played a part. */
  after: string;
  /** What people already know at the start. The names of facts and of finished jobs. */
  known?: Partial<Record<ScenarioId, string[]>>;
  /** Who is the best person to write to, and who is not there at all. */
  reader?: Partial<Record<ScenarioId, string>>; away?: string[];
  /** Added to the chance that somebody falls for it. */
  odds?: By<number>;
  /** How much more or less a move is noticed. "loud" means every noisy move, "all" means every move. */
  heat?: By<number>;
  /** A way that is closed for the first part of the day. */
  shut?: { move: string; until: number; why: string }[];
  /** The computer team: false alarms, how fast it reacts, how long checking takes. */
  noise?: number; respond?: number; effort?: number;
  /** How much better or worse a move looks to somebody who has read all this. */
  lean?: By<number>;
  /** Defenses that are worth the most on a day like this. */
  first: DefenseId[];
  /** Kinds of alarm that have an everyday reason today. */
  marks?: string[];
}

const MAIL: ScenarioId[] = ['invoice', 'forgotten-login', 'trusted-update', 'helpful-assistant', 'cold-port'];
const ALL: ScenarioId[] = [...MAIL, 'help-desk-call', 'familiar-face', 'unlocked-window'];

export const DAYS: Day[] = [
  { id: 'payday', first: ['call-back', 'email-filtering'], title: 'Payday', text: 'Everybody waits for the pay letter, so mail gets opened fast. Finance looks at every payment twice.', fits: ['invoice', 'forgotten-login', 'cold-port', 'help-desk-call', 'familiar-face'],
    tip: ['It is payday, so a letter or a small question about pay surprises nobody.', 'It is payday, so expect strange letters and nervous questions about money.'], after: 'It was payday, and people opened their mail without a second look.',
    known: { 'familiar-face': ['chain'], 'help-desk-call': ['people'] }, reader: { invoice: 'dsp-04', 'forgotten-login': 'dsp-04' }, odds: { mail: 0.15, 'phone-clerk': 0.1, 'favor': 0.1 }, heat: { 'pay-big': 1.5, 'pay-parts': 0.8 },
    lean: { 'mail:dsp-04': 130, 'mail:dsp-05': 130, 'phone-clerk': 160, 'pay-parts': 60, 'pay-big': -60, 'write:grace': 90 }, marks: ['report', 'split-pay', 'new-payee'] },
  { id: 'audit', first: ['logging', 'least-privilege'], title: 'Audit week', text: 'Outside auditors read every sign-in today. Letters about paperwork are nothing special.', fits: ALL,
    tip: ['The auditors read every sign-in this week, so letters and calls are safer than logins.', 'The auditors are here, so odd sign-ins stand out. Many papers move around as well.'], after: 'It was audit week, and every sign-in was read twice.',
    reader: { invoice: 'leg-02', 'forgotten-login': 'leg-02', 'trusted-update': 'leg-02', 'cold-port': 'dsp-05' }, odds: { 'mail:leg-02': 0.2, page: 0.12, link: 0.15 }, heat: { go: 1.35, support: 1.5, pass: 1.5, maker: 1.3, servers: 1.3 }, noise: 1.15,
    lean: { 'mail:leg-02': 160, 'mail:dsp-05': 110, page: 130, 'support:': -150, 'pass:': -120, 'link:': 260, 'go:contractor:vpn': -170, 'text:': 70, 'flaw:cloud-app': 90, 'maker:': -40 }, marks: ['login', 'copy', 'report'] },
  { id: 'analyst', first: ['logging', 'edr'], title: 'A new analyst on the watch', text: 'The security team has a new member who reacts fast and rings about every little thing.', fits: ALL,
    tip: ['Somebody new sits at the security watch, and they are quick. Quiet work pays today.', 'You have a new analyst today. Answers come faster, and so do false alarms.'], after: 'A new analyst was on the watch, and that person answered every alarm within minutes.',
    known: { 'unlocked-window': ['target'] }, heat: { loud: 1.1 }, noise: 1.35, respond: 0.8, effort: 0.8, lean: { study: 330, clean: 40, spare: 70, 'send-slow': 90, drip: 30, 'test:': 180, 'note:document': 60, 'favor': 40, 'own-phone': 40, 'makers:': 160 }, marks: ['scan', 'web', 'blocked'] },
  { id: 'storm', first: ['mfa', 'phishing-resistant'], title: 'Storm warning', text: 'Many people work from home today, so the VPN gateway is full of new addresses.', fits: ['invoice', 'forgotten-login', 'cold-port', 'help-desk-call', 'familiar-face', 'helpful-assistant'],
    tip: ['There is a storm, and half the company signs in from home. One more stranger at the VPN gateway is hard to see.', 'There is a storm, and half the company signs in from home. Odd places mean less than usual today.'], after: 'A storm kept people at home, and nobody could tell which strange address was a colleague.',
    known: { 'familiar-face': ['chain'] }, reader: { invoice: 'sal-02', 'cold-port': 'dsp-05' }, odds: { 'phone-ruben': 0.15, text: 0.12, 'mail:sal-02': 0.12 }, heat: { 'go:contractor:vpn': 0.4, 'hole:': 0.5, 'maker:vpn': 0.4, 'phone-ruben': 0.6, 'go:spare': 0.4 }, noise: 1.1,
    lean: { 'mail:sal-02': 170, 'go:contractor:vpn': 60, 'phone-ruben': 60, 'text:': 210, 'hole:': 40, 'spare': 60, 'mail:hrs-01': 150 }, marks: ['login', 'push'] },
  { id: 'open-day', first: ['desk-checks', 'email-filtering'], title: 'A proud new staff page', text: 'The company website got a new page yesterday, with names, jobs, suppliers and photos.', fits: ALL,
    tip: ['They put everything on the website yesterday. We can skip the homework and begin.', 'The new staff page tells strangers who does what. Expect callers who know a lot.'], after: 'The proud new staff page had told strangers everything they needed.',
    known: { invoice: ['done:research'], 'forgotten-login': ['done:research'], 'trusted-update': ['done:prep'], 'helpful-assistant': ['done:probe'], 'cold-port': ['maker'], 'help-desk-call': ['people'], 'familiar-face': ['chain'], 'unlocked-window': ['target'] },
    reader: { invoice: 'hrs-01' }, odds: { mail: 0.1, 'phone-': 0.08, write: 0.05 }, lean: { 'mail:hrs-01': 150, 'maker:vpn': 40, 'climb:': 40, 'test:': 60 }, marks: ['report', 'weblog'] },
  { id: 'training', first: ['patching', 'cloud-permissions'], title: 'The day after the training', text: 'Everybody in the office learned about fake letters yesterday. The night shift missed the course.', fits: ['invoice', 'forgotten-login', 'trusted-update', 'cold-port', 'help-desk-call', 'helpful-assistant'],
    tip: ['The office had a course about fake letters yesterday. The night shift was asleep, so a letter to them still works, and so does a door that needs nobody.', 'People were trained yesterday, so they report more. The night shift missed the course.'], after: 'The training of the day before still worked, except where nobody had been to it.',
    reader: { invoice: 'dsp-04', 'forgotten-login': 'dsp-04', 'trusted-update': 'dsp-04' }, odds: { mail: -0.25, 'mail:dsp-04': 0.05, page: -0.2, push: -0.2, 'weekend:': 0.2 }, heat: { 'flaw:': 0.8 },
    lean: { 'mail:dsp-04': 120, 'mail:': -60, 'flaw:website': 60, 'flaw:cloud-app': 150, page: -160, 'push:': -120, 'weekend:': 260, 'note:document': 60 }, marks: ['report'] },
  { id: 'updates', first: ['vendor-risk', 'patching', 'emergency-patching'], title: 'Update night', text: 'IT installs updates today, so machines restart and small oddities are everywhere.', fits: ['invoice', 'forgotten-login', 'trusted-update', 'helpful-assistant', 'cold-port', 'unlocked-window'],
    tip: ['They install updates today. Looking around is hidden in all that noise, and old holes may close.', 'Updates run today. Expect harmless noise from machines that restart.'], after: 'It was update night, and odd things looked normal.',
    known: { 'unlocked-window': ['target'] }, heat: { look: 0.5, listen: 0.5, 'list:': 0.5, 'map:': 0.6, 'flaw:': 1.4 }, noise: 1.2, lean: { look: 60, 'flaw:': -130, 'poison:': 40, 'mail:dsp-05': 150, 'climb:': 60 }, reader: { invoice: 'dsp-05' }, odds: { 'mail:dsp-05': 0.12 }, marks: ['update', 'web', 'scan'] },
  { id: 'new-phones', first: ['phishing-resistant', 'call-back', 'least-privilege'], title: 'New phones for everyone', text: 'IT hands out new phones today, so new numbers and sign-in questions pop up all day.', fits: ['invoice', 'help-desk-call', 'familiar-face', 'forgotten-login'],
    tip: ['Everybody gets a new phone today. A new number or one more sign-in question looks normal.', 'New phones are handed out today. A new number is not strange by itself, so ask.'], after: 'New phones were handed out that day, so one more new number surprised nobody.',
    known: { 'familiar-face': ['chain'] }, odds: { 'push:': 0.25, text: 0.12, number: 0.08, 'desk:': 0.2 }, heat: { 'push:': 0.5, 'own-phone': 0.3, 'text:': 0.6 }, lean: { 'leak:': 260, 'push:': 220, 'text:': 190, 'number:': 60, 'desk:': 40 }, marks: ['new-phone', 'push', 'new-number'] },
  { id: 'leak', first: ['mfa', 'phishing-resistant'], title: 'A fresh list of leaked passwords', text: 'A new list of stolen passwords went around last night, and some of them belong to this company.', fits: ['forgotten-login', 'help-desk-call', 'unlocked-window', 'cold-port'],
    tip: ['There is a fresh list of leaked passwords, and some of them may still open a door here.', 'A fresh list of leaked passwords is out. Watch the sign-ins.'], after: 'A fresh list of leaked passwords had opened the first door.',
    respond: 0.9, known: { 'unlocked-window': ['target'] }, odds: { 'push:': 0.1 }, heat: { 'pass:': 0.4, 'maker:vpn': 0.5 }, lean: { research: 230, 'leak:': 320, 'push:': 170, 'pass:': 330, 'take-quotes:': 40, 'makers:': 260, 'maker:vpn': 80 },
    shut: [{ move: 'go:contractor:vpn', until: 0, why: 'The password on the new list is an old one. His public profile may tell you how he changes it.' }], marks: ['login'] },
  { id: 'flu', first: ['immutable-backups', 'two-approvers', 'edr'], title: 'Half the security team is ill', text: 'Only one person sits at the security watch today, so everything takes longer.', fits: ALL,
    tip: ['Half of their security team is ill. We can afford to be quick today.', 'Half of your team is ill, so checking takes longer. Choose well what you look at.'], after: 'Half the security team was ill, and alarms waited longer than usual.',
    heat: { loud: 0.75 }, respond: 1.25, effort: 1.12, known: { 'unlocked-window': ['target'] }, lean: { 'climb:': 30, 'take-all': 600, 'send-fast': 40, 'send:': 30, 'hurry:': 480, 'hole:': 60, 'phone-ruben': 60, 'mail:fin-03': 30, 'face:': 40, study: -350, 'flaw:website': 20 }, marks: ['blocked'] },
  { id: 'move', first: ['patching', 'edr'], title: 'Moving the gateway', text: 'The VPN gateway is being moved to a new room and stays closed for the first two hours.', fits: ['forgotten-login', 'cold-port'],
    tip: ['The VPN gateway is closed until they have moved it. A letter gets us in sooner.', 'The VPN gateway is closed for two hours. Strangers will look for another way in.'], after: 'The VPN gateway was closed that morning, so the first door was a person.',
    reader: { 'forgotten-login': 'dsp-04', 'cold-port': 'dsp-05' }, shut: [{ move: 'go:contractor:vpn', until: 120, why: 'The VPN gateway is being moved and opens again after two hours.' }, { move: 'hole:', until: 120, why: 'The VPN gateway is being moved and opens again after two hours.' }, { move: 'maker:vpn', until: 120, why: 'The VPN gateway is being moved and opens again after two hours.' }],
    odds: { mail: 0.05 }, lean: { 'mail:dsp-04': 60, 'mail:dsp-05': 90, 'makers:': -200 }, marks: ['blocked', 'vendor-login'] },
  { id: 'holiday', first: ['two-approvers', 'desk-checks', 'least-privilege'], title: 'Key people are on holiday', text: 'Some people everybody asks are away, and their stand-ins do not know every voice.', fits: ['invoice', 'help-desk-call', 'familiar-face', 'trusted-update'],
    tip: ['The usual person is on holiday. The stand-in does not know everybody, and that helps us.', 'Key people are on holiday, and their stand-ins do not know every voice.'], after: 'Key people were on holiday, and their stand-ins trusted the wrong voice.',
    away: ['fin-03'], reader: { invoice: 'leg-02', 'trusted-update': 'hrs-01' }, known: { 'familiar-face': ['chain', 'away'] }, odds: { 'phone-': 0.15, mail: 0.1, face: 0.05 }, lean: { 'phone-ruben': 90, 'mail:hrs-01': 150, 'mail:leg-02': 160, 'leak:': -100, 'support:': 260 }, heat: { 'support:': 0.5 }, marks: ['desk', 'odd-request'] },
  { id: 'visit', first: ['ot-segmentation', 'vendor-risk', 'logging'], title: 'A supplier comes to help', text: 'A supplier has a repair visit booked for today, so its login is expected.', fits: ['trusted-update', 'cold-port', 'unlocked-window'],
    tip: ['A supplier visit is booked for today. Whoever signs in as the supplier is expected.', 'A supplier visit is booked for today. One such login is fine, and two would be odd.'], after: 'A supplier visit was booked that day, so the false one was welcomed.',
    known: { 'unlocked-window': ['target'] }, noise: 1.15, odds: { 'link:': 0.25 }, heat: { 'support:': 0.3, 'maker:': 0.3, 'link:': 0.5 }, lean: { 'support:': 290, 'makers:': 260, 'maker:': 60, 'link:': 300, 'take-quotes:': 40 }, marks: ['vendor-login', 'login'] },
  { id: 'customer', first: ['data-cleanup', 'ai-guardrails', 'email-filtering'], title: 'A new big customer', text: 'A new customer sends hundreds of papers today, and everyone wants to be helpful.', fits: ['helpful-assistant', 'unlocked-window', 'trusted-update', 'invoice'],
    tip: ['A new customer sends papers all day. Nobody looks twice at one more document.', 'A new customer sends papers all day. Hostile ones hide well in a pile.'], after: 'Hundreds of papers came in that day, and one more was easy to miss.',
    known: { 'unlocked-window': ['target'], 'helpful-assistant': ['done:probe'] }, reader: { invoice: 'sal-02', 'trusted-update': 'sal-02' }, odds: { 'mail:sal-02': 0.15, link: 0.2 }, heat: { 'note:document': 0.4, 'send-slow': 0.5, take: 0.7, copy: 0.5, send: 0.6, drip: 0.6 }, lean: { drip: 60, 'copy:': 40, 'mail:sal-02': 180, 'note:document': 90, 'link:': 280, 'send-slow': 170, 'prep:': -170 }, marks: ['copy', 'bulk', 'report'] },
];
/** Nothing special. Games that do not draw a situation are played on this day, and nobody mentions it. */
export const ORDINARY: Day = { id: 'ordinary', first: [], title: 'An ordinary day', text: 'Nothing special is planned for today.', fits: [], tip: ['', ''], after: '' };
export const DAY_BY_ID: ReadonlyMap<string, Day> = new Map([...DAYS, ORDINARY].map((d) => [d.id, d]));
/** The situations a story can have. */
export const daysOf = (id: ScenarioId) => DAYS.filter((d) => d.fits.includes(id));
/** One day for one seed. Games one after another walk through all of them before anything repeats. */
export function dayFor(id: ScenarioId, seed: number, days: Ready['days'] = 'all'): Day {
  const all = daysOf(id).filter((d) => days === 'all' || days.includes(d.id));
  if (!all.length) return ORDINARY;
  const n = Math.trunc(Number.isFinite(seed) ? seed : 0) + ALL.indexOf(id) * 3;
  return all[((n % all.length) + all.length) % all.length];
}

const fit = <T,>(by: By<T> | undefined, id: string): T[] => Object.entries(by ?? {}).filter(([k]) => id.startsWith(k)).map(([, v]) => v);
/** The most exact entry wins, so a rule for one person beats the rule for everybody. */
const closest = (by: By<number> | undefined, id: string): number | undefined => Object.entries(by ?? {}).filter(([k]) => id.startsWith(k)).sort((a, b) => b[0].length - a[0].length)[0]?.[1];
export const leanOf = (day: string | undefined, id: string) => closest(DAY_BY_ID.get(day ?? '')?.lean, id) ?? 0;
export const oddsToday = (d: Day, id: string) => closest(d.odds, id) ?? 0;
export const heatToday = (d: Day, id: string, noise: number) => fit(d.heat, id).reduce((a, b) => a * b, 1) * (noise >= 2 ? d.heat?.loud ?? 1 : 1);

/** Where a game begins, and why there. The opening of the story uses it. */
const STARTS: Record<string, string> = {
  'fin-03': 'Nadia pays the bills. She opens invoices from strangers all day, so one more will not look strange.',
  'hrs-01': 'Tamsin reads job applications. Every one comes from a stranger, and every one has a file with it.',
  'leg-02': 'Sofia sends customs papers. Her mail comes from strange addresses all day.',
  'sal-02': 'Ingrid renews contracts. She opens papers from anyone who might buy something.',
  'dsp-04': 'The night shift works here alone. A letter about a late truck gets opened without a second look.',
  'dsp-05': 'Sam answers unhappy customers. An urgent file fits right in, and this laptop talks to the port.',
};
export function startOf(id: ScenarioId, seed: number, side: Side = 'attacker', difficulty: Difficulty = 'guided'): { host: string; text?: string } {
  const host = startHost(id, dayFor(id, seed, READY[id][side][difficulty].days));
  return { host, ...(STARTS[host] ? { text: STARTS[host] } : {}) };
}
export const startText = (host: string): string | undefined => STARTS[host];
export function startHost(id: ScenarioId, d: Day): string {
  const own: Record<ScenarioId, string> = { invoice: 'fin-03', 'forgotten-login': 'vpn', 'trusted-update': 'partner', 'helpful-assistant': 'assistant', 'cold-port': 'vpn', 'help-desk-call': 'itd-01', 'familiar-face': 'fin-05', 'unlocked-window': 'partner' };
  return id === 'invoice' ? d.reader?.invoice ?? own.invoice : (id === 'forgotten-login' && (d.id === 'move' || d.id === 'audit')) || (id === 'cold-port' && d.id === 'move') ? d.reader![id]! : own[id];
}
