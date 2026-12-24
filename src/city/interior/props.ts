import { K, paint, type Builder, type Paint, type Part } from './geo';
import { ART, Scr, screenUV } from './art';

/** Paints and small pieces shared by the furniture and the clickable items. */

export const OAK = paint('#a9723f', K.Wood), OAKV = paint('#a9723f', K.Wood, 1), WALNUT = paint('#70442a', K.Wood), WALNUTV = paint('#70442a', K.Wood, 1), DARK = paint('#4a2d1e', K.Wood), PALE = paint('#cfa36c', K.Wood);
export const BRASS = paint('#cf9a55', K.Brass), COPPER = paint('#c9764a', K.Brass), STEEL = paint('#aeb6ba', K.Brass), IRON = paint('#2b3238', K.Metal), GREY = paint('#7d8a90', K.Metal), SILVER = paint('#b9c0c2', K.Metal);
export const CREAM = paint('#dfd3b8', K.Gloss), CREAMM = paint('#e6dac0'), TEAL = paint('#2f7470', K.Gloss), DTEAL = paint('#1d4a4c', K.Gloss), NAVY = paint('#22405a', K.Gloss), INK = paint('#15212c', K.Gloss), RED = paint('#a8402c', K.Gloss), OCHRE = paint('#cf943b', K.Gloss), SAGE = paint('#7f9a7d', K.Gloss);
export const WHITE = paint('#f4eddb'), BLACK = paint('#12171b', K.Gloss), RUBBER = paint('#1a1d20'), SHEET = paint('#f3ead6'), LEAFA = paint('#3f7a4d', K.Leaf), LEAFB = paint('#2c5f49', K.Leaf), LEAFC = paint('#6c8d45', K.Leaf), TERRA = paint('#b5623c'), SOIL = paint('#33231a');
export const PICTURE = paint('#ffffff', K.Art), LAMP = paint('#ffc583', K.Lamp, 2.1), LAMPLOW = paint('#ffc583', K.Lamp, 1.2);
export const AMBER = paint('#ffb04a', K.Led, 1.7), GREEN = paint('#6fe0a8', K.Led, 1.3), LEDTEAL = paint('#79f0da', K.Led, 1.2);
export const fabric = (hex: string) => paint(hex, K.Cloth);
export const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length) % list.length];

export interface Moment {
  /** Seconds. Stands still for people who asked for less motion. */
  t: number;
  /** Seconds of running machinery. Stops when the computer dies. */
  mt: number;
  /** 0 open, 1 shut. Doors shut when the computer is cut off. */
  shut: number; dead: number; on: number;
}
export type Anim = (m: Moment) => void;

/** Where somebody is. A person from people.ts stands here; `shape`, a simpler figure of the same size, only shows if that person cannot be loaded. */
export interface Figure { stand: Part; shape: Part; floor: number; /** A name or a role. Empty for somebody of the staff. */ who: string; figure?: 'she' | 'he'; seed: number; does: 'type' | 'drive' | 'hold' | 'side' | 'cup' | 'lurk'; sit: boolean }

export class Kit {
  readonly anims: Anim[] = []; readonly figures: Figure[] = [];
  /** Who the next person is, when the game has a name for them. */
  who = ''; figure: 'she' | 'he' | undefined = undefined;
  constructor(readonly b: Builder, readonly glass: Builder, readonly glow: Builder) {}

  /** A small piece that moves on its own. */
  part(parent: Part, floor: number, x: number, y: number, z: number, fn: (p: Part) => void): Part {
    const p = this.b.newPart(parent, x, y, z); this.b.on(p, floor, () => fn(p)); return p;
  }
  /** While set, new movements treat the thing as shut, or as standing still. */
  shut = false; still = false;
  anim(fn: Anim) { if (!this.shut && !this.still) { this.anims.push(fn); return; } const own: Moment = { t: 0, mt: 0, shut: 0, dead: 0, on: 1 }, { shut, still } = this; this.anims.push((m) => { own.t = still ? 3 : m.t; own.mt = still ? 3 : m.mt; own.shut = shut ? 1 : m.shut; own.dead = still ? 1 : m.dead; own.on = 1 - own.dead; fn(own); }); }

  /** A paper tag on a string: something was here. */
  tag(p: Part, floor: number, x: number, y: number, z: number, size = 1) {
    const q = this.part(p, floor, x, y, z, () => { const b = this.b; b.rod([0, 0, 0], [0, -0.1 * size, 0.01], 0.007, fabric('#a8402c'), 0.007, 4); b.at(0, -0.21 * size, 0.012, () => { b.box(0, -0.115, 0, 0.185, 0.23, 0.01, SHEET, 0); b.card(0, 0, 0.0065, 0.18, 0.225, PICTURE, ART.tag); }, 0, size, 0, 0.09); }), o = x * 7 + z; this.anim((m) => { q.node.rotation.z = Math.sin(m.t * 1.3 + o) * 0.07; });
  }
  /** A small brass plate: this place is meant to be empty. */
  plate(x: number, y: number, z: number, w = 0.34) { const b = this.b, face = paint('#e0b569'); b.box(x, y - 0.012, z - 0.004, w + 0.024, w * 0.34 + 0.024, 0.014, BRASS, 0); b.box(x, y, z, w, w * 0.34, 0.018, face, 0); b.box(x, y + w * 0.19, z + 0.01, w * 0.62, w * 0.05, 0.004, DARK, 0); b.box(x, y + w * 0.09, z + 0.01, w * 0.4, w * 0.04, 0.004, DARK, 0); for (const s of [-1, 1]) b.ball(x + s * w * 0.42, y + w * 0.16, z + 0.01, 0.01, 0.01, 0.006, DARK, 5); }
  /** Either of those on a little stand, for things without a place of their own for it. */
  note(p: Part, floor: number, x: number, y: number, z: number, taken: boolean) { const b = this.b; b.at(x, y, z, () => { b.lathe(0, 0, 0, [[0, 0], [0.11, 0], [0.12, 0.02], [0.03, 0.05], [0.018, 0.1], [0.018, 0.86], [0, 0.87]], BRASS, 12); if (taken) b.rod([0, 0.84, 0], [0.13, 0.84, 0.01], 0.012, BRASS, 0.012, 5); else this.plate(0, 0.8, 0.03, 0.36); }); if (taken) this.tag(p, floor, x + 0.12, y + 0.84, z + 0.02); }

  /** Light in the air. kind: 0 lamp halo, 1 dust, 2 light on the ground, 3 brass glow, 4 ring under the selected item. */
  halo(p: Part, floor: number, x: number, y: number, z: number, size: number, hex: string, strength: number, kind = 0) {
    this.glow.on(p, floor, () => { const g = this.glow, c = { ...paint(hex), k: kind as K, e: strength }, v = (u: number, w: number) => g.v(x, y, z, 0, 0, 1, c, size, u, w); g.quad(v(0, 0), v(1, 0), v(1, 1), v(0, 1)); });
  }
  /** Light lying on a surface, w by d. */
  pool(p: Part, floor: number, x: number, y: number, z: number, w: number, d: number, hex: string, strength: number, kind: number) {
    this.glow.on(p, floor, () => { const g = this.glow, c = { ...paint(hex), k: kind as K, e: strength }, v = (u: number, q: number) => g.v(x + (u - 0.5) * w, y, z + (q - 0.5) * d, 0, 1, 0, c, 1, u, q); g.quad(v(0, 1), v(1, 1), v(1, 0), v(0, 0)); });
  }

  screen(x: number, y: number, z: number, w: number, h: number, s: Scr, frame: Paint = INK, rim = 0.05) {
    this.b.box(x, y - rim, z - 0.03, w + rim * 2, h + rim * 2, 0.07, frame, 0.02); this.b.card(x, y + h / 2, z + 0.0065, w, h, paint('#ffffff', K.Screen, 0.4), screenUV(s));
  }
  picture(x: number, y: number, z: number, w: number, h: number, what: keyof typeof ART, frame: Paint = BRASS, mat = true) {
    const b = this.b; b.box(x, y - h / 2 - 0.05, z, w + 0.1, h + 0.1, 0.05, frame, 0.018); if (mat) b.box(x, y - h / 2 - 0.01, z + 0.012, w + 0.02, h + 0.02, 0.04, WHITE, 0); b.card(x, y, z + 0.034, mat ? w * 0.84 : w, mat ? h * 0.82 : h, PICTURE, ART[what]);
  }
  legs(w: number, d: number, h: number, t: number, p: Paint, x = 0, z = 0) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.b.box(x + sx * (w / 2 - t / 2), 0, z + sz * (d / 2 - t / 2), t, h, t, p, 0.012); }
  /** A drawer or cupboard front with a raised panel and a handle. */
  front(x: number, y: number, z: number, w: number, h: number, p: Paint, handle: 'cup' | 'knob' | 'bar' | 'none' = 'cup', label = false) {
    const b = this.b; b.box(x, y, z, w, h, 0.05, p, 0.018); if (h > 0.2 && w > 0.2) b.box(x, y + 0.045, z + 0.018, w - 0.09, h - 0.09, 0.04, p, 0.016);
    const hy = label ? y + h * 0.3 : y + h * 0.5;
    if (label) { b.box(x, y + h * 0.56, z + 0.036, Math.min(0.26, w * 0.45), h * 0.24, 0.02, BRASS, 0.006); b.card(x, y + h * 0.68, z + 0.0475, Math.min(0.21, w * 0.36), h * 0.17, PICTURE, ART.label); }
    if (handle === 'cup') b.box(x, hy - 0.02, z + 0.055, Math.min(0.2, w * 0.4), 0.045, 0.05, BRASS, 0.018); else if (handle === 'knob') b.ball(x, hy, z + 0.06, 0.032, 0.032, 0.032, BRASS, 8); else if (handle === 'bar') b.rod([x - w * 0.2, hy, z + 0.065], [x + w * 0.2, hy, z + 0.065], 0.016, BRASS, 0.016, 6);
  }
  books(x: number, y: number, z: number, w: number, r: () => number, h = 0.3) {
    const cs = ['#8d3c2d', '#2c6562', '#27435c', '#c39a55', '#ddcfae', '#5b3a28', '#54718f', '#7b7f55']; let u = x - w / 2;
    while (u < x + w / 2 - 0.05) { const t = 0.035 + r() * 0.045, k = h * (0.72 + r() * 0.28), lean = r() > 0.93; this.b.at(u + t / 2, y, z, () => this.b.box(0, 0, 0, t - 0.006, k, 0.2 + r() * 0.03, fabric(pick(r, cs)), 0), 0, 1, 0, lean ? -0.12 : 0); u += t + (lean ? 0.03 : 0) + (r() > 0.9 ? 0.09 : 0); }
  }
  /** Loose sheets, slightly turned, so desks look used. */
  papers(x: number, y: number, z: number, r: () => number, n = 3) { for (let i = 0; i < n; i++) this.b.at(x + (r() - 0.5) * 0.08, y + 0.006 + i * 0.006, z + (r() - 0.5) * 0.06, () => { this.b.at(0, 0, 0, () => this.b.card(0, 0, 0, 0.2, 0.27, PICTURE, ART.paper), 0, 1, -Math.PI / 2); }, (r() - 0.5) * 0.7); }
  mug(x: number, y: number, z: number, p: Paint = RED) { this.b.lathe(x, y, z, [[0.03, 0], [0.04, 0.012], [0.042, 0.085], [0.034, 0.085], [0.032, 0.06], [0, 0.06]], p, 10); this.b.torus(x + 0.045, y + 0.045, z, 0.024, 0.008, p, 8, 5); }
  deskLamp(p: Part, floor: number, x: number, y: number, z: number, shade: Paint, turn = 0) {
    const b = this.b; b.cyl(x, y, z, 0.085, 0.075, 0.025, BRASS, 12); b.rod([x, y + 0.02, z], [x, y + 0.3, z], 0.011, BRASS, 0.011, 6);
    b.at(x, y + 0.31, z, () => { b.at(0, 0, 0.03, () => { b.lathe(0, 0, 0, [[0.05, 0.06], [0.075, 0.045], [0.09, -0.01]], shade, 12); b.ball(0, 0.0, 0, 0.04, 0.03, 0.04, LAMP, 8); }, 0, [1.7, 1, 1]); }, turn);
    this.halo(p, floor, x, y + 0.27, z + 0.05, 0.42, '#ffb265', 0.5);
  }
  plant(x: number, z: number, r: () => number, big = true, y = 0) {
    const b = this.b, kind = Math.floor(r() * 3), pot = pick(r, [TERRA, CREAM, DTEAL, OCHRE]), s = big ? 1 : 0.5;
    b.at(x, y, z, () => {
      b.lathe(0, 0, 0, [[0, 0], [0.15, 0], [0.165, 0.02], [0.2, 0.26], [0.225, 0.27], [0.225, 0.33], [0.195, 0.33], [0.19, 0.29], [0, 0.29]], pot, 14); b.cyl(0, 0.28, 0, 0.185, 0.185, 0.015, SOIL, 10, 0);
      const leaf = (a: number, tilt: number, len: number, wide: number, y0: number, p: Paint) => b.at(0, y0, 0, () => b.at(0, 0, 0, () => {
        const n = 4; let last: number[] = []; // a strip that bends over under its own weight
        for (let i = 0; i <= n; i++) { const u = i / n, w = wide * Math.sin(Math.PI * Math.min(0.96, 0.12 + u * 0.86)), yy = len * Math.sin(u * 1.35) * 0.78, zz = len * (1 - Math.cos(u * 1.5)) * tilt; const ids = [b.v(-w, yy, zz - w * 0.25, -0.35, 0.3, 0.85, p, 0.7 + u * 0.3), b.v(0, yy, zz, 0, 0.3, 0.95, p, 0.6 + u * 0.3), b.v(w, yy, zz - w * 0.25, 0.35, 0.3, 0.85, p, 0.7 + u * 0.3)]; if (i) { b.quad(last[0], last[1], ids[1], ids[0]); b.quad(last[1], last[2], ids[2], ids[1]); } last = ids; }
      }), a);
      if (kind === 0) for (let i = 0; i < 11; i++) leaf(i * 2.4, 0.35 + (i % 3) * 0.32, 0.85 + (i % 4) * 0.12, 0.085, 0.27, i % 2 ? LEAFA : LEAFB);
      else if (kind === 1) { b.rod([0, 0.27, 0], [0.03, 0.85, 0.02], 0.022, DARK, 0.014, 6); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = i / 9; b.ball(Math.sin(a) * (0.23 - k * 0.12), 0.72 + k * 0.5, Math.cos(a) * (0.23 - k * 0.12), 0.17 - k * 0.04, 0.14, 0.17 - k * 0.04, i % 3 ? LEAFB : LEAFC, 12); } }
      else for (let i = 0; i < 9; i++) leaf(i * 2.4 + 0.5, 0.12 + (i % 3) * 0.08, 0.8 + (i % 3) * 0.16, 0.06, 0.27, i % 3 ? LEAFC : LEAFA);
    }, r() * 6, s);
  }

  /** A person, 1.65 tall. Returns the moving parts. */
  person(parent: Part, floor: number, x: number, y: number, z: number, turn: number, r: () => number, o: { sit?: boolean; hands: 'type' | 'hold' | 'side' | 'cup'; /** Two hands on levers instead of keys. */ drive?: boolean; badge?: boolean }): Part {
    const b = this.b, skin = paint(pick(r, ['#e3ac85', '#c98d63', '#8c5a3c', '#f0c4a2', '#6d452f', '#b87b54']), K.Matte), hair = fabric(pick(r, ['#2a1c15', '#5b3521', '#15161a', '#a0672f', '#b9b2a6', '#7c3420']));
    const look = pick(r, [['#2f6d6a', '#27303a', '#f1e7d2'], ['#eadcc0', '#3a4a5c', '#a8402c'], ['#27435c', '#7b6a55', '#f1e7d2'], ['#b4553a', '#2a343e', '#f1e7d2'], ['#cf943b', '#33434d', '#22394f'], ['#6b7f6b', '#40332b', '#f1e7d2']]), top = fabric(look[0]), legs = fabric(look[1]), collar = fabric(look[2]), shoe = paint('#2a1a13', K.Gloss), style = Math.floor(r() * 5), hip = o.sit ? 0.52 : 0.74, beat = r() * 9;
    const stand = this.b.newPart(parent, x, y, z), body = this.b.newPart(stand); stand.node.rotation.y = turn; this.figures.push({ stand, shape: body, floor, who: this.who, figure: this.figure, seed: this.figures.length, does: o.drive ? 'drive' : o.hands, sit: !!o.sit });
    b.on(body, floor, () => {
      for (const s of [-1, 1]) {
        if (o.sit) { b.rod([s * 0.09, hip + 0.02, 0], [s * 0.1, hip + 0.01, 0.36], 0.082, legs, 0.07); b.rod([s * 0.1, hip, 0.36], [s * 0.1, 0.1, 0.34], 0.066, legs, 0.052); b.box(s * 0.1, 0, 0.39, 0.1, 0.085, 0.24, shoe, 0.03); }
        else { b.rod([s * 0.085, hip, 0], [s * 0.095, 0.4, 0.01], 0.085, legs, 0.068); b.rod([s * 0.095, 0.4, 0.01], [s * 0.1, 0.1, 0], 0.068, legs, 0.054); b.box(s * 0.1, 0, 0.04, 0.105, 0.085, 0.25, shoe, 0.03); }
      }
    });
    const chest = this.part(body, floor, 0, hip, 0, () => {
      b.at(0, 0, 0, () => { b.lathe(0, 0, 0, [[0, -0.09], [0.15, -0.08], [0.178, -0.02], [0.17, 0.08], [0.172, 0.2], [0.205, 0.36], [0.2, 0.45], [0.145, 0.53], [0.06, 0.56], [0, 0.56]], top, 16); b.lathe(0, 0, 0, [[0.178, -0.035], [0.186, -0.02], [0.184, 0.015], [0.174, 0.03]], paint('#3a2418', K.Gloss), 16); }, 0, [1, 1, 0.72]);
      b.at(0, 0.535, 0.02, () => b.torus(0, 0, 0, 0.068, 0.022, collar, 12, 5), 0, 1, Math.PI / 2 - 0.2); b.box(0, 0.0, 0.133, 0.05, 0.03, 0.02, BRASS, 0.006);
      if (style % 2 === 0) b.plate(0, 0.33, 0.137, [[-0.018, 0.17], [-0.03, -0.12], [0, -0.17], [0.03, -0.12], [0.018, 0.17]], 0.016, paint('#a8402c', K.Cloth));
      if (o.badge !== false) { b.rod([-0.055, 0.5, 0.075], [-0.075, 0.24, 0.142], 0.007, paint('#2f8a7c'), 0.007, 4); b.rod([-0.12, 0.49, 0.06], [-0.075, 0.24, 0.142], 0.007, paint('#2f8a7c'), 0.007, 4); b.at(-0.075, 0.185, 0.152, () => { b.box(0, -0.042, -0.006, 0.115, 0.084, 0.01, WHITE, 0.004); b.card(0, 0, 0.001, 0.105, 0.074, PICTURE, ART.card); }, 0, 1, -0.06); }
    });
    const head = this.part(chest, floor, 0, 0.56, 0.01, () => {
      b.rod([0, -0.03, 0], [0, 0.07, 0], 0.052, skin, 0.05); b.ball(0, 0.2, 0.012, 0.142, 0.168, 0.15, skin, 16); b.ball(0, 0.185, 0.162, 0.022, 0.026, 0.028, skin, 7);
      for (const s of [-1, 1]) { b.ball(s * 0.142, 0.195, 0.01, 0.022, 0.036, 0.028, skin, 7); b.ball(s * 0.054, 0.222, 0.147, 0.0165, 0.021, 0.012, BLACK, 8); b.at(s * 0.054, 0.264, 0.147, () => b.box(0, 0, 0, 0.05, 0.012, 0.012, hair, 0.004), s * 0.3, 1, 0, s * -0.1); }
      b.at(0, 0.133, 0.146, () => b.box(0, 0, 0, 0.055, 0.011, 0.012, paint('#8a4634'), 0.004));
      const cap = (h = 0.56) => b.at(0, 0.215, -0.012, () => b.ball(0, 0, 0, 0.163, 0.185, 0.17, hair, 16, h, 1), 0, 1, -0.32);
      if (style === 0) { cap(0.5); b.box(0.03, 0.305, 0.115, 0.17, 0.055, 0.08, hair, 0.025); } // side parting
      else if (style === 1) { cap(0.46); b.ball(0, 0.36, -0.11, 0.075, 0.07, 0.075, hair, 10); } // bun
      else if (style === 2) { cap(0.48); for (const s of [-1, 1]) b.rod([s * 0.135, 0.26, -0.02], [s * 0.135, 0.06, -0.03], 0.05, hair, 0.04); b.ball(0, 0.12, -0.09, 0.15, 0.16, 0.085, hair, 12); } // bob
      else if (style === 3) { cap(0.58); b.ball(0, 0.105, 0.05, 0.125, 0.085, 0.112, hair, 12, 0, 0.62); for (const s of [-1, 1]) b.torus(s * 0.056, 0.222, 0.162, 0.04, 0.007, BRASS, 12, 5); b.box(0, 0.22, 0.165, 0.034, 0.008, 0.008, BRASS, 0); } // beard and glasses
      else { cap(0.5); b.at(0, 0.27, -0.005, () => { b.ball(0, 0, 0, 0.17, 0.12, 0.175, top, 14, 0.5, 1); b.at(0, 0.005, 0.15, () => b.box(0, 0, 0, 0.2, 0.018, 0.14, top, 0.008), 0, 1, 0.14); }, 0, 1, -0.1); } // cap
    });
    const arm = (s: number) => this.part(chest, floor, s * 0.225, 0.43, 0, () => {
      const E: [number, number, number] = o.hands === 'side' || (o.hands === 'cup' && s < 0) ? [s * 0.045, -0.27, -0.03] : [s * 0.04, -0.25, 0.07], H: [number, number, number] = o.hands === 'type' ? [s * -0.09, -0.24, 0.31] : o.hands === 'hold' ? [s * -0.13, -0.16, 0.26] : o.hands === 'cup' && s > 0 ? [-0.05, -0.06, 0.25] : [s * 0.03, -0.5, 0.03];
      b.ball(0, 0, 0, 0.07, 0.07, 0.068, top, 10); b.rod([0, 0, 0], E, 0.06, top, 0.05); b.rod(E, H, 0.05, top, 0.042); b.ball(H[0], H[1], H[2], 0.043, 0.047, 0.05, skin, 8);
      if (o.hands === 'cup' && s > 0) this.mug(H[0] - 0.02, H[1] + 0.02, H[2] + 0.05, CREAM);
      if (o.hands === 'hold' && s < 0) b.at(0.17, -0.12, 0.3, () => { b.box(0, 0, 0, 0.27, 0.36, 0.018, DARK, 0.008); b.at(0, 0.18, -0.012, () => b.card(0, 0, 0, 0.22, 0.3, PICTURE, ART.paper), Math.PI); b.box(0, 0.33, 0.014, 0.1, 0.035, 0.02, BRASS, 0.006); }, 0, 1, -0.75);
    });
    const L = arm(-1), Rr = arm(1);
    this.anim((m) => {
      const t = m.t + beat, w = Math.sin(t * 0.8); chest.node.rotation.z = w * 0.022; chest.node.rotation.y = Math.sin(t * 0.37) * 0.07; chest.node.scale.y = 1 + Math.sin(t * 1.9) * 0.007;
      const g = Math.sin(t * 0.31) + Math.sin(t * 0.83) * 0.5; head.node.rotation.y = Math.tanh(g * 2.4) * 0.34; head.node.rotation.x = 0.05 + Math.sin(t * 0.53) * 0.05 + (o.hands === 'type' ? 0.1 : 0);
      if (o.hands === 'type') { const busy = Math.max(0, Math.sin(t * 0.6)) * (1 - m.dead); L.node.rotation.x = Math.sin(t * 11) * 0.03 * busy; Rr.node.rotation.x = Math.cos(t * 12.7) * 0.03 * busy; }
      else if (o.hands === 'cup') { const s = Math.max(0, Math.sin(t * 0.42) - 0.75) * 4; Rr.node.rotation.x = -s * s * 0.5; L.node.rotation.x = w * 0.05; } else { L.node.rotation.x = w * 0.035; Rr.node.rotation.x = -w * 0.035; }
    });
    return stand;
  }
}
