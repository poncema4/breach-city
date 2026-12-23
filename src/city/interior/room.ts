import type { Inside } from '../../content/types';
import { rng } from '../rng';
import { plateUV } from './art';
import { K, paint, type Paint, type Part } from './geo';
import { BACK, BASE, CLEAR, floorY, FRONT, hash, IN_BACK, IN_L, IN_R, ITEMS_L, ITEMS_R, LIFT, OPEN_Z, SLAB, STOREY, topOf, W, WALL, type LiveInside, type Slot } from './plan';
import { AMBER, BLACK, BRASS, CREAM, CREAMM, DARK, DTEAL, fabric, GREY, INK, IRON, Kit, LAMP, LEAFA, LEAFB, NAVY, OAK, OCHRE, pick, PICTURE, RED, SHEET, SOIL, STEEL, TEAL, TERRA, WALNUT, WALNUTV } from './props';

/** The building around the clickable things: walls, floors, lift, furniture, roof, and the front that folds away. */

interface Theme { wall: Paint; low: Paint; trim: Paint; rail: Paint; floor: Paint; rug: 'rugRed' | 'rugTeal' | 'rugNavy' | 'runner' | null; lamp: 'globe' | 'dome' | 'cage' | 'lantern'; shade: Paint; ceiling: Paint; beams: boolean; panel: boolean }
const wall = (hex: string, e: number) => paint(hex, K.Wall, e), ground = (hex: string, e: number) => paint(hex, K.Floor, e);
const GILT = paint('#a87c42', K.Metal);
const THEMES: Record<string, Theme> = {
  lobby: { wall: wall('#dcc89f', 1), low: WALNUT, trim: CREAM, rail: GILT, floor: ground('#e6d9ba', 2), rug: 'rugRed', lamp: 'globe', shade: BRASS, ceiling: CREAMM, beams: false, panel: true },
  office: { wall: wall('#4d827c', 2), low: CREAM, trim: CREAM, rail: CREAM, floor: ground('#a36c39', 0), rug: 'rugNavy', lamp: 'dome', shade: BRASS, ceiling: CREAMM, beams: false, panel: true },
  library: { wall: wall('#274560', 2), low: WALNUT, trim: WALNUT, rail: GILT, floor: ground('#8a5630', 1), rug: 'rugRed', lamp: 'dome', shade: TEAL, ceiling: paint('#c9b48c'), beams: true, panel: true },
  studio: { wall: wall('#b4694a', 0), low: DTEAL, trim: CREAM, rail: CREAM, floor: ground('#c1915a', 0), rug: 'rugTeal', lamp: 'lantern', shade: BRASS, ceiling: CREAMM, beams: true, panel: true },
  engine: { wall: wall('#9c5f48', 3), low: paint('#41605e', K.Gloss), trim: IRON, rail: GILT, floor: ground('#8d8370', 3), rug: null, lamp: 'cage', shade: RED, ceiling: paint('#a8926c'), beams: true, panel: false },
  garden: { wall: wall('#93a585', 1), low: CREAM, trim: CREAM, rail: GILT, floor: ground('#97643a', 1), rug: 'runner', lamp: 'globe', shade: BRASS, ceiling: CREAMM, beams: false, panel: true },
};
const LIKES: Partial<Record<string, string[]>> = { pipe: ['engine'], program: ['engine', 'studio'], robot: ['studio'], door: ['lobby'], person: ['office', 'lobby'], mail: ['lobby', 'garden'], vault: ['library'], key: ['library'], files: ['library', 'garden'], screen: ['office', 'studio'], camera: ['studio', 'garden'] };
/** The look follows what is on the floor, and no two floors share one. */
export function themes(inside: Inside): string[] {
  const used = new Set<string>(), all = Object.keys(THEMES), r = rng(hash(inside.host) + 3);
  return inside.floors.map((f) => {
    const score = new Map(all.map((t) => [t, r() * 0.5])); for (const it of f.items) (LIKES[it.kind] ?? []).forEach((t, i) => score.set(t, score.get(t)! + 1 - i * 0.4));
    const best = all.filter((t) => !used.has(t)).sort((a, b) => score.get(b)! - score.get(a)!)[0]; used.add(best); return best;
  });
}

export interface Room {
  shell: Part; roof: Part; slabs: Part[]; hung: { part: Part; floor: number }[]; dress: Part[][]; leaves: { a: Part; b: Part; side: number }[]; facade: Part; lift: Part; car: Part;
  lamps: { floor: number; x: number; y: number; z: number; power: number }[];
  extras: { floor: number; x: number; z: number; hx: number; hz: number }[];
}
const FRONTS: [string, string, string][] = [['#a2634c', '#e0cfae', '#2f6d6a'], ['#c2a882', '#eadfc6', '#8d3c2d'], ['#5f7f88', '#dfd6c2', '#a8522f'], ['#3f5f72', '#e2d5b8', '#cf943b'], ['#cdb58e', '#f0e6cf', '#22405a'], ['#7f5a52', '#d8c6a4', '#2f6d6a']];

export function buildRoom(k: Kit, root: Part, inside: LiveInside, slots: Slot[], tint?: string): Room {
  const b = k.b, n = inside.floors.length, seed = hash(inside.host), look = themes({ host: inside.host, floors: inside.floors.map((fl, f) => ({ ...fl, items: slots.filter((s) => s.floor === f).map((s) => ({ kind: s.home, name: '', about: '' })) })) }).map((t) => THEMES[t]), top = topOf(n);
  const [frontHex, trimHex, accentHex] = FRONTS[seed % FRONTS.length], stone = paint(tint ?? frontHex, K.Wall, 3), trim = paint(trimHex), accent = paint(accentHex, K.Gloss);
  let r = rng(seed + 1);
  const lamps: Room['lamps'] = [], extras: Room['extras'] = [];

  // ------------------------------------------------------------ base and forecourt
  const base = b.newPart(root);
  b.on(base, -1, () => {
    b.box(0, 0, (FRONT + BACK) / 2, W, BASE - 0.02, FRONT - BACK, paint('#a3947a'), 0.05); b.box(0, 0, (FRONT + BACK) / 2, W + 0.02, 0.12, FRONT - BACK + 0.02, paint('#6f6557'), 0.03);
    const z0 = OPEN_Z + 0.05, z1 = FRONT - 0.1, pave = ground('#b7a789', 3), v = (x: number, z: number) => b.v(x, BASE + 0.004, z, 0, 1, 0, pave); b.quad(v(-W / 2 + 0.1, z1), v(W / 2 - 0.1, z1), v(W / 2 - 0.1, z0), v(-W / 2 + 0.1, z0));
    for (let i = 0; i < 2; i++) b.box(0, 0, FRONT - 0.16 - i * 0.24, 3.0 - i * 0.24, 0.16 + i * 0.15, 0.32, paint('#c9baa0'), 0.03);
    b.box(0, BASE, 2.5, 1.7, 0.016, 2.3, fabric('#7c2f26'), 0.004); for (const x of [-0.78, 0.78]) b.box(x, BASE + 0.014, 2.5, 0.06, 0.006, 2.3, fabric('#d8b27a'), 0);
    for (const x of [-1, 1]) {
      b.box(x * 3.7, BASE, 3.5, 2.2, 0.42, 0.72, trim, 0.04); b.box(x * 3.7, BASE + 0.4, 3.5, 2.04, 0.04, 0.56, SOIL, 0);
      for (let i = 0; i < 9; i++) { const u = x * 3.7 - 0.88 + i * 0.22; b.ball(u, BASE + 0.55 + (i % 2) * 0.05, 3.5 + ((i * 7) % 3 - 1) * 0.09, 0.2, 0.2 + (i % 3) * 0.03, 0.2, i % 3 ? LEAFB : LEAFA, 8); if (i % 2) b.ball(u + 0.05, BASE + 0.74, 3.62, 0.05, 0.05, 0.05, fabric(i % 4 === 1 ? '#e8b75c' : '#d9694a'), 6); }
      b.lathe(x * 1.95, BASE, 3.5, [[0, 0], [0.15, 0], [0.16, 0.05], [0.09, 0.1], [0.08, 0.34], [0.13, 0.38], [0, 0.4]], IRON, 14); b.cyl(x * 1.95, BASE + 0.39, 3.5, 0.095, 0.095, 0.19, paint('#ffc583', K.Lamp, 1.7), 14); b.lathe(x * 1.95, BASE + 0.58, 3.5, [[0.16, 0], [0.13, 0.05], [0.03, 0.1], [0, 0.13]], BRASS, 14);
    }
  });
  for (const x of [-1, 1]) { k.halo(base, -1, x * 1.95, BASE + 0.48, 3.55, 0.6, '#ffad5c', 0.5); k.pool(base, -1, x * 1.95, BASE + 0.03, 3.4, 3.4, 2.2, '#ff9f4a', 1, 2); }
  k.pool(base, -1, 0, 0.05, FRONT + 0.6, W * 1.5, 6, '#ff9a48', 1, 2); k.pool(base, -1, 0, BASE + 0.03, OPEN_Z + 1.1, W * 1.15, 3.6, '#ffa04c', 1, 2);

  // ------------------------------------------------------------ back and side walls
  const shell = b.newPart(root, 0, BASE, 0), H = top - BASE;
  b.on(shell, -1, () => {
    b.box(0, 0, BACK + WALL / 2 - 0.004, W, H, WALL - 0.008, stone, 0.03); for (const x of [-1, 1]) b.box(x * (W / 2 - WALL / 2 + 0.002), 0, (BACK + OPEN_Z) / 2, WALL - 0.006, H, OPEN_Z - BACK, stone, 0.02);
    for (const x of [-1, 1]) { b.box(x * (W / 2 - WALL / 2), 0, OPEN_Z - 0.03, WALL + 0.05, H, 0.1, trim, 0.025); for (let f = 0; f < n; f++) for (let i = 0; i < 2; i++) { const z = -2.8 + i * 2.1, y = f * STOREY + 1; b.at(x * W / 2, y, z, () => { b.box(0, -0.06, 0, 1.16, 1.62, 0.07, trim, 0.02); b.card(0, 0.75, 0.045, 0.92, 1.38, paint('#ffffff', K.Pane, (seed + f * 5 + i * 3) % 16)); b.box(0, 0, 0.04, 0.05, 1.5, 0.03, trim, 0); b.box(0, 0.8, 0.04, 1, 0.05, 0.03, trim, 0); b.box(0, -0.14, 0.05, 1.3, 0.08, 0.2, trim, 0.02); }, (x * Math.PI) / 2); } }
  });

  // ------------------------------------------------------------ wall finishes, one look per floor
  const windowAt = (f: number, x: number, w: number) => { // evening city outside
    const t = look[f], y = floorY(f) - BASE + 1.0, h = 1.42, z = IN_BACK; b.on(shell, f, () => {
      b.box(x, y - 0.09, z + 0.05, w + 0.26, 0.1, 0.24, t.trim, 0.02); b.box(x, y, z + 0.03, w + 0.18, h + 0.1, 0.07, t.trim, 0.02); b.card(x, y + h / 2, z + 0.067, w, h, paint('#ffffff', K.Sky), [0, 0, 1, 1]); for (const u of [-w / 4, 0, w / 4]) b.box(x + u, y, z + 0.08, u ? 0.028 : 0.05, h, 0.03, t.trim, 0.006); for (const q of [0.36, 0.72]) b.box(x, y + h * q, z + 0.08, w, 0.03, 0.03, t.trim, 0.006); b.box(x, y + h + 0.06, z + 0.06, w + 0.32, 0.11, 0.18, t.trim, 0.025);
      const c = fabric(pick(r, ['#8d3c2d', '#c39a55', '#2c6562', '#ddcfae'])); b.rod([x - w / 2 - 0.24, y + h + 0.03, z + 0.2], [x + w / 2 + 0.24, y + h + 0.03, z + 0.2], 0.02, BRASS, 0.02, 6); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.at(x + s * (w / 2 + 0.17 - i * 0.075), y - 0.14, z + 0.19 + (i % 2) * 0.03, () => b.box(0, 0, 0, 0.085, h + 0.16, 0.06, c, 0.028));
    });
  };
  for (let f = 0; f < n; f++) {
    const t = look[f], y = floorY(f) - BASE, L = IN_R - IN_L, D = OPEN_Z - IN_BACK, low = 0.92;
    b.on(shell, f, () => {
      b.card(0, y + CLEAR / 2, IN_BACK, L, CLEAR + 0.02, t.wall); b.at(IN_L, y + CLEAR / 2, (IN_BACK + OPEN_Z) / 2, () => b.card(0, 0, 0, D, CLEAR + 0.02, t.wall), Math.PI / 2); b.at(IN_R, y + CLEAR / 2, (IN_BACK + OPEN_Z) / 2, () => b.card(0, 0, 0, D, CLEAR + 0.02, t.wall), -Math.PI / 2);
      const run = (len: number, bays: number) => { // panelling, skirting and rails along one wall
        if (t.panel) { b.box(0, 0, 0.02, len, low, 0.04, t.low, 0); const w = len / bays; for (let i = 0; i < bays; i++) { const x = -len / 2 + w * (i + 0.5); b.box(x, 0.24, 0.045, w - 0.2, low - 0.36, 0.03, t.low, 0.012); b.box(x, 0.31, 0.057, w - 0.36, low - 0.5, 0.03, t.low, 0); } } else { b.box(0, 0, 0.012, len, low, 0.025, t.low, 0); }
        b.box(0, low, 0.035, len, 0.055, 0.075, t.rail, 0.016); b.box(0, 0, 0.04, len, 0.15, 0.09, t.panel ? t.low : t.trim, 0.02); b.box(0, CLEAR - 0.12, 0.05, len, 0.12, 0.11, t.trim, 0.03); b.box(0, CLEAR - 0.34, 0.02, len, 0.03, 0.045, t.rail, 0.01);
      };
      b.at(0, y, IN_BACK, () => run(L, 12)); b.at(IN_L, y, (IN_BACK + OPEN_Z) / 2, () => run(D, 5), Math.PI / 2); b.at(IN_R, y, (IN_BACK + OPEN_Z) / 2, () => run(D, 5), -Math.PI / 2);
      b.at(IN_L, y + 1.62, -0.75, () => k.picture(0, 0, 0.04, 0.95, 0.72, pick(r, ['harbor', 'wave', 'plan', 'world']), pick(r, [BRASS, WALNUT])), Math.PI / 2);
    });
  }

  // ------------------------------------------------------------ floors
  const slabs: Part[] = [], hung: Room['hung'] = [], dress: Part[][] = [], xL = LIFT.x + LIFT.half, zL = LIFT.z + LIFT.half;
  for (let f = 0; f < n; f++) {
    r = rng(seed + 11 + f * 37); // its own dice, so a change on one floor leaves the others alone
    const t = look[f], slab = b.newPart(root, 0, floorY(f), 0); slabs.push(slab);
    b.on(slab, f, () => {
      const flat = (x0: number, x1: number, z0: number, z1: number) => { const v = (x: number, z: number) => b.v(x, 0.002, z, 0, 1, 0, t.floor); b.quad(v(x0, z1), v(x1, z1), v(x1, z0), v(x0, z0)); }; flat(xL, IN_R, IN_BACK, OPEN_Z); flat(IN_L, xL, zL, OPEN_Z);
      b.box((xL + IN_R) / 2, -SLAB, (IN_BACK + OPEN_Z) / 2, IN_R - xL, SLAB, OPEN_Z - IN_BACK, f ? look[f - 1].ceiling : CREAMM, 0); b.box((IN_L + xL) / 2, -SLAB, (zL + OPEN_Z) / 2, xL - IN_L, SLAB, OPEN_Z - zL, f ? look[f - 1].ceiling : CREAMM, 0);
    });
    if (f && look[f - 1].beams) b.on(slab, f - 1, () => { for (let i = 0; i < 6; i++) b.box(xL + 0.5 + i * 1.95, -SLAB - 0.15, (IN_BACK + OPEN_Z) / 2, 0.17, 0.17, OPEN_Z - IN_BACK - 0.1, WALNUTV, 0.02); });
    b.on(slab, -1, () => { // the cut edge, finished like a picture frame, with the floor's name
      b.box(0, -SLAB, OPEN_Z + 0.03, W - 0.02, SLAB, 0.09, trim, 0.03); b.box(0, -0.055, OPEN_Z + 0.06, W, 0.06, 0.1, BRASS, 0.018); b.box(0, -SLAB - 0.02, OPEN_Z + 0.05, W, 0.06, 0.08, WALNUT, 0.018);
    });
    b.on(f ? slab : base, -1, () => { if (!f) { b.box(-4.6, 0.02, FRONT + 0.03, 2.5, 0.41, 0.06, BRASS, 0.018); b.card(-4.6, 0.225, FRONT + 0.0625, 2.4, 0.35, paint('#ffffff', K.Plate), plateUV(0)); return; } b.box(-4.9, -0.44, OPEN_Z + 0.12, 2.3, 0.54, 0.045, BRASS, 0.018); b.card(-4.9, -0.17, OPEN_Z + 0.1445, 2.2, 0.46, paint('#ffffff', K.Plate), plateUV(f)); });

    // ---------- furniture that is not clickable
    const mine = slots.filter((s) => s.floor === f), parts = [0, 1, 2].map(() => b.newPart(slab)), at = (x: number) => parts[x < -1.4 ? 0 : x < 2.4 ? 1 : 2]; dress.push(parts);
    const boxes = mine.map((s) => ({ x: s.x, z: s.z, hx: s.hx, hz: s.hz }));
    const put = (x: number, z: number, hx: number, hz: number, fn: () => void, shadow = true) => { boxes.push({ x, z, hx, hz }); if (shadow) extras.push({ floor: f, x, z, hx, hz }); b.on(at(x), f, () => b.at(x, 0, z, fn)); };
    const clear = (x: number, z: number, hx: number, hz: number) => x - hx > IN_L + 0.05 && x + hx < IN_R - 0.05 && z + hz < OPEN_Z - 0.1 && boxes.every((q) => Math.abs(q.x - x) > q.hx + hx + 0.04 || Math.abs(q.z - z) > q.hz + hz + 0.04) && mine.every((q) => q.z > z || Math.abs(q.x - x) > q.hx * 0.9 + hx); // and never in front of something clickable

    // Along the back wall, between the clickable things.
    let from = ITEMS_L; const gaps: [number, number][] = []; for (const s of mine.filter((q) => q.wall)) { if (s.x - s.hx - from > 0.4) gaps.push([from, s.x - s.hx - 0.08]); from = s.x + s.hx + 0.08; } if (ITEMS_R - from > 0.4) gaps.push([from, ITEMS_R]);
    let windows = 0; const used = new Set<number>(); const zB = IN_BACK + 0.09;
    for (const [g0, g1] of gaps) {
      let x = g0; while (g1 - x > 0.42) {
        const left = g1 - x, opts = ([[1.75, 0], [1.3, 1], [1.45, 2], [1.0, 3], [0.7, 4], [0.62, 5], [0.95, 6], [0.5, 7], [1.5, 8]] as const).filter(([w, id]) => w <= left && (id === 0 ? windows < 2 : !used.has(id))), wantWindow = !windows && left >= 1.75, [w, id] = wantWindow ? ([1.75, 0] as const) : opts.length ? pick(r, opts) : ([Math.min(left, 0.6), 9] as const); used.add(id);
        const c = x + Math.min(w, left) / 2, y0 = floorY(f) - BASE; x += w + 0.06;
        if (id === 0) { windows++; windowAt(f, c, 1.2); put(c, zB + 0.12, 0.6, 0.12, () => { for (let i = 0; i < 9; i++) b.box(-0.48 + i * 0.12, 0.08, 0, 0.095, 0.62, 0.13, CREAM, 0.035); b.box(0, 0.13, 0, 1.06, 0.05, 0.08, CREAM, 0.015); b.rod([0.56, 0, 0], [0.56, 0.24, 0], 0.022, BRASS); }); }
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
    if (t.rug) { const free = mine.filter((s) => !s.wall), cx = free.length ? free[Math.floor(free.length / 2)].x : (ITEMS_L + ITEMS_R) / 2, w = 4.3, x = Math.max(ITEMS_L + w / 2, Math.min(ITEMS_R - w / 2, cx)), rug = t.rug; b.on(parts[1], f, () => b.at(x, 0.014, -0.75, () => { b.box(0, -0.014, 0, w + 0.03, 0.012, 2.18, paint('#d8b27a', K.Cloth), 0); b.at(0, 0.0, 0, () => b.card(0, 0, 0, w, 2.15, PICTURE, ({ rugRed: [0.002, 0.002, 0.498, 0.248], rugTeal: [0.502, 0.002, 0.998, 0.248], rugNavy: [0.002, 0.252, 0.498, 0.498], runner: [0.502, 0.252, 0.998, 0.373] } as const)[rug]), 0, 1, -Math.PI / 2); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) b.box(s * (w / 2 + 0.05), -0.012, -1.03 + i * 0.098, 0.08, 0.01, 0.03, SHEET, 0); })); }
    const small: [number, number, () => void][] = [
      [0.24, 0.22, () => k.plant(0, 0, r)],
      [0.27, 0.27, () => { const c = pick(r, ['#8d3c2d', '#2c6562', '#33506a']); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.rod([Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17], [Math.sin(a) * 0.2, 0.0, Math.cos(a) * 0.2], 0.02, WALNUTV, 0.016, 6); } b.cyl(0, 0.2, 0, 0.25, 0.26, 0.17, fabric(c), 20, 0.05); b.at(0, 0.27, 0, () => b.torus(0, 0, 0, 0.262, 0.011, fabric('#d8b27a'), 22, 4), 0, 1, Math.PI / 2); }],
      [0.22, 0.22, () => { b.cyl(0, 0, 0, 0.16, 0.16, 0.02, BRASS, 16); b.rod([0, 0.02, 0], [0, 0.5, 0], 0.018, BRASS); b.cyl(0, 0.5, 0, 0.22, 0.22, 0.03, WALNUT, 20, 0.01); b.lathe(0, 0.53, 0, [[0, 0], [0.05, 0], [0.075, 0.07], [0.035, 0.16], [0.045, 0.19], [0, 0.15]], TEAL, 12); for (let i = 0; i < 6; i++) { b.rod([0, 0.7, 0], [Math.sin(i * 1.1) * 0.1, 0.86 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1], 0.007, LEAFA, 0.007, 4); b.ball(Math.sin(i * 1.1) * 0.1, 0.89 + (i % 2) * 0.05, Math.cos(i * 1.1) * 0.1, 0.045, 0.045, 0.045, fabric(i % 2 ? '#d9694a' : '#f0d6a2'), 7); } }],
      [0.16, 0.16, () => { b.lathe(0, 0, 0, [[0, 0.02], [0.12, 0.02], [0.12, 0], [0.16, 0.36], [0.145, 0.36], [0.11, 0.04], [0, 0.04]], BRASS, 16); b.ball(0.02, 0.32, 0, 0.09, 0.07, 0.08, SHEET, 6); }],
      [0.2, 0.2, () => { b.at(0, 0, 0, () => { for (let i = 0; i < 5; i++) b.at(0, i * 0.055, 0, () => b.box(0, 0, 0, 0.36, 0.05, 0.27, fabric(['#8d3c2d', '#2c6562', '#c39a55', '#27435c', '#ddcfae'][i]), 0.01), i * 0.37); }); }],
    ];
    const first = Math.floor(r() * small.length); let placed = 0; for (let i = 0; i < 40 && placed < 4; i++) { const [hx, hz, fn] = small[(placed + first) % small.length], x = IN_L + 0.4 + r() * (IN_R - IN_L - 0.8), z = -2.2 + r() * 2.8; if (clear(x, z, hx + 0.12, hz + 0.1)) { put(x, z, hx, hz, fn); placed++; } }

    // Hanging lamps go between the items, never over them.
    const m = mine.length, spots = Array.from({ length: Math.max(0, m - 1) }, (_, i) => (mine[i].x + mine[i].hx + mine[i + 1].x - mine[i + 1].hx) / 2), xs = [IN_L + 0.95, ...(spots.length > 2 ? [spots[0], spots[spots.length >> 1], spots[spots.length - 1]].filter((q, i, a) => a.indexOf(q) === i) : spots)];
    if (xs.length < 4) xs.push(IN_R - 0.55);
    xs.slice(0, 4).forEach((x, i) => {
      const y = 2.27, z = i % 2 ? -0.9 : -0.55, hang = b.newPart(slab, x, CLEAR, z), dy = y - CLEAR; hung.push({ part: hang, floor: f }); lamps.push({ floor: f, x, y: floorY(f) + y - 0.03, z, power: i ? 1 : 0.72 }); b.on(hang, f, () => {
        b.lathe(0, -0.05, 0, [[0.05, 0], [0.09, 0.03], [0.09, 0.05]], BRASS, 12); b.rod([0, -0.03, 0], [0, dy + 0.2, 0], 0.009, IRON, 0.009, 4);
        if (t.lamp === 'globe') { b.cyl(0, dy + 0.13, 0, 0.055, 0.04, 0.09, BRASS, 12); b.ball(0, dy, 0, 0.15, 0.15, 0.15, LAMP, 16); }
        else if (t.lamp === 'dome') { b.lathe(0, dy, 0, [[0.27, -0.02], [0.255, 0.05], [0.17, 0.14], [0.06, 0.18], [0.04, 0.26], [0, 0.27]], t.shade, 20); b.lathe(0, dy, 0, [[0.262, -0.02], [0.24, 0.045], [0, 0.12]], paint('#ffd9a0', K.Lamp, 0.8), 18); b.ball(0, dy + 0.005, 0, 0.075, 0.075, 0.075, LAMP, 12); }
        else if (t.lamp === 'cage') { b.lathe(0, dy + 0.1, 0, [[0.2, 0], [0.1, 0.09], [0.05, 0.12], [0.04, 0.2], [0, 0.2]], t.shade, 16); b.ball(0, dy + 0.01, 0, 0.08, 0.1, 0.08, LAMP, 12); for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2; b.rod([Math.sin(a) * 0.12, dy + 0.11, Math.cos(a) * 0.12], [Math.sin(a) * 0.09, dy - 0.12, Math.cos(a) * 0.09], 0.008, IRON, 0.008, 4); } b.at(0, dy - 0.12, 0, () => b.torus(0, 0, 0, 0.09, 0.01, IRON, 12, 4), 0, 1, Math.PI / 2); }
        else { for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2 + 0.78; b.rod([Math.sin(a) * 0.14, dy - 0.15, Math.cos(a) * 0.14], [Math.sin(a) * 0.14, dy + 0.13, Math.cos(a) * 0.14], 0.012, BRASS, 0.012, 4); } b.box(0, dy - 0.17, 0, 0.24, 0.03, 0.24, BRASS, 0.008); b.lathe(0, dy + 0.12, 0, [[0.18, 0], [0.05, 0.1], [0, 0.12]], BRASS, 4); b.cyl(0, dy - 0.14, 0, 0.075, 0.075, 0.2, LAMP, 12); }
      }); k.halo(hang, f, 0, dy, 0.02, 0.85, '#ffac5e', 0.55); const o = x * 3; k.anim((q) => { hang.node.rotation.z = Math.sin(q.t * 0.7 + o) * 0.012; });
    });
  }

  // ------------------------------------------------------------ lift
  const lift = b.newPart(root, 0, BASE, 0), h = LIFT.half; b.on(lift, -2, () => {
    for (const x of [-h, h]) for (const z of [-h, h]) b.box(LIFT.x + x * 0.97, 0, LIFT.z + z * 0.97, 0.07, H - 0.02, 0.07, BRASS, 0.015);
    for (let f = 0; f < n; f++) { const y = f * STOREY; for (const q of [2.35, CLEAR - 0.04]) { b.box(LIFT.x, y + q, LIFT.z + h * 0.97, h * 2, 0.06, 0.06, BRASS, 0.012); b.box(LIFT.x + h * 0.97, y + q, LIFT.z, 0.06, 0.06, h * 2, BRASS, 0.012); } for (let i = 0; i < 6; i++) { const z = LIFT.z - h + 0.2 + i * 0.25; b.rod([LIFT.x + h * 0.97, y + 0.05, z], [LIFT.x + h * 0.97, y + 2.35, z], 0.013, IRON, 0.013, 4); } for (let i = 0; i < 7; i++) b.rod([LIFT.x - h + 0.14 + i * 0.22, y + 2.41, LIFT.z + h * 0.97], [LIFT.x - h + 0.14 + i * 0.22, y + CLEAR - 0.04, LIFT.z + h * 0.97], 0.012, BRASS, 0.012, 4); b.at(LIFT.x, y + 2.6, LIFT.z + h + 0.02, () => { b.plate(0, -0.11, 0, Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * Math.PI) * 0.26, Math.sin((i / 10) * Math.PI) * 0.26] as [number, number]), 0.04, WALNUT); for (let i = 0; i < n; i++) { const a = Math.PI - ((i + 0.5) / n) * Math.PI; b.ball(Math.cos(a) * 0.19, -0.09 + Math.sin(a) * 0.19, 0.022, 0.022, 0.022, 0.012, i === f ? AMBER : BRASS, 6); } }); b.at(LIFT.x + h + 0.02, y + 1.1, LIFT.z + h + 0.03, () => { b.box(0, 0, 0, 0.1, 0.22, 0.03, BRASS, 0.01); b.ball(0, 0.14, 0.02, 0.02, 0.02, 0.012, AMBER, 6); }); }
    b.rod([LIFT.x - 0.1, 0.1, LIFT.z - h + 0.1], [LIFT.x - 0.1, H - 0.05, LIFT.z - h + 0.1], 0.013, STEEL, 0.013, 4); b.rod([LIFT.x + 0.1, 0.1, LIFT.z - h + 0.1], [LIFT.x + 0.1, H - 0.05, LIFT.z - h + 0.1], 0.013, STEEL, 0.013, 4);
  });
  const car = b.newPart(lift); b.on(car, -2, () => {
    b.box(LIFT.x, 0.0, LIFT.z, h * 1.8, 0.07, h * 1.8, WALNUT, 0.015); b.box(LIFT.x, 2.18, LIFT.z, h * 1.8, 0.09, h * 1.8, WALNUT, 0.02); b.box(LIFT.x, 0.07, LIFT.z - h * 0.86, h * 1.76, 2.12, 0.05, paint('#b98545', K.Wood, 1), 0.01); for (const x of [-0.42, 0, 0.42]) b.box(LIFT.x + x, 0.95, LIFT.z - h * 0.82, 0.34, 1.05, 0.03, paint('#c99a58', K.Wood, 1), 0.015); b.box(LIFT.x - h * 0.86, 0.07, LIFT.z, 0.05, 2.12, h * 1.7, WALNUTV, 0.01);
    b.box(LIFT.x, 0.85, LIFT.z - h * 0.79, h * 1.6, 0.04, 0.05, BRASS, 0.012); b.box(LIFT.x, 2.14, LIFT.z, 0.7, 0.04, 0.7, paint('#ffd9a0', K.Lamp, 1.5), 0.01); for (const x of [-1, 1]) b.box(LIFT.x + x * h * 0.86, 0.07, LIFT.z + h * 0.84, 0.05, 2.12, 0.05, BRASS, 0.012);
  });
  k.halo(car, -1, LIFT.x, 2.0, LIFT.z + 0.2, 0.8, '#ffb468', 0.42); k.person(car, -2, LIFT.x + 0.05, 0.07, LIFT.z + 0.02, 0.25, rng(seed + 77), { hands: 'side' });
  k.anim((m) => { // stops at every floor, up and down again
    const c = m.mt * 0.11 + (seed % 10) * 0.1, legs = (n - 1) * 2, u = ((c % legs) + legs) % legs, i = Math.floor(u), e = Math.min(1, Math.max(0, (u - i - 0.45) / 0.55)), s = e * e * (3 - 2 * e), a = i < n - 1 ? i : legs - i, z = i + 1 <= n - 1 ? i + 1 : legs - i - 1; car.node.position.y = (a + (z - a) * s) * STOREY;
  });

  // ------------------------------------------------------------ roof
  const roof = b.newPart(root, 0, top, 0); b.on(roof, n - 1, () => { b.box(0, -SLAB, (IN_BACK + OPEN_Z) / 2, IN_R - IN_L, 0.1, OPEN_Z - IN_BACK, look[n - 1].ceiling, 0); if (look[n - 1].beams) for (let i = 0; i < 6; i++) b.box(xL + 0.5 + i * 1.95, -SLAB - 0.15, (IN_BACK + OPEN_Z) / 2, 0.17, 0.17, OPEN_Z - IN_BACK - 0.1, WALNUTV, 0.02); });
  b.on(roof, -1, () => {
    const cz = (BACK + OPEN_Z) / 2, D = OPEN_Z - BACK; b.box(0, -0.22, cz, W + 0.1, 0.24, D + 0.12, trim, 0.03); b.box(0, 0.02, cz + 0.02, W + 0.3, 0.14, D + 0.34, trim, 0.045); for (let i = 0; i < 26; i++) b.box(-W / 2 + 0.25 + i * 0.5, -0.12, OPEN_Z + 0.14, 0.16, 0.15, 0.14, trim, 0); b.box(0, 0.16, cz, W - 0.1, 0.02, D - 0.1, paint('#4c4a49'), 0);
    for (const [x, z, w, d] of [[0, OPEN_Z - 0.08, W, 0.2], [0, BACK + 0.1, W, 0.2], [-W / 2 + 0.1, cz, 0.2, D], [W / 2 - 0.1, cz, 0.2, D]]) { b.box(x, 0.16, z, w, 0.42, d, stone, 0.02); b.box(x, 0.56, z, w + 0.1, 0.09, d + 0.1, trim, 0.025); }
    b.at(3.9, 0.17, -1.9, () => { for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) b.rod([x, 0, z], [x * 0.9, 0.75, z * 0.9], 0.05, IRON); b.cyl(0, 0.72, 0, 0.85, 0.82, 1.15, WALNUTV, 22, 0.04); for (const y of [0.9, 1.3, 1.7]) b.cyl(0, y, 0, 0.862, 0.86, 0.05, IRON, 22, 0.01); b.lathe(0, 1.87, 0, [[0.95, 0], [0.1, 0.5], [0, 0.55]], accent, 22); });
    b.at(-4.2, 0.17, -2.0, () => { b.box(0, 0, 0, 1.7, 0.85, 1.4, stone, 0.03); b.box(0, 0.85, 0, 1.86, 0.1, 1.56, trim, 0.03); b.box(0.3, 0, 0.71, 0.62, 0.72, 0.04, accent, 0.015); b.ball(0.52, 0.36, 0.75, 0.03, 0.03, 0.03, BRASS, 7); b.box(-0.46, 0.35, 0.71, 0.42, 0.34, 0.03, trim, 0.01); b.card(-0.46, 0.52, 0.73, 0.34, 0.26, paint('#ffffff', K.Pane, 3)); b.rod([-0.6, 0.95, -0.3], [-0.6, 2.5, -0.3], 0.03, IRON, 0.014); for (const y of [1.6, 1.95, 2.25]) b.rod([-0.6 - (2.7 - y) * 0.3, y, -0.3], [-0.6 + (2.7 - y) * 0.3, y, -0.3], 0.012, IRON, 0.012, 4); b.ball(-0.6, 2.55, -0.3, 0.06, 0.06, 0.06, paint('#ff5a3c', K.Led, 2.2), 8); });
    b.at(0.1, 0.17, -1.8, () => { b.box(0, 0, 0, 2.6, 0.22, 1.5, trim, 0.03); for (const s of [-1, 1]) b.at(0, 0.22, s * 0.36, () => { b.box(0, 0, 0, 2.4, 0.05, 0.86, IRON, 0.01); for (let i = 0; i < 4; i++) b.at(-0.9 + i * 0.6, 0.0265, 0, () => b.card(0, 0.0, 0.026, 0.52, 0.74, paint('#ffd9a0', K.Lamp, 0.5)), 0, 1, -Math.PI / 2); }, 0, 1, s * 0.42); });
    b.at(1.95, 0.17, -0.3, () => { b.box(0, 0, 0, 0.9, 0.5, 0.7, GREY, 0.04); b.cyl(0, 0.5, 0, 0.26, 0.26, 0.06, IRON, 16); }); const fan = k.part(roof, -1, 1.95, 0.75, -0.3, () => { for (let i = 0; i < 4; i++) b.at(0, 0, 0, () => b.at(0.12, 0, 0, () => b.box(0, 0, 0, 0.2, 0.012, 0.09, STEEL, 0.004), 0, 1, 0.4), i * 1.57); }); k.anim((m) => { fan.node.rotation.y = m.mt * 3; });
    for (let i = 0; i < 5; i++) { const x = -2.6 + i * 0.42; b.lathe(x, 0.17, 0.35, [[0, 0], [0.13, 0], [0.17, 0.24], [0, 0.22]], TERRA, 10); b.ball(x, 0.5, 0.35, 0.17, 0.2, 0.17, i % 2 ? LEAFA : LEAFB, 8); }
  });

  // ------------------------------------------------------------ the front: four panels that fold back like shutters
  const facade = b.newPart(root, 0, BASE, 0), P = W / 4, T = 0.16, leaves: Room['leaves'] = [];
  const panel = (p: Part, dir: number, col: number) => b.on(p, -1, () => { // runs from its hinge toward dir
    const cx = (dir * P) / 2; b.box(cx, 0, -T / 2, P - 0.012, H - 0.24, T, stone, 0.015); for (const u of [0.07, P - 0.07]) b.box(dir * u, 0, -T / 2, 0.13, H - 0.24, T + 0.05, trim, 0.02);
    for (let f = 0; f < n; f++) {
      const y = f * STOREY; if (f) b.box(cx, y - 0.24, -T / 2, P - 0.012, 0.2, T + 0.1, trim, 0.03);
      const e = (seed + f * 4 + col) % 16, shop = f === 0, inner = col === 1 || col === 2, w = shop ? 2.3 : 1.7, hh = shop ? 1.7 : 1.72, y0 = y + (shop ? 0.72 : 0.72);
      if (shop && inner) { const c = dir * (P - 0.56); for (const s of [-1, 1]) { b.box(c, 0.02, s < 0 ? -T : 0, 0.98, 2.2, 0.05, accent, 0.02); b.card(c, 1.42, 0.034, 0.62, 1.05, paint('#ffffff', K.Pane, e)); b.box(c, 0.2, 0.02, 0.62, 0.5, 0.04, accent, 0.015); } b.ball(dir * (P - 0.18), 1.05, 0.08, 0.05, 0.05, 0.05, BRASS, 8); b.box(c - dir * 0.02, 2.24, 0.02, 1.12, 0.12, 0.16, trim, 0.02); b.box(dir * 1.0, 1.7, 0.08, 0.1, 0.3, 0.12, BRASS, 0.02); b.ball(dir * 1.0, 1.98, 0.1, 0.11, 0.13, 0.11, LAMP, 10); b.at(c, 2.42, 0.02, () => b.box(0, -0.03, 0.08, 1.2, 0.06, 0.18, accent, 0.02), 0, 1, 0.3); continue; }
      b.box(cx, y0 - 0.06, -T / 2, w + 0.2, hh + 0.14, T + 0.07, trim, 0.025); for (const s of [1, -1]) b.at(cx, y0 + hh / 2, s > 0 ? 0.038 : -T - 0.038, () => b.card(0, 0, 0, w, hh, paint('#ffffff', K.Pane, e)), s > 0 ? 0 : Math.PI);
      for (const s of [0.05, -T - 0.05]) { for (let i = 1; i < (shop ? 4 : 3); i++) b.box(cx - w / 2 + (w * i) / (shop ? 4 : 3), y0, s, 0.055, hh, 0.035, trim, 0.008); b.box(cx, y0 + hh * 0.68, s, w, 0.05, 0.035, trim, 0.008); }
      b.box(cx, y0 - 0.15, 0.02, w + 0.4, 0.1, 0.26, trim, 0.025); b.box(cx, y0 + hh + 0.06, 0.01, w + 0.36, 0.13, 0.16, trim, 0.025);
      if (!shop && (f + col) % 2) { b.box(cx, y0 - 0.09, 0.14, w - 0.1, 0.17, 0.2, accent, 0.02); for (let i = 0; i < 7; i++) b.ball(cx - w / 2 + 0.24 + i * 0.2, y0 + 0.13, 0.15, 0.12, 0.11, 0.1, i % 2 ? LEAFA : LEAFB, 6); }
    }
  });
  for (const side of [-1, 1]) { const a = b.newPart(facade, (side * W) / 2, 0, OPEN_Z + 0.16 + T); panel(a, -side, side < 0 ? 0 : 3); const c = b.newPart(a, -side * P, 0, -T - 0.05); c.node.userData.shift = T + 0.05; const d = b.newPart(c, 0, 0, T + 0.05); panel(d, -side, side < 0 ? 1 : 2); leaves.push({ a, b: c, side }); }

  return { shell, roof, slabs, hung, dress, leaves, facade, lift, car, lamps, extras };
}
