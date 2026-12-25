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
