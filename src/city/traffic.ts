import { Color, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, Vector3 } from 'three';
import { HOSTS } from '../sim/world';
import { along, DOCK, OUTSIDER, OUTSIDER_TURN, route, WATER_Y, type Route } from './layout';
import { hostIndex, type HostLook } from './playback';
import { Crowd } from './lod';
import { createProp, measure, type PropMesh } from './props';
import { rng } from './rng';

/** Half the length of a saloon, a van, a truck and a bus. */
const HALF = [0.95, 1.05, 1.35, 1.6];
interface Car { r: Route; d: number; speed: number; to: string; from: string; scale: number; /** 0 standing, 1 at full speed. */ pace: number; /** The raised bridge it stands before. */ waits: string }

interface Seen { x: number; y: number; z: number; dx: number; dz: number; half: number }
/** Whether a car must hold back for another: it is just ahead, in the same lane and going the same way. */
export function behind(a: Seen, b: Seen): boolean {
  if (a.dx * b.dx + a.dz * b.dz < 0.7 || Math.abs(a.y - b.y) > 1) return false;
  const x = b.x - a.x, z = b.z - a.z, ahead = x * a.dx + z * a.dz; return ahead > 0 && ahead < a.half + b.half + 0.75 && Math.abs(x * a.dz - z * a.dx) < 0.8;
}

/** Cars are ordinary network traffic: people using the orders app, files, email and the web. They thin out as the city dies. */
export function createTraffic(count: number, models: ReadonlyMap<string, Object3D>): { group: Group; tick(dt: number, hosts: HostLook[], lift: Record<string, number>, eye: Vector3): void; /** Every car on the road: where it is, and which two machines are talking. */ each(see: (x: number, y: number, z: number, from: string, to: string) => void): void } {
  const r = rng(2024), group = new Group();
  const popular = ['erp-app', 'erp-app', 'erp-app', 'files', 'files', 'mail', 'proxy', 'proxy', 'intranet', 'dc', 'wms', 'website'], docks = ['tos', 'gate', 'scada', 'historian'], hauls = ['wms', 'erp-app', 'tos', 'partner'];
  const office = HOSTS.filter((h) => h.segment === 'office').map((h) => h.id);
  const plan = (car: Partial<Car>): Car => {
    const port = r() < 0.2, a = port ? docks[Math.floor(r() * docks.length)] : office[Math.floor(r() * office.length)], b = port ? hauls.filter((q) => q !== a)[Math.floor(r() * 3)] : popular[Math.floor(r() * popular.length)], out = r() < 0.5;
    return Object.assign(car, { from: out ? a : b, to: out ? b : a, r: route(out ? a : b, out ? b : a), d: 0, speed: 7.5, scale: 0, pace: 1, waits: '' }) as Car;
  };
  const cars = Array.from({ length: count }, () => { const c = plan({}); c.d = r() * c.r.length; return c; });
  const paint = ['#c9c4b8', '#3f5a6b', '#a8543f', '#30363c', '#d3a04a', '#6d7a70'].map((c) => new Color(c)), glow = { Head: [3, 2.5, 1.7], Tail: [1.5, 0.14, 0.07], Window: [0.85, 0.6, 0.34] } as const, turn = [0.152, 0.16, 0.178, 0.17].map((q) => 1 / (Math.PI * 2 * q)); // turns of a wheel for every unit driven
  // Mostly cars and vans, a few trucks, one bus in twelve.
  const kinds = [1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 4], sets = [1, 2, 3, 4].map((k) => { const mine = cars.map((_, n) => n).filter((n) => kinds[n % 12] === k); return models.has(`car-${k}`) && mine.length ? { mine, turn: turn[k - 1], crowd: new Crowd(models, `car-${k}`, mine.length, { tint: 'Paint', glow }) } : null; }).filter((x) => !!x);
  for (const q of sets) { q.mine.forEach((_, k) => q.crowd.tint(k, paint[Math.floor(r() * paint.length)])); group.add(q.crowd.group); }
  const o = new Object3D(), places = cars.map(() => new Matrix4()), seen: Seen[] = cars.map((_, k) => ({ x: 0, y: -99, z: 0, dx: 0, dz: 0, half: HALF[kinds[k % 12] - 1] }));
  return {
    group,
    each(see) { cars.forEach((c, k) => { if (c.scale > 0.5) see(places[k].elements[12], places[k].elements[13], places[k].elements[14], c.from, c.to); }); },
    tick(dt, hosts, lift, eye) {
      cars.forEach((c, k) => {
        const off = (id: string) => { const h = hosts[hostIndex(id)]; return Math.max(h.dark, h.isolated); };
        const gone = Math.max(off(c.from), off(c.to));
        const bridge = c.r.bridges.find((b) => (lift[b.id] ?? 0) > 0.02);
        const waiting = bridge && c.d < bridge.start - 1.5 && c.d > bridge.start - 5, stranded = bridge && c.d >= bridge.start - 1.5 && c.d <= bridge.end + 1;
        // Behind another car it slows down, unless that one waits at a bridge this one does not need.
        const me = seen[k], held = c.scale > 0.3 && cars.some((o, n) => n !== k && o.scale > 0.3 && behind(me, seen[n]) && (!o.waits || o.waits === bridge?.id)); c.pace += ((held ? 0 : 1) - c.pace) * Math.min(1, dt * 7);
        c.waits = waiting || (held && bridge) ? bridge!.id : ''; if (!waiting) c.d += c.speed * c.pace * dt;
        if (c.d >= c.r.length) plan(c);
        const ends = Math.min(1, c.d / 2.5, (c.r.length - c.d) / 2.5);
        const want = gone > 0.4 || stranded ? 0 : Math.max(0, ends);
        c.scale += (want - c.scale) * Math.min(1, dt * 6);
        const p = along(c.r, c.d);
        o.position.set(p.x - p.dz * 1.15, p.y + 0.01, p.z + p.dx * 1.15); o.rotation.y = Math.atan2(p.dx, p.dz); o.scale.setScalar(Math.max(0.0001, c.scale)); o.updateMatrix(); places[k].copy(o.matrix); const e = seen[k]; e.x = o.position.x; e.y = o.position.y; e.z = o.position.z; e.dx = p.dx; e.dz = p.dz;
      });
      for (const q of sets) { q.mine.forEach((n, k) => { q.crowd.set(k, places[n]); q.crowd.phase(k, 'Roll', cars[n].d * q.turn); }); q.crowd.aim(eye); }
    },
  };
}

export interface Boats { group: Group; tick(time: number, mail: { x: number; z: number; dx: number; dz: number } | null, alert: number): void }

const SIZE = new Vector3();
const LAMPS = { Light: [3, 1.9, 0.9], Light_Cabin: [3, 1.9, 0.9], Light_Red: [2.6, 0.16, 0.06], Window: [1.35, 0.8, 0.34], Signal: [3, 1.8, 0.9] } as const;

/** Where the channel is marked, and where the gulls circle: middle, radius, height. */
const BUOYS = [[-68, 104], [-57, 124], [-38, 122], [-27, 101], [-24, 141], [34, 143], [78, 141], [-9, -62], [9, -76]] as const;
const FLOCKS = [[-10, 92, 17, 15], [118, 128, 20, 19], [22, 24, 24, 27]] as const;

export function createBoats(models: ReadonlyMap<string, Object3D>): Boats {
  const group = new Group();
  /** Every boat is one draw call. `bulb` is where its mast lamp hangs, for boats that were drawn without one. */
  const boat = (id: string, scale: number, lamp: readonly [number, number, number], bulb?: readonly [number, number]): { g: Group; mesh: PropMesh | null } => {
    const g = new Group(), model = models.get(id); g.scale.setScalar(scale); group.add(g); if (!model) return { g, mesh: null };
    if (bulb) { const q = new Mesh(new SphereGeometry(0.2, 8, 6), new MeshStandardMaterial({ name: 'Signal' })); q.position.set(0, bulb[0], bulb[1]); model.add(q); }
    const mesh = createProp(model, 1, { glow: { ...LAMPS, Signal: lamp }, cull: true }); mesh.setMatrixAt(0, new Matrix4()); measure(mesh, 1.05); g.add(mesh); return { g, mesh };
  };
  const mailBoat = boat('boat-mail', 1.05, [3, 1.8, 0.9], [3.34, -0.75]), ferry = boat('ferry', 1.7, [3, 2.2, 1.4], [6.51, 2.1]), tug = boat('tug', 1.1, [1, 3, 1.6]), outsider = boat('outsider', 1, [3, 0.35, 0.12], [20.2, 3.4]);
  const freighter = models.get('container-ship');
  if (freighter) { const mesh = createProp(freighter, 1, { glow: LAMPS, cull: true }); mesh.setMatrixAt(0, new Matrix4()); measure(mesh, 1.05); freighter.clear(); freighter.add(mesh); freighter.position.set(108, WATER_Y, 125.5); freighter.rotation.y = -Math.PI / 2; group.add(freighter); }

  const r = rng(31), m = new Matrix4(), tilt = new Matrix4(), marks = models.has('buoy') ? createProp(models.get('buoy')!, BUOYS.length, { glow: { Lamp: [0, 0, 0] } }) : null;
  if (marks) { BUOYS.forEach(([x, z], k) => { marks.setMatrixAt(k, m.makeRotationY(k * 2.4).setPosition(x, WATER_Y, z)); marks.phase(k, 'Bob', (k * 0.618) % 1); }); group.add(marks); }
  const birds = FLOCKS.flatMap(([x, z, rad, y]) => Array.from({ length: 5 }, () => ({ x, z, rad: rad * (0.6 + r() * 0.7), y: y + r() * 6, a: r() * 6.28, v: (r() < 0.5 ? -1 : 1) * (0.16 + r() * 0.1), s: 1.05 + r() * 0.35 }))), gulls = models.has('gull') ? createProp(models.get('gull')!, birds.length, {}) : null;
  if (gulls) { birds.forEach((_, k) => gulls.phase(k, 'Flap', r())); group.add(gulls); }
  return {
    group,
    tick(time, mail, alert) {
      const bob = (g: Group, k: number) => { g.position.y = WATER_Y + Math.sin(time * 1.1 + k) * 0.12; g.rotation.z = Math.sin(time * 0.9 + k * 2) * 0.03; };
      const m0 = mail ?? { x: DOCK.x, z: DOCK.z + 7, dx: 0, dz: -1 };
      mailBoat.g.visible = !!mail; mailBoat.g.position.set(m0.x, 0, m0.z); mailBoat.g.rotation.y = Math.atan2(m0.dx, m0.dz); bob(mailBoat.g, 0);
      mailBoat.mesh?.light('Signal').set(3.4, 1.8 - alert * 1.5, 0.9 - alert * 0.7);
      outsider.g.position.set(OUTSIDER.x, 0, OUTSIDER.z); outsider.g.rotation.y = OUTSIDER_TURN; bob(outsider.g, 7); outsider.mesh?.light('Signal').set(1.2 + 2.4 * Math.max(0, Math.sin(time * 1.6)), 0.2, 0.07);
      const f = (time * 2.2 + 40) % 420; ferry.g.position.set(-210 + f, 0, 154 + Math.sin(f * 0.02) * 6); ferry.g.rotation.y = Math.PI / 2; bob(ferry.g, 3);
      const q = (time * 1.5 + 120) % 260; tug.g.position.set(0.2, 0, -140 + q * 0.5); tug.g.rotation.y = 0; tug.g.visible = tug.g.position.z < -22; bob(tug.g, 5); tug.mesh?.run('Radar', time);
      if (marks) { marks.run('Bob', time); const on = Math.max(0, Math.sin(time * 2.1)) ** 6; marks.light('Lamp').set(0.4 + 2.6 * on, 0.24 + 1.5 * on, 0.1 + 0.6 * on); }
      if (gulls) {
        gulls.run('Flap', time); // they fly rings, lean into the turn, and rise and fall a little
        birds.forEach((b, k) => { const a = b.a + time * b.v, s = Math.sign(b.v); gulls.setMatrixAt(k, m.makeRotationY(a + (s > 0 ? Math.PI : 0)).multiply(tilt.makeRotationZ(0.3 * (s > 0 ? 1 : -1))).scale(SIZE.setScalar(b.s)).setPosition(b.x + Math.cos(a) * b.rad, b.y + Math.sin(time * 0.5 + k) * 1.4, b.z - Math.sin(a) * b.rad)); });
        gulls.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
