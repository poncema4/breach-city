import { describe, expect, it } from 'vitest';
import { insideOf } from '../src/content/inside';
import { ideaOf } from '../src/game/choices';
import { stepFor } from '../src/game/stories';
import { FITS, playAttack, playDefense } from '../src/game/bots';
import { createGame, newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../src/game/types';
import type { DefenseId } from '../src/sim/types';

/** Feedback, news and choices must agree with what the player can see. */

const start = (scenario: ScenarioId, side: Side, seed: number, difficulty: Difficulty = 'guided', defenses?: DefenseId[]) => newGame({ scenario, side, difficulty, seed }, defenses ? { defenses } : {});
type Turn = { v: GameView; m: Move; moves: Move[]; events: GameEvent[]; after: GameView };
/** Plays guided games by picking the first, second or third choice in turn, and shows every turn. */
function wander(g: Game, style: number, look: (t: Turn) => void): void {
  for (let n = 0; n < 90 && g.view().phase !== 'over'; n++) {
    const v = g.view(), h = v.hint!; if (!h.move) { g.advance(4); continue; }
    const id = h.choices && (n + style) % 3 ? h.choices[(n * 2 + style) % 3] : h.move, moves = g.moves(), m = moves.find((x) => x.id === id)!, events = g.play(id);
    look({ v, m, moves, events, after: g.view() });
  }
}
const everyWander = (seeds: number, run: (g: Game, side: Side, scenario: ScenarioId, style: number) => void) => { for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < seeds; seed++) run(start(s.id, side, seed), side, s.id, seed % 3); };

describe('feedback is true to the moment', () => {
  it('never contradicts the alerts, the meter or the result', () => {
    let weak = 0, urgent = 0;
    everyWander(9, (g, side, scenario, style) => {
      const scolded = new Set<string>();
      wander(g, style, ({ v, m, moves, events }) => {
        const f = events[0]?.feedback;
        for (const e of events) if (e.outcome === 'blocked' && e.by) expect(scolded.has(e.by), `${scenario}: ${e.by} was called a poor buy and then worked`).toBe(false);
        if (!f) return;
        const text = f.text, where = `${scenario} ${side} ${m.id}: ${text}`;
        if (side === 'attacker' && v.heat >= 35 && !stepFor(scenario, m.id)) expect(text, where).not.toMatch(/nobody |no one|calm|little to go on/i);
        if (side === 'attacker' && v.heat < 35) expect(text, where).not.toMatch(/while they are already looking|suspicion this high|very close/i);
        if (m.id.startsWith('isolate:')) {
          if (v.hosts[m.to!].status === 'compromised') { expect(f.good, where).toBe(true); expect(text, where).not.toMatch(/guess|before anyone|question, not/); }
          if (v.alerts.some((a) => a.host === m.to && a.urgent && a.state === 'new')) { urgent++; expect(f.good, where).toBe(true); }
        }
        if (m.id.startsWith('buy:') && !f.good) { expect(FITS[scenario]).not.toContain(m.id.slice(4)); expect(text).not.toMatch(/protects you more/); }
        // Good work that met a defense is neither a success nor a mistake, and the verdict says so.
        if (f.held) { expect(f.good, where).toBe(false); expect(events.some((e) => e.outcome === 'blocked'), where).toBe(true); return; }
        if (m.id === v.hint!.move) expect(f.good, where).toBe(true);
        if (!f.good) {
          weak++;
          const top = moves.find((x) => x.id === v.hint!.move)!;
          expect(text.toLowerCase(), where).toContain(top.label.toLowerCase()); expect(text, where).toMatch(/because/);
          expect(text.replace(/\([^)]*\)/g, '').match(/[.](\s|$)/g)!.length, where).toBeLessThanOrEqual(2);
        }
      });
    });
    expect(weak).toBeGreaterThan(150); void urgent;
  });

  it('does not repeat itself', () => {
    everyWander(6, (g, _side, _s, style) => {
      const said: string[] = [], excuses: string[] = [];
      wander(g, style, ({ events, after }) => { const f = events[0]?.feedback; if (f) said.push(f.text); if (after.phase === 'over') excuses.push(...after.alerts.filter((a) => a.state === 'false-alarm').map((a) => a.finding!)); });
      said.forEach((t, i) => expect(t).not.toBe(said[i - 1]));
      for (const t of new Set(said)) expect(said.filter((x) => x === t).length, t).toBeLessThanOrEqual(2);
    });
    for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) {
      const g = createGame({ scenario: s.id, side: 'defender', difficulty: 'expert', seed }); playDefense(g);
      const own = g.view().alerts.filter((a) => a.state === 'false-alarm').map((a) => a.finding!.split(' You ')[0])
        // One call can explain several alerts at once, and the same person explains them each time.
        .filter((t) => !/^(Ruben did this himself|Margot confirmed the message|The bank checked the payment|The person|The front desk)|explained it\. "(That was me, at|The same message)/.test(t)); expect(new Set(own).size, `${s.id} ${seed}`).toBe(own.length);
      const first = g.history().filter((e) => /first got in/.test(e.detail)).map((e) => e.mentions![0]); expect(new Set(first).size).toBeLessThanOrEqual(1);
    }
  });
});

describe('choices are different ideas', () => {
  it('offers one of each kind, and no new way in to someone already on a server', () => {
    everyWander(6, (g, side, _s, style) => wander(g, style, ({ v, moves }) => {
      const c = (v.hint?.choices ?? []).map((id) => moves.find((m) => m.id === id)!); if (!c.length) return;
      const families = c.map((m) => ideaOf(v.scenario.id, m));
      if (side === 'attacker') expect(new Set(families).size, c.map((m) => m.label).join(' | ')).toBe(3); else expect(new Set(families).size).toBeGreaterThanOrEqual(v.phase === 'prepare' ? 1 : 2);
      if (side === 'attacker' && Object.values(v.hosts).some((h) => h.access !== 'none' && !/^[a-z]{3}-\d\d$/.test(h.id))) for (const m of c) if (m.id !== v.hint!.move && !stepFor(v.scenario.id, m.id)) expect(m.group, m.label).not.toBe('get-in');
    }));
  });

  it('calls a step up on a machine you hold what it is', () => {
    let seen = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) { const g = start(s.id, 'attacker', seed, 'guided', []); const spy: Game = { ...g, play: (id) => { const v = g.view(); for (const m of g.moves()) if (m.id.startsWith('go:') && !m.locked && v.hosts[m.to!].access === 'user') { seen++; expect(m.label).toMatch(/^Become administrator on|^Open|^Take the|^Cross/); expect(m.label).not.toMatch(/^Take over/); } return g.play(id); } }; playAttack(spy); }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('the shop', () => {
  it('gives points back, and shrugs off a double click', () => {
    const g = start('invoice', 'defender', 1), full = g.view().budget;
    g.play('buy:edr'); expect(g.play('buy:edr')).toEqual([]); expect(g.view().budget).toBe(full - 4);
    expect(g.moves().find((m) => m.id === 'sell:edr')!.label).toBe('Give back endpoint detection');
    g.play('sell:edr'); expect(g.play('sell:edr')).toEqual([]); expect(g.view().budget).toBe(full); expect(g.view().defenses).toEqual([]);
    g.play('buy:email-filtering'); g.play('buy:mfa'); expect(g.view().hint!.choices).toHaveLength(3); expect(g.play('open-doors')).toEqual([]);
    const h = g.history(); expect(h).toHaveLength(1); expect(h[0].detail).toBe('You start the day with email filtering and multi-factor login.');
    expect(g.play('sell:mfa')).toEqual([]); expect(g.view().defenses).toContain('mfa');
  });
  it('praises email filtering and multi-factor login in the invoice story', () => { for (const id of ['buy:email-filtering', 'buy:mfa']) expect(start('invoice', 'defender', 1).play(id)[0].feedback!.good).toBe(true); });
});

describe('news', () => {
  it('tells the attacker what was lost, and keeps the lost moves on the list with the reason', () => {
    let cuts = 0, orders = 0, ghosts = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) {
      const g = start(s.id, 'attacker', seed, 'standard');
      const spy: Game = { ...g, play: (id) => {
        const was = g.view(), open = g.moves().filter((m) => !m.locked), e = g.play(id), v = g.view(); if (v.phase === 'over') return e;
        const cut = e.filter((x) => x.title.startsWith('Security cuts off') && was.hosts[x.to!].access !== 'none').map((x) => x.to!);
        for (const h of cut) if (v.hosts[h].status === 'isolated') {
          cuts++; const n = v.news!.find((x) => x.title.startsWith('Security cut off') && x.title.includes(e.find((q) => q.to === h && q.title.startsWith('Security cuts'))!.title.slice(18))); expect(n, h).toBeDefined();
          if (open.some((m) => m.from === h && m.id !== id)) { const kept = g.moves().filter((m) => m.locked?.startsWith('Security cut off')); if (kept.length) ghosts++; }
        }
        if (v.news!.some((n) => n.title === 'The final order is gone')) orders++;
        for (const n of v.news!) { expect(n.text.length).toBeGreaterThan(10); if (n.lost) expect(n.lost.length).toBeGreaterThan(0); }
        return e;
      } };
      playAttack(spy);
    }
    expect(cuts).toBeGreaterThan(20); expect(ghosts).toBeGreaterThan(10); expect(orders).toBeGreaterThan(0);
  });

  it('tells the defender what changed without giving the attack away', () => {
    let told = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) { const g = start(s.id, 'defender', seed, 'standard'); g.play('open-doors'); while (g.view().phase === 'live') { g.advance(9); const v = g.view(); if (v.phase !== 'live') break; told += v.news!.length; expect(JSON.stringify(v.news)).not.toMatch(/They (take|find|open|hold)|intruder is/); for (const n of v.news!) if (n.title.includes('alert')) expect(v.alerts.some((a) => a.state === 'new')).toBe(true); } }
    expect(told).toBeGreaterThan(20);
  });

  it('says when there is nothing to do but wait', () => { const g = start('invoice', 'defender', 2); g.play('buy:edr'); g.play('open-doors'); expect(g.view().hint).toMatchObject({ wait: true }); expect(g.view().hint!.move).toBeUndefined(); });
});

describe('more than one routine', () => {
  it('asks for a cut before a check when files are being locked, and the cut saves them', () => {
    let saved = 0, seen = 0;
    for (const s of ['invoice', 'forgotten-login'] as ScenarioId[]) for (let seed = 0; seed < 12; seed++) {
      const g = start(s, 'defender', seed, 'guided', []); g.play('open-doors');
      while (g.view().phase === 'live') {
        const a = g.view().alerts.find((x) => x.urgent && x.state === 'new'); if (!a) { g.advance(2); continue; }
        seen++; expect(g.view().hint!.move).toMatch(/^isolate:/); const e = g.play(`isolate:${a.host}`); expect(e[0].feedback!.good).toBe(true);
        if (g.view().phase === 'live') saved++; break;
      }
    }
    expect(seen).toBeGreaterThan(12); expect(saved / seen).toBeGreaterThan(0.9);
  });

  it('has days when calling is best, and days when two alarms compete', () => {
    let calls = 0, pairs = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) wander(start(s.id, 'defender', seed), 0, ({ v }) => {
      if (v.hint!.move?.startsWith('call:')) { calls++; expect(v.alerts.some((a) => a.ask && a.state === 'new' && `call:${a.host}` === v.hint!.move)).toBe(true); }
      if (v.hint!.question?.includes('alerts are waiting')) pairs++;
    });
    expect(calls).toBeGreaterThan(10); expect(pairs).toBeGreaterThan(5);
  });
});

describe('rooms and debrief', () => {
  it('every prize leads to a move or says what it would be good for', () => {
    const g = start('invoice', 'attacker', 1, 'guided', []); g.play('mail:fin-03'); g.play('memory:fin-03');
    const bank = insideOf('fin-03', g.view().rooms!['fin-03']).floors.flatMap((f) => f.items).find((x) => x.name === 'Supplier bank details')!;
    expect(bank.about).toMatch(/not what you came for/);
    const d = start('invoice', 'defender', 1); expect(JSON.stringify(insideOf('fin-01', d.view().rooms!['fin-01']))).not.toContain('Empty chair');
  });
  it('prints each time once', () => { for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 5; seed++) { const g = start(s.id, side, seed); if (side === 'attacker') playAttack(g); else playDefense(g); for (const t of g.view().ending!.turningPoints) { expect(t.lesson).toMatch(/^[A-Z0-9]/); expect(t.lesson).not.toMatch(/\d+h \d\dm/); } if (side === 'attacker') for (const e of g.history()) expect(e.detail).not.toMatch(/your defenses/); } });
});
