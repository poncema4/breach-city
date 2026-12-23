import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/game/game';
import { SCENARIOS as ALL } from '../../src/game/scenarios';
import type { ScenarioId } from '../../src/game/types';

/** A promise to beginners: whoever follows the hints as defender in guided play never loses. */

const HINT_SEEDS = 60;

/** Split over several test files, so they run side by side. */
export function hintSuite(ids: ScenarioId[]): void {
const SCENARIOS = ALL.filter((s) => ids.includes(s.id));
describe(`the defender hints`, () => {
  for (const s of SCENARIOS) it(`${s.id}: following the hints in guided play never loses`, () => {
    const lost: string[] = []; let top = 0;
    // Screens let time run in small or larger steps, and the promise holds for both.
    for (const step of [1, 4]) for (let seed = 1; seed <= HINT_SEEDS; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed }), searched = new Map<string, number>();
      for (let n = 0; n < 2000; n++) {
        const v = g.view(), move = v.hint?.move;
        if (v.phase === 'over') break;
        if (!move) { g.advance(step); continue; }
        // A machine that was just searched is not worth searching again at once.
        if (move.startsWith('look:') || move.startsWith('reset:')) { expect(v.minute - (searched.get(move) ?? -999), `${s.id} ${seed} repeats ${move}`).toBeGreaterThanOrEqual(60); }
        g.play(move); searched.set(move, g.view().minute);
      }
      const e = g.view().ending;
      if (e?.winner !== 'defender') lost.push(`seed ${seed}, step ${step}: ${e?.title ?? 'never ended'}`);
      if (e?.grade === 'S') top++;
    }
    expect(lost).toEqual([]);
    expect(top / (HINT_SEEDS * 2), 'top marks take more than hints').toBeLessThan(0.5);
  }, 90_000);
});
}
