import { bake } from './bake';
import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Quaternion, SphereGeometry, TubeGeometry, Vector3, type Object3D,
} from 'three';
import { poseAt, strengthen } from './clips';
import { CABLES, ISLAND_BY_ID, islandHalf } from './layout';
import { createProp, measure } from './props';
import { rng } from './rng';

const LAMPS = { Light: [2.6, 1.25, 0.42] } as const, WHEEL = 0.2;

/** The cloud: a platform hanging from airships, reached by cable car. */
export function createCloud(models: ReadonlyMap<string, Object3D>): { group: Group; update(lift: Record<string, number>, time: number, dt: number): void } {
  const group = new Group(), i = ISLAND_BY_ID.cloud, { hx, hz } = islandHalf(i);
  const deck = new Group(); deck.position.set(i.cx, i.y, i.cz); group.add(deck);

  const platform = models.get('platform');
  if (platform) {
    const lamp = new MeshBasicMaterial({ color: new Color(2.6, 1.4, 0.55) });
    platform.traverse((o) => { const q = o as Mesh; if (q.isMesh) { const m = q.material as MeshStandardMaterial; if (m.name.startsWith('Light')) q.material = lamp; else if (m.name.startsWith('Window')) q.material = new MeshBasicMaterial({ color: new Color(1.3, 0.75, 0.3) }); } });
    deck.add(platform);
  } else {
    const steel = new MeshStandardMaterial({ color: '#7f8d97', roughness: 0.55, metalness: 0.35 }), dark = new MeshStandardMaterial({ color: '#3a4550', roughness: 0.8 }), canvas = new MeshStandardMaterial({ color: '#d8cfbb', roughness: 0.75 }), brass = new MeshStandardMaterial({ color: '#b8a06a', roughness: 0.4, metalness: 0.5 });
    const slab = new Mesh(new BoxGeometry(hx * 2, 1.6, hz * 2), dark); slab.position.y = -0.82; deck.add(slab);
    const keel = new Mesh(new CylinderGeometry(hx * 0.8, 6, 9, 6), steel); keel.scale.z = hz / hx; keel.position.y = -6; deck.add(keel);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const ship = new Mesh(new SphereGeometry(1, 24, 16), canvas); ship.scale.set(13, 5.6, 5.6); ship.position.set(x * (hx + 9), 21, z * hz * 0.7); deck.add(ship);
      const band = new Mesh(new CylinderGeometry(5.7, 5.7, 0.7, 24).rotateZ(Math.PI / 2), brass); band.position.copy(ship.position); deck.add(band);
    }
  }

  // Low clouds that drift under and around the platform. They thin out toward their edges, so they read as vapor and not as balls.
  const mist = new MeshStandardMaterial({ color: '#8d9db0', roughness: 1, transparent: true, opacity: 0.34, depthWrite: false });
  mist.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);\n#include <opaque_fragment>'); };
  const r = rng(91), puffs = new InstancedMesh(new IcosahedronGeometry(1, 3), mist, 34);
  const spots = Array.from({ length: 34 }, () => ({ a: r() * 6.283, d: 0.75 + r() * 0.7, y: -9 - r() * 9, s: 4 + r() * 8, v: 0.006 + r() * 0.01 }));
  puffs.frustumCulled = false; deck.add(puffs);

  const wire = new MeshBasicMaterial({ color: '#0c1319' }), m = new Matrix4();
  const lines = CABLES.map((c) => {
    const a = new Vector3(c.a.x, c.a.y + 7.5, c.a.z), rim = new Vector3(c.rim.x, c.rim.y + 6.4, c.rim.z), b = new Vector3(c.b.x, c.b.y + 5.6, c.b.z), mid = a.clone().lerp(rim, 0.5); mid.y -= 1.6; mid.z += 0.8;
    const curve = new CatmullRomCurve3([a, mid, rim, b], false, 'centripetal');
    for (const off of [-0.9, 0.9]) { const t = new Mesh(new TubeGeometry(curve, 40, 0.07, 5), wire); t.position.x = off; group.add(t); }
    return { id: c.id, curve, a, rim, b, length: curve.getLength() };
  });
  bake(group);

  // The pylons: four legs over the crossing at both ends of a line, two posts where it climbs over the edge.
  const legs = models.get('pylon'), edge = models.get('pylon-rim'), wheels = models.get('sheave'), cabin = models.get('gondola'), grip = models.get('grip'), glow = { glow: LAMPS, cull: true };
  if (legs) { const p = createProp(legs, 4, glow); lines.forEach((l, k) => { p.setMatrixAt(k * 2, m.makeTranslation(l.a.x, 0, l.a.z)); p.setMatrixAt(k * 2 + 1, m.makeScale(1, 5.6 / 7.5, 1).setPosition(l.b.x, i.y, l.b.z)); }); p.castShadow = p.receiveShadow = true; measure(p); group.add(p); }
  if (edge) { const p = createProp(edge, 2, glow); lines.forEach((l, k) => p.setMatrixAt(k, m.makeTranslation(l.rim.x, l.rim.y - 6.8, l.rim.z))); measure(p); group.add(p); }
  const drive = wheels ? createProp(wheels, 6, {}) : null; if (drive) { lines.forEach((l, k) => [l.a, l.rim, l.b].forEach((q, n) => drive.setMatrixAt(k * 3 + n, m.makeScale(0.68, 0.68, 0.8).setPosition(q.x, q.y, q.z)))); group.add(drive); }
  // One mesh for each line, because a stopped line changes the light in its cabins.
  const cars = cabin && grip ? lines.map((l) => {
    const body = createProp(cabin, 2, { tint: 'Paint', glow: { Window: [1, 0.62, 0.28], Light: [2.6, 1.8, 1] } }), hold = createProp(grip, 2, {}); body.setColorAt(0, new Color('#c98a35')); body.setColorAt(1, new Color('#b04a34')); group.add(body, hold);
    return { ...l, body, hold, at: [0, 0.5], sway: [...body.moves!.bones.values()][0].row, ran: 0 };
  }) : [];

  const shift = new Matrix4(), p = new Vector3(), t = new Vector3(), q = new Quaternion(), one = new Vector3(1, 1, 1), home = new Vector3(0, 0, -1);
  return {
    group,
    update(lift, time, dt) {
      deck.position.y = i.y; // still: the roads on top must line up
      spots.forEach((s, k) => { const a = s.a + time * s.v; puffs.setMatrixAt(k, m.makeScale(s.s * 1.7, s.s * 0.55, s.s).setPosition(Math.cos(a) * hx * s.d, s.y, Math.sin(a) * hz * s.d * 1.3)); });
      puffs.instanceMatrix.needsUpdate = true;
      cars.forEach((c, line) => {
        const stop = lift[c.id] ?? 0;
        for (const n of [0, 1]) {
          const before = c.at[n]; c.at[n] = (before + dt * 0.032 * (1 - stop)) % 1; // stopped lines stand still exactly as the game says
          const f = c.at[n] < 0.5 ? c.at[n] * 2 : 2 - c.at[n] * 2, e = f * f * (3 - 2 * f); c.curve.getPoint(e, p); c.curve.getTangent(Math.min(0.999, Math.max(0.001, e)), t); p.x += n ? 0.9 : -0.9;
          // The cabin hangs straight and rocks the way it does in Blender, harder when the line has been stopped. The grip follows the cable.
          c.body.setMatrixAt(n, strengthen(poseAt(c.body.moves!, c.sway, time / c.body.moves!.clips[0].seconds + n * 0.37, m), 1 + stop * 2).premultiply(shift.makeTranslation(p.x, p.y, p.z)));
          c.hold.setMatrixAt(n, m.compose(p, q.setFromUnitVectors(home, t), one)); c.hold.phase(n, 'Run', (e * c.length) / (Math.PI * 2 * WHEEL));
          if (!n) c.ran += (1 - stop) * dt;
        }
        c.body.instanceMatrix.needsUpdate = c.hold.instanceMatrix.needsUpdate = true;
        c.body.light('Window').set(1 * (1 - stop) + 0.2 * stop, 0.62 * (1 - stop) + 2 * stop, 0.28 * (1 - stop) + 1.35 * stop);
        if (drive) for (let n = 0; n < 3; n++) drive.phase(line * 3 + n, 'Turn', c.ran * (line ? -0.55 : 0.55));
      });
    },
  };
}
