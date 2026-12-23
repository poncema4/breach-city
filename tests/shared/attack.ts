import { describe, expect, it } from 'vitest';
import { route } from '../../src/city/layout';
import { best, playAttack } from '../../src/game/bots';
import { STORIES } from '../../src/game/stories';
import { newGame } from '../../src/game/game';
import { SCENARIOS as ALL } from '../../src/game/scenarios';
import type { Difficulty, Game, ScenarioId } from '../../src/game/types';

/** Bots play the attacker through the public interface only. The win rates are the balance of the game. */

const SEEDS = 40, HINT_SEEDS = 24;
const roads = new Map<string, number>();
/** Steps on the road between two places. Throws when there is no road. */
const road = (a: string, b: string) => { const k = `${a}>${b}`; if (!roads.has(k)) roads.set(k, route(a, b).points.length); return roads.get(k)!; };
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
const RANGE: Record<Difficulty, [number, number]> = { guided: [85, 100], standard: [55, 85], expert: [30, 65] };

function sound(g: Game, label: string): void {
  const v = g.view(), h = g.history();
  expect(v.phase, label).toBe('over');
  expect(v.ending!.turningPoints.length, label).toBeGreaterThanOrEqual(3);
  expect(v.ending!.turningPoints.length, label).toBeLessThanOrEqual(6);
  h.forEach((e, i) => {
    if (e.index !== i) throw new Error(`${label} is out of order`);
    if (i && e.at < h[i - 1].at) throw new Error(`${label} runs backwards`);
    if (e.from && e.to) road(e.from, e.to);
    if (e.outcome === 'blocked' && !e.by) throw new Error(`${label} ${e.title} names no defense`);
  });
}

/** Always grabs the loudest thing on offer and never hides. */
function reckless(g: Game): number {
  let n = 0;
  for (; n < 200 && g.view().phase !== 'over'; n++) g.play(best(g.moves(), (m) => (m.locked ? -99 : m.id === 'settle' ? -9 : (m.noise ?? 0) * 10 + (m.group === 'wait' ? -5 : 0))).move!.id);
  return n;
}

/** Split over several test files, so they run side by side. */
export function attackerSuite(ids: ScenarioId[]): void {
const SCENARIOS = ALL.filter((s) => ids.includes(s.id));
describe(`playing the attacker`, () => {
  const table: string[] = [];
  for (const s of SCENARIOS) it(`${s.id}: a careful player wins at a fair rate, a reckless one does not`, () => {
    for (const difficulty of LEVELS) {
      let wins = 0, wild = 0, moves = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed }), n = playAttack(g);
        sound(g, `${s.id} ${difficulty} ${seed}`);
        expect(n).toBeLessThan(90);
        moves += n;
        if (g.view().ending!.winner === 'attacker') wins++;
        const r = newGame({ scenario: s.id, side: 'attacker', difficulty, seed });
        expect(reckless(r)).toBeLessThan(150);
        expect(r.view().phase).toBe('over');
        if (r.view().ending!.winner === 'attacker') wild++;
      }
      const rate = (wins / SEEDS) * 100, bad = (wild / SEEDS) * 100;
      table.push(`${s.id.padEnd(18)} ${difficulty.padEnd(9)} careful ${rate.toFixed(0).padStart(3)}%  reckless ${bad.toFixed(0).padStart(3)}%  moves ${(moves / SEEDS).toFixed(0)}`);
      expect(rate, `${s.id} ${difficulty}`).toBeGreaterThanOrEqual(RANGE[difficulty][0]);
      expect(rate, `${s.id} ${difficulty}`).toBeLessThanOrEqual(RANGE[difficulty][1]);
      // The short stories forgive a beginner. Above that, rushing has to be clearly worse than thinking.
      const short = !(STORIES[s.id]?.classic ?? true);
      if (!short || difficulty !== 'guided') expect(bad, `${s.id} ${difficulty} reckless`).toBeLessThanOrEqual(short ? 25 : 15);
    }
    if (table.length === SCENARIOS.length * 3) console.log(`ATTACKER WIN RATES\n${table.join('\n')}`);
  });

  const ROUTES: Record<ScenarioId, Record<string, string[]>> = {
    invoice: { 'through the jump server': ['go:local-admin:itd-02'], 'without the jump server': ['go:helpdesk:jump', 'go:domain-admin:jump'] },
    'forgotten-login': { 'warehouse and program passwords': ['flaw', 'mail', 'thread'], 'old hole in the update server': ['go:contractor:wms'] },
    'trusted-update': { 'the system administrator': ['wake:itd-01', 'support'], 'the help desk': ['wake:itd-02', 'support'] },
    'helpful-assistant': { 'the assistant itself': ['ask-secrets', 'flaw', 'mail', 'thread'], 'over-powered cloud keys': ['ask-wide', 'flaw', 'mail', 'thread'] },
    'cold-port': { 'the gateway that missed a fix': ['makers', 'maker', 'mail', 'thread', 'flaw:website'], 'the crane maker': ['hole', 'mail', 'thread', 'flaw:website'] },
    'help-desk-call': { 'the phone': ['push', 'page', 'weekend'], 'a tired yes': ['phone', 'page', 'weekend'], 'a copied page': ['phone', 'push', 'weekend'] },
    'familiar-face': { 'one large payment': ['pay-parts'], 'many small ones': ['pay-big'] },
    'unlocked-window': { 'the new hole': ['ring', 'call', 'phone'], 'without the big grab': ['take-all'] },
  };
  for (const s of SCENARIOS) it(`${s.id}: two different routes reach the goal`, () => {
    for (const [name, off] of Object.entries(ROUTES[s.id])) {
      let wins = 0;
      for (let seed = 0; seed < 12; seed++) {
        const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed, task: 'classic' });
        playAttack(g, (id) => off.some((x) => id.startsWith(x)));
        if (g.view().ending!.winner === 'attacker') wins++;
      }
      expect(wins, name).toBeGreaterThanOrEqual(6);
    }
  });

  it('hints win guided games, and top marks take more than hints', () => {
    for (const s of SCENARIOS) {
      let wins = 0, top = 0, steps = 0;
      for (let seed = 0; seed < HINT_SEEDS; seed++) {
        const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
        for (let n = 0; n < 100 && g.view().phase !== 'over'; n++, steps++) g.play(g.view().hint!.move!);
        const e = g.view().ending!;
        if (e.winner === 'attacker') wins++;
        if (e.grade === 'S') top++;
      }
      expect(wins / HINT_SEEDS, s.id).toBeGreaterThanOrEqual(0.85);
      expect(top / HINT_SEEDS, s.id).toBeLessThan(0.4);
      // On most days somebody already knows the window, so that story begins one step later.
      expect(steps / HINT_SEEDS, s.id).toBeGreaterThanOrEqual(s.id === 'unlocked-window' ? 6 : 7);
      expect(steps / HINT_SEEDS, s.id).toBeLessThanOrEqual(17);
    }
  });
});
}
