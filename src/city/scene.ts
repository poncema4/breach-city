import {
  AdditiveBlending, Box3, Color, ConeGeometry, DirectionalLight, DoubleSide, FogExp2, HalfFloatType, HemisphereLight, MathUtils, Mesh, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PMREMGenerator, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Inside } from '../content/types';
import type { HostStatus } from '../sim/types';
import { HOSTS } from '../sim/world';
import { createBeacons, createFireworks } from './beacons';
import { createBridges } from './bridges';
import { createBuildings } from './buildings';
import { createCloud } from './clouds';
import { createGround } from './ground';
import { createInterior } from './interior';
import { insideOf } from '../content';
import { needOf, stage } from './interior/plan';
import { section, type Section } from './outline';
import type { Result, Task } from './outline-worker';
import { along, ISLAND_BY_ID, islandHalf, lotOf, MAST, SEA_LENGTH } from './layout';
import { loadModels } from './models';
import { simulate } from '../sim/engine';
import { blankLook, hostIndex, Playback, Timeline, type CityView } from './playback';
import { Governor, guessQuality, SETTINGS, type Quality } from './quality';
import { poseFrom, Rig, type Pose } from './rig';
import { createSky, HAZE } from './sky';
import { createBoats, createTraffic } from './traffic';
import { createTrails } from './trails';
import { createWater } from './water';

/** free: the visitor moves the camera. follow: it tracks the attack. orbit: a slow turn around the harbor for the menus. */
export type CameraMode = 'free' | 'follow' | 'orbit';
export interface Item { floor: number; item: number }

export interface City {
  readonly canvas: HTMLCanvasElement;
  mode: CameraMode;
  /** The building the camera is at, or -1. */
  readonly at: number;
  readonly inside: boolean;
  load(t: Timeline): void;
  frame(view: CityView, dt: number): void;
  setHover(i: number): void; setSelected(i: number): void;
  /** Buildings the tool in hand can be used on. */
  setTargets(list: readonly number[]): void;
  pick(x: number, y: number): number;
  project(i: number): { x: number; y: number } | null;
  /** The car under the pointer: which machine is talking to which. */
  pickCar(x: number, y: number): { from: string; to: string } | null;
  overview(seconds?: number): void;
  /** Puts the camera anywhere, for close-ups by our own test tools. */
  look?(x: number, y: number, z: number, dist: number, yaw: number, pitch: number): void;
  /** Flies to where all of these buildings can be seen. */
  gather(list: readonly number[]): void;
  visit(i: number): void;
  enter(i: number, inside: Inside, status: HostStatus): void;
  leave(): void;
  /** Lets the open room act out what the game changed in it. Returns what happened, for sounds. */
  refresh(inside: Inside): string[];
  pickItem(x: number, y: number): Item | null;
  showItem(i: Item | null, close?: boolean): void;
  projectItem(i: Item): { x: number; y: number } | null;
  setInsideStatus(s: HostStatus): void;
  /** Screen space covered by panels, so the subject sits in the middle of what is left. */
  /** 0 closed, 1 open: how far the front of the visited building is drawn up. */
  openness?(): number;
  inset(left: number, right: number, top: number, bottom: number): void;
  celebrate(seconds: number): void;
  onManual(cb: () => void): void;
  resize(): void;
  quality(): Quality;
}

const HOME: Readonly<Pose> = Object.freeze({ target: Object.freeze(new Vector3(34, 4, 10)), dist: 268, yaw: 0.2, pitch: 0.5 }); // frozen: moving it by accident throws

export async function createCity(canvas: HTMLCanvasElement, progress: (f: number) => void, reduced: boolean): Promise<City> {
  const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('WebGL 2 is not available');
  let quality = guessQuality(String(probe.getParameter(probe.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? probe.RENDERER))); const start = SETTINGS[quality];
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const view = { w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight }; // asking the page for its size on every use is slow
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking for errors makes the browser wait for the graphics card
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.32;
  renderer.shadowMap.enabled = start.shadows > 0; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.fog = new FogExp2(HAZE.clone().multiplyScalar(0.32), 0.0014);
  const camera = new PerspectiveCamera(32, 1, 1.5, 2200);
  const pause = () => new Promise<void>((r) => setTimeout(r)); // let the loading screen draw

  const models = await loadModels((f) => progress(f * 0.6), quality === 'low'); await pause();
  scene.add(createSky());
  { const env = new Scene(); env.add(createSky()); const g = new PMREMGenerator(renderer); scene.environment = g.fromScene(env, 0, 1, 1200).texture; scene.environmentIntensity = 0.9; g.dispose(); }
  scene.add(new HemisphereLight('#8fa6c2', '#2b2c30', 0.7));
  const sun = new DirectionalLight('#ff9a6a', 0.9); sun.position.set(-150, 78, -165); scene.add(sun, sun.target);
  const moon = new DirectionalLight('#b4c6de', 1.05); moon.position.set(120, 150, 95); scene.add(moon, moon.target);
  moon.castShadow = start.shadows > 0; moon.shadow.mapSize.setScalar(start.shadows || 512); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.12;
  Object.assign(moon.shadow.camera, { left: -160, right: 160, top: 130, bottom: -110, near: 10, far: 460 }); moon.shadow.camera.updateProjectionMatrix();
  progress(0.66); await pause();
  const buildings = createBuildings(models); progress(0.74); await pause();
  const ground = createGround(start.ground, models); progress(0.82); await pause();
  const bridges = createBridges(models), cloud = createCloud(models), traffic = createTraffic(start.cars, models), boats = createBoats(models), trails = createTrails();
  const interior = createInterior({ quality, reduced });
  const beacons = createBeacons(buildings.heights), fireworks = createFireworks();
  const water = createWater(start.mirror, (on) => { buildings.twin.visible = on; for (const o of [buildings.mesh, buildings.glass, ground.detail, traffic.group, interior.group, beacons.group]) o.visible = !on; });
  water.every = start.mirrorEvery;
  scene.add(ground.group, buildings.mesh, buildings.twin, buildings.glass, bridges.group, cloud.group, traffic.group, boats.group, trails.group, water.mesh, interior.group, beacons.group, fireworks.points);

  const beam = (host: string, x: number, y: number, len: number, color: string, speed: number) => {
    const lot = lotOf(host), geo = new ConeGeometry(len * 0.075, len, 28, 1, true).translate(0, -len / 2, 0).rotateX(-Math.PI / 2 + 0.05);
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uColor: { value: new Color(color) }, uPower: { value: 1 }, uLen: { value: len } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uPower, uLen; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float d = length(vP) / uLen; float a = pow(1.0 - clamp(d, 0.0, 1.0), 1.9) * pow(abs(dot(normalize(vN), normalize(vV))), 1.6); a *= smoothstep(12.0, 60.0, length(vV)); gl_FragColor = vec4(uColor * a * 0.26 * uPower, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    const mesh = new Mesh(geo, mat); mesh.position.set(lot.cx + x, y, lot.cz); scene.add(mesh);
    return { host: hostIndex(host), mesh, mat, speed };
  };
  const beams = [beam('soc', 0, buildings.heights[hostIndex('soc')] - 0.6, 90, '#b8ffe6', 0.36), beam('vpn', 1.4, 20.6, 80, '#ffe2ad', -0.5)];

  /** 0 while a beam sweeps over the camera: from inside, a beam is only a film over the whole picture. */
  const eye = new Vector3(), clearOf = (m: Mesh, len: number) => { m.updateMatrixWorld(); m.worldToLocal(eye.copy(camera.position)); const along = MathUtils.clamp(eye.z, 0, len); return MathUtils.smoothstep(Math.hypot(eye.x, eye.y + along * 0.05, eye.z - along) - along * 0.075, 1, 16); };

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: start.samples }));
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.34, 0.5, 0.95);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, minDistance: 16, maxDistance: 820, minPolarAngle: 0.2, maxPolarAngle: 1.42, screenSpacePanning: false, zoomSpeed: 0.8, zoomToCursor: true });
  const rig = new Rig(camera, HOME), ray = new Raycaster(), ndc = new Vector2(), tmp = new Vector3();
  const cuts = new Float32Array(HOSTS.length), pad = { l: 0, r: 0, t: 0, b: 0 }, padTo = { l: 0, r: 0, t: 0, b: 0 };
  const boxes = HOSTS.map((h, i) => { const l = lotOf(h.id), k = l.size * 0.46; return new Box3(new Vector3(l.cx - k, l.y, l.cz - k), new Vector3(l.cx + k, l.y + buildings.heights[i] * 0.94, l.cz + k)); });
  let targets: ReadonlySet<number> = new Set();
  const freighter = models.get('container-ship');
  const spot = new Vector3(), sky = ISLAND_BY_ID.cloud, half = islandHalf(sky);
  /** The platform, and the airships that carry it. */
  const platforms = [new Box3(new Vector3(sky.cx - half.hx, sky.y - 8, sky.cz - half.hz), new Vector3(sky.cx + half.hx, sky.y + 6, sky.cz + half.hz)), new Box3(new Vector3(sky.cx - half.hx - 14, sky.y + 14, sky.cz - half.hz * 0.9), new Vector3(sky.cx + half.hx + 14, sky.y + 27, sky.cz + half.hz * 0.9))];
  let manual = () => {}, timeline: Timeline | undefined, loaded = -1, time = 0, hover = -1, selected = -1, shadowed = '-', at = -1, mode: CameraMode = 'orbit';
  let refit = false, lastOpen = -1, resting = false, touched = false, turned = false, dusk = 1, open = false, opening = 0, squeeze = 1, room: HostStatus = 'healthy';

  const wide = () => Math.max(1, 1.5 / (free().w / free().h));
  const free = () => ({ w: Math.max(200, view.w - padTo.l - padTo.r), h: Math.max(200, view.h - padTo.t - padTo.b) });
  /** Panels above or below leave a shorter window, so everything has to be seen from further back. */
  const tall = () => view.h / free().h;
  const back = (c: { position: Vector3; target: Vector3 }): Pose => { const p = poseFrom(c.position, c.target); p.dist *= tall(); return p; };
  const homePose = (): Pose => ({ ...HOME, target: HOME.target.clone(), dist: Math.min(800, HOME.dist * Math.min(3, wide() > 1.3 ? wide() * 1.12 : wide()) * Math.min(1.35, tall())) });
  const hostPose = (i: number): Pose => {
    const lot = lotOf(HOSTS[i].id), h = Math.min(buildings.heights[i], 38);
    return { target: new Vector3(lot.cx, lot.y + h * 0.42, lot.cz), dist: (34 + Math.max(lot.size * 1.5, h * 1.55)) * Math.min(1.5, wide()) * Math.min(1.5, tall()), yaw: 0.36, pitch: 0.42 };
  };
  /** How far from the line of sight a lot still covers the building behind it. Close to the camera that line is narrow, and what only stands beside it stays. */
  const across = (size: number, goal: number, f: number) => size * 0.52 + goal * 0.5 * Math.max(0, f);
  /** Whatever stands in the way has to step aside, so the camera comes from where the least is in the way. */
  const clearest = (i: number): Pose => {
    const p = hostPose(i), lot = lotOf(HOSTS[i].id); let best = p, least = Infinity; if (lot.y > 5) return p; // up there the airships would be in the way
    for (const pitch of [0.42, 0.52, 0.62]) for (const yaw of [0.36, -0.36, 0.7, -0.7, 1.05, -1.05, 0.05]) {
      const x = p.target.x + Math.sin(yaw) * Math.cos(pitch) * p.dist, z = p.target.z + Math.cos(yaw) * Math.cos(pitch) * p.dist, y = p.target.y + Math.sin(pitch) * p.dist, dx = lot.cx - x, dz = lot.cz - z, len2 = dx * dx + dz * dz || 1; let cost = Math.abs(yaw - 0.36) * 0.5 + (pitch - 0.42) * 2.4;
      HOSTS.forEach((h, k) => { const o = lotOf(h.id); if (k === i || o.y > lot.y + 1) return; const f = ((o.cx - x) * dx + (o.cz - z) * dz) / len2, side = Math.abs((o.cx - x) * dz - (o.cz - z) * dx) / Math.sqrt(len2); if (f > -0.1 && f < 0.98 && side < across(o.size, lot.size, f) && o.y + buildings.heights[k] > y + (lot.y + 2 - y) * Math.min(1, f + (o.size * 0.42) / Math.sqrt(len2)) - 1) cost += 1; });
      if (cost < least - 1e-6) { least = cost; best = { ...p, yaw, pitch }; }
    }
    return best;
  };

  /** Lowers whatever stands between the camera and the building being visited. */
  const clear = (dt: number) => {
    const k = 1 - Math.exp(-dt * 7), target = at >= 0 && (open || !turned) ? lotOf(HOSTS[at].id) : undefined; // whoever turns the city by hand sees all of it
    const cam = camera.position;
    HOSTS.forEach((h, i) => {
      let want = 0; // the building being visited is opened by its section, never lowered
      if (target && i !== at) {
        const lot = lotOf(h.id), dx = target.cx - cam.x, dz = target.cz - cam.z, len2 = dx * dx + dz * dz || 1;
        const f = ((lot.cx - cam.x) * dx + (lot.cz - cam.z) * dz) / len2, side = Math.abs((lot.cx - cam.x) * dz - (lot.cz - cam.z) * dx) / Math.sqrt(len2);
        const sight = cam.y + (target.y + 2 - cam.y) * Math.min(1, f + (open ? 0 : (lot.size * 0.42) / Math.sqrt(len2))); // over its far edge
        if (f > -0.1 && f < 0.98 && side < (open ? (lot.size + target.size) * 0.8 : across(lot.size, target.size, f)) * (cuts[i] > 0.3 ? 1.2 : 1) && lot.y + buildings.heights[i] > sight - (open ? 9 : 1) - (cuts[i] > 0.3 ? 5 : 0) && /* what has stepped aside stays aside until it is clearly out of the way, so nothing hovers halfway */ lot.y <= target.y + 1) want = 0.99;
        if (open && Math.hypot(lot.cx - cam.x, lot.cz - cam.z) < lot.size && cam.y < lot.y + buildings.heights[i] + 14 && cam.y > lot.y) want = 0.99; // the camera stands inside this one
      }
      cuts[i] += (want - cuts[i]) * k;
    });
  };

  const direct = (v: CityView, dt: number) => {
    const b = timeline?.beats[v.beat], w = Math.min(1.7, wide()), want = homePose();
    want.yaw += Math.sin(time * 0.05) * 0.1;
    if (b && b.event.effects.length <= 8) {
      if (b.path && b.path.points.length > 1) {
        const live = v.trails.find((t) => t.beat === v.beat), q = along(b.path, live?.head ?? 0), end = along(b.path, b.reach), box = Math.hypot(end.x - b.path.points[0].x, end.z - b.path.points[0].z);
        want.target.set(q.x * 0.45 + end.x * 0.55, Math.max(6, (q.y + end.y) / 2 + 4), q.z * 0.45 + end.z * 0.55); want.dist = Math.min(230, 88 + box * 0.45) * w;
        if (b.event.from === 'internet' && b.path.points[0].y > 0) { want.target.set((q.x + end.x + MAST.x) / 3, 14, (q.z + end.z + MAST.z) / 3 + 10); want.dist = 262 * w; }
      } else { const lot = lotOf(b.event.to && b.event.to !== 'internet' ? b.event.to : 'dc'); want.target.set(lot.cx, lot.y + 8, lot.cz); want.dist = 84 * w; }
      const office = want.target.x < -14 && want.target.z < 36 && want.target.y < 20;
      const spot = b.event.to && b.event.to !== 'internet' ? hostIndex(b.event.to) : 0; // several moments at one building keep one view
      want.yaw = 0.42 + Math.sin(spot * 1.7) * 0.3; want.pitch = (office ? 0.86 : 0.6) + Math.cos(spot * 2.3) * 0.05;
    } else if (b) { want.target.set(2, 2, 0); want.dist = 205 * w; want.yaw = 0.3; want.pitch = 0.6; }
    rig.chase(want, dt);
  };

  const aim = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  };
  const screen = (p: Vector3) => { p.project(camera); return p.z > 1 ? null : { x: (p.x * 0.5 + 0.5) * view.w, y: (-p.y * 0.5 + 0.5) * view.h }; };
  const settle = () => { controls.target.copy(rig.pose.target); controls.update(); };

  const applyQuality = () => {
    const s = SETTINGS[quality], w = view.w, h = view.h;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt((s.pixels * 1e6) / (w * h))) * squeeze;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
    bloom.enabled = s.bloom; water.every = s.mirrorEvery;
  };
  const governor = new Governor(quality, (q, s) => { quality = q; squeeze = s; applyQuality(); dispatchEvent(new Event('breach:simpler')); });

  /** Which rooms fit into each building. Worked out beside the city once it runs, or on the spot if somebody is quicker. */
  const plans = new Map<number, { section: Section; need: number }>(), wants = HOSTS.map((h) => { const inside = insideOf(h.id); return { need: needOf(inside), rooms: inside.floors.length }; });
  const planFor = (i: number) => { let p = plans.get(i); if (!p) plans.set(i, p = { section: section(buildings.shape(i), wants[i].need, wants[i].rooms), need: wants[i].need }); return p; };
  let asked = -1; // the building somebody is looking at goes first
  const survey = () => {
    let worker: Worker; try { worker = new Worker(new URL('./outline-worker.ts', import.meta.url), { type: 'module' }); } catch { return; }
    const next = () => { const id = asked >= 0 && !plans.has(asked) ? asked : HOSTS.findIndex((_, k) => !plans.has(k)); if (id < 0) { worker.terminate(); return; } const { pos, index, start, count, cx, cy, cz } = buildings.shape(id), out = new Float32Array(count * 3); for (let k = 0; k < count; k++) { const v = index[start + k] * 3; out[k * 3] = pos[v] - cx; out[k * 3 + 1] = pos[v + 1] - cy; out[k * 3 + 2] = pos[v + 2] - cz; } worker.postMessage({ id, pos: out, ...wants[id] } satisfies Task, [out.buffer]); };
    worker.onmessage = (e: MessageEvent<Result>) => { if (!plans.has(e.data.id)) plans.set(e.data.id, { section: e.data.section, need: wants[e.data.id].need }); setTimeout(next, 30); }; worker.onerror = () => worker.terminate(); next();
  };
  let seen: Inside | null = null;
  const build = (i: number, inside: Inside) => { seen = inside; const lot = lotOf(HOSTS[i].id), p = planFor(i); if (lastOpen !== i) opening = 0; lastOpen = i; interior.open({ inside, x: lot.cx, y: lot.y, z: lot.cz, status: room, stuff: buildings.stuff(i), ...p }); buildings.slice(i, p.section); };

  const city: City = {
    canvas,
    get mode() { return mode; },
    set mode(m) { if (m === mode) return; mode = m; if (m === 'free') settle(); else { at = -1; if (m === 'orbit') rig.fly(homePose()); } },
    get at() { return at; }, get inside() { return open || opening > 0.02; },
    load(t) { timeline = t; loaded = -1; },
    setHover(i) { hover = i; }, setSelected(i) { selected = i; }, setTargets(list) { targets = new Set(list); },
    onManual(cb) { manual = cb; },
    pick(x, y) {
      aim(x, y); let best = -1, near = Infinity; // simple boxes: testing a million corners on every mouse move would stutter
      boxes.forEach((b, i) => { if (i === at && opening > 0.3) return; if (!ray.ray.intersectBox(b, tmp)) return; const d = tmp.distanceTo(camera.position); if (cuts[i] <= 0.5 && d < near) { near = d; best = i; } });
      return best; // what has stepped aside cannot be clicked by accident
    },
    project(i) {
      const lot = lotOf(HOSTS[i].id); if (cuts[i] > 0.5 || (i === lastOpen && opening > 0.3)) return null; tmp.set(lot.cx, lot.y + buildings.heights[i] * 0.85, lot.cz);
      // A name plate only makes sense while its building can be seen, so look for something standing in between.
      const far = tmp.distanceTo(camera.position), sight = ray.ray; sight.origin.copy(camera.position); sight.direction.copy(tmp).sub(camera.position).normalize();
      const blocks = (b: Box3) => !!sight.intersectBox(b, spot) && spot.distanceTo(camera.position) < far - lot.size;
      if ((lot.y < 5 && platforms.some(blocks)) || boxes.some((b, k) => k !== i && cuts[k] < 0.5 && blocks(b))) return null;
      return screen(tmp.set(lot.cx, lot.y + buildings.heights[i] + 1.5, lot.cz));
    },
    pickCar(x, y) {
      if (open) return null; const r = canvas.getBoundingClientRect(); let best: { from: string; to: string } | null = null, near = 20;
      traffic.each((cx, cy, cz, from, to) => { const p = screen(tmp.set(cx, cy + 0.6, cz)); if (!p) return; const d = Math.hypot(p.x - (x - r.left), p.y - (y - r.top)); if (d < near) { near = d; best = { from, to }; } });
      return best;
    },
    gather(list) {
      if (!list.length) { city.overview(); return; } if (list.length === 1) { city.visit(list[0]); return; }
      const all = new Box3(); for (const i of list) { const l = lotOf(HOSTS[i].id); all.expandByPoint(tmp.set(l.cx - l.size, l.y, l.cz - l.size)); all.expandByPoint(tmp.set(l.cx + l.size, l.y + Math.min(30, buildings.heights[i]), l.cz + l.size)); }
      const c = all.getCenter(new Vector3()), s = all.getSize(new Vector3()), home = homePose(), f = free(), tan = Math.tan((camera.fov * Math.PI) / 360);
      open = false; at = -1; mode = 'free'; rig.fly({ target: c, yaw: home.yaw, pitch: 0.62, dist: Math.min(home.dist, Math.max(70, ((s.x + s.z * 0.3) / 2 / (tan * (f.w / f.h)) + s.z * 0.3) * tall(), ((s.z * 0.62 + s.y) / 2 / tan) * tall())) }, 1.5);
    },
    look(x, y, z, dist, yaw, pitch) { open = false; at = -1; mode = 'free'; rig.fly({ target: new Vector3(x, y, z), dist, yaw, pitch }, 0.05); },
    overview(seconds) { open = false; at = -1; mode = 'free'; rig.fly(homePose(), seconds); },
    visit(i) { asked = i; open = false; turned = false; at = i; mode = 'free'; rig.fly(clearest(i)); },
    enter(i, inside, status) {
      const lot = lotOf(HOSTS[i].id); at = i; mode = 'free'; open = true; resting = touched = refit = false; room = status; build(i, inside);
      ground.clearFront({ x: lot.cx, z: lot.cz, size: lot.size }); bridges.clearFront({ x: lot.cx, z: lot.cz });
      const c = interior.camera(free().w / free().h); rig.fly(back(c), 2);
    },
    refresh(inside) { return open && at >= 0 ? interior.change(inside).map((c) => c.effect) : []; },
    leave() { if (!open) return; open = false; interior.highlight(null); if (at >= 0) rig.fly(clearest(at), 1.6); },
    pickItem(x, y) { if (!open || opening < 0.9) return null; 
      aim(x, y); const hit = interior.pick(ray); if (hit || !seen) return hit;
      const r = canvas.getBoundingClientRect(); let near = 24, best: { floor: number; item: number } | null = null; // a fingertip is bigger than a drawer in a tall tower, so the closest thing will do
      seen.floors.forEach((f, floor) => f.items.forEach((_, item) => { const q = screen(interior.middle(floor, item)), d = q ? Math.hypot(q.x - x + r.left, q.y - y + r.top) : Infinity; if (d < near) { near = d; best = { floor, item }; } }));
      return best;
    },
    showItem(i, close) {
      if (!open) return; interior.highlight(i);
      if (!close) return;
      const a = free().w / free().h, c = i ? interior.focus(i.floor, i.item, a) : interior.rest(a); touched = true; rig.fly(back(c), 1.1);
    },
    projectItem(i) { return open && opening > 0.9 ? screen(tmp.copy(interior.anchor(i.floor, i.item))) : null; },
    setInsideStatus(s) { if (s !== room) { room = s; interior.setStatus(s); } },
    openness: () => opening,
    inset(l, r, t, b) { if (Math.abs(l - padTo.l) + Math.abs(r - padTo.r) + Math.abs(t - padTo.t) + Math.abs(b - padTo.b) > 4) refit = true; Object.assign(padTo, { l, r, t, b }); },
    celebrate(seconds) { fireworks.celebrate(seconds); }, quality: () => quality,
    resize() { view.w = canvas.clientWidth || innerWidth; view.h = canvas.clientHeight || innerHeight; camera.aspect = view.w / view.h; camera.updateProjectionMatrix(); applyQuality(); },
    frame(v, dt) {
      const began = performance.now(); time += dt;
      const k = 1 - Math.exp(-dt * 5); for (const s of ['l', 'r', 't', 'b'] as const) pad[s] += (padTo[s] - pad[s]) * k;
      const W = view.w, H = view.h; camera.setViewOffset(W, H, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, W, H);

      controls.minDistance = open ? 2.5 : 16; // rooms are small, so the camera may come close
      controls.enabled = !rig.flying && mode === 'free' || mode !== 'free';
      if (rig.flying) { if (rig.update(dt)) settle(); }
      else if (mode === 'follow') direct(v, dt);
      else if (mode === 'orbit') { const p = homePose(); p.yaw += Math.sin(time * 0.045) * 0.5; p.pitch -= 0.05; rig.chase(p, dt, 0.8); }
      else { controls.update(dt); Object.assign(rig.pose, poseFrom(camera.position, controls.target)); }

      const before = opening; opening = MathUtils.clamp(opening + (open ? (interior.ready ? dt / 2.3 : 0) : -dt / 1.2), 0, 1);
      if (open && opening < 0.02 && rig.flying) opening = Math.min(opening, 0.02);
      if (refit && open && !touched) rig.fly(back(resting ? interior.rest(free().w / free().h) : interior.camera(free().w / free().h)), resting ? 0.9 : 1.6); refit = false; // a panel took or gave room
      if (opening >= 1 && open && !resting && !rig.flying) { resting = true; if (!touched) rig.fly(back(interior.rest(free().w / free().h)), 2.8); } // seen whole first, then near enough to touch
      if (opening > 0 || open) interior.update(opening, time, dt); else if (before > 0) { interior.close(); buildings.slice(-1, null); lastOpen = -1; ground.clearFront(null); bridges.clearFront(null); }
      if (freighter) freighter.visible = !(open && Math.abs(camera.position.x - 108) < 40 && Math.abs(camera.position.z - 125.5) < 15 && camera.position.y < 26); // never look through its rigging
      clear(dt); v.hosts.forEach((h, i) => { h.cut = cuts[i]; });

      // From far away, as on an upright phone, the haze would swallow the city.
      const haze = Math.min(1, 290 / Math.max(1, camera.position.distanceTo(controls.target))); (scene.fog as FogExp2).density = 0.0014 * haze; water.clear.value = haze;
      buildings.time.value = time; buildings.update(v.hosts, hover, open || opening > 0.4 ? -1 : selected, targets, opening > 0.05); buildings.curtain.value = stage.curtain(opening);
      bridges.update(v.lift, time, camera.position); cloud.update(v.lift, time, dt); traffic.tick(dt, v.hosts, v.lift, camera.position); ground.tick(time, camera.position); water.tick(time);
      const b = timeline?.beats[v.beat], sailing = b?.path && b.event.from === 'internet' && b.path.points[0].y < 0, sea = sailing ? along(b.path!, Math.min(v.trails.find((t) => t.beat === v.beat)?.head ?? 0, SEA_LENGTH)) : null;
      boats.tick(time, sea, sea ? 1 : 0);
      if (timeline) { if (loaded !== timeline.version) { trails.load(timeline); loaded = timeline.version; } trails.update(v, timeline, time); }
      for (const o of trails.group.children) if (opening > 0.4 && !(o as { isLight?: boolean }).isLight) o.visible = false; // never the light: a changed light count rebuilds every material
      beacons.update(v.hosts, time, dt); fireworks.update(time, dt);
      const alive = 1 - v.hosts.reduce((s, h) => s + h.dark, 0) / v.hosts.length; ground.lampLight.set(0.1 + alive * 0.9); dusk += ((alive < 0.45 ? 0.72 : 1) - dusk) * Math.min(1, dt * 0.7); renderer.toneMappingExposure = 1.32 * dusk;
      for (const q of beams) { q.mesh.rotation.y = time * q.speed; const h = v.hosts[q.host]; q.mat.uniforms.uPower.value = (1 - h.dark) * (1 - h.isolated) * (1 - h.fog) * (1 - h.cut) * (open ? 1 - opening : 1) * clearOf(q.mesh, q.mat.uniforms.uLen.value); q.mesh.visible = q.mat.uniforms.uPower.value > 0.01; }
      const aside = cuts.reduce((s, c, i) => (c > 0.5 ? `${s} ${i}` : s), ''); if (aside !== shadowed) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; shadowed = aside; } // drawn again only when a building steps aside or comes back
      composer.render(dt);
      void began;
    },
  };
  let last = 0;
  const tick = city.frame; city.frame = (v, dt) => { const now = performance.now(); if (last && !document.hidden && !rig.flying && (open ? opening >= 1 : opening <= 0)) governor.frame(now - last); /* only judged at rest: a new resolution takes 70 ms, and that shows while a building opens */ last = now; tick(v, dt); };
  controls.addEventListener('start', () => { touched = turned = true; if (mode !== 'free') { mode = 'free'; settle(); manual(); } });
  canvas.addEventListener('wheel', () => { touched = true; if (rig.flying) rig.stop(); }, { passive: true });
  city.resize(); progress(0.86); await pause();
  // Prepare everything that will be needed later, so nothing freezes the first time it appears.
  const calm: CityView = { hosts: HOSTS.map(blankLook), trails: [], lift: {}, beat: -1, minutes: 0 }, first = new Playback({ events: simulate([]).events.slice(0, 2) });
  renderer.setRenderTarget(composer.renderTarget1); // programs differ by where they draw, so prepare them for the real target
  await interior.warm(renderer, camera); await pause();
  buildings.stuff(0); planFor(hostIndex('fin-03')); city.load(first); trails.load(first); trails.update(first.at(3), first, 0);
  buildings.twin.visible = fireworks.points.visible = true; for (const g of buildings.glass.children) g.visible = true; await renderer.compileAsync(scene, camera); composer.render(0.016); buildings.twin.visible = fireworks.points.visible = false; renderer.setRenderTarget(null); progress(0.94); await pause();
  city.frame(first.at(4), 0.016); progress(0.98); await pause();
  city.load(new Timeline()); city.frame(calm, 0.016); time = 0; last = 0; progress(1); survey();
  return city;
}
