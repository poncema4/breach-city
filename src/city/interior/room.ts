import { rng } from '../rng';
import type { Section } from '../outline';
import { plateUV } from './art';
import { K, paint, type Paint, type Part } from './geo';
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
  slabs: Part[]; hung: { part: Part; floor: number }[]; dress: Part[][]; /** Barrier tape, seen when the machine is cut off. */ tape: Part[]; /** Somebody who should not be here. */ thief: Part[]; /** Tools and a ladder, while it is being put right. */ mend: Part[]; /** Fallen plaster, a broken beam, cracks and loose papers, once the machine is damaged. */ wreck: Part[];
  lamps: { floor: number; x: number; y: number; z: number; power: number }[];
  extras: { floor: number; x: number; z: number; hx: number; hz: number }[];
}

const TAPE = paint('#e8b23c', K.Gloss);

/** Closes the building where it was cut: the thickness of its walls, and the floors above and below the opening. */
function cutFace(k: Kit, part: Part, sec: Section, s: number, stuff: Paint) {
  const b = k.b, v = (x: number, y: number, z: number, up: number) => b.v(x / s, y / s, z / s, 0, up, up ? 0 : 1, stuff);
  b.on(part, -1, () => {
    const bare = { ...stuff, e: stuff.e || 4 }; // brick, stone or steel where there is no room behind
    for (const [a0, b0, a1, b1, y0, y1, z, solid] of sec.faces) { const p = solid ? bare : stuff, q = (x: number, y: number) => b.v(x / s, y / s, z / s, 0, 0, 1, p); b.quad(q(a0, y0), q(b0, y0), q(b1, y1), q(a1, y1)); }
    for (const [a0, b0, a1, b1, y, z0, z1, up] of sec.lids) if (up) b.quad(v(a1, y, z1, 1), v(b1, y, z1, 1), v(b0, y, z0, 1), v(a0, y, z0, 1)); else b.quad(v(a0, y, z0, -1), v(b0, y, z0, -1), v(b1, y, z1, -1), v(a1, y, z1, -1));
    const w = (x: number, y: number, z: number, n: number) => b.v(x / s, y / s, z / s, n, 0, 0, stuff);
    for (const [x, p0, q0, p1, q1, y0, y1, n] of sec.cheeks) if (n > 0) b.quad(w(x, y0, q0, 1), w(x, y0, p0, 1), w(x, y1, p1, 1), w(x, y1, q1, 1)); else b.quad(w(x, y0, p0, -1), w(x, y0, q0, -1), w(x, y1, q1, -1), w(x, y1, p1, -1));
  });
}

/** Built a room at a time: the caller decides how many fit into one frame. */
export function* buildRooms(k: Kit, root: Part, inside: LiveInside, slots: Slot[], plan: Plan, sec: Section, stuff: Paint): Generator<void, Rooms> {
  const b = k.b, { rooms } = plan, n = inside.floors.length, seed = hash(inside.host), style = lookOf(inside.host), auto = style.rooms.length ? null : themes({ host: inside.host, floors: inside.floors.map((fl, f) => ({ ...fl, items: slots.filter((s) => s.floor === f).map((s) => ({ kind: s.home, name: '', about: '' })) })) });
  const look: Theme[] = rooms.map((_, f) => auto ? ROOMS[auto[f % n]] : style.rooms[f < n ? f % style.rooms.length : (f * 2 + 1) % style.rooms.length]);
  let r = rng(seed + 1);
  const lamps: Rooms['lamps'] = [], extras: Rooms['extras'] = [], tape: Part[] = [], thief: Part[] = [], mend: Part[] = [], wreck: Part[] = [], shell = b.newPart(root), fine = b.detail, sharp = b.soft, calm = Math.min(0.55, Math.max(0.2, (fine < 0.9 ? 1.6 : 4) / Math.max(1, rooms.length - plan.story))); // a building with many quiet rooms gets simpler furniture in them
  cutFace(k, shell, sec, plan.scale, stuff); yield;
  const view = (f: number, x: number, w: number, h: number): [number, number, number, number] => { const o = (Math.abs(x * 0.37 + f * 0.23 + (seed % 7) * 0.11) % 1) * (1 - w); return [o, 0.98 - h, o + w, 0.98]; }; // which piece of the evening this window shows
  const windowAt = (f: number, x: number, w: number) => { // evening city outside
    const t = look[f], y = rooms[f].y + 0.98, h = 1.4, z = rooms[f].zb, head = Math.abs(rooms[f].h - SLAB - 2.845) < 0.012 ? 0.12 : 0.095; b.on(shell, f, () => { // the head never ends level with the picture rail
      b.box(x, y - 0.09, z + 0.05, w + 0.26, 0.1, 0.24, t.trim, 0.02); b.box(x, y, z + 0.03, w + 0.18, h + 0.08, 0.07, t.trim, 0.02); b.card(x, y + h / 2, z + 0.0725, w, h, paint('#ffffff', K.Sky), view(f, x, 0.42, 0.98)); for (const u of [-w / 4, 0, w / 4]) b.box(x + u, y, z + 0.08, u ? 0.028 : 0.05, h, 0.03, t.trim, 0.006); for (const q of [0.36, 0.72]) b.box(x, y + h * q, z + 0.08, w, 0.03, 0.03, t.trim, 0.006); b.box(x, y + h + 0.06, z + 0.06, w + 0.32, head, 0.18, t.trim, 0.025);
      const c = fabric(pick(r, ['#8d3c2d', '#c39a55', '#2c6562', '#ddcfae'])); b.rod([x - w / 2 - 0.24, y + h + 0.03, z + 0.2], [x + w / 2 + 0.24, y + h + 0.03, z + 0.2], 0.02, BRASS, 0.02, 6); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = x + s * (w / 2 + 0.17 - i * 0.075), v = z + 0.19 + (i % 2) * 0.012; b.rod([u, y - 0.12, v], [u, y + h + 0.01, v], 0.05, c, 0.043, 9); } // round folds: a gap between flat ones is thinner than a pixel
    });
  };
  const porthole = (f: number, x: number) => b.on(shell, f, () => { const z = rooms[f].zb, y = rooms[f].y + 1.62; b.at(x, y, z + 0.05, () => { disc(b, 0, 0, 0.01, 0.46, paint('#ffffff', K.Sky), view(f, x, 0.42, 0.84)); b.torus(0, 0, 0.02, 0.47, 0.07, BRASS, 24, 6); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.ball(Math.cos(a) * 0.47, Math.sin(a) * 0.47, 0.085, 0.022, 0.022, 0.016, IRON, 5); } b.box(0, -0.46, 0.015, 0.035, 0.92, 0.025, BRASS, 0); }); });

  // ------------------------------------------------------------ walls
  for (const [f, q] of rooms.entries()) {
    const t = look[f], y = q.y, L = q.x1 - q.x0, D = q.zf - q.zb, tall = q.h - SLAB, mid = (q.x0 + q.x1) / 2, mz = (q.zb + q.zf) / 2, low = 0.92; b.detail = q.story ? fine : fine * 0.6; b.soft = q.story ? sharp : 0.7; b.on(shell, f, () => {
      b.at(mid, y + tall / 2, q.zb, () => b.card(0, 0, 0, L, tall + 0.02, t.wall)); b.at(q.x0, y + tall / 2, mz, () => b.card(0, 0, 0, D, tall + 0.02, t.wall), Math.PI / 2); b.at(q.x1, y + tall / 2, mz, () => b.card(0, 0, 0, D, tall + 0.02, t.wall), -Math.PI / 2);
      const run = (len: number, bays: number) => { // panelling, skirting and rails along one wall
        if (!q.story) { b.box(0, 0, 0.012, len, low, 0.025, t.low, 0); b.box(0, low, 0.03, len, 0.055, 0.06, t.rail, 0); b.box(0, tall - 0.12, 0.05, len, 0.12, 0.1, t.trim, 0); return; }
        if (t.panel) { b.box(0, 0, 0.02, len, low, 0.04, t.low, 0); const w = len / bays; for (let i = 0; i < bays; i++) { const x = -len / 2 + w * (i + 0.5); b.box(x, 0.24, 0.045, w - 0.2, low - 0.36, 0.03, t.low, 0.012); b.box(x, 0.31, 0.057, w - 0.36, low - 0.5, 0.03, t.low, 0); } } else { b.box(0, 0, 0.012, len, low, 0.025, t.low, 0); }
        b.box(0, low, 0.035, len, 0.055, 0.075, t.rail, 0.016); b.box(0, 0, 0.04, len, 0.15, 0.09, t.panel ? t.low : t.trim, 0.02); b.box(0, tall - 0.12, 0.05, len, 0.12, 0.11, t.trim, 0.03); b.box(0, tall - 0.34, 0.02, len, 0.03, 0.045, t.rail, 0.01);
      };
      b.at(mid, y, q.zb, () => run(L, Math.max(3, Math.round(L * 0.95)))); b.at(q.x0, y, mz, () => run(D - 0.024, 5), Math.PI / 2); b.at(q.x1, y, mz, () => run(D - 0.024, 5), -Math.PI / 2); // a hair short of the opening, so their ends never lie in the cut face
    });
    if (f % 4 === 3) yield;
  }
  yield;

  // ------------------------------------------------------------ floors and what stands on them
  const slabs: Part[] = [], hung: Rooms['hung'] = [], dress: Part[][] = []; let staff = 0;
  for (const [f, q] of rooms.entries()) {
    r = rng(seed + 11 + f * 37); // its own dice, so a change on one floor leaves the others alone
    b.detail = q.story ? fine : fine * calm; b.soft = q.story ? sharp : 0.33 / calm; b.least = q.story ? 0 : (0.55 - calm) * 0.5;
    const IN_L = q.x0, IN_R = q.x1, IN_BACK = q.zb, OPEN_Z = q.zf, ITEMS_L = q.x0 + 0.12, ITEMS_R = q.x1 - 0.1, CLEAR = q.h - SLAB, y0 = q.y, L = IN_R - IN_L, D = OPEN_Z - IN_BACK, mid = (IN_L + IN_R) / 2, mz = (IN_BACK + OPEN_Z) / 2;
    const t = look[f], slab = b.newPart(root, 0, q.y, 0); slabs.push(slab);
    b.on(slab, f, () => {
      const v = (x: number, z: number) => b.v(x, 0.002, z, 0, 1, 0, t.floor); b.quad(v(IN_L, OPEN_Z), v(IN_R, OPEN_Z), v(IN_R, IN_BACK), v(IN_L, IN_BACK));
      const c = (x: number, z: number) => b.v(x, CLEAR, z, 0, -1, 0, t.ceiling); b.quad(c(IN_L, IN_BACK), c(IN_R, IN_BACK), c(IN_R, OPEN_Z), c(IN_L, OPEN_Z)); if (t.beams) for (let i = 0, m = Math.max(2, Math.round(L / 1.9)); i < m; i++) b.box(IN_L + (L * (i + 0.5)) / m, CLEAR - 0.17, mz, 0.17, 0.18, D - 0.1, t.beams, 0.02);
    });
    b.on(slab, -1, () => { // the cut edge of the floor, finished like a picture frame
      b.box(mid, -0.075, OPEN_Z + 0.02, L + 0.1, 0.095, 0.08, BRASS, 0); b.box(mid, CLEAR - 0.006, OPEN_Z - 0.01, L + 0.1, SLAB - 0.012, 0.06, CREAM, 0); for (const x of [IN_L - 0.03, IN_R + 0.03]) b.box(x, 0, OPEN_Z, 0.07, CLEAR, 0.06, CREAM, 0);
      if (q.story) { const w = Math.min(2.3, L * 0.32), h = w * 0.21, x = IN_L + w / 2 + 0.05, z = Math.max(OPEN_Z, ...rooms.filter((o) => Math.abs(o.y + o.h - q.y) < 0.6 && o.x0 < x + w / 2 && o.x1 > x - w / 2).map((o) => o.zf)); const deck = q.y < h + 0.12 || sec.lids.some((l) => l[7] && Math.abs(l[4] / plan.scale - q.y) < 0.12 && Math.min(l[0], l[2]) / plan.scale < x + w / 2 && Math.max(l[1], l[3]) / plan.scale > x - w / 2 && l[6] / plan.scale > z + 0.3); // on a terrace or the pavement the name stands in front of the room, elsewhere it hangs from the floor
        const k = deck ? 0.8 : 1, up = deck ? h * k + 0.02 : -0.03; b.box(x - (w * (1 - k)) / 2, up - 0.04 - h * k, z + (deck ? 0.16 : 0.08), w * k, h * k + 0.08, 0.05, BRASS, 0.018); b.card(x - (w * (1 - k)) / 2, up - (h * k) / 2, z + (deck ? 0.1865 : 0.1065), (w - 0.1) * k, h * k, paint('#ffffff', K.Plate), plateUV(f)); }
    });
    tape.push(k.part(slab, -1, mid, 0, OPEN_Z + 0.06, () => { for (const [ya, yb] of [[0.62, 1.12], [1.12, 0.62]]) { const len = Math.hypot(L, yb - ya); b.at(0, (ya + yb) / 2, 0, () => { b.box(0, -0.05, 0, len, 0.1, 0.012, TAPE, 0); for (let i = 0; i < L * 2; i++) b.box(-len / 2 + 0.25 + i * 0.5, -0.05, 0.008, 0.16, 0.1, 0.004, BLACK, 0); }, 0, 1, 0, Math.atan2(yb - ya, L)); } }));

    const mine = slots.filter((s) => s.floor === f), parts = [0, 1, 2].map(() => b.newPart(slab)), at = (x: number) => parts[Math.max(0, Math.min(2, Math.floor(((x - IN_L) / L) * 3)))]; dress.push(parts);
    const boxes = mine.map((s) => ({ x: s.x, z: s.z, hx: s.hx, hz: s.hz }));
    const put = (x: number, z: number, hx: number, hz: number, fn: () => void, shadow = true) => { boxes.push({ x, z, hx, hz }); if (shadow && q.story) extras.push({ floor: f, x, z, hx, hz }); b.on(at(x), f, () => b.at(x, 0, z, fn)); };
    const clear = (x: number, z: number, hx: number, hz: number) => x - hx > IN_L + 0.05 && x + hx < IN_R - 0.05 && z + hz < OPEN_Z - 0.1 && boxes.every((o) => Math.abs(o.x - x) > o.hx + hx + 0.04 || Math.abs(o.z - z) > o.hz + hz + 0.04) && mine.every((o) => o.z > z || Math.abs(o.x - x) > o.hx * 0.9 + hx); // and never in front of something clickable
    /** A free place on the floor for somebody or something that may turn up later. It is kept free from the start, so there always is one. */
    const place = (hx: number, hz: number, from: number, seen = false): { x: number; z: number } => {
      const near = (x: number, z: number) => Math.min(...boxes.map((o) => Math.max(Math.abs(o.x - x) - o.hx - hx, Math.abs(o.z - z) - o.hz - hz))), all: { x: number; z: number; ok: number }[] = [];
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 9; j++) { const x = IN_L + hx + 0.1 + ((L - hx * 2 - 0.2) * i) / 14, z0 = Math.min(IN_BACK + from, OPEN_Z - hz - 0.15), z = z0 + ((OPEN_Z - hz - 0.12 - z0) * j) / 9; all.push({ x, z, ok: (seen ? (near(x, z) > 0.04 ? 9 : 0) + (boxes.every((o) => o.z < z || Math.abs(o.x - x) > o.hx + hx + 0.12) ? 4 : 0) + ((x < 0 ? IN_R - x : x - IN_L) - hx > ((OPEN_Z - z) * Math.abs(x)) / 16 ? 3 : 0) + (Math.min(IN_R - x, x - IN_L) - hx > (OPEN_Z - z) * 0.22 ? 3 : 0) + (clear(x, z, hx, hz) ? 2 : 0) : clear(x, z, hx, hz) ? 9 : 0) + Math.min(near(x, z), 0.05) * 10 + r() * 0.4 }); }
      const best = all.reduce((p, q) => (q.ok > p.ok ? q : p)); boxes.push(seen ? { x: best.x, z: (best.z - hz + OPEN_Z) / 2, hx: hx + 0.08, hz: (OPEN_Z - best.z + hz) / 2 } : { x: best.x, z: best.z, hx, hz }); return best; // nothing may come to stand in front of somebody who has to be seen
    };
    const zB = IN_BACK + 0.09, stand = (p: Piece, c: number, z = zB + p.hz) => { boxes.push({ x: c, z, hx: p.w / 2, hz: p.hz }); if (q.story) extras.push({ floor: f, x: c, z, hx: p.w / 2 - 0.06, hz: p.hz }); p.make(new Spot(k, at(c), f, r, c, 0, z)); };

    if (!q.story) { // a quieter floor: more of the same work
      let x = IN_L + 0.12, i = f; while (IN_R - x > 0.75) { const p = PIECES[style.crew[i++ % style.crew.length]] as Piece; if (p.w > IN_R - x || p.hz * 2 > D - 0.2 || p.h > CLEAR - 0.1) { if (i > f + 40) break; if (IN_R - x < 1.0) { put(x + 0.35, zB + 0.24, 0.24, 0.2, () => k.plant(0, 0, r, false)); break; } if (style.crew.every((n) => (PIECES[n] as Piece).w > IN_R - x)) break; continue; } stand(p, x + p.w / 2); x += p.w + 0.16; }
      if (style.staff && staff < 5 && L > 3 && D > 3) { const m = Math.min(2, Math.floor(L / 3.4)); for (let j = 0; j < m && staff < 5; j++, staff++) { const c = IN_L + (L * (j + 0.5)) / m, z = Math.min(OPEN_Z - 1.1, IN_BACK + 2.9), hold = b.newPart(slab, c, 0, z); parts.push(hold); b.on(hold, f, () => MAKE.person[0](k, hold, { floor: f, item: 0, kind: 'person', home: 'person', variant: 0, prize: false, x: c, y: q.y, z, hx: 0.95, hz: 0.85, h: 1.72, wall: false, fit: 1, seed: seed + f * 7 + j }, r)); } }
      const lx = L > 5 ? [IN_L + L * 0.28, IN_L + L * 0.72] : [mid]; lx.forEach((x) => { const y = CLEAR - 0.5; lamps.push({ floor: f, x, y: y0 + y, z: mz, power: 0.8 }); const hang = b.newPart(slab, x, CLEAR, mz); hung.push({ part: hang, floor: f }); b.on(hang, f, () => { b.rod([0, 0, 0], [0, -0.42, 0], 0.012, IRON, 0.012, 4); b.lathe(0, -0.5, 0, [[0.22, 0], [0.07, 0.13], [0, 0.15]], t.shade, 10); b.ball(0, -0.5, 0, 0.09, 0.07, 0.09, LAMP, 8); }); });
      yield; continue;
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
        else if (id === 0) { windows++; windowAt(f, c, 1.2); put(c, zB + 0.12, 0.6, 0.12, () => { for (let i = 0; i < 9; i++) b.box(-0.48 + i * 0.12, 0.08, 0, 0.118, 0.62, 0.13, CREAM, 0.034); b.box(0, 0.13, 0, 1.06, 0.05, 0.08, CREAM, 0.015); b.box(0, 0.1, -0.01, 1.04, 0.58, 0.05, CREAM, 0); /* no slits to see through: they are thinner than a pixel */ b.rod([0.56, 0, 0], [0.56, 0.24, 0], 0.022, BRASS); }); }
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
    if (t.rug) { const free = mine.filter((s) => !s.wall), cx = free.length ? free[Math.floor(free.length / 2)].x : (ITEMS_L + ITEMS_R) / 2, w = Math.min(4.3, L * 0.6), x = Math.max(ITEMS_L + w / 2, Math.min(ITEMS_R - w / 2, cx)), rug = t.rug; b.on(parts[1], f, () => b.at(x, 0.007, OPEN_Z - 1.75, () => { b.box(0, -0.014, 0, w - 0.03, 0.012, 2.12, paint('#d8b27a', K.Cloth), 0); b.at(0, 0.0, 0, () => b.card(0, 0, 0, w, 2.15, PICTURE, ({ rugRed: [0.002, 0.002, 0.498, 0.248], rugTeal: [0.502, 0.002, 0.998, 0.248], rugNavy: [0.002, 0.252, 0.498, 0.498], runner: [0.502, 0.252, 0.998, 0.373] } as const)[rug]), 0, 1, -Math.PI / 2); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) b.box(s * (w / 2 + 0.05), -0.012, -1.03 + i * 0.098, 0.08, 0.01, 0.03, SHEET, 0); })); }
    const small: [number, number, () => void][] = [
      [0.24, 0.22, () => k.plant(0, 0, r)],
      [0.27, 0.27, () => { const c = pick(r, ['#8d3c2d', '#2c6562', '#33506a']); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.rod([Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17], [Math.sin(a) * 0.2, 0.0, Math.cos(a) * 0.2], 0.02, WALNUTV, 0.016, 6); } b.cyl(0, 0.2, 0, 0.25, 0.26, 0.17, fabric(c), 20, 0.05); b.at(0, 0.27, 0, () => b.torus(0, 0, 0, 0.262, 0.011, fabric('#d8b27a'), 22, 4), 0, 1, Math.PI / 2); }],
      [0.22, 0.22, () => { b.cyl(0, 0, 0, 0.16, 0.16, 0.02, BRASS, 16); b.rod([0, 0.02, 0], [0, 0.5, 0], 0.018, BRASS); b.cyl(0, 0.5, 0, 0.22, 0.22, 0.03, WALNUT, 20, 0.01); b.lathe(0, 0.53, 0, [[0, 0], [0.05, 0], [0.075, 0.07], [0.035, 0.16], [0.045, 0.19], [0, 0.15]], TEAL, 12); for (let i = 0; i < 6; i++) { b.rod([0, 0.7, 0], [Math.sin(i * 1.1) * 0.1, 0.86 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1], 0.007, LEAFA, 0.007, 4); b.ball(Math.sin(i * 1.1) * 0.1, 0.89 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1, 0.045, 0.045, 0.045, fabric(i % 2 ? '#d9694a' : '#f0d6a2'), 7); } }],
      [0.16, 0.16, () => { b.lathe(0, 0, 0, [[0, 0.02], [0.12, 0.02], [0.12, 0], [0.16, 0.36], [0.145, 0.36], [0.11, 0.04], [0, 0.04]], BRASS, 16); b.ball(0.02, 0.32, 0, 0.09, 0.07, 0.08, SHEET, 6); }],
      [0.2, 0.2, () => { b.at(0, 0, 0, () => { for (let i = 0; i < 5; i++) b.at(0, i * 0.055, 0, () => b.box(0, 0, 0, 0.36, 0.05, 0.27, fabric(['#8d3c2d', '#2c6562', '#c39a55', '#27435c', '#ddcfae'][i]), 0.01), i * 0.37); }); }],
    ];
    const lurk = place(0.3, 0.26, 1.5, true), tools = place(0.42, 0.3, 1.3), ruins = place(0.62, 0.42, 1.35);
    const names = ['plant', 'stool', 'table', 'bin', 'books'], first = Math.floor(r() * style.small.length); let placed = 0; for (let i = 0; i < 40 && placed < 4; i++) { const name = style.small[(placed + first) % style.small.length], own = name in SMALL ? SMALL[name as keyof typeof SMALL] : null, [hx, hz, fn] = own ?? small[names.indexOf(name)], x = IN_L + 0.35 + r() * (L - 0.7), z = IN_BACK + 1.7 + r() * (D - 2.2); if (clear(x, z, hx + 0.12, hz + 0.1)) { if (own) { boxes.push({ x, z, hx, hz }); extras.push({ floor: f, x, z, hx, hz }); own[2](new Spot(k, at(x), f, r, x, 0, z)); } else put(x, z, hx, hz, fn as () => void); placed++; } }
    // Somebody in a dark coat, for when the machine is not ours alone.
    { const { x, z } = lurk; const stand = b.newPart(slab, x, 0, z), hold = b.newPart(stand), coat = fabric('#4a4436'); thief.push(stand); k.figures.push({ stand, shape: hold, floor: f, who: 'intruder', seed: f, does: 'lurk', sit: false }); // A prowler out of an old crime film: raincoat, turned-up collar and a hat. No badge, unlike everybody who works here.
      const legs = fabric('#14161b'), skin = paint('#c98d63', K.Matte), band = fabric('#5e1f16');
      b.on(hold, f, () => {
        for (const m of [-1, 1]) { b.box(m * 0.09, 0, 0.05, 0.105, 0.085, 0.25, BLACK, 0.03); b.rod([m * 0.09, 0.08, 0], [m * 0.09, 0.56, 0], 0.062, legs, 0.075, 8); }
        b.at(0, 0, 0, () => b.lathe(0, 0.42, 0, [[0.2, 0], [0.235, 0.02], [0.185, 0.34], [0.176, 0.4], [0.19, 0.5], [0.212, 0.68], [0.2, 0.76], [0.12, 0.84], [0, 0.86]], coat, 16), 0, [1, 1, 0.76]);
        b.at(0, 0, 0, () => b.lathe(0, 0.79, 0, [[0.186, 0], [0.194, 0.012], [0.192, 0.045], [0.184, 0.055]], paint('#3a2418', K.Gloss), 16), 0, [1, 1, 0.78]); b.box(0, 0.79, 0.145, 0.055, 0.05, 0.02, paint('#d6a24a'), 0.006);
        for (const m of [-1, 1]) { b.at(m * 0.062, 1.09, 0.15, () => b.box(0, 0, 0, 0.075, 0.2, 0.018, coat, 0.006), 0, 1, -0.2, m * 0.3); b.rod([m * 0.215, 1.16, 0], [m * 0.27, 0.9, 0.07], 0.06, coat, 0.052, 8); b.rod([m * 0.27, 0.9, 0.07], [m * 0.14, 0.9, 0.26], 0.052, coat, 0.044, 8); b.ball(m * 0.125, 0.9, 0.285, 0.042, 0.042, 0.048, BLACK, 8); }
      });
      const head = k.part(hold, f, 0, 1.44, 0.01, () => {
        b.rod([0, -0.18, 0], [0, -0.08, 0], 0.052, skin, 0.05); b.ball(0, 0, 0.012, 0.135, 0.162, 0.145, skin, 16); b.ball(0, -0.02, 0.157, 0.021, 0.026, 0.026, skin, 7);
        for (const m of [-1, 1]) { b.ball(m * 0.05, 0.02, 0.143, 0.0165, 0.018, 0.012, BLACK, 8); b.at(m * 0.05, 0.056, 0.145, () => b.box(0, 0, 0, 0.052, 0.013, 0.012, BLACK, 0.004), 0, 1, 0, m * 0.28); b.at(m * 0.1, -0.145, 0.07, () => b.box(0, 0, 0, 0.13, 0.12, 0.02, coat, 0.008), m * 0.75, 1, -0.12); }
        b.at(0, -0.075, 0.146, () => b.box(0, 0, 0, 0.055, 0.009, 0.01, paint('#7a3a2a'), 0.003));
        b.at(0, 0.09, 0.005, () => { b.cyl(0, 0, 0, 0.245, 0.245, 0.016, coat, 24, 0.006); b.lathe(0, 0.012, 0, [[0.158, 0], [0.162, 0.05], [0.15, 0.13], [0.11, 0.165], [0.05, 0.15], [0, 0.145]], coat, 18); b.lathe(0, 0.014, 0, [[0.163, 0], [0.167, 0.004], [0.167, 0.034], [0.163, 0.04]], band, 18); }, 0, 1, 0.1);
      }); b.on(hold, f, () => b.at(0, 0.9, 0.34, () => { b.box(0, 0, 0, 0.26, 0.2, 0.02, IRON, 0.006); b.card(0, 0.1, 0.0115, 0.22, 0.15, paint('#ffffff', K.Art), [288 / 512, 352 / 512, 360 / 512, 448 / 512]); }, 0, 1, -0.5)); k.anim((m) => { head.node.rotation.y = Math.sin(m.t * 0.9 + f) * 0.7; }); }

    { // after a rebuild somebody is still putting things right
      const { x, z } = tools; const hold = b.newPart(slab, x, 0, z), PALE = paint('#cfa36c', K.Wood); mend.push(hold);
      b.on(hold, f, () => { for (const m of [-1, 1]) for (const e of [-1, 1]) b.rod([e * 0.2, 0, m * 0.24], [e * 0.13, 1.5, m * 0.03], 0.024, PALE, 0.02, 6); for (let j = 0; j < 5; j++) b.box(0, 0.24 + j * 0.27, 0.21 - j * 0.042, 0.36 - j * 0.02, 0.03, 0.07, PALE, 0); b.box(0, 1.5, 0, 0.36, 0.04, 0.16, PALE, 0.01); b.lathe(0, 1.54, 0, [[0, 0], [0.075, 0], [0.09, 0.13], [0.08, 0.13], [0, 0.1]], TEAL, 12); b.box(-0.33, 0, 0.16, 0.26, 0.16, 0.17, RED, 0.02); b.rod([-0.42, 0.2, 0.16], [-0.24, 0.2, 0.16], 0.014, IRON, 0.014, 5); b.rod([0.36, 0, 0.1], [0.31, 0.72, 0.02], 0.016, WALNUTV, 0.016, 6); b.box(0.37, 0.0, 0.11, 0.17, 0.1, 0.06, BRASS, 0); });
    }

    // What is left when something was broken on purpose.
    {
      const { x, z } = ruins, hold = b.newPart(slab, x, 0, z), PLASTER = paint('#d8cdb8'), SPLIT = paint('#7a4f2c', K.Wood), CRACK = paint('#241d18'); wreck.push(hold);
      b.on(hold, f, () => {
        { for (let j = 0; j < 9; j++) { const a = r() * 6.28, d = 0.08 + r() * 0.3, e = 0.07 + r() * 0.12; b.at(Math.sin(a) * d * 1.2, 0, Math.cos(a) * d * 0.8, () => b.box(0, 0, 0, e * 1.5, e, e, j % 3 ? PLASTER : paint('#a4553c'), 0.02), r() * 3, 1, (r() - 0.5) * 0.5); } b.rod([-0.46, 0.05, 0.14], [0.3, 0.95, -0.2], 0.06, SPLIT, 0.055, 5); b.rod([0.42, 0.05, 0.2], [-0.12, 0.3, 0.02], 0.055, SPLIT, 0.03, 5); }
        for (let j = 0; j < 11; j++) { const px = IN_L + 0.4 + r() * (L - 0.8) - x, pz = IN_BACK + 1.0 + r() * (D - 1.4) - z; b.at(px, 0.012 + j * 0.0015, pz, () => b.box(0, 0, 0, 0.2, 0.004, 0.27, j % 4 ? SHEET : paint('#e3b04b'), 0), r() * 3.1); }
        for (let j = 0; j < 2; j++) { let cx = IN_L + 0.7 + r() * (L - 1.4) - x, cy = CLEAR - 0.05; const cz = IN_BACK + 0.03 - z; for (let q = 0; q < 5; q++) { const nx = cx + (r() - 0.5) * 0.36, ny = cy - 0.12 - r() * 0.16; b.rod([cx, cy, cz], [nx, ny, cz], 0.02 - q * 0.003, CRACK, 0.017 - q * 0.003, 3); if (q === 1 || q === 3) b.rod([nx, ny, cz], [nx + (q === 1 ? 0.2 : -0.16), ny - 0.09, cz], 0.012, CRACK, 0.004, 3); cx = nx; cy = ny; } }
      });
    }

    // Hanging lamps go between the items, never over them.
    const m = mine.length, spots = Array.from({ length: Math.max(0, m - 1) }, (_, i) => (mine[i].x + mine[i].hx + mine[i + 1].x - mine[i + 1].hx) / 2), xs = spots.length > 2 ? [spots[0], spots[spots.length >> 1], spots[spots.length - 1]].filter((o, i, a) => a.indexOf(o) === i) : spots;
    if (mine[0] && mine[0].x - mine[0].hx - IN_L > 0.35) xs.unshift(Math.max(IN_L + 0.32, (mine[0].x - mine[0].hx + IN_L) / 2)); xs.push(IN_R - 0.4); if (xs[0] - IN_L > 1.2) xs.unshift(IN_L + 0.4);
    xs.slice(0, 4).forEach((x, i) => {
      const y = CLEAR - 0.55, z = OPEN_Z - (i % 2 ? 1.9 : 1.55), hang = b.newPart(slab, x, CLEAR, z), dy = y - CLEAR; hung.push({ part: hang, floor: f }); lamps.push({ floor: f, x, y: y0 + y - 0.03, z, power: 0.95 }); b.on(hang, f, () => {
        b.lathe(0, -0.05, 0, [[0.05, 0], [0.09, 0.03], [0.09, 0.05]], BRASS, 12); b.rod([0, -0.03, 0], [0, dy + 0.2, 0], 0.013, IRON, 0.013, 5);
        if (t.lamp === 'ring') { b.at(0, dy, 0, () => b.torus(0, 0, 0, 0.27, 0.026, IRON, 20, 5), 0, 1, Math.PI / 2); for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; b.cyl(Math.sin(a) * 0.27, dy + 0.02, Math.cos(a) * 0.27, 0.028, 0.028, 0.1, WHITE, 7, 0); b.ball(Math.sin(a) * 0.27, dy + 0.16, Math.cos(a) * 0.27, 0.024, 0.045, 0.024, LAMP, 6); if (j % 2) b.rod([0, dy + 0.3, 0], [Math.sin(a) * 0.27, dy + 0.02, Math.cos(a) * 0.27], 0.007, IRON, 0.007, 3); } }
        else if (t.lamp === 'bar') { b.box(0, dy + 0.02, 0, 0.12, 0.07, 1.3, WHITE, 0.02); b.box(0, dy - 0.02, 0, 0.09, 0.045, 1.24, LAMP, 0.015); for (const d of [-0.5, 0.5]) b.rod([0, dy + 0.08, d], [0, -0.02, d], 0.006, IRON, 0.006, 3); }
        else if (t.lamp === 'globe') { b.cyl(0, dy + 0.13, 0, 0.055, 0.04, 0.09, BRASS, 12); b.ball(0, dy, 0, 0.15, 0.15, 0.15, LAMP, 16); }
        else if (t.lamp === 'dome') { b.lathe(0, dy, 0, [[0.27, -0.02], [0.255, 0.05], [0.17, 0.14], [0.06, 0.18], [0.04, 0.26], [0, 0.27]], t.shade, 20); b.lathe(0, dy, 0, [[0.262, -0.02], [0.24, 0.045], [0, 0.12]], paint('#ffd9a0', K.Lamp, 0.8), 18); b.ball(0, dy + 0.005, 0, 0.075, 0.075, 0.075, LAMP, 12); }
        else if (t.lamp === 'cage') { b.lathe(0, dy + 0.1, 0, [[0.2, 0], [0.1, 0.09], [0.05, 0.12], [0.04, 0.2], [0, 0.2]], t.shade, 16); b.ball(0, dy + 0.01, 0, 0.08, 0.1, 0.08, LAMP, 12); for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; b.rod([Math.sin(a) * 0.12, dy + 0.11, Math.cos(a) * 0.12], [Math.sin(a) * 0.09, dy - 0.12, Math.cos(a) * 0.09], 0.008, IRON, 0.008, 4); } b.at(0, dy - 0.12, 0, () => b.torus(0, 0, 0, 0.09, 0.01, IRON, 12, 4), 0, 1, Math.PI / 2); }
        else { for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2 + 0.78; b.rod([Math.sin(a) * 0.14, dy - 0.15, Math.cos(a) * 0.14], [Math.sin(a) * 0.14, dy + 0.13, Math.cos(a) * 0.14], 0.018, BRASS, 0.018, 5); } b.box(0, dy - 0.17, 0, 0.24, 0.03, 0.24, BRASS, 0.008); b.lathe(0, dy + 0.12, 0, [[0.18, 0], [0.05, 0.1], [0, 0.12]], BRASS, 4); b.cyl(0, dy - 0.14, 0, 0.075, 0.075, 0.2, LAMP, 12); }
      }); k.halo(hang, f, 0, dy, 0.02, 0.85, '#ffac5e', 0.5); const o = x * 3; k.anim((e) => { hang.node.rotation.z = Math.sin(e.t * 0.7 + o) * 0.012; });
    });
    yield;
  }
  b.detail = fine; b.soft = sharp; b.least = 0;
  return { slabs, hung, dress, tape, thief, mend, wreck, lamps, extras };
}
