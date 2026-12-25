import { describe, expect, it } from 'vitest';
import { route } from '../../src/city/layout';
import { playDefense } from '../../src/game/bots';
import { newGame } from '../../src/game/game';
import { SCENARIOS as ALL } from '../../src/game/scenarios';
import type { Difficulty, Game, ScenarioId } from '../../src/game/types';
import { playBeginner } from './beginner';

/** Bots play the defender through the public interface only. */

const SEEDS = 40;
/** Forty games can miss the true rate by fifteen points, so good play is measured over more of them. */
const CAREFUL = 120;
const roads = new Map<string, number>();
/** Steps on the road between two places. Throws when there is no road. */
const road = (a: string, b: string) => { const k = `${a}>${b}`; if (!roads.has(k)) roads.set(k, route(a, b).points.length); return roads.get(k)!; };
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
const RANGE: Record<Difficulty, [number, number]> = { guided: [85, 100], standard: [55, 85], expert: [30, 65] };
/** At the help desk one warning settles the matter, so whoever does everything right wins there. Beginners still lose every second game. */
const most = (id: ScenarioId, d: Difficulty) => (id === 'help-desk-call' && d === 'standard' ? 100 : RANGE[d][1]);
/** Somebody new wins nearly every guided game, and has a real chance on Standard. Expert is not made for them. */
const NEW: Record<Difficulty, number> = { guided: 85, standard: 15, expert: 0 };
const watch = (g: Game) => { let n = 0; for (; n < 200 && g.view().phase !== 'over'; n++) g.advance(20); return n; };

/** Split over several test files, so they run side by side. */
export function defenderSuite(ids: ScenarioId[]): void {
const SCENARIOS = ALL.filter((s) => ids.includes(s.id));
describe(`playing the defender`, () => {
  const table: string[] = [];
  for (const s of SCENARIOS) it(`${s.id}: good play wins, watching loses, panic loses`, () => {
    for (const difficulty of LEVELS) {
      let good = 0, fresh = 0, idle = 0, shopper = 0, panic = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const at = { scenario: s.id, side: 'defender', difficulty, seed } as const, label = `${s.id} ${difficulty} ${seed}`;
        const g = newGame(at);
        expect(playDefense(g), label).toBeLessThan(500);
        const v = g.view(), h = g.history();
        expect(v.phase, label).toBe('over');
        expect(v.ending!.turningPoints.length, label).toBeGreaterThanOrEqual(3);
        expect(v.ending!.turningPoints.length, label).toBeLessThanOrEqual(6);
        for (const e of h) {
          if (e.from && e.to) road(e.from, e.to);
          if (e.outcome === 'blocked' && !e.by) throw new Error(`${label} ${e.title} names no defense`);
        }
        if (v.ending!.winner === 'defender') good++;

        if (seed % 2) { const f = newGame(at); playBeginner(f, seed); if (f.view().ending?.winner === 'defender') fresh++; }

        const p = newGame(at); p.play('open-doors'); watch(p);
        expect(p.view().phase, label).toBe('over');
        if (p.view().ending!.winner === 'defender') idle++;

        const b = newGame(at);
        for (;;) { const m = b.moves().filter((x) => x.id.startsWith('buy') && !x.locked); if (!m.length) break; b.play(m[(seed * 7 + m.length) % m.length].id); }
        b.play('open-doors'); watch(b);
        if (b.view().ending!.winner === 'defender') shopper++;

        if (seed < 8) { // cuts off everything in sight and leaves it that way
          const r = newGame(at); r.play('open-doors');
          for (const id of ['block-outside', 'raise-bridge', 'stop-cables', 'isolate:dc', 'isolate:erp-app', 'isolate:erp-db', 'isolate:wms', 'isolate:mail', 'isolate:data', 'isolate:cloud-app', 'isolate:partner', 'isolate:fin-01', 'isolate:tos', 'raise-port', 'shield:partner', 'hold:payments', 'signout:admins', 'freeze:phones']) if (r.moves().some((m) => m.id === id && !m.locked)) r.play(id);
          watch(r);
          const e = r.view().ending!;
          // A win is never graded like a game that was lost early, so the lowest grade for a win is a C.
          expect(e.winner === 'attacker' || e.grade === 'C', `${label} panic`).toBe(true);
          if (e.winner === 'defender') panic++;
        }
      }
      for (let seed = SEEDS; seed < CAREFUL; seed++) { const g = newGame({ scenario: s.id, side: 'defender', difficulty, seed }); playDefense(g); if (g.view().ending!.winner === 'defender') good++; }
      const pc = (n: number) => (n / SEEDS) * 100, rate = (good / CAREFUL) * 100;
      table.push(`${s.id.padEnd(18)} ${difficulty.padEnd(9)} careful ${rate.toFixed(0).padStart(3)}%  beginner ${(pc(fresh) * 2).toFixed(0).padStart(3)}%  nothing at all ${pc(idle).toFixed(0).padStart(3)}%  buys then sleeps ${pc(shopper).toFixed(0).padStart(3)}%  cuts everything ${panic}/8`);
      expect(rate, `${s.id} ${difficulty}`).toBeGreaterThanOrEqual(RANGE[difficulty][0]);
      expect(rate, `${s.id} ${difficulty}`).toBeLessThanOrEqual(most(s.id, difficulty));
      expect(pc(fresh) * 2, `${s.id} ${difficulty} beginner`).toBeGreaterThanOrEqual(NEW[difficulty]);
      expect(pc(idle), `${s.id} ${difficulty} idle`).toBe(0);
      expect(pc(shopper), `${s.id} ${difficulty} shopper`).toBeLessThanOrEqual(50);
    }
    if (table.length === SCENARIOS.length * 3) console.log(`DEFENDER WIN RATES\n${table.join('\n')}`);
  });
});
}
