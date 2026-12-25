import { describe, expect, it } from 'vitest';
import { newGame, START } from '../src/game/game';
import { attackScore, playAttack, playDefense } from '../src/game/bots';
import { SCENARIOS } from '../src/game/scenarios';
import { createState } from '../src/game/state';
import type { Game, Move } from '../src/game/types';

/** Plays many games in very different ways and holds every report against what really happened in them. */

const LEVELS = ['guided', 'standard', 'expert'] as const;
type Id = (typeof SCENARIOS)[number]['id'];
const live = (g: Game) => g.view().phase === 'live';
const did = (g: Game, re: RegExp, side?: 'attacker' | 'defender') => g.history().some((e) => (!side || e.side === side) && e.outcome !== 'blocked' && re.test(e.title));
/** Machines that are in the wrong hands right now, from the history alone. */
const held = (g: Game) => { const m = new Map<string, string>(); for (const e of g.history()) for (const f of e.effects) m.set(f.host, f.status); return [...m].filter(([, x]) => x === 'compromised').map(([h]) => h); };
const check = (g: Game, skill: number, seen?: (g: Game) => void) => { const c = g.moves().find((m) => /^check:/.test(m.id) && !m.locked); if (!c) return false; g.play(c.id, { skill }); seen?.(g); return true; };

const DEFEND: Record<string, (g: Game, seen: (g: Game) => void) => void> = {
  bot: (g) => { playDefense(g); },
  waits: (g) => { g.play(START); while (live(g)) g.advance(30); },
  careful: (g, seen) => { g.play(START); for (let n = 0; live(g) && n < 400; n++) if (!check(g, 0.9, seen)) g.advance(12); },
  hasty: (g, seen) => { g.play(START); for (let n = 0; live(g) && n < 300; n++) if (n % 3 || !check(g, 0.2, seen)) { const m = n % 5 === 4 && g.moves().find((x) => /^isolate:/.test(x.id) && !x.locked); if (m) g.play(m.id, { skill: 0.6 }); else g.advance(15); } },
  shuts: (g) => { g.play(START); for (let n = 0; live(g) && n < 160; n++) { const m = n < 60 ? g.moves().filter((x) => /^(isolate:|raise|hold:|shield:|restore:|fix:)/.test(x.id) && !x.locked) : g.moves().filter((x) => /^(open|lower|release:|unshield:|restore:|reconnect:)/.test(x.id) && !x.locked); if (m.length && n % 2) g.play(m[n % m.length].id, { skill: 0.7 }); else g.advance(20); } },
};
const ATTACK: Record<string, (g: Game) => void> = {
  bot: (g) => { playAttack(g); },
  slow: (g) => { for (let n = 0; live(g) && n < 250; n++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && !/^settle/.test(m.id)); g.play(n % 3 === 2 || !free.length ? 'lay-low' : free.sort((a, b) => attackScore(b, v) - attackScore(a, v))[0].id, { skill: 0.5 }); } },
  wild: (g) => { for (let n = 0; live(g) && n < 250; n++) { const free = g.moves().filter((m) => !m.locked && (n > 25 || !/^(settle|encrypt)/.test(m.id))); g.play(free[(n * 7 + 3) % free.length].id, { skill: 0.6 }); } },
};

const words = (g: Game, name: string): string[] => {
  const e = g.view().ending!, all = `${e.title}. ${e.summary} ${e.turningPoints.map((t) => `${t.title}: ${t.lesson}`).join(' ')}`, bad: string[] = [], say = (re: RegExp, ok: boolean) => { if (re.test(all) && !ok) bad.push(`${name}: ${re.source} | ${e.title}. ${e.summary}`.slice(0, 420)); };
  const defender = g.view().side === 'defender', won = e.winner === g.view().side;
  say(/You held out|The danger is over|The files are safe|You stopped the attack/, won);
  say(/No alarm rang/, !g.view().alerts.length); say(/nobody went looking/, false);
  say(/You found the laptop where it all began|You know how they came in/, g.history().some((x) => x.effects.some((f) => f.status === 'compromised')));
  say(/Nobody ever touched the payslips/, !did(g, /cop(y|ies) the payslips|takes? everything/, 'attacker'));
  say(/Every number in the phone list/, !did(g, /phone list has a new entry/));
  say(/clean copies|clean backups still existed/, !did(g, /backups? (is|are|was|were) (gone|destroyed|deleted)|safety copies/i, 'attacker'));
  say(/The window is closed/, !defender || did(g, /You install the fix/));
  say(/They cut you off|the last machine was cut off/, did(g, /^Security cuts off/));
  say(/[Nn]obody ever cut you off/, !did(g, /^Security (cuts off|has every administrator|signs? out)|Every administrator starts fresh/));
  say(/took something back from you/, did(g, /^Security (cuts off|has every administrator|signs? out|changes|closes|rebuilds|wipes|rings)|starts fresh|Grace knows|no idea|password/i, 'defender'));
  say(/\b0 machines|trying to try|undefined| {2}|\bnull\b/, false);
  const titles = e.turningPoints.map((t) => t.title); if (new Set(titles).size !== titles.length) bad.push(`${name}: the same headline twice: ${titles.join(' / ')}`);
  return bad;
};

describe('reports are true', () => {
  for (const [side, styles] of [['defender', DEFEND], ['attacker', ATTACK]] as const) it(`for the ${side}, however the game is played`, () => {
    const wrong: string[] = []; let n = 0;
    for (const s of SCENARIOS) for (const d of LEVELS) for (const [style, play] of Object.entries(styles)) for (let seed = 0; seed < 3; seed++) {
      const g = newGame({ scenario: s.id, side, difficulty: d, seed }), name = `${s.id} ${side} ${d} ${seed} ${style}`; n++;
      (play as (g: Game, seen: (g: Game) => void) => void)(g, (x) => { for (const a of x.view().alerts) if (/dealt with since/.test(a.finding ?? '') || /nobody is inside because of it now/.test(a.finding ?? '') && a.state === 'closed' && x.history().at(-1)!.detail.includes(a.finding!) && held(x).length) wrong.push(`${name}: ${a.finding} | ${held(x)}`); });
      if (g.view().ending) wrong.push(...words(g, name));
    }
    expect(n).toBeGreaterThan(200); expect([...new Set(wrong)].slice(0, 12), `${wrong.length} in ${n} games`).toEqual([]);
  }, 180000);
});

describe('a goal never closes without a word', () => {
  const slow = (scenario: Id, task: string, difficulty: (typeof LEVELS)[number], seed: number, first: RegExp) => { const g = newGame({ scenario, side: 'attacker', difficulty, seed, task }); for (let n = 0; live(g) && n < 250; n++) { const v = g.view(), free = g.moves().filter((m) => !m.locked && !/^settle/.test(m.id)); const wish = free.find((m) => first.test(m.id)); g.play((wish ?? free.sort((a, b) => attackScore(b, v) - attackScore(a, v))[0]).id, { skill: 0.9 }); } return g; };
  it('keeps the payslips in reach until they are sent', () => {
    for (const d of LEVELS) for (let seed = 0; seed < 14; seed++) { const g = slow('unlocked-window', 'payslips', d, seed, /^(take-customs|take-quotes|send-)/); if (did(g, /^(The files leave the city|The files slip out)/)) { expect(did(g, /copy the payslips|take everything/), `${d} ${seed}`).toBe(true); expect(g.view().goals![0].done, `${d} ${seed}`).toBe(true); } }
  }, 60000);
  it('does not offer the one big payment when the job is many small ones', () => {
    let paid = 0; for (const d of LEVELS) for (let seed = 0; seed < 14; seed++) { const g = slow('familiar-face', 'small', d, seed, /^pay-/); expect(did(g, /^The money leaves the company/)).toBe(false); if (did(g, /^Fifteen payments go out/)) paid++; }
    expect(paid).toBeGreaterThan(8);
  }, 60000);
  it('never sends somebody to a control room that cannot be taken', () => { for (const d of LEVELS) for (let seed = 0; seed < 120; seed++) expect(createState({ scenario: 'cold-port', side: 'attacker', difficulty: d, seed, task: 'blind' }).defenses.has('app-allowlisting'), `${d} ${seed}`).toBe(false); });
  it('ends the game and says why when the hole is fixed too early', () => {
    let closed = 0;
    for (const task of ['guest', 'classic', 'payslips']) for (const d of LEVELS) for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: 'unlocked-window', side: 'attacker', difficulty: d, seed, task }); let first = true;
      while (live(g)) { const m: Move | false | undefined = first && g.moves().find((x) => /^(who:|leak:)/.test(x.id) && !x.locked); first = !!m; g.play(m ? m.id : 'lay-low', { skill: 0.9 }); }
      const e = g.view().ending!; if (e.title === 'One step short' || /The hole is closed for good/.test(e.summary)) closed++; expect(g.view().minute).toBeLessThan(1500);
    }
    expect(closed).toBeGreaterThan(10);
  }, 60000);
});

describe('the partner door', () => {
  it('opens again soon after the hole is closed', () => {
    let shut = 0; const late: string[] = [];
    for (const d of LEVELS) for (let seed = 0; seed < 20; seed++) {
      const g = newGame({ scenario: 'unlocked-window', side: 'attacker', difficulty: d, seed }); let since = 0;
      for (let n = 0; live(g) && n < 200; n++) { const m = n < 3 && g.moves().find((x) => /^(who:|climb:|page:)/.test(x.id) && !x.locked); g.play(m ? m.id : 'lay-low', { skill: 0.9 }); const h = g.history(), at = (re: RegExp) => h.filter((e) => re.test(e.title)).at(-1)?.at ?? -1, closed = at(/shuts? the partner door/i), open = at(/partner door (opens|again)|opens the partner door/i), fixed = at(/installs? the fix/i); if (closed < 0 || fixed < 0) continue; shut++; since = open > closed ? 0 : g.view().minute - Math.max(fixed, closed); if (since > 150) { late.push(`${d} ${seed} shut for ${since} minutes after the fix`); break; } }
    }
    expect(shut).toBeGreaterThan(20); expect(late).toEqual([]);
  }, 60000);
});
