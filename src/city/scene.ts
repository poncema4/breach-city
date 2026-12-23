import {
  NeutralToneMapping, AdditiveBlending, Color, ConeGeometry, DirectionalLight, DoubleSide, FogExp2, HalfFloatType, HemisphereLight, Mesh, PCFShadowMap,
  PerspectiveCamera, PMREMGenerator, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { HOSTS } from '../sim/world';
import { createBridges } from './bridges';
import { createBuildings } from './buildings';
import { createGround } from './ground';
import { along, lotOf } from './layout';
import { hostIndex, type CityView, type Playback } from './playback';
import { createSky, HAZE } from './sky';
import { loadModels } from './models';
import { createBoats, createTraffic } from './traffic';
import { createTrails } from './trails';
import { createWater } from './water';

export interface City {
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  load(p: Playback): void;
  /** Draws one moment. dt is real seconds since the last frame. */
  frame(view: CityView, dt: number): void;
  setHover(i: number): void; setSelected(i: number): void;
  pick(x: number, y: number): number;
  /** Screen position of the top of a building, or null when it is behind the camera. */
  project(i: number): { x: number; y: number } | null;
  follow: boolean;
  onManual(cb: () => void): void;
  resize(): void;
}

const HOME = { target: new Vector3(16, 4, 10), dist: 214, yaw: 0.26, pitch: 0.47 };

export async function createCity(canvas: HTMLCanvasElement): Promise<City> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.32;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.fog = new FogExp2(HAZE.clone().multiplyScalar(0.32), 0.0014);
  const camera = new PerspectiveCamera(32, 1, 2, 2200);

  const sky = createSky(); scene.add(sky);
  { const env = new Scene(); env.add(createSky()); const g = new PMREMGenerator(renderer); scene.environment = g.fromScene(env, 0, 1, 1200).texture; scene.environmentIntensity = 0.9; g.dispose(); }
  scene.add(new HemisphereLight('#8fa6c2', '#2b2c30', 0.7));
  const sun = new DirectionalLight('#ff9a6a', 0.9); sun.position.set(-150, 78, -165); scene.add(sun, sun.target);
  const moon = new DirectionalLight('#b4c6de', 1.05); moon.position.set(120, 150, 95); scene.add(moon, moon.target);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.12;
  Object.assign(moon.shadow.camera, { left: -150, right: 150, top: 110, bottom: -110, near: 20, far: 420 }); moon.shadow.camera.updateProjectionMatrix();

  const buildings = createBuildings(await loadModels()), ground = createGround(), bridges = createBridges(), traffic = createTraffic(58), boats = createBoats(), trails = createTrails(), water = createWater(1024);
  scene.add(ground.group, buildings.mesh, bridges.group, traffic.group, boats.group, trails.group, water.mesh);

  // Searchlights on the watchtower and the lighthouse.
  const beam = (host: string, x: number, y: number, len: number, color: string, speed: number) => {
    const lot = lotOf(host), geo = new ConeGeometry(len * 0.075, len, 28, 1, true).translate(0, -len / 2, 0).rotateX(-Math.PI / 2 + 0.07);
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uColor: { value: new Color(color) }, uPower: { value: 1 }, uLen: { value: len } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uPower, uLen; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float d = length(vP) / uLen; float a = pow(1.0 - clamp(d, 0.0, 1.0), 1.9) * pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(uColor * a * 0.42 * uPower, 1.0); }',
    });
    const mesh = new Mesh(geo, mat); mesh.position.set(lot.cx + x, y, lot.cz); scene.add(mesh);
    return { host: hostIndex(host), mesh, mat, speed };
  };
  const beams = [beam('soc', 0, 30.9, 95, '#b8ffe6', 0.42), beam('vpn', 1.4, 20, 85, '#ffe2ad', -0.6)];

  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.34, 0.5, 0.95);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, minDistance: 34, maxDistance: 330, minPolarAngle: 0.25, maxPolarAngle: 1.38, screenSpacePanning: false, zoomSpeed: 0.7 });
  let manual = () => {};
  const shot = { target: HOME.target.clone(), dist: HOME.dist, yaw: HOME.yaw, pitch: HOME.pitch };
  const place = () => {
    const c = Math.cos(shot.pitch);
    camera.position.set(shot.target.x + Math.sin(shot.yaw) * c * shot.dist, shot.target.y + Math.sin(shot.pitch) * shot.dist, shot.target.z + Math.cos(shot.yaw) * c * shot.dist);
    controls.target.copy(shot.target); camera.lookAt(shot.target);
  };
  place();

  let play: Playback | undefined, time = 0, hover = -1, selected = -1, shadowed = false;
  const ray = new Raycaster(), want = { target: new Vector3(), dist: 0, yaw: 0, pitch: 0 }, mid = new Vector3();

  /** Chooses the camera shot for this moment of the attack. */
  const direct = (v: CityView, dt: number) => {
    const wide = Math.max(1, 1.45 / camera.aspect);
    want.target.copy(HOME.target); want.dist = HOME.dist * wide; want.yaw = HOME.yaw + Math.sin(time * 0.05) * 0.12; want.pitch = HOME.pitch;
    const b = play?.beats[v.beat];
    if (b && b.event.effects.length <= 8) {
      if (b.path) {
        const live = v.trails.find((t) => t.beat === v.beat), q = along(b.path, live?.head ?? 0), end = along(b.path, b.reach);
        const box = Math.hypot(end.x - b.path.points[0].x, end.z - b.path.points[0].z);
        want.target.set(q.x * 0.45 + end.x * 0.55, 6, q.z * 0.45 + end.z * 0.55); want.dist = Math.min(165, 88 + box * 0.45) * wide;
      } else { const lot = lotOf(b.event.to ?? 'dc'); want.target.set(lot.cx, 8, lot.cz); want.dist = 84 * wide; }
      const office = want.target.x < -14 && want.target.z < 36;
      want.yaw = 0.42 + Math.sin(v.beat * 1.7) * 0.3; want.pitch = (office ? 0.86 : 0.6) + Math.cos(v.beat * 2.3) * 0.05;
    } else if (b) { want.target.set(2, 2, 0); want.dist = 190 * wide; want.yaw = 0.3; want.pitch = 0.62; }
    const k = 1 - Math.exp(-dt * 2);
    shot.target.lerp(want.target, k); shot.dist += (want.dist - shot.dist) * k; shot.yaw += (want.yaw - shot.yaw) * k; shot.pitch += (want.pitch - shot.pitch) * k;
    place();
  };

  const city: City = {
    camera, canvas, follow: true,
    load(p) { play = p; trails.load(p); },
    setHover(i) { hover = i; }, setSelected(i) { selected = i; },
    onManual(cb) { manual = cb; },
    pick(x, y) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObject(buildings.mesh, false)[0];
      return hit?.face ? Math.round(buildings.mesh.geometry.getAttribute('aHost').getX(hit.face.a)) : -1;
    },
    project(i) {
      const lot = lotOf(HOSTS[i].id); mid.set(lot.cx, buildings.heights[i] + 1.5, lot.cz).project(camera);
      if (mid.z > 1) return null;
      return { x: (mid.x * 0.5 + 0.5) * canvas.clientWidth, y: (-mid.y * 0.5 + 0.5) * canvas.clientHeight };
    },
    resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(devicePixelRatio, w * h > 1.6e6 ? 1 : 1.5);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
    },
    frame(v, dt) {
      time += dt; const wrap = time;
      if (city.follow) direct(v, dt); else { controls.update(); shot.target.copy(controls.target); shot.dist = camera.position.distanceTo(controls.target); shot.yaw = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z); shot.pitch = Math.asin((camera.position.y - controls.target.y) / shot.dist); }
      buildings.time.value = wrap; buildings.update(v.hosts, hover, selected);
      bridges.update(v.lift, wrap); traffic.tick(dt, v.hosts, v.lift); water.tick(wrap);
      const first = play?.beats[0], sail = first?.path && v.beat <= 0 ? along(first.path, Math.min(v.trails[0]?.head ?? 0, first.path.length)) : null;
      boats.tick(wrap, sail && v.beat === 0 && sail.y < -0.5 ? sail : v.beat >= 0 ? { ...along(play!.beats[0].path!, 113), dx: 0, dz: -1 } : null, v.beat >= 0 ? 1 : 0);
      if (play) trails.update(v, play, wrap);
      const alive = 1 - v.hosts.reduce((s, h) => s + h.dark, 0) / v.hosts.length; ground.lampLight.set(0.45 + alive * 0.55);
      for (const b of beams) { b.mesh.rotation.y = wrap * b.speed; const h = v.hosts[b.host]; b.mat.uniforms.uPower.value = (1 - h.dark) * (1 - h.isolated); b.mesh.visible = b.mat.uniforms.uPower.value > 0.01; }
      if (!shadowed) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; shadowed = true; }
      composer.render(dt);
    },
  };
  controls.addEventListener('start', () => { if (city.follow) { city.follow = false; manual(); } });
  city.resize();
  return city;
}
