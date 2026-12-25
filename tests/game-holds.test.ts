import { describe, expect, it } from 'vitest';
import { newGame } from '../src/game/game';
import { STORIES } from '../src/game/stories';
import type { Game, ScenarioId } from '../src/game/types';
import { playBeginner } from './shared/beginner';

/** What the defender paid for keeps working, and the report is fair about the last minutes. */

const start = (scenario: ScenarioId, seed: number, difficulty: 'standard' | 'expert' = 'standard') => newGame({ scenario, side: 'defender', difficulty, seed });
const can = (g: Game, id: string) => g.moves().some((m) => m.id === id && !m.locked);

/** The lies people can fall for, by the title of a success and of a failure. */
const PEOPLE = ['phone-ruben:itd-01', 'phone-clerk:itd-01', 'push:itd-02', 'page:itd-02', 'weekend:partner', 'write:grace', 'text:grace', 'hurry:grace', 'face:grace', 'voicenote:grace'];
const lies = (id: ScenarioId) => { const xs = STORIES[id]!.steps.filter((x) => PEOPLE.includes(x.id)); return { won: xs.map((x) => x.title), held: xs.flatMap((x) => (x.miss ? [x.miss.title] : [])) }; };
const tricks = { 'help-desk-call': lies('help-desk-call'), 'familiar-face': lies('familiar-face') };
const same = (t: string, title: string) => t.replace(/\{They\}/g, '').trim() !== '' && title.endsWith(t.replace(/\{They\}/g, 'They').replace(/^They /, ''));

describe('a fix holds', () => {
  // The attackers of an Expert game lie better, so there a trained person is fooled now and then.
  it.each([['standard', 0.15], ['expert', 0.25]] as const)('a warned team hardly ever falls for the same trick again: %s', (d, most) => {
    for (const id of ['help-desk-call', 'familiar-face'] as const) {
      let won = 0, held = 0;
      for (let seed = 0; seed < 60; seed++) {
        const g = start(id, seed, d); playBeginner(g, seed);
        const h = g.history(), warned = h.find((e) => /knows the trick now$/.test(e.title))?.at; if (warned === undefined) continue;
        for (const e of h) if (e.at > warned && e.side === 'attacker') { if (tricks[id].won.some((t) => same(t, e.title))) won++; else if (tricks[id].held.some((t) => same(t, e.title))) held++; }
      }
      expect(held, id).toBeGreaterThan(3); expect(won / (won + held), id).toBeLessThan(most);
    }
  }, 90000);

  it('refused phones and sign-in keys end the alarms about them', () => {
    let n = 0; const wrong: string[] = [];
    for (let seed = 0; seed < 60; seed++) {
      const g = start('help-desk-call', seed); if (can(g, 'buy:phishing-resistant')) g.play('buy:phishing-resistant'); g.play('open-doors');
      if (can(g, 'freeze:phones')) g.play('freeze:phones');
      const from = g.view().minute; while (g.view().phase === 'live') g.advance(20);
      for (const a of g.view().alerts) { n++; if (/sign-in requests/i.test(a.title) || a.minute > from && /new sign-in phone/i.test(a.title)) wrong.push(`${seed}: ${a.title}`); }
    }
    expect(n).toBeGreaterThan(60); expect(wrong.slice(0, 5)).toEqual([]);
  }, 60000);

  it('Margot never answers from the plane, whichever way she is called', () => {
    let calls = 0; const wrong: string[] = [];
    for (let seed = 0; seed < 80; seed++) {
      const g = start('familiar-face', seed); g.play('open-doors'); let gone = false;
      while (g.view().phase === 'live' && g.view().minute < 400) {
        const id = ['ring:margot', 'call:fin-05'].find((x) => can(g, x)); if (!id) { g.advance(15); continue; }
        const e = g.play(id); if (/plane/.test(e.map((x) => x.detail).join())) { gone = true; if (can(g, 'call:fin-05')) { calls++; if (!g.play('call:fin-05').some((x) => /does not pick up|plane/.test(x.title + x.detail))) wrong.push(`${seed}`); } }
        if (gone) break; g.advance(10);
      }
    }
    expect(calls).toBeGreaterThan(3); expect(wrong).toEqual([]);
  }, 60000);
});

describe('the report is fair', () => {
  it('blames nobody for an alert of the last minutes', () => {
    let n = 0; const wrong: string[] = [];
    for (const id of ['help-desk-call', 'familiar-face', 'invoice', 'unlocked-window'] as const) for (let seed = 0; seed < 40; seed++) {
      const g = start(id, seed); playBeginner(g, seed); const v = g.view();
      for (const t of v.ending!.turningPoints) if (/^Nobody looked/.test(t.title)) { n++; if (v.minute - t.minute < 25) wrong.push(`${id} ${seed}: ${t.title} at ${t.minute}, end ${v.minute}`); }
    }
    expect(n).toBeGreaterThan(5); expect(wrong).toEqual([]);
  }, 90000);
});
