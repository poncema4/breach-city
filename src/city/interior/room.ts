import { rng } from '../rng';
import type { Outline, Section } from '../outline';
import { plateUV } from './art';
import { K, paint, type Part } from './geo';
import { MAKE } from './items';
import { lookOf, ROOMS, type Theme } from './looks';
import { disc, PIECES, SMALL, Spot, type Piece } from './pieces';
import { hash, SLAB, type LiveInside, type Plan, type Slot } from './plan';
import { BLACK, BRASS, CREAM, DARK, fabric, INK, IRON, Kit, LAMP, LEAFA, LEAFB, NAVY, OAK, OCHRE, pick, PICTURE, RED, SHEET, TEAL, WALNUT, WALNUTV, WHITE } from './props';

/** The rooms inside a building: walls, floors, lamps and furniture, laid into the real outline, and the neat cut face around them. */

const LIKES: Partial<Record<string, string[]>> = { pipe: ['engine'], program: ['engine', 'studio'], robot: ['studio'], door: ['lobby'], person: ['office', 'lobby'], mail: ['lobby', 'garden'], vault: ['library'], key: ['library'], files: ['library', 'garden'], screen: ['office', 'studio'], camera: ['studio', 'garden'] };
/** For a building without rooms of its own, the look follows what is on the floor, and no two floors share one. */
export function themes(inside: LiveInside): string[] {
  const used = new Set<string>(), all = Object.keys(ROOMS), r = rng(hash(inside.host) + 3);
  return inside.floors.map((f) => {
    const score = new Map(all.map((t) => [t, r() * 0.5])); for (const it of f.items) (LIKES[it.kind] ?? []).forEach((t, i) => score.set(t, score.get(t)! + 1 - i * 0.4));
    const best = all.filter((t) => !used.has(t)).sort((a, b) => score.get(b)! - score.get(a)!)[0]; used.add(best); return best;
  });
}

export interface Rooms {
  slabs: Part[]; hung: { part: Part; floor: number }[]; dress: Part[][]; /** Barrier tape, seen when the machine is cut off. */ tape: Part[]; /** Somebody who should not be here. */ thief: Part[];
  lamps: { floor: number; x: number; y: number; z: number; power: number }[];
  extras: { floor: number; x: number; z: number; hx: number; hz: number }[];
}

const CUT = paint('#d9ccb0', K.Wall, 0), TAPE = paint('#e8b23c', K.Gloss);

/** Closes the building where it was cut: the thickness of its walls, and the floors above and below the opening. */
function cutFace(k: Kit, part: Part, o: Outline, sec: Section, s: number) {
  const b = k.b, N = o.size * o.size, X = (i: number) => (o.x0 + i * o.cell) / s, Z = (j: number) => (o.z0 + j * o.cell) / s, row = (zf: number) => Math.max(0, Math.min(o.size - 1, Math.floor((zf - o.z0) / o.cell)));
  const face = (x0: number, x1: number, y0: number, y1: number, z: number) => b.quad(b.v(x0, y0, z, 0, 0, 1, CUT), b.v(x1, y0, z, 0, 0, 1, CUT), b.v(x1, y1, z, 0, 0, 1, CUT), b.v(x0, y1, z, 0, 0, 1, CUT));
  const lid = (x0: number, x1: number, y: number, z0: number, z1: number, up: number) => { const v = (x: number, z: number) => b.v(x, y, z, 0, up, 0, CUT); if (up > 0) b.quad(v(x0, z1), v(x1, z1), v(x1, z0), v(x0, z0)); else b.quad(v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)); };
  b.on(part, -1, () => {
    let held: { id: string; y: number; spans: [number, number][]; z: number } | null = null; const flush = (y: number) => { if (held) for (const [a, c] of held.spans) face(a, c, held.y, y, held.z); held = null; };
    for (let q = 0; q <= o.levels; q++) {
      const c = q < o.levels ? sec.cut[q] : null, y = (q * o.step) / s; if (!c) { flush(y); continue; }
      const at = q * N + row(c.zf) * o.size, holes = [...c.runs].sort((p, r) => p[0] - r[0]), spans: [number, number][] = []; let a = -1;
      for (let i = 0; i <= o.size; i++) { const on = i < o.size && o.solid[at + i]; if (on && a < 0) a = i; else if (!on && a >= 0) { let from = o.x0 + a * o.cell + o.cell * 0.4; const to = o.x0 + i * o.cell - o.cell * 0.4; for (const [h0, h1] of holes) { if (h1 <= from || h0 >= to) continue; if (h0 > from) spans.push([from / s, h0 / s]); from = Math.max(from, h1); } if (from < to) spans.push([from / s, to / s]); a = -1; } }
      const id = spans.map((p) => p.map((v) => v.toFixed(2)).join()).join(';') + c.zf.toFixed(3); if (held && (held as { id: string }).id !== id) flush(y); held ??= { id, y, spans, z: c.zf / s };
    }
    for (let q = 0; q <= o.levels; q++) { // where the depth of the cut changes, or it starts or ends, the hollow model needs a floor or a ceiling
      const below = q > 0 ? sec.cut[q - 1]?.zf ?? Infinity : Infinity, above = q < o.levels ? sec.cut[q]?.zf ?? Infinity : Infinity; if (below === above || q === 0) continue;
      const up = above < below, level = Math.min(o.levels - 1, up ? q - 1 : q), j0 = row(Math.min(below, above)), far = Math.max(below, above), j1 = far === Infinity ? o.size - 1 : row(far), y = (q * o.step) / s; let open: { a: number; b: number; j: number }[] = [];
      for (let j = j0; j <= j1 + 1; j++) { const now: { a: number; b: number }[] = []; if (j <= j1) { let a = -1; for (let i = 0; i <= o.size; i++) { const on = i < o.size && o.solid[level * N + j * o.size + i]; if (on && a < 0) a = i; else if (!on && a >= 0) { now.push({ a, b: i }); a = -1; } } } const stay: typeof open = []; for (const h of open) if (now.some((n) => n.a === h.a && n.b === h.b)) stay.push(h); else lid(X(h.a + 0.4), X(h.b - 0.4), y, Z(h.j), Z(j), up ? 1 : -1); for (const n of now) if (!stay.some((h) => h.a === n.a && h.b === n.b)) stay.push({ ...n, j }); open = stay; }
    }
  });
}

export function buildRooms(k: Kit, root: Part, inside: LiveInside, slots: Slot[], plan: Plan, sec: Section | null): Rooms {
  const b = k.b, { rooms } = plan, n = inside.floors.length, seed = hash(inside.host), style = lookOf(inside.host), auto = style.rooms.length ? null : themes({ host: inside.host, floors: inside.floors.map((fl, f) => ({ ...fl, items: slots.filter((s) => s.floor === f).map((s) => ({ kind: s.home, name: '', about: '' })) })) });
  const look: Theme[] = rooms.map((_, f) => auto ? ROOMS[auto[f % n]] : style.rooms[f < n ? f % style.rooms.length : (f * 2 + 1) % style.rooms.length]);
  let r = rng(seed + 1);
  const lamps: Rooms['lamps'] = [], extras: Rooms['extras'] = [], tape: Part[] = [], thief: Part[] = [], shell = b.newPart(root), fine = b.detail, sharp = b.soft;
  if (sec) cutFace(k, shell, sec.outline, sec, plan.scale);
  const windowAt = (f: number, x: number, w: number) => { // evening city outside
    const t = look[f], y = rooms[f].y + 0.98, h = 1.4, z = rooms[f].zb; b.on(shell, f, () => {
      b.box(x, y - 0.09, z + 0.05, w + 0.26, 0.1, 0.24, t.trim, 0.02); b.box(x, y, z + 0.03, w + 0.18, h + 0.1, 0.07, t.trim, 0.02); b.card(x, y + h / 2, z + 0.067, w, h, paint('#ffffff', K.Sky), [0, 0, 1, 1]); for (const u of [-w / 4, 0, w / 4]) b.box(x + u, y, z + 0.08, u ? 0.028 : 0.05, h, 0.03, t.trim, 0.006); for (const q of [0.36, 0.72]) b.box(x, y + h * q, z + 0.08, w, 0.03, 0.03, t.trim, 0.006); b.box(x, y + h + 0.06, z + 0.06, w + 0.32, 0.11, 0.18, t.trim, 0.025);
      const c = fabric(pick(r, ['#8d3c2d', '#c39a55', '#2c6562', '#ddcfae'])); b.rod([x - w / 2 - 0.24, y + h + 0.03, z + 0.2], [x + w / 2 + 0.24, y + h + 0.03, z + 0.2], 0.02, BRASS, 0.02, 6); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.at(x + s * (w / 2 + 0.17 - i * 0.075), y - 0.14, z + 0.19 + (i % 2) * 0.03, () => b.box(0, 0, 0, 0.085, h + 0.16, 0.06, c, 0.028));
    });
  };
  const porthole = (f: number, x: number) => b.on(shell, f, () => { const z = rooms[f].zb, y = rooms[f].y + 1.62; b.at(x, y, z + 0.05, () => { disc(b, 0, 0, 0.01, 0.46, paint('#ffffff', K.Sky)); b.torus(0, 0, 0.02, 0.47, 0.07, BRASS, 24, 6); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.ball(Math.cos(a) * 0.47, Math.sin(a) * 0.47, 0.085, 0.022, 0.022, 0.016, IRON, 5); } b.box(0, -0.46, 0.015, 0.035, 0.92, 0.025, BRASS, 0); }); });

  // ------------------------------------------------------------ walls
  rooms.forEach((q, f) => {
    const t = look[f], y = q.y, L = q.x1 - q.x0, D = q.zf - q.zb, tall = q.h - SLAB, mid = (q.x0 + q.x1) / 2, mz = (q.zb + q.zf) / 2, low = 0.92; b.detail = q.story ? fine : fine * 0.6; b.soft = q.story ? sharp : 0.7; b.on(shell, f, () => {
      b.at(mid, y + tall / 2, q.zb, () => b.card(0, 0, 0, L, tall + 0.02, t.wall)); b.at(q.x0, y + tall / 2, mz, () => b.card(0, 0, 0, D, tall + 0.02, t.wall), Math.PI / 2); b.at(q.x1, y + tall / 2, mz, () => b.card(0, 0, 0, D, tall + 0.02, t.wall), -Math.PI / 2);
      const run = (len: number, bays: number) => { // panelling, skirting and rails along one wall
        if (!q.story) { b.box(0, 0, 0.012, len, low, 0.025, t.low, 0); b.box(0, low, 0.03, len, 0.055, 0.06, t.rail, 0); b.box(0, tall - 0.12, 0.05, len, 0.12, 0.1, t.trim, 0); return; }
        if (t.panel) { b.box(0, 0, 0.02, len, low, 0.04, t.low, 0); const w = len / bays; for (let i = 0; i < bays; i++) { const x = -len / 2 + w * (i + 0.5); b.box(x, 0.24, 0.045, w - 0.2, low - 0.36, 0.03, t.low, 0.012); b.box(x, 0.31, 0.057, w - 0.36, low - 0.5, 0.03, t.low, 0); } } else { b.box(0, 0, 0.012, len, low, 0.025, t.low, 0); }
        b.box(0, low, 0.035, len, 0.055, 0.075, t.rail, 0.016); b.box(0, 0, 0.04, len, 0.15, 0.09, t.panel ? t.low : t.trim, 0.02); b.box(0, tall - 0.12, 0.05, len, 0.12, 0.11, t.trim, 0.03); b.box(0, tall - 0.34, 0.02, len, 0.03, 0.045, t.rail, 0.01);
      };
      b.at(mid, y, q.zb, () => run(L, Math.max(3, Math.round(L * 0.95)))); b.at(q.x0, y, mz, () => run(D, 5), Math.PI / 2); b.at(q.x1, y, mz, () => run(D, 5), -Math.PI / 2);
    });
  });

  // ------------------------------------------------------------ floors and what stands on them
  const slabs: Part[] = [], hung: Rooms['hung'] = [], dress: Part[][] = []; let staff = 0;
  rooms.forEach((q, f) => {
    r = rng(seed + 11 + f * 37); // its own dice, so a change on one floor leaves the others alone
    b.detail = q.story ? fine : fine * 0.55; b.soft = q.story ? sharp : 0.6;
    const IN_L = q.x0, IN_R = q.x1, IN_BACK = q.zb, OPEN_Z = q.zf, ITEMS_L = q.x0 + 0.12, ITEMS_R = q.x1 - 0.1, CLEAR = q.h - SLAB, y0 = q.y, L = IN_R - IN_L, D = OPEN_Z - IN_BACK, mid = (IN_L + IN_R) / 2, mz = (IN_BACK + OPEN_Z) / 2;
    const t = look[f], slab = b.newPart(root, 0, q.y, 0); slabs.push(slab);
    b.on(slab, f, () => {
      const v = (x: number, z: number) => b.v(x, 0.002, z, 0, 1, 0, t.floor); b.quad(v(IN_L, OPEN_Z), v(IN_R, OPEN_Z), v(IN_R, IN_BACK), v(IN_L, IN_BACK));
      const c = (x: number, z: number) => b.v(x, CLEAR, z, 0, -1, 0, t.ceiling); b.quad(c(IN_L, IN_BACK), c(IN_R, IN_BACK), c(IN_R, OPEN_Z), c(IN_L, OPEN_Z)); if (t.beams) for (let i = 0, m = Math.max(2, Math.round(L / 1.9)); i < m; i++) b.box(IN_L + (L * (i + 0.5)) / m, CLEAR - 0.17, mz, 0.17, 0.18, D - 0.1, t.beams, 0.02);
    });
    b.on(slab, -1, () => { // the cut edge of the floor, finished like a picture frame
      b.box(mid, -0.03, OPEN_Z + 0.02, L + 0.1, 0.05, 0.08, BRASS, 0); b.box(mid, CLEAR, OPEN_Z - 0.01, L + 0.1, SLAB, 0.06, CREAM, 0); for (const x of [IN_L - 0.03, IN_R + 0.03]) b.box(x, 0, OPEN_Z, 0.07, CLEAR, 0.06, CREAM, 0);
      if (q.story) { const w = Math.min(2.3, L * 0.32), h = w * 0.21; b.box(IN_L + w / 2 + 0.05, -0.07 - h, OPEN_Z + 0.08, w, h + 0.08, 0.05, BRASS, 0.018); b.card(IN_L + w / 2 + 0.05, -0.03 - h / 2, OPEN_Z + 0.1065, w - 0.1, h, paint('#ffffff', K.Plate), plateUV(f)); }
    });
    tape.push(k.part(slab, -1, mid, 0, OPEN_Z + 0.06, () => { for (const [ya, yb] of [[0.62, 1.12], [1.12, 0.62]]) { const len = Math.hypot(L, yb - ya); b.at(0, (ya + yb) / 2, 0, () => { b.box(0, -0.05, 0, len, 0.1, 0.012, TAPE, 0); for (let i = 0; i < L * 2; i++) b.box(-len / 2 + 0.25 + i * 0.5, -0.05, 0.008, 0.16, 0.1, 0.004, BLACK, 0); }, 0, 1, 0, Math.atan2(yb - ya, L)); } }));

    const mine = slots.filter((s) => s.floor === f), parts = [0, 1, 2].map(() => b.newPart(slab)), at = (x: number) => parts[Math.max(0, Math.min(2, Math.floor(((x - IN_L) / L) * 3)))]; dress.push(parts);
    const boxes = mine.map((s) => ({ x: s.x, z: s.z, hx: s.hx, hz: s.hz }));
    const put = (x: number, z: number, hx: number, hz: number, fn: () => void, shadow = true) => { boxes.push({ x, z, hx, hz }); if (shadow && q.story) extras.push({ floor: f, x, z, hx, hz }); b.on(at(x), f, () => b.at(x, 0, z, fn)); };
    const clear = (x: number, z: number, hx: number, hz: number) => x - hx > IN_L + 0.05 && x + hx < IN_R - 0.05 && z + hz < OPEN_Z - 0.1 && boxes.every((o) => Math.abs(o.x - x) > o.hx + hx + 0.04 || Math.abs(o.z - z) > o.hz + hz + 0.04) && mine.every((o) => o.z > z || Math.abs(o.x - x) > o.hx * 0.9 + hx); // and never in front of something clickable
    const zB = IN_BACK + 0.09, stand = (p: Piece, c: number, z = zB + p.hz) => { boxes.push({ x: c, z, hx: p.w / 2, hz: p.hz }); if (q.story) extras.push({ floor: f, x: c, z, hx: p.w / 2 - 0.06, hz: p.hz }); p.make(new Spot(k, at(c), f, r, c, 0, z)); };

    if (!q.story) { // a quieter floor: more of the same work
      let x = IN_L + 0.12, i = f; while (IN_R - x > 0.75) { const p = PIECES[style.crew[i++ % style.crew.length]] as Piece; if (p.w > IN_R - x || p.hz * 2 > D - 0.2 || p.h > CLEAR - 0.1) { if (i > f + 40) break; if (IN_R - x < 1.0) { put(x + 0.35, zB + 0.24, 0.24, 0.2, () => k.plant(0, 0, r, false)); break; } if (style.crew.every((n) => (PIECES[n] as Piece).w > IN_R - x)) break; continue; } stand(p, x + p.w / 2); x += p.w + 0.16; }
      if (style.staff && staff < 5 && L > 3 && D > 3) { const m = Math.min(2, Math.floor(L / 3.4)); for (let j = 0; j < m && staff < 5; j++, staff++) { const c = IN_L + (L * (j + 0.5)) / m, z = Math.min(OPEN_Z - 1.1, IN_BACK + 2.9), hold = b.newPart(slab, c, 0, z); parts.push(hold); b.on(hold, f, () => MAKE.person[0](k, hold, { floor: f, item: 0, kind: 'person', home: 'person', variant: 0, prize: false, x: c, y: q.y, z, hx: 0.95, hz: 0.85, h: 1.72, wall: false, seed: seed + f * 7 + j }, r)); } }
      const lx = L > 5 ? [IN_L + L * 0.28, IN_L + L * 0.72] : [mid]; lx.forEach((x) => { const y = CLEAR - 0.5; lamps.push({ floor: f, x, y: y0 + y, z: mz, power: 0.8 }); const hang = b.newPart(slab, x, CLEAR, mz); hung.push({ part: hang, floor: f }); b.on(hang, f, () => { b.rod([0, 0, 0], [0, -0.42, 0], 0.012, IRON, 0.012, 4); b.lathe(0, -0.5, 0, [[0.22, 0], [0.07, 0.13], [0, 0.15]], t.shade, 10); b.ball(0, -0.5, 0, 0.09, 0.07, 0.09, LAMP, 8); }); });
      return;
    }

    // Along the back wall, between the clickable things.
    let from = ITEMS_L; const gaps: [number, number][] = []; for (const s of mine.filter((o) => o.wall)) { if (s.x - s.hx - from > 0.4) gaps.push([from, s.x - s.hx - 0.08]); from = s.x + s.hx + 0.08; } if (ITEMS_R - from > 0.4) gaps.push([from, ITEMS_R]);
    let windows = 0, turn = f; const used = new Set<number>(), shown = new Set<string>();
    for (const [g0, g1] of gaps) {
      let x = g0; while (g1 - x > 0.42) {
        const left = g1 - x, own = style.own.map((_, i) => style.own[(turn + i) % style.own.length]).find((m) => !shown.has(m) && (PIECES[m] as Piece).w <= left && (PIECES[m] as Piece).h < CLEAR - 0.05);
        if (own && !(windows < 1 && style.window !== 'none' && shown.size && left > 1.75)) { const p = PIECES[own] as Piece; shown.add(own); turn++; stand(p, x + p.w / 2); x += p.w + 0.1; continue; }
        const opts = ([[1.75, 0], [1.3, 1], [1.45, 2], [1.0, 3], [0.7, 4], [0.62, 5], [0.95, 6], [0.5, 7], [1.5, 8]] as const).filter(([w, id]) => w <= left && style.stock.includes(id) && (id === 0 ? windows < 2 && style.window !== 'none' : !used.has(id))), wantWindow = !windows && left >= 1.75 && style.window !== 'none', [w, id] = wantWindow ? ([1.75, 0] as const) : opts.length ? pick(r, opts) : ([Math.min(left, 0.6), 9] as const); used.add(id);
        const c = x + Math.min(w, left) / 2; x += w + 0.06;
        if (id === 0 && style.window === 'porthole') { windows++; porthole(f, c); if (style.small.includes('barrel')) put(c, zB + 0.2, 0.22, 0.2, () => SMALL.barrel[2](new Spot(k, at(c), f, r, c, 0, zB + 0.2))); }
        else if (id === 0) { windows++; windowAt(f, c, 1.2); put(c, zB + 0.12, 0.6, 0.12, () => { for (let i = 0; i < 9; i++) b.box(-0.48 + i * 0.12, 0.08, 0, 0.095, 0.62, 0.13, CREAM, 0.035); b.box(0, 0.13, 0, 1.06, 0.05, 0.08, CREAM, 0.015); b.rod([0.56, 0, 0], [0.56, 0.24, 0], 0.022, BRASS); }); }
        else if (id === 1) put(c, zB + 0.18, 0.6, 0.18, () => { const wd = pick(r, [WALNUT, OAK]); for (const u of [-0.58, 0.58]) b.box(u, 0, 0, 0.05, 2.05, 0.34, wd, 0.012); b.box(0, 0, -0.14, 1.14, 2.05, 0.03, DARK, 0); for (let j = 0; j < 6; j++) { b.box(0, j * 0.4, 0, 1.14, 0.035, 0.33, wd, 0.008); if (j < 5) { if ((j + f) % 4 === 3) { b.ball(-0.3, j * 0.4 + 0.15, 0.02, 0.1, 0.12, 0.1, pick(r, [OCHRE, TEAL, RED]), 10); k.books(0.18, j * 0.4 + 0.035, 0.02, 0.6, r, 0.3); } else k.books(0, j * 0.4 + 0.035, 0.02, 1.06, r, 0.32); } } b.box(0, 2.04, 0, 1.24, 0.07, 0.4, wd, 0.02); });
        else if (id === 2) { put(c, zB + 0.22, 0.66, 0.22, () => { const wd = pick(r, [WALNUT, TEAL, OAK, CREAM]); b.box(0, 0.16, 0, 1.3, 0.6, 0.42, wd, 0.025); b.box(0, 0.76, 0, 1.36, 0.045, 0.46, WALNUT, 0.015); k.legs(1.2, 0.34, 0.17, 0.05, BRASS); for (const u of [-0.32, 0.32]) k.front(u, 0.2, 0.21, 0.6, 0.52, wd, 'knob'); b.lathe(-0.36, 0.8, 0, [[0, 0], [0.07, 0], [0.11, 0.1], [0.05, 0.24], [0.06, 0.28], [0.045, 0.28], [0, 0.2]], pick(r, [TEAL, OCHRE, CREAM]), 12); for (let i = 0; i < 6; i++) b.rod([-0.36, 1.04, 0], [-0.36 + Math.sin(i * 1.1) * 0.13, 1.3 + (i % 3) * 0.06, Math.cos(i * 1.1) * 0.08], 0.008, LEAFB, 0.02, 4); b.box(0.2, 0.8, 0, 0.3, 0.05, 0.22, RED, 0.01); b.box(0.22, 0.85, 0, 0.27, 0.045, 0.2, NAVY, 0.01); }); b.on(shell, f, () => k.picture(c + 0.05, y0 + 1.78, IN_BACK + 0.03, 0.92, 0.66, pick(r, ['harbor', 'plan', 'wave', 'harbor']), pick(r, [BRASS, WALNUT]))); }
        else if (id === 3) { b.on(shell, f, () => k.picture(c, y0 + 1.74, IN_BACK + 0.03, 0.6, 0.8, pick(r, ['portrait', 'leaf', 'wave', 'poster']), pick(r, [BRASS, WALNUT, INK]))); put(c, zB + 0.2, 0.3, 0.2, () => { b.cyl(0, 0.4, 0, 0.26, 0.26, 0.06, fabric(pick(r, ['#8d3c2d', '#2c6562', '#c39a55'])), 18, 0.02); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.rod([Math.sin(a) * 0.12, 0.4, Math.cos(a) * 0.12], [Math.sin(a) * 0.21, 0.02, Math.cos(a) * 0.21], 0.022, WALNUTV, 0.016, 6); } }); }
        else if (id === 4) put(c, zB + 0.24, 0.24, 0.2, () => k.plant(0, 0, r));
        else if (id === 5) put(c, zB + 0.18, 0.26, 0.17, () => { b.box(0, 0, 0, 0.46, 0.4, 0.3, WALNUT, 0.02); b.box(0, 0.4, 0, 0.36, 0.95, 0.24, WALNUTV, 0.02); b.box(0, 1.35, 0, 0.48, 0.52, 0.3, WALNUT, 0.03); b.plate(0, 1.87, 0, [[-0.26, 0], [0.26, 0], [0, 0.16]], 0.28, WALNUT); b.card(0, 1.62, 0.153, 0.38, 0.38, PICTURE, [192 / 512, 352 / 512, 288 / 512, 448 / 512]); b.box(0, 0.5, 0.122, 0.22, 0.72, 0.01, BLACK, 0); const q = k.part(at(c), f, c, 1.2, zB + 0.18 + 0.14, () => { b.rod([0, 0, 0], [0, -0.48, 0], 0.01, BRASS, 0.01, 5); b.ball(0, -0.52, 0, 0.065, 0.065, 0.02, BRASS, 12); }); k.anim((m) => { q.node.rotation.z = Math.sin(m.t * 3.1) * 0.13; }); for (const [l, a] of [[0.1, 0.9], [0.15, -1.1]]) b.at(0, 1.62, 0.158, () => b.box(0, 0, 0, 0.016, l, 0.006, BLACK, 0), 0, 1, 0, a); });
        else if (id === 6) { b.on(shell, f, () => { k.picture(c, y0 + 1.7, IN_BACK + 0.03, 0.8, 0.46, 'notes', OAK, false); }); put(c, zB + 0.17, 0.4, 0.17, () => { for (let i = 0; i < 3; i++) { b.box(-0.1 + i * 0.1, i * 0.28, 0, 0.62 - i * 0.12, 0.27, 0.32, paint(['#b98f5e', '#a86a4a', '#c9a26a'][i]), 0.014); b.box(-0.1 + i * 0.1, i * 0.28 + 0.12, 0, 0.625 - i * 0.12, 0.035, 0.325, paint('#e9d6a8'), 0); } }); }
        else if (id === 7) put(c, zB + 0.2, 0.2, 0.18, () => { b.lathe(0, 0, 0, [[0, 0], [0.19, 0], [0.2, 0.03], [0.04, 0.08], [0.026, 1.75], [0.045, 1.8], [0, 1.88]], WALNUT, 10); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.rod([0, 1.62, 0], [Math.sin(a) * 0.17, 1.74, Math.cos(a) * 0.17], 0.014, BRASS, 0.014, 5); } b.lathe(0.09, 0.82, 0.12, [[0.15, 0], [0.13, 0.35], [0.1, 0.72], [0.03, 0.82]], fabric(pick(r, ['#c39a55', '#2c4257', '#8d3c2d'])), 10); b.ball(-0.12, 1.78, 0.1, 0.11, 0.07, 0.11, fabric('#3a2a20'), 12); b.cyl(-0.12, 1.75, 0.1, 0.17, 0.17, 0.018, fabric('#3a2a20'), 14); });
        else if (id === 8) { b.on(shell, f, () => { k.picture(c, y0 + 1.78, IN_BACK + 0.03, 1.2, 0.68, 'world', WALNUT); }); put(c, zB + 0.24, 0.68, 0.24, () => { const q = fabric(pick(r, ['#7c3527', '#2f6d6a', '#33506a', '#b98545'])); b.box(0, 0.14, 0, 1.34, 0.24, 0.46, q, 0.05); for (const u of [-0.32, 0.32]) b.box(u, 0.34, 0.03, 0.6, 0.13, 0.42, q, 0.05); b.box(0, 0.34, -0.17, 1.3, 0.46, 0.14, q, 0.06); for (const u of [-0.63, 0.63]) b.box(u, 0.18, 0, 0.13, 0.42, 0.48, q, 0.055); k.legs(1.2, 0.36, 0.15, 0.05, DARK); b.at(-0.4, 0.44, 0, () => b.box(0, 0, 0, 0.3, 0.28, 0.1, fabric('#e0b45c'), 0.045), 0.2, 1, -0.3); }); }
        else if (w > 0.42) put(c, zB + 0.22, 0.2, 0.18, () => k.plant(0, 0, r, w > 0.55 && r() > 0.5));
      }
    }
    // On the open floor: a rug, and small things where they fit.
    if (t.rug) { const free = mine.filter((s) => !s.wall), cx = free.length ? free[Math.floor(free.length / 2)].x : (ITEMS_L + ITEMS_R) / 2, w = Math.min(4.3, L * 0.6), x = Math.max(ITEMS_L + w / 2, Math.min(ITEMS_R - w / 2, cx)), rug = t.rug; b.on(parts[1], f, () => b.at(x, 0.014, OPEN_Z - 1.75, () => { b.box(0, -0.014, 0, w + 0.03, 0.012, 2.18, paint('#d8b27a', K.Cloth), 0); b.at(0, 0.0, 0, () => b.card(0, 0, 0, w, 2.15, PICTURE, ({ rugRed: [0.002, 0.002, 0.498, 0.248], rugTeal: [0.502, 0.002, 0.998, 0.248], rugNavy: [0.002, 0.252, 0.498, 0.498], runner: [0.502, 0.252, 0.998, 0.373] } as const)[rug]), 0, 1, -Math.PI / 2); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) b.box(s * (w / 2 + 0.05), -0.012, -1.03 + i * 0.098, 0.08, 0.01, 0.03, SHEET, 0); })); }
    const small: [number, number, () => void][] = [
      [0.24, 0.22, () => k.plant(0, 0, r)],
      [0.27, 0.27, () => { const c = pick(r, ['#8d3c2d', '#2c6562', '#33506a']); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.rod([Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17], [Math.sin(a) * 0.2, 0.0, Math.cos(a) * 0.2], 0.02, WALNUTV, 0.016, 6); } b.cyl(0, 0.2, 0, 0.25, 0.26, 0.17, fabric(c), 20, 0.05); b.at(0, 0.27, 0, () => b.torus(0, 0, 0, 0.262, 0.011, fabric('#d8b27a'), 22, 4), 0, 1, Math.PI / 2); }],
      [0.22, 0.22, () => { b.cyl(0, 0, 0, 0.16, 0.16, 0.02, BRASS, 16); b.rod([0, 0.02, 0], [0, 0.5, 0], 0.018, BRASS); b.cyl(0, 0.5, 0, 0.22, 0.22, 0.03, WALNUT, 20, 0.01); b.lathe(0, 0.53, 0, [[0, 0], [0.05, 0], [0.075, 0.07], [0.035, 0.16], [0.045, 0.19], [0, 0.15]], TEAL, 12); for (let i = 0; i < 6; i++) { b.rod([0, 0.7, 0], [Math.sin(i * 1.1) * 0.1, 0.86 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1], 0.007, LEAFA, 0.007, 4); b.ball(Math.sin(i * 1.1) * 0.1, 0.89 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1, 0.045, 0.045, 0.045, fabric(i % 2 ? '#d9694a' : '#f0d6a2'), 7); } }],
      [0.16, 0.16, () => { b.lathe(0, 0, 0, [[0, 0.02], [0.12, 0.02], [0.12, 0], [0.16, 0.36], [0.145, 0.36], [0.11, 0.04], [0, 0.04]], BRASS, 16); b.ball(0.02, 0.32, 0, 0.09, 0.07, 0.08, SHEET, 6); }],
      [0.2, 0.2, () => { b.at(0, 0, 0, () => { for (let i = 0; i < 5; i++) b.at(0, i * 0.055, 0, () => b.box(0, 0, 0, 0.36, 0.05, 0.27, fabric(['#8d3c2d', '#2c6562', '#c39a55', '#27435c', '#ddcfae'][i]), 0.01), i * 0.37); }); }],
    ];
    const names = ['plant', 'stool', 'table', 'bin', 'books'], first = Math.floor(r() * style.small.length); let placed = 0; for (let i = 0; i < 40 && placed < 4; i++) { const name = style.small[(placed + first) % style.small.length], own = name in SMALL ? SMALL[name as keyof typeof SMALL] : null, [hx, hz, fn] = own ?? small[names.indexOf(name)], x = IN_L + 0.35 + r() * (L - 0.7), z = IN_BACK + 1.7 + r() * (D - 2.2); if (clear(x, z, hx + 0.12, hz + 0.1)) { if (own) { boxes.push({ x, z, hx, hz }); extras.push({ floor: f, x, z, hx, hz }); own[2](new Spot(k, at(x), f, r, x, 0, z)); } else put(x, z, hx, hz, fn as () => void); placed++; } }
    // Somebody in a dark coat, for when the machine is not ours alone.
    for (let i = 0; i < 30; i++) { const x = IN_L + 0.6 + r() * (L - 1.2), z = IN_BACK + 1.5 + r() * (D - 2.1); if (!clear(x, z, 0.3, 0.26)) continue; boxes.push({ x, z, hx: 0.3, hz: 0.26 }); const hold = b.newPart(slab, x, 0, z), coat = fabric('#1d2027'); thief.push(hold); b.on(hold, f, () => { b.lathe(0, 0.04, 0, [[0.2, 0], [0.24, 0.04], [0.17, 0.6], [0.2, 1.06], [0.13, 1.26], [0, 1.3]], coat, 16); for (const m of [-1, 1]) { b.box(m * 0.09, 0, 0.06, 0.1, 0.08, 0.24, BLACK, 0.03); b.rod([m * 0.2, 1.16, 0], [m * 0.27, 0.86, 0.1], 0.06, coat, 0.05, 8); b.rod([m * 0.27, 0.86, 0.1], [m * 0.1, 0.92, 0.3], 0.05, coat, 0.04, 8); } }); const head = k.part(hold, f, 0, 1.44, 0.01, () => { b.ball(0, 0, 0, 0.17, 0.2, 0.18, coat, 14); b.ball(0, -0.01, 0.075, 0.115, 0.135, 0.11, BLACK, 12); for (const m of [-1, 1]) b.ball(m * 0.045, 0.02, 0.18, 0.017, 0.013, 0.01, paint('#ff5a3c', K.Led, 2.2), 6); }); b.on(hold, f, () => b.at(0, 0.9, 0.34, () => { b.box(0, 0, 0, 0.26, 0.2, 0.02, IRON, 0.006); b.card(0, 0.1, 0.0115, 0.22, 0.15, paint('#ffffff', K.Art), [288 / 512, 352 / 512, 360 / 512, 448 / 512]); }, 0, 1, -0.5)); k.anim((m) => { head.node.rotation.y = Math.sin(m.t * 0.9 + f) * 0.7; }); break; }

    // Hanging lamps go between the items, never over them.
    const m = mine.length, spots = Array.from({ length: Math.max(0, m - 1) }, (_, i) => (mine[i].x + mine[i].hx + mine[i + 1].x - mine[i + 1].hx) / 2), xs = spots.length > 2 ? [spots[0], spots[spots.length >> 1], spots[spots.length - 1]].filter((o, i, a) => a.indexOf(o) === i) : spots;
    if (mine[0] && mine[0].x - mine[0].hx - IN_L > 0.35) xs.unshift(Math.max(IN_L + 0.32, (mine[0].x - mine[0].hx + IN_L) / 2)); xs.push(IN_R - 0.4); if (xs[0] - IN_L > 1.2) xs.unshift(IN_L + 0.4);
    xs.slice(0, 4).forEach((x, i) => {
      const y = CLEAR - 0.55, z = OPEN_Z - (i % 2 ? 1.9 : 1.55), hang = b.newPart(slab, x, CLEAR, z), dy = y - CLEAR; hung.push({ part: hang, floor: f }); lamps.push({ floor: f, x, y: y0 + y - 0.03, z, power: 0.95 }); b.on(hang, f, () => {
        b.lathe(0, -0.05, 0, [[0.05, 0], [0.09, 0.03], [0.09, 0.05]], BRASS, 12); b.rod([0, -0.03, 0], [0, dy + 0.2, 0], 0.009, IRON, 0.009, 4);
        if (t.lamp === 'ring') { b.at(0, dy, 0, () => b.torus(0, 0, 0, 0.27, 0.026, IRON, 20, 5), 0, 1, Math.PI / 2); for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; b.cyl(Math.sin(a) * 0.27, dy + 0.02, Math.cos(a) * 0.27, 0.028, 0.028, 0.1, WHITE, 7, 0); b.ball(Math.sin(a) * 0.27, dy + 0.16, Math.cos(a) * 0.27, 0.024, 0.045, 0.024, LAMP, 6); if (j % 2) b.rod([0, dy + 0.3, 0], [Math.sin(a) * 0.27, dy + 0.02, Math.cos(a) * 0.27], 0.007, IRON, 0.007, 3); } }
        else if (t.lamp === 'bar') { b.box(0, dy + 0.02, 0, 0.12, 0.07, 1.3, WHITE, 0.02); b.box(0, dy - 0.02, 0, 0.09, 0.045, 1.24, LAMP, 0.015); for (const d of [-0.5, 0.5]) b.rod([0, dy + 0.08, d], [0, -0.02, d], 0.006, IRON, 0.006, 3); }
        else if (t.lamp === 'globe') { b.cyl(0, dy + 0.13, 0, 0.055, 0.04, 0.09, BRASS, 12); b.ball(0, dy, 0, 0.15, 0.15, 0.15, LAMP, 16); }
        else if (t.lamp === 'dome') { b.lathe(0, dy, 0, [[0.27, -0.02], [0.255, 0.05], [0.17, 0.14], [0.06, 0.18], [0.04, 0.26], [0, 0.27]], t.shade, 20); b.lathe(0, dy, 0, [[0.262, -0.02], [0.24, 0.045], [0, 0.12]], paint('#ffd9a0', K.Lamp, 0.8), 18); b.ball(0, dy + 0.005, 0, 0.075, 0.075, 0.075, LAMP, 12); }
        else if (t.lamp === 'cage') { b.lathe(0, dy + 0.1, 0, [[0.2, 0], [0.1, 0.09], [0.05, 0.12], [0.04, 0.2], [0, 0.2]], t.shade, 16); b.ball(0, dy + 0.01, 0, 0.08, 0.1, 0.08, LAMP, 12); for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; b.rod([Math.sin(a) * 0.12, dy + 0.11, Math.cos(a) * 0.12], [Math.sin(a) * 0.09, dy - 0.12, Math.cos(a) * 0.09], 0.008, IRON, 0.008, 4); } b.at(0, dy - 0.12, 0, () => b.torus(0, 0, 0, 0.09, 0.01, IRON, 12, 4), 0, 1, Math.PI / 2); }
        else { for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2 + 0.78; b.rod([Math.sin(a) * 0.14, dy - 0.15, Math.cos(a) * 0.14], [Math.sin(a) * 0.14, dy + 0.13, Math.cos(a) * 0.14], 0.012, BRASS, 0.012, 4); } b.box(0, dy - 0.17, 0, 0.24, 0.03, 0.24, BRASS, 0.008); b.lathe(0, dy + 0.12, 0, [[0.18, 0], [0.05, 0.1], [0, 0.12]], BRASS, 4); b.cyl(0, dy - 0.14, 0, 0.075, 0.075, 0.2, LAMP, 12); }
      }); k.halo(hang, f, 0, dy, 0.02, 0.85, '#ffac5e', 0.5); const o = x * 3; k.anim((e) => { hang.node.rotation.z = Math.sin(e.t * 0.7 + o) * 0.012; });
    });
  });
  b.detail = fine; b.soft = sharp;
  return { slabs, hung, dress, tape, thief, lamps, extras };
}
