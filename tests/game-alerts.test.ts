import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { told } from '../src/tools/blue/evidence';
import type { Game } from '../src/game/types';

/** Whichever way a defender looks at an alert, the answer is the same: a check, a search, a call, a cut, and the record afterwards. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const live = (g: Game) => g.view().phase === 'live', can = (g: Game, id: string) => g.moves().some((m) => m.id === id && !m.locked);
const start = (scenario: Id, difficulty: (typeof LEVELS)[number], seed: number) => { const g = newGame({ scenario, side: 'defender', difficulty, seed }); g.play(START); return g; };
const STOLEN = /Someone else controls (Ruben's administrator|Yusuf's) login/;

describe('one judgment for every look', () => {
  it('a search never calls an alert honest that a check calls real', () => {
    let real = 0; const wrong: string[] = [];
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 5; seed++) {
      const g = start(s.id, d, seed);
      for (let n = 0; n < 30 && live(g); n++) {
        g.advance(20);
        for (const a of g.view().alerts.filter((x) => x.state === 'new')) {
          const c = can(g, `check:${a.id}`) && g.evidence(`check:${a.id}`), l = can(g, `look:${a.host}`) && g.evidence(`look:${a.host}`); if (!c || !l || c.leads === 'harmless') continue; real++;
          if (l.leads === 'harmless' || /plain reason/.test(told(l, true))) wrong.push(`${s.id} ${d} ${seed}: ${a.title} | check ${c.leads}, search ${l.leads}: ${l.says}`);
        }
      }
    }
    expect(real).toBeGreaterThan(80); expect([...new Set(wrong)].slice(0, 6)).toEqual([]);
  }, 90000);

  it('a cut or a search never closes the case of a stolen name', () => {
    let n = 0; const wrong: string[] = [];
    for (const act of ['isolate', 'look']) for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) {
      const g = start('help-desk-call', d, seed);
      for (let k = 0; k < 40 && live(g); k++) {
        g.advance(15); const a = g.view().alerts.find((x) => x.state === 'new' && can(g, `check:${x.id}`) && STOLEN.test(g.evidence(`check:${x.id}`)?.says ?? '') && can(g, `${act}:${x.host}`)); if (!a) continue;
        n++; g.play(`${act}:${a.host}`, { skill: 0.9 }); const b = g.view().alerts.find((x) => x.id === a.id)!; if (live(g) && b.state === 'closed' && !/dead by now/.test(b.finding ?? '')) wrong.push(`${act} ${d} ${seed}: ${b.title} | ${b.finding}`); break;
      }
    }
    expect(n).toBeGreaterThan(20); expect(wrong.slice(0, 5)).toEqual([]);
  }, 90000);

  it('gives the stolen name and the taken machine a card each', () => {
    let n = 0, both = 0;
    for (const d of LEVELS) for (let seed = 0; seed < 40; seed++) { const g = start('help-desk-call', d, seed); for (let k = 0; k < 60 && live(g); k++) { g.advance(8); const a = g.view().alerts.find((x) => x.state === 'new' && x.host === 'jump' && can(g, `check:${x.id}`)), taken = g.history().some((e) => e.effects.some((f) => f.host === 'jump' && f.status === 'compromised')) && !g.history().some((e) => e.effects.some((f) => f.host === 'jump' && f.status !== 'compromised')); if (!a || !taken) continue; n++; g.play(`check:${a.id}`, { skill: 0.9 }); if (live(g) && STOLEN.test(g.view().alerts.find((x) => x.id === a.id)!.finding ?? '')) { both++; const card = () => g.view().alerts.filter((x) => x.state === 'confirmed' && /Someone else controls the admin jump server/.test(x.finding ?? '')); expect(card().length, `${d} ${seed}`).toBe(1); expect(can(g, 'isolate:jump')).toBe(true); g.play('isolate:jump', { skill: 0.9 }); if (live(g)) { expect(card(), `${d} ${seed}`).toEqual([]); expect(g.view().alerts.some((x) => x.state === 'confirmed' && STOLEN.test(x.finding ?? '')), `${d} ${seed}`).toBe(true); } } break; } }
    expect(n).toBeGreaterThan(3); expect(both).toBeGreaterThan(1);
  }, 90000);
});

describe('cards keep up with the day', () => {
  it('a new password for every administrator closes the case of the stolen login', () => {
    let n = 0;
    for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) { const g = start('help-desk-call', d, seed); for (let k = 0; k < 40 && live(g); k++) { g.advance(15); const a = g.view().alerts.find((x) => x.state === 'new' && can(g, `check:${x.id}`) && STOLEN.test(g.evidence(`check:${x.id}`)?.says ?? '')); if (a) g.play(`check:${a.id}`, { skill: 0.9 }); if (!live(g) || !can(g, 'reset:admins') || !g.view().alerts.some((x) => x.state === 'confirmed' && /Ruben's administrator/.test(x.finding ?? ''))) continue; const from = g.history().length; g.play('reset:admins', { skill: 0.9 }); if (!g.history().slice(from).some((e) => e.side === 'attacker' && e.outcome === 'success')) { n++; expect(g.view().alerts.filter((x) => x.state === 'confirmed' && /Ruben's administrator/.test(x.finding ?? '')).map((x) => x.title), `${d} ${seed}`).toEqual([]); } break; } }
    expect(n).toBeGreaterThan(10);
  }, 90000);

  it('the bank, the money on the card and the button agree', () => {
    let calls = 0; const wrong: string[] = [];
    for (const d of LEVELS) for (let seed = 0; seed < 30; seed++) { const g = start('familiar-face', d, seed); for (let k = 0; k < 50 && live(g); k++) {
      g.advance(15); const open = g.view().alerts.filter((a) => a.state === 'new'); if (k % 4 === 1 && open[0] && can(g, `check:${open[0].id}`)) g.play(`check:${open[0].id}`, { skill: 0.9 });
      for (const a of g.view().alerts) if (a.state === 'confirmed' && a.cure === 'recall:bank' && /No money has left yet/.test(a.finding ?? '')) wrong.push(`${d} ${seed}: ${a.finding}`);
      if (k % 5 !== 4 || !can(g, 'recall:bank')) continue; const was = g.view().alerts.filter((a) => a.state === 'new').map((a) => a.id), e = g.play('recall:bank', { skill: 0.9 })[0]; calls++;
      if (e && /belongs to somebody real\.$/.test(e.detail) && g.view().alerts.some((a) => was.includes(a.id) && /never left/.test(a.finding ?? ''))) wrong.push(`${d} ${seed}: ${e.detail}`);
    } }
    expect(calls).toBeGreaterThan(30); expect([...new Set(wrong)].slice(0, 6)).toEqual([]);
  }, 90000);

  it('people answer for themselves and about the thing that was asked', () => {
    let n = 0;
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 8; seed++) { const g = start(s.id, d, seed); for (let k = 0; k < 40 && live(g); k++) { g.advance(20); const a = g.view().alerts.find((x) => x.state === 'new' && x.ask && can(g, `call:${x.host}`)); if (!a) continue; const alone = g.view().alerts.filter((x) => x.state === 'new' && x.host === a.host).length === 1, e = g.play(`call:${a.host}`, { skill: 0.9 })[0]; if (!e) continue; n++; if (a.host === 'itd-02') expect(e.detail).not.toMatch(/call from Ruben/); if (alone && /did not trust that email/.test(e.detail)) expect(a.title, `${s.id} ${d} ${seed}`).toMatch(/email|document/i); } }
    expect(n).toBeGreaterThan(60);
  }, 90000);
});

describe('a warning lasts as long as the danger', () => {
  it('keeps the hole on the list until the fix is in', () => {
    let n = 0;
    for (const d of LEVELS) for (let seed = 0; seed < 20; seed++) { const g = start('unlocked-window', d, seed); for (let k = 0; k < 40 && live(g); k++) { g.advance(15); const a = g.view().alerts.find((x) => /made public/.test(x.title)); if (!a) continue; if (a.state === 'new' && can(g, `check:${a.id}`)) g.play(`check:${a.id}`, { skill: 0.9 }); if (can(g, 'isolate:partner')) g.play('isolate:partner', { skill: 0.9 }); if (live(g) && can(g, 'restore:partner')) g.play('restore:partner', { skill: 0.9 }); if (!live(g) || g.view().hosts.partner.status !== 'healthy' || g.history().some((e) => /You install the fix/.test(e.title))) break; n++; expect(g.view().alerts.find((x) => x.id === a.id)!.state, `${d} ${seed}`).toBe('confirmed'); break; } }
    expect(n).toBeGreaterThan(10);
  }, 60000);
});
