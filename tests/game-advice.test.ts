import { describe, expect, it } from 'vitest';
import { hintFor } from '../src/game/hints';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game, GameEvent, GameView, Move, ScenarioId, Side } from '../src/game/types';

/** Whole guided games, read the way a first-time player reads them. The advice has to make sense from the first line to the last. */
const PLAIN = /[\u2013\u2014;!]|undefined|\{|\bthe the\b| {2}/;
type Turn = { was: GameView; move: Move; events: GameEvent[]; now: GameView; minute: number };
/** `pick` 0 follows the advice, 1 and 2 take the other choices now and then, 3 and more take them in turn. */
function play(scenario: ScenarioId, side: Side, seed: number, pick: number, look: (t: Turn, g: Game) => void, skill = 0.6): Game {
  const g = newGame({ scenario, side, difficulty: 'guided', seed });
  for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) {
    const was = g.view(), h = was.hint!; if (!h.move) { g.advance(4); continue; }
    const id = pick && h.choices && (pick > 2 || n % 3 === 0) ? h.choices[(n + pick) % 3] : h.move, move = g.moves().find((m) => m.id === id)!, events = g.play(id, { skill });
    look({ was, move, events, now: g.view(), minute: was.minute }, g);
  }
  return g;
}

describe('advice for the defender', () => {
  it('never comes back to the same thing without a new reason', () => {
    const wrong: string[] = []; let looks = 0, hunts = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) for (const pick of [0, 1]) {
      const done = new Map<string, { at: number; text: string; alerts: number; proofs: number }>(), clean = new Map<string, number>(), seen = new Set<string>(), proofs = (v: GameView) => { for (const a of v.alerts) if (a.finding) seen.add(a.id); return seen.size; };
      play(s.id, 'defender', seed, pick, ({ was, move, now, minute }) => {
        const advised = was.hint!.move!, where = `${s.id} ${seed} ${pick} ${minute}m ${advised}: ${was.hint!.text}`;
        if (was.phase === 'prepare') return;
        const kind = advised.split(':')[0], host = advised.split(':')[1], last = done.get(advised);
        // Somebody searched or cleaned it. A reason to go back has to be younger than that.
        if (kind === 'look') { looks++; const at = clean.get(host); if (at !== undefined && proofs(was) <= at) wrong.push(where); }
        if (kind === 'hunt') hunts++;
        // A switch that the player has thrown back is a reason of its own.
        if (last && !/not sure about/.test(was.hint!.text) && !/^(lower|raise|open|block|start|stop|shield|unshield|hold|release)/.test(kind)) {
          const fresh = was.alerts.length > last.alerts || proofs(was) > last.proofs;
          if (!fresh && minute - last.at < 200) wrong.push(`${where} (again after ${minute - last.at}m)`);
          if (kind === 'hunt' && last.text === was.hint!.text && !fresh) wrong.push(`${where} (same words)`);
        }
        if (move.id === advised) done.set(advised, { at: now.minute, text: was.hint!.text, alerts: was.alerts.length, proofs: proofs(now) });
        if (/^(look|restore):/.test(move.id)) clean.set(move.to!, proofs(now));
      });
    }
    if (wrong.length) console.log(wrong.join('\n'));
    expect(wrong).toEqual([]); expect(looks).toBeGreaterThan(20); expect(hunts).toBeGreaterThan(30);
  });
  it('says that nothing is left when nothing is left, and names the machine it talks about', () => {
    const v = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 1 }).view(); v.phase = 'live';
    expect(hintFor(v, [])).toMatchObject({ wait: true, text: expect.stringMatching(/^Nothing urgent/) });
    v.alerts.push({ id: 'a1', minute: 5, host: 'fin-03', title: 'x', raw: 'x', plain: 'x', severity: 'high', state: 'confirmed', finding: 'Someone else controls it.' });
    expect(hintFor(v, [])).toMatchObject({ wait: true, text: expect.stringMatching(/nothing left to do right now/) });
    for (const s of SCENARIOS) for (let seed = 0; seed < 10; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed });
      for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) {
        const v = g.view(), h = v.hint!; expect(h.text).not.toMatch(/found one of them here/);
        for (const id of h.text.match(/found one of them on .*?\(([A-Z]{3}-\d\d)\)/)?.slice(1) ?? []) expect(['compromised', 'isolated'], h.text).toContain(v.hosts[id.toLowerCase()].status);
        if (!h.move) { if (v.alerts.some((a) => a.finding?.includes('Someone else controls'))) { expect(h.text).toMatch(/nothing left to do right now/); expect(Object.values(v.hosts).some((x) => x.status === 'compromised'), h.text).toBe(false); } g.advance(4); } else g.play(h.move);
      }
    }
  });
});

describe('advice for the attacker', () => {
  it('always says why, and the reason is the plan on the screen', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) play(s.id, 'attacker', seed, 0, ({ was, move }) => {
      const t = was.hint!.text, steps = was.plan.steps.map((x) => x.toLowerCase().replace(/\byour\b/g, 'our'));
      expect(t, `${s.id} ${seed} ${move.id}: ${t}`).toMatch(/plan|step|[Tt]hat is how we|We need it to|It helps us to|wall|hang on one machine/); expect(t).not.toMatch(PLAIN);
      const named = steps.findIndex((x) => t.toLowerCase().includes(`${x}.`)); if (named >= 0) expect(named, `${s.id} ${seed} ${move.id}: ${t}`).toBeGreaterThanOrEqual(was.plan.done);
      if (/^rig/.test(move.id)) expect(t).toContain('lock the company');
    });
  });
  it('gives good work its due before it says what stopped it, and never calls that a mistake or a success', () => {
    let held = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) play(s.id, 'attacker', seed, 3 + seed % 3, ({ events }) => {
      const b = events.find((e) => e.outcome === 'blocked' && e.side === 'attacker'); if (!b) return;
      expect(b.detail, b.title).toMatch(/^Your [a-z -]+ was perfect, but /); const f = events[0].feedback; if (!f) return;
      held++; expect(f.good).toBe(false); expect(f.held).toBe(true); expect(f.text).not.toMatch(/Good move|Well played|stronger move|better to/);
    }, 0.9);
    expect(held).toBeGreaterThan(10);
  });
  it('says at the end that it worked, and what it was for', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) { const e = play(s.id, 'attacker', seed, 0, () => {}).view().ending!; if (e.winner === 'attacker') expect(e.summary).toMatch(/^You won\. This is what you came for: [^.]{8,}\./); else expect(e.summary).not.toMatch(/You won/); expect(e.summary).not.toMatch(PLAIN); }
  });
  it('counts new machines the same way everywhere', () => {
    let seen = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) for (const found of [undefined, 1, 0.6]) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      for (let n = 0; n < 12 && g.view().phase !== 'over'; n++) {
        const id = g.view().hint!.move!, lines = g.evidence(id)?.lines.length, known = () => Object.values(g.view().hosts).filter((h) => h.known).length, before = known(), e = g.play(id, { skill: 0.6, ...(found === undefined ? {} : { found }) }), told = e.map((x) => /^(\w+) new machines? on your map/.exec(x.detail)?.[1]).find(Boolean);
        if (!id.startsWith('look:') || !told || Number.isNaN(Number(told))) continue;
        seen++; expect(Number(told)).toBe(Math.round(lines! * (found ?? 1))); if (!e.some((x) => x.title.includes('unlocked'))) expect(known() - before).toBe(Number(told));
      }
    }
    expect(seen).toBeGreaterThan(15);
  });
});

describe('verdicts', () => {
  it('never scold for a choice that was on offer and worked', () => {
    let worked = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 9; seed++) play(s.id, side, seed, 1 + seed % 2, ({ was, move, events, now }) => {
      const f = events[0]?.feedback; if (!f || was.phase === 'prepare') return;
      const proof = side === 'attacker' ? events.some((e) => e.side === 'attacker' && e.outcome === 'success') && !events.some((e) => e.side === 'attacker' && e.outcome === 'blocked') : /^(check|call|look):/.test(move.id) && now.hosts[move.to!].status === 'compromised' && was.hosts[move.to!].status !== 'compromised';
      if (proof) { worked++; expect(f.good, `${s.id} ${move.id}: ${f.text}`).toBe(true); }
    });
    expect(worked).toBeGreaterThan(200);
  });
});

describe('hard words', () => {
  it('come with a few plain ones, once', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) {
      const text: string[] = []; play(s.id, side, 1, 0, ({ was, events }) => { text.push(was.hint!.text, ...events.map((e) => e.detail)); });
      for (const [term, plain] of [['the domain controller', 'which decides who may log in'], ['the admin jump server', 'the one door to all the servers'], ['the VPN gateway', 'the door for people who work from home']]) { const n = text.filter((t) => t.includes(`${term.slice(4)}, ${plain}`)).length; expect(n, `${s.id} ${side} ${term}`).toBeLessThanOrEqual(1); }
      for (const t of text) expect(t).not.toMatch(PLAIN);
    }
    const g = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 3 }); expect(g.view().hint!.text).toBe(g.view().hint!.text);
  });
});
