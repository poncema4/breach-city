import { describe, expect, it } from 'vitest';
import { playAttack, playDefense } from '../../src/game/bots';
import { newGame } from '../../src/game/game';
import { SCENARIOS } from '../../src/game/scenarios';
import type { Difficulty, Game, GameEvent, ScenarioId, Side } from '../../src/game/types';

/** The promise of the tools: your hands matter, for both sides, in every story. */

const WORTH = { S: 5, A: 4, B: 3, C: 2, D: 1 };
export const TALK = /^(phone-call|fake-face|ask-assistant)$/;
/** A clumsy caller gets hung up on every other time and just about gets through the rest. The other tools have no such cliff. */
export const withHands = (g: Game, skill: number, look: (e: GameEvent[]) => void = () => {}): Game => { let calls = 0; return { ...g, play: (id) => { const talk = TALK.test(g.moves().find((m) => m.id === id)?.family ?? ''), e = g.play(id, { skill: talk && skill <= 0.4 && calls++ % 2 ? 0.45 : skill }); look(e); return e; } }; };
export function measure(scenario: ScenarioId, side: Side, difficulty: Difficulty, skill: number, seeds: number) {
  let wins = 0, grade = 0, top = 0;
  for (let seed = 0; seed < seeds; seed++) {
    const g = newGame({ scenario, side, difficulty, seed }), hands = withHands(g, skill);
    if (side === 'attacker') playAttack(hands); else playDefense(hands);
    const e = g.view().ending!; if (e.winner === side) wins++; if (e.grade === 'S') top++; grade += WORTH[e.grade];
  }
  return { wins: wins / seeds * 100, grade: grade / seeds, top };
}

/** Split over several test files, so they run side by side. */
export const handsMatter = (side: Side, ids: ScenarioId[]) => describe('your hands matter', () => {
  for (const s of SCENARIOS.filter((x) => ids.includes(x.id))) it(`${s.id}: better work wins more often as ${side}, and earns better grades`, () => {
    const steps: number[] = [];
    for (const level of ['standard', 'expert'] as Difficulty[]) {
      const [clumsy, plain, clean] = [0.3, 0.5, 0.9].map((k) => measure(s.id, side, level, k, 50)), where = `${s.id} ${side} ${level}: ${[clumsy, plain, clean].map((x) => Math.round(x.wins)).join(' / ')}`;
      steps.push(plain.wins - clumsy.wins);
      expect(clean.wins, where).toBeGreaterThanOrEqual(clumsy.wins + 8);
      expect(clean.wins, where).toBeGreaterThanOrEqual(Math.min(100, plain.wins + (level === 'expert' && side === 'defender' ? 10 : 2)));
      expect(clean.grade, where).toBeGreaterThan(plain.grade); expect(clean.grade, where).toBeGreaterThan(clumsy.grade);
    }
    // The lower step is the smaller one, and fifty games are noisy, so both levels count together.
    expect((steps[0] + steps[1]) / 2, `${s.id} ${side}: from clumsy to ordinary`).toBeGreaterThan(0);
  });
});

