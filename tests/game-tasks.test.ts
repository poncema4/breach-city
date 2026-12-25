import { describe, expect, it } from 'vitest';
import { playBeginner } from './shared/beginner';
import { createGame, newGame } from '../src/game/game';
import { DAYS } from '../src/game/day';
import { SCENARIOS } from '../src/game/scenarios';
import { taskFor, tasksOf } from '../src/game/tasks';
import { playAttack, playDefense } from '../src/game/bots';
import { at, follow, PLAIN, SIDES } from './shared/variety';

describe('the assignment', () => {
  it('is three per story and side, each with its own goal or promise', () => {
    for (const s of SCENARIOS) for (const side of SIDES) {
      const all = tasksOf(s.id, side); expect(all.map((t) => t.id)).toContain('classic'); expect(all.length).toBe(3);
      const views = all.map((t) => createGame(at(s.id, side, 2, { task: t.id })).view());
      expect(new Set(views.map((v) => v.task.text)).size).toBe(3); expect(new Set(views.map((v) => v.plan.steps.join())).size).toBe(3);
      if (side === 'attacker') expect(new Set(views.map((v) => v.goals!.map((g) => g.text).join())).size, s.id).toBe(3);
      else expect(all.filter((t) => t.kept).length, s.id).toBe(2);
    }
  });
  it('takes a wish, avoids the last one, and reaches every task', () => {
    for (const s of SCENARIOS) for (const side of SIDES) {
      const got = new Set<string>();
      for (let seed = 0; seed < 30; seed++) {
        const first = taskFor(s.id, side, seed).id; got.add(first);
        expect(createGame(at(s.id, side, seed, { task: 'classic' })).view().task.id).toBe('classic');
        expect(createGame(at(s.id, side, seed, { avoid: first })).view().task.id).not.toBe(first);
      }
      expect(got.size, `${s.id} ${side}`).toBe(3);
    }
  });
  it('can be done by following the advice, and the plan ends with a win', () => {
    for (const s of SCENARIOS) for (const side of SIDES) for (const t of tasksOf(s.id, side)) {
      let wins = 0;
      for (let seed = 20; seed < 26; seed++) { const r = follow(s.id, side, seed, { task: t.id }); if (r.v.ending!.winner === side) { wins++; expect(r.done.at(-1), `${s.id} ${t.id}`).toBe(4); } else expect(r.done.at(-1)).toBeLessThan(4); }
      expect(wins, `${s.id} ${side} ${t.id}`).toBeGreaterThanOrEqual(4);
    }
  });
  it('ends in at least three clearly different ways', () => {
    for (const s of SCENARIOS) for (const side of SIDES) {
      const ways = new Set<string>(), titles = new Set<string>();
      for (const difficulty of ['guided', 'standard', 'expert'] as const) for (let seed = 0; seed < (s.id === 'help-desk-call' ? 24 : 12); seed++) { const g = newGame({ scenario: s.id, side, difficulty, seed }); if (side === 'attacker') playAttack(g); else if (seed % 2) playBeginner(g, seed); else playDefense(g); const e = g.view().ending!; ways.add(e.outcome!); titles.add(e.title); expect(e.title + e.summary).not.toMatch(PLAIN); }
      expect(ways.size, `${s.id} ${side}: ${[...ways]}`).toBeGreaterThanOrEqual(3); expect(titles.size, `${s.id} ${side}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('is written short and plain', () => {
    const lines = [...DAYS.flatMap((d) => [d.title, d.text, ...d.tip, d.after]), ...SCENARIOS.flatMap((s) => SIDES.flatMap((side) => tasksOf(s.id, side).flatMap((t) => [t.title, t.text, ...t.plan, ...(t.won ?? []), t.proud ?? '', t.sorry ?? ''])))];
    for (const l of lines) { expect(l.length, l).toBeLessThan(190); expect(l).not.toMatch(PLAIN); }
  });
});
