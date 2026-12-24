import { afterAll, describe, expect, it } from 'vitest';
import { habitsOf as truth } from '../src/game/people';
import { HOSTS } from '../src/sim/world';
import { dice } from '../src/tools/kit';
import * as br from '../src/tools/red/breakers';
import * as cc from '../src/tools/red/copycat';
import * as er from '../src/tools/red/eraser';
import * as he from '../src/tools/red/headset';
import * as hi from '../src/tools/red/hiding';
import * as ke from '../src/tools/red/keyring';
import * as le from '../src/tools/red/letterbox';
import * as lo from '../src/tools/red/lockbench';
import * as pe from '../src/tools/red/pen';
import * as ro from '../src/tools/red/routes';
import * as sh from '../src/tools/red/shared';
import * as sc from '../src/tools/red/scanner';
import * as si from '../src/tools/red/sieve';
import * as ta from '../src/tools/red/tap';
import * as tr from '../src/tools/red/tracing';

/**
 * Every tool, played by somebody with hands. This player only uses what is on the screen, reads for four seconds before the first move,
 * reacts after 0.3 seconds, and misses the spot by up to 12 pixels on a small phone, where the work is about 292 by 190 pixels.
 */
type Level = 0 | 1 | 2;
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 6151 + 11), READ = 4, REACT = 0.3, FINGER = 12, DT = 1 / 40, PX = 292, PY = 190, table: string[] = [];
interface Hand { r: () => number; miss(): [number, number] }
const hand = (seed: number): Hand => { const r = dice(seed * 31 + 7); return { r, miss() { const a = r() * 6.283, d = Math.sqrt(r()) * FINGER; return [Math.cos(a) * d, Math.sin(a) * d]; } }; };
/** Plays 300 seeds at every level and keeps the score for the report. Every single one has to reach 0.8. */
function play(name: string, one: (seed: number, level: Level, q: Hand) => number, seeds = SEEDS) {
  const all: number[] = []; let worst = 'none', low = 2; for (const level of [0, 1, 2] as Level[]) for (const seed of seeds) { const s = one(seed, level, hand(seed + level)); all.push(s); if (s < low) { low = s; worst = `seed ${seed} level ${level}`; } }
  const good = all.filter((s) => s >= 0.8).length; table.push(`${name} | ${good} / ${all.length} | ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)} | ${low.toFixed(2)}`); expect(good, `${name}: ${good} of ${all.length}, worst ${low.toFixed(2)} at ${worst}`).toBe(all.length);
}
afterAll(async () => { try { const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { writeFileSync(path: string, text: string): void }; fs.writeFileSync('media/tools-red/human.txt', table.join('\n')); } catch { /* only for the report */ } });

describe('variety and patience', () => {
  it('every tool has three variants, the seed picks one, and the same never comes twice in a row', () => {
    for (const [name, list] of Object.entries({ tracing: tr.KINDS, scanner: sc.KINDS, sieve: si.KINDS, keyring: ke.KINDS, routes: ro.KINDS, lockbench: lo.KINDS, pen: pe.KINDS, tap: ta.KINDS, eraser: er.KINDS, breakers: br.KINDS, headset: he.KINDS, letterbox: le.KINDS, hiding: hi.KINDS })) {
      expect(list.length, name).toBeGreaterThanOrEqual(3); const got = SEEDS.map((s) => sh.variant(`test-${name}`, s, list as readonly string[])); expect(new Set(got).size, name).toBe(list.length); got.forEach((v, i) => { if (i) expect(v, `${name} ${i}`).not.toBe(got[i - 1]); if (i % list.length === 0 && i + list.length <= got.length) expect(new Set(got.slice(i, i + list.length)).size, 'all of them come before one returns').toBe(list.length); });
      const same = Array.from({ length: 20 }, () => sh.variant(`again-${name}`, 42, list as readonly string[])); same.forEach((v, i) => { if (i) expect(v).not.toBe(same[i - 1]); });
    }
  });
  it('the copied hand of a person agrees with what the game says about them', () => {
    for (const name of ['Margot Lindgren', 'Margot']) for (const style of ['letter', 'chat'] as const) for (const seed of SEEDS.slice(0, 30)) { const t = cc.makeCopy(seed, 1, truth('fin-01')!, name, style), says = (id: string) => { const x = t.find((q) => q.id === id)!; return x.ways[x.real]; }; expect(says('bye')).toBe('M.'); expect(says('hello')).toBe('Grace,'); }
  });
  it('what the pen copies fits the job', () => { for (const k of pe.FITS.voice) expect(['wave', 'lips', 'steps']).toContain(k); for (const list of Object.values(pe.FITS)) { expect(list.length).toBe(3); expect(new Set(list).size).toBe(3); } });
  it('help comes after 15 and 30 seconds on guided, and later on the harder levels', () => { expect(sh.PATIENCE[0]).toEqual([15, 30]); expect(sh.PATIENCE[1][0]).toBeGreaterThan(15); expect(sh.PATIENCE[2][0]).toBeGreaterThan(sh.PATIENCE[1][0]); });
  it('on guided nothing runs out: no clock, no last try, nobody hangs up, and missed pieces come back', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      for (const k of tr.KINDS) expect(tr.makeWall(seed, 0, k).limit).toBe(0); expect(lo.makeDesk(seed, 0).tries).toBeGreaterThan(50); const p = ta.makePipe(seed, 0, false); p.time = 500; p.over = 1; expect(ta.pipeOver(p, false)).toBe(false);
      for (const k of he.KINDS) { const t = he.makeTalk(seed, 0, undefined, false, undefined, k); for (let n = 0; n < 4000; n++) he.stepTalk(t, { x: 0.9, y: 0.9 }, n % 90 < 60, DT); expect(t.hung).toBe(false); const quiet = he.makeTalk(seed, 0, undefined, false, undefined, k); for (let n = 0; n < 4000; n++) he.stepTalk(quiet, { x: 0, y: 0 }, false, DT); expect(quiet.over, 'they wait').toBe(false); }
      for (const k of si.KINDS) { const s = si.makeStream(seed, 0, false, false, [], k); s.x = 9; let n = 0; while (s.time < 40) { si.flow(s, DT); n++; } expect(n).toBeGreaterThan(0); expect(s.caught, 'nothing was taken yet').toBe(0); expect(si.spent(s)).toBe(false); }
    }
  });
});

describe('a person can finish every tool well', () => {
  for (const kind of tr.KINDS) it(`tracing sheet, ${kind}`, () => play(`Tracing sheet, ${kind}`, (seed, level, q) => {
    const w = tr.makeWall(seed, level, kind), k = tr.W / PX, need = w.rings.length - 1; let at = w.start, time = READ;
    // One place where all but one ring fit, and the drawing really says so.
    expect(tr.count(w, w.home)).toBe(need); expect(tr.matches(w, w.home)[w.hole]).toBe(false); expect(tr.away(w, w.start)).toBeGreaterThan(40);
    const put = (p: tr.Pose) => { const [x, y] = q.miss(); at = tr.limits(kind, kind === 'disc' ? { ...p, a: p.a + (x * k) / 80 } : { a: 0, x: p.x + x * k, y: p.y + y * k }); if (tr.away(w, at) < w.snap) at = { ...w.home }; };
    // Puts one ring on one rivet after the other and looks at the counter. Never uses the solution.
    for (const ring of [0, 1]) for (const v of w.rivets) {
      if (tr.count(w, at) >= need) break; const g = w.rings[ring], to: tr.Pose = kind === 'disc' ? { x: 0, y: 0, a: Math.atan2(v.y - 100, v.x - 150) - Math.atan2(g.y, g.x) } : { a: 0, x: v.x - g.x, y: v.y - g.y }; if (kind === 'disc' ? Math.abs(Math.hypot(v.x - 150, v.y - 100) - Math.hypot(g.x, g.y)) > 6 : Math.hypot(tr.limits(kind, to).x - to.x, tr.limits(kind, to).y - to.y) > 6) continue;
      put(to); time += 0.8 + REACT; for (let n = 0; n < 9 && tr.away(w, at) < 34 && tr.count(w, at) < need; n++) { put(to); time += 0.5; } // the game says "very close" here, so it is worth a few more tries
    }
    expect(tr.count(w, at), `${kind} ${seed} ${level}`).toBe(need); const empty = tr.matches(w, at).findIndex((x) => !x), [x, y] = q.miss(), spot = tr.place(w, w.rings[empty], at), d = w.rings.map((g) => { const c = tr.place(w, g, at); return Math.hypot(c.x - spot.x - x * k, c.y - spot.y - y * k); }), pressed = d.indexOf(Math.min(...d)); expect(d[pressed]).toBeLessThan(26);
    return pressed === w.hole ? tr.wallSkill(w, 0, time, level > 0) : 0;
  }));

  for (const kind of sc.KINDS) for (const names of [[], ['Only one'], ['A', 'B', 'C', 'D', 'E']]) it(`scanner, ${kind}, ${names.length || 'no'} real names`, () => play(`Scanner, ${kind}, ${names.length || 'no'} real`, (seed, level, q) => {
    const s = sc.makeScan(seed, level, names.length ? names : ['a', 'b', 'c', 'd', 'e', 'f'], names.length > 0, kind), R = PY / 2 - 8; let err = q.miss(), t = 0, turn = 0; s.time = 0; const seen: { x: number; y: number }[][] = [];
    for (let k = 0; sc.scanLeft(s) && t < 90 && (level === 0 || s.time < s.limit); k++, t += DT) {
      seen.push(s.signals.map((v) => ({ x: v.x, y: v.y }))); const old = seen[Math.max(0, seen.length - 1 - Math.round(REACT / DT))]; if (k % 12 === 0) err = q.miss();
      const near = s.signals.map((v, i) => ({ v, o: old[i], d: Math.hypot(old[i].x - s.aim.x, old[i].y - s.aim.y) })).filter((c) => !c.v.watched && c.v.focus < 1 && (kind !== 'dark' || c.d < 0.42)).sort((a, b) => a.d - b.d)[0];
      let to = near ? { ...near.o } : { x: Math.cos(turn) * 0.62, y: Math.sin(turn) * 0.62 }; if (!near) turn += DT * 0.9; /* sweeps around slowly, past anything in the way */
      let dx = to.x - s.aim.x, dy = to.y - s.aim.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; for (const [i, v] of s.signals.entries()) if (v.watched) { const ax = s.aim.x - old[i].x, ay = s.aim.y - old[i].y, a = Math.hypot(ax, ay) || 1; if (a < 0.38 && d > 0.06) { const f = (0.38 - a) * 9, side = Math.sign(ax * -dy + ay * dx) || 1; dx += (ax / a) * f - dy * side * f; dy += (ay / a) * f + dx * side * f; } }
      const n = Math.hypot(dx, dy) || 1, go = Math.min(0.15, d); to = { x: s.aim.x + (dx / n) * go + (err[0] / R) * 0.35, y: s.aim.y + (dy / n) * go + (err[1] / R) * 0.35 }; sc.stepScan(s, to, DT);
    }
    return sc.scanSkill(s);
  }, SEEDS.slice(0, names.length ? 100 : 300)));

  for (const kind of si.KINDS) for (const [what, files, real] of [['no evidence', false, []], ['one login', false, ['office worker']], ['four logins', false, ['office worker', 'laptop admin', 'help desk', 'programs']], ['files', true, []], ['chat', 'chat', []]] as const) it(`sieve, ${kind}, ${what}`, () => play(`Memory sieve, ${kind}, ${what}`, (seed, level, q) => {
    const s = si.makeStream(seed, level, files, false, [...real], kind), wide = PX - 2 * Math.min(82, PX * 0.26); expect(s.bits.filter((b) => b.good).length).toBe(s.total); let busy = 0, err = 0, last: unknown, aimed = 0;
    for (let k = 0; !si.spent(s) && s.time < 90; k++) {
      busy -= DT; const bits = s.bits.filter((b) => !b.done && b.lands - s.time < (kind === 'pool' ? s.stay : s.fall) - REACT - 0.4).sort((a, b) => a.lands - b.lands);
      if (kind === 'fall') { const n = bits[0]; if (n) { if (n !== last) { last = n; err = q.miss()[0] / wide; } const to = n.good ? n.x + err : n.x > 0.5 ? n.x - 0.42 : n.x + 0.42; s.x += Math.max(-2.2 * DT, Math.min(2.2 * DT, Math.max(0, Math.min(1, to)) - s.x)); } }
      else if (kind === 'belt') { const n = bits.find((b) => b.good); if (n && n !== last) { last = n; aimed = n.lands + (q.r() - 0.5) * 0.7; } if (n && s.time >= aimed && busy <= 0) { const u = si.under(s); if (u) si.take(s, u, true); busy = 0.35; } }
      else if (busy <= 0) { const n = si.afloat(s).filter((b) => b.good && s.time - (b.lands - s.stay) > REACT + 0.4)[0]; if (n) { si.take(s, n, true); busy = 0.7; } }
      si.flow(s, DT);
    }
    return si.streamSkill(s);
  }, SEEDS.slice(0, what === 'no evidence' ? 300 : 100)));

  for (const kind of ke.KINDS) it(`key ring, ${kind}`, () => play(`Key ring, ${kind}`, (seed, level) => {
    const s = ke.makeRing(seed, level, kind); s.time = 0; const watch: number[] = []; let think = 1.5; expect(new Set(s.keys.map(String)).size).toBe(s.keys.length);
    while (s.door < s.doors.length && s.time < 100) {
      watch.push(ke.guard(s)); const was = watch[Math.max(0, watch.length - 1 - Math.round(REACT / DT))];
      if (s.inside < 0) { think -= DT; ke.turnKey(s, DT, false); if (think <= 0) { const fit = s.keys.flatMap((k, i) => (String(k) === String(s.keys[s.doors[s.door]]) ? [i] : [])); expect(fit).toHaveLength(1); ke.insert(s, fit[0]); think = 1.2 * s.keys.length * 0.5; } } else ke.turnKey(s, DT, !was);
    }
    s.doors.forEach((d, i) => { if (i) expect(d, 'the next door has another lock').not.toBe(s.doors[i - 1]); }); return ke.ringSkill(s);
  }));

  for (const kind of ro.KINDS) it(`route table, ${kind}`, () => play(`Route table, ${kind}`, (seed, level) => {
    const p = ro.makePlan(seed, level, kind), w = ro.begin(p); for (let a = 0; a < p.spots.length; a++) for (let b = 0; b < a; b++) expect(Math.hypot((p.spots[a].x - p.spots[b].x) * (PX - 12), (p.spots[a].y - p.spots[b].y) * (PY - 12)), 'places are a finger apart').toBeGreaterThan(38);
    for (let k = 0; k < 40 && w.at !== p.goal; k++) { const way = ro.solve(p, false, w.at, w.t)!; expect(ro.step(p, w, way.path[1])).toBe(true); } expect(w.seen).toBe(0); expect(w.at).toBe(p.goal); return ro.walkSkill(p, w);
  }));

  const NOUN: Record<string, RegExp> = { 'my dog': /\bdog\b/, 'my cat': /\bcat\b/, 'my boat': /\bboat\b/, 'my son': /little boy/, 'my parrot': /\bparrot\b/, 'the year we married': /married/, 'the year we moved here': /moved/, 'the year I started': /started/, 'the year I got my license': /license/, 'the year we won the cup': /cup/, 'Mum\'s birthday': /Mum/, 'our wedding day': /wedding/, 'the day the shop opened': /shop/, 'the big race': /race/, 'Leo\'s birthday': /Leo/ };
  for (const kind of lo.KINDS) for (const [what, junk] of [['no evidence', undefined], ['one paper', ['A lunch menu from spring.']], ['many papers', ['A lunch menu from spring.', 'Notes about a printer.', 'A list of old phones.', 'A map of the car park.']]] as const) it(`lock bench, ${kind}, ${what}`, () => play(`Lock bench, ${kind}, ${what}`, (seed, level) => {
    // Only reads the papers.
    const d = lo.makeDesk(seed, level, junk && [...junk], kind), rules = d.papers.filter((p) => p.kind === 'rule').map((p) => p.text).join(' '), white = d.papers.filter((p) => p.kind !== 'rule').map((p) => p.text), only = (re: RegExp) => { const hit = white.filter((t) => re.test(t)); expect(hit, `${re} ${white}`).toHaveLength(1); return hit[0]; }, where = (what2: string) => only(NOUN[what2]); let want: string[];
    if (kind === 'name') { const [, thing, year] = /Password: (.+), then (the year .+?)(?= And|$)/.exec(rules)!, name = where(thing).match(/\b(Biscuit|Rufus|Pepper|Mango|Olive|Tango|Clover|Waffles|Pickle|Hazel)\b/)![1]; want = [name, where(year).match(/\d{4}/)![0], '!'.repeat(1 + ['one', 'two', 'three', 'four'].indexOf(/And (\w+) !/.exec(rules)![1]))]; }
    else if (kind === 'date') { const what2 = Object.keys(NOUN).find((n) => rules.includes(n))!, [, day, month] = /(\d+) ([A-Z]\w+)/.exec(where(what2))!, m = String(new Date(`${month} 1, 2000`).getMonth() + 1).padStart(2, '0'), a = day.padStart(2, '0'); want = [...(/month first/.test(rules) ? m + a : a + m)]; }
    else { const topic = /saying about (\w+)/.exec(rules)![1]; want = only(new RegExp(`\\b${topic}\\b`, 'i')).replace(/["'.]/g, '').split(' ').map((w) => w[0].toUpperCase()); }
    const at = d.wheels.map((w, i) => { expect(w.filter((x) => x === want[i]), `${kind} ${want} ${w}`).toHaveLength(1); return w.indexOf(want[i]); }); expect(lo.opens(d, d.start)).toBe(false); return lo.opens(d, at) ? lo.deskSkill(1, true, READ + d.papers.length * 5 + d.wheels.length * 6, level > 0) : 0;
  }, SEEDS.slice(0, junk ? 100 : 300)));

  for (const kind of pe.KINDS) it(`forger's pen, ${kind}`, () => play(`Forger's pen, ${kind}`, (seed, level, q) => {
    const l = pe.makeLine(seed, level, kind), t = pe.beginTrace(l), k = Math.min(PX - 24, (PY - 32) * 2) / pe.PW, [a, b, c, d] = [q.r(), q.r(), q.r(), q.r()].map((x) => x * 6.283); let time = READ, u = 0;
    const xs = l.pts.map((p) => p.x), ys = l.pts.map((p) => p.y); expect(Math.min(...xs), `${seed}`).toBeGreaterThan(5); expect(Math.max(...xs)).toBeLessThan(295); expect(Math.min(...ys), `${seed}`).toBeGreaterThan(3); expect(Math.max(...ys)).toBeLessThan(147);
    // A hand wanders slowly off the line and back again, by up to 12 pixels.
    while (!pe.drawn(l, t) && time < 120) { time += DT; u = Math.min(l.pts.length - 1, t.i + 10, u + (62 * DT * l.pts.length) / l.length); /* the hand sees where the ink stops and does not run ahead */ const p = l.pts[Math.round(u)], e = FINGER / k; pe.trace(l, t, { x: p.x + e * (0.6 * Math.sin(time * 2.1 + a) + 0.4 * Math.sin(time * 5.3 + b)) * 0.75, y: p.y + e * (0.6 * Math.sin(time * 2.4 + c) + 0.4 * Math.sin(time * 4.7 + d)) * 0.75 }); if (u >= l.pts.length - 1 && !pe.drawn(l, t)) pe.trace(l, t, l.pts[l.pts.length - 1]); }
    expect(pe.drawn(l, t)).toBe(true); return level > 0 && time > l.limit ? 0 : pe.penSkill(l, t, 1);
  }));

  for (const kind of ta.KINDS) for (const slow of [false, true]) it(`smuggler's tap, ${kind}, ${slow ? 'slow' : 'fast'}`, () => play(`Smuggler's tap, ${kind}, ${slow ? 'slow' : 'fast'}`, (seed, level) => {
    const p = ta.makePipe(seed, level, slow, false, kind), flows: number[] = []; let hold = false;
    while (!ta.pipeOver(p, level > 0) && p.time < 120) { flows.push(p.flow); const seen = flows[Math.max(0, flows.length - 1 - Math.round(REACT / DT))], now: number = seen + (hold ? 0.55 : -0.95) * p.rush * 0.2, top = Math.min(...[0, 0.3, 0.6, 0.9].map((a) => ta.line(p, p.time + a) + a * 0.25)), bottom = Math.max(...[0.1, 0.4].map((a) => ta.least(p, p.time + a))); hold = kind === 'band' ? now < (Math.min(ta.line(p, p.time + 0.25), ta.line(p, p.time + 0.5)) + bottom) / 2 : now < top - 0.07; ta.stepPipe(p, hold, DT); }
    return ta.pipeSkill(p);
  }));

  it('eraser, book', () => play('Eraser, book', (seed, level, q) => {
    const b = er.makeBook(seed, level, seed % 2 ? 'Nadia' : ''), [, name, from, to] = /used (\w+)'s login from (\d\d:\d\d) to (\d\d:\d\d)/.exec(b.tell)!; let time = READ;
    for (const page of b.pages) for (const e of page) if (e.text.startsWith(`${name} `) && e.time >= from && e.time <= to) for (let s = 0; s < 5 && !er.erased(e); s++) { time += 0.7; for (let k = 0; k <= 24; k++) er.rub(e, k / 24 + q.miss()[0] / PX, 0.108); } time += b.pages.length * 4; return level > 0 && time > b.limit ? 0 : er.bookSkill(b);
  }));
  for (const kind of ['floor', 'keypad'] as const) it(`eraser, ${kind}`, () => play(`Eraser, ${kind}`, (seed, level, q) => {
    const m = er.makeRoom(seed, level, kind), gap = Math.min(...m.prints.flatMap((a, i) => m.prints.slice(0, i).map((b) => Math.hypot((a.x - b.x) * PX, (a.y - b.y) * PY)))); expect(gap, 'prints are a finger apart').toBeGreaterThan(46); let time = READ;
    for (const p of m.prints) if (p.mark === m.mark) for (let k = 0; k < 40 && !er.gone(p); k++) { const [x, y] = q.miss(), near = m.prints.map((o) => Math.hypot((o.x - p.x) * PX - x, (o.y - p.y) * PY - y)), i = near.indexOf(Math.min(...near)); time += 0.12; m.prints[i].ink = Math.max(0, m.prints[i].ink - 20 / 85); } time += m.prints.length * 0.6; return level > 0 && time > m.limit ? 0 : er.roomSkill(m);
  }));

  for (const kind of br.KINDS) it(`breaker board, ${kind}`, () => play(`Breaker board, ${kind}`, (seed, level) => {
    const b = br.makeBoard(seed, level, kind); expect(br.fair(b)).toBe(true); const loads: number[] = []; let i = -1, want = 0;
    while (!br.boardDone(b) && b.time < 150) { loads.push(br.load(b)); const n = loads.length - 1, d = Math.round(REACT / DT), seen = loads[Math.max(0, n - d)], before = loads[Math.max(0, n - d - 8)]; if (i < 0) { want = 0; if (b.time > READ && seen < br.SAFE - 0.04 && seen < before) i = b.off.findIndex((o, k) => !o && !br.blocked(b, k).length); br.pull(b, -1, 0, DT); continue; } want = Math.min(1, want + 2 * DT); const e = br.pull(b, i, want, DT); if (e === 'bite' || e === 'spark') i = -1; }
    return br.boardSkill(b);
  }));

  for (const kind of he.KINDS) it(`headset, ${kind}`, () => play(`Headset, ${kind}`, (seed, level, q) => {
    const people = HOSTS.flatMap((h) => { const x = truth(h.id); return x ? [x.mood] : []; }), t = he.makeTalk(seed, level, undefined, seed % 3 === 0, people[seed % people.length], kind); let err = q.miss(), press = 0, beat = 0; const moods: { x: number; y: number }[] = [];
    for (let k = 0; !t.over && k < 200 / DT; k++) {
      const you = t.phase === 'you', q2 = t.turns[t.at]; if (!you) { press = 0; beat = 0; err = q.miss(); moods.length = 0; } else moods.push(he.moodNow(t)); let talk = false, tone = { x: 0, y: 0 };
      if (kind === 'echo') { const start = REACT + q2.beats.slice(0, beat).reduce((a, long) => a + (long ? he.LONG : he.SHORT) + 0.35, 0), long = q2.beats[beat]; if (you && beat < q2.beats.length) { if (t.clock >= start) { if (!press) press = (long ? he.LONG : he.SHORT) + (q.r() - 0.5) * 0.36; talk = t.clock < start + press; if (!talk) { beat++; press = 0; } } } }
      else if (you && t.clock > REACT + (kind === 'pad' ? 0.4 : 0.2)) { const m = moods[Math.max(0, moods.length - 1 - Math.round(REACT / DT))]; tone = { x: m.x + err[0] / (PX / 2), y: m.y + err[1] / 54 }; talk = true; }
      he.stepTalk(t, tone, talk, DT);
    }
    expect(he.talkWorked(t)).toBe(true); return he.talkSkill(t);
  }));

  const PEOPLE = HOSTS.flatMap((x) => { const q = truth(x.id); return q ? [q] : []; });
  it('letterbox, desk', () => play('Letterbox, desk', (seed, level) => { const q = PEOPLE[seed % PEOPLE.length], d = le.makeDesk(seed, level, q), opened = new Set(d.tray.filter((t) => t.end === 'opened').map((t) => t.name)), open = d.notes.filter((n) => n.open), done = d.asks.filter((a) => a.end === 'done'), high = d.day.filter((x) => x.mail === Math.max(...d.day.map((y) => y.mail))); for (const x of [[...opened], open, done, high]) expect(x).toHaveLength(1); return le.letterSkill(le.judge(d, { who: [...opened][0], about: open[0].text, hurry: done[0].way, at: high[0].when }, q.name)); }));
  for (const style of ['letter', 'chat'] as const) it(`letterbox, ${style}`, () => play(`Letterbox, copied ${style}`, (seed, level) => { const q = PEOPLE[seed % PEOPLE.length], t = cc.makeCopy(seed, level, q, cc.senderOf(q.trusts), style); for (const x of t) { expect(new Set(x.ways).size, String(x.ways)).toBe(3); for (let k = 0; k < 3 && x.ways[x.mine] !== x.ways[x.real]; k++) x.mine = (x.mine + 1) % 3; } return cc.copySkill(t); }));
  for (const page of hi.KINDS) it(`letterbox, hiding in a ${page}`, () => play(`Letterbox, hidden in a ${page}`, (seed, level, q) => { const f = hi.makeForm(seed, level, page), warm = new Set(f.gaze), cold = f.blocks.map((_, i) => i).filter((i) => !warm.has(i)); expect(cold.length).toBeGreaterThan(0); const to = cold[Math.floor(q.r() * cold.length)], ink = 0.51 + (q.miss()[0] / 102) * 0.95; return hi.hideSkill(f, to, ink); }));
});
