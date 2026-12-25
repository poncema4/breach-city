import type { DefenseId, HostStatus } from '../sim/types';
import type { AlertKind } from './alerts';
import type { LessonId } from './lessons';
import type { Act, KeyId, State, TrueAlert } from './state';
import type { GameView, Move, ScenarioId, Show } from './types';

/**
 * Some attacks do not hop from laptop to laptop. They are told as a set of steps with their own rules,
 * and one small interpreter (steps.ts) plays them for the player and for the computer alike.
 *
 * In titles and details {They}, {they}, {them} and {their} become "you" for an attacker who is playing.
 */

/** What is said about a step before and after somebody picks it. */
export interface Words {
  /** The question when this is the best next step. */
  ask: string;
  /** One sentence of help. */
  hint: string;
  good: string[];
  weak: string[];
  /** Fits after "because". */
  because: string;
}

export interface Wall {
  by: DefenseId;
  /** The wall only stands while this is true. */
  when?: (s: State) => boolean;
  title: string;
  detail: string;
  /** Shown on the locked move once the attacker knows about it. */
  known: string;
  alert?: AlertKind;
  at?: string;
}

export interface Step {
  id: string;
  group: Move['group'];
  label: string;
  why: string;
  lesson: LessonId;
  minutes: number;
  noise: 0 | 1 | 2 | 3;
  from?: string;
  to?: string;
  /** Machines of which one must be held. The first held one is where the step starts from. */
  at?: string[];
  /** Unset means always. For steps that only make sense once a wall is known. */
  shown?: (s: State) => boolean;
  /** Facts without which the step does not appear at all. */
  after?: string[];
  /** Facts without which it is shown but locked, and what to say then. */
  needs?: [fact: string, reason: string][];
  /** It disappears once one of these is true. */
  until?: string[];
  /** How often it can be tried. */
  tries?: number;
  /** Counts as a new way in for the computer attacker. */
  entry?: boolean;
  family: string;
  walls?: Wall[];
  /** A measure everybody can see that closes this step for now, and what to say then. */
  closed?: (s: State) => string | undefined;
  /** Chance of success, and what a failure looks like. */
  odds?: (s: State) => number;
  miss?: { title: string; detail: string; alert?: AlertKind; at?: string };
  begin?: { title: string; detail: string; from?: string; to?: string; show?: Show; alert?: [AlertKind, string] };
  title: string;
  detail: string;
  /** Facts that become true. The first one tells that the step is done. */
  gives: string[];
  host?: [string, 'user' | 'admin'];
  keys?: KeyId[];
  maps?: string[];
  effects?: (s: State) => { host: string; status: HostStatus }[];
  show?: Show;
  outcome?: 'success' | 'info';
  heat?: number;
  alert?: { kind: AlertKind; at: string };
  /** What would have made it harder, for the debrief. */
  missing?: { by: DefenseId; title: string; what: string; weight: number };
  /** Where in a room it happens. */
  spot?: [string, string];
  /** How much a careful attacker wants it, from what a player can see. */
  want: number | ((v: GameView) => number);
  words: Words;
}

/** Something only this story lets the defender do. */
export interface Care {
  id: string;
  family: string;
  group: Move['group'];
  label: string;
  why: string;
  lesson: LessonId;
  minutes: number;
  disruption: 0 | 1 | 2 | 3;
  to?: string;
  shown: (s: State) => boolean;
  locked?: (s: State) => string | undefined;
  run: (s: State, say: (title: string, detail: string, show?: Show) => void) => void;
  spot?: [string, string];
  want: (v: GameView) => number;
  words: Words;
}

export interface Story {
  id: ScenarioId;
  /** Whether the ordinary moves between machines are part of it. */
  classic: boolean;
  steps: Step[];
  cares: Care[];
  /** Whether the attacker still has something going, when that is not a machine. */
  foothold?: (s: State) => boolean;
  /** Which of the usual defender moves make sense here. Unset means all of them. */
  tools?: string[];
  /** The machines and people this story is about. Unset means everyone. */
  cast?: string[];
  /** Facts that end when a login is reset or a machine is rebuilt. */
  tied?: { reset?: Record<string, string[]>; rebuilt?: Record<string, string[]> };
  /** What an attacker is told when one of those is gone. */
  losses?: Record<string, { title: string; text: string }>;
  /** What an alert about a person or an account turns out to be. */
  verdict?: (s: State, a: TrueAlert) => { finding: string; said?: string; /** The machine that has to be dealt with, when it is not the one in the alert. */ about?: string; /** What to call the trouble, when it is not a machine. */ name?: string; /** The defender move that ends it. */ cure?: string; then?: () => void } | undefined;
  /** Somebody who cannot pick up right now, and what is heard instead. */
  absent?: (s: State, host: string) => { title: string; detail: string; fact: string } | undefined;
  /** Who to ask about which alerts: the person whose name was used. */
  ring?: { move: string; kinds: AlertKind[]; /** The player knows that nobody would pick up right now. */ off?: (s: State) => boolean };
  falseAlarms?: [AlertKind, string[]][];
  /** Defender: something that is proven by now. It gets a place on the list with its cure, also when no alarm had rung for it. */
  proven?: (s: State) => { kind: AlertKind; host: string; finding: string; cure: string } | undefined;
  /** Where the account shows up that can be stolen here. While a stranger uses it, no news from there is harmless. */
  stolen?: string[];
  /** The defender keeps the only way shut for now. An attacker waits for it to open, and does not go home. */
  held?: (s: State) => boolean;
  /** Keeping it shut is the right thing to do for now, so nobody is told to open again. */
  advised?: (s: State) => boolean;
  /** Closes alerts whose trouble has ended, and keeps the words of the others up to date. Called once a minute and after every defender job. */
  settle?: (s: State) => void;
  /** Defender, after a loss: something real that nobody noticed, and what would have shown it during the day. */
  overlooked?: (s: State) => { minute: number; title: string; learn: LessonId; lesson: string } | undefined;
  /** Why waiting is the dangerous choice right now, when it is. */
  waiting?: (s: State) => string | undefined;
  /** Attacker: why the assignment can never be finished any more, when that is so. The game ends then, because nobody should wait for a door that stays shut. */
  dead?: (s: State) => string | undefined;
  /** Works out facts that follow from others. Called after every step. */
  update?: (s: State) => void;
  /** Things that happen by themselves. Called once a minute. */
  tick?: (s: State) => void;
  /** Share of work stopped by this story's own measures. */
  outage?: (s: State) => number;
  /** 0 to 100, how bad it was for the company beyond the machines. */
  harm?: (s: State) => number;
  /** The facts of the report, true for every way it can end. `work` is the percent of work that kept running, `lost` the machines. */
  report?: (s: State, work: number, lost: number) => { value: string; label: string }[];
  ending?: (s: State, won: boolean, reason: string) => { title: string; summary: string } | undefined;
  meters?: (s: State, attacker: boolean) => NonNullable<GameView['meters']>;
  /** Names the shop, in the order a careful defender would buy. */
  shop: DefenseId[];
  buys: { id: DefenseId; text: string; because: string }[];
  fits: DefenseId[];
}

export type StepAct = Act & { step?: Step; care?: Care };
