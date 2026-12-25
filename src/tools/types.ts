import type { Difficulty, GameView, Move, Side } from '../game/types';
import type { Host } from '../sim/types';

/**
 * Hands-on work. A move is not a button here: the player picks a tool, points it at a building, and does the job.
 * How well they do it decides how loud or slow the move is. The rules engine still decides what is possible.
 */
/**
 * What there really is to find in this job, straight from the rules. The tool shows exactly this, so what the hands uncover
 * and what the game says afterwards always agree. Asked for when the tool opens, never before.
 */
export interface Evidence {
  /** What kind of trace it is about. */
  kind: 'login' | 'proof' | 'traffic' | 'blocked' | 'program' | 'mail' | 'files' | 'payment' | 'port' | 'web' | 'account' | 'search' | 'call' | 'other';
  /** Machine and person it is about, in the words the player sees. */
  where: string; who?: string;
  /** Real lines: who did what and when, what is usual for them, and whether it breaks the habit. */
  lines: { at?: string; who?: string; what: string; usual?: string; odd?: boolean; /** Why an odd line is harmless after all, or what gives it away. Shown when the work is done. */ because?: string; /** Odd with a plain reason, on a machine where somebody was found as well. */ plain?: boolean }[];
  /** The alert was harmless, and an intruder was found beside it. */
  beside?: boolean;
  /** For letters and messages. */
  letter?: { from: string; reallyFrom: string; asks: string; link?: string; leadsTo?: string; file?: string; fileIs?: string };
  /** It was no mere attempt: somebody was here, and is not any more. */
  over?: boolean;
  /** What a careful look leads to. The engine will say the same in its own words. */
  leads: 'intruder' | 'harmless' | 'unclear' | /** A real attempt that got nowhere. Nobody is inside because of it. */ 'tried';
  /** Word for word what the game will write in the log for work of 0.5 or better. */
  says?: string;
}
/** What is true about a person for the whole story. The same in every tool, every time. */
export interface Habits { name: string; starts: string; alone: string; busy: string; hurry: 'today' | 'hour' | 'none'; trusts: string; waitsFor: string; mood: { warm: number; quick: number } }

export interface ToolJob {
  move: Move; side: Side; level: Difficulty; view: GameView;
  /** The machine the tool is pointed at, and the one it is used from. Missing for the outside world. */
  to?: Host; from?: Host;
  /** Name a player would use, for example "Nadia, FIN-03" or "File server". */
  toName: string; fromName: string;
  evidence?: Evidence; habits?: Habits;
  /** Same seed, same puzzle. */
  seed: number;
  /** The visitor asked for less movement. */
  calm: boolean;
  /** Opens a lesson from the field guide. */
  learn(id: string): void;
  sound: { tap(): void; good(): void; bad(): void };
}
export interface ToolResult {
  /** 0 clumsy, 0.5 ordinary, 1 clean work. */
  skill: number;
  /** One plain sentence on what went well or badly, and why that matters in real life. */
  note: string;
  /** The names of what was taken by hand, when the tool shows them one by one. The game gives exactly these. */
  took?: string[];
}
export interface Tool {
  id: string;
  /** Short name on the tool belt, for example "Scanner". */
  name: string;
  /** What it does, in one sentence. */
  what: string;
  side: Side;
  /** Path of a 20 x 20 line icon. */
  icon: string;
  /** Does this tool do this move? */
  fits(m: Move): boolean;
  /** Builds the work inside `stage` and calls done once. Returns how to clean up when the player leaves early. */
  open(job: ToolJob, stage: HTMLElement, done: (r: ToolResult) => void): { stop(): void };
}
