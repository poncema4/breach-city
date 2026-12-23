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

export function measure(pos: ArrayLike<number>, index: ArrayLike<number>, start: number, count: number, cx: number, cy: number, cz: number): Outline {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (let i = start; i < start + count; i++) { const v = index[i] * 3, x = pos[v] - cx, y = pos[v + 1] - cy, z = pos[v + 2] - cz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > top) top = y; }
  const size = 80, span = Math.max(x1 - x0, z1 - z0) + 0.4, cell = span / (size - 4), levels = Math.min(120, Math.max(12, Math.ceil(top / 0.3))), step = top / levels, N = size * size, m = new Uint8Array(levels * N);
  x0 = (x0 + x1) / 2 - (cell * size) / 2; z0 = (z0 + z1) / 2 - (cell * size) / 2;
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

/** A plain block, for tests and for a building that cannot be measured. */
export function blockOutline(w: number, h: number, d: number): Outline {
  const X = w / 2, Z = d / 2, p = [-X, 0, Z, X, 0, Z, X, h, Z, -X, h, Z, -X, 0, -Z, X, 0, -Z, X, h, -Z, -X, h, -Z], i = [0, 1, 2, 0, 2, 3, 1, 5, 6, 1, 6, 2, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 3, 2, 6, 3, 6, 7]; return measure(p, i, 0, i.length, 0, 0, 0);
}

export interface Run { a: number; b: number }
/** Unbroken stretches of building along one row, in grid cells. */
function runs(m: Uint8Array, at: number, size: number): Run[] { const out: Run[] = []; let a = -1; for (let i = 0; i <= size; i++) { const on = i < size && m[at + i]; if (on && a < 0) a = i; else if (!on && a >= 0) { out.push({ a, b: i }); a = -1; } } return out; }

export interface Cell {
  /** Room in lot coordinates: left, right, floor, height, back wall and the plane it is cut open at. */
  x0: number; x1: number; y: number; h: number; zb: number; zf: number;
}
export interface Section { cells: Cell[]; scale: number; /** How far a level is cut back: the plane, the back of the rooms and the stretches they fill. One entry per outline level. */ cut: ({ zf: number; zb: number; runs: [number, number][] } | null)[]; outline: Outline }

/** The biggest rooms this plan allows: a stretch along x and how far back it goes. */
function plan(m: Uint8Array, at: number, o: Outline, deep: number, min: number): { runs: Run[]; front: number; back: number; wide: number } | null {
  const { size, cell } = o; let best = 0; for (let j = 0; j < size; j++) for (const r of runs(m, at + j * size, size)) best = Math.max(best, r.b - r.a);
  if (best * cell < min) return null;
  for (let j = size - 1; j >= 0; j--) {
    const here = runs(m, at + j * size, size).filter((r) => (r.b - r.a) * cell >= min); if (!here.length || Math.max(...here.map((r) => r.b - r.a)) < best * 0.9) continue;
    const front = j, want = Math.round(deep / cell), keep = here.map((r) => ({ ...r })); let back = j;
    for (let q = j - 1; q > j - want && q >= 0; q--) { const row = runs(m, at + q * size, size), next = keep.map((r) => { let n: Run | null = null; for (const w of row) { const a = Math.max(r.a, w.a), b = Math.min(r.b, w.b); if (b > a && (!n || b - a > n.b - n.a)) n = { a, b }; } return n; }); if (next.some((n, i) => !n || n.b - n.a < (here[i].b - here[i].a) * 0.86)) break; next.forEach((n, i) => { keep[i] = n!; }); back = q; }
    if ((front - back) * cell < Math.min(deep, min) * 0.55) continue;
    return { runs: keep, front, back, wide: best };
  }
  return null;
}

/**
 * Lays floors into a building. `need` is the width one room of the story takes and `rooms` how many of those there are, both in
 * dollhouse units; the scale is the largest that still finds a place for all of them. The building itself is never scaled.
 */
export function section(o: Outline, need: number, rooms: number, storey = 3.12, most = 0.82): Section {
  const N = o.size * o.size, X = (i: number) => o.x0 + i * o.cell, Z = (j: number) => o.z0 + j * o.cell, wides: number[] = [];
  for (let k = 0; k < o.levels; k++) { let w = 0; for (let j = 0; j < o.size; j++) for (const r of runs(o.solid, k * N + j * o.size, o.size)) w = Math.max(w, r.b - r.a); wides.push(w); }
  const core = wides.map((_, k) => [...wides.slice(Math.max(0, k - 2), k + 3)].sort((p, q) => p - q)[Math.min(2, Math.min(k, o.levels - 1 - k) + 1) | 0]), widest = Math.max(...core);
  const first = Math.max(1, Math.round(0.35 / o.step)), parts: [number, number][] = []; let from = first;
  for (let k = first + 1; k <= o.levels; k++) if (k === o.levels || Math.abs(core[k] - core[k - 1]) > widest * 0.09) { if (k - from >= 3) parts.push([from, k]); from = k; }
  const and = new Uint8Array(N), attempt = (s: number): Section => {
    const cells: Cell[] = [], cut: Section['cut'] = Array.from({ length: o.levels }, () => null);
    for (const [k0, k1] of parts) {
      const tall = (k1 - k0) * o.step, n = Math.floor(tall / (storey * s) + 0.04); if (n < 1) continue; const h = Math.min(tall / n, storey * s * 1.5);
      for (let f = 0; f < n; f++) {
        const y = k0 * o.step + f * h, a = Math.round(y / o.step), b = Math.min(k1, Math.round((y + h) / o.step)); and.fill(1); for (let k = a; k < b; k++) for (let q = 0, at = k * N; q < N; q++) and[q] &= o.solid[at + q];
        const p = plan(and, 0, o, 5 * s, 3.3 * s); if (!p) continue; const zf = Z(p.front) + o.cell * 0.4, zb = Math.max(Z(p.back) + o.cell, zf - 5 * s), spans: [number, number][] = [];
        for (const r of p.runs) { const x0 = X(r.a) + o.cell * 0.5 + 0.16 * s, x1 = X(r.b) - o.cell * 0.5 - 0.16 * s, k = Math.max(1, Math.floor((x1 - x0) / (need * s + 0.2 * s))); spans.push([x0, x1]); for (let i = 0; i < k; i++) { const w = (x1 - x0) / k; cells.push({ x0: x0 + i * w + (i ? 0.1 * s : 0), x1: x0 + (i + 1) * w - (i < k - 1 ? 0.1 * s : 0), y, h, zf, zb }); } }
        for (let k = a; k < b; k++) cut[k] = { zf, zb, runs: spans };
      }
    }
    return { cells, scale: s, cut, outline: o };
  };
  let last = attempt(0.2); for (let s = most; s > 0.2; s *= 0.94) { const t = attempt(s); if (t.cells.filter((c) => c.x1 - c.x0 >= need * s).length >= rooms) return t; last = t; }
  return last;
}
