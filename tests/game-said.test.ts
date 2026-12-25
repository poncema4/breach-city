import { describe, expect, it } from 'vitest';
import { newGame } from '../src/game/game';
import { attackScore } from '../src/game/bots';
import { SCENARIOS } from '../src/game/scenarios';
import type { Game, Side } from '../src/game/types';

/** Advice, praise and small events: what is said fits what is happening at that minute. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const live = (g: Game) => g.view().phase === 'live';
const start = (scenario: Id, side: Side, difficulty: (typeof LEVELS)[number], seed: number) => newGame({ scenario, side, difficulty, seed });
/** Takes every marked step, and lets time run when there is none. */
const follow = (g: Game, look: (x: { id: string; events: ReturnType<Game['play']>; hint: string }) => void = () => {}) => { for (let n = 0; n < 400 && g.view().phase !== 'over'; n++) { const v = g.view(), id = v.hint?.move, m = id && g.moves().find((x) => x.id === id && !x.locked); if (m) { const events = g.play(m.id, { skill: 0.9 }); look({ id: m.id, events, hint: v.hint!.text }); } else g.advance(10); } };

describe('advice follows what everybody knows', () => {
  it('does not send anybody to ring a plane, and does not praise an unanswered call', () => {
    let flights = 0; const wrong: string[] = [];
    for (let seed = 0; seed < 40; seed++) { const g = start('familiar-face', 'defender', 'guided', seed); let lands = 0; follow(g, ({ id, events }) => { const at = g.view().minute, e = events[0]; if (id === 'ring:margot' && lands && at < lands - 10) wrong.push(`${seed}: rings again at ${at}, she lands at ${lands}`); if (!/not pick up/.test(e?.title ?? '')) return; flights++; const x = /lands at about (\d+)h (\d+)m/.exec(e.detail)!; lands = +x[1] * 60 + +x[2]; if (/only person who could know|One call beat/.test(e.feedback?.text ?? '')) wrong.push(`${seed}: ${e.feedback!.text}`); }); }
    expect(flights).toBeGreaterThan(5); expect(wrong.slice(0, 5)).toEqual([]);
  }, 60000);

  it('never says that better choices were missing to somebody who took every marked step', () => {
    const wrong: string[] = []; let n = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as const) for (let seed = 0; seed < 10; seed++) { const g = start(s.id, side, 'guided', seed); follow(g); const e = g.view().ending; if (!e) continue; n++; if (/Better choices were missing/.test(e.missed ?? '')) wrong.push(`${s.id} ${side} ${seed}: ${e.missed}`); }
    expect(n).toBeGreaterThan(140); expect(wrong).toEqual([]);
  }, 90000);
});

describe('small events are what they say', () => {
  it('nobody hunts the attacker during the meeting or the drill', () => {
    let seen = 0; const wrong: string[] = [];
    for (const s of SCENARIOS) for (const d of ['guided', 'standard'] as const) for (let seed = 0; seed < 20; seed++) {
      const g = start(s.id, 'attacker', d, seed);
      for (let n = 0; n < 60 && live(g); n++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && !/^settle/.test(m.id)); if (!free.length) break; g.play(free.sort((a, b) => attackScore(b, v) - attackScore(a, v))[0].id, { skill: 0.5 }); }
      const h = g.history(); for (const q of h) { const lasts = /security team sits down/.test(q.title) ? 40 : /fire alarm rings/.test(q.title) ? 25 : 0; if (!lasts) continue; seen++; for (const e of h) if (e.at > q.at && e.at < q.at + lasts && e.side === 'defender' && /^(Security (finds you|cuts off|searches)|Somebody looks into it|They are searching for you)/.test(e.title)) wrong.push(`${s.id} ${d} ${seed}: ${q.title} at ${q.at}, ${e.title} at ${e.at}`); }
    }
    expect(seen).toBeGreaterThan(40); expect(wrong.slice(0, 6)).toEqual([]);
  }, 90000);

  it('does not blame security for the day when old passwords end', () => {
    let n = 0; const wrong: string[] = [];
    for (const s of SCENARIOS) for (const d of LEVELS) for (let seed = 0; seed < 25; seed++) { const g = start(s.id, 'attacker', d, seed); for (let k = 0; k < 40 && live(g); k++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && !/^settle/.test(m.id)); if (!free.length) break; const e = g.play(free.sort((a, b) => attackScore(b, v) - attackScore(a, v))[0].id, { skill: 0.5 }); if (!e.some((x) => x.title === 'Passwords are changed today') || e.some((x) => x.side === 'defender' && /password|account|keys/i.test(`${x.title}`) && x.title !== 'Passwords are changed today')) continue; n++; for (const c of g.view().news ?? []) if (/Security changed the locks/.test(c.title)) wrong.push(`${s.id} ${d} ${seed}: ${c.title}. ${c.text}`); } }
    expect(n).toBeGreaterThan(3); expect(wrong).toEqual([]);
  }, 90000);

  it('calls nothing quiet in the minute in which security finds the player', () => {
    let n = 0; const wrong: string[] = [];
    for (const s of SCENARIOS) for (let seed = 0; seed < 25; seed++) { const g = start(s.id, 'attacker', 'guided', seed); follow(g, ({ events }) => { if (!events.some((e) => /^Security (finds you|cuts off)/.test(e.title))) return; n++; const f = events[0].feedback; if (f?.good && /hard to spot|nobody noticed|like any other|looked like work|costs little/i.test(f.text)) wrong.push(`${s.id} ${seed}: ${f.text}`); }); }
    expect(n).toBeGreaterThan(5); expect(wrong).toEqual([]);
  }, 60000);
});

describe('the marked steps win', () => {
  it('with clean hands, in every story and on both sides', () => {
    const lost: string[] = []; let n = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as const) for (const seed of side === 'attacker' && s.id === 'familiar-face' ? [...Array(120).keys()] : [...Array(10).keys()]) { const g = start(s.id, side, 'guided', seed); follow(g); n++; if (g.view().ending?.winner !== side) lost.push(`${s.id} ${side} ${seed}`); }
    expect(n).toBeGreaterThan(260); expect(lost).toEqual([]);
  }, 120000);
});
