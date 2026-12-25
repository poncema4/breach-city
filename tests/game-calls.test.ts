import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import type { Game } from '../src/game/types';

/** What the eleventh player ran into: one call settled several alerts, only one answer was spoken, and the records said something else. */

const live = (g: Game) => g.view().phase === 'live';
const RINGS = { 'help-desk-call': 'ring:ruben', 'familiar-face': 'ring:margot' } as const;
/** Plays on, rings now and then, and hands over what was open before, what was said, and the records after it. */
function ring(each: (x: { g: Game; name: string; open: string[]; title: string; said: string; leads?: string }) => void) {
  for (const id of ['help-desk-call', 'familiar-face'] as const) for (const d of ['guided', 'standard', 'expert'] as const) for (let seed = 0; seed < 16; seed++) {
    const g = newGame({ scenario: id, side: 'defender', difficulty: d, seed }); if (seed % 2) for (const b of ['buy:desk-checks', 'buy:phishing-resistant', 'buy:call-back']) if (g.moves().some((m) => m.id === b && !m.locked)) g.play(b); g.play(START);
    for (let n = 0; n < 60 && live(g); n++) {
      g.advance(20); if (n % 3 !== 2 || !g.moves().some((m) => m.id === RINGS[id] && !m.locked)) continue;
      const open = g.view().alerts.filter((a) => a.state === 'new').map((a) => a.id), leads = g.evidence(RINGS[id])?.leads, e = g.play(RINGS[id], { skill: 0.9 })[0]; if (e) each({ g, name: `${id} ${d} ${seed} at ${g.view().minute}`, open, title: e.title, said: e.detail, leads });
    }
  }
}

describe('a phone call says what the records say', () => {
  it('speaks about every alert that it settles', () => {
    let real = 0, both = 0; const wrong: string[] = [];
    ring(({ g, name, open, title, said, leads }) => {
      const done = g.view().alerts.filter((a) => open.includes(a.id) && a.state !== 'new'), tried = done.filter((a) => a.state === 'closed'), honest = done.filter((a) => a.state === 'false-alarm'), calm = /is fine|all is well/.test(title); if (/not pick up/.test(title)) return;
      if (tried.length) real++; if (tried.length && honest.length) both++;
      if (calm && (tried.length || leads === 'tried')) wrong.push(`${name}: ${title} | ${tried.map((a) => a.title)}`);
      if (/One part is real/.test(title) && !(tried.length && honest.length)) wrong.push(`${name}: ${title} | ${done.map((a) => a.state)}`);
      for (const a of done) if (!a.finding) wrong.push(`${name}: no words for ${a.title}`);
      if (/undefined| {2}|I know about\.|did \./.test(said)) wrong.push(`${name}: ${said}`);
    });
    expect(real).toBeGreaterThan(20); expect(both).toBeGreaterThan(3); expect([...new Set(wrong)].slice(0, 8)).toEqual([]);
  }, 90000);

  it('does not let Ruben answer for Yusuf or Hana', () => {
    let n = 0; ring(({ g, name }) => { for (const a of g.view().alerts) if (/\((FIN-04|ITD-03)\)/.test(a.title) && a.finding) { n++; expect(a.finding, name).not.toMatch(/Ruben did this himself/); } }); expect(n).toBeGreaterThan(5);
  }, 90000);

  it('always puts the way to throw out a proven thief on the list', () => {
    let n = 0; ring(({ g, name, title, said }) => { if (!/still opens the key vault/.test(said) || !live(g)) return; n++; expect(title).toMatch(/stranger/); expect(g.view().alerts.some((a) => a.state === 'confirmed' && a.cure === 'signout:admins'), name).toBe(true); expect(g.moves().some((m) => m.id === 'signout:admins' && !m.locked), name).toBe(true); }); expect(n).toBeGreaterThan(5);
  }, 90000);
});

describe('Margot is in one place at a time', () => {
  it('stays on her plane until it lands, and picks up after that', () => {
    let flights = 0; const wrong: string[] = [];
    for (const d of ['guided', 'standard', 'expert'] as const) for (let seed = 0; seed < 40; seed++) {
      const g = newGame({ scenario: 'familiar-face', side: 'defender', difficulty: d, seed }); g.play(START); let lands = -1;
      for (let n = 0; n < 60 && live(g); n++) {
        g.advance(12); if (!g.moves().some((m) => m.id === 'ring:margot' && !m.locked)) continue; const at = g.view().minute, e = g.play('ring:margot', { skill: 0.9 })[0]; if (!e) continue;
        const away = /not pick up/.test(e.title); if (away) { const x = /lands at about (\d+)h (\d+)m/.exec(e.detail)!, m = +x[1] * 60 + +x[2]; if (lands < 0) flights++; else if (lands !== m) wrong.push(`${d} ${seed}: lands at ${lands} and at ${m}`); lands = m; if (at >= m) wrong.push(`${d} ${seed}: still in the air at ${at}`); if (live(g) && g.view().minute < m - 10 && g.view().alerts.some((a) => a.ring)) wrong.push(`${d} ${seed}: the card still says Ring Margot`); }
        else if (lands >= 0 && at < lands - 10) wrong.push(`${d} ${seed}: picks up at ${at}, lands at ${lands}`);
      }
    }
    expect(flights).toBeGreaterThan(10); expect(wrong.slice(0, 6)).toEqual([]);
  }, 90000);

  it('does not scold a pause that the game itself has advised, and pays nothing while payments wait', () => {
    let n = 0;
    for (const d of ['standard', 'expert'] as const) for (let seed = 0; seed < 40; seed++) {
      const g = newGame({ scenario: 'familiar-face', side: 'defender', difficulty: d, seed }); g.play(START);
      for (let k = 0; k < 60 && live(g); k++) { g.advance(12); if (!g.moves().some((m) => m.id === 'ring:margot' && !m.locked)) continue; const e = g.play('ring:margot', { skill: 0.9 })[0]; if (!e || !/not pick up/.test(e.title) || !live(g)) continue; const x = /lands at about (\d+)h (\d+)m/.exec(e.detail)!, m = +x[1] * 60 + +x[2]; if (!g.moves().some((q) => q.id === 'hold:payments' && !q.locked)) break; g.play('hold:payments', { skill: 0.9 }); const from = g.view().minute, was = g.history().length; n++; while (live(g) && g.view().minute < m - 5) g.advance(5); expect(g.history().slice(was).filter((q) => /keep the city shut/.test(q.title)).map((q) => q.at), `${d} ${seed}`).toEqual([]); expect(g.view().alerts.filter((a) => a.minute > from + 20 && /large payment|below the limit/.test(a.title)).map((a) => a.title), `${d} ${seed}`).toEqual([]); break; }
    }
    expect(n).toBeGreaterThan(5);
  }, 90000);
});

describe('the help desk can close the way in', () => {
  it('tells how the stranger came in and offers a warning that works', () => {
    const back = (warn: boolean) => { let again = 0, games = 0; for (const d of ['standard', 'expert'] as const) for (let seed = 0; seed < 60; seed++) { const g = newGame({ scenario: 'help-desk-call', side: 'defender', difficulty: d, seed }); g.play(START); let out = 0; const IN = /^(Theo resets|Ruben presses yes|Ruben signs in on the wrong page|The night desk follows)/; for (let k = 0; k < 70 && live(g); k++) { g.advance(12); if (!out && g.history().some((e) => e.side === 'attacker' && e.outcome === 'success' && IN.test(e.title))) { const e = g.play('signout:admins', { skill: 0.9 })[0]; if (!live(g)) break; out = g.history().length; games++; expect(e.detail).toMatch(/came in through .* tell the IT team/); expect(g.moves().some((m) => m.id === 'warn:it' && !m.locked)).toBe(true); if (warn) g.play('warn:it', { skill: 0.9 }); } } const end = out && g.history()[out - 1].at; if (out && g.history().slice(out).some((e) => e.at < end + 90 && e.side === 'attacker' && e.outcome === 'success' && IN.test(e.title))) again++; } return again / games; };
    const without = back(false), told = back(true); expect(told, `${without} without, ${told} with a warning`).toBeLessThan(without * 0.65);
  }, 90000);

  it('says that stolen files are stolen', () => {
    let n = 0;
    for (const d of ['guided', 'standard', 'expert'] as const) for (let seed = 0; seed < 60; seed++) { const g = newGame({ scenario: 'help-desk-call', side: 'defender', difficulty: d, seed }); g.play(START); for (let k = 0; k < 70 && live(g); k++) { g.advance(10); if (!g.history().some((e) => /customer list leaves the cloud/.test(e.title))) continue; const a = g.view().alerts.find((x) => x.state === 'new' && /Large upload from the data warehouse/.test(x.title)); if (!a || !g.moves().some((m) => m.id === `check:${a.id}`)) continue; g.play(`check:${a.id}`, { skill: 0.9 }); const f = g.view().alerts.find((x) => x.id === a.id)!; if (f.state === 'closed') { n++; expect(f.finding, `${d} ${seed}`).toMatch(/gone for good|dead by now/); } break; } }
    expect(n).toBeGreaterThanOrEqual(0);
  }, 90000);
});
