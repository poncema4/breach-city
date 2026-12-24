/**
 * The true shape of a building, measured from its triangles: a stack of floor plans on a small grid. Rooms are laid into it, so what
 * you find inside a tower is a tower and what you find inside a lighthouse is round.
 */
export interface Outline {
  /** Levels from the ground up, each `step` high. */
  levels: number; step: number; top: number;
  /** Grid cells per side and their size. Cell (i, j) covers x = x0 + i * cell, z = z0 + j * cell, measured from the middle of the lot. */
  size: number; cell: number; x0: number; z0: number;
  /** 1 where the building is, level by level, row (z) by row. */
  solid: Uint8Array;
}

/** @param like the grid of another outline to measure on. */
export function measure(pos: ArrayLike<number>, index: ArrayLike<number>, start: number, count: number, cx: number, cy: number, cz: number, like?: Outline): Outline {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (let i = start; i < start + count; i++) { const v = index[i] * 3, x = pos[v] - cx, y = pos[v + 1] - cy, z = pos[v + 2] - cz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > top) top = y; }
  const size = 80, span = Math.max(x1 - x0, z1 - z0) + 0.4, cell = like?.cell ?? span / (size - 4), levels = like?.levels ?? Math.min(120, Math.max(12, Math.ceil(top / 0.3))), step = like?.step ?? top / levels, N = size * size, m = new Uint8Array(levels * N);
  x0 = like?.x0 ?? (x0 + x1) / 2 - (cell * size) / 2; z0 = like?.z0 ?? (z0 + z1) / 2 - (cell * size) / 2;
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], T = [a, b, c], hit = [0, 0, 0, 0];
  for (let t = start; t < start + count; t += 3) {
    for (let k = 0; k < 3; k++) { const v = index[t + k] * 3; T[k][0] = pos[v] - cx - x0; T[k][1] = pos[v + 1] - cy; T[k][2] = pos[v + 2] - cz - z0; }
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]), k0 = Math.max(0, Math.ceil(lo / step - 0.5)), k1 = Math.min(levels - 1, Math.floor(hi / step - 0.5));
    for (let k = k0; k <= k1; k++) {
      const y = (k + 0.5) * step; let n = 0;
      for (let e = 0; e < 3 && n < 4; e++) { const p = T[e], q = T[(e + 1) % 3]; if (p[1] > y === q[1] > y) continue; const f = (y - p[1]) / (q[1] - p[1]); hit[n++] = p[0] + (q[0] - p[0]) * f; hit[n++] = p[2] + (q[2] - p[2]) * f; }
      if (n < 4) continue; const dx = hit[2] - hit[0], dz = hit[3] - hit[1], s = Math.max(1, Math.ceil((Math.hypot(dx, dz) / cell) * 2)), at = k * N;
      for (let i = 0; i <= s; i++) { const gx = ((hit[0] + (dx * i) / s) / cell) | 0, gz = ((hit[1] + (dz * i) / s) / cell) | 0; m[at + gz * size + gx] = 1; }
    }
  }
  // Whatever the outside air cannot reach is building.
  const stack = new Int32Array(N);
  for (let k = 0; k < levels; k++) {
    const at = k * N; let n = 1; stack[0] = 0; m[at] = 2;
    while (n) { const q = stack[--n], i = q % size, j = (q / size) | 0; if (i > 0 && !m[at + q - 1]) { m[at + q - 1] = 2; stack[n++] = q - 1; } if (i < size - 1 && !m[at + q + 1]) { m[at + q + 1] = 2; stack[n++] = q + 1; } if (j > 0 && !m[at + q - size]) { m[at + q - size] = 2; stack[n++] = q - size; } if (j < size - 1 && !m[at + q + size]) { m[at + q + size] = 2; stack[n++] = q + size; } }
    for (let q = 0; q < N; q++) m[at + q] = m[at + q] === 2 ? 0 : 1;
  }
  return { levels, step, top, size, cell, x0, z0, solid: m };
}

/** A plain block, for tests, for warming up, and for a building that cannot be measured. */
export function block(w: number, h: number, d: number): Shape {
  const X = w / 2, Z = d / 2, pos = [-X, 0, Z, X, 0, Z, X, h, Z, -X, h, Z, -X, 0, -Z, X, 0, -Z, X, h, -Z, -X, h, -Z], index = [0, 1, 2, 0, 2, 3, 1, 5, 6, 1, 6, 2, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 3, 2, 6, 3, 6, 7]; return { pos, index, start: 0, count: index.length, cx: 0, cy: 0, cz: 0 };
}

export interface Run { a: number; b: number }
/** Unbroken stretches of building along one row, in grid cells. */
function runs(m: Uint8Array, at: number, size: number): Run[] { const out: Run[] = []; let a = -1; for (let i = 0; i <= size; i++) { const on = i < size && m[at + i]; if (on && a < 0) a = i; else if (!on && a >= 0) { out.push({ a, b: i }); a = -1; } } return out; }

export interface Cell {
  /** Room in lot coordinates: left, right, floor, height, back wall and the plane it is cut open at. */
  x0: number; x1: number; y: number; h: number; zb: number; zf: number;
}
/** Where a building is cut open, and everything needed to close the cut. Small enough to keep one for every building. */
export interface Section {
  cells: Cell[]; scale: number; top: number; /** Height of one level. */ step: number;
  /** How far a level is cut back: the plane, the back of the rooms and the stretches they fill. One entry per level. */
  cut: ({ zf: number; zb: number; runs: [number, number][]; /** The stretches of front that are taken away. What stands beside them stays. */ fronts: [number, number][] } | null)[];
  /** The cut face of the walls, as upright quads: left and right at the bottom, left and right at the top, bottom, bottom, top, z, and 1 where there is no room behind. */
  faces: number[][];
  /** Floors and ceilings where the depth of the cut changes: left and right at the back, left and right at the front, y, back, front, and 1 when it faces up. */
  lids: number[][];
  /** The sides of what stands beside the opening: x, back and front at the bottom, back and front at the top, bottom, top, and which way it faces. */
  cheeks: number[][];
  /** Legs, masts and small things in front of the rooms that are left standing, on the grid of the outline, or null. Bit i of byte (level * size + row) * size / 8. */
  keep: { size: number; x0: number; z0: number; cell: number; at: Uint8Array; /** Pieces that hung on the front, and are gone with it. */ drop: Uint8Array } | null;
  /** Loose things on the forecourt, a number per triangle: 1 stays whole, 2 goes completely, 0 is the building itself. Null when the cut meets none. */
  pieces: Uint8Array | null;
}
/** A building's triangles, in the city's own arrays. */
export interface Shape { pos: ArrayLike<number>; index: ArrayLike<number>; start: number; count: number; cx: number; cy: number; cz: number }

/** The biggest rooms this plan allows: a stretch along x and how far back it goes. */
function plan(m: Uint8Array, at: number, o: Outline, deep: number, min: number): { runs: Run[]; front: number; back: number; wide: number } | null {
  const { size, cell } = o; let best = 0; for (let j = 0; j < size; j++) for (const r of runs(m, at + j * size, size)) best = Math.max(best, r.b - r.a);
  if (best * cell < min) return null;
  for (const least of [deep * 0.68, Math.min(deep, min) * 0.55]) for (let j = size - 1; j >= 0; j--) { // a deep room behind a porch is better than a shallow one inside it
    const here = runs(m, at + j * size, size).filter((r) => (r.b - r.a) * cell >= min); if (!here.length || Math.max(...here.map((r) => r.b - r.a)) < best * 0.9) continue;
    const front = j, want = Math.round(deep / cell), keep = here.map((r) => ({ ...r })); let back = j;
    for (let q = j - 1; q > j - want && q >= 0; q--) { const row = runs(m, at + q * size, size), next = keep.map((r) => { let n: Run | null = null; for (const w of row) { const a = Math.max(r.a, w.a), b = Math.min(r.b, w.b); if (b > a && (!n || b - a > n.b - n.a)) n = { a, b }; } return n; }); if (next.some((n, i) => !n || n.b - n.a < (here[i].b - here[i].a) * 0.86)) break; next.forEach((n, i) => { keep[i] = n!; }); back = q; }
    if ((front - back) * cell < least) continue;
    return { runs: keep, front, back, wide: best };
  }
  return null;
}

/** Rooms on one level that are close to the middle of the tallest part. */
export const nearest = <T extends { x0: number; x1: number }>(list: T[], axis: number): T => list.reduce((p, q) => Math.abs((q.x0 + q.x1) / 2 - axis) < Math.abs((p.x0 + p.x1) / 2 - axis) - 0.01 ? q : p);
export const axisOf = (cells: Cell[]) => { const high = cells.reduce((p, q) => (q.y > p.y + 0.01 ? q : p)); return (high.x0 + high.x1) / 2; };

/**
 * Lays floors into a building. `need` is the width one room of the story takes and `rooms` how many of those there are, in dollhouse
 * units; the scale is the largest that still finds a place for all of them. The building itself is never scaled.
 */
export function section(shape: Shape, need: number, rooms: number, storey = 3.12, most = 0.82): Section {
  const o = measure(shape.pos, shape.index, shape.start, shape.count, shape.cx, shape.cy, shape.cz), N = o.size * o.size, X = (i: number) => o.x0 + i * o.cell, Z = (j: number) => o.z0 + j * o.cell, wides: number[] = [];
  for (let k = 0; k < o.levels; k++) { let w = 0; for (let j = 0; j < o.size; j++) for (const r of runs(o.solid, k * N + j * o.size, o.size)) w = Math.max(w, r.b - r.a); wides.push(w); }
  const core = wides.map((_, k) => { const near = [...wides.slice(Math.max(0, k - 2), k + 3)].sort((p, q) => p - q); return near[near.length >> 1]; }), widest = Math.max(...core);
  const first = Math.max(1, Math.round(0.35 / o.step)), parts: [number, number][] = []; let from = first;
  for (let k = first + 1; k <= o.levels; k++) if (k === o.levels || Math.abs(core[k] - core[k - 1]) > widest * 0.09) { if (k - from >= 3) parts.push([from, k]); from = k; }
  const and = new Uint8Array(N); type Try = { cells: Cell[]; cut: Section['cut']; s: number };
  const attempt = (s: number): Try => {
    const cells: Cell[] = [], cut: Section['cut'] = Array.from({ length: o.levels }, () => null);
    for (const [k0, k1] of parts) {
      const tall = (k1 - k0) * o.step, n = Math.floor(tall / (storey * s) + 0.04); if (n < 1) continue; const h = Math.min(tall / n, storey * s * 1.5);
      for (let f = 0; f < n; f++) {
        const y = k0 * o.step + f * h, a = Math.round(y / o.step), b = Math.min(k1, Math.round((y + h) / o.step)); and.fill(1); for (let k = a; k < b; k++) for (let q = 0, at = k * N; q < N; q++) and[q] &= o.solid[at + q];
        const p = plan(and, 0, o, 5 * s, 3.3 * s); if (!p) continue; const zf = Z(p.front) + o.cell * 0.4, zb = Math.max(Z(p.back) + o.cell, zf - 5 * s), spans: [number, number][] = [];
        for (const r of p.runs) { const x0 = X(r.a) + o.cell * 0.5 + 0.16 * s, x1 = X(r.b) - o.cell * 0.5 - 0.16 * s, k = Math.max(1, Math.floor((x1 - x0) / (need * s + 0.2 * s))); spans.push([x0, x1]); for (let i = 0; i < k; i++) { const w = (x1 - x0) / k; cells.push({ x0: x0 + i * w + (i ? 0.1 * s : 0), x1: x0 + (i + 1) * w - (i < k - 1 ? 0.1 * s : 0), y, h, zf, zb }); } }
        const made = { zf, zb, runs: spans, fronts: [] as [number, number][] }; for (let k = a; k < b; k++) cut[k] = made;
      }
    }
    return { cells, cut, s };
  };
  // Best is one room above the other in the main part of the building. Wide halls may put them side by side.
  let stacked: Try | null = null, spread: Try | null = null, last = attempt(0.2);
  for (let s = most; s > 0.2 && !stacked; s *= 0.94) {
    const t = attempt(s); last = t; if (!t.cells.length) continue; const ok = t.cells.filter((c) => c.x1 - c.x0 >= need * s && c.zf - c.zb >= 3.3 * s), axis = axisOf(t.cells), own = new Set(ok.filter((c) => c.x0 - 0.3 < axis && c.x1 + 0.3 > axis).map((c) => c.y.toFixed(2)));
    if (own.size >= rooms) stacked = t; else if (!spread && ok.length >= rooms) spread = t; if (spread && s < spread.s * 0.6) break;
  }
  const best = stacked ?? spread ?? last;

  const spare = (above: number) => { const axis = axisOf(best.cells), own = new Set(best.cells.filter((q) => q.x1 - q.x0 >= need * best.s && q.zf - q.zb >= 3.3 * best.s && q.x0 - 0.3 < axis && q.x1 + 0.3 > axis && q.y > above).map((q) => q.y.toFixed(2))); return own.size >= rooms; };
  const { faces, lids, cheeks, keep, pieces } = close(o, shape, best.cells, best.cut, spare, best.s * 0.06);
  return { cells: best.cells, scale: best.s, top: o.top, step: o.step, cut: best.cut, faces, lids, cheeks, keep, pieces };
}

type Span = [number, number];
const minus = (a: Span[], b: Span[]): Span[] => { let out = a; for (const [p, q] of b) out = out.flatMap(([x, y]) => (q <= x || p >= y ? [[x, y] as Span] : [[x, p] as Span, [q, y] as Span].filter(([u, v]) => v - u > 1e-4))); return out; };
const cross = (a: Span[], b: Span[]): Span[] => a.flatMap(([x, y]) => b.map(([p, q]) => [Math.max(x, p), Math.min(y, q)] as Span)).filter(([x, y]) => y - x > 1e-3);

/** The building without the loose things on its forecourt that a tag points at. */
export function without(shape: Shape, pieces: Uint8Array | null, ...tags: number[]): Shape {
  if (!pieces) return shape; const index: number[] = []; for (let t = 0; t < pieces.length; t++) if (!tags.includes(pieces[t])) for (let k = 0; k < 3; k++) index.push(shape.index[shape.start + t * 3 + k]); return { ...shape, index, start: 0, count: index.length };
}

/** Lower than this, a thing on the forecourt hides nothing of the rooms. */
const LOW = 0.8, /** Higher than this it is a column or a porch, and belongs to the house. */ TALL = 3.4;
/** One loose thing: left, right, bottom, top, back and front. */
export interface Piece { box: [number, number, number, number, number, number]; id: number }
/** What a building is glued together from: every group of triangles that share corners, and which triangle belongs to which. */
export function partsOf(shape: Shape): { parts: Piece[]; of: Int32Array } {
  const { pos, index, start, count, cx, cy, cz } = shape, ids = new Map<string, number>(), up: number[] = [], root = (a: number): number => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, at = new Int32Array(count);
  for (let t = 0; t < count; t++) { const v = index[start + t] * 3, key = `${Math.round((pos[v] - cx) * 200)},${Math.round((pos[v + 1] - cy) * 200)},${Math.round((pos[v + 2] - cz) * 200)}`; let n = ids.get(key); if (n === undefined) { n = up.length; up.push(n); ids.set(key, n); } at[t] = n; }
  for (let t = 0; t < count; t += 3) { up[root(at[t])] = root(at[t + 1]); up[root(at[t + 2])] = root(at[t + 1]); }
  const known = new Map<number, Piece>(), parts: Piece[] = [], of = new Int32Array(count / 3); for (let t = 0; t < count; t++) { const g = root(at[t]); let p = known.get(g); if (!p) { p = { box: [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], id: parts.length }; parts.push(p); known.set(g, p); } const v = index[start + t] * 3, b = p.box, x = pos[v] - cx, y = pos[v + 1] - cy, z = pos[v + 2] - cz; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], z); b[5] = Math.max(b[5], z); of[(t / 3) | 0] = p.id; }
  return { parts, of };
}
/** Whether the section takes something off this box. */
export const sliced = ([x0, x1, y0, y1, , z1]: Piece['box'], cut: Section['cut'], step: number): boolean => { for (let k = Math.max(0, Math.floor((y0 + 0.02) / step)); k < cut.length && k * step < y1 - 0.02; k++) { const c = cut[k]; if (c && z1 > c.zf + 0.02 && c.fronts.some(([a, b]) => x1 > a && x0 < b)) return true; } return false; };

/** Tells whether a part stands out from the house, seen from the street. A plinth, a window or a door that lies against the wall does not: its foot reads as the foot of the wall. */
export function apart(shape: Shape, { parts, of }: ReturnType<typeof partsOf>, o: Outline, cut: Section['cut']): (p: Piece) => boolean {
  const { size } = o, N = size * size, zf = cut.find(Boolean)?.zf ?? 0, own = parts.map(({ box: [x0, x1, y0, y1, z0] }) => (y1 >= TALL && z0 < zf + 0.35) || (x1 - x0 > 5.5 && y1 - y0 > 1.2 && z0 < zf + 1.1)), house = without(shape, Uint8Array.from(of, (id) => (own[id] ? 0 : 1)), 1), { solid } = measure(house.pos, house.index, house.start, house.count, house.cx, house.cy, house.cz, o), wall = new Float32Array(size).fill(-Infinity);
  for (let k = Math.ceil(0.5 / o.step); k * o.step < 2; k++) for (let i = 0; i < size; i++) for (let j = size - 1; j >= 0; j--) if (solid[k * N + j * size + i]) { wall[i] = Math.max(wall[i], o.z0 + (j + 1) * o.cell); break; }
  const at = (x: number) => wall[Math.max(0, Math.min(size - 1, Math.floor((x - o.x0) / o.cell)))]; return ({ box: [x0, x1, , y1, z0, z1], id }) => { const front = Math.max(at(x0 - 0.8), at(x0), at((x0 + x1) / 2), at(x1), at(x1 + 0.8)); return !own[id] && z1 > front + 0.45 && (y1 < TALL || (z0 > Math.max(front, zf) + 0.5 && Math.max(x1 - x0, z1 - z0) < 3.5)); };
}

/** Steps, planters, fences and posts in front of the house. Cut at the height of the floor they would leave a row of stumps, so each is left whole or taken away whole. */
function forecourt({ parts }: ReturnType<typeof partsOf>, out: (p: Piece) => boolean, cut: Section['cut'], step: number): Uint8Array {
  const fate = new Uint8Array(parts.length), first = cut.find(Boolean); if (!first) return fate; const free = parts.filter((p) => out(p) && p.box[5] > first.zf);
  const touch = (p: Piece, q: Piece) => { const a = p.box, b = q.box, g = 0.05; return a[0] < b[1] + g && b[0] < a[1] + g && a[2] < b[3] + g && b[2] < a[3] + g && a[4] < b[5] + g && b[4] < a[5] + g; };
  const on = (p: Piece, q: Piece) => { const a = p.box, b = q.box; return a[0] > b[0] - 0.1 && a[1] < b[1] + 0.1 && a[4] > b[4] - 0.1 && a[5] < b[5] + 0.1; };
  const small = parts.filter((p) => { const [x0, x1, , , z0, z1] = p.box; return z1 > first.zf + 0.02 && (z0 > first.zf - 0.05 || (Math.min(x1 - x0, z1 - z0) < 1.3 && z1 - first.zf > (z1 - z0) * 0.3)) && (out(p) || (p.box[3] < TALL && Math.max(x1 - x0, z1 - z0) < 1.3 && free.some((q) => on(p, q) && touch(p, q)))); }); // the legs of a bench go with its seat, even those close to the wall
  const flat = (p: Piece) => p.box[3] - p.box[2] < 0.22, joins = (thin: Piece, thick: Piece) => on(thin, thick) || (thin.box[2] > 0.35 && on(thick, thin)); // a slab only holds together what stands in it or carries it, not everything on the pavement
  const group = small.map((_, i) => i), lead = (i: number): number => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; }; small.forEach((p, i) => { for (let j = 0; j < i; j++) if (touch(p, small[j]) && (flat(p) === flat(small[j]) || (flat(p) ? joins(p, small[j]) : joins(small[j], p)))) group[lead(i)] = lead(j); }); // a bush goes where its planter goes
  const all = new Map<number, Piece[]>(); small.forEach((p, i) => { const g = lead(i), list = all.get(g); if (list) list.push(p); else all.set(g, [p]); });
  for (const list of all.values()) { if (Math.min(...list.map((p) => p.box[2])) > 0.6 || !list.some((p) => sliced(p.box, cut, step))) continue; const top = Math.max(...list.map((p) => p.box[3])), low = Math.min(...list.map((p) => p.box[2])); if (list.some(({ box: [x0, x1, , y1] }) => { const c = cut[Math.min(cut.length - 1, Math.floor((y1 - 0.05) / step))]; return y1 > TALL && !(c && c.fronts.some(([a, b]) => x1 > a && x0 < b)); })) continue; /* it carries something that stays */ for (const p of list) fate[p.id] = top <= LOW && low < 0.32 && (top < 0.55 || Math.min(...list.map((o) => o.box[4])) > first.zf + 0.35) ? 1 : 2; } // right at the opening even a knee-high block is in the way
  return fate;
}

/** What is really taken away in front of the rooms, and the surfaces that close the hollow model there. */
function close(o: Outline, shape: Shape, cells: Cell[], cut: Section['cut'], spare: (above: number) => boolean, under: number): Pick<Section, 'faces' | 'lids' | 'cheeks' | 'keep' | 'pieces'> {
  const { size, cell, levels, step } = o, N = size * size, X = (i: number) => o.x0 + i * cell, Z = (j: number) => o.z0 + j * cell, { pos, cx, cy, cz } = shape; let { index, start, count } = shape;
  const row = (z: number) => Math.max(0, Math.min(size - 1, Math.floor((z - o.z0) / cell))), column = (x: number) => Math.max(0, Math.min(size - 1, Math.floor((x - o.x0) / cell)));
  /** The outline at one height, as loose line pieces. */
  const seen = new Map<number, Float64Array>(), outline = (k: number) => {
    let out = seen.get(k); if (out) return out; const y = (k + 0.5) * step, list: number[] = [], T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = start; t < start + count; t += 3) { const ya = pos[index[t] * 3 + 1] - cy, yb = pos[index[t + 1] * 3 + 1] - cy, yc = pos[index[t + 2] * 3 + 1] - cy; if (ya > y === yb > y && yb > y === yc > y) continue; for (let q = 0; q < 3; q++) { const v = index[t + q] * 3; T[q][0] = pos[v] - cx; T[q][1] = pos[v + 1] - cy; T[q][2] = pos[v + 2] - cz; } for (let e = 0; e < 3; e++) { const p = T[e], q = T[(e + 1) % 3]; if (p[1] > y === q[1] > y) continue; const f = (y - p[1]) / (q[1] - p[1]); list.push(p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f); } }
    seen.set(k, out = Float64Array.from(list)); return out;
  };
  /** Where the building lies on a line across it, to the millimetre: the grid says roughly where, the triangles say exactly. `a` is 0 for a line along x and 1 for one along z. */
  const chord = (k: number, at: number, a: 0 | 1, up = 0): Span[] => {
    const seg = outline(k + up), hits: number[] = [], b = a ? 0 : 1; for (let i = 0; i < seg.length; i += 4) { const p = seg[i + b], q = seg[i + 2 + b]; if (p < at === q < at) continue; hits.push(seg[i + a] + ((seg[i + 2 + a] - seg[i + a]) * (at - p)) / (q - p)); }
    const m = o.solid, line = a ? column(at) : row(at), on = (i: number) => (i >= 0 && i < size && m[k * N + (a ? i * size + line : line * size + i)]) || 0, from = a ? Z : X, out: Span[] = [];
    for (let i = 0; i < size; i++) { if (!on(i)) continue; let e = i; while (on(e + 1)) e++; const wide = up ? 6 : 1.2, lo = from(i) - cell * wide, hi = from(e + 1) + cell * wide; let p = Infinity, q = -Infinity; for (const x of hits) if (x > lo && x < hi) { if (x < p) p = x; if (x > q) q = x; } if (q - p > 0.03) { if (!up && p > from(i) + cell * 2.6) p = from(i) + cell * 0.5; if (!up && q < from(e + 1) - cell * 2.6) q = from(e + 1) - cell * 0.5; out.push([p, q]); } i = e; }
    return out;
  };

  // ---- how wide the front opens: past the walls, but never through a wing, a gate or a leg that stands beside the rooms
  const groups = new Map<NonNullable<Section['cut'][number]>, number[]>(); cut.forEach((c, k) => { if (c) { const g = groups.get(c); if (g) g.push(k); else groups.set(c, [k]); } });
  const or = new Uint8Array(N), mark = new Uint8Array(N), stack: number[] = [];
  const flood = (m: Uint8Array, base: number, j0: number, seeds: number[], value: number) => { stack.length = 0; for (const q of seeds) if (m[base + q] && !mark[q]) { mark[q] = value; stack.push(q); } while (stack.length) { const q = stack.pop()!, i = q % size, j = (q / size) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const a = i + di, b = j + dj, n = b * size + a; if (a < 0 || a >= size || b < j0 || b >= size || mark[n] || !m[base + n]) continue; mark[n] = value; stack.push(n); } } };
  const REACH = 1.3, limited = new Map<NonNullable<Section['cut'][number]>, number[]>();
  for (const [c, ks] of groups) {
    const jz = row(c.zf); or.fill(0); for (const k of ks) for (let q = jz * size; q < N; q++) or[q] |= o.solid[k * N + q]; const edges: number[] = [];
    c.fronts = c.runs.map(([a, b]) => {
      mark.fill(0); const seeds: number[] = []; for (let i = column(a); i <= column(b); i++) seeds.push(jz * size + i); flood(or, 0, jz, seeds, 1); let lo = size, hi = -1; for (let q = jz * size; q < N; q++) if (mark[q]) { const i = q % size; if (i < lo) lo = i; if (i > hi) hi = i; }
      const walls = ks.map((k) => chord(k, c.zf, 0).find(([p, q]) => p < (a + b) / 2 && q > (a + b) / 2)), left = Math.min(a, ...walls.map((w) => w?.[0] ?? a)), right = Math.max(b, ...walls.map((w) => w?.[1] ?? b)), wide = (d: number) => d > Math.max(REACH, (b - a) * 0.3);
      const fa = wide(a - X(lo)) ? Math.max(left, a - 0.5) - 0.004 : X(lo) - cell, fb = wide(X(hi + 1) - b) ? Math.min(right, b + 0.5) + 0.004 : X(hi + 1) + cell; if (wide(a - X(lo))) edges.push(-1, fa); if (wide(X(hi + 1) - b)) edges.push(1, fb); return [fa, fb] as Span;
    });
    for (let i = 0; i + 1 < c.fronts.length; i++) for (let j = i + 1; j < c.fronts.length; j++) { const [p, q] = c.fronts[i][0] < c.fronts[j][0] ? [c.fronts[i], c.fronts[j]] : [c.fronts[j], c.fronts[i]]; if (q[0] - p[1] < 0.9) { const m = (p[1] + q[0]) / 2; p[1] = m; q[0] = m; } } // nothing but a thin wall between them
    limited.set(c, edges);
  }

  const rest = groups.size ? [...groups][0] : null; if (rest && spare(rest[1][rest[1].length - 1] * step)) { const [c, ks] = rest, top = ks[ks.length - 1] + 1; let blank = 0; for (let k = top; k < levels && !cut[k]; k++) { const jz = row(c.zf); let far = 0; for (let j = size - 1; j >= jz && !far; j--) for (let i = column(c.fronts[0][0]); i <= column(c.fronts[0][1]); i++) if (o.solid[k * N + j * size + i]) { far = Z(j + 1) - c.zf; break; } if (far < 1.1) break; blank += step; } if (blank > 1.6) { for (const k of ks) cut[k] = null; groups.delete(c); for (let i = cells.length - 1; i >= 0; i--) if (cells[i].zf === c.zf && cells[i].y < top * step - 0.05 && cells[i].y > ks[0] * step - step) cells.splice(i, 1); } } // opening the lowest row would only show a bare wall above it

  // ---- no heavy front may hang over an opening: where it would, the cut goes on upward until the front is close to the plane again
  const HANG = 1.1; for (let k = 1; k < levels; k++) { const c = cut[k - 1]; if (cut[k] || !c) continue; const jz = row(c.zf); mark.fill(0); const seeds: number[] = []; for (const [a, b] of c.fronts) for (let i = column(a); i <= column(b); i++) seeds.push(jz * size + i); flood(o.solid, k * N, jz, seeds, 1);
    let far = 0; for (let q = N - 1; q >= jz * size && !far; q--) { const x = X((q % size) + 0.5); if (mark[q] && c.fronts.some(([a, b]) => x > a && x < b)) far = Z(((q / size) | 0) + 1) - c.zf; } if (far <= HANG) continue; let on = c; if (c.runs.length) { on = { zf: c.zf, zb: c.zf, runs: [], fronts: c.fronts }; groups.set(on, []); limited.set(on, limited.get(c)!); } cut[k] = on; groups.get(on)!.push(k); }

  // ---- loose things on the forecourt are no part of the walls: from here on the building is looked at without them
  const before = o.solid, whole = standing(o, () => false), made = partsOf(shape), out = apart(shape, made, o, cut), fate = forecourt(made, out, cut, step), tags = () => (fate.some(Boolean) ? Uint8Array.from(made.of, (id) => fate[id]) : null); let pieces = tags(); if (pieces) { ({ index, start, count } = without(shape, pieces, 1, 2)); o = measure(pos, index, start, count, cx, cy, cz, o); seen.clear(); }

  // ---- what stays in front: legs, masts, low things on the ground, and whatever carries a part that would hang in the air
  const bits = new Uint8Array(levels * N), drops = new Uint8Array(levels * N); let kept = false; const goes = (k: number, q: number) => { if (drops[k * N + q]) return true; const c = cut[k]; if (!c || !o.solid[k * N + q] || bits[k * N + q]) return false; const i = q % size, j = (q / size) | 0, x = X(i + 0.5); return Z(j + 0.5) > c.zf && c.fronts.some(([a, b]) => x > a && x < b); };
  for (let k = 0; k < levels; k++) { const c = cut[k]; if (!c) continue; const jz = row(c.zf); mark.fill(0); const seeds: number[] = []; for (const [a, b] of c.fronts) for (let i = column(a); i <= column(b); i++) seeds.push(jz * size + i, Math.min(size - 1, jz + 1) * size + i); flood(o.solid, k * N, jz, seeds, 1);
    for (let q = (jz + 2) * size; q < N; q++) { if (mark[q] || !o.solid[k * N + q]) continue; flood(o.solid, k * N, jz, [q], 2); let n = 0; const mine: number[] = []; for (let g = jz * size; g < N; g++) if (mark[g] === 2) { mark[g] = 3; n++; mine.push(g); }
      let up = k; while (up + 1 < levels && mine.reduce((sum, g) => sum + o.solid[(up + 1) * N + g], 0) > n * 0.3) up++; if ((up + 1) * step < 0.8) for (const g of mine) { bits[k * N + g] = 1; kept = true; } } }
  /** A leg is thin all round. A strip out of a broad wall is not a leg. */
  const slender = (k: number, q0: number) => { const list = [q0], had = new Set(list); let i0 = size, i1 = 0, j0 = size, j1 = 0; for (let n = 0; n < list.length; n++) { const q = list[n], i = q % size, j = (q / size) | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); if (Math.max(i1 - i0, j1 - j0) * cell > 2.6) return false; for (const d of [1, -1, size, -size]) { const t = q + d; if (t > 0 && t < N && !had.has(t) && o.solid[k * N + t] && (Z(((t / size) | 0) + 0.5) > (cut[k]?.zf ?? -1e3))) { had.add(t); list.push(t); } } } return true; };
  for (let turn = 0; turn < 8; turn++) {
    const loose = floating(o, goes, whole); if (!loose.length) break; const left = new Set(loose.map(([k, q]) => k * N + q)); let more = false;
    for (const [k0, q0] of loose) {
      if (!left.delete(k0 * N + q0)) continue; const mine = [k0 * N + q0]; for (let n = 0; n < mine.length; n++) { const k = (mine[n] / N) | 0, q = mine[n] % N, i = q % size, j = (q / size) | 0; for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= size || b >= size) continue; const t = (k + dk) * N + b * size + a; if (left.delete(t)) mine.push(t); } }
      const low = Math.min(...mine.map((t) => (t / N) | 0)), foot = mine.filter((t) => ((t / N) | 0) === low).map((t) => t % N), is = foot.map((q) => q % size), js = foot.map((q) => (q / size) | 0), slim = Math.min(Math.max(...is) - Math.min(...is), Math.max(...js) - Math.min(...js)) * cell < 1.5 || foot.length * cell * cell < 2.2;
      const legs = slim ? foot.filter((q) => { let n = low - 1; while (n >= 0 && o.solid[n * N + q] && goes(n, q)) n--; return n < low - 1 && (n < 1 || o.solid[n * N + q]) && slender(low - 1, q) && slender((low + n) >> 1, q); }) : [];
      if (legs.length) { for (const q of legs) for (let n = low - 1; n >= 0 && goes(n, q); n--) bits[n * N + q] = 1; more = kept = true; continue; } // a leg or a mast: it stays, all the way down
      for (const t of mine) { bits[t] = 0; drops[t] = 1; } more = kept = true; // anything bigger goes with the front it hung on
    }
    if (!more) break;
  }
  // What hung on the front may have taken the upper half of something with it: the lower half goes as well.
  for (const p of made.parts) { const { box: [x0, x1, y0, y1, z0, z1], id } = p; if (fate[id] || !out(p) || y0 > 0.6 || z0 < (cut.find(Boolean)?.zf ?? Infinity) - 0.05 || Math.max(x1 - x0, z1 - z0) > 6.5) continue; const q = row((z0 + z1) / 2) * size + column((x0 + x1) / 2); let left = 0; for (let n = 0; n < 40; n++) if (!goes(Math.min(levels - 1, Math.floor((y0 + ((y1 - y0) * (n + 0.5)) / 40) / step)), q)) left++; if (left && left < 25) fate[id] = y1 <= LOW && y0 < 0.32 ? 1 : 2; }
  // A foot is nothing without its leg: whatever carried something that is gone goes too, and so does the rail it ran on. Door steps and painted lines stay.
  const line = cut.find(Boolean)?.zf ?? Infinity, low = made.parts.filter(({ box: [x0, x1, y0, y1, z0, z1], id }) => fate[id] !== 2 && y1 <= LOW + 0.1 && y0 < 0.32 && y1 - y0 > 0.05 && z0 > line - 0.05 && !(x1 - x0 > 1.5 && x1 - x0 > z1 - z0) && ((x1 - x0) * (z1 - z0) < 9 || Math.min(x1 - x0, z1 - z0) < 0.7)), feet: Piece[] = [];
  for (const p of low) { const [x0, x1, , y1, z0, z1] = p.box; let all = 0, had = 0, lost = 0; for (let k = Math.ceil(y1 / step), top = Math.min(levels, k + 2); k < top; k++) for (let j = row(z0); j <= row(z1); j++) for (let i = column(x0); i <= column(x1); i++) { const q = j * size + i; all++; if (before[k * N + q]) { had++; if (!o.solid[k * N + q] || goes(k, q)) lost++; } } if (had > all * 0.15 && lost > had * 0.6) { fate[p.id] = 2; feet.push(p); } }
  for (let n = 0; n < feet.length; n++) for (const p of low) { const a = p.box, b = feet[n].box, g = 0.06; if (fate[p.id] !== 2 && Math.min(a[1] - a[0], a[5] - a[4]) < 0.7 && a[0] < b[1] + g && b[0] < a[1] + g && a[2] < b[3] + g && b[2] < a[3] + g && a[4] < b[5] + g && b[4] < a[5] + g) { fate[p.id] = 2; feet.push(p); } }
  pieces = tags();
  let keep: Section['keep'] = null;
  if (kept) {
    const pack = (m: Uint8Array, solid: boolean) => { const at = new Uint8Array(levels * size * (size / 8)); for (let k = 0; k < levels; k++) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { if (!m[k * N + j * size + i]) continue; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj, t = k * N + b * size + a; if (a >= 0 && a < size && b >= 0 && b < size && (solid || !o.solid[t] || m[t])) at[((k * size + b) * size) / 8 + (a >> 3)] |= 1 << (a & 7); } } return at; };
    keep = { size, x0: o.x0, z0: o.z0, cell, at: pack(bits, true), drop: pack(drops, false) };
  }

  // ---- the walls that were cut through
  const faces: number[][] = [], lids: number[][] = [], cheeks: number[][] = [], walls = cut.map((c, k) => (c ? cross(chord(k, c.zf, 0).map(([a, b]) => [a + 0.008, b - 0.008] as Span), c.fronts) : null));
  walls.forEach((list, k) => {
    if (!list) return; const c = cut[k]!, y0 = k * step, y1 = y0 + step, mid = (y0 + y1) / 2, holes = cells.filter((q) => q.y <= mid && q.y + q.h > mid && Math.abs(q.zf - c.zf) < 1e-6).map((q) => [q.x0, q.x1]).sort((p, q) => p[0] - q[0]);
    const low = cross(chord(k, c.zf, 0, -0.499), c.fronts), high = cross(chord(k, c.zf, 0, 0.499), c.fronts), beside = (l: Span[], x: number, e: 0 | 1) => { let best = x, d = cell * 7; for (const w of l) if (Math.abs(w[e] - x) < d) { d = Math.abs(w[e] - x); best = w[e] + (e ? -0.008 : 0.008); } return best; };
    const slope = (x: number, e: 0 | 1): Span => { const p = beside(low, x, e), q = beside(high, x, e); return Math.abs((p + q) / 2 - x) < Math.abs(p - q) * 0.22 + 0.01 ? [p, q] : [x, x]; }; // a slanted wall, or a step in it
    /** Where an end of the wall stands at every height of this level. A ledge or a window makes a step, and one straight line from bottom to top would cut across it like torn paper. */
    const profile = (x: number, e: 0 | 1): number[] => { const [p, q] = slope(x, e), far = Math.abs(beside(low, x, e) - beside(high, x, e)); return far < 0.05 ? [p, q] : Array.from({ length: SLICES + 1 }, (_, n) => beside(cross(chord(k, c.zf, 0, (n / SLICES - 0.5) * 0.998 || 1e-6), c.fronts), x, e)); };
    for (const [a, b] of list) {
      const inner: number[] = []; for (const [h0, h1] of holes) if (h1 > a && h0 < b) inner.push(h0, h1); const line = [profile(a, 0), ...inner.map((x) => [x, x]), profile(b, 1)];
      for (let i = 0; i + 1 < line.length; i += 2) {
        const n = Math.max(line[i].length, line[i + 1].length) - 1, at = (l: number[], m: number) => (l.length - 1 === n ? l[m] : l[0] + ((l[1] - l[0]) * m) / n);
        for (let m = 0; m < n; m++) { // the wall ends where the room begins, never inside it
          let [p0, q0, p1, q1] = [at(line[i], m), at(line[i + 1], m), at(line[i], m + 1), at(line[i + 1], m + 1)]; if (i + 1 < line.length - 1) { p0 = Math.min(p0, q0); p1 = Math.min(p1, q1); } else if (i > 0) { q0 = Math.max(p0, q0); q1 = Math.max(p1, q1); }
          if (Math.max(q0 - p0, q1 - p1) > 0.005) faces.push([p0, q0, p1, q1, y0 + (step * m) / n, y0 + (step * (m + 1)) / n, c.zf, c.runs.length ? 0 : 1]);
        }
      }
    }
    for (const q of cells) { const top = q.y + q.h; if (top < mid || top > y1 - 0.012 || Math.abs(q.zf - c.zf) > 1e-6 || cells.some((o) => Math.abs(o.y - top) < step && o.x0 < q.x1 - 0.05 && o.x1 > q.x0 + 0.05)) continue; for (const [a, b] of cross(high, [[q.x0, q.x1]])) if (b - a > 0.05) faces.push([a, b, a, b, top, y1, c.zf, 0]); } // a room may end a little below the roof: without this strip the sky shows between them
  });
  const near = (a: number, b: number) => Math.abs(a - b) < 2e-3, joined: number[][] = []; for (const f of faces) { const p = joined.find((q) => near(q[5], f[4]) && q[6] === f[6] && q[7] === f[7] && near(q[2], f[0]) && near(q[3], f[1]) && near(q[0], q[2]) && near(q[1], q[3]) && near(f[0], f[2]) && near(f[1], f[3])); if (p) p[5] = f[5]; else joined.push([...f]); }

  // ---- floors and ceilings where one level is open and the next is not
  for (let q = 1; q <= levels; q++) {
    const below = cut[q - 1], above = q < levels ? cut[q] : null; if (below === above) continue;
    for (const up of [true, false]) {
      const open = up ? above : below, shut = up ? below : above, k = up ? q - 1 : q, other = up ? q : q - 1; if (!open || k >= levels) continue;
      const at = (z: number): Span[] => { let part: Span[] = open.fronts; if (shut && z > shut.zf) part = minus(part, shut.fronts); return part.length ? cross(cross(chord(k, z, 0), chord(other, z, 0)), part) : []; };
      const fine = cell / 2, stops = [open.zf]; if (shut && shut.zf > open.zf) stops.push(shut.zf); for (let z = Math.ceil((open.zf + 0.01) / fine) * fine; z < Z(size); z += fine) stops.push(z); stops.sort((a, b) => a - b); const live: number[][] = [];
      for (let i = 0; i + 1 < stops.length; i++) {
        let z0 = stops[i] + 1e-4, z1 = stops[i + 1] - 1e-4; if (z1 - z0 < 0.004) continue; let a = at(z0), b = at(z1); if (!a.length && !b.length) continue;
        if (a.length !== b.length && (!a.length || !b.length)) { let on = a.length ? z0 : z1, off = a.length ? z1 : z0; for (let n = 0; n < 6; n++) { const m = (on + off) / 2; if (at(m).length) on = m; else off = m; } if (a.length) { z1 = on; b = at(on); } else { z0 = on; a = at(on); } if (z1 - z0 < 0.004) continue; }
        if (a.length !== b.length) { const m = at((z0 + z1) / 2); a = m; b = m; }
        a.forEach(([l0, r0], n) => { const [l1, r1] = b[n], z = stops[i], w = z1 < stops[i + 1] - 0.002 ? z1 : stops[i + 1], back = z0 > stops[i] + 0.002 ? z0 : z, p = live.find((g) => near(g[6], back) && Math.abs(g[2] - l0) < 0.012 && Math.abs(g[3] - r0) < 0.012 && Math.abs((g[2] - g[0]) / (g[6] - g[5]) - (l1 - l0) / (w - back)) < 0.03 && Math.abs((g[3] - g[1]) / (g[6] - g[5]) - (r1 - r0) / (w - back)) < 0.03); if (p) { p[2] = l1; p[3] = r1; p[6] = w; } else live.push([l0, r0, l1, r1, q * step, back, w, up ? 1 : 0]); });
      }
      lids.push(...live.filter((l) => l[6] - l[5] > 0.01));
    }
  }
  for (const l of lids) if (l[7]) { const c = cells.find((o) => Math.abs(l[4] - o.y) < step * 0.4 && Math.min(Math.max(l[1], l[3]), o.x1) - Math.max(Math.min(l[0], l[2]), o.x0) > 0.02 && l[5] > o.zb); if (c) l[4] = c.y - under; } // the terrace in front of a room lies a step below its floor, all of it
  for (const l of lids) for (const c of cells) { // levels are coarser than rooms, so a lid gives way to the floor or the ceiling it would cut into
    if (l[4] <= c.y - under * 0.99 || l[4] >= c.y + c.h - under * 0.5 || Math.min(Math.max(l[1], l[3]), c.x1) - Math.max(Math.min(l[0], l[2]), c.x0) < 0.02 || Math.min(l[6], c.zf + 0.08) - Math.max(l[5], c.zb) < 0.02) continue; l[4] = l[4] < c.y + c.h / 2 ? c.y - under : c.y + c.h - under;
  }

  // ---- the sides of what stays beside the opening
  const sides: number[][] = [];
  for (const [c, ks] of groups) for (const [n, e] of pairs(limited.get(c)!)) { const face = -n; if (c.fronts.some(([a, b]) => e + n * 0.05 > a && e + n * 0.05 < b)) continue; for (const k of ks) for (const [z0, z1] of cross(chord(k, e - face * 0.01, 1), [[c.zf, 1e3]])) { const p = sides.find((q) => q[0] === e && q[7] === face && near(q[6], k * step) && Math.abs(q[3] - z0) < 0.02 && Math.abs(q[4] - z1) < 0.02); if (p) { p[6] = (k + 1) * step; } else sides.push([e, z0, z1, z0, z1, k * step, (k + 1) * step, face]); } }
  cheeks.push(...sides);
  return { faces: joined, lids, cheeks, keep, pieces };
}
const SLICES = 8;
const pairs = (list: number[]): Span[] => Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]]);

/** Tells whether a cell in front of the rooms is gone once the building stands open. */
export const removed = (sec: Section, o: Outline) => (k: number, q: number): boolean => {
  const c = sec.cut[k], i = q % o.size, j = (q / o.size) | 0, at = ((k * o.size + j) * o.size) / 8 + (i >> 3), bit = 1 << (i & 7), x = o.x0 + (i + 0.5) * o.cell; if (sec.keep && sec.keep.drop[at] & bit) return true;
  return !!c && o.z0 + (j + 0.5) * o.cell > c.zf && c.fronts.some(([a, b]) => x > a && x < b) && !(sec.keep && sec.keep.at[at] & bit);
};
/** Pieces that touch neither the ground nor anything that does, once `gone` is taken away: every cell of them, as [level, cell]. What already hangs in the air on the whole building does not count. */
export function floating(o: Outline, gone: (level: number, cell: number) => boolean, whole = standing(o, () => false)): [number, number][] {
  const { size, levels, solid } = o, N = size * size, left = standing(o, gone), out: [number, number][] = []; for (let k = 0, t = 0; k < levels; k++) for (let q = 0; q < N; q++, t++) if (solid[t] && whole[t] && !left[t] && !gone(k, q)) out.push([k, q]); return out;
}
/** Everything that is connected to the ground. */
function standing(o: Outline, gone: (level: number, cell: number) => boolean): Uint8Array {
  const { size, levels, solid } = o, N = size * size, end = levels * N, mark = new Uint8Array(end), stack = new Int32Array(end), around: number[] = []; let n = 0; for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) around.push(dk * N + dj * size + di);
  for (let t = 0; t < Math.min(3, levels) * N; t++) if (solid[t] && !gone((t / N) | 0, t % N)) { mark[t] = 1; stack[n++] = t; }
  while (n) { const c = stack[--n]; for (const d of around) { const t = c + d; if (t < 0 || t >= end || mark[t] || !solid[t]) continue; mark[t] = 1; if (gone((t / N) | 0, t % N)) mark[t] = 2; else stack[n++] = t; } } // the grid has an empty edge, so nothing wraps round
  for (let t = 0; t < end; t++) if (mark[t] === 2) mark[t] = 0; return mark;
}
