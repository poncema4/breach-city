import { newGame } from '../../src/game/game';
import type { GameView, ScenarioId, Side } from '../../src/game/types';

/** Two games of the same story are not the same game. The same seed always is. */
export const SIDES: Side[] = ['attacker', 'defender'];
export const at = (scenario: ScenarioId, side: Side, seed: number, more: object = {}) => ({ scenario, side, difficulty: 'guided' as const, seed, ...more });
/** Follows the advice to the end. */
export function follow(scenario: ScenarioId, side: Side, seed: number, more: object = {}, day?: string) {
  const g = newGame(at(scenario, side, seed, more), day ? { day } : {}), path: string[] = [], done: number[] = [], heat: number[] = [], now = new Map<string, GameView['now']>();
  for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) { const v = g.view(); if (v.now) now.set(v.now.id, v.now); done.push(v.plan.done); heat.push(v.heat); if (v.hint!.move) { path.push(v.hint!.move); g.play(v.hint!.move); } else g.advance(4); }
  const v = g.view(); done.push(v.plan.done);
  return { path, v, done, heat, now, history: g.history() };
}
export const PLAIN = /[\u2013\u2014;!]|undefined|\{|\bthe the\b| {2}/;
