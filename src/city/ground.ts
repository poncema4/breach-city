import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, 
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry, type Object3D,
} from 'three';
import { HOSTS } from '../sim/world';
import { bake } from './bake';
import { BRIDGES, DOCK, ISLANDS, islandHalf, lotOf, QUAY, ROAD, SIDEWALK, xLine, zLine, type Island } from './layout';
import { createProp } from './props';
import { rng } from './rng';

let PX = 14;

interface Spot { x: number; z: number; y?: number }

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

export function createGround(px: number, models: ReadonlyMap<string, Object3D>): { group: Group; /** Trees and lamps, left out of the reflection. */ detail: Group; lampLight: { set(v: number): void }; /** Takes street furniture away from in front of an open building, or puts it all back. */ clearFront(at: { x: number; z: number; size: number } | null): void } {
  PX = px;
  const group = new Group(), lampMats: MeshStandardMaterial[] = [];
  const stone = new MeshStandardMaterial({ color: '#57534c', roughness: 0.95 });
  const coping = new MeshStandardMaterial({ color: '#8f897c', roughness: 0.9 });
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
    const wall = (x: number, z: number, w: number, d: number) => { const m = new Mesh(new BoxGeometry(w, 0.55, d), coping); m.position.set(x, 0.27, z); m.castShadow = true; group.add(m); };
    const side = (horizontal: boolean, fixed: number, from: number, to: number) => {
      const gaps = BRIDGES.flatMap((b) => [[b.a, b.ax, b.az], [b.b, b.bx, b.bz]] as const)
        .filter(([id, x, z]) => id === i.id && Math.abs((horizontal ? z : x) - fixed) < ROAD / 2 + QUAY + 0.5 && (BRIDGES.some((b) => (horizontal ? b.ax === b.bx : b.az === b.bz) && (b.ax === x || b.bx === x) && (b.az === z || b.bz === z))))
        .map(([, x, z]) => (horizontal ? x : z)).sort((p, q) => p - q);
      if (i.id === 'edge' && horizontal && fixed > i.cz) { gaps.push(DOCK.x, DOCK.x + 6); gaps.sort((p, q) => p - q); }
      let at = from;
      for (const q of [...gaps, Infinity]) {
        const end = Math.min(to, q - ROAD / 2 - 0.4), len = end - at;
        if (len > 0.5) { const mid = at + len / 2; if (horizontal) wall(mid, fixed, len, 0.7); else wall(fixed, mid, 0.7, len); }
        at = q + ROAD / 2 + 0.4;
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

  // The mail pier
  const planks = ['#6b5440', '#75604a', '#5f4a38'].map((color) => new MeshStandardMaterial({ color, roughness: 0.95 })), part = (g: BufferGeometry, mat: MeshStandardMaterial, x: number, y: number, z: number) => { const q = new Mesh(g, mat); q.position.set(DOCK.x + 6 + x, y, DOCK.z + z); q.castShadow = q.receiveShadow = true; group.add(q); };
  for (let k = 0; k < 17; k++) part(new BoxGeometry(4.6, 0.2, 0.7), planks[(k * 2 + (k >> 2)) % 3], 0, -0.1, k * 0.78 - 0.2);
  for (const x of [-1.9, 1.9]) { part(new BoxGeometry(0.24, 0.3, 13), planks[2], x, -0.34, 6); for (const z of [1.2, 4.8, 8.4, 12]) part(new CylinderGeometry(0.24, 0.27, 5.4, 7), planks[2], x * 1.16, -1.9, z); }

  const detail = new Group(); group.add(detail);
  const m = new Matrix4(), turn = new Matrix4(), power = { value: 1 };
  const greens = ['#3f5f49', '#4c6d4c', '#5d7347', '#80703f'].map((c) => new Color(c));
  const kinds = [1, 2, 3].map((k) => models.get(`tree-${k}`)).filter((k) => !!k);
  if (kinds.length) kinds.forEach((kind, n) => {
    const mine = trees.filter((_, k) => k % kinds.length === n), mesh = createProp(kind, mine.length, { tint: 'Leaf' });
    mine.forEach((t, k) => { mesh.setMatrixAt(k, m.makeScale(t.s * 1.15, t.s * 1.25, t.s * 1.15).multiply(turn.makeRotationY(r() * 6.28)).setPosition(t.x, 0, t.z)); mesh.setColorAt(k, greens[Math.floor(r() * 4)]); });
    mesh.castShadow = mesh.receiveShadow = true; detail.add(mesh);
  });
  else {
    const crown = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshStandardMaterial({ roughness: 1, flatShading: true }), trees.length);
    trees.forEach((t, k) => { crown.setMatrixAt(k, m.makeScale(t.s * 1.25, t.s * 1.5, t.s * 1.25).setPosition(t.x, 1.1 + t.s * 1.35, t.z)); crown.setColorAt(k, greens[Math.floor(r() * 4)]); });
    crown.castShadow = true; detail.add(crown);
  }
  const boxes = models.get('container-stack'), lift = models.get('forklift');
  if (boxes && cargo.length) { const mesh = createProp(boxes, cargo.length, {}); cargo.forEach((p, k) => mesh.setMatrixAt(k, m.makeRotationY(p.turn + (k % 3 === 0 ? Math.PI : 0)).setPosition(p.x, 0, p.z))); mesh.castShadow = mesh.receiveShadow = true; detail.add(mesh); }
  if (lift && cargo.length) { const at = cargo.filter((_, k) => k % 3 === 1), mesh = createProp(lift, at.length, {}); at.forEach((p, k) => mesh.setMatrixAt(k, m.makeRotationY(p.turn + k).multiply(turn.makeScale(1.5, 1.5, 1.5)).setPosition(p.x + (p.turn ? 4 : 0), 0, p.z + (p.turn ? 0 : 4)))); mesh.castShadow = true; detail.add(mesh); }
  const lamp = models.get('lamp');
  if (lamp) { const mesh = createProp(lamp, allLamps.length, { glow: { Light: [2.6, 1.25, 0.42] } }, power); allLamps.forEach((p, k) => mesh.setMatrixAt(k, m.makeTranslation(p.x, p.y ?? 0, p.z))); detail.add(mesh); }

  const post = new InstancedMesh(new CylinderGeometry(0.2, 0.26, 0.8, 7), coping, bollards.length);
  bollards.forEach((p, k) => post.setMatrixAt(k, m.makeTranslation(p.x, 0.4, p.z))); group.add(post);
  // Everything loose on the streets: lamps, trees, containers, forklifts.
  const loose = detail.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh).map((mesh) => ({ mesh, home: mesh.instanceMatrix.array.slice() })), none = new Matrix4().makeScale(0, 0, 0).elements;
  const clearFront = (at: { x: number; z: number; size: number } | null) => {
    for (const { mesh, home } of loose) { const a = mesh.instanceMatrix.array; for (let k = 0; k < mesh.count; k++) { const x = home[k * 16 + 12], z = home[k * 16 + 14], near = at && Math.abs(x - at.x) < at.size * 0.62 + Math.max(0, z - at.z) * 0.42 && z > at.z + at.size * 0.2 && z < at.z + at.size * 3.4; for (let q = 0; q < 16; q++) a[k * 16 + q] = near ? none[q] : home[k * 16 + q]; } mesh.instanceMatrix.needsUpdate = true; }
  };
  bake(group);
  return { group, detail, clearFront, lampLight: { set: (v) => { for (const q of lampMats) q.emissiveIntensity = 0.42 * v; power.value = v; } } };
}
