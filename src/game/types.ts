import type { DefenseId, HostStatus, SimEvent } from '../sim/types';

/**
 * The rules of play, shared by the engine, the city and the screens.
 * Both sides use one engine: the player moves for one side and the computer moves for the other.
 */

export type Side = 'attacker' | 'defender';
export type ScenarioId = 'invoice' | 'forgotten-login' | 'trusted-update' | 'helpful-assistant';
export type Difficulty = 'guided' | 'standard' | 'expert';

export interface Scenario {
  id: ScenarioId;
  title: string;
  /** One sentence that makes you want to play it. */
  hook: string;
  briefing: Record<Side, string>;
  goal: Record<Side, string>;
  /** Id of the real breach in src/content that this one is modelled on. */
  realCase: string;
  /** Where the attack comes in. */
  entry: string;
  /** Machines the attacker is ultimately after. */
  targets: string[];
}

/** One thing a side can do right now. */
export interface Move {
  /** Stable while the state does not change, for example "dump-secrets:fin-03". */
  id: string;
  side: Side;
  /** Groups moves in the interface. */
  group: 'get-in' | 'look-around' | 'steal' | 'spread' | 'hide' | 'finish' | 'investigate' | 'contain' | 'recover' | 'prepare' | 'wait';
  label: string;
  /** What it does and why you would, in one or two plain sentences. */
  why: string;
  /** Lesson to open for more: a technique or control id in src/content. */
  lesson?: string;
  from?: string;
  to?: string;
  minutes: number;
  /** Attacker only: how likely it is to be noticed. 0 silent, 3 loud. */
  noise?: 0 | 1 | 2 | 3;
  /** Defender only: how much normal work this interrupts. 0 none, 3 a lot. */
  disruption?: 0 | 1 | 2 | 3;
  /** Prepare phase only: what it costs from the budget. */
  cost?: number;
  /** Set when the move is shown but cannot be used yet, with the reason. */
  locked?: string;
}

export interface Alert {
  id: string;
  minute: number;
  host: string;
  title: string;
  /** What the tool saw, written the way a real alert reads, then translated. */
  raw: string;
  plain: string;
  severity: 'low' | 'medium' | 'high';
  state: 'new' | 'confirmed' | 'false-alarm' | 'closed';
  /** What the investigation found. Empty until investigated. */
  finding?: string;
}

/** What a player may know about a machine. Never contains the truth when the player should not have it. */
export interface HostView {
  id: string;
  /** Attacker: discovered yet. Defender: always true. */
  known: boolean;
  status: HostStatus | 'suspicious';
  /** Attacker only. */
  access: 'none' | 'user' | 'admin';
  facts: { label: string; value: string; good?: boolean }[];
}

export interface GameEvent extends SimEvent {
  side: Side;
  /** False when it happened out of the player's sight. Shown in the debrief replay. */
  seen: boolean;
}

export interface TurningPoint {
  minute: number;
  title: string;
  /** What happened, and what would have changed it. */
  lesson: string;
  /** Technique or control id in src/content. */
  learn: string;
  good: boolean;
}

export interface Ending {
  winner: Side;
  title: string;
  summary: string;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  machinesLost: number;
  dataStolen: boolean;
  recoverable: boolean;
  /** Percent of normal work that kept running. */
  uptime: number;
  turningPoints: TurningPoint[];
}

export interface GameView {
  scenario: Scenario;
  side: Side;
  difficulty: Difficulty;
  phase: 'prepare' | 'live' | 'over';
  minute: number;
  hosts: Record<string, HostView>;
  defenses: DefenseId[];
  /** Attacker: stolen logins, in plain words. */
  keys: { id: string; name: string; opens: string }[];
  /** Attacker: 0..100, how close the security team is. Reaching 100 ends it. */
  heat: number;
  alerts: Alert[];
  /** Defender, prepare phase. */
  budget: number;
  uptime: number;
  /** Attacker only: what is left to do. */
  goals?: { id: string; text: string; done: boolean }[];
  /** Attacker only: minutes until the attack is certain to be found. */
  timeLeft?: number;
  /** Which connections are open right now. False means raised, stopped or blocked. */
  links?: { bridge: boolean; cables: boolean; outside: boolean };
  /** A nudge for guided play. */
  hint?: { text: string; move?: string };
  ending?: Ending;
}

export interface Game {
  view(): GameView;
  moves(): Move[];
  /** Plays a move for the player. Time passes and the other side acts. Returns only what is new, in order. */
  play(moveId: string): GameEvent[];
  /** Lets time pass (defender mode runs in real time). */
  advance(minutes: number): GameEvent[];
  /** Everything that happened, including what the player could not see. For the debrief. */
  history(): GameEvent[];
}

export type CreateGame = (options: { scenario: ScenarioId; side: Side; difficulty: Difficulty; seed: number }) => Game;
