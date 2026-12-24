import { describe, expect, it } from 'vitest';
import { rng } from '../src/city/rng';
import { attackScore, best, playAttack, playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { READY } from '../src/game/ready';
import { tasksOf } from '../src/game/tasks';
import type { Difficulty, Game, GameEvent, GameView, Move, Side } from '../src/game/types';
import { PLAIN } from './shared/variety';

/** What a move costs, what it says when it fails, and what the numbers on the screen have to say for themselves. */
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'], SIDES: Side[] = ['attacker', 'defender'];
type Turn = { was: GameView; now: GameView; move: Move; events: GameEvent[]; where: string; /** Security did something in this turn, seen or not. */ alone: boolean };
/** `wild` takes every third move from the list by turns, so that also the less likely ones are seen. */
function play(g: Game, skill: number, wild: boolean, name: string, look: (t: Turn) => void): Game {
  for (let n = 0; n < 120 && g.view().phase !== 'over'; n++) {
    const was = g.view(), open = g.moves().filter((m) => !m.locked && m.id !== 'settle'), move = wild && n % 3 === 2 ? open[(n * 7) % open.length] : was.hint?.move && !wild ? open.find((m) => m.id === was.hint!.move)! : best(open, (m) => attackScore(m, was)).move!, before = g.history().length, events = g.play(move.id, { skill }), alone = !g.history().slice(before).some((e) => e.side === 'defender');
    look({ was, now: g.view(), move, events, alone, where: `${name} ${was.minute}m ${move.id} ${was.heat} > ${g.view().heat}: ${events.map((e) => e.title).join(' / ')}` });
  }
  return g;
}
const all = (seeds: number, look: (t: Turn, skill: number, difficulty: Difficulty) => void, levels = LEVELS) => { for (const s of SCENARIOS) for (const difficulty of levels) for (let seed = 0; seed < seeds; seed++) for (const wild of [false, true]) { const skill = [0.5, 0.2, 0.9][seed % 3]; play(newGame({ scenario: s.id, side: 'attacker', difficulty, seed }), skill, wild, `${s.id} ${difficulty} ${seed}`, (t) => look(t, skill, difficulty)); } };

describe('a move that fails', () => {
  it('says so at once, with one clear reason, and never sounds like success', () => {
    const kinds = new Set<string>(); let failed = 0, dropped = 0;
    all(9, ({ now, move, events, where }) => {
      const mine = events.filter((e) => e.side === 'attacker'), bad = mine.filter((e) => e.failed);
      if (!bad.length) { for (const e of mine) expect(e.title, where).not.toMatch(/connection drops|hangs up$|does not fall for it|refuses to help/); if (now.phase === 'live') expect(mine.length, where).toBeGreaterThan(0); return; }
      failed++; kinds.add(move.id.split(':')[0]); expect(bad.length, where).toBe(1); expect(mine.some((e) => e.outcome === 'success'), where).toBe(false);
      expect(bad[0].detail.length, where).toBeGreaterThan(25); expect(`${bad[0].title} ${bad[0].detail}`, where).not.toMatch(/[Ii]t is done|[Ii]t worked|[Dd]one\.|undefined/); expect(bad[0].detail, where).not.toMatch(PLAIN);
      if (bad[0].title === 'The connection drops') { dropped++; expect(bad[0].detail, where).toMatch(/^This did not work, because [^.]+\.$/); expect(bad[0].detail).not.toMatch(/ or /); }
      const f = events[0].feedback; if (f) expect(f.text, where).not.toMatch(/^(Good move|Right|Well played|Yes)\.|It worked|That worked|That got you further/);
    });
    expect(failed).toBeGreaterThan(200); expect(kinds.size).toBeGreaterThan(15); expect(dropped).toBeGreaterThan(20);
  });
  it('is never the last order of a guided game', () => {
    let orders = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 24; seed++) for (const skill of [0.2, 0.5]) play(newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }), skill, false, `${s.id} ${seed}`, ({ was, now, move, events, where }) => { if (!/^(encrypt|stop:|lock:)/.test(move.id) || was.goals!.filter((x) => !x.done).length > 1) return; orders++; expect(events.some((e) => e.failed), where).toBe(false); expect(now.ending?.winner, where).toBe('attacker'); });
    expect(orders).toBeGreaterThan(60);
  });
  it('does not end the tutorial: the marked steps win it with any hands', () => {
    const run = (skill: () => number) => { const g = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 85, task: 'classic' }); let n = 0; for (; n < 60 && g.view().phase !== 'over'; n++) g.play(g.view().hint!.move!, { skill: skill() }); return g.view().ending; };
    for (const skill of [0, 0.2, 0.5, 0.8, 1]) expect(run(() => skill)?.winner, `${skill}`).toBe('attacker');
    for (let i = 0; i < 150; i++) { const r = rng(i * 77 + 3); expect(run(() => r())?.winner, `mixed ${i}`).toBe('attacker'); }
  });
});

describe('the price of a step', () => {
  const UNNOTICED = /hard to (spot|see|tell)|blends in|nobody|no one|quiet|do not wake|no noise|^(Good move|Right|Yes|Well played)\./i;
  it('is explained in the feedback, without a word about nobody noticing', () => {
    let dear = 0;
    all(12, ({ was, now, events, where }) => {
      const f = events[0]?.feedback, by = now.heat - was.heat; if (!f || now.phase !== 'live') return;
      if (by < 9) { expect(f.text, where).not.toMatch(/on the bar|The bar rose/); return; }
      dear++; expect(f.text, where).toMatch(/(It cost|The bar rose by) \d+(,| on the bar,) because [^.]+(\([A-Z]{3}-\d\d\)[^.]*)?\./); expect(f.text, where).toContain(` ${by}`); expect(f.text, where).not.toMatch(UNNOTICED); expect(f.text, where).not.toMatch(PLAIN);
    }, ['guided']);
    expect(dear).toBeGreaterThan(150);
  });
  it('is told beforehand when the colleague recommends the step', () => {
    let dear = 0, cheap = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 20; seed++) play(newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }), 0.5, false, `${s.id} ${seed}`, ({ was, now, events, alone, where }) => {
      if (now.phase !== 'live' || !alone || events.some((e) => e.failed)) return;
      const by = now.heat - was.heat, said = Number(was.hint!.text.match(/risk of about (\d+) on the bar, and it is worth it, because /)?.[1] ?? 0);
      if (said) { dear++; expect(said, where).toBeGreaterThanOrEqual(9); } else cheap++;
      // A guard that nobody has met yet can make it a little more than anybody could know.
      if (by > 10) expect(said, `${where} ${was.hint!.text}`).toBeGreaterThan(0);
    });
    expect(dear).toBeGreaterThan(80); expect(cheap).toBeGreaterThan(200);
  });
  it('is nothing for a silent step outside the company, and one or two points inside', () => {
    let out = 0, inside = 0;
    all(12, ({ was, now, move, events, alone, where }, skill) => {
      if (move.noise !== 0 || move.group === 'wait' || now.phase !== 'live' || !alone || events.some((e) => e.failed)) return;
      if (move.from === 'internet') { out++; expect(now.heat, where).toBeLessThanOrEqual(was.heat); } else { inside++; expect(now.heat - was.heat, where).toBeLessThanOrEqual(skill >= 0.5 ? 2 : 3); }
    });
    expect(out).toBeGreaterThan(100); expect(inside).toBeGreaterThan(100);
  });
  it('is lower for the slow way out than for the fast one', () => {
    const cost: Record<string, number[]> = { slow: [], fast: [] };
    for (const s of SCENARIOS) for (const difficulty of ['guided', 'standard'] as Difficulty[]) for (let seed = 0; seed < 30; seed++) for (const way of ['slow', 'fast']) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const v = g.view(), open = g.moves().filter((m) => !m.locked), out = open.filter((m) => m.family === 'send-out' && (m.noise! <= 1) === (way === 'slow') && !m.id.startsWith('door'));
        if (out.length && open.some((m) => m.family === 'send-out' && m.id !== out[0].id)) { g.play(out[0].id, { skill: 0.5 }); if (g.view().phase === 'live') cost[way].push(g.view().heat - v.heat); break; }
        g.play(best(open, (m) => attackScore(m, v)).move!.id, { skill: 0.5 });
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length, where = `slow ${mean(cost.slow).toFixed(1)} (${cost.slow.length}), fast ${mean(cost.fast).toFixed(1)} (${cost.fast.length})`;
    expect(cost.slow.length, where).toBeGreaterThan(20); expect(cost.fast.length, where).toBeGreaterThan(20); expect(mean(cost.slow), where).toBeLessThan(mean(cost.fast) - 5); expect(mean(cost.slow), where).toBeLessThan(9);
  });
});

describe('expert', () => {
  it('is about as hard for every task that is dealt, and lying low is worth its time', () => {
    const low: number[] = [], table: string[] = [];
    for (const s of SCENARIOS) for (const t of tasksOf(s.id, 'attacker')) {
      const may = READY[s.id].attacker.expert.tasks; if (may !== 'all' && !may.includes(t.id)) continue; let wins = 0;
      for (let seed = 0; seed < 50; seed++) { const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'expert', seed, task: t.id }); playAttack({ ...g, play: (id) => { const was = g.view().heat, e = g.play(id); if (id === 'lay-low' && g.view().phase === 'live' && was > 20) low.push(was - g.view().heat); return e; } }); if (g.view().ending!.winner === 'attacker') wins++; }
      table.push(`${s.id}/${t.id} ${wins * 2}%`); expect(wins * 2, `${s.id}/${t.id}`).toBeGreaterThanOrEqual(26); expect(wins * 2, `${s.id}/${t.id}`).toBeLessThanOrEqual(62);
    }
    const mean = low.reduce((a, b) => a + b, 0) / low.length; expect(mean, table.join(', ')).toBeGreaterThanOrEqual(10); expect(mean).toBeLessThanOrEqual(14);
  });
});

describe('what the defender reads', () => {
  it('names the reason whenever work goes down', () => {
    let falls = 0, shut = 0;
    for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < 5; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty, seed }); let up = 100;
      const see = () => { const v = g.view(); if (v.phase !== 'live') return; if (v.uptime < up - 1 && v.toll) { falls++; expect(v.toll).toMatch(/^Work goes down because [^.]+(\([A-Z]{3}-\d\d\)[^.]*)*\./); expect(v.toll).not.toMatch(PLAIN); }
        if (v.links?.bridge === false || v.links?.outside === false || Object.values(v.hosts).some((h) => h.status === 'isolated' || h.status === 'encrypted')) expect(v.toll, `${s.id} ${seed}`).toBeTruthy(); up = v.uptime; };
      playDefense({ ...g, play: (id) => { const e = g.play(id); see(); return e; }, advance: (m) => { const e = g.advance(m); see(); return e; } });
    }
    for (let seed = 0; seed < 40; seed++) {
      const g = newGame({ scenario: 'unlocked-window', side: 'defender', difficulty: 'standard', seed, task: 'classic' }, { defenses: ['mfa', 'data-cleanup', 'emergency-patching'] }); g.play('open-doors'); expect(g.view().task.text).toContain('no repair yet');
      for (let n = 0; n < 200 && !g.moves().some((m) => m.id === 'shield:partner'); n++) g.advance(4); if (g.view().phase !== 'live') continue;
      g.play('shield:partner'); g.advance(60); if (g.view().phase !== 'live') continue; shut++; const v = g.view();
      expect(v.toll).toContain('partner door'); expect(v.hosts.partner.facts.some((f) => f.label === 'Closed for now' && f.good === false)).toBe(true); expect(v.news!.some((x) => /^Work went down by \d+ percent$/.test(x.title) && x.text === v.toll)).toBe(true);
      for (let n = 0; n < 200 && g.view().phase === 'live' && g.moves().find((m) => m.id === 'fix:partner')?.locked; n++) g.advance(4); if (g.view().phase !== 'live') continue;
      expect(g.view().task.text).toContain('the fix is out now'); g.play('fix:partner'); if (g.view().phase === 'live') { expect(g.view().task.text).toMatch(/is closed\. Open the partner door again/); expect(g.view().meters![0].text).toContain('installed'); }
    }
    expect(falls).toBeGreaterThan(20); expect(shut).toBeGreaterThan(5);
  });
});

describe('the words around a task', () => {
  it('fit the task that was dealt', () => {
    for (const s of SCENARIOS) for (const side of SIDES) for (const t of tasksOf(s.id, side)) { const v = newGame({ scenario: s.id, side, difficulty: 'guided', seed: 3, task: t.id }).view(); if (v.task.id !== t.id) continue; expect(v.scenario.goal[side]).toBe(v.task.text); expect(v.want).toBe(t.want); }
    const mail = newGame({ scenario: 'trusted-update', side: 'attacker', difficulty: 'standard', seed: 3, task: 'mail' }).view(); expect(mail.want).toBe('mail'); expect(`${mail.scenario.goal.attacker} ${mail.scenario.briefing.attacker} ${mail.goals!.map((g) => g.text)}`).not.toContain('domain controller');
    const parts = newGame({ scenario: 'familiar-face', side: 'attacker', difficulty: 'guided', seed: 1, task: 'classic' }); play(parts, 0.7, false, 'parts', () => {}); if (parts.view().ending!.winner === 'attacker') expect(parts.view().ending!.summary).not.toMatch(/a large payment that/);
  });
  it('are whole sentences: defenses, records and the reason for the grade', () => {
    const marks = new Set<string>(); let lines = 0;
    for (const s of SCENARIOS) for (const side of SIDES) for (const difficulty of LEVELS) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: s.id, side, difficulty, seed }), spy: Game = { ...g, play: (id, w) => { const ev = side === 'defender' ? g.evidence(id) : undefined; for (const l of ev?.lines ?? []) if (!l.who || !['login', 'proof', 'traffic', 'blocked'].includes(ev!.kind)) { lines++; expect(l.what, id).toMatch(/^[^a-z]/); } return g.play(id, w ?? { skill: seed % 2 ? 0.9 : 0.5 }); } };
      if (side === 'attacker') playAttack(spy); else playDefense(spy); const e = g.view().ending!, where = `${s.id} ${side} ${difficulty} ${seed} ${e.grade}: ${e.missed}`;
      for (const t of e.turningPoints) { expect(`${t.title} ${t.lesson}`).not.toMatch(/ran into (second|call|guarded|practiced|short|approved)|harder: | held$/); expect(t.title).toMatch(/^[A-Z]/); }
      if ('ABC'.includes(e.grade)) { marks.add(e.grade); expect(e.missed, where).toMatch(/^[A-Z0-9][^.]+\.$/); expect(e.missed, where).not.toMatch(PLAIN); expect(e.missed, where).toMatch(e.winner !== side ? /only a win/ : e.grade === 'A' ? /an S\b/ : e.grade === 'B' ? /an A\b/ : /a B\b/); } else expect(e.missed, where).toBeUndefined();
    }
    expect(marks.size).toBe(3); expect(lines).toBeGreaterThan(200);
  });
});
