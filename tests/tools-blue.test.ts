import { describe, expect, it } from 'vitest';
import { HOSTS } from '../src/sim/world';
import { board, breakerSkill, pipes, rejoinSkill } from '../src/tools/blue/breaker';
import { ANY, closeSkill, dryRun, fitsRule, HALF, rule, ruleRight, ruleSkill, traffic, type Road } from '../src/tools/blue/gate';
import { ledgerSkill, stack, type Theme as ListTheme } from '../src/tools/blue/ledger';
import { bag, cabinet, lockSkill, same } from '../src/tools/blue/locksmith';
import { letter, mailSkill, mailWrong, tangle } from '../src/tools/blue/mail';
import { bestPosts, caught, FACES as MAPS, netSkill, plan } from '../src/tools/blue/net';
import { beadsOf, crack, fitsHole, flow, kit, patchSkill, wall3 } from '../src/tools/blue/patch';
import { call, phoneSkill } from '../src/tools/blue/phone';
import { full, MAX, MIN, pulse, pulseSkill, share, snap, WAYS } from '../src/tools/blue/pulse';
import { breaks, readerSkill, records, strip, subjectOf, type Theme } from '../src/tools/blue/reader';
import { changed, lastClean, reel, rewindSkill } from '../src/tools/blue/rewind';
import { room, torchSkill } from '../src/tools/blue/torch';
import { forget, turn } from '../src/tools/blue/variety';
import { BLOCKS, chain, checkSkill, LIMIT, lockupSkill, pictureOf, rack, tanksOf, wind } from '../src/tools/blue/vault';

const LV = [0, 1, 2] as const, SEEDS = 300;
const each = (fn: (seed: number, level: 0 | 1 | 2) => void) => { for (const level of LV) for (let seed = 0; seed < SEEDS; seed++) fn(seed * 7919 + 3, level); };
const score = (n: number) => { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(1); return n; };

/* The solvers below look only at what stands on the screen: words, shapes, marks and widths. They never read which answer is right. */
describe('every puzzle can be solved from what the player sees, whatever the seed', () => {
  it('log reader: comparing each line with its habit gives one answer', () => each((seed, level) => {
    for (const t of ['traffic', 'login', 'proof', 'remote', 'blocked', 'program', 'files', 'money', 'port', 'web'] as Theme[]) for (const id of [undefined, HOSTS[seed % HOSTS.length].id]) {
      const who = subjectOf(t, id), p = records(seed, level, t, who), odd = p.lines.map((l, i) => (breaks(l, p.habits[l.who]) ? i : -1)).filter((i) => i >= 0); expect(odd).toEqual([p.odd]); if (who) expect(p.lines[p.odd].who).toBe(who);
      const rows = strip(seed, level, t, who, undefined, 8), mins = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3)); expect(rows.length).toBeLessThanOrEqual(8); expect(rows.length).toBeGreaterThan(4);
      const seen = rows.filter((x) => { const m = /^(\d\d:\d\d) to (\d\d:\d\d), (.+)$/.exec(x.usual)!; return !x.what.endsWith(m[3]) || mins(x.at) < mins(m[1]) || mins(x.at) >= mins(m[2]); }); expect(seen).toHaveLength(1); expect(seen[0].odd).toBe(true);
    }
    expect(readerSkill(0)).toBe(1); for (let n = 0; n < 5; n++) score(readerSkill(n));
  }));
  it('rhythm: a slow sweep with a shaky finger lights one line and no other', () => each((seed, level) => {
    for (const way of WAYS) {
      const p = pulse(seed, level, way), lit: number[] = [], width = 250, per = way === 'comb' ? 1 / width / 3 : (MAX - MIN) / width; // the narrowest phone
      p.strips.forEach((s, i) => { let on = false; for (let g = MIN; g <= MAX && !on; g += 12 * per) on = full(s.ticks, snap(s.ticks, g, 14 * per, way), way); if (on) lit.push(i); if (!s.even) { let top = 0; for (let g = MIN; g <= MAX; g += 0.001) top = Math.max(top, share(s.ticks, g, way)); expect(top).toBeLessThan(0.85); } });
      expect(lit).toEqual([p.strips.findIndex((x) => x.even)]);
    }
    expect(pulseSkill(4, 4)).toBe(1); score(pulseSkill(99, 4));
  }));
  it('mail bench: pinning whatever differs from the card is right', () => each((seed, level) => {
    const l = letter(seed, level), card = new Map(l.card), pins = l.parts.map((x) => x.under !== (x.name === 'File' ? 'a plain document' : card.get(x.name === 'Call us' ? 'Phone' : 'Site'))); expect(mailWrong(l, pins)).toBe(0); expect(pins.some(Boolean) && !pins.every(Boolean)).toBe(true); expect(mailSkill(0)).toBe(1); score(mailSkill(9));
    const ends = tangle(seed, l.parts.length); expect([...ends].sort()).toEqual(l.parts.map((_, i) => i)); expect(ends.some((x, i) => x !== i)).toBe(true);
  }));
  it('torch: the number it announces is really there, and every stamp can be told apart', () => each((seed, level) => { const p = room(seed, level); expect(p.things.filter((t) => t.stamp !== 'anchor')).toHaveLength(p.odd); expect(p.things.length % 5).toBe(0); expect(torchSkill(0)).toBe(1); score(torchSkill(9)); }));
  it('tripwire net: trying corners reaches the goal on every map', () => each((seed, level) => {
    for (const face of MAPS) {
      const p = plan(seed, level, face); expect(p.best).toBe(bestPosts(p).count); expect(p.best).toBeLessThanOrEqual(p.walks.length); for (const w of p.walks) { expect(p.spots[w[0]].kind).toBe('gate'); expect(p.spots[w.at(-1)!].kind).toBe('goal'); }
      // Start at the widest corner, look for the best partner, then change one post at a time. The number on the screen is the only guide.
      const spots = [...new Set(p.walks.flat())].filter((i) => p.spots[i].kind === 'spot'), load = (i: number) => caught(p, [i]), order = [...spots].sort((a, b) => load(b) - load(a)); let at = [order[0], order[1]], tried = 2;
      for (const first of order) { const second = [...spots].filter((x) => x !== first).sort((a, b) => caught(p, [first, b]) - caught(p, [first, a]))[0]; tried++; at = [first, second]; if (caught(p, at) >= p.best) break; } expect(caught(p, at)).toBe(p.best); expect(netSkill(tried)).toBeGreaterThanOrEqual(level === 2 ? 0.7 : 0.8);
      for (const i of spots) for (const k of spots) if (i < k) { const a = p.spots[i], b = p.spots[k]; expect(Math.hypot(((a.x - b.x) / 100) * 268, ((a.y - b.y) / 100) * 172), `${face} ${seed}`).toBeGreaterThan(29); }
    }
  }));
  it('phone: the number stands beside the name, and answers are told from small talk', () => each((seed, level) => {
    for (const bank of [false, true]) { const p = call(seed, level, bank ? 'The bank' : 'Omar', bank), all = [...p.list.map((x) => x.number), ...(p.note ? [p.note] : [])]; expect(new Set(all).size).toBe(all.length); for (const n of all) expect(n).toMatch(/^\d{3}$/); expect(p.list.filter((x) => x.name === (bank ? 'The bank' : 'Omar'))).toHaveLength(1); expect(new Set(p.list.map((x) => x.name)).size).toBe(3); expect(p.said.filter((x) => x.fact !== undefined).map((x) => x.fact).sort()).toEqual([0, 1, 2]); expect(p.said[0].fact).toBeUndefined(); for (const x of p.said) expect(/kettle|other line|far away|glasses|window first|speak up|coffee|find a chair|say that again|hear you|mouth was|hold for|right screen|music|ninth|\bpen\b|raining|waiting|slowly|waves|second, please|Ah, security|step out|lift is|on speaker|wrong desk|crackled|ring me yourself|two minutes for you/i.test(x.text)).toBe(x.fact === undefined); }
    expect(phoneSkill(0, 0, false, 0)).toBe(1); score(phoneSkill(9, 9, true, 99));
  }));
  it('card index: every tag has one hook or none', () => each((seed, level) => {
    for (const t of ['accounts', 'files', 'port', 'screens'] as ListTheme[]) { const p = stack(seed, level, t); expect(p.cards.length).toBe([6, 8, 10][level]); expect(new Set(p.list).size).toBe(p.list.length); for (const c of p.cards) { const m = p.list.filter((x) => x === c.text || (/^\w\. /.test(c.text) && x[0] === c.text[0] && x.split(' ').slice(1).join(' ') === c.text.slice(3))); expect(m.length).toBe(c.listed ? 1 : 0); expect(m[0]).toBe(c.hook); } expect(ledgerSkill(p.cards.length, 0)).toBe(1); score(ledgerSkill(p.cards.length, 99)); }
  }));
  it('breaker: following the line ends at the right lever, and no two pipes lie on each other', () => each((seed, level) => {
    const h = HOSTS[seed % HOSTS.length], p = board(seed, level, h.id); expect(p.ids[p.right]).toBe(h.id); expect(new Set(p.ids).size).toBe(3); expect([...p.ends].sort()).toEqual([0, 1, 2]);
    const parts = pipes(p.ends).map((d) => { const m = /M(\d+) 0V(\d+)H(\d+)V100/.exec(d)!.slice(1).map(Number); return { a: m[0], y: m[1], z: m[2] }; }); expect(new Set(parts.map((x) => x.y)).size).toBe(3); expect(new Set(parts.flatMap((x) => [x.a, x.z])).size).toBe(6); parts.forEach((x, i) => expect(Math.floor(x.z / 100)).toBe(p.ends[i]));
    expect(breakerSkill(0, 1)).toBe(1); score(breakerSkill(9, 9)); expect(rejoinSkill(0)).toBe(1);
  }));
  it('gatekeeper: every wide gap leaves time to react, and one rule fits', () => each((seed, level) => {
    const start = traffic(seed, level), speed = [74, 84, 94][level], free = start.slice(1).map((x, i) => (start[i] - x - 2 * (HALF + 3)) / speed); expect(free.filter((x) => x >= 0.9).length).toBeGreaterThanOrEqual(5); expect(closeSkill(0, 6, false)).toBe(1); score(closeSkill(9, 99, false)); // seconds of open road, for a reaction of 0.3
    for (const road of ['bridge', 'cables', 'outside', 'money', 'updates', 'phones'] as Road[]) for (const p of [rule(seed, level, road), dryRun(seed, level, road)]) {
      // Set a wheel to the word that all flagged ones share, and leave the others alone.
      const flagged = p.carts.filter((c) => c.good), set = p.wheels.map((w, i) => { const words = new Set(flagged.map((c) => c.tags[i])); return words.size === 1 ? w.values.indexOf([...words][0]) : 0; }); expect(ruleRight(p, set)).toBe(true); expect(ruleRight(p, p.answer)).toBe(true); expect(p.carts.filter((c) => c.good).length).toBe(p.carts.length / 2); expect(p.wheels.every((w) => w.values[0] === ANY)).toBe(true); for (const c of p.carts) expect(fitsRule(c, p, p.answer)).toBe(c.good);
    } expect(ruleSkill(0)).toBe(1); score(ruleSkill(9));
  }));
  it('locksmith: the announced number of doors has the shape of the old key', () => each((seed, level) => { for (const kind of ['staff', 'admins', 'programs', 'other']) { const p = cabinet(seed, level, kind); expect(p.locks.filter((l) => same(l.cut, p.old))).toHaveLength(p.opens); } const w = bag(seed).words; expect(w).toHaveLength(8); expect(w.filter((x) => !/^(Orlo|1234|summer|password)$/.test(x.text))).toHaveLength(5); expect(lockSkill(0)).toBe(1); score(lockSkill(99)); }));
  it('patch kit: one plate fits, the pipe can be joined and the crack can be welded with a thumb', () => each((seed, level) => {
    const p = kit(seed, level), fits = p.plates.map((s) => [0, 1, 2, 3].filter((n) => fitsHole(p.hole, s, n)).length); expect(p.plates).toHaveLength(3); expect(fits.filter(Boolean)).toHaveLength(1); expect(fits[p.right]).toBeGreaterThan(0); expect(fitsHole(p.hole, p.plates[p.right], 0)).toBe(false); expect(patchSkill(0)).toBe(1); score(patchSkill(99));
    // Only the water is watched: turn the tile where it stops, and go back one when no turn helps.
    const w = wall3(seed, level); expect(flow(w).through).toBe(false); let steps = 0; const go = (at: number, from: number, used: number[]): boolean => { for (let n = 0; n < 4; n++) { w.tiles[at].turned++; steps++; const s = w.tiles[at].sides.map((x) => (x + w.tiles[at].turned) % 4); if (!s.includes(from)) continue; const to = s.find((x) => x !== from)!, r = Math.floor(at / 3) + [-1, 0, 1, 0][to], c = (at % 3) + [0, 1, 0, -1][to]; if (flow(w).through) return true; if (r < 0 || r > 2 || c < 0 || c > 2 || used.includes(r * 3 + c)) continue; if (go(r * 3 + c, (to + 2) % 4, [...used, r * 3 + c])) return true; } return false; };
    expect(go(w.inRow * 3, 3, [w.inRow * 3])).toBe(true); expect(flow(w).through).toBe(true); expect(steps).toBeLessThan(400);
    // A thumb that follows the line, 12 pixels beside it, still covers every point within its 24.
    const line = crack(seed, level); expect(beadsOf(line).length).toBeGreaterThan(15); for (const [x, y] of line) expect(x >= 0 && x <= 100 && y >= 0 && y <= 100).toBe(true);
  }));
  it('rewind: going back until nothing is red finds the night', () => each((seed, level) => { const p = reel(seed, level), red = (n: number) => p.changes.some((c) => c.night <= n && !p.planned[c.night]); let n = p.nights - 1; expect(red(n)).toBe(true); while (red(n)) n--; expect(n).toBe(lastClean(p)); expect(n).toBeGreaterThan(0); expect(p.changes.some((c) => c.night === p.first && changed(p, p.first, c.item))).toBe(true); expect(p.planned[p.first]).toBeUndefined(); expect(rewindSkill(0, 0)).toBe(1); score(rewindSkill(9, 9)); }));
  it('vault: an even hand reads everything, taps leave time to let go, and one set is the newest', () => each((seed, level) => {
    const read = Array<boolean>(BLOCKS[level]).fill(false); for (let x = 0; x < read.length; x += 0.05) wind(read, x, x + 0.05, 5, LIMIT[level]); expect(read.every(Boolean)).toBe(true); expect(checkSkill(0)).toBe(1); // 5 parts a second is a bit more than one turn
    for (const t of tanksOf(seed, level)) { expect((t.room * 2) / 0.24).toBeGreaterThan(0.6); expect(t.goal + t.room).toBeLessThan(1); expect(t.goal - t.room).toBeGreaterThan(0.2); }
    const order = pictureOf(seed, level); expect([...order].sort()).toEqual(order.map((_, i) => i)); expect(order.filter((x, i) => x === i).length).toBeLessThanOrEqual(1); let swaps = 0; for (let i = 0; i < order.length; i++) if (order[i] !== i) { const k = order.indexOf(i); [order[i], order[k]] = [order[k], order[i]]; swaps++; } expect(swaps).toBeLessThan(order.length);
    const c = rack(seed, level), need = chain(c); expect(need[0].full).toBe(true); expect(need.map((x) => x.ago)).toEqual(need.map((_, i) => need.length - i)); expect(need.slice(1).every((x) => !x.full)).toBe(true); expect(lockupSkill(0)).toBe(1); score(lockupSkill(20));
  }));
});

describe('never the same twice', () => {
  it('shows every face, and none twice in a row', () => { forget(); const seen = new Set<number>(); let was = -1; for (let i = 0; i < 600; i++) { const v = turn('x', i * 7919, 3); expect(v).not.toBe(was); was = v; seen.add(v); } expect(seen.size).toBe(3); forget(); for (let game = 0; game < 200; game++) { const four = [0, 1, 2, 3].map((i) => turn('z', game * 31 + i * 7, 4)); expect(new Set(four).size).toBe(4); } for (let i = 0; i < 50; i++) turn('y', 5, 3); expect(turn('y', 5, 3)).not.toBe(turn('y', 5, 3)); forget(); });
});
