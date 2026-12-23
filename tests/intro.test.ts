import { describe, expect, it } from 'vitest';
import { createGame, SCENARIOS } from '../src/game';
import { HOST_BY_ID } from '../src/sim/world';
import { DEFENDER_PLAN, OPENINGS, planOf, progress } from '../src/ui/intro';

describe('the opening of every story', () => {
  for (const s of SCENARIOS) it(s.title, () => {
    const o = OPENINGS[s.id]; expect(HOST_BY_ID.has(o.want)).toBe(true); expect(HOST_BY_ID.has(o.start)).toBe(true);
    for (const t of [o.wantText, o.startText]) { expect(t.length).toBeLessThan(190); expect(t).not.toMatch(/[—;]/); }
    for (const side of ['attacker', 'defender'] as const) {
      expect(planOf(s.id, side)).toHaveLength(4); const v = createGame({ scenario: s.id, side, difficulty: 'guided', seed: 5 }).view(); expect(progress(v, side, 0)).toBe(0);
    }
  });
  it('the attacker moves along the plan and ends at the last step', () => {
    for (const s of SCENARIOS) {
      const g = createGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed: 11 }); let wins = 0, last = 0; const seen = new Set<number>();
      for (let k = 0; k < 80 && g.view().phase !== 'over'; k++) { const v = g.view(), m = g.moves().find((x) => x.id === v.hint?.move && !x.locked) ?? g.moves().find((x) => !x.locked)!; wins += g.play(m.id, { skill: 0.9 }).filter((e) => e.seen && e.outcome === 'success').length; last = progress(g.view(), 'attacker', wins); seen.add(last); }
      expect(seen.size, s.id).toBeGreaterThan(1); if (g.view().ending?.winner === 'attacker') expect(last, s.id).toBe(4);
    }
  });
  it('a defender starts by getting ready', () => { expect(DEFENDER_PLAN[0]).toBe('Spend your points'); });
});
