import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game/game';
import { daysOf, startOf } from '../src/game/day';
import { READY } from '../src/game/ready';
import { SCENARIOS } from '../src/game/scenarios';
import { attackScore, best } from '../src/game/bots';
import { tasksOf } from '../src/game/tasks';
import type { Difficulty, Side } from '../src/game/types';

/** Only what is in the table gets dealt, whatever the seed and whatever a screen asks for. */
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'], SIDES: Side[] = ['attacker', 'defender'];
const each = (run: (scenario: (typeof SCENARIOS)[number]['id'], side: Side, difficulty: Difficulty) => void) => { for (const s of SCENARIOS) for (const side of SIDES) for (const level of LEVELS) run(s.id, side, level); };

describe('what may be dealt', () => {
  it('names only things that exist, and always has the classic game', () => {
    each((id, side, level) => {
      const r = READY[id][side][level], where = `${id} ${side} ${level}`;
      if (r.tasks !== 'all') { expect(r.tasks, where).toContain('classic'); for (const t of r.tasks) expect(tasksOf(id, side).map((x) => x.id), where).toContain(t); }
      if (r.days !== 'all') for (const d of r.days) expect(daysOf(id).map((x) => x.id), where).toContain(d);
    });
  });
  it('is respected for every seed, every wish and every leftover from the last game', () => {
    each((id, side, difficulty) => {
      const r = READY[id][side][difficulty], tasks = r.tasks === 'all' ? tasksOf(id, side).map((t) => t.id) : r.tasks, days = r.days === 'all' ? daysOf(id).map((d) => d.id) : r.days.length ? r.days : ['ordinary'];
      const gotTasks = new Set<string>(), gotDays = new Set<string>();
      for (let seed = 0; seed < 60; seed++) {
        const v = createGame({ scenario: id, side, difficulty, seed }).view(), where = `${id} ${side} ${difficulty} ${seed}`;
        expect(tasks, where).toContain(v.task.id); expect(days, where).toContain(v.today.id); gotTasks.add(v.task.id); gotDays.add(v.today.id);
        expect(v.start, where).toBe(startOf(id, seed, side, difficulty).host);
        if (seed < 6) for (const t of tasksOf(id, side)) {
          const wish = createGame({ scenario: id, side, difficulty, seed, task: t.id }).view().task.id, next = createGame({ scenario: id, side, difficulty, seed, avoid: t.id }).view().task.id;
          expect(tasks, where).toContain(wish); expect(tasks, where).toContain(next);
          if (tasks.length > 1) expect(next, where).not.toBe(t.id); else expect(next, where).toBe('classic');
        }
      }
      expect(gotTasks.size).toBe(tasks.length); expect(gotDays.size).toBe(days.length);
    });
  });
  it('has no surprise where none may come', () => {
    each((id, side, difficulty) => {
      if (side === 'defender' || READY[id][side][difficulty].surprises) return;
      const g = createGame({ scenario: id, side, difficulty, seed: 4 });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) { const v = g.view(); expect(v.now, id).toBeUndefined(); g.play(best(g.moves(), (m) => attackScore(m, v)).move!.id); }
    });
  });
});

describe('the plan', () => {
  it('starts at nothing, never runs backwards, and is complete after a win', () => {
    for (const s of SCENARIOS) for (const difficulty of ['guided', 'standard'] as Difficulty[]) for (let seed = 0; seed < 14; seed++) {
      const g = createGame({ scenario: s.id, side: 'attacker', difficulty, seed }), where = `${s.id} ${difficulty} ${seed}`; let was = g.view().plan.done;
      expect(was, where).toBe(0);
      for (let n = 0; n < 200 && g.view().phase !== 'over'; n++) { const v = g.view(); g.play(best(g.moves(), (m) => attackScore(m, v)).move!.id); const now = g.view().plan.done; expect(now, where).toBeGreaterThanOrEqual(was); was = now; }
      if (g.view().ending!.winner === 'attacker') expect(was, where).toBe(4); else expect(was, where).toBeLessThan(4);
    }
  });
});
