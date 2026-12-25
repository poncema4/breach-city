import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game } from '../src/game/types';

/** What the fifth player ran into: things that came undone by themselves, and words that did not fit what had happened. */

type Day = { g: Game; cuts: Set<string>; back: string[]; wrongExcuse: string[]; aim: string[]; stale: string[] };
/** Checks every alert, cuts off what is proven, and rebuilds it when `rebuild` says so. */
function watch(id: (typeof SCENARIOS)[number]['id'], difficulty: 'guided' | 'standard' | 'expert', seed: number, rebuild: boolean): Day {
  const g = newGame({ scenario: id, side: 'defender', difficulty, seed }), d: Day = { g, cuts: new Set(), back: [], wrongExcuse: [], aim: [], stale: [] }; g.play(START);
  const off = new Set<string>();
  for (let n = 0; n < 220 && g.view().phase !== 'over'; n++) {
    const v = g.view(), ms = g.moves().filter((m) => !m.locked);
    for (const h of off) if (v.hosts[h].status !== 'isolated') { d.back.push(`${id} ${difficulty} ${seed} ${h}`); off.delete(h); }
    const guest = v.alerts.find((a) => a.state === 'confirmed' && a.finding?.includes('guest login'));
    if (guest && guest.about !== 'partner') d.aim.push(`${difficulty} ${seed}`);
    const bad = Object.keys(v.hosts).find((h) => v.hosts[h].status === 'compromised' && ms.some((m) => m.id === `isolate:${h}`)) ?? (guest && ms.some((m) => m.id === 'isolate:partner') ? 'partner' : undefined);
    if (bad) { g.play(`isolate:${bad}`, { skill: 0.9 }); if (g.view().hosts[bad].status === 'isolated') { off.add(bad); d.cuts.add(bad); } continue; }
    const fix = rebuild && ms.find((m) => m.id.startsWith('restore:'));
    if (fix) {
      off.delete(fix.to!); g.play(fix.id, { skill: 0.9 });
      // A machine that was set up again has nothing left to deal with, and the list has to say the same.
      // The warning about the hole is the exception: a rebuilt gateway still has it until the fix is in.
      if (g.view().phase === 'live') for (const a of g.view().alerts) if (a.state === 'confirmed' && (a.about ?? a.host) === fix.to && a.minute < g.view().minute - 40 && !(/made public/.test(a.title) && !g.history().some((e) => /You install the fix/.test(e.title)))) d.stale.push(`${id} ${seed} ${a.title}`);
      continue;
    }
    // People are asked first, because what they say has to be true as well.
    const call = ms.find((m) => m.id.startsWith('call:') && v.alerts.some((a) => a.host === m.to && a.state === 'new' && a.ask)), check = ms.find((m) => m.id.startsWith('check:'));
    if (call || check) g.play((call ?? check)!.id, { skill: 0.9 }); else g.advance(10);
  }
  return d;
}
const all = (rebuild: boolean, seeds: number, only?: string) => SCENARIOS.filter((s) => !only || s.id === only).flatMap((s) => (['guided', 'standard', 'expert'] as const).flatMap((d) => Array.from({ length: seeds }, (_, i) => watch(s.id, d, i, rebuild))));

describe('the game tells the truth', () => {
  it('never puts a machine back on the network that the player cut off', () => {
    const days = all(false, 14); expect(days.filter((d) => d.cuts.size).length).toBeGreaterThan(100);
    expect(days.flatMap((d) => d.back)).toEqual([]);
  }, 180000); // a slowed-down laptop needs more than a minute
  it('points a stolen guest login at the gateway, and closes the alert when the gateway is set up again', () => {
    const days = all(true, 40, 'unlocked-window'); expect(days.filter((d) => d.cuts.has('partner')).length).toBeGreaterThan(20);
    expect(days.flatMap((d) => d.aim)).toEqual([]); expect(days.flatMap((d) => d.stale)).toEqual([]);
  }, 60000);
  it('counts machines and not cuts, and never claims a clean end while somebody is inside', () => {
    let many = 0, held = 0;
    for (const { g, cuts } of all(true, 16)) {
      const e = g.view().ending; if (!e || e.winner !== 'defender') continue;
      const n = Number(/you cut off (\d+) machines/.exec(e.summary)?.[1] ?? 0); if (n) { many++; expect(n, e.summary).toBeLessThanOrEqual(cuts.size); }
      const inside = new Map<string, boolean>(); for (const x of g.history()) for (const f of x.effects) inside.set(f.host, f.status === 'compromised' || f.status === 'healthy' && x.side === 'attacker');
      if ([...inside.values()].some(Boolean)) { held++; expect(e.turningPoints.map((t) => t.lesson).join(' ')).not.toMatch(/nothing left to hold on to/); expect(e.summary).not.toMatch(/pushed them out of (it|every one)/); }
    }
    expect(many).toBeGreaterThan(5); expect(held).toBeGreaterThan(3);
  }, 60000);
});
