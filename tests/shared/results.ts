import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/game/game';
import type { GameEvent, GameView, Move, ScenarioId, Side } from '../../src/game/types';

/** What a beginner gets out of a guided game, by how well the hands work and whether the advice is followed. */

const SEEDS = 14, WORTH = { S: 5, A: 4, B: 3, C: 2, D: 1 };
type Turn = { id: string; was: GameView; move: Move; events: GameEvent[]; first: boolean };
export function guided(scenario: ScenarioId, side: Side, seed: number, skill: number, listen: boolean, look: (t: Turn) => void = () => {}) {
  const g = newGame({ scenario, side, difficulty: 'guided', seed }); let peak = 0, first = true;
  for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) {
    const was = g.view(), h = was.hint!; peak = Math.max(peak, was.heat); let id = h.move;
    if (!listen && h.choices) { const c = h.choices.filter((x) => x !== h.move); id = c[(n + seed) % c.length]; }
    if (!id) { g.advance(4); continue; }
    const move = g.moves().find((m) => m.id === id)!, events = g.play(id, { skill }); look({ id, was, move, events, first }); first = false;
  }
  const e = g.view().ending!; return { won: e.winner === side, grade: e.grade, peak };
}
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

export const results = (ids: ScenarioId[]) => describe('results that count', () => {
  for (const id of ids) for (const side of ['attacker', 'defender'] as Side[]) it(`${id} as ${side}`, () => {
    const all = (skill: number, listen: boolean) => Array.from({ length: SEEDS }, (_, seed) => guided(id, side, seed, skill, listen)), share = (xs: { won: boolean }[]) => xs.filter((x) => x.won).length / xs.length;
    const plain = all(0.5, true), clean = all(0.9, true), wild = all(0.2, false);
    expect(share(plain), 'ordinary work and good advice').toBeGreaterThanOrEqual(0.9);
    expect(share(wild), 'clumsy work without advice').toBeLessThanOrEqual(0.5);
    const grades = (xs: typeof plain) => xs.filter((x) => x.won).map((x) => WORTH[x.grade]);
    expect(middle(grades(plain)), `ordinary work: ${plain.map((x) => x.grade).join('')}`).toBe(3);
    expect(middle(grades(clean)), `clean work: ${clean.map((x) => x.grade).join('')}`).toBeGreaterThanOrEqual(4);
    expect(plain.some((x) => x.grade === 'S'), 'ordinary hands never get the best grade').toBe(false);
    if (side === 'attacker') { expect(middle(plain.map((x) => x.peak))).toBeGreaterThanOrEqual(28); expect(middle(plain.map((x) => x.peak))).toBeLessThanOrEqual(70); }
  }, 100_000);
});
