import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { attackScore, playDefense } from '../src/game/bots';
import { deliver, makeAlert } from '../src/game/alerts';
import { createState, span } from '../src/game/state';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game } from '../src/game/types';

/** What the tenth player ran into: a goal that nobody could reach any more, and reports of a lost game that named the wrong reason. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const live = (g: Game) => g.view().phase === 'live';
const defend = (scenario: Id, difficulty: (typeof LEVELS)[number], seed: number, buy = 0) => { const g = newGame({ scenario, side: 'defender', difficulty, seed }); if (buy) for (const m of g.moves().filter((x) => /^buy:/.test(x.id) && !x.locked).slice(buy - 1, buy)) g.play(m.id); g.play(START); return g; };

describe('the goal stays possible', () => {
  it('never locks the backups that the attacker was sent to delete', () => {
    let games = 0, trouble = 0; const wrong: string[] = [];
    for (const [id, task] of [['invoice', 'backups'], ['forgotten-login', 'dark']] as const) for (const d of ['standard', 'expert'] as const) for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: id, side: 'attacker', difficulty: d, seed, task }); games++;
      // Goes in like a careful player, and then waits until the defenders have done everything that they can think of.
      for (let n = 0; n < 60 && live(g); n++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && !/^(settle|encrypt|wreck)/.test(m.id)); const best = free.sort((a, b) => attackScore(b, v) - attackScore(a, v))[0]; g.play(n % 3 === 2 ? 'lay-low' : best.id, { skill: 0.5 }); }
      if (g.history().some((e) => e.side === 'defender' && /^Security cuts off/.test(e.title))) trouble++;
      if (g.history().some((e) => /backup is offline/i.test(e.title))) wrong.push(`${id} ${d} ${seed}`);
    }
    expect(games).toBe(48); expect(trouble).toBeGreaterThan(15); expect(wrong).toEqual([]);
  }, 60000);
});

describe('a lost game names the right reason', () => {
  it('never says that a machine decided it when the clock did', () => {
    let late = 0;
    for (const s of SCENARIOS.filter((x) => ['invoice', 'forgotten-login', 'cold-port', 'trusted-update'].includes(x.id))) for (let seed = 0; seed < 20; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'standard', seed });
      for (let n = 0; n < 200 && live(g); n++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && m.group !== 'finish'); g.play(n > 40 || n % 3 === 2 ? 'lay-low' : free.sort((x, y) => attackScore(y, v) - attackScore(x, v))[0].id, { skill: 0.5 }); }
      const v = g.view(); if (v.phase !== 'over' || v.ending!.winner === 'attacker' || !v.ending!.turningPoints.some((t) => t.title === 'Too slow')) continue; late++;
      expect(v.ending!.summary, `${s.id} ${seed}`).not.toMatch(/decided it/);
    }
    expect(late).toBeGreaterThan(5);
  }, 60000);

  it('never says that nobody understood an alert that was answered', () => {
    let lost = 0, solved = 0;
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < (s.id === 'help-desk-call' ? 20 : 6); seed++) {
      const g = defend(s.id, d, seed, s.id === 'help-desk-call' ? 1 : seed % 4); let k = 0;
      while (live(g) && k++ < 200) { const c = g.moves().find((m) => /^check:/.test(m.id) && !m.locked); if (c) g.play(c.id, { skill: 0.9 }); else g.advance(10); }
      const v = g.view(), text = v.ending!.summary; if (v.ending!.winner === 'defender') continue; lost++;
      const named = v.alerts.filter((a) => text.includes(`came after ${span(a.minute)}, from `));
      if (/Nobody ever found out what it meant/.test(text)) expect(named.some((a) => a.state === 'new'), `${s.id} ${d} ${seed}: ${text}`).toBe(true);
      else solved++;
    }
    expect(lost).toBeGreaterThan(40); expect(solved).toBeGreaterThan(10);
  }, 90000);

  it('does not say the same thing twice in one report', () => {
    const wrong = new Set<string>();
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as const) for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: s.id, side, difficulty: 'standard', seed }); if (side === 'defender') { if (seed % 2) playDefense(g); else g.play(START); }
      for (let n = 0; n < 200 && live(g); n++) { if (side === 'defender') g.advance(20); else { const ms = g.moves().filter((m) => !m.locked); g.play(ms[(n * 7 + seed) % ms.length].id, { skill: 0.8 }); } }
      const parts = g.view().ending!.summary.split(/(?<=[.?!])\s+/).flatMap((x) => x.split(/, and /)).map((x) => x.replace(/^the |[.,]/gi, '').toLowerCase()).filter((x) => x.length > 22);
      for (const [i, p] of parts.entries()) if (parts.indexOf(p) !== i) wrong.add(`${s.id} ${side}: ${p}`);
    }
    expect([...wrong]).toEqual([]);
  }, 60000);
});

describe('a real alert is never swallowed by a harmless one', () => {
  it('takes the place of a harmless alert that still lies open', () => {
    const s = createState({ scenario: 'help-desk-call', side: 'defender', difficulty: 'standard', seed: 3 }); s.phase = 'live'; s.minute = 60;
    deliver(s, makeAlert(s, 'new-phone', 'itd-02', false)); const id = s.alerts.at(-1)!.id, n = s.alerts.length; s.minute = 90; deliver(s, makeAlert(s, 'new-phone', 'itd-02', true));
    expect(s.alerts.length).toBe(n); expect(s.alerts.find((a) => a.id === id)).toMatchObject({ real: true, minute: 90, state: 'new' });
  });

  it('never calls news about Ruben harmless that came in while a stranger used his name', () => {
    let used = 0; const wrong: string[] = [];
    for (const d of ['standard', 'expert'] as const) for (let seed = 0; seed < 60; seed++) {
      const g = defend('help-desk-call', d, seed); let since = 0;
      for (let k = 0; k < 90 && live(g); k++) {
        g.advance(10); if (!since) since = g.history().find((e) => e.side === 'attacker' && e.outcome === 'success' && /resets everything|presses yes|wrong page|follows its script/.test(e.title))?.at ?? 0; if (!since) continue; used++;
        for (const a of g.view().alerts.filter((x) => x.state === 'new' && x.minute > since && /Ruben|\(ITD-02\)|highest role|key vault/i.test(x.title))) { const c = `check:${a.id}`; if (g.moves().some((m) => m.id === c && !m.locked) && g.evidence(c)?.leads === 'harmless' && !/email/i.test(a.title)) wrong.push(`${d} ${seed} ${a.minute} ${a.title}`); }
      }
    }
    expect(used).toBeGreaterThan(50); expect([...new Set(wrong)]).toEqual([]);
  }, 90000);

  it('tells after the loss which call would have shown the thief', () => {
    let unseen = 0, told = 0;
    for (let seed = 0; seed < 60; seed++) { const g = defend('help-desk-call', 'standard', seed); while (live(g)) g.advance(20); const e = g.view().ending!; if (e.winner === 'defender') continue; if (!g.history().some((x) => x.side === 'attacker' && x.outcome === 'success' && /resets everything|presses yes|wrong page|follows its script/.test(x.title))) continue; unseen++; if (e.turningPoints.some((t) => /Nobody rang Ruben/.test(t.title))) told++; }
    expect(unseen).toBeGreaterThan(15); expect(told).toBe(unseen);
  }, 60000);
});

describe('advice and blame agree', () => {
  it('a guided game does not blame a short wait', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      const g = defend(s.id, 'guided', seed);
      for (let n = 0; n < 200 && live(g); n++) { const h = g.view().hint?.move, m = h && g.moves().find((x) => x.id === h && !x.locked); if (m) g.play(m.id, { skill: 0.9 }); else g.advance(10); }
      for (const t of g.view().ending!.turningPoints) { const w = / waited (\d+) minutes/.exec(t.lesson); if (w) expect(+w[1], `${s.id} ${seed} ${t.lesson}`).toBeGreaterThanOrEqual(45); }
    }
  }, 60000);
});
