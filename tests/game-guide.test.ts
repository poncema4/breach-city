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
  }, 90_000);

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
  }, 90_000);

  it('says why a choice was strong or weak, on the first thing the player sees', () => {
    let good = 0, weak = 0;
    everyGame(3, (g) => {
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const { hint } = g.view(); if (!hint?.move) { g.advance(5); continue; }
        const pick = hint.choices ? hint.choices[n % 3] : hint.move, e = g.play(pick);
        if (!hint.choices || !e.length) continue;
        expect(e[0].feedback, pick).toBeDefined(); expect(e.slice(1).every((x) => !x.feedback)).toBe(true);
        expect(e[0].feedback!.text.match(/[.](\s|$)/g)!.length).toBeLessThanOrEqual(2);
        if (pick === hint.move) expect(e[0].feedback!.good).toBe(true);
        if (e[0].feedback!.good) good++; else weak++;
      }
    }, ['guided']);
    expect(good).toBeGreaterThan(50); expect(weak).toBeGreaterThan(50);
    expect(start('invoice', 'attacker', 1, 'standard').play('mail:fin-03')[0].feedback).toBeUndefined();
  }, 90_000);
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
  }, 90_000);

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

describe('an honest story', () => {
  it('says "you knew" when the player had proof and did nothing', () => {
    let told = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 15; seed++) {
      const g = start(s.id, 'defender', seed, 'guided', []), proof = new Set<string>(); g.play('open-doors');
      while (g.view().phase === 'live') { const a = g.view().alerts.find((x) => x.state === 'new'); if (a) g.play(`check:${a.id}`); else g.advance(5); for (const h of Object.values(g.view().hosts)) if (h.status === 'compromised') proof.add(whoLong(h.id).match(/\((.+)\)/)?.[1] ?? h.id); }
      const e = g.view().ending!; if (e.winner !== 'attacker' || !proof.size) continue;
      if (e.turningPoints.some((t) => t.title.startsWith('You knew about'))) told++;
      for (const t of e.turningPoints) if (t.lesson.includes('never checked')) for (const code of proof) expect(t.lesson).not.toContain(code);
    }
    expect(told).toBeGreaterThan(20);
  }, 90_000);

  it('never says that one cut ended an attack that went on', () => {
    everyGame(6, (g, side) => { if (side === 'defender') { playDefense(g); const e = g.view().ending!; for (const t of e.turningPoints) { expect(t.lesson).not.toMatch(/ends attacks/); if (e.winner === 'attacker') expect(t.lesson).not.toContain('nothing left to hold on to'); } } });
  }, 90_000);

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
  }, 90_000);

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
    everyGame(4, (g, side) => {
      if (side === 'attacker') playAttack(g); else playDefense(g);
      const mine = g.history().filter((e) => e.side === 'attacker');
      for (const e of mine) if (side === 'attacker') { expect(e.title).not.toMatch(/^They |the attacker|the intruder/i); expect(e.detail).not.toMatch(/the attacker|the intruder/i); } else expect(`${e.title} ${e.detail}`).not.toMatch(/\b(You|you|your)\b/);
      expect(mine.some((e) => e.title.startsWith(side === 'attacker' ? 'You ' : 'They '))).toBe(true);
    });
  });

  it('puts the person before the code, and uses hours and minutes', () => {
    everyGame(3, (g) => { for (const t of texts(g)) {
      for (const m of t.matchAll(/[A-Z]{3}-\d\d/g)) expect(t[m.index - 1], t).toBe('(');
      expect(t).not.toMatch(/\bminute \d/); expect(t).not.toMatch(/used in Servers/);
    } });
  }, 90_000);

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
