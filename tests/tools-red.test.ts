import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playAttack } from '../src/game/bots';
import { createGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { STORIES } from '../src/game/stories';
import type { Difficulty, Move } from '../src/game/types';
import { RED_TOOLS } from '../src/tools/red';
import { boardDone, boardSkill, makeBoard, pull } from '../src/tools/red/breakers';
import { bookSkill, CELLS, erased, makeBook, rub, torn } from '../src/tools/red/eraser';
import { makeTalk, stepTalk, talkSkill } from '../src/tools/red/headset';
import { guard, insert, makeRing, ringSkill, turnKey } from '../src/tools/red/keyring';
import { letterSkill, makeLetter } from '../src/tools/red/letterbox';
import { deskSkill, makeDesk, opens } from '../src/tools/red/lockbench';
import { family, NO_TOOL, TOOL_OF } from '../src/tools/red/match';
import { beginTrace, drawn, makeLine, penSkill, steer, trace } from '../src/tools/red/pen';
import { begin, makePlan, solve, step, walkSkill } from '../src/tools/red/routes';
import { makeScan, scanLeft, scanSkill, stepScan } from '../src/tools/red/scanner';
import { Life } from '../src/tools/red/shared';
import { flow, makeStream, spent, streamSkill } from '../src/tools/red/sieve';
import { line, makePipe, pipeOver, pipeSkill, stepPipe } from '../src/tools/red/tap';
import { count, makeWall, matches, wallSkill } from '../src/tools/red/tracing';

type Level = 0 | 1 | 2;
const DT = 1 / 40, SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
/** Plays every seed at every level twice: once with care, once like somebody who just flails. */
function both(good: (seed: number, level: Level) => number, bad: (seed: number, level: Level) => number, least = 0.8) {
  for (const level of [0, 1, 2] as Level[]) for (const seed of SEEDS) {
    const a = good(seed, level), b = bad(seed, level), where = `seed ${seed} level ${level}`;
    expect(a, where).toBeGreaterThanOrEqual(least); expect(a, where).toBeLessThanOrEqual(1);
    expect(b, where).toBeGreaterThanOrEqual(0); expect(b, where).toBeLessThan(0.5);
  }
}
const names = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('every attacker tool can be done well and done badly', () => {
  it('scanner', () => {
    const run = (seed: number, level: Level, careful: boolean) => {
      const s = makeScan(seed, level, names); let k = 0;
      while (scanLeft(s) && s.time < s.limit) {
        const q = s.signals.find((x) => !x.watched && x.focus < 1)!; k++;
        if (!careful) { stepScan(s, { x: Math.cos(k * 0.9) * 0.9, y: Math.sin(k * 1.3) * 0.9 }, DT); continue; }
        // A careful hand stays close ahead of the beam and goes around what is watched.
        let dx = q.x - s.aim.x, dy = q.y - s.aim.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        for (const w of s.signals) if (w.watched) { const ax = s.aim.x - w.x, ay = s.aim.y - w.y, a = Math.hypot(ax, ay); if (a < 0.36 && d > 0.05) { const f = (0.36 - a) * 9, side = Math.sign(ax * -dy + ay * dx) || 1; dx += (ax / a) * f - dy * side * f; dy += (ay / a) * f + dx * side * f; } }
        const n = Math.hypot(dx, dy) || 1, r = Math.min(0.17, d); stepScan(s, { x: s.aim.x + (dx / n) * r, y: s.aim.y + (dy / n) * r }, DT);
      }
      return scanSkill(s);
    };
    both((s, l) => run(s, l, true), (s, l) => run(s, l, false));
  });
  it('letterbox', () => {
    for (const theme of ['Finance', 'People', 'Dispatch', 'Office', 'IT', 'set-trap', 'hidden-orders', 'write-message', 'demand']) for (const level of [0, 1, 2] as Level[]) for (const seed of SEEDS) {
      const rows = makeLetter(seed, level, theme, 'Nadia', false, ['fin-03', 'hrs-01', 'exe-01'][seed % 3]); expect(letterSkill(rows)).toBeLessThan(0.75);
      for (const q of rows) { expect(q.slips.filter((s) => s.fit === 1), `${theme} ${seed} ${q.name}`).toHaveLength(1); expect(new Set(q.slips.map((s) => s.text)).size).toBe(q.slips.length); expect(q.clue).not.toContain('{'); }
      rows.forEach((q) => { q.at = q.slips.findIndex((s) => s.fit === 1); }); expect(letterSkill(rows)).toBeCloseTo(1);
      rows.forEach((q) => { q.at = q.slips.reduce((a, s, i) => (s.fit < q.slips[a].fit ? i : a), 0); }); expect(letterSkill(rows)).toBeLessThan(0.3); expect(letterSkill(rows)).toBeGreaterThanOrEqual(0);
    }
    expect(makeLetter(5, 2, 'Finance', 'Nadia', false).filter((q) => !q.known)).toHaveLength(2);
    expect(makeLetter(5, 2, 'Finance', 'Nadia', true).every((q) => q.known)).toBe(true);
  });
  it('headset', () => {
    const run = (seed: number, level: Level, good: boolean, calm = false) => { const t = makeTalk(seed, level); for (let k = 0; k < 9000 && !t.over; k++) { const m = t.turns[t.at].mood; stepTalk(t, good ? m : { x: -m.x, y: -m.y }, good ? t.phase === 'you' : true, DT, calm); } expect(t.over).toBe(true); return talkSkill(t); };
    both((s, l) => run(s, l, true), (s, l) => run(s, l, false)); expect(run(4, 1, true, true)).toBeGreaterThan(0.9);
  });
  it('key ring', () => {
    both((seed, level) => { const s = makeRing(seed, level); while (s.door < s.doors.length && s.time < 60) { if (s.inside < 0) insert(s, s.doors[s.door]); turnKey(s, DT, !guard(s)); } expect(s.time).toBeLessThan(35); return ringSkill(s); },
      (seed, level) => { const s = makeRing(seed, level); while (s.door < s.doors.length && s.time < 60) { if (s.inside < 0) { for (let i = 0; i < s.keys.length; i++) if (i !== s.doors[s.door]) insert(s, i); insert(s, s.doors[s.door]); } turnKey(s, DT, true); } return ringSkill(s); });
    for (const seed of SEEDS) { const s = makeRing(seed, 2); expect(new Set(s.keys.map(String)).size).toBe(s.keys.length); expect(new Set(s.doors).size).toBeLessThan(s.doors.length); }
  });
  it('route table', () => {
    both((seed, level) => { const p = makePlan(seed, level), w = begin(p), way = solve(p)!; for (const to of way.path.slice(1)) expect(step(p, w, to)).toBe(true); expect(w.seen).toBe(0); expect(w.at).toBe(p.goal); return walkSkill(p, w); },
      (seed, level) => { const p = makePlan(seed, level), w = begin(p); for (let k = 0; k < 26; k++) step(p, w, [...p.edges.get(w.at)!.entries()].sort((a, b) => +a[1] - +b[1])[0][0]); return walkSkill(p, w); }, 0.95);
  });
  it('tracing sheet', () => {
    both((seed, level) => { const w = makeWall(seed, level), m = matches(w, w.home, 0.5); expect(m.filter((x) => !x)).toHaveLength(1); expect(m[w.hole]).toBe(false); expect(count(w, w.start)).toBeLessThan(w.rings.length - 1); return wallSkill(w, 0, 15, true); },
      (seed, level) => { const w = makeWall(seed, level); return wallSkill(w, 3, w.limit, true); });
  });
  it('lock bench', () => {
    both((seed, level) => { const d = makeDesk(seed, level); expect(opens(d, d.start)).toBe(false); expect(d.wheels.every((w) => new Set(w).size === w.length)).toBe(true); for (const k of ['habit', 'word', 'year', 'end']) expect(d.papers.filter((p) => p.kind === k)).toHaveLength(1);
      // The papers really do hold the answer.
      const word = d.wheels[0][d.answer[0]], year = d.wheels[1][d.answer[1]]; expect(d.papers.find((p) => p.kind === 'word')!.text).toContain(word); expect(d.papers.find((p) => p.kind === 'year')!.text).toContain(year); expect(opens(d, d.answer)).toBe(true); return deskSkill(1, true, 25); },
      (_, level) => deskSkill([4, 3, 3][level], false, 60));
  });
  it('sieve', () => {
    for (const files of [false, true, 'chat'] as const) both((seed, level) => { const s = makeStream(seed, level, files); while (!spent(s)) { const next = s.bits.filter((b) => !b.done).sort((a, b) => a.lands - b.lands)[0]; let to = next.x; if (!next.good) to = next.x > 0.5 ? next.x - 0.45 : next.x + 0.45; s.x += Math.max(-1.15 * DT, Math.min(1.15 * DT, to - s.x)); flow(s, DT); } expect(s.time).toBeLessThan(32); return streamSkill(s); },
      (seed, level) => { const s = makeStream(seed, level, files); while (!spent(s)) { const n = s.bits.filter((b) => !b.done).sort((a, b) => a.lands - b.lands)[0]; s.x = n.good ? (n.x > 0.5 ? 0 : 1) : n.x; flow(s, DT); } return streamSkill(s); });
  });
  it('forger\'s pen', () => {
    both((seed, level) => { const l = makeLine(seed, level), t = beginTrace(l); l.pts.forEach((p, i) => { if (i % 4 === 0 || i === l.pts.length - 1) trace(l, t, { x: p.x + 1.5 * Math.sin(i), y: p.y + 1.5 * Math.cos(i * 0.7) }); }); expect(drawn(l, t)).toBe(true); return penSkill(l, t, 1); },
      (seed, level) => { const l = makeLine(seed, level), t = beginTrace(l); trace(l, t, l.pts[l.pts.length - 1]); return penSkill(l, t, 1); });
  });
  it('forger\'s pen with arrow keys alone', () => {
    for (const level of [0, 1, 2] as Level[]) for (const seed of SEEDS) { const l = makeLine(seed, level), t = beginTrace(l); let sec = 0, kx = 0, ky = 0; for (let k = 0; !drawn(l, t) && sec < 60; k++) { sec += DT; if (k % 8 === 0) { const a = l.pts[Math.min(l.pts.length - 1, t.i + 4)], dx = a.x - t.at.x, dy = a.y - t.at.y, d = Math.hypot(dx, dy) || 1; kx = Math.round(dx / d); ky = Math.round(dy / d); } if (kx || ky) trace(l, t, steer(l, t, kx, ky, 38 * DT)); } expect(penSkill(l, t, 1), `seed ${seed} level ${level}`).toBeGreaterThan(0.7); expect(sec).toBeLessThan(l.limit); }
  });
  it('smuggler\'s tap', () => {
    for (const slow of [false, true]) both((seed, level) => { const p = makePipe(seed, level, slow); while (!pipeOver(p)) { const room = Math.min(...[0.1, 0.25, 0.4].map((a) => line(p, p.time + a))) - 0.05; stepPipe(p, p.flow < room, DT); } return pipeSkill(p); },
      (seed, level) => { const p = makePipe(seed, level, slow); while (!pipeOver(p)) stepPipe(p, true, DT); return pipeSkill(p); });
  });
  it('eraser', () => {
    both((seed, level) => { const b = makeBook(seed, level); for (const e of b.pages.flat()) if (e.mine) for (let k = 0; k < 26 && !erased(e); k++) rub(e, (k % (CELLS + 1)) / CELLS, 0.5); expect(b.pages.flat().some(torn)).toBe(false); expect(b.pages.every((p) => p.length === 4 && p.some((e) => e.mine) && p.some((e) => !e.mine))).toBe(true); return bookSkill(b); },
      (seed, level) => { const b = makeBook(seed, level); for (const e of b.pages.flat()) for (let k = 0; k < 90; k++) rub(e, (k % 13) / 12, 0.5); return bookSkill(b); });
    // The note at the top is enough to tell which lines are yours.
    for (const level of [0, 1, 2] as Level[]) for (const seed of SEEDS) { const b = makeBook(seed, level), [, from, to] = b.tell.match(/(\d\d:\d\d) to (\d\d:\d\d)/)!; for (const e of b.pages.flat()) expect(e.mine, `${seed} ${e.time} ${e.text}`).toBe(e.text.startsWith(b.name) && e.time >= from && e.time <= to); }
  });
  it('breaker board', () => {
    both((seed, level) => { const b = makeBoard(seed, level); while (!boardDone(b) && b.time < 60) { const i = b.order[b.at]; let want = 0; while (b.time < 60 && pull(b, i, want, DT) !== 'bite') want = Math.min(1, want + 1.3 * DT); } expect(b.time).toBeLessThan(20); return boardSkill(b); },
      (seed, level) => { const b = makeBoard(seed, level); while (!boardDone(b) && b.time < 60) { for (const i of [...b.order].reverse()) if (b.order.indexOf(i) > b.at) for (let k = 0; k < 40; k++) if (pull(b, i, 1, DT) === 'wrong') break; const i = b.order[b.at]; while (pull(b, i, 1, DT) !== 'bite'); } return boardSkill(b); });
  });
});

describe('the end of a job', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('requestAnimationFrame', (f: (n: number) => void) => setTimeout(() => f(performance.now()), 16)); vi.stubGlobal('cancelAnimationFrame', clearTimeout); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('reports once, inside 0 to 1, and leaves nothing running', () => {
    for (const [given, want] of [[0.4, 0.4], [7, 1], [-3, 0], [NaN, 0]]) {
      const done = vi.fn(), l = new Life(done), t = new EventTarget(), heard = vi.fn(); let frames = 0; l.on(t, 'x', heard); l.tick(() => { frames++; }); l.later(50, heard);
      vi.advanceTimersByTime(100); expect(frames).toBeGreaterThan(2); l.finish(given, 'note'); l.finish(1, 'again'); vi.advanceTimersByTime(5000);
      expect(done).toHaveBeenCalledTimes(1); expect(done).toHaveBeenCalledWith({ skill: want, note: 'note' }); const f = frames, n = heard.mock.calls.length; t.dispatchEvent(new Event('x')); vi.advanceTimersByTime(1000); expect([frames, heard.mock.calls.length, vi.getTimerCount()]).toEqual([f, n, 0]);
    }
  });
  it('says nothing when the player leaves early', () => { const done = vi.fn(), l = new Life(done); l.tick(() => {}); l.finish(1, 'x'); l.stop(); vi.advanceTimersByTime(5000); expect(done).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0); });
});

describe('every attacker move has one tool', () => {
  const check = (m: Move) => { const n = RED_TOOLS.filter((t) => t.fits(m)).length, idle = m.group === 'wait' || NO_TOOL.includes(m.family ?? m.id); expect(n, `${m.id} (${m.family})`).toBe(idle ? 0 : 1); };
  it('in every case, at every step of many games', () => {
    const seen = new Set<string>();
    for (const s of SCENARIOS) for (const difficulty of ['guided', 'expert'] as Difficulty[]) for (let seed = 1; seed <= 4; seed++) {
      const g = createGame({ scenario: s.id, side: 'attacker', difficulty, seed }), moves = g.moves.bind(g); g.moves = () => { const l = moves(); for (const m of l) { check(m); seen.add(m.family ?? m.id.split(':')[0]); } return l; }; playAttack(g);
    }
    expect(seen.size).toBeGreaterThan(12); 
  });
  it('for every step of every story, also the ones that are hard to reach', () => {
    const steps = Object.values(STORIES).flatMap((x) => x!.steps); expect(steps.length).toBeGreaterThan(40);
    for (const x of steps) check({ id: x.id, side: 'attacker', group: x.group, label: x.label, family: x.family } as unknown as Move);
  });
  it('for every family in the list, and never for the defender', () => {
    for (const f of Object.keys(TOOL_OF)) { const m = { id: 'x', family: f, side: 'attacker', group: 'spread', label: '' } as unknown as Move; check(m); expect(family(m)).toBe(f); expect(RED_TOOLS.some((t) => t.fits({ ...m, side: 'defender' }))).toBe(false); }
    expect(new Set(Object.values(TOOL_OF)).size).toBe(RED_TOOLS.length); expect(new Set(RED_TOOLS.map((t) => t.icon)).size).toBe(RED_TOOLS.length);
  });
  it('and all texts follow the house style', async () => {
    const files = import.meta.glob('../src/tools/red/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>; expect(Object.keys(files).length).toBeGreaterThan(12);
    for (const [file, code] of Object.entries(files)) { expect(code, file).not.toMatch(/[\u2013\u2014]/); for (const [, text] of code.matchAll(/'((?:[^'\\\n]|\\.){12,})'/g)) if (/^[A-Z{].* .*[.?!]$/.test(text)) expect(text, file).not.toContain(';'); }
  });
});
