import { rng } from '../city/rng';
import type { DefenseId, Effect, HostStatus, Outcome } from '../sim/types';
import { HOSTS, HOST_BY_ID } from '../sim/world';
import { personAt } from '../content/inside';
import { technique, type LessonId } from './lessons';
import { SCENARIO_BY_ID } from './scenarios';
import { DAY_BY_ID, dayFor, startHost, type Day } from './day';
import { READY, type Ready } from './ready';
import { taskById, taskFor, type Task } from './tasks';
import { plan, type Now } from './surprises';
import { COMPANY_DEFENSES, NERVOUS, TUNING, WINDOW, type Tuning } from './setup';
import type { Alert, Difficulty, Ending, GameEvent, Move, Scenario, ScenarioId, Show, Side } from './types';

/** The truth about one game. Players never see this object, only what view.ts makes of it. */

export type KeyId = 'staff' | 'local-admin' | 'helpdesk' | 'domain-admin' | 'contractor' | 'service' | 'build-key' | 'cloud-key' | 'token' | 'spare' | 'port-login';
export type Dataset = 'files' | 'erp-db' | 'storage' | 'data' | 'mail';

export interface Act extends Move { kind: string; key?: KeyId }

export interface TrueAlert extends Alert {
  /** What is really behind it. */
  real: boolean;
  /** For real alerts: the attack stopped before anyone got in. */
  stopped?: boolean;
  kind: string;
  /** The machine it came from, or "internet". */
  source?: string;
  /** When someone first dealt with it. */
  handled?: number;
}

export interface Moment { minute: number; title: string; lesson: string; learn: LessonId; good: boolean; weight: number; tag?: string }

export interface Job { act: Act; doneAt: number }

export interface State {
  scenario: Scenario; side: Side; difficulty: Difficulty; tuning: Tuning; roll: () => number;
  seed: number;
  /** How well the player's current move is being done. The computer always works at 0.5. */
  skill: number;
  /** What the day and the moment add to the chance of the move that is being finished. */
  oddsShift?: number;
  /** Set when the last job failed: by the player's own hands, or by bad luck. */
  miss?: 'hands' | 'luck';
  /** Sum and number of the jobs done by hand, for the grade. */
  workSum: number; workCount: number;
  /** Choices made, and how many of them were close to the best one on offer. */
  picks: number; wise: number;
  /** What this player has to do, and what the attackers of this game are after. For an attacker both are the same. */
  task: Task; aim: Task;
  /** The situation of the day, and how often it made a difference. */
  day: Day; reached: number; dayHits: number;
  /** What has just come up, what is still to come, and where the running turn began. */
  now?: Now; ahead: { at: number; order: string[] }[]; surprised: Set<string>; turnAt: number;
  /** The laptop where this story begins, when it begins with a letter. */
  lead: string;
  /** Real signs that no tool reported. Careful reading can still turn them up. */
  missed: { kind: string; at: string; from?: string; minute: number }[];
  /** How heavily each measure weighs on the company. Careful work lowers the price, clumsy work raises it. */
  weight: Map<string, number>;
  phase: 'prepare' | 'live' | 'over';
  minute: number; fraction: number; deadline: number;
  defenses: Set<DefenseId>; bought: Set<DefenseId>; budget: number;
  status: Record<string, HostStatus>;

  // attacker
  /** Machines that really carry the intruder, even when cut off. */
  infected: Map<string, 'user' | 'admin'>;
  known: Set<string>;
  knownDefenses: Set<DefenseId>;
  keys: Set<KeyId>;
  /** One-time things already done. */
  done: Set<string>;
  /** Dataset to the machine where the packed copy waits. */
  packed: Map<Dataset, string>;
  sent: Set<Dataset>;
  heat: number; peakHeat: number;
  /** The machine the help desk repaired last week, with its login still in memory. */
  repaired: string;
  deskFooled: boolean;
  updatePoisoned: boolean;
  backupsDead: boolean;
  /** Where the ransomware push is prepared. */
  rigged?: string;
  entriesUsed: number;
  waits: number;
  hops: { from: string; to: string; minute: number }[];
  wiped: Set<string>;
  /** Logins stolen from each machine, and what the traces there proved to the defender. */
  stolen: Map<string, Set<KeyId>>; proven: Map<string, KeyId[]>;
  /** Explanations already given for false alarms. */
  excuses: Set<string>;
  /** The machine where it all began. */
  first?: string;
  everInfected: Set<string>;

  // defender
  alerts: TrueAlert[];
  arriving: TrueAlert[];
  confirmed: Set<string>;
  /** When an intruder was first proven on a machine, and when it was cut off. */
  knewAt: Map<string, number>; cutAt: Map<string, number>;
  /** Machines that evidence points at. */
  suspected: Set<string>; accountsChecked: boolean;
  checked: Map<string, { minute: number; note: string; good: boolean }>;
  staffSaid: Map<string, string>;
  closed: Set<KeyId>;
  oldLoginFound: boolean;
  bridgeUp: boolean; cablesStopped: boolean; outsideBlocked: boolean; updatesOff: boolean;
  /** The bridge to the port is raised, the port works from paper, payments wait, new sign-in phones are refused. */
  portUp: boolean; onPaper: boolean; paymentsHeld: boolean; phonesFrozen: boolean;
  /** Things that are true in stories that run on steps, and how often each step was tried. */
  facts: Set<string>; tries: Map<string, number>;
  /** Moments that come by themselves in some stories. */
  noticeAt: number; fixAt: number; coldMinutes: number;
  backupsLocked: boolean; backupsChecked: boolean;
  lostWork: number;
  /** Moves that never change, kept so lists are quick to build. */
  usual: Map<string, Act[]>;

  attackJob?: Job; attackIdleUntil: number;
  defendJob?: Job; defendIdleUntil: number; defendLast: Map<string, number>; leverUntil?: number; portUntil?: number;

  events: GameEvent[];
  moments: Moment[];
  ending?: Ending;
}

export interface Overrides { defenses?: DefenseId[]; budget?: number; day?: string;
  /** For tests and for measuring: deal from this and not from the table. */
  ready?: Ready }
export interface Choice { scenario: ScenarioId; side: Side; difficulty: Difficulty; seed: number; task?: string; avoid?: string }

/** Stories that begin with something nobody knows yet: the minute it becomes public, and the minute a fix exists. */
const REPAIRED = ['sal-04', 'fin-02', 'dsp-03', 'leg-01'];

/** Another assignment or a special day. The classic game on an ordinary day keeps the pace it has always had. */
export const varied = (s: State): boolean => s.task.id !== 'classic' || s.day.id !== 'ordinary';

/** The machines that somebody knows about who has already read up on the company. */
const OPENED: Record<string, string[]> = { people: ['itd-01', 'itd-02', 'fin-04'], chain: ['fin-01', 'fin-05', 'fin-04', 'exe-01'], maker: ['eng'], 'done:probe': ['cloud-app', 'assistant'] };

export function createState(o: Choice, over: Overrides = {}): State {
  const roll = rng(Math.imul(o.seed + 1, 2654435761) ^ (o.scenario.length * 7919 + o.difficulty.length));
  for (let i = 0; i < 3; i++) roll();
  const ready = over.ready ?? READY[o.scenario][o.side][o.difficulty];
  const task = taskFor(o.scenario, o.side, o.seed, o.task, o.avoid, ready.tasks), aim = o.side === 'attacker' ? task : taskById(o.scenario, 'attacker', task.foe)!;
  const day = DAY_BY_ID.get(over.day ?? '') ?? dayFor(o.scenario, o.seed, ready.days), base = TUNING[o.difficulty], tuning = { ...base, heat: base.heat * (o.difficulty === 'guided' ? NERVOUS[o.scenario] : 1), noise: base.noise * (day.noise ?? 1), respond: base.respond * (day.respond ?? 1), effort: base.effort * (day.effort ?? 1) }, attacking = o.side === 'attacker';
  const every = COMPANY_DEFENSES[o.scenario][o.difficulty], open = every.filter((x) => !aim.not?.some((d) => x.includes(d)));
  // A beginner's first step works, so the company does not already have the one thing that stops what today's advice begins with.
  const early: DefenseId[] = o.difficulty === 'guided' && attacking ? [...(day.reader?.[o.scenario] ? ['email-filtering' as const] : []), ...((day.lean?.['flaw:cloud-app'] ?? 0) > 0 ? ['patching' as const] : [])] : [];
  const kind = open.filter((x) => !early.some((d) => x.includes(d))), sets = kind.length ? kind : open.length ? open : every;
  const picked = sets[Math.floor(roll() * sets.length)];
  const start = startHost(o.scenario, day), prior = (day.known?.[o.scenario] ?? []);
  const known = new Set(HOSTS.filter((h) => h.segment === 'edge').map((h) => h.id));
  for (const f of prior) (OPENED[f] ?? []).forEach((h) => known.add(h));
  return {
    task, aim, day, reached: 0, dayHits: 0, ahead: attacking && ready.surprises ? plan(o.scenario, o.seed) : [], surprised: new Set(), turnAt: 0, lead: start,
    scenario: { ...SCENARIO_BY_ID[o.scenario], entry: o.scenario === 'familiar-face' ? SCENARIO_BY_ID[o.scenario].entry : start }, side: o.side, difficulty: o.difficulty, seed: o.seed, skill: 0.5, workSum: 0, workCount: 0, picks: 0, wise: 0, missed: [], weight: new Map(), tuning, roll,
    phase: attacking ? 'live' : 'prepare', minute: 0, fraction: 0, deadline: attacking ? tuning.attackDeadline : tuning.defendDeadline,
    defenses: new Set(over.defenses ?? (attacking ? picked : [])), bought: new Set(), budget: attacking ? 0 : over.budget ?? tuning.budget,
    status: Object.fromEntries(HOSTS.map((h) => [h.id, 'healthy'])),
    infected: new Map(), known, knownDefenses: new Set(),
    keys: new Set(o.scenario === 'forgotten-login' ? ['contractor'] : []), done: new Set(prior.filter((x) => x.startsWith('done:')).map((x) => x.slice(5))), packed: new Map(), sent: new Set(),
    heat: 0, peakHeat: 0, repaired: REPAIRED[Math.floor(roll() * REPAIRED.length)],
    deskFooled: false, updatePoisoned: false, backupsDead: false, entriesUsed: 0, waits: 0, hops: [], wiped: new Set(), stolen: new Map(), proven: new Map(), excuses: new Set(), everInfected: new Set(),
    alerts: [], arriving: [], confirmed: new Set(), knewAt: new Map(), cutAt: new Map(), suspected: new Set(), accountsChecked: false, checked: new Map(), staffSaid: new Map(), closed: new Set(), oldLoginFound: false,
    bridgeUp: false, cablesStopped: false, outsideBlocked: false, updatesOff: false, portUp: false, onPaper: false, paymentsHeld: false, phonesFrozen: false, coldMinutes: 0, facts: new Set(prior.filter((x) => !x.startsWith('done:'))), tries: new Map(), noticeAt: Math.round(WINDOW[o.difficulty].notice * (0.8 + (o.seed * 37 % 40) / 100)), fixAt: Math.round(WINDOW[o.difficulty].fix * (0.85 + (o.seed * 53 % 30) / 100)), backupsLocked: false, backupsChecked: false, lostWork: 0, usual: new Map(),
    attackIdleUntil: 2 + Math.floor(roll() * 10), defendIdleUntil: Math.floor(tuning.respond / 2), defendLast: new Map(),
    events: [], moments: [],
  };
}

export const host = (id: string) => HOST_BY_ID.get(id)!;
export const name = (id: string) => host(id).name;
/** Where each person works, ready to follow their name. */
const PLACE: Record<string, string> = {
  'dsp-01': 'in route planning', 'dsp-02': 'in truck tracking', 'dsp-03': 'in driver booking', 'dsp-05': 'in late deliveries',
  'sal-01': 'in new customers', 'sal-02': 'in contract renewals', 'sal-03': 'in sales', 'sal-04': 'in regional sales',
  'fin-01': 'in supplier payments', 'fin-02': 'in invoicing', 'fin-03': 'in accounts payable', 'fin-04': 'in payroll', 'fin-05': 'in the head of finance\'s office',
  'hrs-01': 'in hiring', 'hrs-02': 'in benefits', 'hrs-03': 'in training', 'leg-01': 'in contracts', 'leg-02': 'in customs paperwork',
  'itd-01': 'on the help desk', 'itd-02': 'in server administration', 'itd-03': 'in network administration', 'exe-01': 'in the chief executive\'s office', 'exe-02': 'in the operations chief\'s office',
};
const SHARED: Record<string, string> = { 'dsp-04': 'night shift', 'sal-05': 'demo' };
/** A person in full, for the first mention: "Nadia in accounts payable (FIN-03)". Other machines get their name. */
export function whoLong(id: string): string {
  const p = personAt(id);
  return p ? `${p} ${PLACE[id]} (${name(id)})` : the(id);
}
/** Who works at a machine, for a sentence: a first name, a team, or whoever looks after a server. */
export const actor = (id: string): string => personAt(id) ?? (id === 'dsp-04' ? 'the night shift' : id === 'sal-05' ? 'the sales team' : 'an administrator');
/** For tight places: "Nadia, FIN-03". */
export function whoShort(id: string): string {
  const p = personAt(id);
  return p ? `${p}, ${name(id)}` : SHARED[id] ? `${cap(SHARED[id])}, ${name(id)}` : name(id);
}
const CALLED = new Map<string, string>();
/** A machine in the middle of a sentence: "Nadia's laptop (FIN-03)" or "the file server". */
export function the(id: string): string {
  let text = CALLED.get(id);
  if (!text) {
    const h = host(id), p = personAt(id);
    text = h.kind === 'workstation' ? `${p ? `${p}'s` : `the ${SHARED[id]}`} laptop (${h.name})`
      : id === 'storage' ? 'cloud storage' : `the ${/^(VPN|HR|AI) /.test(h.name) ? h.name : h.name[0].toLowerCase() + h.name.slice(1)}`;
    CALLED.set(id, text);
  }
  return text;
}
const NAMES_IN_TEXT = HOSTS.map((h) => ({ id: h.id, test: h.name.toLowerCase() }));
const named = new Map<string, string[]>();
/** Which machines a text talks about, so that names can be clicked. */
export function mentionsIn(...texts: (string | undefined)[]): string[] {
  const all = texts.join(' ');
  let ids = named.get(all);
  if (!ids) {
    // The same texts are asked about at every redraw, so the answers are kept for a while.
    if (named.size > 1000) named.clear();
    const low = all.toLowerCase();
    named.set(all, ids = NAMES_IN_TEXT.filter((n) => low.includes(n.test)).map((n) => n.id));
  }
  return [...ids];
}

/** The same clock the screen shows: "1h 39m". */
export const clock = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m) % 60).padStart(2, '0')}m`;
/** A length of time in words: "1 hour and 26 minutes". */
export function span(m: number): string {
  const h = Math.floor(m / 60), r = Math.round(m) % 60;
  return h ? `${plural(h, 'hour')}${r ? ` and ${plural(r, 'minute')}` : ''}` : plural(r, 'minute');
}
/** The attacker is "you" to themselves and "they" to everyone else. Both take the same verb. */
export const They = (s: State) => (s.side === 'attacker' ? 'You' : 'They');
export const they = (s: State) => They(s).toLowerCase();
export const them = (s: State) => (s.side === 'attacker' ? 'you' : 'them');
export const their = (s: State) => (s.side === 'attacker' ? 'your' : 'their');
/** "a", "a and b", "a, b and c". */
export const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Machines the intruder can use right now. */
export const held = (s: State): string[] => [...s.infected.keys()].filter((id) => s.status[id] === 'compromised' && commandable(s, id));
/** Blocking the outside cuts the strings to everything except the cloud, which has its own door to the internet. */
export const commandable = (s: State, id: string) => !(id === 'partner' && s.facts.has('shielded')) && !(s.portUp && host(id).segment === 'port') && !(s.now?.id === 'restart' && s.now.host === id) && (!s.outsideBlocked || host(id).segment === 'cloud');
/** One call can explain several alarms at once. This closes the ones it explains. {t} becomes the time of each. */
export function explain(s: State, kinds: string[], innocent: string, stopped: string): void {
  for (const a of s.alerts) if (a.state === 'new' && kinds.includes(a.kind)) { a.state = a.real ? 'closed' : 'false-alarm'; a.handled = s.minute; a.finding = a.real ? stopped : innocent.replace('{t}', clock(a.minute)); }
}
/** A beginner who does the first jobs properly is not stopped by bad luck. Defenses still count. */
export const spared = (s: State) => s.side === 'attacker' && s.difficulty === 'guided' && s.skill >= 0.5 && s.workCount <= 3;
/** Whether a person falls for it. Remembers if a better hand would have made the difference. */
export function convinced(s: State, odds: (skill: number) => number): boolean {
  const today = s.oddsShift ?? 0, r = s.roll() - today;
  if (today) s.dayHits++;
  if (r <= odds(s.skill) || spared(s)) return true;
  if (s.side === 'attacker') s.miss = s.skill < 0.5 && r <= odds(0.5) ? 'hands' : 'luck';
  return false;
}
/** How much of what is there somebody gets: all of it for ordinary work, less for hasty work. */
export const share = (s: State, n: number) => (s.side === 'attacker' && s.skill < 0.5 ? Math.max(Math.min(n, 1), Math.ceil(n * (s.skill / 0.5) * 0.9)) : n);

/** Machines with the intruder still inside and connected, reachable or not. */
export const alive = (s: State): string[] => [...s.infected.keys()].filter((id) => s.status[id] === 'compromised');

export interface EventInit {
  title: string; detail: string; lesson?: LessonId; from?: string; to?: string; by?: DefenseId; effects?: Effect[]; seen?: boolean; show?: Show;
}

export function emit(s: State, side: Side, outcome: Outcome, e: EventInit): void {
  const effects = e.effects ?? [];
  const seen = e.seen ?? s.side === side;
  for (const f of effects) {
    s.status[f.host] = f.status;
    // What you watched happen, you know about.
    if (seen) s.known.add(f.host);
  }
  const t = side === 'attacker' && e.lesson ? technique(e.lesson) : undefined;
  s.events.push({
    index: s.events.length, at: s.minute, title: e.title, detail: e.detail, outcome,
    ...(t ? { technique: t } : {}), ...(e.from ? { from: e.from } : {}), ...(e.to ? { to: e.to } : {}), ...(e.by ? { by: e.by } : {}), ...(e.show ? { show: e.show } : {}),
    effects, side, seen,
  });
}

/** Remembers something worth talking about at the end. A tag keeps only the first of its kind. */
export function moment(s: State, m: Omit<Moment, 'minute'> & { minute?: number }): void {
  if (m.tag && s.moments.some((x) => x.tag === m.tag)) return;
  s.moments.push({ minute: s.minute, ...m });
}

/** Chance without a dice roll: the same moment and the same question always give the same answer, so a tool can show what will be found. */
export function luck(s: State, what: string): number {
  let x = s.seed * 7919 + s.minute * 104729;
  for (let i = 0; i < what.length; i++) x = Math.imul(x ^ what.charCodeAt(i), 2654435761);
  x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; x = Math.imul(x, 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
export function addHeat(s: State, n: number): void {
  s.heat = clamp(s.heat + n);
  s.peakHeat = Math.max(s.peakHeat, s.heat);
}

export const KEYS: Record<KeyId, { name: string; opens: string }> = {
  staff: { name: 'An office worker\'s login', opens: 'Shared folders and the AI assistant' },
  'local-admin': { name: 'The laptop admin password', opens: 'Any laptop that shares it' },
  helpdesk: { name: 'The help desk login', opens: 'Every laptop, and the admin jump server' },
  'domain-admin': { name: 'The domain administrator login', opens: 'Nearly every office machine and server' },
  contractor: { name: 'A contractor\'s forgotten login', opens: 'The VPN gateway and the warehouse system' },
  service: { name: 'A password programs use', opens: 'The warehouse system, the orders app and the orders database' },
  'build-key': { name: 'The build robot\'s key', opens: 'The build server' },
  'cloud-key': { name: 'The master cloud key', opens: 'Cloud storage, the data warehouse and the key vault' },
  token: { name: 'A forged staff pass', opens: 'Company mail and cloud storage' },
  'port-login': { name: 'A port operator\'s login', opens: 'The terminal system and the readings archive' },
  spare: { name: 'An account you made yourself', opens: 'The VPN gateway' },
};
