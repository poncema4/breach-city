import type { SegmentId } from '../sim/types';
import { HOSTS, HOST_BY_ID } from '../sim/world';

/** The city plan. Pure geometry, no graphics: where everything stands and how to get from one place to another. */

export interface Vec3 { x: number; y: number; z: number }

export interface Island {
  id: SegmentId; label: string; cx: number; cz: number; cols: number; rows: number; pitch: number;
  /** Height of the ground. Only the cloud is not at zero. */
  y: number;
}

export const ROAD = 5;
export const QUAY = 4.5;
export const SIDEWALK = 1.3;
export const WATER_Y = -3.2;

export const ISLANDS: Island[] = [
  { id: 'office', label: 'Office island', cx: -62, cz: -10.5, cols: 5, rows: 5, pitch: 17, y: 0 },
  { id: 'core', label: 'Server island', cx: 67.5, cz: -14, cols: 4, rows: 3, pitch: 24, y: 0 },
  { id: 'edge', label: 'Harbor gate', cx: -6.5, cz: 62, cols: 5, rows: 1, pitch: 20, y: 0 },
  { id: 'cloud', label: 'Cloud platform', cx: 0, cz: -98, cols: 3, rows: 2, pitch: 18, y: 30 },
  { id: 'port', label: 'Container port', cx: 113.5, cz: 88, cols: 4, rows: 2, pitch: 22, y: 0 },
];
export const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map((i) => [i.id, i])) as Record<SegmentId, Island>;

export const xLine = (i: Island, c: number) => i.cx - (i.cols * i.pitch) / 2 + c * i.pitch;
export const zLine = (i: Island, r: number) => i.cz - (i.rows * i.pitch) / 2 + r * i.pitch;

export function islandHalf(i: Island): { hx: number; hz: number } {
  return { hx: (i.cols * i.pitch) / 2 + ROAD / 2 + QUAY, hz: (i.rows * i.pitch) / 2 + ROAD / 2 + QUAY };
}

export interface Lot { cx: number; y: number; cz: number; size: number }

export function lotOf(hostId: string): Lot {
  const h = HOST_BY_ID.get(hostId)!;
  const i = ISLAND_BY_ID[h.segment];
  return { cx: xLine(i, h.lot[0]) + i.pitch / 2, y: i.y, cz: zLine(i, h.lot[1]) + i.pitch / 2, size: i.pitch - ROAD - SIDEWALK * 2 };
}

export interface Bridge { id: string; ax: number; az: number; bx: number; bz: number; a: SegmentId; b: SegmentId }

const office = ISLAND_BY_ID.office, core = ISLAND_BY_ID.core, edge = ISLAND_BY_ID.edge, cloud = ISLAND_BY_ID.cloud, port = ISLAND_BY_ID.port;

/** Bridges run between road lines that line up exactly on both islands. */
export const BRIDGES: Bridge[] = [
  { id: 'office-core', ax: xLine(office, 5), az: zLine(office, 3), bx: xLine(core, 0), bz: zLine(core, 2), a: 'office', b: 'core' },
  { id: 'office-edge', ax: xLine(office, 4), az: zLine(office, 5), bx: xLine(edge, 1), bz: zLine(edge, 0), a: 'office', b: 'edge' },
  { id: 'core-edge', ax: xLine(core, 1), az: zLine(core, 3), bx: xLine(edge, 5), bz: zLine(edge, 0), a: 'core', b: 'edge' },
  { id: 'core-port', ax: xLine(core, 3), az: zLine(core, 3), bx: xLine(port, 1), bz: zLine(port, 0), a: 'core', b: 'port' },
];

export interface Cable { id: string; a: Vec3; /** Over the rim of the platform. */ rim: Vec3; b: Vec3; from: SegmentId }
const rimZ = cloud.cz + islandHalf(cloud).hz + 0.8;

/** Cable cars up to the cloud. A stopped cable car is a blocked cloud connection. */
export const CABLES: Cable[] = [
  { id: 'office-cloud', from: 'office', a: { x: xLine(office, 5), y: 0, z: zLine(office, 0) }, rim: { x: xLine(cloud, 0), y: cloud.y + 0.4, z: rimZ }, b: { x: xLine(cloud, 0), y: cloud.y, z: zLine(cloud, 2) } },
  { id: 'core-cloud', from: 'core', a: { x: xLine(core, 0), y: 0, z: zLine(core, 0) }, rim: { x: xLine(cloud, 3), y: cloud.y + 0.4, z: rimZ }, b: { x: xLine(cloud, 3), y: cloud.y, z: zLine(cloud, 2) } },
];

/** The part of a bridge that is actually over water. */
export function bridgeSpan(b: Bridge): { ax: number; az: number; bx: number; bz: number; length: number } {
  const total = Math.hypot(b.bx - b.ax, b.bz - b.az), inset = ROAD / 2 + QUAY;
  const ux = (b.bx - b.ax) / total, uz = (b.bz - b.az) / total;
  return { ax: b.ax + ux * inset, az: b.az + uz * inset, bx: b.bx - ux * inset, bz: b.bz - uz * inset, length: total - inset * 2 };
}

// ---------------------------------------------------------------- road graph

interface Node { x: number; y: number; z: number; out: { to: string; len: number; bridge?: string }[] }
const nodes = new Map<string, Node>();
const addNode = (id: string, x: number, z: number, y = 0) => { if (!nodes.has(id)) nodes.set(id, { x, y, z, out: [] }); };
const link = (a: string, b: string, bridge?: string) => {
  const p = nodes.get(a)!, q = nodes.get(b)!, len = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  p.out.push({ to: b, len, bridge }); q.out.push({ to: a, len, bridge });
};
const cross = (i: Island, c: number, r: number) => `${i.id}:${c}:${r}`;

for (const i of ISLANDS) {
  for (let r = 0; r <= i.rows; r++) for (let c = 0; c <= i.cols; c++) addNode(cross(i, c, r), xLine(i, c), zLine(i, r), i.y);
  for (let r = 0; r <= i.rows; r++) for (let c = 0; c <= i.cols; c++) {
    if (r < i.rows) link(cross(i, c, r), cross(i, c, r + 1));
    if (c < i.cols) {
      const host = HOSTS.find((h) => h.segment === i.id && h.lot[0] === c && h.lot[1] === r - 1);
      if (host) { // the building's front door is on the road along its south side
        addNode(host.id, xLine(i, c) + i.pitch / 2, zLine(i, r), i.y);
        link(cross(i, c, r), host.id); link(host.id, cross(i, c + 1, r));
      } else link(cross(i, c, r), cross(i, c + 1, r));
    }
  }
}
link(cross(office, 5, 3), cross(core, 0, 2), 'office-core');
link(cross(office, 4, 5), cross(edge, 1, 0), 'office-edge');
link(cross(core, 1, 3), cross(edge, 5, 0), 'core-edge');
link(cross(core, 3, 3), cross(port, 1, 0), 'core-port');
for (const [c, low, high] of [[CABLES[0], cross(office, 5, 0), cross(cloud, 0, 2)], [CABLES[1], cross(core, 0, 0), cross(cloud, 3, 2)]] as const) {
  addNode(`rim:${c.id}`, c.rim.x, c.rim.z, c.rim.y); link(low, `rim:${c.id}`, c.id); link(`rim:${c.id}`, high);
}

const mailDoor = nodes.get('mail')!;
export const DOCK: Vec3 = { x: mailDoor.x, y: 0, z: zLine(edge, 1) + ROAD / 2 + QUAY };
/** Where every attack from the internet starts: an unmarked ship outside the harbor. */
export const OUTSIDER: Vec3 = { x: -82, y: WATER_Y, z: 98 };
export const OUTSIDER_TURN = 0.9;
/** The tip of its radio mast. */
export const MAST: Vec3 = { x: OUTSIDER.x + Math.sin(OUTSIDER_TURN) * 3.4, y: WATER_Y + 20, z: OUTSIDER.z + Math.cos(OUTSIDER_TURN) * 3.4 };
/** Email and visitors arrive by sea: from that ship to the harbor gate's dock. */
export const SEA_LANE: Vec3[] = [
  { x: OUTSIDER.x + 5, y: WATER_Y + 0.5, z: OUTSIDER.z + 8 }, { x: -66, y: WATER_Y + 0.5, z: 115 }, { x: -46, y: WATER_Y + 0.5, z: 116 }, { x: -34, y: WATER_Y + 0.5, z: 106 },
  { x: DOCK.x, y: WATER_Y + 0.5, z: DOCK.z + 7 },
];
/** How far a boat sails before the rest of the way is over land. */
export const SEA_LENGTH = SEA_LANE.slice(1).reduce((sum, p, k) => sum + Math.hypot(p.x - SEA_LANE[k].x, p.z - SEA_LANE[k].z), 0);

/** The cloud is on the public internet, so it can be reached without crossing the harbor: a radio beam from the mast to a door on the platform. */
export function beam(to: Vec3): Vec3[] {
  return Array.from({ length: 17 }, (_, k) => { const f = k / 16; return { x: MAST.x + (to.x - MAST.x) * f, y: MAST.y + (to.y - MAST.y) * f + Math.sin(f * Math.PI) * 26, z: MAST.z + (to.z - MAST.z) * f }; });
}

export interface Route { points: Vec3[]; length: number; bridges: { id: string; start: number; end: number }[] }

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function route(from: string, to: string): Route {
  if (from === 'internet') {
    const sky = HOST_BY_ID.get(to)?.segment === 'cloud', land = route(sky ? to : 'mail', to);
    const points = sky ? [...beam(land.points[0]), ...land.points.slice(1)] : [...SEA_LANE, DOCK, ...land.points];
    let length = 0;
    for (let k = 1; k < points.length; k++) length += dist(points[k - 1], points[k]);
    return { points, length, bridges: [] };
  }
  if (from === to) { const n = nodes.get(from)!, p = { x: n.x, y: n.y, z: n.z }; return { points: [p], length: 0, bridges: [] }; }
  const best = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { id: string; bridge?: string }>();
  const open = new Set([from]);
  while (open.size) {
    let cur = '', d = Infinity;
    for (const id of open) if (best.get(id)! < d) { d = best.get(id)!; cur = id; }
    if (cur === to) break;
    open.delete(cur);
    for (const e of nodes.get(cur)!.out) {
      if (d + e.len < (best.get(e.to) ?? Infinity)) { best.set(e.to, d + e.len); prev.set(e.to, { id: cur, bridge: e.bridge }); open.add(e.to); }
    }
  }
  const ids = [to];
  while (ids[0] !== from) {
    const p = prev.get(ids[0]);
    if (!p) throw new Error(`No road from ${from} to ${to}`);
    ids.unshift(p.id);
  }
  const points = ids.map((id) => { const n = nodes.get(id)!; return { x: n.x, y: n.y, z: n.z }; });
  let length = 0;
  const bridges: Route['bridges'] = [];
  for (let k = 1; k < ids.length; k++) {
    const seg = dist(points[k - 1], points[k]);
    const b = prev.get(ids[k])!.bridge;
    if (b) bridges.push({ id: b, start: length + (b.endsWith('-cloud') ? 3 : ROAD / 2 + QUAY), end: length + seg - (b.endsWith('-cloud') ? 3 : ROAD / 2 + QUAY) });
    length += seg;
  }
  return { points, length, bridges };
}

/** Position and direction at a distance along a route. */
export function along(r: Route, d: number): { x: number; y: number; z: number; dx: number; dz: number } {
  let left = Math.max(0, Math.min(d, r.length));
  for (let k = 1; k < r.points.length; k++) {
    const a = r.points[k - 1], b = r.points[k], len = dist(a, b);
    if (left <= len || k === r.points.length - 1) {
      const f = len ? Math.min(1, left / len) : 0;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, dx: len ? (b.x - a.x) / len : 0, dz: len ? (b.z - a.z) / len : 1 };
    }
    left -= len;
  }
  const p = r.points[0];
  return { x: p.x, y: p.y, z: p.z, dx: 0, dz: 1 };
}
