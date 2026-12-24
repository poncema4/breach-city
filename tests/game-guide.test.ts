import { describe, expect, it } from 'vitest';
import { insideOf } from '../src/content/inside';
import { playAttack, playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { DefenseId } from '../src/sim/types';
import type { Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../src/game/types';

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

describe('asking before telling', () => {
  it('offers three open moves with the best one among them, and holds still while the player thinks', () => {
    const places = new Set<number>(); let asked = 0;
    everyGame(3, (g) => {
      for (let n = 0; n < 120 && g.view().phase !== 'over'; n++) {
        const { hint } = g.view(), open = new Set(g.moves().filter((m) => !m.locked).map((m) => m.id));
        if (hint?.choices) {
          asked++;
          expect(hint.choices).toHaveLength(3);
          expect(new Set(hint.choices).size).toBe(3);
          for (const id of hint.choices) { expect(open, id).toContain(id); expect(['settle', 'open-doors']).not.toContain(id); }
          expect(hint.choices).toContain(hint.move);
          places.add(hint.choices.indexOf(hint.move!));
          expect(hint.question).toMatch(/\?$/); expect(words(hint.question!)).toBeLessThanOrEqual(22);
          expect(g.view().hint).toEqual(hint);
        } else expect(hint?.question).toBeUndefined();
        if (hint?.move) g.play(hint.move); else g.advance(5);
      }
    }, ['guided']);
    expect(asked).toBeGreaterThan(150);
    expect([...places].sort()).toEqual([0, 1, 2]);
  });

  it('asks at almost every step of a guided attack, and never outside guided play', () => {
    for (const s of SCENARIOS) {
      const g = start(s.id, 'attacker', 2); let with3 = 0, all = 0;
      while (g.view().phase !== 'over') { all++; if (g.view().hint!.choices) with3++; g.play(g.view().hint!.move!); }
      expect(with3 / all, s.id).toBeGreaterThan(0.75);
      expect(start(s.id, 'attacker', 2, 'standard').view().hint).toBeUndefined();
    }
  });

  it('never offers a choice that loses on the spot', () => {
    for (const s of SCENARIOS) for (const side of SIDES) {
      const line: (string | number)[] = [], replay = () => { const g = start(s.id, side, 4); for (const m of line) if (typeof m === 'number') g.advance(m); else g.play(m); return g; };
      for (let n = 0; n < 22; n++) {
        const g = replay(), { hint, phase } = g.view();
        if (phase === 'over') break;
        for (const id of hint?.choices ?? []) { const t = replay(); t.play(id); const v = t.view(); expect(v.phase === 'over' && v.ending!.winner !== side, `${s.id} ${side} ${id}`).toBe(false); }
        line.push(hint?.move ?? 5);
      }
    }
  });

  it('says why a choice was strong or weak, on the first thing the player sees', () => {
    let good = 0, weak = 0;
    everyGame(3, (g) => {
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const { hint } = g.view(); if (!hint?.move) { g.advance(5); continue; }
        const pick = hint.choices ? hint.choices[n % 3] : hint.move, e = g.play(pick);
        if (!hint.choices || !e.length) continue;
        expect(e[0].feedback, pick).toBeDefined(); expect(e.slice(1).every((x) => !x.feedback)).toBe(true);
        expect(e[0].feedback!.text.match(/[.](\s|$)/g)!.length).toBeLessThanOrEqual(2);
        if (pick === hint.move) expect(e[0].feedback!.good || e[0].feedback!.held).toBe(true);
        if (e[0].feedback!.good) good++; else weak++;
      }
    }, ['guided']);
    expect(good).toBeGreaterThan(50); expect(weak).toBeGreaterThan(50);
    expect(start('invoice', 'attacker', 1, 'standard').play('mail:fin-03')[0].feedback).toBeUndefined();
  });
});

describe('rooms follow the game', () => {
  const room = (g: Game, id: string) => insideOf(id, g.view().rooms?.[id]);
  const names = (g: Game, id: string) => room(g, id).floors.flatMap((f) => f.items.map((x) => x.name));

  it('every room stays well furnished and every move points at something real', () => {
    let pointed = 0;
    everyGame(4, (g) => through(g, (v, moves) => {
      for (const m of moves) if (m.item) { pointed++; const it = insideOf(m.item.room, v.rooms?.[m.item.room]).floors[m.item.floor]?.items[m.item.item]; if (!it) throw new Error(`${m.id} points at nothing`); }
      if (v.minute % 3 === 0) for (const [id, state] of Object.entries(v.rooms!)) {
        const all = insideOf(id, state).floors, list = all.flatMap((f) => f.items);
        if (all.length < 3 || all.length > 4 || all.some((f) => f.items.length < 3 || f.items.length > 5)) throw new Error(`${id} is furnished wrong`);
        if (new Set(list.map((x) => x.name)).size !== list.length) throw new Error(`${id} repeats a name: ${list.map((x) => x.name).join(' | ')}`);
        for (const x of list) if (x.name.length > 48 || /[;\u2014!]|undefined| {2}/.test(x.name + x.about)) throw new Error(`${id}: ${x.name}. ${x.about}`);
      }
    }));
    expect(pointed).toBeGreaterThan(2000);
  });

  it('password moves point at a password, and the backup move at the backups', () => {
    const kind = (m: Move) => insideOf(m.item!.room).floors[m.item!.floor].items[m.item!.item];
    const g = start('invoice', 'attacker', 1, 'guided', []); let checked = 0;
    through(g, (_, moves) => { for (const m of moves) {
      if (m.id.startsWith('memory:') ) { checked++; expect(kind(m).kind, m.id).toBe('key'); expect(m.item!.room).toBe(m.from); }
      if (m.id === 'wreck:backup') expect(kind(m).name).toContain('copies');
    } });
    expect(checked).toBeGreaterThan(0);
  });

  it('does not spoil a machine the attacker has not searched', () => {
    let hidden = 0;
    everyGame(3, (g, side) => { if (side === 'attacker') through(g, (v) => {
      for (const [id, st] of Object.entries(v.rooms!)) {
        if (v.phase === 'over' || !st.unsearched) continue;
        for (const x of insideOf(id, st).floors.flatMap((f) => f.items)) if (x.prize && x.state !== 'taken') { hidden++; expect(x.state, `${id} ${x.name}`).toBe('mystery'); }
        if (id === 'jump') expect(JSON.stringify(insideOf(id, st))).not.toMatch(/Domain administrator login|left his session open/);
      }
      expect(Object.keys(v.rooms!).every((id) => v.hosts[id].known)).toBe(true);
    }); });
    expect(hidden).toBeGreaterThan(200);
  });

  it('shows what was taken, and only what was really there', () => {
    const g = start('invoice', 'attacker', 1, 'guided', []);
    g.play('mail:fin-03'); expect(names(g, 'fin-03').some((n) => n.includes('glow'))).toBe(true);
    g.play('memory:fin-03');
    expect(names(g, 'fin-03')).toEqual(expect.arrayContaining(['Taken: help desk login', 'Taken: laptop admin password', 'Taken: office login']));
    const lp = start('invoice', 'attacker', 1, 'guided', ['least-privilege']);
    lp.play('mail:fin-03'); lp.play('memory:fin-03');
    expect(names(lp, 'fin-03')).toEqual(expect.arrayContaining(['Empty hook: help desk login', 'Empty hook: laptop admin password', 'Taken: office login']));
  });

  it('bought defenses stand in the room, and missing ones leave a gap', () => {
    const bare = start('invoice', 'defender', 1, 'guided', []), full = start('invoice', 'defender', 1, 'guided', ['least-privilege', 'edr', 'mfa', 'immutable-backups', 'app-allowlisting']);
    expect(names(bare, 'fin-01')).toContain('A camera with no cable'); expect(names(full, 'fin-01')).toContain('The guard camera, switched on');
    expect(names(full, 'fin-01')).toContain('Locked cabinet of approved programs'); expect(names(bare, 'fin-01')).not.toContain('Locked cabinet of approved programs');
    expect(names(full, 'fin-03')).toEqual(expect.arrayContaining(['Empty hook: help desk login', 'Empty hook: laptop admin password']));
    expect(names(bare, 'fin-03').join()).not.toContain('Empty hook');
    expect(names(bare, 'jump')).toContain('Second lock, never fitted'); expect(names(full, 'jump')).toContain('Second lock, wants a physical key');
    expect(names(full, 'backup')).toContain('Time lock, running');
  });

  it('an attacker cannot read hidden defenses or the forgotten account from the rooms', () => {
    const a = start('invoice', 'attacker', 1, 'standard', []), b = start('invoice', 'attacker', 1, 'standard', ['mfa', 'edr', 'patching', 'logging']);
    expect(JSON.stringify(a.view().rooms)).toBe(JSON.stringify(b.view().rooms));
    const d = start('forgotten-login', 'defender', 1, 'guided', []);
    expect(names(d, 'vpn').join()).not.toMatch(/contractor/i);
    d.play('open-doors'); d.play('review-accounts');
    if (d.view().phase === 'live') { expect(names(d, 'vpn').join()).toMatch(/contractor/i); d.play('disable:contractor'); expect(names(d, 'vpn')).toContain('Empty hook: old contractor login'); }
  });

  it('files are locked after encryption', () => {
    const g = start('invoice', 'defender', 1, 'expert', []); g.play('open-doors'); while (g.view().phase === 'live') g.advance(20);
    expect(g.view().hosts.files.status).toBe('encrypted');
    expect(names(g, 'files').filter((n) => n.startsWith('Locked: ')).length).toBeGreaterThan(2);
  });
});
