import { BufferAttribute, BufferGeometry, Color, Matrix3, Matrix4, Object3D, Quaternion, Euler, Vector3 } from 'three';

/** What the interior shader does with a surface. */
export const enum K { Matte = 0, Wood = 1, Brass = 2, Metal = 3, Gloss = 4, Lamp = 5, Screen = 6, Art = 7, Floor = 8, Wall = 9, Plate = 10, Led = 11, Sky = 12, Pane = 13, Leaf = 14, Cloth = 15 }

export interface Paint { r: number; g: number; b: number; k: K; e: number }
const cache = new Map<string, Paint>(), tmp = new Color();
export function paint(hex: string, k: K = K.Matte, e = 0): Paint {
  const id = hex + k + '/' + e; let p = cache.get(id);
  if (!p) { tmp.set(hex); p = { r: tmp.r, g: tmp.g, b: tmp.b, k, e }; cache.set(id, p); }
  return p;
}

/** A piece that can move. The geometry stays in one buffer; only this small matrix changes. */
export interface Part { id: number; node: Object3D; glow: number; hi: number; /** 0 solid, 1 gone. */ fade: number; /** 0 as it is, 1 unlit. */ dim: number }

type P3 = [number, number, number];
const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), q0 = new Quaternion(), e0 = new Euler();
const UP = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1);

/** Collects every shape of the cutaway into a single buffer. */
export class Builder {
  private cap: number; private capI: number;
  private pos: Float32Array; private nor: Float32Array; private col: Float32Array; private dat: Float32Array; private uvs: Float32Array; private idx: Uint32Array;
  n = 0; ni = 0;
  private stack: Matrix4[] = []; private depth = 0; private local = new Matrix4();
  private save(): Matrix4 { const s = (this.stack[this.depth++] ??= new Matrix4()); return s.copy(this.m); }
  private m = new Matrix4(); private nm = new Matrix3(); private plain = true; private zoom = 1;
  private part = 0; private floor = -1;
  /** Shades the bottom of each shape a little, the way light falls off toward the ground. */
  shade = 0.8;
  /** Roundness of curves: 1 is full, less is cheaper. */
  detail = 1;
  /** Boxes thinner than this get plain edges. */
  soft = 0.19;
  /** Details smaller than this are left out. */
  least = 0;
  constructor(readonly parts: Part[], room = 2000) {
    this.cap = room; this.capI = room * 3; const f = (k: number) => new Float32Array(room * k);
    this.pos = f(3); this.nor = f(3); this.col = f(4); this.dat = f(4); this.uvs = f(2); this.idx = new Uint32Array(this.capI);
  }

  private grow() {
    this.cap *= 2; const g = (a: Float32Array, k: number) => { const b = new Float32Array(this.cap * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.col = g(this.col, 4); this.dat = g(this.dat, 4); this.uvs = g(this.uvs, 2);
  }

  newPart(parent: Part | null, x = 0, y = 0, z = 0): Part {
    const node = new Object3D(); node.position.set(x, y, z); node.matrixAutoUpdate = true; parent?.node.add(node);
    const p: Part = { id: this.parts.length, node, glow: 1, hi: 0, fade: 0, dim: 0 }; this.parts.push(p); return p;
  }
  /** Everything built inside fn belongs to this part, in its own coordinates. */
  on(p: Part, floor: number, fn: () => void) {
    const zm = this.zoom, a = this.part, b = this.floor, m = this.save(), pl = this.plain;
    this.part = p.id; this.floor = floor; this.m.identity(); this.plain = true; this.zoom = 1; fn(); this.zoom = zm;
    this.part = a; this.floor = b; this.m.copy(m); this.depth--; this.plain = pl; if (!pl) this.nm.getNormalMatrix(m);
  }
  at(x: number, y: number, z: number, fn: () => void, ry = 0, s: number | P3 = 1, rx = 0, rz = 0) {
    const m = this.save(), pl = this.plain, zm = this.zoom; this.zoom *= typeof s === 'number' ? s : Math.max(...s);
    q0.setFromEuler(e0.set(rx, ry, rz)); v0.set(x, y, z); if (typeof s === 'number') v1.setScalar(s); else v1.set(...s);
    this.m.multiply(this.local.compose(v0, q0, v1)); this.nm.getNormalMatrix(this.m); this.plain = false; fn(); this.zoom = zm;
    this.m.copy(m); this.depth--; this.plain = pl; if (!pl) this.nm.getNormalMatrix(m);
  }

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, p: Paint, ao = 1, u = 0, w = 0): number {
    if (this.n >= this.cap) this.grow();
    const i = this.n++;
    if (!this.plain) {
      const e = this.m.elements, f = this.nm.elements;
      const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const A = f[0] * nx + f[3] * ny + f[6] * nz, B = f[1] * nx + f[4] * ny + f[7] * nz, C = f[2] * nx + f[5] * ny + f[8] * nz, l = Math.sqrt(A * A + B * B + C * C) || 1;
      x = X; y = Y; z = Z; nx = A / l; ny = B / l; nz = C / l;
    }
    const a = i * 3, b = i * 4;
    this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z; this.nor[a] = nx; this.nor[a + 1] = ny; this.nor[a + 2] = nz;
    this.col[b] = p.r; this.col[b + 1] = p.g; this.col[b + 2] = p.b; this.col[b + 3] = ao;
    this.dat[b] = this.part; this.dat[b + 1] = p.k; this.dat[b + 2] = p.e; this.dat[b + 3] = this.floor;
    this.uvs[i * 2] = u; this.uvs[i * 2 + 1] = w;
    return i;
  }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.capI) { this.capI *= 2; const g = new Uint32Array(this.capI); g.set(this.idx); this.idx = g; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }

  /** A box standing on y, centered on x and z, with softened edges. Pass bevel 0 for tiny pieces. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, p: Paint, bevel = 0.025) { if (Math.max(w, h, d) < this.least) return;
    { const mid = (w + h + d - Math.max(w, h, d) - Math.min(w, h, d)) * this.zoom; if (mid < this.soft || Math.min(w, h, d) * this.zoom < 0.026) bevel = 0; } // too small for a soft edge to show
    const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3), X = w / 2, Y = h / 2, Z = d / 2, cy = y + Y, lo = this.shade;
    // One vertex per corner and face; the bevel strips join them, so its shading runs smoothly round the edge.
    const id: number[] = [];
    for (let c = 0; c < 8; c++) {
      const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1, sz = c & 4 ? 1 : -1, ao = sy < 0 ? lo : 1;
      id.push(this.v(x + sx * X, cy + sy * (Y - b), z + sz * (Z - b), sx, 0, 0, p, ao, sz, sy), this.v(x + sx * (X - b), cy + sy * Y, z + sz * (Z - b), 0, sy, 0, p, ao, sx, sz), this.v(x + sx * (X - b), cy + sy * (Y - b), z + sz * Z, 0, 0, sz, p, ao, sx, sy));
    }
    const g = (c: number, f: number) => id[c * 3 + f];
    const face = (a: number, b2: number, c: number, e: number, f: number) => this.quad(g(a, f), g(b2, f), g(c, f), g(e, f));
    face(1, 3, 7, 5, 0); face(0, 4, 6, 2, 0); face(2, 6, 7, 3, 1); face(0, 1, 5, 4, 1); face(4, 5, 7, 6, 2); face(0, 2, 3, 1, 2);
    if (b <= 0) return;
    const strip = (a: number, c: number, f: number, k: number, flip: boolean) => { if (flip) this.quad(g(a, k), g(c, k), g(c, f), g(a, f)); else this.quad(g(a, f), g(c, f), g(c, k), g(a, k)); };
    strip(4, 6, 0, 2, true); strip(5, 7, 0, 2, false); strip(0, 2, 0, 2, false); strip(1, 3, 0, 2, true); // upright edges
    strip(2, 3, 1, 2, false); strip(6, 7, 1, 2, true); strip(0, 1, 1, 2, true); strip(4, 5, 1, 2, false); // edges along x
    strip(2, 6, 1, 0, true); strip(3, 7, 1, 0, false); strip(0, 4, 1, 0, false); strip(1, 5, 1, 0, true); // edges along z
    for (let c = 0; c < 8; c++) { const flip = ((c & 1) + ((c >> 1) & 1) + ((c >> 2) & 1)) % 2 === 1; if (flip) this.tri(g(c, 0), g(c, 1), g(c, 2)); else this.tri(g(c, 0), g(c, 2), g(c, 1)); }
  }

  /** Turns a profile of [radius, height] round the upright axis. Sharp corners stay sharp, gentle ones are smoothed. */
  lathe(x: number, y: number, z: number, prof: readonly (readonly [number, number])[], p: Paint, n = 14) {
    { let R = 0; for (const q of prof) if (q[0] > R) R = q[0]; n = Math.min(n, Math.max(5, Math.round((4.6 + R * this.zoom * 34) * this.detail))); }
    const N = prof.length, seg: [number, number][] = [];
    for (let i = 0; i < N - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; seg.push([dy / l, -dr / l]); }
    const y0 = prof[0][1], y1 = prof[N - 1][1], H = Math.abs(y1 - y0) || 1, lo = Math.min(y0, y1);
    const soft = (i: number) => i > 0 && i < N - 1 && seg[i - 1][0] * seg[i][0] + seg[i - 1][1] * seg[i][1] > 0.7;
    const nrm = (i: number, s: number): [number, number] => { if (!soft(i)) return seg[s]; const a = seg[i - 1][0] + seg[i][0], b = seg[i - 1][1] + seg[i][1], l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    for (let s = 0; s < N - 1; s++) {
      const A = nrm(s, s), B = nrm(s + 1, s), aoA = this.shade + (1 - this.shade) * ((prof[s][1] - lo) / H), aoB = this.shade + (1 - this.shade) * ((prof[s + 1][1] - lo) / H), base = this.n;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        this.v(x + sn * prof[s][0], y + prof[s][1], z + c * prof[s][0], sn * A[0], A[1], c * A[0], p, aoA, i / n, 0);
        this.v(x + sn * prof[s + 1][0], y + prof[s + 1][1], z + c * prof[s + 1][0], sn * B[0], B[1], c * B[0], p, aoB, i / n, 1);
      }
      for (let i = 0; i < n; i++) { const a = base + i * 2; if (prof[s][0] > 1e-4) this.tri(a, a + 2, a + 1); if (prof[s + 1][0] > 1e-4) this.tri(a + 1, a + 2, a + 3); }
    }
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, p: Paint, n = 14, bevel = 0.02) {
    if (Math.min(h, r0) * this.zoom < 0.05) bevel = 0; const b = Math.min(bevel, h * 0.3, r0 * 0.4, r1 * 0.4 || 0.001);
    this.lathe(x, y, z, b > 0.004 ? [[0, 0], [r0 - b, 0], [r0, b], [r1, h - b], [r1 - b, h], [0, h]] : [[0, 0], [r0, 0], [r1, h], [0, h]], p, n);
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, p: Paint, n = 12, from = 0, to = 1) { if (Math.max(rx, ry, rz) * 2 < this.least) return;
    n = Math.min(n, Math.max(5, Math.round((5 + Math.max(rx, ry, rz) * this.zoom * (p.k === K.Lamp ? 75 : 46)) * this.detail))); const k = Math.max(2, Math.round(n * 0.52 * (to - from))), prof: [number, number][] = [];
    for (let i = 0; i <= k; i++) { const a = (from + ((to - from) * i) / k) * Math.PI; prof.push([Math.max(0, Math.sin(a)), -Math.cos(a)]); }
    this.at(x, y, z, () => this.lathe(0, 0, 0, prof, p, n), 0, [rx, ry, rz]);
  }
  /** A round bar between two points, optionally tapered, with rounded ends. */
  rod(a: P3, b: P3, r: number, p: Paint, r2 = r, n = 8) { if (this.least > 0 && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < this.least) return;
    v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = v1.length() || 1e-3; v1.divideScalar(L);
    const q = q0.setFromUnitVectors(UP, v1), m = this.save(), pl = this.plain;
    this.m.multiply(this.local.compose(v2.set(a[0], a[1], a[2]), q, ONE)); this.nm.getNormalMatrix(this.m); this.plain = false;
    this.lathe(0, 0, 0, r * this.zoom < 0.03 ? [[r, 0], [r2, L]] : r * this.zoom < 0.05 ? [[0, -r * 0.5], [r, 0], [r2, L], [0, L + r2 * 0.5]] : [[0, -r * 0.7], [r * 0.7, -r * 0.45], [r, 0], [r2, L], [r2 * 0.7, L + r2 * 0.45], [0, L + r2 * 0.7]], p, n);
    this.m.copy(m); this.depth--; this.plain = pl; if (!pl) this.nm.getNormalMatrix(m);
  }
  /** A pipe through a list of points, with rounded corners. */
  tube(pts: P3[], r: number, p: Paint, turn = 0.2, n = 9) {
    const path: Vector3[] = [], V = pts.map((q) => new Vector3(...q));
    V.forEach((q, i) => {
      if (!i || i === V.length - 1) { path.push(q); return; }
      const a = V[i - 1].clone().sub(q), b = V[i + 1].clone().sub(q), t = Math.min(turn, a.length() * 0.45, b.length() * 0.45), s = q.clone().addScaledVector(a.normalize(), t), e = q.clone().addScaledVector(b.normalize(), t);
      for (let k = 0; k <= 4; k++) { const u = k / 4; path.push(s.clone().multiplyScalar((1 - u) ** 2).addScaledVector(q, 2 * u * (1 - u)).addScaledVector(e, u * u)); }
    });
    const T = new Vector3(), side = new Vector3(), up = new Vector3(), last = new Vector3(0, 0, 1), base = this.n; let run = 0;
    path.forEach((q, i) => {
      T.copy(path[Math.min(i + 1, path.length - 1)]).sub(path[Math.max(0, i - 1)]).normalize();
      side.crossVectors(last, T); if (side.lengthSq() < 1e-4) side.crossVectors(new Vector3(1, 0, 0), T); side.normalize(); up.crossVectors(T, side); last.copy(up);
      if (i) run += q.distanceTo(path[i - 1]);
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = side.x * c + up.x * s, ny = side.y * c + up.y * s, nz = side.z * c + up.z * s; this.v(q.x + nx * r, q.y + ny * r, q.z + nz * r, nx, ny, nz, p, 0.94 + ny * 0.06, k / n, run); }
    });
    for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k, b = a + n + 1; this.quad(a, a + 1, b + 1, b); }
  }
  /** A flat shape facing +z with thickness d. Points run anticlockwise and must be visible from the middle. */
  plate(x: number, y: number, z: number, pts: [number, number][], d: number, p: Paint) {
    const n = pts.length, F = this.v(x, y, z + d / 2, 0, 0, 1, p), B = this.v(x, y, z - d / 2, 0, 0, -1, p), a = this.n;
    for (const [u, w] of pts) { this.v(x + u, y + w, z + d / 2, 0, 0, 1, p); this.v(x + u, y + w, z - d / 2, 0, 0, -1, p, 0.85); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.tri(F, a + i * 2, a + j * 2); this.tri(B, a + j * 2 + 1, a + i * 2 + 1); }
    for (let i = 0; i < n; i++) {
      const A = pts[i], C = pts[(i + 1) % n], l = Math.hypot(C[0] - A[0], C[1] - A[1]) || 1, nx = (C[1] - A[1]) / l, ny = -(C[0] - A[0]) / l;
      const s = this.v(x + A[0], y + A[1], z + d / 2, nx, ny, 0, p); this.v(x + A[0], y + A[1], z - d / 2, nx, ny, 0, p, 0.85); this.v(x + C[0], y + C[1], z - d / 2, nx, ny, 0, p, 0.85); this.v(x + C[0], y + C[1], z + d / 2, nx, ny, 0, p);
      this.quad(s, s + 1, s + 2, s + 3);
    }
  }
  /** A ring facing +z. */
  torus(x: number, y: number, z: number, R: number, r: number, p: Paint, n = 20, m = 7, arc = 1) {
    n = Math.min(n, Math.max(6, Math.round((7 + R * this.zoom * 34) * this.detail))); m = Math.min(m, Math.max(4, Math.round(3 + r * this.zoom * 70))); const base = this.n;
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) { const a = (i / n) * Math.PI * 2 * arc, b = (k / m) * Math.PI * 2, c = Math.cos(b); this.v(x + Math.cos(a) * (R + r * c), y + Math.sin(a) * (R + r * c), z + Math.sin(b) * r, Math.cos(a) * c, Math.sin(a) * c, Math.sin(b), p, 1, i / n, k / m); }
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = base + i * (m + 1) + k, b = a + m + 1; this.quad(a, b, b + 1, a + 1); }
  }
  /** A flat picture facing +z. uv is [left, top, right, bottom] in the picture sheet, 0 to 1, top left origin. */
  card(x: number, y: number, z: number, w: number, h: number, p: Paint, uv: readonly [number, number, number, number] = [0, 0, 1, 1]) {
    const [l, t, r, b] = uv, X = w / 2, Y = h / 2;
    this.quad(this.v(x - X, y - Y, z, 0, 0, 1, p, 1, l, 1 - b), this.v(x + X, y - Y, z, 0, 0, 1, p, 1, r, 1 - b), this.v(x + X, y + Y, z, 0, 0, 1, p, 1, r, 1 - t), this.v(x - X, y + Y, z, 0, 0, 1, p, 1, l, 1 - t));
  }

  /** Moves everything built after this point to the front of the drawing order. Near things first means hidden walls are skipped cheaply. */
  drawFirst(from: number) { const a = this.idx.slice(from, this.ni), b = this.idx.slice(0, from); this.idx.set(a, 0); this.idx.set(b, a.length); }

  geometry(): BufferGeometry {
    const g = new BufferGeometry(), n = this.n;
    const bytes = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) bytes[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127);
    g.setAttribute('position', new BufferAttribute(this.pos.subarray(0, n * 3), 3));
    g.setAttribute('normal', new BufferAttribute(bytes, 4, true));
    g.setAttribute('aCol', new BufferAttribute(this.col.subarray(0, n * 4), 4));
    g.setAttribute('aData', new BufferAttribute(this.dat.subarray(0, n * 4), 4));
    g.setAttribute('uv', new BufferAttribute(this.uvs.subarray(0, n * 2), 2));
    g.setIndex(new BufferAttribute(this.idx.subarray(0, this.ni), 1));
    return g;
  }
}
