import { BoxGeometry, CanvasTexture, Color, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Vector3 } from 'three';
import { HOSTS } from '../sim/world';
import { bake } from './bake';
import { BRIDGES, CABLES, DOCK, ISLANDS, islandHalf, lotOf, QUAY, ROAD, SIDEWALK, xLine, zLine, type Island } from './layout';
import { Crowd, type Models } from './lod';
import { createProp } from './props';
import { rng } from './rng';

let PX = 14;

interface Spot { x: number; z: number; y?: number }
/** A piece of wall: its middle, the way it faces, and how much it is stretched to fit. */
interface Bay { x: number; z: number; turn: number; stretch: number }
/** Length of one bay of quay wall as modelled. */
const BAY = 5.2;
/** Cranes on the port's own quay. They need room to swing. */
const CRANES = [{ x: 91, z: 114.6 }, { x: 122, z: 114.6 }];

function lampsFor(i: Island): Spot[] {
  const out: Spot[] = [], off = ROAD / 2 + 0.55;
  for (let r = 0; r <= i.rows; r++) for (let c = 0; c < i.cols; c++) for (const f of [0.22, 0.78]) {
    out.push({ x: xLine(i, c) + i.pitch * f, z: zLine(i, r) + (c % 2 ? off : -off) });
  }
  for (let c = 0; c <= i.cols; c++) for (let r = 0; r < i.rows; r++) out.push({ x: xLine(i, c) + (r % 2 ? off : -off), z: zLine(i, r) + i.pitch / 2 });
  return out;
}

/** Paints one island from above: streets, crossings, pavements, yards, and the light the street lamps throw. */
function paint(i: Island, lamps: Spot[]): { map: CanvasTexture; light: CanvasTexture } {
  const { hx, hz } = islandHalf(i), w = Math.round(hx * 2 * PX), h = Math.round(hz * 2 * PX);
  const make = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d')!; };
  const g = make(), l = make(), r = rng(i.cols * 100 + i.rows);
  const X = (x: number) => (x - i.cx + hx) * PX, Z = (z: number) => (z - i.cz + hz) * PX;
  const rect = (x: number, z: number, rw: number, rd: number, color: string) => { g.fillStyle = color; g.fillRect(X(x), Z(z), rw * PX, rd * PX); };

  g.fillStyle = '#6e6a62'; g.fillRect(0, 0, w, h); // quay paving
  g.strokeStyle = 'rgba(30,30,32,.28)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += PX * 1.5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += PX * 1.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

  const x0 = xLine(i, 0), x1 = xLine(i, i.cols), z0 = zLine(i, 0), z1 = zLine(i, i.rows), R = ROAD / 2;
  rect(x0 - R, z0 - R, x1 - x0 + ROAD, z1 - z0 + ROAD, '#3a3d42');
  for (const b of BRIDGES) for (const [id, x, z] of [[b.a, b.ax, b.az], [b.b, b.bx, b.bz]] as const) {
    if (id !== i.id) continue;
    if (b.az === b.bz) rect(b.a === id ? x : x - R - QUAY, z - R, R + QUAY, ROAD, '#3a3d42');
    else rect(x - R, b.a === id ? z : z - R - QUAY, ROAD, R + QUAY, '#3a3d42');
  }
  for (let k = 0; k < (w * h) / 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 5); }

  g.fillStyle = 'rgba(226,218,196,.62)'; // lane dashes
  for (let row = 0; row <= i.rows; row++) for (let c = 0; c < i.cols; c++) for (let d = ROAD; d < i.pitch - ROAD + 1; d += 2.2) g.fillRect(X(xLine(i, c) + d - 0.2), Z(zLine(i, row)) - 1, 1.1 * PX, 2);
  for (let c = 0; c <= i.cols; c++) for (let row = 0; row < i.rows; row++) for (let d = ROAD; d < i.pitch - ROAD + 1; d += 2.2) g.fillRect(X(xLine(i, c)) - 1, Z(zLine(i, row) + d - 0.2), 2, 1.1 * PX);
  g.fillStyle = 'rgba(232,226,208,.7)'; // crossings
  for (let c = 0; c <= i.cols; c++) for (let row = 0; row <= i.rows; row++) for (let k = -2; k <= 2; k++) {
    const x = xLine(i, c), z = zLine(i, row);
    if (c < i.cols) g.fillRect(X(x + R + 0.35), Z(z + k * 0.85 - 0.24), 1.15 * PX, 0.48 * PX);
    if (row < i.rows) g.fillRect(X(x + k * 0.85 - 0.24), Z(z + R + 0.35), 0.48 * PX, 1.15 * PX);
  }

  for (const host of HOSTS.filter((q) => q.segment === i.id)) {
    const lot = lotOf(host.id), s = lot.size, block = s + SIDEWALK * 2;
    rect(lot.cx - block / 2, lot.cz - block / 2, block, block, '#8b867b');
    rect(lot.cx - block / 2 + 0.2, lot.cz - block / 2 + 0.2, block - 0.4, block - 0.4, '#7b776e');
    const green = i.id === 'office' && r() < 0.6;
    rect(lot.cx - s / 2, lot.cz - s / 2, s, s, green ? '#3d5243' : '#625f59');
    g.save(); g.filter = `blur(${PX * 0.8}px)`; g.fillStyle = 'rgba(8,10,14,.6)'; // contact shadow
    g.fillRect(X(lot.cx - s / 2), Z(lot.cz - s / 2), s * PX, s * PX); g.restore();
    const n = s - 1.5; rect(lot.cx - n / 2, lot.cz - n / 2, n, n, green ? '#4a5f4e' : '#6a665e'); g.strokeStyle = 'rgba(20,22,26,.3)'; for (let d = 1.5; d < n; d += 1.5) { g.beginPath(); g.moveTo(X(lot.cx - n / 2 + d), Z(lot.cz - n / 2)); g.lineTo(X(lot.cx - n / 2 + d), Z(lot.cz + n / 2)); g.moveTo(X(lot.cx - n / 2), Z(lot.cz - n / 2 + d)); g.lineTo(X(lot.cx + n / 2), Z(lot.cz - n / 2 + d)); g.stroke(); } // a paved yard, for the moments in which the building steps aside
  }

  l.fillStyle = '#000'; l.fillRect(0, 0, w, h); l.globalCompositeOperation = 'lighter';
  const pool = (x: number, z: number, rad: number, a: number, rgb: string) => {
    const q = l.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad * PX);
    q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.35, `rgba(${rgb},${a * 0.42})`); q.addColorStop(1, `rgba(${rgb},0)`);
    l.fillStyle = q; l.fillRect(X(x - rad), Z(z - rad), rad * 2 * PX, rad * 2 * PX);
  };
  for (const s of lamps) pool(s.x, s.z, 6.4, 0.62, '255,140,58');
  for (const host of HOSTS.filter((q) => q.segment === i.id)) { const lot = lotOf(host.id); pool(lot.cx, lot.cz + lot.size / 2 + 0.6, 5, 0.3, '255,160,84'); }

  const map = new CanvasTexture(g.canvas), light = new CanvasTexture(l.canvas);
  map.colorSpace = light.colorSpace = SRGBColorSpace; map.anisotropy = light.anisotropy = 8;
  return { map, light };
}

export function createGround(px: number, models: Models): { group: Group; /** Trees and lamps, left out of the reflection. */ detail: Group; /** Moves what lives on the quays, and draws in full what is near the camera. */ tick(time: number, eye: Vector3): void; lampLight: { set(v: number): void }; /** Takes street furniture away from in front of an open building, or puts it all back. */ clearFront(at: { x: number; z: number; size: number } | null): void } {
  PX = px;
  const group = new Group(), lampMats: MeshStandardMaterial[] = [];
  const stone = new MeshStandardMaterial({ color: '#57534c', roughness: 0.95 });
  const walls: Bay[] = [], copings: Bay[] = [];
  const allLamps: Spot[] = [], trees: (Spot & { s: number })[] = [], cargo: (Spot & { turn: number })[] = [], bollards: Spot[] = [], r = rng(77);

  for (const i of ISLANDS) {
    const { hx, hz } = islandHalf(i), lamps = lampsFor(i); allLamps.push(...lamps.map((s) => ({ ...s, y: i.y })));
    const { map, light } = paint(i, lamps);
    const mat = new MeshStandardMaterial({ map, roughness: 0.92, emissiveMap: light, emissive: new Color('#ffffff'), emissiveIntensity: 0.42 });
    lampMats.push(mat);
    const top = new Mesh(new PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2), mat);
    top.position.set(i.cx, i.y, i.cz); top.receiveShadow = true; group.add(top);
    if (i.id === 'cloud') continue; // the platform under it is a Blender model
    const base = new Mesh(new BoxGeometry(hx * 2, 6, hz * 2), stone); base.position.set(i.cx, -3.02, i.cz); group.add(base);

    // Low harbor wall, left open where a bridge lands.
    const row = (into: Bay[], horizontal: boolean, fixed: number, from: number, to: number, out: number, skip: readonly number[] = []) => {
      const n = Math.max(1, Math.round((to - from) / BAY)), step = (to - from) / n; for (let k = 0; k < n; k++) { const mid = from + (k + 0.5) * step; if (skip.some((q) => Math.abs(q - mid) < 4)) continue; into.push({ x: horizontal ? mid : fixed, z: horizontal ? fixed : mid, turn: horizontal ? (out > 0 ? 0 : Math.PI) : out * Math.PI / 2, stretch: step / BAY }); }
    };
    const side = (horizontal: boolean, fixed: number, from: number, to: number) => {
      const gaps = BRIDGES.flatMap((b) => [[b.a, b.ax, b.az], [b.b, b.bx, b.bz]] as const)
        .filter(([id, x, z]) => id === i.id && Math.abs((horizontal ? z : x) - fixed) < ROAD / 2 + QUAY + 0.5 && (BRIDGES.some((b) => (horizontal ? b.ax === b.bx : b.az === b.bz) && (b.ax === x || b.bx === x) && (b.az === z || b.bz === z))))
        .map(([, x, z]) => (horizontal ? x : z)).sort((p, q) => p - q);
      if (i.id === 'edge' && horizontal && fixed > i.cz) { gaps.push(DOCK.x, DOCK.x + 6); gaps.sort((p, q) => p - q); }
      const out = fixed > (horizontal ? i.cz : i.cx) ? 1 : -1, bridge = new Set(BRIDGES.flatMap((b) => (horizontal ? [b.ax, b.bx] : [b.az, b.bz])));
      row(walls, horizontal, fixed + out * 0.43, from, to, out, gaps.filter((q) => bridge.has(q))); // a bridge brings its own pier
      let at = from;
      for (const q of [...gaps, Infinity]) {
        const half = ROAD / 2 + (bridge.has(q) ? 1.85 : 0.4), end = Math.min(to, q - half), len = end - at; // the towers of a bridge take more room than its road
        if (len > 0.5) row(copings, horizontal, fixed, at, end, out);
        at = q + half;
      }
    };
    side(true, i.cz - hz + 0.35, i.cx - hx, i.cx + hx); side(true, i.cz + hz - 0.35, i.cx - hx, i.cx + hx);
    side(false, i.cx - hx + 0.35, i.cz - hz, i.cz + hz); side(false, i.cx + hx - 0.35, i.cz - hz, i.cz + hz);

    for (let x = i.cx - hx + 3; x < i.cx + hx - 2; x += 5.2) for (const z of [i.cz - hz + 2, i.cz + hz - 2]) {
      const clear = Math.abs(x - DOCK.x) > 5 && BRIDGES.every((b) => Math.min(Math.abs(b.ax - x), Math.abs(b.bx - x)) > 5 || b.az === b.bz);
      if (i.id === 'port') { if (clear && Math.round((x - i.cx) / 5.2) % 2 === 0) cargo.push({ x, z, turn: Math.PI / 2 }); continue; }
      if (clear && r() < 0.8) trees.push({ x: x + r() * 0.8, z, s: 0.8 + r() * 0.6 }); else if (clear) bollards.push({ x, z });
    }
    for (let z = i.cz - hz + 6; z < i.cz + hz - 5; z += 5.2) for (const x of [i.cx - hx + 2, i.cx + hx - 2]) {
      const clear = BRIDGES.every((b) => Math.min(Math.abs(b.az - z), Math.abs(b.bz - z)) > 5 || b.ax === b.bx);
      if (i.id === 'port') { if (clear && Math.round((z - i.cz) / 5.2) % 2 === 0) cargo.push({ x, z, turn: 0 }); continue; }
      if (clear && r() < 0.8) trees.push({ x, z: z + r() * 0.8, s: 0.8 + r() * 0.6 });
    }
    for (const host of HOSTS.filter((q) => q.segment === i.id)) {
      const lot = lotOf(host.id), e = lot.size / 2 + SIDEWALK * 0.45;
      for (const [dx, dz] of [[-e, -e], [e, -e], [e, e], [-e, e]]) if (r() < (i.id === 'port' ? 0.12 : 0.55)) trees.push({ x: lot.cx + dx, z: lot.cz + dz, s: 0.55 + r() * 0.35 });
    }
  }

  // The pylons of the cable cars stand on four feet, and no tree grows through them.
  for (const c of CABLES) for (let k = trees.length - 1; k >= 0; k--) if (Math.abs(Math.abs(trees[k].x - c.a.x) - 3.1) < 1.1 && Math.abs(Math.abs(trees[k].z - c.a.z) - 3.1) < 1.1) trees.splice(k, 1);
  const detail = new Group(); group.add(detail);
  const m = new Matrix4(), turn = new Matrix4(), power = { value: 1 }, crowds: Crowd[] = [], lampGlow = { glow: { Light: [2.6, 1.25, 0.42], Lamp: [1.6, 0.6, 0.12], Window: [1.35, 0.8, 0.34] } } as const;
  /** Puts copies of a model on the street. Those marked loose can be taken away from in front of an open building. */
  const loose: Crowd[] = [], crowd = (name: string, count: number, look: ConstructorParameters<typeof Crowd>[3], reach?: number, fixed = false): Crowd | null => { if (!count || !models.has(name)) return null; const c = new Crowd(models, name, count, look, power, reach); crowds.push(c); if (!fixed) loose.push(c); detail.add(c.group); return c; };

  // The landing for the mail boat, joined to the quay, and the walls of the harbor
  const jetty = models.get('jetty'); if (jetty) { const mesh = createProp(jetty, 1, lampGlow, power); mesh.setMatrixAt(0, m.makeTranslation(DOCK.x + 6, 0, DOCK.z)); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  for (const [name, list, y] of [['quay-wall', walls, 0], ['quay-coping', copings, 0]] as const) { const c = crowd(name, list.length, {}, 60, true); if (c) { list.forEach((b, k) => c.set(k, m.makeRotationY(b.turn).multiply(turn.makeScale(b.stretch, 1, 1)).setPosition(b.x, y, b.z))); c.shadow = true; } }

  const greens = ['#5c7d58', '#6d8a52', '#86924c', '#a5863f'].map((c) => new Color(c));
  [1, 2, 3].forEach((kind, n) => {
    const mine = trees.filter((_, k) => k % 3 === n), c = crowd(`tree-${kind}`, mine.length, { tint: 'Leaf', coarse: true }); if (!c) return;
    mine.forEach((t, k) => { c.set(k, m.makeScale(t.s * 1.15, t.s * 1.25, t.s * 1.15).multiply(turn.makeRotationY(r() * 6.28)).setPosition(t.x, 0, t.z)); c.tint(k, greens[Math.floor(r() * 4)]); c.phase(k, 'Sway', r()); });
    c.shadow = true;
  });
  const free = cargo.filter((p) => CRANES.every((c) => Math.abs(c.x - p.x) > 8.6 || Math.abs(c.z - p.z) > 4)), stacks = crowd('container-stack', free.length, {}, 60);
  if (stacks) { free.forEach((p, k) => stacks.set(k, m.makeRotationY(p.turn + (k % 3 === 0 ? Math.PI : 0)).setPosition(p.x, 0, p.z))); stacks.shadow = true; }
  const busy = free.filter((_, k) => k % 3 === 1), trucks = crowd('forklift', busy.length, lampGlow);
  if (trucks) { busy.forEach((p, k) => { trucks.set(k, m.makeRotationY(p.turn + k).multiply(turn.makeScale(1.5, 1.5, 1.5)).setPosition(p.x + (p.turn ? 4 : 0), 0, p.z + (p.turn ? 0 : 4))); trucks.phase(k, 'Lift', k * 0.37); }); trucks.shadow = true; }
  const cranes = crowd('dock-crane', CRANES.length, lampGlow); if (cranes) { CRANES.forEach((p, k) => { cranes.set(k, m.makeTranslation(p.x, 0, p.z)); cranes.phase(k, 'Work', k * 0.45); }); cranes.shadow = true; }
  const lamps = crowd('lamp', allLamps.length, lampGlow, 60); if (lamps) allLamps.forEach((p, k) => lamps.set(k, m.makeRotationY(k % 2 ? Math.PI / 2 : 0).setPosition(p.x, p.y ?? 0, p.z)));
  const posts = crowd('bollard', bollards.length, {}); if (posts) bollards.forEach((p, k) => posts.set(k, m.makeTranslation(p.x, 0, p.z)));

  const clearFront = (at: { x: number; z: number; size: number } | null) => {
    for (const c of loose) c.hide(at && ((x, z) => Math.abs(x - at.x) < at.size * 0.62 + Math.max(0, z - at.z) * 0.42 && z > at.z + at.size * 0.2 && z < at.z + at.size * 3.4));
  };
  const tick = (time: number, eye: Vector3) => { for (const c of crowds) { c.run('Sway', time); c.run('Lift', time); c.run('Work', time); c.aim(eye); } };
  bake(group);
  return { group, detail, clearFront, tick, lampLight: { set: (v) => { for (const q of lampMats) q.emissiveIntensity = 0.42 * v; power.value = v; } } };
}
