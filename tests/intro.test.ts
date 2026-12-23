import { describe, expect, it } from 'vitest';
import { createGame, SCENARIOS } from '../src/game';
import { HOST_BY_ID } from '../src/sim/world';
import { OPENINGS } from '../src/ui/intro';

const fair = (t: string) => { expect(t.length).toBeGreaterThan(8); expect(t.length).toBeLessThanOrEqual(190); expect(t).not.toMatch(/[—;]/); };
describe('the opening of every story', () => {
  for (const s of SCENARIOS) it(s.title, () => {
    const o = OPENINGS[s.id]; expect(HOST_BY_ID.has(o.want)).toBe(true); expect(HOST_BY_ID.has(o.start)).toBe(true); fair(o.wantText); fair(o.startText);
    for (const side of ['attacker', 'defender'] as const) for (let seed = 1; seed <= 12; seed++) {
      const v = createGame({ scenario: s.id, side, difficulty: 'guided', seed: seed * 7919 }).view(); expect(HOST_BY_ID.has(v.want)).toBe(true); expect(HOST_BY_ID.has(v.start)).toBe(true);
      expect(v.plan.steps).toHaveLength(4); expect(v.plan.done).toBe(0); fair(v.task.text); if (v.today.text) fair(v.today.text);
    }
  });
  it('somebody who is new gets the classic task, and nobody gets the same task twice in a row', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as const) {
      expect(createGame({ scenario: s.id, side, difficulty: 'guided', seed: 3, task: 'classic' }).view().task.id).toBe('classic');
      let last = 'classic'; for (let seed = 1; seed <= 10; seed++) { const id = createGame({ scenario: s.id, side, difficulty: 'guided', seed, avoid: last }).view().task.id; expect(id, `${s.id} ${side}`).not.toBe(last); last = id; }
    }
  });
  it('the plan never runs backwards for an attacker, and a won game has every step done', () => {
    for (const s of SCENARIOS) for (const seed of [11, 12]) {
      const g = createGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }); let most = 0;
      for (let k = 0; k < 90 && g.view().phase !== 'over'; k++) { const v = g.view(), m = g.moves().find((x) => x.id === v.hint?.move && !x.locked) ?? g.moves().find((x) => !x.locked)!; g.play(m.id, { skill: 0.9 }); const now = g.view().plan.done; expect(now, `${s.id} step`).toBeGreaterThanOrEqual(most); most = now; }
      if (g.view().ending?.winner === 'attacker') expect(most, s.id).toBe(4);
    }
  });
});
