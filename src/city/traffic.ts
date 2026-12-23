import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';
import { HOSTS } from '../sim/world';
import { along, DOCK, route, WATER_Y, type Route } from './layout';
import { hostIndex, type HostLook } from './playback';
import { rng } from './rng';

interface Car { r: Route; d: number; speed: number; to: string; from: string; scale: number }

/** Cars are ordinary network traffic: people using the orders app, files, email and the web. They thin out as the city dies. */
export function createTraffic(count: number): { group: Group; tick(dt: number, hosts: HostLook[], lift: Record<string, number>): void } {
  const r = rng(2024), group = new Group();
  const popular = ['erp-app', 'erp-app', 'erp-app', 'files', 'files', 'mail', 'proxy', 'proxy', 'intranet', 'dc', 'wms', 'website'];
  const office = HOSTS.filter((h) => h.segment === 'office').map((h) => h.id);
  const plan = (car: Partial<Car>): Car => {
    const a = office[Math.floor(r() * office.length)], b = popular[Math.floor(r() * popular.length)], out = r() < 0.5;
    return Object.assign(car, { from: out ? a : b, to: out ? b : a, r: route(out ? a : b, out ? b : a), d: 0, speed: 7.5, scale: 0 }) as Car;
  };
  const cars = Array.from({ length: count }, () => { const c = plan({}); c.d = r() * c.r.length; return c; });
  const body = new InstancedMesh(new BoxGeometry(0.85, 0.62, 1.8), new MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 }), count);
  const cabin = new InstancedMesh(new BoxGeometry(0.72, 0.42, 0.95), new MeshStandardMaterial({ color: '#141b22', roughness: 0.15 }), count);
  const head = new InstancedMesh(new BoxGeometry(0.72, 0.16, 0.06), new MeshBasicMaterial({ color: new Color(3.2, 2.7, 1.9) }), count);
  const tail = new InstancedMesh(new BoxGeometry(0.72, 0.14, 0.06), new MeshBasicMaterial({ color: new Color(1.5, 0.16, 0.08) }), count);
  const paint = ['#c9c4b8', '#3f5a6b', '#a8543f', '#30363c', '#d3a04a', '#6d7a70'].map((c) => new Color(c));
  for (let k = 0; k < count; k++) body.setColorAt(k, paint[Math.floor(r() * paint.length)]);
  for (const m of [body, cabin, head, tail]) { m.frustumCulled = false; group.add(m); }
  body.castShadow = false;
  const o = new Object3D(), m = new Matrix4();
  const put = (mesh: InstancedMesh, k: number, x: number, y: number, z: number) => { m.makeTranslation(x, y, z).premultiply(o.matrix); mesh.setMatrixAt(k, m); };
  return {
    group,
    tick(dt, hosts, lift) {
      cars.forEach((c, k) => {
        const off = (id: string) => { const h = hosts[hostIndex(id)]; return Math.max(h.dark, h.isolated); };
        const gone = Math.max(off(c.from), off(c.to));
        const bridge = c.r.bridges.find((b) => (lift[b.id] ?? 0) > 0.02);
        const waiting = bridge && c.d < bridge.start - 1.5 && c.d > bridge.start - 5, stranded = bridge && c.d >= bridge.start - 1.5 && c.d <= bridge.end + 1;
        if (!waiting) c.d += c.speed * dt;
        if (c.d >= c.r.length) plan(c);
        const ends = Math.min(1, c.d / 2.5, (c.r.length - c.d) / 2.5);
        const want = gone > 0.4 || stranded ? 0 : Math.max(0, ends);
        c.scale += (want - c.scale) * Math.min(1, dt * 6);
        const p = along(c.r, c.d);
        o.position.set(p.x - p.dz * 1.15, p.y + 0.42, p.z + p.dx * 1.15); o.rotation.y = Math.atan2(p.dx, p.dz); o.scale.setScalar(Math.max(0.0001, c.scale)); o.updateMatrix();
        put(body, k, 0, 0, 0); put(cabin, k, 0, 0.48, -0.1); put(head, k, 0, 0, 0.92); put(tail, k, 0, 0.05, -0.92);
      });
      for (const q of [body, cabin, head, tail]) q.instanceMatrix.needsUpdate = true;
    },
  };
}

export interface Boats { group: Group; tick(time: number, mail: { x: number; z: number; dx: number; dz: number } | null, alert: number): void }

/** Prepares a Blender boat: its windows and lamps glow, the rest is lit normally. */
function afloat(model: Object3D): Object3D {
  model.traverse((o) => {
    const q = o as Mesh; if (!q.isMesh) return;
    const m = q.material as MeshStandardMaterial;
    if (m.name.startsWith('Window')) q.material = new MeshBasicMaterial({ color: new Color(1.35, 0.8, 0.34) });
    else if (m.name.startsWith('Light')) q.material = new MeshBasicMaterial({ color: new Color(3, 1.9, 0.9) });
  });
  return model;
}

export function createBoats(models: ReadonlyMap<string, Object3D>): Boats {
  const group = new Group();
  const hull = new MeshStandardMaterial({ color: '#a4543f', roughness: 0.7 }), white = new MeshStandardMaterial({ color: '#ddd6c6', roughness: 0.7 }), wood = new MeshStandardMaterial({ color: '#6b5440', roughness: 0.9 });
  const boat = (scale: number, lampColor: Color, id?: string) => {
    const model = id ? models.get(id) : undefined;
    if (model) { const g = new Group(), lamp = new MeshBasicMaterial({ color: lampColor }), bulb = new Mesh(new SphereGeometry(0.24, 10, 8), lamp); bulb.position.set(0, id === 'ferry' ? 6.51 : 3.34, id === 'ferry' ? 2.1 : -0.75); g.add(afloat(model), bulb); g.scale.setScalar(scale); group.add(g); return { g, lamp }; }
    const g = new Group(), lamp = new MeshBasicMaterial({ color: lampColor });
    const add = (w: number, h: number, d: number, y: number, z: number, m: MeshStandardMaterial | MeshBasicMaterial) => { const q = new Mesh(new BoxGeometry(w, h, d), m); q.position.set(0, y, z); g.add(q); return q; };
    add(2.2, 1.1, 5.4, 0.3, 0, hull); const bow = add(1.56, 1.08, 1.56, 0.3, 2.7, hull); bow.rotation.y = Math.PI / 4;
    add(2, 0.12, 5.2, 0.9, 0, wood); add(1.5, 1.5, 1.8, 1.6, -1.2, white); add(1.7, 0.16, 2, 2.4, -1.2, hull); add(0.1, 2.2, 0.1, 3.4, -1.2, wood);
    const bulb = new Mesh(new SphereGeometry(0.28, 10, 8), lamp); bulb.position.set(0, 4.6, -1.2); g.add(bulb);
    g.scale.setScalar(scale); group.add(g); return { g, lamp };
  };
  const mailBoat = boat(1.05, new Color(3, 1.8, 0.9), 'boat-mail'), ferry = boat(1.7, new Color(3, 2.2, 1.4), 'ferry'), tug = boat(1.1, new Color(1, 3, 1.6));
  return {
    group,
    tick(time, mail, alert) {
      const bob = (g: Group, k: number) => { g.position.y = WATER_Y + Math.sin(time * 1.1 + k) * 0.12; g.rotation.z = Math.sin(time * 0.9 + k * 2) * 0.03; };
      const m = mail ?? { x: DOCK.x, z: DOCK.z + 7, dx: 0, dz: -1 };
      mailBoat.g.visible = !!mail; mailBoat.g.position.set(m.x, 0, m.z); mailBoat.g.rotation.y = Math.atan2(m.dx, m.dz); bob(mailBoat.g, 0);
      mailBoat.lamp.color.setRGB(3.4, 1.8 - alert * 1.5, 0.9 - alert * 0.7);
      const f = (time * 2.2 + 40) % 420; ferry.g.position.set(-210 + f, 0, 108 + Math.sin(f * 0.02) * 6); ferry.g.rotation.y = Math.PI / 2; bob(ferry.g, 3);
      const q = (time * 1.5 + 120) % 260; tug.g.position.set(0.2, 0, -140 + q * 0.5); tug.g.rotation.y = 0; tug.g.visible = tug.g.position.z < -22; bob(tug.g, 5);
    },
  };
}
