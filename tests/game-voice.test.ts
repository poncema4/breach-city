import { describe, expect, it } from 'vitest';
import { insideOf, personAt } from '../src/content/inside';
import { playAttack, playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { whoLong, whoShort } from '../src/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { DefenseId } from '../src/sim/types';
import type { Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../src/game/types';
import { HOSTS } from '../src/sim/world';

const SIDES: Side[] = ['attacker', 'defender'];
const start = (scenario: ScenarioId, side: Side, seed = 1, difficulty: Difficulty = 'guided', defenses?: DefenseId[]) => newGame({ scenario, side, difficulty, seed }, defenses ? { defenses } : {});
const words = (t: string) => t.trim().split(/\s+/).length;

/** Plays a game and lets a test look at every stop. */
function through(g: Game, look: (v: GameView, moves: Move[]) => void, seen: (e: GameEvent[]) => void = () => {}): void {
  let n = 0;
  const spy: Game = { ...g, play: (id) => { if (n++ % 2 === 0) look(g.view(), g.moves()); const e = g.play(id); seen(e); return e; }, advance: (m) => { const e = g.advance(m); seen(e); return e; } };
  if (g.view().side === 'attacker') playAttack(spy); else playDefense(spy);
  look(g.view(), g.moves());
}
const everyGame = (seeds: number, run: (g: Game, side: Side, scenario: ScenarioId) => void, levels: Difficulty[] = ['guided', 'expert']) => {
  for (const s of SCENARIOS) for (const side of SIDES) for (let seed = 0; seed < seeds; seed++) run(start(s.id, side, seed, levels[seed % levels.length]), side, s.id);
};

describe('an honest story', () => {
  it('says "you knew" when the player had proof and did nothing', () => {
    let told = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) {
      const g = start(s.id, 'defender', seed, 'guided', []), proof = new Set<string>(); g.play('open-doors');
      while (g.view().phase === 'live') { const a = g.view().alerts.find((x) => x.state === 'new'); if (a) g.play(`check:${a.id}`); else g.advance(5); for (const h of Object.values(g.view().hosts)) if (h.status === 'compromised') proof.add(whoLong(h.id).match(/\((.+)\)/)?.[1] ?? h.id); }
      const e = g.view().ending!; if (e.winner !== 'attacker' || !proof.size) continue;
      if (e.turningPoints.some((t) => t.title.startsWith('You knew about'))) told++;
      for (const t of e.turningPoints) if (t.lesson.includes('never checked')) for (const code of proof) expect(t.lesson).not.toContain(code);
    }
    expect(told).toBeGreaterThan(20);
  });

  it('never says that one cut ended an attack that went on', () => {
    everyGame(6, (g, side) => { if (side === 'defender') { playDefense(g); const e = g.view().ending!; for (const t of e.turningPoints) { expect(t.lesson).not.toMatch(/ends attacks/); if (e.winner === 'attacker') expect(t.lesson).not.toContain('nothing left to hold on to'); } } });
  });

  it('closes alerts about a machine that was dealt with, and marks machines the evidence names', () => {
    let closed = 0, pointed = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) {
      const g = start(s.id, 'defender', seed, 'standard');
      through(g, (v) => {
        if (v.phase !== 'live') return;
        for (const a of v.alerts) {
          if (v.hosts[a.host].status === 'isolated') { closed++; expect(['new', 'confirmed']).not.toContain(a.state); expect(a.finding).toBeTruthy(); }
        }
        for (const h of Object.values(v.hosts)) if (h.facts.some((f) => f.label === 'Evidence')) { pointed++; expect(h.status).toBe('suspicious'); expect(v.alerts.some((a) => a.mentions!.includes(h.id)) || g.history().some((e) => e.seen && e.mentions!.includes(h.id))).toBe(true); }
      });
    }
    expect(closed).toBeGreaterThan(20); expect(pointed).toBeGreaterThan(30);
  });

  it('the meter knows what just happened', () => {
    let cuts = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) {
      const g = start(s.id, 'attacker', seed);
      const spy: Game = { ...g, play: (id) => { const e = g.play(id), last = e.at(-1); if (last?.title.startsWith('Security cuts off')) { cuts++; expect(g.view().heat).toBeGreaterThanOrEqual(60); } for (const x of e) if (x.side === 'defender' && x.outcome !== 'info') expect(x.title).toMatch(/Security|security team/); return e; } };
      playAttack(spy);
      const v = g.view(), lost = v.ending!.uptime; expect(lost).toBeLessThanOrEqual(100);
    }
    expect(cuts).toBeGreaterThanOrEqual(0);
  });

  it('counts the way in and the damage as two things', () => {
    const g = start('invoice', 'attacker', 1, 'guided', []); playAttack(g);
    expect(g.view().ending!.summary).toMatch(/\d+ machines? to break in, \d+ locked/);
  });
});

describe('the voice', () => {
  /** Everything a player can read in a game, without the raw tool lines. */
  function texts(g: Game): string[] {
    const all = new Set<string>();
    through(g, (v, moves) => {
      for (const m of moves) { all.add(m.label); all.add(m.why); if (m.locked) all.add(m.locked); }
      for (const a of v.alerts) { all.add(a.title); all.add(a.plain); if (a.finding) all.add(a.finding); }
      for (const h of Object.values(v.hosts)) for (const f of h.facts) { all.add(f.label); all.add(f.value); }
      if (v.hint) { all.add(v.hint.text); if (v.hint.question) all.add(v.hint.question); }
      if (v.ending) { all.add(v.ending.summary); for (const t of v.ending.turningPoints) { all.add(t.title); all.add(t.lesson); } }
    });
    for (const e of g.history()) { all.add(e.title); all.add(e.detail); }
    return [...all];
  }

  it('is "you" for the attacker and "they" in the replay for a defender', () => {
    // A short game can be told entirely by the person who was called, so this is asked of each story and not of each game.
    const told = new Set<string>();
    everyGame(4, (g, side, scenario) => {
      if (side === 'attacker') playAttack(g); else playDefense(g);
      const mine = g.history().filter((e) => e.side === 'attacker');
      for (const e of mine) if (side === 'attacker') { expect(e.title).not.toMatch(/^They |the attacker|the intruder/i); expect(e.detail).not.toMatch(/the attacker|the intruder/i); } else expect(`${e.title} ${e.detail}`).not.toMatch(/\b(You|you|your)\b/);
      if (mine.some((e) => e.title.startsWith(side === 'attacker' ? 'You ' : 'They '))) told.add(`${scenario} ${side}`);
    });
    expect(told.size).toBe(SCENARIOS.length * SIDES.length);
  });

  it('puts the person before the code, and uses hours and minutes', () => {
    everyGame(3, (g) => { for (const t of texts(g)) {
      for (const m of t.matchAll(/[A-Z]{3}-\d\d/g)) expect(t[m.index - 1], t).toBe('(');
      expect(t).not.toMatch(/\bminute \d/); expect(t).not.toMatch(/used in Servers/);
    } });
  });

  it('names people the way their rooms do', () => {
    expect(whoLong('fin-03')).toBe('Nadia in accounts payable (FIN-03)'); expect(whoShort('fin-03')).toBe('Nadia, FIN-03');
    expect(whoLong('dc')).toBe('the domain controller'); expect(whoShort('dsp-04')).toBe('Night shift, DSP-04');
    for (const h of HOSTS) if (h.kind === 'workstation') { const p = personAt(h.id); expect(whoLong(h.id)).toContain(`(${h.name})`); if (p) { expect(whoLong(h.id).startsWith(`${p} `)).toBe(true); expect(insideOf(h.id).floors.flatMap((f) => f.items).some((x) => x.kind === 'person' && x.name.startsWith(p))).toBe(true); } expect(whoLong(h.id)).not.toContain('undefined'); }
  });

  it('keeps every reason short', () => {
    everyGame(3, (g) => through(g, (_, moves) => { for (const m of moves) { expect(words(m.why), m.why).toBeLessThanOrEqual(22); expect(m.why).toMatch(/[.]$/); } }));
  });

  it('knows which machines a text names, and folds alike moves', () => {
    const g = start('invoice', 'attacker', 1, 'guided', []); g.play('mail:fin-03'); const e = g.play('look:fin-03');
    expect(e.find((x) => x.title.startsWith('You look around'))!.mentions).toContain('fin-03');
    g.play('memory:fin-03');
    const take = g.moves().filter((m) => m.family === 'take-over-laptop'); expect(take.length).toBeGreaterThan(3); expect(new Set(take.map((m) => m.to)).size).toBe(take.length);
    for (const s of SCENARIOS) for (const m of start(s.id, 'attacker').moves()) if (m.family) expect(m.family).toMatch(/^[a-z-]+$/);
  });
});
