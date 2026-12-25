import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game } from '../src/game/types';

/** What the ninth player ran into: two places that told opposite stories about one event, and blame for what the attackers did. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const live = (g: Game) => g.view().phase === 'live';
const start = (scenario: Id, difficulty: (typeof LEVELS)[number], seed: number, buy: string[] = []) => { const g = newGame({ scenario, side: 'defender', difficulty, seed }); for (const b of buy) if (g.moves().some((m) => m.id === `buy:${b}` && !m.locked)) g.play(`buy:${b}`); g.play(START); return g; };

describe('one event has one story', () => {
  it('never says that nobody got in and finds an intruder in the same record', () => {
    let both = 0; const wrong: string[] = [];
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 6; seed++) {
      const g = start(s.id, d, seed);
      for (let n = 0; n < 60 && live(g); n++) {
        g.advance(25); if (n % 4) continue;
        for (const m of g.moves().filter((x) => !x.locked && /^(check|call|look|ring):/.test(x.id))) {
          const ev = g.evidence(m.id); if (ev?.leads !== 'intruder') continue; both++;
          for (const l of ev.lines) if (l.odd && /stopped before anyone got in|and he has a ticket for it|she approved it herself|confirmed the message|Everything was planned/.test(l.because ?? '')) wrong.push(`${s.id} ${d} ${seed} ${m.id}: ${l.what} | ${l.because}`);
        }
      }
    }
    expect(both).toBeGreaterThan(100); expect(wrong.slice(0, 6)).toEqual([]);
  }, 60000);

  it('says that a stopped try was stopped, also when somebody else is inside by now', () => {
    let n = 0; const wrong: string[] = [];
    for (const id of ['cold-port', 'unlocked-window'] as const) for (let seed = 0; seed < 30; seed++) {
      const g = start(id, 'expert', seed, ['mfa', 'edr']); let done = false;
      for (let k = 0; k < 30 && !done && live(g); k++) {
        g.advance(15);
        for (const a of g.view().alerts.filter((x) => x.state === 'new')) {
          const move = `check:${a.id}`, ev = g.moves().some((m) => m.id === move && !m.locked) ? g.evidence(move) : undefined;
          if (!ev?.lines.some((l) => /This try was stopped/.test(l.because ?? ''))) continue;
          n++; done = true; g.play(move, { skill: 0.9 }); const f = g.view().alerts.find((x) => x.id === a.id)!.finding ?? '';
          if (!/^This try was stopped\. Somebody got in another way since then\. Someone else controls/.test(f)) wrong.push(`${id} ${seed} ${f}`); break;
        }
      }
    }
    expect(n).toBeGreaterThan(3); expect(wrong).toEqual([]);
  }, 60000);
});

describe('blame goes where it belongs', () => {
  it('does not call a blackout by the attackers the price of safety', () => {
    let dark = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 10; seed++) {
      const g = start(s.id, 'standard', seed); for (let k = 0; k < 120 && live(g); k++) g.advance(15);
      const e = g.view().ending!; if (e.uptime >= 60 || e.winner === 'defender') continue; dark++;
      for (const t of e.turningPoints) expect(`${t.title} ${t.lesson}`, `${s.id} ${seed}`).not.toMatch(/paid for the safety|Cutting everything off/);
    }
    expect(dark).toBeGreaterThan(10);
  }, 60000);
});

describe('a quiet city is quiet', () => {
  it('rings less often while the big doors are shut', () => {
    // Alerts for each hour that was really played, because an open city often falls early.
    const count = (shut: boolean) => { let n = 0, time = 0; for (let seed = 0; seed < 25; seed++) { const g = start('unlocked-window', 'expert', seed); if (shut) for (const id of ['block-outside', 'raise-bridge']) if (g.moves().some((m) => m.id === id && !m.locked)) g.play(id, { skill: 0.9 }); const a = g.view().alerts.length, t = g.view().minute; for (let k = 0; k < 16 && live(g); k++) g.advance(15); n += g.view().alerts.length - a; time += g.view().minute - t; } return n / time; };
    expect(count(true)).toBeLessThan(count(false) * 0.7);
  }, 60000);

  it('gives a sign when somebody who was thrown out of the help desk comes back', () => {
    let back = 0, silent = 0; const said: string[] = [];
    for (let seed = 0; seed < 60; seed++) {
      const g = start('help-desk-call', 'standard', seed); let out = 0, again = 0, seen = 0;
      for (let k = 0; k < 90 && live(g); k++) {
        g.advance(10); const v = g.view();
        if (!out && v.minute > 90 && g.moves().some((m) => m.id === 'signout:admins')) { g.play('signout:admins', { skill: 0.9 }); out = g.view().minute; }
        if (out && !again && g.history().some((e, i) => i >= seen && e.side === 'attacker' && e.outcome === 'success' && /resets everything|presses yes|wrong page|follows its script/.test(e.title))) again = v.minute;
        seen = g.history().length;
      }
      if (!again) continue;
      back++; // An alert of the same kind that still lies open counts as the sign, because tools group repeats.
      if (!g.view().alerts.some((a) => a.minute >= again - 11 && a.minute <= again + 30 || a.state === 'new' && a.minute < again && /security key by phone|sign-in requests|Unusual login on Ruben|Strange email reported from Ruben/.test(a.title))) { silent++; said.push(`${seed} back at ${again}, over at ${g.view().minute}: ${g.view().alerts.filter((a) => a.minute > again - 90).map((a) => `${a.minute} ${a.title} ${a.state}`)} | ${g.history().slice(-4).map((e) => e.title)}`); }
    }
    expect(back).toBeGreaterThan(8); expect(said).toEqual([]); expect(silent).toBe(0);
  }, 60000);
});
