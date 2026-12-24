import { describe, expect, it } from 'vitest';
import { playAttack, playDefense } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { FAMILIES } from '../src/game/rooms';
import { SCENARIOS } from '../src/game/scenarios';
import { STORIES } from '../src/game/stories';
import type { Difficulty, Game, ScenarioId, Side } from '../src/game/types';
import type { DefenseId } from '../src/sim/types';
import { HOSTS } from '../src/sim/world';

const NEW: ScenarioId[] = ['cold-port', 'help-desk-call', 'familiar-face', 'unlocked-window'];
const start = (scenario: ScenarioId, side: Side, seed = 1, difficulty: Difficulty = 'guided', defenses?: DefenseId[]) => newGame({ scenario, side, difficulty, seed }, defenses ? { defenses } : {});
/** Every move is done with the same care. */
const withSkill = (g: Game, skill?: number): Game => ({ ...g, play: (id) => g.play(id, skill === undefined ? undefined : { skill }) });
const play = (g: Game) => { if (g.view().side === 'attacker') playAttack(g); else playDefense(g); return g.view().ending!; };

describe('hands-on work', () => {
  it('changes nothing at one half, which is also what no work at all means', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) {
      const a = start(s.id, side, 5), b = start(s.id, side, 5); play(a); play(withSkill(b, 0.5));
      expect(JSON.stringify(b.history()), `${s.id} ${side}`).toBe(JSON.stringify(a.history()));
    }
  });
  it('gives the same game for the same work', () => { const run = () => { const g = start('invoice', 'attacker', 7); play(withSkill(g, 0.83)); return JSON.stringify(g.history()); }; expect(run()).toBe(run()); });
  it('makes clean work quieter and clumsy work louder', () => {
    // Where most of the work is talking, a clumsy player is hung up on before anything loud can happen.
    for (const s of SCENARIOS.filter((x) => !['help-desk-call', 'familiar-face', 'helpful-assistant'].includes(x.id))) {
      const heat = (skill: number) => { let sum = 0; for (let seed = 0; seed < 12; seed++) { const g = start(s.id, 'attacker', seed); for (let n = 0; n < 4 && g.view().phase === 'live'; n++) g.play(g.view().hint!.move!, { skill }); sum += g.view().heat; } return sum; };
      expect(heat(0.95), s.id).toBeLessThan(heat(0.1));
    }
  });
  it('helps a careful defender and never lets a clumsy one believe a false finding', () => {
    const wins = (skill: number) => { let n = 0; for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) if (play(withSkill(start(s.id, 'defender', seed, 'standard'), skill)).winner === 'defender') n++; return n; };
    expect(wins(0.9)).toBeGreaterThan(wins(0.1));
    for (let seed = 0; seed < 12; seed++) {
      const g = start('invoice', 'defender', seed); g.play('open-doors');
      while (g.view().phase === 'live') { const a = g.view().alerts.find((x) => x.state === 'new'); if (!a) { g.advance(5); continue; } const all = g.play(`check:${a.id}`, { skill: 0 }), e = all[0]; if (e?.title.startsWith('You are not sure') && !all.some((x) => x.title === 'A colleague looks with you') && g.view().phase === 'live' && g.view().hosts[a.host].status !== 'isolated') expect(g.view().alerts.find((x) => x.id === a.id)!.state).toBe('new'); }
    }
  });
});

describe('every move has a tool', () => {
  it('belongs to one known family, and its clues are about real things', () => {
    const known: Record<Side, Set<string>> = { attacker: new Set(Object.keys(FAMILIES.attacker)), defender: new Set(Object.keys(FAMILIES.defender)) }; let clues = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 3; seed++) {
      const g = start(s.id, side, seed); let n = 0;
      play({ ...g, play: (id, w) => { if (n++ % 2 === 0) for (const m of g.moves()) { expect(known[side], `${s.id} ${m.id}`).toContain(m.family!); for (const c of m.clues ?? []) { clues++; expect(c.label && c.text).toBeTruthy(); expect(c.text).not.toMatch(/undefined|[;!\u2014]/); } } return g.play(id, w); } });
    }
    expect(clues).toBeGreaterThan(500);
  });
});

describe('the port', () => {
  it('has a wall of its own', () => {
    // Whoever has the login of a port operator still stands in front of the guard.
    let met = 0;
    for (let seed = 0; seed < 12; seed++) { const g = start('cold-port', 'attacker', seed, 'guided', ['ot-segmentation']); play(g); if (g.history().some((e) => e.by === 'ot-segmentation')) met++; }
    expect(met).toBeGreaterThan(3);
  });
  it('raising its bridge keeps the attacker out, costs work, and can be undone', () => {
    const g = start('cold-port', 'defender', 3, 'guided', []); g.play('open-doors');
    const before = g.view().uptime; g.play('raise-port'); g.advance(60);
    expect(g.view().uptime).toBeLessThan(before);
    expect(g.view().meters!.find((m) => m.id === 'port')!.value).toBeLessThan(100);
    expect(g.moves().some((m) => m.id === 'lower-port')).toBe(true);
    g.play('lower-port'); expect(g.moves().some((m) => m.id === 'raise-port')).toBe(true);
  });
  it('never hurts anyone, whatever the attacker does', () => {
    for (let seed = 0; seed < 10; seed++) { const g = start('cold-port', 'attacker', seed); play(g); expect(JSON.stringify(g.history())).not.toMatch(/injur|killed|crush|wounded/i); expect(g.view().hosts.safety.status).toBe('healthy'); }
  });
});

describe('stories told in steps', () => {
  it('closes and opens the right ways', () => {
    const blockedBy = (scenario: ScenarioId, d: DefenseId) => { const got = new Set<string>(); for (let seed = 0; seed < 8; seed++) { const g = start(scenario, 'attacker', seed, 'guided', [d]); play(g); for (const e of g.history()) if (e.outcome === 'blocked') got.add(e.by!); } return got; };
    for (const [s, d] of [['help-desk-call', 'desk-checks'], ['help-desk-call', 'phishing-resistant'], ['familiar-face', 'call-back'], ['familiar-face', 'two-approvers'], ['unlocked-window', 'data-cleanup'], ['cold-port', 'ot-segmentation']] as [ScenarioId, DefenseId][]) expect([...blockedBy(s, d)], `${s} ${d}`).toContain(d);
  });
  it('wins even when any one defense is on', () => {
    for (const id of NEW) for (const d of STORIES[id]!.shop) { let wins = 0; for (let seed = 0; seed < 10; seed++) if (play(start(id, 'attacker', seed, 'guided', [d])).winner === 'attacker') wins++; expect(wins, `${id} against ${d}`).toBeGreaterThan(0); }
  });
  it('shows a meter for what matters, and tells the city what to show', () => {
    const shown = new Set<string>();
    for (const id of NEW) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 8; seed++) {
      const g = start(id, side, seed); play(g); for (const e of g.history()) if (e.show) shown.add(e.show);
      for (const m of g.view().meters ?? []) { expect(m.value).toBeGreaterThanOrEqual(0); expect(m.value).toBeLessThanOrEqual(100); expect(m.text && m.label).toBeTruthy(); }
    }
    for (const x of ['call', 'message', 'money', 'port-stops', 'fix-arrives']) expect([...shown]).toContain(x);
  });
  it('reports facts that agree with the story', () => {
    for (const id of NEW) for (const side of ['attacker', 'defender'] as Side[]) for (const level of ['guided', 'expert'] as Difficulty[]) for (let seed = 0; seed < 8; seed++) {
      const e = play(newGame({ scenario: id, side, difficulty: level, seed, task: 'classic' })), fact = (label: string) => e.facts!.find((f) => f.label.includes(label))?.value;
      expect(e.facts, id).toHaveLength(4); for (const f of e.facts!) expect(`${f.value}${f.label}`).not.toMatch(/undefined|NaN/);
      // A company that switched itself off lost nothing to anybody else.
      const won = e.winner === 'attacker' && e.title !== 'The city stopped itself';
      if (id === 'cold-port') { expect(fact('the port') === 'Stopped').toBe(won); if (/spare copy (survived|is untouched)/.test(e.summary)) expect(fact('spare copy')).toBe('Safe'); if (/no spare copy|spare copy is gone/.test(e.summary)) expect(fact('spare copy')).toBe('Deleted'); }
      if (id === 'familiar-face') expect(fact('money') === 'Gone').toBe(won);
      if (id === 'unlocked-window') expect(fact('stolen')!.startsWith('0')).toBe(!won);
      if (id === 'help-desk-call' && won) expect(fact('customer list')).toBe('Stolen');
    }
  });
  it('tells an attacker that security acts, and not what security learned', () => {
    for (const id of NEW) for (let seed = 0; seed < 8; seed++) { const g = start(id, 'attacker', seed, 'standard'); play(g); for (const e of g.history()) if (e.side === 'defender' && e.seen && e.outcome !== 'info') expect(e.title, id).toMatch(/Security|security team/); }
  });
  it('knows every machine it speaks of', () => { const ids = new Set(HOSTS.map((h) => h.id)); for (const id of NEW) { const s = STORIES[id]!; for (const x of [...s.steps, ...s.cares]) for (const h of [x.to, x.spot?.[0]]) if (h && h !== 'internet') expect(ids, `${id} ${x.id}`).toContain(h); for (const h of s.cast ?? []) expect(ids).toContain(h); } });
});
