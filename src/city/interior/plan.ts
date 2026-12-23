import type { Inside, ItemKind } from '../../content/types';
import { rng } from '../rng';

/**
 * The plan of a cutaway, in "dollhouse units": one unit is roughly 1.1 m, a person is 1.65 tall. Pure numbers, no graphics,
 * so the whole layout can be tested. The finished model is scaled evenly to fit the lot.
 */

export const W = 13;            // outside width
export const BACK = -4.25;      // outside face of the back wall
export const FRONT = 4.7;       // edge of the forecourt
export const WALL = 0.25;
export const OPEN_Z = 1.0;      // where the front opens
export const BASE = 0.45;       // height of the plinth
export const STOREY = 3.15;
export const SLAB = 0.3;
export const ROOF = 1.35;       // roof slab, cornice and parapet; tanks and masts stand higher
export const CLEAR = STOREY - SLAB;
export const IN_L = -W / 2 + WALL, IN_R = W / 2 - WALL, IN_BACK = BACK + WALL;
export const LIFT = { x: IN_L + 0.86, z: IN_BACK + 0.86, half: 0.8 };
/** Items stand between the lift and the right-hand wall. */
export const ITEMS_L = LIFT.x + LIFT.half + 0.16, ITEMS_R = IN_R - 0.12;
export const MAX_WIDER = 1.35;

export const floorY = (f: number) => BASE + f * STOREY;
export const topOf = (floors: number) => BASE + floors * STOREY;

export type ItemState = 'mystery' | 'taken' | 'empty' | 'locked' | 'on' | 'off';
/** A room whose things may have been changed by the game. A plain Inside is one too. */
export interface LiveInside { host: string; floors: { name: string; about: string; items: (Inside['floors'][number]['items'][number] & { state?: ItemState })[] }[] }

export interface Slot {
  floor: number; item: number; kind: ItemKind; variant: number; prize: boolean;
  /** Center of the item's foot, and its half size. */
  x: number; y: number; z: number; hx: number; hz: number; h: number;
  /** True when it stands against the back wall. */
  wall: boolean;
  seed: number;
  state?: ItemState;
  /** What stood here first. The furniture around it follows this, so a room never rearranges itself when something is taken. */
  home: ItemKind;
}

/** Width, height and depth of every model, per variant. A model never leaves this box. */
export const SIZE: Record<ItemKind, { wall: boolean; w: number; h: number; d: number }[]> = {
  door: [{ wall: true, w: 1.72, h: 2.62, d: 1.3 }, { wall: true, w: 1.9, h: 2.62, d: 1.3 }, { wall: true, w: 1.84, h: 2.66, d: 1.2 }],
  person: [{ wall: false, w: 1.9, h: 1.72, d: 1.7 }, { wall: false, w: 1.5, h: 1.85, d: 1.3 }, { wall: false, w: 1.86, h: 1.85, d: 1.4 }],
  key: [{ wall: true, w: 1.8, h: 2.35, d: 0.8 }, { wall: false, w: 1.1, h: 2.0, d: 1.1 }, { wall: false, w: 1.8, h: 1.95, d: 1.0 }],
  files: [{ wall: true, w: 1.8, h: 2.3, d: 1.5 }, { wall: true, w: 1.9, h: 1.95, d: 1.35 }, { wall: true, w: 1.9, h: 2.5, d: 1.2 }],
  program: [{ wall: false, w: 1.9, h: 2.1, d: 1.3 }, { wall: false, w: 1.8, h: 2.1, d: 1.3 }, { wall: true, w: 1.9, h: 2.35, d: 1.0 }],
  screen: [{ wall: false, w: 1.9, h: 1.95, d: 1.2 }, { wall: true, w: 1.9, h: 2.5, d: 0.9 }, { wall: false, w: 1.8, h: 2.15, d: 1.0 }],
  vault: [{ wall: true, w: 1.9, h: 2.45, d: 2.1 }, { wall: true, w: 1.8, h: 1.9, d: 2.35 }, { wall: true, w: 1.92, h: 2.5, d: 1.6 }],
  mail: [{ wall: true, w: 1.9, h: 2.3, d: 1.1 }, { wall: false, w: 1.7, h: 1.85, d: 1.2 }, { wall: true, w: 1.9, h: 2.4, d: 1.2 }],
  robot: [{ wall: false, w: 1.3, h: 1.75, d: 1.2 }, { wall: false, w: 1.3, h: 1.9, d: 1.1 }, { wall: false, w: 1.8, h: 2.1, d: 1.3 }],
  camera: [{ wall: true, w: 1.6, h: 2.6, d: 1.3 }, { wall: false, w: 1.5, h: 2.0, d: 1.4 }, { wall: true, w: 1.5, h: 2.6, d: 1.3 }],
  pipe: [{ wall: true, w: 1.9, h: 2.7, d: 0.9 }, { wall: true, w: 1.9, h: 2.7, d: 1.0 }, { wall: true, w: 1.9, h: 2.7, d: 0.9 }],
};

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Remembers what stood where, per host. */
export type Memory = Map<string, ItemKind[][]>;

export function layout(inside: LiveInside, memory?: Memory): Slot[] {
  const known = memory?.get(inside.host), homes = inside.floors.map((fl, f) => fl.items.map((it, i) => { const was = known?.[f]?.[i]; return was && it.kind === 'key' && it.state ? was : it.kind; })); memory?.set(inside.host, homes);
  const seen: Partial<Record<ItemKind, number>> = {}, out: Slot[] = [], start = hash(inside.host);
  inside.floors.forEach((fl, f) => {
    const n = fl.items.length, step = (ITEMS_R - ITEMS_L) / Math.max(1, n), r = rng(start + f * 101);
    fl.items.forEach((it, i) => {
      const home = homes[f][i], count = seen[home] ?? start % 3; seen[home] = count + 1;
      const variant = count % 3, s = SIZE[home][variant], hx = Math.min(s.w / 2, step / 2 - 0.03), hz = s.d / 2;
      const free = step / 2 - hx, x = ITEMS_L + step * (i + 0.5) + (r() - 0.5) * Math.min(free, 0.5);
      const z = s.wall ? IN_BACK + 0.12 + hz : Math.min(OPEN_Z - 0.45 - hz, -1.15 + ((i + f) % 2) * 0.4 + (r() - 0.5) * 0.2);
      const own = home === it.kind ? variant : s.wall ? 0 : 1;
      out.push({ floor: f, item: i, kind: it.kind, variant: own, home, state: it.state, prize: !!it.prize, x, y: floorY(f), z, hx, hz, h: it.state === 'mystery' ? 1.7 : SIZE[it.kind][own].h, wall: s.wall, seed: (start + f * 977 + i * 131) >>> 0 });
    });
  });
  return out;
}

export interface Fit { scale: number; width: number; depth: number; height: number }
export function fit(width: number, depth: number, floors: number): Fit {
  const scale = Math.min((width * MAX_WIDER) / (W + 0.6), (depth * MAX_WIDER) / (FRONT - BACK), 17 / W);
  return { scale, width: W * scale, depth: (FRONT - BACK) * scale, height: (topOf(floors) + ROOF) * scale };
}

// ---------------------------------------------------------------- choreography

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Arrives, goes past by a few percent, and settles. */
export const settle = (t: number, over = 1.1) => { const u = t - 1; return t <= 0 ? 0 : 1 + (over + 1) * u * u * u + over * u * u; };

/** How far along each stage is. Every value only grows with progress, so playing it backwards closes the building. */
export const stage = {
  shell: (p: number) => smooth(span(p, 0, 0.22)),
  leaf: (p: number) => smooth(span(p, 0.2, 0.56)),
  slab: (p: number, f: number) => span(p, 0.2 + f * 0.075, 0.42 + f * 0.075),
  lift: (p: number) => smooth(span(p, 0.34, 0.6)),
  dress: (p: number, f: number, k: number) => span(p, 0.4 + f * 0.075 + k * 0.03, 0.55 + f * 0.075 + k * 0.03),
  lamp: (p: number, f: number) => span(p, 0.46 + f * 0.09, 0.56 + f * 0.09),
  item: (p: number, f: number, i: number) => span(p, 0.5 + f * 0.075 + i * 0.03, 0.655 + f * 0.075 + i * 0.03),
};
