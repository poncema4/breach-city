import { describe, expect, it } from 'vitest';
import { playDefense } from '../src/game/bots';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Alert, Game } from '../src/game/types';
import { HOSTS } from '../src/sim/world';
import { told } from '../src/tools/blue/evidence';

/** What the sixth player ran into: two screens that told two different stories about the same thing. */

const LEVELS = ['guided', 'standard', 'expert'] as const, codes = HOSTS.map((h) => [h.id, h.name] as const);
type Id = (typeof SCENARIOS)[number]['id'];
/** A defender who checks everything, cuts what is proven, and calls `each` before every choice. */
function defend(id: Id, difficulty: (typeof LEVELS)[number], seed: number, each: (g: Game) => boolean | void, rebuild = false): Game {
  const g = newGame({ scenario: id, side: 'defender', difficulty, seed }); g.play(START);
  for (let n = 0; n < 220 && g.view().phase !== 'over'; n++) {
    if (each(g)) continue;
    const ms = g.moves().filter((m) => !m.locked), v = g.view();
    const next = ms.find((m) => m.id.startsWith('isolate:') && v.hosts[m.to!].status === 'compromised') ?? (rebuild ? ms.find((m) => m.id.startsWith('restore:') && v.hosts[m.to!].status === 'isolated') : undefined) ?? ms.find((m) => m.id === 'fix:partner') ?? ms.find((m) => m.id.startsWith('check:'));
    if (next) g.play(next.id, { skill: 0.9 }); else g.advance(10);
  }
  return g;
}

describe('no two screens disagree', () => {
  it('never names a machine that is switched off as the source of something new', () => {
    const wrong: string[] = []; let cuts = 0;
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 14; seed++) {
      const off = new Map<string, number>(), seen = new Set<string>();
      defend(s.id, d, seed, (g) => {
        const v = g.view();
        for (const [h, name] of codes) if (v.hosts[h].status === 'isolated') { if (!off.has(h)) { off.set(h, v.minute); cuts++; } for (const a of v.alerts) if (!seen.has(a.id) && a.minute > off.get(h)! && a.raw.includes(`Source ${name}.`) && a.host !== h && !a.raw.includes('Recorded before')) wrong.push(`${s.id} ${d} ${seed} ${a.raw}`); } else off.delete(h);
        v.alerts.forEach((a) => seen.add(a.id));
      });
    }
    expect(cuts).toBeGreaterThan(100); expect(wrong).toEqual([]);
  }, 180000);

  it('shows the defenses that are there when a player listens for them', () => {
    let n = 0;
    for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: 'forgotten-login', side: 'attacker', difficulty: 'standard', seed });
      for (let k = 0; k < 12 && g.view().phase === 'live'; k++) {
        const study = g.moves().find((m) => m.id === 'study' && !m.locked);
        if (study) { const names = g.evidence('study')?.lines.map((l) => l.who) ?? ['no list']; g.play('study'); const v = g.view(); if (v.phase === 'live') { expect(names).toHaveLength(v.defenses.length); n++; } break; }
        const m = g.moves().find((x) => x.group === 'get-in' && !x.locked); if (!m) break; g.play(m.id, { skill: 1 });
      }
    }
    expect(n).toBeGreaterThan(5);
  });

  it('says in one voice that an alert was harmless and somebody was there all the same', () => {
    let n = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 40; seed++) defend(s.id, 'standard', seed, (g) => {
      const m = g.moves().find((x) => x.id.startsWith('check:') && !x.locked); if (!m) return;
      const ev = g.evidence(m.id)!, events = g.play(m.id, { skill: 0.9 }), a = g.view().alerts.find((x) => `check:${x.id}` === m.id)!;
      if (/harmless|was nothing/.test(a.finding ?? '') && a.finding!.includes('Someone else controls')) {
        n++; expect(a.beside).toBe(true); expect(events[0].title).toMatch(/^You find an intruder/); expect(told(ev, true)).not.toMatch(/no honest reason/);
      }
      return true;
    });
    expect(n).toBeGreaterThan(3);
  }, 60000);

  it('offers what helps against a stolen name, and does not call it solved when a machine is unplugged', () => {
    let named = 0, cut = 0;
    for (const d of LEVELS) for (let seed = 0; seed < 40; seed++) {
      let done = false;
      defend('help-desk-call', d, seed, (g) => {
        const v = g.view(), stolen = (a: Alert) => a.state === 'confirmed' && !!a.finding?.includes('administrator login'), a = v.alerts.find(stolen); if (!a || done) return;
        named++; done = true; expect(a.cure).toBe('signout:admins'); expect(g.moves().some((m) => m.id === a.cure && !m.locked)).toBe(true);
        const m = g.moves().find((x) => x.id === `isolate:${a.host}` && !x.locked); if (!m || v.hosts[a.host].status === 'compromised') return;
        g.play(m.id, { skill: 0.9 }); const w = g.view(); if (w.phase !== 'live' || w.hosts[a.host].status !== 'isolated') return true;
        cut++; expect(w.alerts.find((x) => x.id === a.id)!.state).toBe('confirmed');
        g.play('signout:admins', { skill: 0.9 }); if (g.view().phase === 'live') expect(g.view().alerts.find((x) => x.id === a.id)!.state).toBe('closed');
        return true;
      });
    }
    expect(named).toBeGreaterThan(20); expect(cut).toBeGreaterThan(5);
  }, 60000);

  it('keeps a hole shut after the fix, and tells about everybody who came back', () => {
    const gives: string[] = []; let fixed = 0, back = 0;
    for (const d of LEVELS) for (let seed = 0; seed < 40; seed++) {
      const g = defend('unlocked-window', d, seed, () => {}, true), h = g.history(), at = h.find((e) => e.title === 'You install the fix'); if (at) fixed++;
      if (at && h.some((e) => e.index > at.index && /The window (gives way|sticks)/.test(e.title))) gives.push(`${d} ${seed}`);
      const built = h.find((e) => e.title === 'You rebuild the partner gateway'), again = built && h.find((e) => e.index > built.index && e.side === 'attacker' && e.effects.some((f) => f.host === 'partner' && f.status === 'compromised'));
      if (again && g.view().ending) { back++; expect(g.view().ending!.turningPoints.map((t) => t.title), `${d} ${seed}`).toContain('They came back to the partner gateway'); }
    }
    expect(fixed).toBeGreaterThan(20); expect(gives).toEqual([]); expect(back).toBeGreaterThan(5);
  }, 90000);

  it('never says that the desk is empty while somebody is still inside', () => {
    let held = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 25; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'standard', seed }); playDefense(g);
      const inside = new Map<string, boolean>(); for (const x of g.history()) for (const f of x.effects) inside.set(f.host, f.status === 'compromised');
      if (g.view().ending!.winner === 'defender' && [...inside.values()].some(Boolean)) { held++; expect(g.history().at(-1)!.detail).not.toMatch(/Nothing is left open|no way back in/); }
    }
    expect(held).toBeGreaterThan(3);
  }, 90000);

  it('warns a caller who waits, instead of saying that nobody noticed', () => {
    let n = 0;
    for (let seed = 0; seed < 30; seed++) {
      const g = newGame({ scenario: 'familiar-face', side: 'attacker', difficulty: 'standard', seed });
      for (let k = 0; k < 14 && g.view().phase === 'live'; k++) { const v = g.view(), text = v.meters?.map((m) => m.text).join(' ') ?? ''; if (text.includes('odd message')) { n++; expect(v.risk).toMatch(/risky/); } const m = g.moves().find((x) => !x.locked && /^(chain|voice|write|text|favor)/.test(x.id)) ?? g.moves().find((x) => !x.locked)!; g.play(m.id); }
    }
    expect(n).toBeGreaterThan(3);
  });
});
