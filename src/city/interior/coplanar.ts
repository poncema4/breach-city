/**
 * Finds surfaces that fight for the same depth: two faces in one plane, turned the same way, that cover the same spot in different
 * colors. On screen such a pair shows as torn edges and dashes that change with every step of the camera. Used by the tests.
 */
export interface Faces { /** Three corners per triangle, nine numbers. */ corners: Float32Array; /** A number per triangle that stands for its paint. */ paint: Int32Array; /** 1 for pictures and labels, which the shader draws a hair in front of what they lie on. */ decal: Uint8Array; /** Something to call it by. */ name(i: number): string }

type P = [number, number];
/** What two triangles have in common, as an area. Both run the same way round. */
function shared(a: P[], b: P[]): number {
  let poly = a; for (let e = 0; e < 3 && poly.length; e++) {
    const p = b[e], q = b[(e + 1) % 3], side = (v: P) => (q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]), out: P[] = [];
    for (let i = 0; i < poly.length; i++) { const u = poly[i], v = poly[(i + 1) % poly.length], s = side(u), t = side(v); if (s >= 0) out.push(u); if (s >= 0 !== t >= 0) { const k = s / (s - t); out.push([u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k]); } } poly = out;
  }
  let sum = 0; for (let i = 0; i < poly.length; i++) { const u = poly[i], v = poly[(i + 1) % poly.length]; sum += u[0] * v[1] - v[0] * u[1]; } return sum / 2;
}

/** @param gap how close two planes may lie, @param least the smallest area worth mentioning. */
export function overlaps({ corners: c, paint, decal, name }: Faces, gap = 0.0015, least = 0.0075): string[] {
  const n = paint.length, planes = new Map<string, { i: number; d: number; t: P[]; x0: number; x1: number; y0: number; y1: number }[]>();
  for (let i = 0; i < n; i++) {
    const k = i * 9, ux = c[k + 3] - c[k], uy = c[k + 4] - c[k + 1], uz = c[k + 5] - c[k + 2], vx = c[k + 6] - c[k], vy = c[k + 7] - c[k + 1], vz = c[k + 8] - c[k + 2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = Math.hypot(X, Y, Z); if (l < least) continue; X /= l; Y /= l; Z /= l;
    const d = X * c[k] + Y * c[k + 1] + Z * c[k + 2], ax = Math.abs(X), ay = Math.abs(Y), az = Math.abs(Z), t: P[] = []; for (let q = 0; q < 3; q++) { const x = c[k + q * 3], y = c[k + q * 3 + 1], z = c[k + q * 3 + 2]; t.push(ax >= ay && ax >= az ? (X > 0 ? [y, z] : [z, y]) : ay >= az ? (Y > 0 ? [z, x] : [x, z]) : Z > 0 ? [x, y] : [y, x]); }
    const f = { i, d, t, x0: Math.min(t[0][0], t[1][0], t[2][0]), x1: Math.max(t[0][0], t[1][0], t[2][0]), y0: Math.min(t[0][1], t[1][1], t[2][1]), y1: Math.max(t[0][1], t[1][1], t[2][1]) }, key = `${Math.round(X * 60)},${Math.round(Y * 60)},${Math.round(Z * 60)},`, cell = Math.floor(d / 0.05); for (const g of [cell, cell + 1]) { const id = key + g, list = planes.get(id); if (list) list.push(f); else planes.set(id, [f]); }
  }
  const found = new Map<string, number>(), done = new Set<number>();
  for (const list of planes.values()) { list.sort((a, b) => a.x0 - b.x0); for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length && list[j].x0 < list[i].x1; j++) { const a = list[i], b = list[j]; if (paint[a.i] === paint[b.i] || decal[a.i] !== decal[b.i] || Math.abs(a.d - b.d) > gap || a.y0 >= b.y1 || b.y0 >= a.y1) continue; const pair = a.i * n + b.i; if (done.has(pair)) continue; done.add(pair); const s = shared(a.t, b.t); if (s > least) { const id = [name(a.i), name(b.i)].sort().join('  with  '); found.set(id, (found.get(id) ?? 0) + s); } } }
  return [...found].sort((a, b) => b[1] - a[1]).map(([k, s]) => `${s.toFixed(4)}: ${k}`);
}
