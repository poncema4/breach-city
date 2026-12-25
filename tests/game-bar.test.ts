import { describe, expect, it } from 'vitest';
import { attackScore, best } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Game, GameEvent, GameView, Move } from '../src/game/types';

/** The suspicion bar tells the truth: it moves with every step, it says what the security team does, and nobody loses to them while it is low. */
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
type Turn = { was: GameView; now: GameView; move: Move; events: GameEvent[] };
function play(g: Game, skill: number, wild: boolean, look: (t: Turn) => void = () => {}): GameView {
  for (let n = 0; n < 160 && g.view().phase !== 'over'; n++) {
    const was = g.view(), open = g.moves().filter((m) => !m.locked && m.id !== 'settle'), loud = [...open].sort((a, b) => (b.noise ?? 0) - (a.noise ?? 0));
    const move = wild && n % 2 ? loud[n % Math.min(4, loud.length)] : best(open, (m) => attackScore(m, was)).move!, events = g.play(move.id, { skill });
    look({ was, now: g.view(), move, events });
  }
  return g.view();
}
const all = (seeds: number, run: (g: Game, where: string, wild: boolean, seed: number) => void) => { for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < seeds; seed++) for (const wild of [false, true]) run(newGame({ scenario: s.id, side: 'attacker', difficulty, seed }), `${s.id} ${difficulty} ${seed}${wild ? ' wild' : ''}`, wild, seed); };

/** During a meeting or a drill nobody begins to search, so the announcement waits until it is over. */
const BUSY = (v: GameView) => /^(meeting|drill)$/.test(v.now?.id ?? '');

describe('the suspicion bar', () => {
  it('is full whenever security wins, and the ending says caught and by what', () => {
    let caught = 0, late = 0;
    all(8, (g, where, wild, seed) => {
      const seen: string[] = [], v = play(g, [0.9, 0.5, 0.2][seed % 3], wild, ({ events }) => { seen.push(...events.map((e) => e.title)); }), e = v.ending!;
      if (e.winner === 'attacker') return;
      if (v.timeLeft! <= 0) { late++; expect(seen, where).toContain('Three hours left'); expect(seen, where).toContain('One hour left'); return; }
      // A closed way ends a plan as well, and nobody has to catch anybody for that.
      if (e.summary.startsWith('The hole is closed for good')) return;
      caught++; expect(v.heat, `${where}: ${e.summary}`).toBe(100); if (!/without finishing the job/.test(e.summary)) expect(e.summary, where).toMatch(/^They caught you\. (What gave you away in the end was trying (?:to )?[a-z]|It was over when [a-z])[^:]+?\. /);
    });
    expect(caught).toBeGreaterThan(80); expect(late).toBeLessThan(caught / 3);
  });
  it('says what they do: nothing is searched below 35, and nothing is locked below 60', () => {
    let cuts = 0, finds = 0;
    all(6, (g, where, wild) => { let line = 0; play(g, 0.5, wild, ({ was, now, events }) => {
      const top = Math.max(was.heat, now.heat);
      // The bar can rise and fall again within one move. The announcement tells how far it came.
      for (const e of events) line = Math.max(line, ['', 'Somebody looks into it', 'They are searching for you', 'This is the last warning'].indexOf(e.title));
      for (const e of events) {
        if (/^Security cuts off|^Security changes/.test(e.title)) { cuts++; expect(top >= 60 || line >= 2 && top >= 40, `${where} ${e.title} at ${was.heat} > ${now.heat}`).toBe(true); }
        if (/^Security finds you/.test(e.title)) { finds++; if (!was.news?.some((x) => /in the news/.test(x.title))) expect(top >= 35 || line >= 1 && top >= 20, `${where} ${e.title} at ${was.heat} > ${now.heat}`).toBe(true); }
      }
    }); });
    expect(cuts).toBeGreaterThan(60); expect(finds).toBeGreaterThan(60);
  });
  it('announces each line, and always gives a last warning before the end', () => {
    let lines = 0;
    all(6, (g, where, wild) => play(g, 0.3, wild, ({ was, now, events }) => {
      const said = events.map((e) => e.title);
      if (now.phase === 'live') for (const [at, title] of [[35, 'Somebody looks into it'], [60, 'They are searching for you'], [85, 'This is the last warning']] as [number, string][]) if (was.heat < at - 12 && now.heat > at && now.heat < [60, 85, 100][[35, 60, 85].indexOf(at)] && events.length && !BUSY(now) && !BUSY(was)) { lines++; expect(said, `${where} ${was.heat} > ${now.heat}`).toContain(title); }
      if (now.heat === 100 && was.heat < 85 && !/without finishing the job|way in was closed|no way back in|way in is shut|nobody gives you|Every door|security|Finance knows the trick|believes you/.test(now.ending!.title + now.ending!.summary)) expect(said.some((t) => /last warning|cuts off|changes/.test(t)), `${where} ${was.heat} > 100`).toBe(true);
    }));
    expect(lines).toBeGreaterThan(60);
  });
  it('says after a meeting or a drill what had to wait', () => {
    let waited = 0;
    all(10, (g, where, wild) => { let due = false; play(g, 0.3, wild, ({ was, now, events }) => {
      const said = events.some((e) => /^(Somebody looks into it|They are searching for you|This is the last warning)$/.test(e.title));
      if (now.phase !== 'live') return;
      if (due && !BUSY(now)) { if (now.heat >= 60) { waited++; expect(said, `${where} ${was.heat} > ${now.heat}`).toBe(true); } due = false; }
      if (BUSY(now) && was.heat < 48 && now.heat >= 60 && now.heat < 85 && !said) due = true;
    }); });
    expect(waited).toBeGreaterThan(0);
  });
  it('announces one line for each move, the highest one, and never less than the bar shows', () => {
    const names = ['', 'Somebody looks into it', 'They are searching for you', 'This is the last warning']; let said = 0, jumps = 0;
    all(10, (g, where, wild, seed) => play(g, [0.05, 0.5, 0.9][seed % 3], wild, ({ was, now, events }) => {
      const lines = events.map((e) => names.indexOf(e.title)).filter((n) => n > 0); expect(lines.length, `${where} ${was.heat} > ${now.heat}`).toBeLessThanOrEqual(1);
      if (now.phase !== 'live' || !lines.length) return;
      const shown = [35, 60, 85].filter((x) => now.heat >= x).length, from = [35, 60, 85].filter((x) => was.heat >= x).length, e = events.find((x) => x.title === names[lines[0]])!; said++; if (lines[0] - from > 1) jumps++;
      expect(shown, `${where} ${was.heat} > ${now.heat}: ${e.title}`).toBeLessThanOrEqual(lines[0]);
      if (shown < lines[0]) expect(e.detail, `${where} ${now.heat}`).toContain('cooled down'); else expect(e.detail).not.toContain('cooled down'); expect(e.detail).not.toContain('nobody is sure');
    }));
    expect(said).toBeGreaterThan(300); expect(jumps).toBeGreaterThan(5);
  });
  it('counts one thing as one thing', () => {
    all(4, (g, where, wild) => { play(g, 0.5, wild); const e = g.view().ending!; for (const t of [e.summary, ...e.turningPoints.map((x) => x.lesson), ...(e.facts ?? []).map((f) => `${f.value} ${f.label}`), ...g.history().map((x) => `${x.title} ${x.detail}`)]) expect(t, where).not.toMatch(/\b1 (?!(of|percent)\b)([a-z]+ )?(machines|ways|alerts|hours|minutes|payments|pieces)\b/); });
  });
  it('moves with every step, by about the same amount in every story, less for good hands and more for clumsy ones', () => {
    for (const s of SCENARIOS) {
      const rise = (skill: number) => { const by: number[][] = [[], [], [], []]; for (let seed = 0; seed < 16; seed++) play(newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }), skill, false, ({ was, now, move, events }) => { if (now.phase === 'live' && was.heat < 60 && move.group !== 'wait' && move.group !== 'hide' && !events.some((e) => e.side === 'defender' || e.outcome === 'blocked')) by[move.noise ?? 0].push(now.heat - was.heat); }); return by.map((x) => x.sort((a, b) => a - b)).map((x) => (x.length > 3 ? x[x.length >> 1] : undefined)); };
      const [good, plain, poor] = [0.95, 0.5, 0.2].map(rise), where = `${s.id}: ${JSON.stringify([good, plain, poor])}`;
      if (plain[1] !== undefined) { expect(plain[1], where).toBeGreaterThanOrEqual(5); expect(plain[1], where).toBeLessThanOrEqual(17); }
      if (plain[2] !== undefined) { expect(plain[2], where).toBeGreaterThanOrEqual(9); expect(plain[2], where).toBeLessThanOrEqual(25); }
      for (const n of [1, 2]) { if (good[n] !== undefined && plain[n] !== undefined) expect(good[n]!, where).toBeLessThan(plain[n]!); if (poor[n] !== undefined && good[n] !== undefined) expect(poor[n]!, where).toBeGreaterThanOrEqual(good[n]!); }
    }
  });
  it('comes down when you lie low or clean up, and the advice says so in time', () => {
    let waits = 0, late = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 10; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      for (let n = 0; n < 100 && g.view().phase !== 'over'; n++) {
        const v = g.view(), id = v.hint!.move!, e = g.play(id, { skill: 0.5 });
        if (id === 'lay-low') { waits++; expect(v.hint!.text).toMatch(/plan|caught/); if (v.heat > 84) late++; if (v.heat > 35 && g.view().phase === 'live' && !e.some((x) => /^Security|^They/.test(x.title))) expect(g.view().heat, `${s.id} ${seed}`).toBeLessThan(v.heat - 10); }
      }
    }
    expect(waits).toBeGreaterThan(30); expect(late / waits).toBeLessThan(0.25);
  });
});
