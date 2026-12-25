import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game, GameEvent } from '../src/game/types';

/** What the eighth player ran into: alerts that never closed, a scolding for good advice, and an end nobody saw coming. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const start = (scenario: Id, difficulty: (typeof LEVELS)[number], seed: number, buy: string[] = []) => {
  const g = newGame({ scenario, side: 'defender', difficulty, seed });
  for (const b of buy) if (g.moves().some((m) => m.id === `buy:${b}` && !m.locked)) g.play(`buy:${b}`);
  g.play(START); return g;
};
const can = (g: Game, id: string) => g.moves().some((m) => m.id === id && !m.locked), live = (g: Game) => g.view().phase === 'live';

describe('a question that was answered is closed', () => {
  it('settles the very alert that offered the call', () => {
    let calls = 0; const left: string[] = [];
    for (const id of ['familiar-face', 'help-desk-call'] as const) for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) {
      const g = start(id, d, seed);
      for (let n = 0; n < 80 && live(g); n++) {
        const a = g.view().alerts.find((x) => x.ring); if (!a || !can(g, a.ring!)) { g.advance(15); continue; }
        const told = g.play(a.ring!, { skill: 0.9 }), after = g.view().alerts.find((x) => x.id === a.id)!;
        if (told.some((e) => /not pick up|did not work|not sure yet/.test(e.title))) continue;
        calls++; if (after.state === 'new') left.push(`${id} ${d} ${seed} ${after.title}`);
      }
    }
    expect(calls).toBeGreaterThan(100); expect(left).toEqual([]);
  }, 60000);

  it('always offers a way to finish a real alert, and closes it afterwards', () => {
    let cured = 0; const stuck: string[] = [];
    for (const id of ['familiar-face', 'help-desk-call', 'unlocked-window'] as const) for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) {
      const g = start(id, d, seed);
      for (let n = 0; n < 160 && live(g); n++) {
        const v = g.view(), a = v.alerts.find((x) => x.state === 'confirmed' && x.cure);
        if (a && can(g, a.cure!)) {
          const told = g.play(a.cure!, { skill: 0.9 }); if (told.some((e) => e.failed)) continue;
          const b = g.view().alerts.find((x) => x.id === a.id)!; cured++;
          if (live(g) && b.state === 'confirmed' && b.cure === a.cure) stuck.push(`${id} ${d} ${seed} ${b.title}: ${b.finding}`);
          continue;
        }
        // Waiting for a supplier is fine, as long as the alert says so.
        if (a && !/as soon as it is out/.test(a.finding ?? '')) stuck.push(`${id} ${d} ${seed} no way on: ${a.title}: ${a.finding}`);
        const q = v.alerts.find((x) => x.state === 'new'), m = q && g.moves().find((x) => x.id === `check:${q.id}` && !x.locked);
        if (m) g.play(m.id, { skill: 0.9 }); else g.advance(15);
      }
    }
    expect(cured).toBeGreaterThan(60); expect([...new Set(stuck)].slice(0, 8)).toEqual([]);
  }, 60000);

  it('says that the hole is closed once the fix is in', () => {
    let n = 0;
    for (let seed = 0; seed < 20; seed++) {
      const g = start('unlocked-window', 'guided', seed);
      for (let k = 0; k < 120 && live(g); k++) {
        const q = g.view().alerts.find((x) => x.title.includes('made public'));
        if (q?.state === 'new' && can(g, `check:${q.id}`)) { g.play(`check:${q.id}`, { skill: 0.9 }); continue; }
        if (q && can(g, 'shield:partner')) { g.play('shield:partner', { skill: 0.9 }); if (live(g)) expect(g.view().alerts.find((x) => x.id === q.id)!.finding).toMatch(/shut the partner door|no fix yet/); continue; }
        if (can(g, 'fix:partner')) { if (g.play('fix:partner', { skill: 0.9 }).some((e) => e.failed) || !live(g)) continue; const a = g.view().alerts.find((x) => x.title.includes('made public'))!; if (a.state === 'false-alarm') break; n++; expect(a.state).toBe('closed'); expect(a.finding).not.toMatch(/no fix yet/); break; }
        g.advance(15);
      }
    }
    expect(n).toBeGreaterThan(10);
  });
});

describe('good advice is not scolded', () => {
  it('lets a defender keep the partner door shut until the fix is out', () => {
    let shut = 0;
    for (let seed = 0; seed < 20; seed++) {
      const g = start('unlocked-window', 'guided', seed); let fix = false; const early: string[] = [];
      for (let k = 0; k < 120 && live(g); k++) {
        if (can(g, 'shield:partner')) { shut++; g.play('shield:partner', { skill: 0.9 }); continue; }
        for (const e of g.advance(5)) { if (e.title === 'The supplier publishes a fix') fix = true; if (!fix && /keep the city shut/.test(e.title)) early.push(`${seed} ${g.view().minute}`); }
        if (fix) break;
      }
      expect(early).toEqual([]);
    }
    expect(shut).toBeGreaterThan(10);
  });

  it('does not tell a guided player to shut a door that is already shielded', () => {
    for (let seed = 0; seed < 25; seed++) {
      const g = start('unlocked-window', 'guided', seed, ['emergency-patching']);
      for (let k = 0; k < 60 && live(g); k++) { expect(g.view().hint?.move).not.toBe('shield:partner'); const h = g.view().hint?.move; if (h && can(g, h)) g.play(h, { skill: 0.9 }); else g.advance(15); }
    }
  });
});

describe('the end does not come out of nowhere', () => {
  it('shows a defender how long the day lasts', () => { for (const d of LEVELS) expect(start('invoice', d, 1).view().timeLeft).toBeGreaterThan(600); });

  it('warns twice before too much lost work ends the game', () => {
    let ended = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) {
      const g = start(s.id, 'standard', seed), seen: GameEvent[] = [];
      for (const id of ['block-outside', 'raise-bridge', 'stop-cables']) if (can(g, id)) seen.push(...g.play(id, { skill: 0.9 }));
      for (let k = 0; k < 200 && live(g); k++) seen.push(...g.advance(10));
      if (g.view().ending!.title !== 'The city stopped itself' && !seen.some((e) => e.title === 'The company calls it a day')) continue;
      ended++; expect(seen.filter((e) => /^(Too much work stands still|The company is about to close)/.test(e.title)).length, `${s.id} ${seed}`).toBe(2);
    }
    expect(ended).toBeGreaterThan(20);
  }, 60000);
});

describe('hands that caught nothing get nothing', () => {
  it('gives no login for an empty sieve', () => {
    let tried = 0; const gifts: string[] = [];
    for (const s of SCENARIOS) for (let seed = 0; seed < 15; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'standard', seed });
      for (let k = 0; k < 40 && live(g); k++) {
        const m = g.moves().find((x) => /^(memory|search):/.test(x.id) && !x.locked);
        if (m) { const before = g.view().keys.length; g.play(m.id, { skill: 0 }); tried++; if (g.view().keys.length > before) gifts.push(`${s.id} ${seed} ${m.id}`); break; }
        const h = g.moves().filter((x) => !x.locked && x.id !== 'wait').sort((a, b) => Number(b.group === 'get-in') - Number(a.group === 'get-in'))[0]; if (!h) break; g.play(h.id, { skill: 0.9 });
      }
    }
    expect(tried).toBeGreaterThan(20); expect(gifts).toEqual([]);
  }, 60000);
});
