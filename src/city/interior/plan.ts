import type { Inside, ItemKind } from '../../content/types';
import type { Section } from '../outline';
import { rng } from '../rng';

/**
 * The plan of a cutaway, in "dollhouse units": a person is 1.65 tall. Pure numbers, no graphics,
 * so the whole layout can be tested. Rooms are fitted into the real building; the building never changes size.
 */

export const STOREY = 3.12;
export const SLAB = 0.3;
/** Width one clickable thing needs. */
export const PITCH = 2.05;
/** Width of a room that holds n things. */
export const widthFor = (n: number) => Math.max(n, 3) * PITCH + 0.4;

/** One room, in dollhouse units: left, right, floor, height with its ceiling slab, back wall, and the plane it is cut open at. */
export interface Room { x0: number; x1: number; y: number; h: number; zb: number; zf: number; /** Tells part of the story, and holds clickable things. */ story: boolean; /** 0 at the bottom of the building, 1 at the top. */ up: number }
/** All rooms of a building. The first ones are the story's floors, bottom to top; quieter rooms follow. */
export interface Plan { rooms: Room[]; story: number; scale: number; top: number }

/** Chooses which rooms the story happens in: one at street level, one at the top, the rest spread between. */
export function planOf(sec: Section, floors: number, need: number): Plan {
  const s = sec.scale, top = sec.outline.top, all = sec.cells.map((c) => ({ x0: c.x0 / s, x1: c.x1 / s, y: c.y / s, h: c.h / s, zb: c.zb / s, zf: c.zf / s, story: false, up: c.y / top })), deepest = Math.max(...all.map((r) => r.zf - r.zb));
  const good = all.filter((r) => r.x1 - r.x0 >= need - 0.01 && r.zf - r.zb > Math.min(3.3, deepest * 0.9)), pool = (good.length >= floors ? good : [...all].sort((p, q) => (q.x1 - q.x0) * (q.zf - q.zb) - (p.x1 - p.x0) * (p.zf - p.zb)).slice(0, floors)).sort((p, q) => p.y - q.y || Math.abs(p.x0 + p.x1) - Math.abs(q.x0 + q.x1)), story: Room[] = [];
  for (let f = 0; f < floors; f++) { const i = floors < 2 ? 0 : Math.round((f * (pool.length - 1)) / (floors - 1)), r = pool[i]; if (!r) break; r.story = true; story.push(r); }
  return { rooms: [...story, ...all.filter((r) => !r.story)], story: story.length, scale: s, top: top / s };
}
/** Plain rooms on top of each other, for tests. */
export function boxPlan(floors: number, width = 10.9, scale = 0.7): Plan { return { rooms: Array.from({ length: floors }, (_, f) => ({ x0: -width / 2, x1: width / 2, y: 0.45 + f * STOREY, h: STOREY, zb: -4, zf: 1, story: true, up: f / floors })), story: floors, scale, top: 0.45 + floors * STOREY + 1 }; }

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

export function layout(inside: LiveInside, plan: Plan, memory?: Memory): Slot[] {
  const known = memory?.get(inside.host), homes = inside.floors.map((fl, f) => fl.items.map((it, i) => { const was = known?.[f]?.[i]; return was && it.kind === 'key' && it.state ? was : it.kind; })); memory?.set(inside.host, homes);
  const seen: Partial<Record<ItemKind, number>> = {}, out: Slot[] = [], start = hash(inside.host);
  inside.floors.forEach((fl, f) => {
    const at = plan.rooms[f], left = at.x0 + 0.12, right = at.x1 - 0.1, n = fl.items.length, step = (right - left) / Math.max(1, n), r = rng(start + f * 101);
    fl.items.forEach((it, i) => {
      const home = homes[f][i], count = seen[home] ?? start % 3; seen[home] = count + 1;
      const variant = count % 3, s = SIZE[home][variant], hx = Math.min(s.w / 2, step / 2 - 0.03), hz = s.d / 2;
      const free = step / 2 - hx, x = left + step * (i + 0.5) + (r() - 0.5) * Math.min(free, 0.5);
      const z = s.wall ? at.zb + 0.12 + hz : Math.min(at.zf - 0.4 - hz, at.zb + 2.85 + ((i + f) % 2) * 0.4 + (r() - 0.5) * 0.2);
      const own = home === it.kind ? variant : s.wall ? 0 : 1;
      out.push({ floor: f, item: i, kind: it.kind, variant: own, home, state: it.state, prize: !!it.prize, x, y: at.y, z, hx, hz, h: it.state === 'mystery' ? 1.7 : SIZE[it.kind][own].h, wall: s.wall, seed: (start + f * 977 + i * 131) >>> 0 });
    });
  });
  return out;
}

// ---------------------------------------------------------------- choreography

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Arrives, goes past by a few percent, and settles. */
export const settle = (t: number, over = 1.1) => { const u = t - 1; return t <= 0 ? 0 : 1 + (over + 1) * u * u * u + over * u * u; };

/** How far along each stage is, for a room that sits `up` (0 to 1) in the building. Every value only grows with progress, so playing it backwards closes the building. */
export const stage = {
  /** The front is drawn up like a curtain. 0 closed, 1 open to the top. */
  curtain: (p: number) => { const t = span(p, 0.03, 0.62); return t * t * (3 - 2 * t); },
  lamp: (p: number, up: number) => span(p, 0.1 + up * 0.46, 0.22 + up * 0.46),
  dress: (p: number, up: number, k: number) => span(p, 0.12 + up * 0.46 + k * 0.03, 0.28 + up * 0.46 + k * 0.03),
  item: (p: number, up: number, i: number) => span(p, 0.2 + up * 0.46 + i * 0.035, 0.36 + up * 0.46 + i * 0.035),
};
