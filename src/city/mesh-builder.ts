import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Matrix3, Vector3, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';

/** What the building shader does with a surface. */
export const enum Surface { Solid = 0, Windows = 1, Light = 2 }

export interface Paint {
  color: string;
  surface?: Surface;
  /** Size of one window bay, width by height. */
  bay?: [number, number];
}

/**
 * Collects every building into one mesh. Each vertex remembers which computer it belongs to, so a single
 * draw call can show 42 buildings in 42 different states.
 */
/** Glazing bars are narrower than this. The wall between two windows is wider. */
const PANE_GAP = 0.15;
/** The largest stretch of glass that shares one lamp. */
const ROOM_WIDE = 2.7, ROOM_TALL = 4.2;

export class MeshBuilder {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  private host: number[] = []; private win: number[] = []; private rise: number[] = [];
  private idx: number[] = [];
  private start = 0; private ox = 0; private oy = 0; private oz = 0; private id = -1;
  readonly heights: number[] = [];
  /** Which part of the index belongs to each building, so one can be drawn on its own. */
  readonly slices: { start: number; count: number }[] = [];
  private from = 0;
  private c = new Color();

  begin(hostIndex: number, x: number, y: number, z: number) { this.start = this.pos.length / 3; this.ox = x; this.oy = y; this.oz = z; this.id = hostIndex; this.from = this.idx.length; }

  /** Finishes a building: records how high each vertex sits relative to the top. */
  end() {
    let top = 1;
    for (let i = this.start; i < this.pos.length / 3; i++) top = Math.max(top, this.pos[i * 3 + 1] - this.oy);
    for (let i = this.start; i < this.pos.length / 3; i++) this.rise[i] = (this.pos[i * 3 + 1] - this.oy) / top;
    this.heights[this.id] = top; this.slices[this.id] = { start: this.from, count: this.idx.length - this.from };
  }

  private quad(a: number[], b: number[], c: number[], d: number[], paint: Paint, uv: [number, number] = [0, 0]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.c.set(paint.color);
    const s = paint.surface ?? Surface.Solid;
    const put = (p: number[], u: number, v: number) => {
      this.pos.push(p[0] + this.ox, p[1] + this.oy, p[2] + this.oz); this.nor.push(nx, ny, nz);
      this.col.push(this.c.r, this.c.g, this.c.b); this.host.push(this.id); this.win.push(u, v, s); this.rise.push(0);
    };
    const at = this.pos.length / 3; put(a, 0, 0); put(b, uv[0], 0); put(c, uv[0], uv[1]); put(d, 0, uv[1]); this.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** A box standing on y, centered on x and z. The roof is always solid. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, paint: Paint, roof?: string) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const [bw, bh] = paint.bay ?? [1.15, 1.5];
    const nw = Math.max(1, Math.round(w / bw)), nd = Math.max(1, Math.round(d / bw)), nh = Math.max(1, Math.round(h / bh));
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], paint, [nw, nh]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], paint, [nw, nh]);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], paint, [nd, nh]);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], paint, [nd, nh]);
    const top: Paint = paint.surface === Surface.Light ? paint : { color: roof ?? paint.color };
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  }

  /** A block with windows, a parapet and a base course: the standard way to build a facade here. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, color: string, trim: string, bay?: [number, number]) {
    this.box(x, y, z, w, h, d, { color, surface: Surface.Windows, bay }, '#3d444d');
    this.box(x, y + h, z, w + 0.35, 0.42, d + 0.35, { color: trim }, '#343b44');
    this.box(x, y + h + 0.12, z, w - 0.5, 0.34, d - 0.5, { color: '#2c333b' });
  }

  cylinder(x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, paint: Paint, cap = true) {
    const [bw, bh] = paint.bay ?? [1.1, 1.5];
    const bays = Math.max(1, Math.round((2 * Math.PI * r0) / bw / n)), nh = Math.max(1, Math.round(h / bh));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const A = [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], B = [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0];
      const C = [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], D = [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1];
      this.quad(A, B, C, D, paint, [bays, nh]);
      if (cap && r1 > 0.01) this.quad(D, C, [x, y + h, z], [x, y + h, z], { color: paint.color, surface: paint.surface === Surface.Light ? Surface.Light : Surface.Solid });
    }
  }

  /** A pitched roof. The ridge runs along x. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, color: string, side = color) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, z], [x0, y + h, z], { color });
    this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, z], [x1, y + h, z], { color });
    this.quad([x1, y, z1], [x1, y, z0], [x1, y + h, z], [x1, y + h, z], { color: side });
    this.quad([x0, y, z0], [x0, y, z1], [x0, y + h, z], [x0, y + h, z], { color: side });
  }

  /** One tooth of a factory roof: a sloped back and an upright glass face toward +z. */
  tooth(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z1], { color, surface: Surface.Windows, bay: [1, h] }, [Math.round(w / 1.1), 1]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, z1], [x1, y + h, z1], { color });
    this.quad([x1, y, z1], [x1, y, z0], [x1, y + h, z1], [x1, y + h, z1], { color });
    this.quad([x0, y, z0], [x0, y, z1], [x0, y + h, z1], [x0, y + h, z1], { color });
  }

  /** Adds a model made in Blender. Material names say what each surface is: Window, Light, or a wall. */
  model(root: Object3D, turnBy = 0, recolor?: { main: string; trim: string }) {
    root.rotation.y = turnBy; root.updateMatrixWorld(true);
    root.traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh) return;
      const mat = mesh.material as MeshStandardMaterial;
      const g = mesh.geometry, index = g.index, v = new Vector3(), k = new Vector3(), turn = new Matrix3().getNormalMatrix(mesh.matrixWorld);
      const tone = recolor && mat.name === 'Wall_main' ? this.c.set(recolor.main) : recolor && mat.name === 'Wall_trim' ? this.c.set(recolor.trim) : mat.color;
      const s = mat.name.startsWith('Window') ? Surface.Windows : mat.name.startsWith('Light') ? Surface.Light : Surface.Solid;
      const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
      const at = this.pos.length / 3; for (let c = 0; c < (index?.count ?? p.count); c++) this.idx.push(at + (index ? index.getX(c) : c));
      for (let i = 0; i < p.count; i++) { // packed models store positions as small integers, so read them through the matrix
        v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); k.fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
        this.pos.push(v.x + this.ox, v.y + this.oy, v.z + this.oz); this.nor.push(k.x, k.y, k.z);
        this.col.push(tone.r, tone.g, tone.b); this.host.push(this.id); this.rise.push(0);
        this.win.push(uv ? uv.getX(i) : 0.35, uv ? 1000 - uv.getY(i) : 0.5, s);
      }
      if (s === Surface.Windows && uv) this.joinPanes(at, p.count);
    });
  }

  /** Panes that belong to one window share one lamp. Otherwise every little pane is lit or dark on its own, and a tall window looks broken. */
  private joinPanes(from: number, count: number) {
    interface Pane { of: number; lo: number[]; hi: number[]; n: number[]; box: { lo: number[]; hi: number[] }; all: number[] }
    const panes = new Map<number, Pane>(), list: Pane[] = [];
    for (let i = from; i < from + count; i++) {
      const key = Math.floor(this.win[i * 3]) + Math.floor(this.win[i * 3 + 1]) * 64, at = this.pos.slice(i * 3, i * 3 + 3); let q = panes.get(key);
      if (!q) { q = { of: list.length, lo: [...at], hi: [...at], n: this.nor.slice(i * 3, i * 3 + 3), box: { lo: [], hi: [] }, all: [] }; panes.set(key, q); list.push(q); }
      q.all.push(i); for (let k = 0; k < 3; k++) { q.lo[k] = Math.min(q.lo[k], at[k]); q.hi[k] = Math.max(q.hi[k], at[k]); }
    }
    for (const q of list) q.box = { lo: [...q.lo], hi: [...q.hi] };
    const root = (q: Pane): Pane => { while (list[q.of] !== q) q = list[q.of]; return q; };
    const order = [...list].sort((a, b) => a.lo[1] - b.lo[1] || a.lo[0] - b.lo[0] || a.lo[2] - b.lo[2]);
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
      const a = order[i], b = order[j]; if (b.lo[1] - a.hi[1] > PANE_GAP) break;
      if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.7 || [0, 2].some((k) => Math.max(a.lo[k], b.lo[k]) - Math.min(a.hi[k], b.hi[k]) > PANE_GAP)) continue;
      const p = root(a), q = root(b); if (p === q) continue;
      const lo = p.box.lo.map((v, k) => Math.min(v, q.box.lo[k])), hi = p.box.hi.map((v, k) => Math.max(v, q.box.hi[k]));
      if (Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) > ROOM_WIDE || hi[1] - lo[1] > ROOM_TALL) continue; // a whole glass front is several rooms
      q.of = p.of; p.box = { lo, hi };
    }
    for (const q of list) { const first = root(q).all[0]; if (q.all[0] !== first) for (const i of q.all) { this.win[i * 3] = this.win[first * 3]; this.win[i * 3 + 1] = this.win[first * 3 + 1]; } }
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    // Over a million corners, so everything but position is stored in as few bytes as it needs.
    const n = this.pos.length / 3, nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), win = new Float32Array(n * 2), meta = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); col[i * 4 + k] = Math.round(Math.min(1, this.col[i * 3 + k]) * 65535); }
      win[i * 2] = this.win[i * 3]; win[i * 2 + 1] = this.win[i * 3 + 1];
      meta.set([this.host[i], this.win[i * 3 + 2], Math.round(Math.max(0, Math.min(1, this.rise[i])) * 255)], i * 4);
    }
    g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('aCol', new BufferAttribute(col, 4, true));
    g.setAttribute('aWin', new BufferAttribute(win, 2)); g.setAttribute('aMeta', new BufferAttribute(meta, 4));
    g.setIndex(new BufferAttribute(new Uint32Array(this.idx), 1));
    this.idx = []; this.pos = []; this.nor = []; this.col = []; this.win = []; this.host = []; this.rise = [];
    return g;
  }
}
