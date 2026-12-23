import { describe, expect, it } from 'vitest';
import { route } from '../src/city/layout';
import { playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Game } from '../src/game/types';

/** Bots play the defender through the public interface only. */

const SEEDS = 40, HINT_SEEDS = 60;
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
  }, 30_000);
});
