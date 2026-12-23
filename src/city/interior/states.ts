import type { ItemKind } from '../../content/types';
import { rng } from '../rng';
import { ART, Scr, screenUV } from './art';
import { K, paint, type Builder, type Paint, type Part } from './geo';
import { makeForm } from './forms';
import { bigKey, MAKE } from './items';
import { SIZE, type ItemState, type Slot } from './plan';
import { BRASS, fabric, IRON, Kit, OCHRE, PICTURE, RED, SHEET, STEEL } from './props';

/** What the game has done to a thing: covered, robbed, cleared away, chained up, switched on or off. */

export interface Made { /** Chains that fall into place. */ chains?: Part; /** The little signal lamp. */ signal?: Part }

const CLOTH = paint('#a99878', K.Cloth, 1), SIZE_X = 0.92, SIZE_Z = 0.7;
/** A dust sheet over something. Always the same shape, so it gives nothing away. */
export function drape(b: Builder) {
  const n = b.detail > 0.9 ? 52 : b.detail > 0.7 ? 40 : 30, rows = b.detail > 0.7 ? 13 : 9, P: number[][] = [];
  const at = (v: number, a: number): number[] => {
    if (v < 0.26) { const q = v / 0.26, lump = 1 + 0.05 * Math.sin(a * 2 + 1); return [Math.sin(a) * q * 0.45 * lump * SIZE_X, 1.55 + 0.09 * Math.cos(q * 1.5) - 0.055 * q ** 4 + 0.03 * Math.sin(a + 0.7) * q, Math.cos(a) * q * 0.45 * lump * SIZE_Z]; }
    const u = (v - 0.26) / 0.74, fold = (Math.cos(a * 7 + 0.6) + 0.45 * Math.cos(a * 11 + 2)) * 0.062 * Math.pow(u, 0.7), r = 0.45 * (1 + 0.05 * Math.sin(a * 2 + 1) * (1 - u)) + 0.03 * Math.sqrt(u) + 0.17 * Math.pow(u, 1.7) + fold, top = 1.5 + 0.03 * Math.sin(a + 0.7), hem = 0.075 + 0.05 * (0.5 + 0.5 * Math.sin(a * 3 + 0.8)) + 0.05 * Math.max(0, Math.cos(a - 0.5)) ** 6;
    return [Math.sin(a) * r * SIZE_X, top + (hem - top) * (0.56 * u + 0.44 * u * u * (3 - 2 * u)), Math.cos(a) * r * SIZE_Z];
  };
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= n; k++) P.push(at(i / rows, (k / n) * Math.PI * 2));
  const base = b.n, e = 0.012;
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= n; k++) {
    const v = i / rows, a = (k / n) * Math.PI * 2, p = P[i * (n + 1) + k], v0 = Math.max(0.004, v - e), v1 = Math.min(1, v + e), A = at(v0, a), B = at(v1, a), C = at(Math.max(v, 0.004), a - 0.03), D = at(Math.max(v, 0.004), a + 0.03);
    const x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = D[0] - C[0], y2 = D[1] - C[1], z2 = D[2] - C[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const u = Math.max(0, (v - 0.26) / 0.74), valley = 0.5 + 0.5 * Math.cos(a * 7 + 0.6);
    b.v(p[0], p[1], p[2], i ? nx : 0, i ? ny : 1, i ? nz : 0, CLOTH, 1 - u * 0.45 * (1 - valley));
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k, c = a + n + 1; if (i) b.quad(a, c, c + 1, a + 1); else b.tri(a, c, c + 1); }
}

/** Where the sheet stands inside the slot. */
export const drapeZ = (s: Slot) => Math.max(0, 0.52 - s.hz);

function mystery(k: Kit, p: Part, s: Slot) {
  const z = drapeZ(s), b = k.b; b.at(0, 0.016, z, () => b.at(0, 0, 0, () => b.card(0, 0, 0, 0.95, 0.68, paint('#ffb861', K.Lamp, 1.5)), 0, 1, -Math.PI / 2));
  const q = k.part(p, s.floor, 0, 0, z, () => drape(b)); k.anim((m) => { q.node.scale.y = 1 + Math.sin(m.t * 1.1 + s.seed % 5) * 0.004; });
  k.pool(p, s.floor, 0, 0.026, z + 0.12, 2.5, 1.9, '#ffa040', 0.85, 3);
}

/** An iron chain between two points that hangs in a curve and lies on whatever is behind it. */
function chain(b: Builder, a: [number, number, number], c: [number, number, number], bulge: number, sag: number) {
  const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.142);
  for (let i = 0; i <= n; i++) { const u = i / n, h = Math.sin(u * Math.PI), z = a[2] + (c[2] - a[2]) * u + bulge * Math.min(1, h * 2.4), slope = Math.atan2(c[1] - a[1] - sag * Math.PI * Math.cos(u * Math.PI), c[0] - a[0]); b.at(a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - sag * h, z, () => b.at(0, 0, 0, () => b.torus(0, 0, 0, 0.058, 0.02, STEEL, 7, 4), 0, [1.65, 1, 1], i % 2 ? 1.25 : 0.2), 0, 1, 0, slope); }
}
function padlock(b: Builder, y: number, z: number) {
  b.at(0, y, z, () => { b.torus(0, 0.15, 0, 0.105, 0.03, STEEL, 16, 6, 0.5); for (const x of [-0.105, 0.105]) b.rod([x, 0.02, 0], [x, 0.15, 0], 0.03, STEEL, 0.03, 8); b.box(0, -0.29, 0, 0.36, 0.32, 0.14, BRASS, 0.035); b.box(0, -0.25, 0.066, 0.25, 0.22, 0.02, IRON, 0.01); b.card(0, -0.14, 0.0775, 0.23, 0.2, paint('#ffffff', K.Screen, 1.2), screenUV(Scr.Lock)); });
}
/** The closed body the chains go round: middle, half width, top, and how far its front stands from the back of the slot. */
const BODY: Partial<Record<ItemKind, [number, number, number, number][]>> = { files: [[0, 0.9, 1.9, 0.84], [0, 0.94, 1.2, 0.8], [0, 0.94, 2.2, 0.8]], vault: [[0, 0.92, 2.1, 0.66], [0, 0.78, 1.75, 1.12], [0, 0.95, 2.1, 0.54]], mail: [[0, 0.92, 2.1, 0.68], [-0.36, 0.4, 1.5, 0.92], [0, 0.94, 2.1, 0.92]] };
function chains(k: Kit, p: Part, s: Slot): Part {
  const [cx, half, top, depth] = (s.form ? undefined : BODY[s.kind]?.[s.variant]) ?? [0, s.hx * 0.9, Math.min(s.h, 2) * 0.9, s.hz * 1.82], front = depth - s.hz, hi = top * 0.86, lo = top * 0.2, back = Math.min(0.3, half * 0.6);
  return k.part(p, s.floor, 0, 0, 0, () => k.b.at(cx, 0, 0, () => { chain(k.b, [-half, hi, front - back], [half, lo, front - back], back + 0.03, 0.05); chain(k.b, [-half, lo, front - back], [half, hi, front - back], back + 0.07, 0.05); padlock(k.b, (hi + lo) / 2 - 0.02, front + 0.14); }));
}

/** Bent brass wire in the outline of the person whose login this was. */
function outline(k: Kit, p: Part, s: Slot) {
  const x = [-0.5, 0, 0.4][s.variant], z = [0.1, 0.02, 0.18][s.variant], q = k.part(p, s.floor, x, 0, z, () => {
    const b = k.b, half: [number, number, number][] = [[0.055, 1.3, 0], [0.09, 1.25, 0], [0.24, 1.2, 0], [0.29, 0.95, 0], [0.31, 0.68, 0], [0.24, 0.67, 0], [0.2, 0.98, 0], [0.18, 0.7, 0], [0.19, 0.05, 0], [0.04, 0.05, 0], [0.0, 0.66, 0]];
    b.torus(0, 1.46, 0, 0.165, 0.014, BRASS, 26, 6); for (const m of [-1, 1]) b.tube(half.map(([u, y, w]) => [u * m, y, w]), 0.014, BRASS, 0.07, 6); b.cyl(0, 0, 0, 0.27, 0.27, 0.035, IRON, 24, 0.01);
  }); q.node.rotation.y = -0.12; k.tag(q, s.floor, 0, 1.19, 0.02, 1.5);
}

/** A guard, a lock or an alarm that is running, or is not. */
function signal(k: Kit, p: Part, s: Slot, on: boolean): Part {
  const x = -s.hx * 0.84, z = Math.max(-s.hz + 0.2, s.hz - 0.17), h = 1.02; return k.part(p, s.floor, x, 0, z, (q) => { k.b.at(0, 0, 0, () => {
    const b = k.b; b.lathe(0, 0, 0, [[0, 0], [0.12, 0], [0.13, 0.025], [0.04, 0.06], [0.024, 0.12], [0.024, h - 0.06], [0.05, h - 0.03], [0.05, h]], BRASS, 14); b.box(0, h, 0, 0.21, 0.09, 0.17, IRON, 0.02);
    const glass = on ? paint('#4fe08c', K.Led, 2.1) : paint('#25332e', K.Gloss); b.lathe(0, h + 0.085, 0, [[0.075, 0], [0.075, 0.07], [0.06, 0.12], [0.03, 0.145], [0, 0.15]], glass, 16); for (const a of [0.4, 2.0, 3.55, 5.1]) b.rod([Math.sin(a) * 0.084, h + 0.08, Math.cos(a) * 0.084], [Math.sin(a) * 0.06, h + 0.235, Math.cos(a) * 0.06], 0.009, BRASS, 0.009, 4); b.torus(0, h + 0.245, 0, 0.02, 0.008, BRASS, 8, 4); }, 0, [1.3, 1.08, 1.3]);
    if (on) { k.halo(q, s.floor, 0, h + 0.25, 0.06, 0.6, '#49e08a', 0.9, 3); k.pool(q, s.floor, 0, 0.024, 0, 1.0, 0.8, '#3fcf7c', 0.3, 3); }
  });
}

export function makeItem(k: Kit, p: Part, s: Slot): Made {
  const made: Made = {}, st = s.state, from = k.b.parts.length;
  if (st === 'mystery') { k.b.on(p, s.floor, () => mystery(k, p, s)); return made; }
  k.shut = st === 'locked' || (st === 'on' && (s.kind === 'vault' || s.kind === 'key' || s.kind === 'files')); k.still = st === 'off' || st === 'locked';
  if (s.form) makeForm(k, p, s, rng(s.seed), SIZE[s.kind][s.variant]); else k.b.on(p, s.floor, () => MAKE[s.kind][s.variant](k, p, s, rng(s.seed)));
  k.shut = k.still = false;
  const front = s.hz - 0.16;
  if (st === 'taken' && s.kind === 'person') k.b.on(p, s.floor, () => outline(k, p, s));
  else if ((st === 'taken' || st === 'empty') && (s.form || !['key', 'files', 'vault'].includes(s.kind))) k.note(p, s.floor, -s.hx * 0.84, 0, front, st === 'taken');
  if (st === 'off') { p.dim = 0.6; for (let i = from; i < k.b.parts.length; i++) k.b.parts[i].dim = 0.6; }
  if (st === 'on' || st === 'off') made.signal = signal(k, p, s, st === 'on');
  if (st === 'locked') made.chains = chains(k, p, s);
  return made;
}

// ---------------------------------------------------------------- the moment it happens

export type Effect = 'taken' | 'revealed' | 'locked' | 'switched';
export function effectOf(from: ItemState | undefined, to: ItemState | undefined): Effect | null {
  if (from === to) return null;
  if (from === 'mystery') return 'revealed';
  if (to === 'taken') return 'taken'; if (to === 'locked') return 'locked'; if (to === 'on' || to === 'off') return 'switched';
  return null;
}
const ease = (t: number) => t * t * (3 - 2 * t), clamp = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Builds what leaves the scene, and returns how it moves. t runs from 0 to 1. */
export function makeEffect(k: Kit, slab: Part, s: Slot, what: Effect, item: Part, made: Made): (t: number) => void {
  const runs: ((t: number) => void)[] = [], b = k.b;
  if (what === 'revealed') { // the sheet is tugged, slides off to the front and sinks away
    const q = b.newPart(slab, s.x, 0, s.z + drapeZ(s)); b.on(q, s.floor, () => drape(b)); k.pool(q, s.floor, 0, 0.03, 0.1, 2.8, 2.2, '#ffb04a', 1, 3);
    runs.push((t) => {
      const tug = ease(clamp(t / 0.22)), fall = ease(clamp((t - 0.16) / 0.52)), gone = ease(clamp((t - 0.66) / 0.34));
      q.node.position.set(s.x + fall * 0.34, tug * 0.1 * (1 - fall), s.z + drapeZ(s) + fall * 0.5); q.node.rotation.set(fall * 0.12, fall * 0.5, tug * -0.09 * (1 - fall)); q.node.scale.set(1 + fall * 0.16, Math.max(0.001, 1 - fall * 0.93), 1 + fall * 0.2); q.fade = gone; q.glow = 1 - fall; if (t >= 1) q.node.scale.setScalar(0.001);
      item.node.scale.multiplyScalar(0.3 + 0.7 * ease(clamp((t - 0.24) / 0.42)));
    });
  }
  if (what === 'taken' || (what === 'revealed' && s.state === 'taken')) { // it lifts out of its place, turns once in the light and is gone
    const wall = s.z < -2.2, y = s.kind === 'key' ? [1.72, 1.42, 1.5][s.variant] : Math.min(1.5, s.h * 0.55), z = wall ? s.z - s.hz + (s.kind === 'key' ? 0.42 : 1.0) : s.z + (s.kind === 'key' ? 0.1 : 0.3), q = b.newPart(slab, s.x, y, z), late = what === 'taken' ? 0 : 0.35;
    b.on(q, s.floor, () => valuable(k, s.kind)); k.halo(q, s.floor, 0, 0, -0.08, 0.62, '#ffbb4e', 0.95, 3);
    runs.push((t0) => {
      const t = clamp((t0 - late) / (1 - late)), up = ease(clamp((t - 0.12) / 0.88)), gone = ease(clamp((t - 0.6) / 0.4));
      q.node.position.set(s.x, y + up * 0.82, z + ease(clamp(t / 0.5)) * 0.32); q.node.rotation.set(0, up * 2.6, Math.sin(clamp(t / 0.3) * Math.PI * 3) * 0.12 * (1 - up)); q.node.scale.setScalar(t0 >= 1 || t <= 0 && late ? 0.001 : 1 + up * 0.12); q.fade = gone; q.glow = 1 - gone; q.hi = 0.9;
    });
  }
  const c = made.chains; if (c && (what === 'locked' || s.state === 'locked')) runs.push((t) => { const f = clamp(t / 0.55), drop = f < 0.7 ? 1 - (f / 0.7) ** 2 : Math.sin(((f - 0.7) / 0.3) * Math.PI) * 0.06; c.node.position.y = drop * 0.75; c.fade = clamp(1 - t * 5); });
  const l = made.signal; if (l && (what === 'switched' || s.state === 'on' || s.state === 'off')) runs.push((t) => { const u = clamp(t / 0.5); l.node.scale.set(1, Math.max(0.001, 1 + (u - 1) ** 3 * 1.9 + (u - 1) ** 2 * 0.9), 1); l.glow = u + Math.sin(u * Math.PI) * 1.4; });
  return (t) => { for (const r of runs) r(t); };
}

function valuable(k: Kit, kind: ItemKind) {
  const b = k.b, card = (w: number, h: number, art: keyof typeof ART, edge: Paint = SHEET) => { b.box(0, -h / 2, 0, w + 0.03, h, 0.03, edge, 0.008); for (const a of [0, Math.PI]) b.at(0, 0, 0, () => b.card(0, 0, 0.017, w, h, PICTURE, ART[art]), a); };
  if (kind === 'files' || kind === 'program' || kind === 'screen') { b.box(0, -0.2, -0.02, 0.46, 0.4, 0.025, OCHRE, 0.01); b.box(-0.12, 0.19, -0.02, 0.16, 0.05, 0.025, OCHRE, 0.01); b.at(0.02, 0.03, 0.01, () => card(0.32, 0.4, 'paper')); }
  else if (kind === 'mail') card(0.42, 0.28, 'envelope'); else if (kind === 'person') { card(0.4, 0.28, 'card'); b.rod([-0.05, 0.14, 0], [-0.12, 0.4, 0], 0.012, fabric('#2f8a7c'), 0.012, 5); b.rod([0.05, 0.14, 0], [0.12, 0.4, 0], 0.012, fabric('#2f8a7c'), 0.012, 5); }
  else if (kind === 'vault') { b.box(0, -0.22, 0, 0.36, 0.44, 0.1, RED, 0.02); b.box(0.012, -0.205, 0, 0.35, 0.41, 0.075, SHEET, 0); for (const a of [0, Math.PI]) b.at(0, 0, 0, () => b.torus(0, 0, 0.052, 0.075, 0.014, BRASS, 16, 5), a); }
  else bigKey(k, 0, 0, 0, 0.72, BRASS, -Math.PI / 2);
}
