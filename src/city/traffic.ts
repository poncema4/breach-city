import { BoxGeometry, Color, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';
import { HOSTS } from '../sim/world';
import { along, DOCK, OUTSIDER, OUTSIDER_TURN, route, WATER_Y, type Route } from './layout';
import { hostIndex, type HostLook } from './playback';
import { createProp } from './props';
import { rng } from './rng';

interface Car { r: Route; d: number; speed: number; to: string; from: string; scale: number }

/** Cars are ordinary network traffic: people using the orders app, files, email and the web. They thin out as the city dies. */
export function createTraffic(count: number, models: ReadonlyMap<string, Object3D>): { group: Group; tick(dt: number, hosts: HostLook[], lift: Record<string, number>): void; /** Every car on the road: where it is, and which two machines are talking. */ each(see: (x: number, y: number, z: number, from: string, to: string) => void): void } {
  const r = rng(2024), group = new Group();
  const popular = ['erp-app', 'erp-app', 'erp-app', 'files', 'files', 'mail', 'proxy', 'proxy', 'intranet', 'dc', 'wms', 'website'], docks = ['tos', 'gate', 'scada', 'historian'], hauls = ['wms', 'erp-app', 'tos', 'partner'];
  const office = HOSTS.filter((h) => h.segment === 'office').map((h) => h.id);
  const plan = (car: Partial<Car>): Car => {
    const port = r() < 0.2, a = port ? docks[Math.floor(r() * docks.length)] : office[Math.floor(r() * office.length)], b = port ? hauls.filter((q) => q !== a)[Math.floor(r() * 3)] : popular[Math.floor(r() * popular.length)], out = r() < 0.5;
    return Object.assign(car, { from: out ? a : b, to: out ? b : a, r: route(out ? a : b, out ? b : a), d: 0, speed: 7.5, scale: 0 }) as Car;
  };
  const cars = Array.from({ length: count }, () => { const c = plan({}); c.d = r() * c.r.length; return c; });
  const paint = ['#c9c4b8', '#3f5a6b', '#a8543f', '#30363c', '#d3a04a', '#6d7a70'].map((c) => new Color(c)), glow = { Head: [3, 2.5, 1.7], Tail: [1.5, 0.14, 0.07] } as Record<string, [number, number, number]>;
  // Mostly cars and vans, a few trucks, one bus in twelve.
  const kinds = [1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 4], sets = [1, 2, 3, 4].map((k) => { const model = models.get(`car-${k}`), mine = cars.map((_, n) => n).filter((n) => kinds[n % 12] === k); return model && mine.length ? { mine, mesh: createProp(model, mine.length, { tint: 'Paint', glow }) } : null; }).filter((x) => !!x);
  for (const q of sets) { q.mine.forEach((_, k) => q.mesh.setColorAt(k, paint[Math.floor(r() * paint.length)])); group.add(q.mesh); }
  const o = new Object3D(), places = cars.map(() => new Matrix4());
  return {
    group,
    each(see) { cars.forEach((c, k) => { if (c.scale > 0.5) see(places[k].elements[12], places[k].elements[13], places[k].elements[14], c.from, c.to); }); },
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
        o.position.set(p.x - p.dz * 1.15, p.y + 0.01, p.z + p.dx * 1.15); o.rotation.y = Math.atan2(p.dx, p.dz); o.scale.setScalar(Math.max(0.0001, c.scale)); o.updateMatrix(); places[k].copy(o.matrix);
      });
      for (const q of sets) { q.mine.forEach((n, k) => q.mesh.setMatrixAt(k, places[n])); q.mesh.instanceMatrix.needsUpdate = true; }
    },
  };
}

export interface Boats { group: Group; tick(time: number, mail: { x: number; z: number; dx: number; dz: number } | null, alert: number): void }

/** Prepares a Blender boat: its windows and lamps glow, the rest is lit normally. */
function afloat(model: Object3D): Object3D {
  model.traverse((o) => {
    const q = o as Mesh; if (!q.isMesh) return;
    const m = q.material as MeshStandardMaterial;
    if (m.name === 'Light_Red') q.material = new MeshBasicMaterial({ color: new Color(2.6, 0.16, 0.06) });
    else if (m.name.startsWith('Window')) q.material = new MeshBasicMaterial({ color: new Color(1.35, 0.8, 0.34) });
    else if (m.name.startsWith('Light')) q.material = new MeshBasicMaterial({ color: new Color(3, 1.9, 0.9) });
  });
  return model;
}

export function createBoats(models: ReadonlyMap<string, Object3D>): Boats {
  const group = new Group();
  const hull = new MeshStandardMaterial({ color: '#a4543f', roughness: 0.7 }), white = new MeshStandardMaterial({ color: '#ddd6c6', roughness: 0.7 }), wood = new MeshStandardMaterial({ color: '#6b5440', roughness: 0.9 });
  const boat = (scale: number, lampColor: Color, id?: string) => {
    const model = id ? models.get(id) : undefined;
    if (model) { const g = new Group(), lamp = new MeshBasicMaterial({ color: lampColor }), bulb = new Mesh(new SphereGeometry(0.24, 10, 8), lamp); const [y, z] = id === 'ferry' ? [6.51, 2.1] : id === 'outsider' ? [20.2, 3.4] : [3.34, -0.75]; bulb.position.set(0, y, z); g.add(afloat(model), bulb); g.scale.setScalar(scale); group.add(g); return { g, lamp }; }
    const g = new Group(), lamp = new MeshBasicMaterial({ color: lampColor });
    const add = (w: number, h: number, d: number, y: number, z: number, m: MeshStandardMaterial | MeshBasicMaterial) => { const q = new Mesh(new BoxGeometry(w, h, d), m); q.position.set(0, y, z); g.add(q); return q; };
    add(2.2, 1.1, 5.4, 0.3, 0, hull); const bow = add(1.56, 1.08, 1.56, 0.3, 2.7, hull); bow.rotation.y = Math.PI / 4;
    add(2, 0.12, 5.2, 0.9, 0, wood); add(1.5, 1.5, 1.8, 1.6, -1.2, white); add(1.7, 0.16, 2, 2.4, -1.2, hull); add(0.1, 2.2, 0.1, 3.4, -1.2, wood);
    const bulb = new Mesh(new SphereGeometry(0.28, 10, 8), lamp); bulb.position.set(0, 4.6, -1.2); g.add(bulb);
    g.scale.setScalar(scale); group.add(g); return { g, lamp };
  };
  const mailBoat = boat(1.05, new Color(3, 1.8, 0.9), 'boat-mail'), ferry = boat(1.7, new Color(3, 2.2, 1.4), 'ferry'), tug = boat(1.1, new Color(1, 3, 1.6));
  const freighter = models.get('container-ship'); if (freighter) { afloat(freighter); freighter.position.set(108, WATER_Y, 125.5); freighter.rotation.y = -Math.PI / 2; group.add(freighter); }
  const outsider = boat(1, new Color(3, 0.35, 0.12), 'outsider');
  return {
    group,
    tick(time, mail, alert) {
      const bob = (g: Group, k: number) => { g.position.y = WATER_Y + Math.sin(time * 1.1 + k) * 0.12; g.rotation.z = Math.sin(time * 0.9 + k * 2) * 0.03; };
      const m = mail ?? { x: DOCK.x, z: DOCK.z + 7, dx: 0, dz: -1 };
      mailBoat.g.visible = !!mail; mailBoat.g.position.set(m.x, 0, m.z); mailBoat.g.rotation.y = Math.atan2(m.dx, m.dz); bob(mailBoat.g, 0);
      mailBoat.lamp.color.setRGB(3.4, 1.8 - alert * 1.5, 0.9 - alert * 0.7);
      outsider.g.position.set(OUTSIDER.x, 0, OUTSIDER.z); outsider.g.rotation.y = OUTSIDER_TURN; bob(outsider.g, 7); outsider.lamp.color.setRGB(1.2 + 2.4 * Math.max(0, Math.sin(time * 1.6)), 0.2, 0.07);
      const f = (time * 2.2 + 40) % 420; ferry.g.position.set(-210 + f, 0, 154 + Math.sin(f * 0.02) * 6); ferry.g.rotation.y = Math.PI / 2; bob(ferry.g, 3);
      const q = (time * 1.5 + 120) % 260; tug.g.position.set(0.2, 0, -140 + q * 0.5); tug.g.rotation.y = 0; tug.g.visible = tug.g.position.z < -22; bob(tug.g, 5);
    },
  };
}
