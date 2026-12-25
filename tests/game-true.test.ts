import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game, GameEvent } from '../src/game/types';
import { HOSTS } from '../src/sim/world';

/** What the seventh player ran into: words that did not fit what had happened. */

const LEVELS = ['guided', 'standard', 'expert'] as const, nameOf = new Map(HOSTS.map((h) => [h.id, h.name]));
type Id = (typeof SCENARIOS)[number]['id'];
function defend(id: Id, difficulty: (typeof LEVELS)[number], seed: number, each: (g: Game) => boolean | void = () => {}, buy: string[] = []): Game {
  const g = newGame({ scenario: id, side: 'defender', difficulty, seed });
  for (const b of buy) if (g.moves().some((m) => m.id === `buy:${b}` && !m.locked)) g.play(`buy:${b}`);
  g.play(START);
  for (let n = 0; n < 260 && g.view().phase !== 'over'; n++) {
    if (each(g)) continue;
    const ms = g.moves().filter((m) => !m.locked), v = g.view();
    const next = ms.find((m) => m.id.startsWith('isolate:') && v.hosts[m.to!].status === 'compromised') ?? ms.find((m) => m.id.startsWith('restore:') && v.hosts[m.to!].status === 'isolated') ?? ms.find((m) => m.id.startsWith('check:'));
    if (next) g.play(next.id, { skill: 0.9 }); else g.advance(10);
  }
  return g;
}

describe('the words fit what happened', () => {
  it('says that everybody waits while the outside is blocked, and says it again in the report', () => {
    let told = 0, reported = 0;
    for (const id of ['cold-port', 'invoice'] as const) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: id, side: 'defender', difficulty: 'standard', seed }); g.play(START); g.play('block-outside', { skill: 0.9 });
      const seen: GameEvent[] = []; for (let i = 0; i < 90 && g.view().phase === 'live'; i++) seen.push(...g.advance(10));
      if (seen.some((e) => /wait until you open/.test(e.detail))) told++;
      if (g.view().ending?.turningPoints.some((t) => t.title === 'You kept the city shut')) reported++;
      expect(g.history().filter((e) => e.title === 'Nothing happens')).toEqual([]);
    }
    expect(told).toBe(12); expect(reported).toBeGreaterThan(8);
  });

  it('never lets an alert claim a success that a defense has just stopped', () => {
    const wrong: string[] = []; let stopped = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      const g = defend(s.id, 'standard', seed, undefined, ['mfa', 'ai-guardrails', 'app-allowlisting', 'patching', 'least-privilege', 'incident-response', 'desk-checks', 'phishing-resistant']);
      stopped += g.history().filter((e) => e.outcome === 'blocked').length;
      for (const a of g.view().alerts) if (/Login accepted|did something nobody asked for|Tool call made|started a program|was replaced by phone|files read by one account|normal answer/.test(`${a.title} ${a.raw} ${a.plain}`)) wrong.push(`${s.id} ${seed} ${a.title}`);
    }
    expect(stopped).toBeGreaterThan(40); expect(wrong).toEqual([]);
  }, 60000);

  it('does not send a player to an alert that the same job has just answered', () => {
    let n = 0; const scolded: string[] = [];
    for (const s of SCENARIOS) for (let seed = 0; seed < 25; seed++) defend(s.id, 'guided', seed, (g) => {
      const v = g.view(), a = v.alerts.find((x) => x.state === 'new'), m = a && g.moves().find((x) => (x.id === `call:${a.host}` || x.id === `look:${a.host}`) && !x.locked); if (!m) return;
      const text = g.play(m.id, { skill: 0.9 })[0]?.feedback?.text ?? '';
      if (g.view().phase === 'live' && g.view().alerts.filter((x) => x.host === a!.host && v.alerts.some((y) => y.id === x.id)).every((x) => x.state !== 'new')) { n++; if (/check the alert/.test(text) && text.includes(nameOf.get(a!.host)!)) scolded.push(`${s.id} ${seed} ${text}`); }
      return true;
    });
    expect(n).toBeGreaterThan(60); expect(scolded).toEqual([]);
  }, 180000);

  it('counts a rebuild that was under way when the attackers left', () => {
    let n = 0;
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) {
      let last = '';
      const g = defend(s.id, d, seed, (x) => { const v = x.view(), m = x.moves().find((y) => y.id.startsWith('restore:') && !y.locked && v.hosts[y.to!].status === 'isolated'); last = ''; if (!m || Object.values(v.hosts).some((h) => h.status === 'compromised')) return; last = m.to!; x.play(m.id, { skill: 0.9 }); return true; });
      const end = g.history().at(-1)!;
      if (last && g.view().ending?.winner === 'defender' && ['They pack up and leave', 'The outside experts arrive', 'They take what they can and leave'].includes(end.title)) { n++; expect(end.detail, `${s.id} ${d} ${seed}`).not.toMatch(new RegExp(`${nameOf.get(last)}.* to be rebuilt`)); expect(g.view().hosts[last].status).toBe('healthy'); }
    }
    expect(n).toBeGreaterThan(5);
  }, 120000);

  it('does not praise quick answers in a game where nobody answered', () => {
    for (let seed = 0; seed < 20; seed++) {
      const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'expert', seed }, { day: 'analyst' }); g.play(START);
      for (let i = 0; i < 200 && g.view().phase === 'live'; i++) g.advance(20);
      expect(g.view().ending!.summary).not.toMatch(/answered every alarm/);
    }
  });

  it('never repeats an alarm that the player has just explained, and raises none from outside while the outside is blocked', () => {
    const again: string[] = [], outside: string[] = [];
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      let shut = 0;
      const g = defend(s.id, 'standard', seed, (x) => { if (!shut && x.view().minute > 120 && x.moves().some((m) => m.id === 'block-outside')) { shut = x.view().minute; x.play('block-outside', { skill: 0.9 }); return true; } });
      const calm = g.view().alerts.filter((a) => a.state === 'false-alarm');
      for (const a of calm) if (calm.some((b) => b !== a && b.title === a.title && b.minute < a.minute && a.minute - b.minute < 150)) again.push(`${s.id} ${seed} ${a.title}`);
      for (const a of calm) if (shut && a.minute > shut + 5 && !g.history().some((e) => e.title.includes('open the outside')) && /^(A supplier signed in|Strange requests)/.test(a.title) && !/assistant|cloud|Customer portal/i.test(a.title)) outside.push(`${s.id} ${seed} ${a.title}`);
    }
    expect(again).toEqual([]); expect(outside).toEqual([]);
  }, 60000);

  it('does not end a won attack with a last warning', () => {
    const wrong: string[] = []; let won = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 30; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      for (let k = 0; k < 60 && g.view().phase === 'live'; k++) { const h = g.view().hint?.move, m = g.moves().find((x) => x.id === h && !x.locked) ?? g.moves().find((x) => !x.locked); if (!m) break; g.play(m.id, { skill: 0.6 }); }
      if (g.view().ending?.winner === 'attacker') { won++; if (/last warning|searching for you|looks into it/.test(g.history().at(-1)!.title)) wrong.push(`${s.id} ${seed}`); }
    }
    expect(won).toBeGreaterThan(60); expect(wrong).toEqual([]);
  }, 60000);
});
