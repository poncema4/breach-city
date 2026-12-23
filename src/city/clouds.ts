import { bake } from './bake';
import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector3, type Object3D,
} from 'three';
import { CABLES, ISLAND_BY_ID, islandHalf } from './layout';
import { rng } from './rng';

/** The cloud: a platform hanging from airships, reached by cable car. */
export function createCloud(models: ReadonlyMap<string, Object3D>): { group: Group; update(lift: Record<string, number>, time: number, dt: number): void } {
  const group = new Group(), i = ISLAND_BY_ID.cloud, { hx, hz } = islandHalf(i);
  const steel = new MeshStandardMaterial({ color: '#7f8d97', roughness: 0.55, metalness: 0.35 }), dark = new MeshStandardMaterial({ color: '#3a4550', roughness: 0.8 });
  const canvas = new MeshStandardMaterial({ color: '#d8cfbb', roughness: 0.75 }), brass = new MeshStandardMaterial({ color: '#b8a06a', roughness: 0.4, metalness: 0.5 });
  const lamp = new MeshBasicMaterial({ color: new Color(2.6, 1.4, 0.55) });
  const deck = new Group(); deck.position.set(i.cx, i.y, i.cz); group.add(deck);

  const platform = models.get('platform');
  if (platform) {
    platform.traverse((o) => { const q = o as Mesh; if (q.isMesh) { const m = q.material as MeshStandardMaterial; if (m.name.startsWith('Light')) q.material = lamp; else if (m.name.startsWith('Window')) q.material = new MeshBasicMaterial({ color: new Color(1.3, 0.75, 0.3) }); } });
    deck.add(platform);
  } else {
    const slab = new Mesh(new BoxGeometry(hx * 2, 1.6, hz * 2), dark); slab.position.y = -0.82; deck.add(slab);
    const keel = new Mesh(new CylinderGeometry(hx * 0.8, 6, 9, 6), steel); keel.scale.z = hz / hx; keel.position.y = -6; deck.add(keel);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const ship = new Mesh(new SphereGeometry(1, 24, 16), canvas); ship.scale.set(13, 5.6, 5.6); ship.position.set(x * (hx + 9), 21, z * hz * 0.7); deck.add(ship);
      const band = new Mesh(new CylinderGeometry(5.7, 5.7, 0.7, 24).rotateZ(Math.PI / 2), brass); band.position.copy(ship.position); deck.add(band);
    }
  }

  // Low clouds that drift under and around the platform.
  const r = rng(91), puffs = new InstancedMesh(new IcosahedronGeometry(1, 2), new MeshStandardMaterial({ color: '#8d9db0', roughness: 1, transparent: true, opacity: 0.2, depthWrite: false }), 34);
  const spots = Array.from({ length: 34 }, () => ({ a: r() * 6.283, d: 0.75 + r() * 0.7, y: -9 - r() * 9, s: 4 + r() * 8, v: 0.006 + r() * 0.01 }));
  puffs.frustumCulled = false; deck.add(puffs);

  const wire = new MeshBasicMaterial({ color: '#0c1319' });
  const cars = CABLES.flatMap((c) => {
    const a = new Vector3(c.a.x, c.a.y + 7.5, c.a.z), rim = new Vector3(c.rim.x, c.rim.y + 6.4, c.rim.z), b = new Vector3(c.b.x, c.b.y + 5.6, c.b.z), mid = a.clone().lerp(rim, 0.5); mid.y -= 1.6; mid.z += 0.8;
    const curve = new CatmullRomCurve3([a, mid, rim, b], false, 'centripetal');
    for (const off of [-0.9, 0.9]) { const t = new Mesh(new TubeGeometry(curve, 40, 0.07, 5), wire); t.position.x = off; group.add(t); }
    for (const [p, ground] of [[a, c.a.y], [rim, c.rim.y - 0.4], [b, c.b.y]] as const) {
      const h = p.y - ground + 0.6;
      for (const x of [-1.5, 1.5]) { const post = new Mesh(new BoxGeometry(0.5, h, 0.5), steel); post.position.set(p.x + x, ground + h / 2, p.z); post.castShadow = true; group.add(post); }
      const beam = new Mesh(new BoxGeometry(4.2, 0.6, 1), steel); beam.position.set(p.x, p.y + 0.5, p.z); group.add(beam);
      const wheel = new Mesh(new CylinderGeometry(1.05, 1.05, 0.25, 20).rotateX(Math.PI / 2), brass); wheel.position.set(p.x, p.y, p.z + 0.65); group.add(wheel);
    }
    return [0, 1].map((n) => {
      const g = new Group(), hanger = new Mesh(new BoxGeometry(0.12, 1.7, 0.12), steel); hanger.position.y = -0.8; g.add(hanger);
      const body = new Mesh(new BoxGeometry(1.7, 1.5, 2.3), new MeshStandardMaterial({ color: n ? '#b5523c' : '#d29a3e', roughness: 0.6 })); body.position.y = -2.35; g.add(body);
      const glass = new Mesh(new BoxGeometry(1.76, 0.7, 2.36), new MeshBasicMaterial({ color: new Color(1.5, 0.95, 0.42) })); glass.position.y = -2.15; g.add(glass);
      const roof = new Mesh(new BoxGeometry(1.95, 0.16, 2.55), dark); roof.position.y = -1.55; g.add(roof);
      group.add(g); return { id: c.id, curve, g, n, at: n * 0.5, glass: glass.material as MeshBasicMaterial };
    });
  });
  bake(group);
  const m = new Matrix4(), p = new Vector3();
  return {
    group,
    update(lift, time, dt) {
      deck.position.y = i.y; // still: the roads on top must line up
      spots.forEach((s, k) => { const a = s.a + time * s.v; puffs.setMatrixAt(k, m.makeScale(s.s * 1.7, s.s * 0.55, s.s).setPosition(Math.cos(a) * hx * s.d, s.y, Math.sin(a) * hz * s.d * 1.3)); });
      puffs.instanceMatrix.needsUpdate = true;
      for (const c of cars) {
        const stop = lift[c.id] ?? 0; c.at = (c.at + dt * 0.032 * (1 - stop)) % 1;
        const f = c.at < 0.5 ? c.at * 2 : 2 - c.at * 2, e = f * f * (3 - 2 * f);
        c.curve.getPoint(e, p); c.g.position.set(p.x + (c.n ? 0.9 : -0.9), p.y, p.z); c.g.rotation.x = Math.sin(time * 1.3 + c.n * 2) * 0.03 * (1 + stop * 2);
        c.glass.color.setRGB(1.5 * (1 - stop) + 0.2 * stop, 0.95 * (1 - stop) + 2.2 * stop, 0.42 * (1 - stop) + 1.5 * stop);
      }
    },
  };
}
