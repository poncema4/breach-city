import { describe, expect, it } from 'vitest';
import { attackScore, best } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { START } from '../src/game/game';
import type { Game } from '../src/game/types';
import { callName, makeCopy } from '../src/tools/red/copycat';
import { habitsOf } from '../src/game/people';

/** The game may only say about the player what the player really did, knew and held. */
function shift(g: Game, wait: number) {
  const told = new Map<string, number>(); g.play(START); let cut = 0;
  for (let n = 0; n < 160 && g.view().phase !== 'over'; n++) {
    const v = g.view(), a = v.alerts.find((x) => x.state === 'new'), m = a && g.moves().find((x) => !x.locked && x.id.startsWith('check:') && x.to === a.host);
    if (!m) { g.advance(10); continue; }
    const said = g.play(m.id, { skill: 0.9 }).some((e) => e.title.startsWith('The alert is real')); if (!said || g.view().phase === 'over') continue;
    told.set(a!.host, g.view().minute); if (wait) g.advance(wait);
    const off = g.moves().find((x) => !x.locked && x.id === `isolate:${a!.host}`); if (off && g.view().phase === 'live') { g.play(off.id, { skill: 0.9 }); cut++; }
  }
  return { told, cut, late: (g.view().ending?.turningPoints ?? []).filter((t) => /^You knew about .* and waited$/.test(t.title)) };
}

describe('the report is fair', () => {
  it('never says that somebody waited who acted at once, and counts from the minute they were told', () => {
    let cuts = 0, waits = 0;
    for (const s of SCENARIOS) for (const difficulty of ['standard', 'expert'] as const) for (let seed = 0; seed < 10; seed++) {
      const at = `${s.id} ${difficulty} ${seed}`, quick = shift(newGame({ scenario: s.id, side: 'defender', difficulty, seed }), 0); cuts += quick.cut;
      expect(quick.late.map((t) => t.title), at).toEqual([]);
      const slow = shift(newGame({ scenario: s.id, side: 'defender', difficulty, seed }), 30);
      for (const t of slow.late) { waits++; expect([...slow.told.values()], `${at} ${t.title}`).toContain(t.minute); }
    }
    expect(cuts).toBeGreaterThan(30); expect(waits).toBeGreaterThan(5);
  });
  it('gives exactly the logins that were caught by hand', () => {
    let seen = 0, part = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'standard', seed });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const v = g.view(), m = g.moves().find((x) => !x.locked && x.family === 'take-passwords' && x.id.startsWith('memory')) ?? best(g.moves().filter((x) => !x.locked && x.id !== 'settle'), (x) => attackScore(x, v)).move!;
        if (!m.id.startsWith('memory')) { g.play(m.id, { skill: 0.9 }); continue; }
        const names = (g.evidence(m.id)?.lines ?? []).map((l) => l.who!), had = new Set(v.keys.map((k) => k.name)), fresh = names.filter((x) => !had.has(x)); if (!fresh.length) { g.play(m.id, { skill: 0.9 }); continue; }
        const took = seed % 3 === 0 ? [] : fresh.slice(-1), e = g.play(m.id, { skill: 0.2, took }), now = g.view().keys.map((k) => k.name); seen++; if (fresh.length > took.length) part++;
        for (const x of fresh) expect(now.includes(x), `${s.id} ${seed} ${x}`).toBe(took.includes(x));
        if (!took.length) expect(e.map((q) => q.detail).join(' ')).not.toMatch(/already hold every login/);
        break;
      }
    }
    expect(seen).toBeGreaterThan(20); expect(part).toBeGreaterThan(8);
  });
  it('does not say that work goes down while all of it runs', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) { const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed }); g.play(START); for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) { const v = g.view(); if (v.toll) expect(v.toll.startsWith('Work goes down'), `${s.id} ${seed} ${v.uptime} ${v.toll}`).toBe(v.uptime < 100); if (v.hint?.move) g.play(v.hint.move, { skill: 0.7 }); else g.advance(10); } }
  });
  it('writes to a team by its name, never to "The"', () => {
    expect(callName('Nadia Brandt')).toBe('Nadia'); expect(callName('The night shift')).toBe('night shift');
    for (const sender of ['The law firm', 'The drivers', 'Halden Foods', 'Margot Lindgren']) for (let seed = 0; seed < 5; seed++) for (const t of makeCopy(seed, 1, habitsOf('dsp-04')!, sender)) for (const w of t.ways) expect(w).not.toMatch(/\bThe[,.]|\bThe$|^T\.$/);
  });
});
