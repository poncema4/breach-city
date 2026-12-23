import type { Difficulty, GameView, Move, Side } from '../game/types';
import type { Host } from '../sim/types';

/**
 * Hands-on work. A move is not a button here: the player picks a tool, points it at a building, and does the job.
 * How well they do it decides how loud or slow the move is. The rules engine still decides what is possible.
 */
export interface ToolJob {
  move: Move; side: Side; level: Difficulty; view: GameView;
  /** The machine the tool is pointed at, and the one it is used from. Missing for the outside world. */
  to?: Host; from?: Host;
  /** Name a player would use, for example "Nadia, FIN-03" or "File server". */
  toName: string; fromName: string;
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
