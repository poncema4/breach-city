import { rng } from '../city/rng';
import type { DefenseId, Effect, HostStatus, Outcome } from '../sim/types';
import { HOSTS, HOST_BY_ID } from '../sim/world';
import { technique, type LessonId } from './lessons';
import { SCENARIO_BY_ID } from './scenarios';
import { COMPANY_DEFENSES, TUNING, type Tuning } from './setup';
import type { Alert, Difficulty, Ending, GameEvent, Move, Scenario, ScenarioId, Side } from './types';

/** The truth about one game. Players never see this object, only what view.ts makes of it. */

export type KeyId = 'staff' | 'local-admin' | 'helpdesk' | 'domain-admin' | 'contractor' | 'service' | 'build-key' | 'cloud-key' | 'token' | 'spare';
export type Dataset = 'files' | 'erp-db' | 'storage' | 'data' | 'mail';

export interface Act extends Move { kind: string; key?: KeyId }

export interface TrueAlert extends Alert {
  /** What is really behind it. */
  real: boolean;
  /** For real alerts: the attack stopped before anyone got in. */
  stopped?: boolean;
  kind: string;
  /** When someone first dealt with it. */
  handled?: number;
}

export interface Moment { minute: number; title: string; lesson: string; learn: LessonId; good: boolean; weight: number; tag?: string }

export interface Job { act: Act; doneAt: number }

export interface State {
  scenario: Scenario; side: Side; difficulty: Difficulty; tuning: Tuning; roll: () => number;
  phase: 'prepare' | 'live' | 'over';
  minute: number; fraction: number; deadline: number;
  defenses: Set<DefenseId>; budget: number;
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
  everInfected: Set<string>;

  // defender
  alerts: TrueAlert[];
  arriving: TrueAlert[];
  confirmed: Set<string>;
  checked: Map<string, { minute: number; note: string; good: boolean }>;
  staffSaid: Map<string, string>;
  closed: Set<KeyId>;
  oldLoginFound: boolean;
  bridgeUp: boolean; cablesStopped: boolean; outsideBlocked: boolean; updatesOff: boolean;
  backupsLocked: boolean; backupsChecked: boolean;
  lostWork: number;
  /** Moves that never change, kept so lists are quick to build. */
  usual: Map<string, Act[]>;

  attackJob?: Job; attackIdleUntil: number;
  defendJob?: Job; defendIdleUntil: number; defendLast: Map<string, number>; leverUntil?: number;

  events: GameEvent[];
  moments: Moment[];
  ending?: Ending;
}

export interface Overrides { defenses?: DefenseId[]; budget?: number }

const REPAIRED = ['sal-04', 'fin-02', 'dsp-03', 'leg-01'];

export function createState(o: { scenario: ScenarioId; side: Side; difficulty: Difficulty; seed: number }, over: Overrides = {}): State {
  const roll = rng(Math.imul(o.seed + 1, 2654435761) ^ (o.scenario.length * 7919 + o.difficulty.length));
  for (let i = 0; i < 3; i++) roll();
  const tuning = TUNING[o.difficulty], attacking = o.side === 'attacker';
  const sets = COMPANY_DEFENSES[o.scenario][o.difficulty];
  const picked = sets[Math.floor(roll() * sets.length)];
  return {
    scenario: SCENARIO_BY_ID[o.scenario], side: o.side, difficulty: o.difficulty, tuning, roll,
    phase: attacking ? 'live' : 'prepare', minute: 0, fraction: 0, deadline: attacking ? tuning.attackDeadline : tuning.defendDeadline,
    defenses: new Set(over.defenses ?? (attacking ? picked : [])), budget: attacking ? 0 : over.budget ?? tuning.budget,
    status: Object.fromEntries(HOSTS.map((h) => [h.id, 'healthy'])),
    infected: new Map(), known: new Set(HOSTS.filter((h) => h.segment === 'edge').map((h) => h.id)), knownDefenses: new Set(),
    keys: new Set(o.scenario === 'forgotten-login' ? ['contractor'] : []), done: new Set(), packed: new Map(), sent: new Set(),
    heat: 0, peakHeat: 0, repaired: REPAIRED[Math.floor(roll() * REPAIRED.length)],
    deskFooled: false, updatePoisoned: false, backupsDead: false, entriesUsed: 0, waits: 0, hops: [], wiped: new Set(), everInfected: new Set(),
    alerts: [], arriving: [], confirmed: new Set(), checked: new Map(), staffSaid: new Map(), closed: new Set(), oldLoginFound: false,
    bridgeUp: false, cablesStopped: false, outsideBlocked: false, updatesOff: false, backupsLocked: false, backupsChecked: false, lostWork: 0, usual: new Map(),
    attackIdleUntil: 2 + Math.floor(roll() * 10), defendIdleUntil: Math.floor(tuning.respond / 2), defendLast: new Map(),
    events: [], moments: [],
  };
}

export const host = (id: string) => HOST_BY_ID.get(id)!;
export const name = (id: string) => host(id).name;
/** "FIN-03" for laptops, "the file server" for everything else, ready for the middle of a sentence. */
export function the(id: string): string {
  const h = host(id);
  if (h.kind === 'workstation') return h.name;
  if (id === 'storage') return 'cloud storage';
  return `the ${/^(VPN|HR|AI) /.test(h.name) ? h.name : h.name[0].toLowerCase() + h.name.slice(1)}`;
}
const ROLES: Record<string, string> = {
  'dsp-01': 'route planning', 'dsp-02': 'truck tracking', 'dsp-03': 'driver booking', 'dsp-04': 'night shift', 'dsp-05': 'late deliveries',
  'sal-01': 'new customers', 'sal-02': 'contract renewals', 'sal-03': 'sales pipeline', 'sal-04': 'regional sales lead', 'sal-05': 'shared demo laptop',
  'fin-01': 'supplier payments', 'fin-02': 'invoicing', 'fin-03': 'accounts payable', 'fin-04': 'payroll', 'fin-05': 'head of finance',
  'hrs-01': 'hiring', 'hrs-02': 'benefits', 'hrs-03': 'training records', 'leg-01': 'contract review', 'leg-02': 'customs paperwork',
  'itd-01': 'help desk', 'itd-02': 'system administrator', 'itd-03': 'network administrator', 'exe-01': 'chief executive', 'exe-02': 'chief operating officer',
};
/** For labels: a laptop code with the person behind it, "FIN-03, accounts payable". */
export const who = (id: string) => (ROLES[id] ? `${name(id)}, ${ROLES[id]}` : the(id));
/** The same in the middle of a sentence, with the closing comma: "FIN-03, accounts payable,". */
export const whoIn = (id: string) => (ROLES[id] ? `${who(id)},` : the(id));
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Machines the intruder can use right now. */
export const held = (s: State): string[] => [...s.infected.keys()].filter((id) => s.status[id] === 'compromised' && commandable(s, id));
/** Blocking the outside cuts the strings to everything except the cloud, which has its own door to the internet. */
export const commandable = (s: State, id: string) => !s.outsideBlocked || host(id).segment === 'cloud';
/** Machines with the intruder still inside and connected, reachable or not. */
export const alive = (s: State): string[] => [...s.infected.keys()].filter((id) => s.status[id] === 'compromised');

export interface EventInit {
  title: string; detail: string; lesson?: LessonId; from?: string; to?: string; by?: DefenseId; effects?: Effect[]; seen?: boolean;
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
    ...(t ? { technique: t } : {}), ...(e.from ? { from: e.from } : {}), ...(e.to ? { to: e.to } : {}), ...(e.by ? { by: e.by } : {}),
    effects, side, seen,
  });
}

/** Remembers something worth talking about at the end. A tag keeps only the first of its kind. */
export function moment(s: State, m: Omit<Moment, 'minute'> & { minute?: number }): void {
  if (m.tag && s.moments.some((x) => x.tag === m.tag)) return;
  s.moments.push({ minute: s.minute, ...m });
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
  spare: { name: 'An account you made yourself', opens: 'The VPN gateway' },
};
