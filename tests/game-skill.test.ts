import { describe, expect, it } from 'vitest';
import { playAttack, playDefense, unclear } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Side } from '../src/game/types';
import { measure, withHands } from './shared/skill';

describe('grades', () => {
  it('make an S possible for clean work in every story, and cost a clumsy winner something', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) {
      const clean = measure(s.id, side, 'guided', 0.95, 24), clumsy = measure(s.id, side, 'guided', 0.3, 24);
      expect(clean.top, `${s.id} ${side}`).toBeGreaterThan(0); expect(clumsy.grade, `${s.id} ${side}`).toBeLessThan(clean.grade);
      expect(clumsy.wins, `${s.id} ${side}: guided stays safe`).toBeGreaterThanOrEqual(70);
    }
  });
});

describe('a win and an early loss', () => {
  it('never get the same grade', () => {
    let early = 0, narrow = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (const difficulty of ['guided', 'standard', 'expert'] as const) for (let seed = 0; seed < 10; seed++) {
      const g = newGame({ scenario: s.id, side, difficulty, seed }), hands = withHands(g, seed % 2 ? 0.5 : 0.15); if (side === 'attacker') playAttack(hands); else playDefense(hands);
      const e = g.view().ending!, where = `${s.id} ${side} ${difficulty} ${seed}`; if (e.winner === side) { expect(e.grade, where).not.toBe('D'); if (e.grade === 'C') narrow++; } else if (e.outcome === 'early') { early++; expect(e.grade, where).toBe('D'); } else expect(['C', 'D'], where).toContain(e.grade);
    }
    expect(early).toBeGreaterThan(20); expect(narrow).toBeGreaterThan(20);
  });
});

describe('what the work leaves behind', () => {
  it('says so when a job failed, and leaves the city as it was', () => {
    let failed = 0, open = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'standard', seed });
      playDefense(withHands(g, 0.05, (events) => { for (const e of events) if (unclear(e)) { if (e.title.startsWith('That')) { failed++; expect(e.effects).toEqual([]); if (e.detail.startsWith('The wrong cable') && g.view().phase === 'live') expect(g.view().hosts[e.to!].status).not.toBe('isolated'); } else open++; } }));
    }
    expect(failed).toBeGreaterThan(10); expect(open).toBeGreaterThan(10);
  });
  it('only speaks of a second find when a new alert really arrived', () => {
    let finds = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'standard', seed });
      playDefense(withHands(g, 0.95, (events) => { for (const e of events) if (e.detail.includes('one more thing catches your eye')) { finds++; expect(g.view().alerts.some((a) => a.minute === e.at)).toBe(true); } }));
    }
    expect(finds).toBeGreaterThan(5);
  });
  it('asks fewer people to stop working when a machine is cut off with care', () => {
    const lost = (skill: number) => { const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 4 }, { defenses: ['email-filtering', 'app-allowlisting'] }); g.play('open-doors'); for (let n = 0; n < 9 && g.view().hosts['erp-app'].status !== 'isolated'; n++) g.play('isolate:erp-app', { skill }); g.advance(40); return 100 - g.view().uptime; };
    expect(lost(0.9)).toBeLessThan(lost(0.5)); expect(lost(0.5)).toBeLessThan(lost(0.2));
  });
});
