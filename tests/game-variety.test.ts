import { describe, expect, it } from 'vitest';
import { createGame, newGame } from '../src/game/game';
import { DAYS, daysOf, startOf } from '../src/game/day';
import { SCENARIOS } from '../src/game/scenarios';
import { Words } from '../src/game/words';
import { HOSTS } from '../src/sim/world';
import type { ScenarioId } from '../src/game/types';
import { at, follow, PLAIN, SIDES } from './shared/variety';

describe('no two games are the same', () => {
  it('differs in the way in, in the first step and in the situation', () => {
    for (const s of SCENARIOS) {
      const runs = Array.from({ length: 8 }, (_, seed) => follow(s.id, 'attacker', seed));
      const paths = runs.map((r) => r.path.join('>'));
      expect(new Set(paths).size, `${s.id} paths`).toBeGreaterThanOrEqual(6);
      expect(new Set(runs.map((r) => r.path[0])).size, `${s.id} first moves`).toBeGreaterThanOrEqual(s.id === 'helpful-assistant' ? 2 : 3); // Half of its days wait for the balance decision, see ready.ts.
      expect(new Set(runs.map((r, i) => r.v.today.id + paths[i])).size, s.id).toBe(8);
      expect(new Set(runs.map((r) => r.v.ending!.summary)).size, `${s.id} endings`).toBeGreaterThanOrEqual(3);
    }
  });
  it('has the same surprises, day and task for the same seed', () => {
    for (const s of SCENARIOS) for (const side of SIDES) {
      const a = follow(s.id, side, 5), b = follow(s.id, side, 5);
      expect(JSON.stringify([a.history, a.v])).toBe(JSON.stringify([b.history, b.v]));
    }
  });
  it('survives strange seeds and names it no longer knows', () => {
    for (const s of SCENARIOS) for (const side of SIDES) for (const seed of [-3, 0, 2 ** 40, 1.5]) {
      const v = createGame(at(s.id, side, seed, { task: 'gone', avoid: 'gone' })).view();
      expect(v.task.title && v.today.title && v.plan.steps.length === 4).toBeTruthy();
    }
  });
});

describe('the situation of the day', () => {
  it('has at least ten, and at least six for each story', () => { expect(DAYS.length).toBeGreaterThanOrEqual(10); for (const s of SCENARIOS) expect(daysOf(s.id).length, s.id).toBeGreaterThanOrEqual(6); });
  it('is told at the start and in the first advice', () => {
    for (const s of SCENARIOS) for (const side of SIDES) for (const d of daysOf(s.id)) {
      const v = newGame(at(s.id, side, 1), { day: d.id }).view();
      expect(v.today).toEqual({ id: d.id, title: d.title, text: d.text });
      // Hard words in it get a few plain ones, so the comparison leaves the explained part out.
      const tip = new Words().explain(d.tip[side === 'attacker' ? 0 : 1], false);
      expect(v.hint!.text.startsWith(tip), `${s.id} ${d.id}`).toBe(true);
      expect(HOSTS.some((h) => h.id === v.start)).toBe(true); expect(HOSTS.some((h) => h.id === v.want)).toBe(true);
    }
  });
  it('changes how a game goes, for both sides', () => {
    // Each day is held against all the others in the same story, with the same seeds and the same task.
    for (const s of ['invoice', 'cold-port', 'unlocked-window'] as ScenarioId[]) for (const side of SIDES) {
      const seen = new Map<string, string>();
      for (const d of daysOf(s)) { const h = JSON.stringify((side === 'attacker' ? [3, 4, 5, 6] : [3]).map((seed) => { const r = follow(s, side, seed, { task: 'classic' }, d.id); return [r.history, r.heat]; })); expect(seen.get(h), `${s} ${side} ${d.id}`).toBeUndefined(); seen.set(h, d.id); }
    }
    expect(DAYS.filter((d) => !d.fits.some((x) => ['invoice', 'cold-port', 'unlocked-window'].includes(x)))).toEqual([]);
  }, 60000);
  it('starts the game where startOf says', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) expect(createGame(at(s.id, 'attacker', seed)).view().start).toBe(startOf(s.id, seed).host);
  });
});

describe('surprises', () => {
  it('happen in attack games, at different times, with something to say', () => {
    for (const s of SCENARIOS) {
      const seen = new Set<string>(); let games = 0;
      for (let seed = 0; seed < 8; seed++) { const { now } = follow(s.id, 'attacker', seed); if (now.size) games++; for (const [id, n] of now) { seen.add(id); expect(n!.tip && n!.title && n!.text).toBeTruthy(); expect(`${n!.tip}${n!.title}${n!.text}`).not.toMatch(PLAIN); } }
      expect(games, s.id).toBeGreaterThanOrEqual(5); expect(seen.size, s.id).toBeGreaterThanOrEqual(3);
    }
  });
});
