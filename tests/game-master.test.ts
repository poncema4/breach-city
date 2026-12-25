import { expect, it } from 'vitest';
import { BUY_ORDER, defendScore, resting, stillOpen } from '../src/game/bots';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game } from '../src/game/types';

/** Whoever understands everything and works cleanly wins almost always, and the best grade is within reach in every story. */
function master(g: Game): void {
  for (const d of BUY_ORDER[g.view().scenario.id]) { const m = g.moves().find((x) => x.id === `buy:${d}`); if (m && !m.locked) g.play(m.id); }
  g.play(START);
  const last = new Map<string, number>();
  for (let n = 0; n < 600 && g.view().phase !== 'over'; n++) {
    const v = g.view(), top = g.moves().filter((m) => !m.locked && !resting(v, m.id, last.get(m.id))).map((m) => ({ m, score: defendScore(m, v) })).sort((a, b) => b.score - a.score)[0];
    if (!top || top.score < 85) { g.advance(5); continue; }
    if (!stillOpen(g.play(top.m.id, { skill: 1 }))) last.set(top.m.id, v.minute);
  }
}

it('a master wins on Standard and can earn an S everywhere', () => {
  let won = 0, played = 0; const never: string[] = [];
  for (const s of SCENARIOS) {
    let best = 0;
    for (let seed = 0; seed < 20; seed++) { const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'standard', seed }); master(g); const e = g.view().ending!; played++; if (e.winner === 'defender') { won++; if (e.grade === 'S') best++; } }
    if (best < 3) never.push(`${s.id}: ${best} of 20`);
  }
  expect(won / played).toBeGreaterThan(0.9); expect(never).toEqual([]);
}, 200000);
