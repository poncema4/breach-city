import { describe, expect, it } from 'vitest';
import { route } from '../src/city/layout';
import { playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Game } from '../src/game/types';

/** Bots play the defender through the public interface only. */

const SEEDS = 40, HINT_SEEDS = 24;
const roads = new Map<string, number>();
/** Steps on the road between two places. Throws when there is no road. */
const road = (a: string, b: string) => { const k = `${a}>${b}`; if (!roads.has(k)) roads.set(k, route(a, b).points.length); return roads.get(k)!; };
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
const RANGE: Record<Difficulty, [number, number]> = { guided: [85, 100], standard: [55, 85], expert: [30, 65] };
const watch = (g: Game) => { let n = 0; for (; n < 200 && g.view().phase !== 'over'; n++) g.advance(20); return n; };

describe('playing the defender', () => {
  const table: string[] = [];
  for (const s of SCENARIOS) it(`${s.id}: good play wins, watching loses, panic loses`, () => {
    for (const difficulty of LEVELS) {
      let good = 0, idle = 0, shopper = 0, panic = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const at = { scenario: s.id, side: 'defender', difficulty, seed } as const, label = `${s.id} ${difficulty} ${seed}`;
        const g = newGame(at);
        expect(playDefense(g), label).toBeLessThan(500);
        const v = g.view(), h = g.history();
        expect(v.phase, label).toBe('over');
        expect(v.ending!.turningPoints.length, label).toBeGreaterThanOrEqual(3);
        expect(v.ending!.turningPoints.length, label).toBeLessThanOrEqual(6);
        for (const e of h) {
          if (e.from && e.to) expect(road(e.from, e.to)).toBeGreaterThan(0);
          if (e.outcome === 'blocked') expect(e.by, `${label} ${e.title}`).toBeTruthy();
        }
        if (v.ending!.winner === 'defender') good++;

        const p = newGame(at); p.play('open-doors'); watch(p);
        expect(p.view().phase, label).toBe('over');
        if (p.view().ending!.winner === 'defender') idle++;

        const b = newGame(at);
        for (;;) { const m = b.moves().filter((x) => x.id.startsWith('buy') && !x.locked); if (!m.length) break; b.play(m[(seed * 7 + m.length) % m.length].id); }
        b.play('open-doors'); watch(b);
        if (b.view().ending!.winner === 'defender') shopper++;

        if (seed < 8) { // cuts off everything in sight and leaves it that way
          const r = newGame(at); r.play('open-doors');
          for (const id of ['block-outside', 'raise-bridge', 'stop-cables', 'isolate:dc', 'isolate:erp-app', 'isolate:erp-db', 'isolate:wms', 'isolate:mail']) if (r.view().phase === 'live') r.play(id);
          watch(r);
          const e = r.view().ending!;
          expect(e.winner === 'attacker' || e.grade === 'D', `${label} panic`).toBe(true);
          if (e.winner === 'defender') panic++;
        }
      }
      const pc = (n: number) => (n / SEEDS) * 100;
      table.push(`${s.id.padEnd(18)} ${difficulty.padEnd(9)} careful ${pc(good).toFixed(0).padStart(3)}%  nothing at all ${pc(idle).toFixed(0).padStart(3)}%  buys then sleeps ${pc(shopper).toFixed(0).padStart(3)}%  cuts everything ${panic}/8`);
      expect(pc(good), `${s.id} ${difficulty}`).toBeGreaterThanOrEqual(RANGE[difficulty][0]);
      expect(pc(good), `${s.id} ${difficulty}`).toBeLessThanOrEqual(RANGE[difficulty][1]);
      expect(pc(idle), `${s.id} ${difficulty} idle`).toBe(0);
      expect(pc(shopper), `${s.id} ${difficulty} shopper`).toBeLessThanOrEqual(50);
    }
    if (table.length === 12) console.log(`DEFENDER WIN RATES\n${table.join('\n')}`);
  }, 30_000);

  it('hints win guided games, and top marks take more than hints', () => {
    for (const s of SCENARIOS) {
      let wins = 0, top = 0;
      for (let seed = 0; seed < HINT_SEEDS; seed++) {
        const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed });
        for (let n = 0; n < 500 && g.view().phase !== 'over'; n++) { const m = g.view().hint!.move; if (m) g.play(m); else g.advance(5); }
        const e = g.view().ending!;
        if (e.winner === 'defender') wins++;
        if (e.grade === 'S') top++;
      }
      expect(wins / HINT_SEEDS, s.id).toBeGreaterThanOrEqual(0.85);
      expect(top / HINT_SEEDS, s.id).toBeLessThan(0.5);
    }
  }, 20_000);
});
