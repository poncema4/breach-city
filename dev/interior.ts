/** Test page for the cutaway: a real corner of the city, one building opened. Driven by window.__in from the screenshot script. */
import '@fontsource-variable/overpass';
import {
  Color, DirectionalLight, FogExp2, HalfFloatType, HemisphereLight, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Raycaster, Scene, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createBuildings } from '../src/city/buildings';
import { createGround } from '../src/city/ground';
import { lotOf } from '../src/city/layout';
import { loadModels } from '../src/city/models';
import { createSky, HAZE } from '../src/city/sky';
import { createWater } from '../src/city/water';
import { HOSTS } from '../src/sim/world';
import { createInterior } from '../src/city/interior';
import { insideOf } from '../src/content';
import type { Inside } from '../src/content/types';
import type { HostStatus } from '../src/sim/types';

const I = (kind: Inside['floors'][0]['items'][0]['kind'], name: string, prize = false) => ({ kind, name, about: 'Sample text for the test page.', prize });
const SAMPLES: Record<string, Inside> = {
  dc: { host: 'dc', floors: [
    { name: 'Front desk', about: '', items: [I('door', 'Login service'), I('person', 'Domain admin', true), I('door', 'File sharing'), I('camera', 'Login log')] },
    { name: 'Directory', about: '', items: [I('files', 'All accounts'), I('person', 'Help desk'), I('screen', 'Policy console'), I('robot', 'Backup job'), I('files', 'Group policies')] },
    { name: 'Engine room', about: '', items: [I('program', 'Directory service'), I('pipe', 'Link to every PC'), I('program', 'Clock service'), I('pipe', 'Link to the cloud')] },
    { name: 'Key vault', about: '', items: [I('vault', 'Password database', true), I('key', 'Master key', true), I('mail', 'Alerts'), I('key', 'Service keys')] },
  ] },
  'fin-03': { host: 'fin-03', floors: [
    { name: 'Entrance', about: '', items: [I('door', 'Remote desktop'), I('mail', 'Inbox'), I('camera', 'Event log')] },
    { name: 'Desk', about: '', items: [I('person', 'Dana, Finance'), I('screen', 'Spreadsheet'), I('files', 'Invoices'), I('program', 'Browser')] },
    { name: 'Memory', about: '', items: [I('key', 'Saved passwords', true), I('robot', 'Update task'), I('pipe', 'Mapped drives')] },
  ] },
  jump: { host: 'jump', floors: [
    { name: 'Gate', about: '', items: [I('door', 'Admin login', true), I('camera', 'Session recording'), I('person', 'Admin'), I('door', 'Tunnel'), I('screen', 'Sessions')] },
    { name: 'Tools', about: '', items: [I('robot', 'Scripts'), I('program', 'Remote tools'), I('screen', 'Console'), I('robot', 'Service account'), I('robot', 'Patch job')] },
    { name: 'Post', about: '', items: [I('mail', 'Alerts'), I('mail', 'Tickets'), I('mail', 'Reports'), I('person', 'Visitor'), I('pipe', 'Server link')] },
    { name: 'Strongroom', about: '', items: [I('vault', 'Secrets', true), I('vault', 'Certificates'), I('vault', 'Backups'), I('key', 'Admin keys', true), I('files', 'Logs')] },
  ] },
};
const three = (kinds: string[], host: string): Inside => ({ host, floors: kinds.map((k) => ({ name: k, about: '', items: [0, 1, 2].map(() => I(k as 'door', k)) })) });
SAMPLES.zoo1 = three(['door', 'person', 'key', 'files'], 'zoo1'); SAMPLES.zoo2 = three(['program', 'screen', 'vault', 'mail'], 'zoo2'); SAMPLES.zoo3 = three(['robot', 'camera', 'pipe'], 'zoo3');
/** Rooms that show every state side by side: 'key:taken' is three keys, all taken. */
const row = (...cells: string[]) => ({ name: cells[0], about: '', items: cells.map((c) => { const [kind, state] = c.split(':'); return { ...I(kind as 'door', c, state === 'mystery' || state === 'taken'), ...(state ? { state } : {}) }; }) });
const thrice = (c: string) => row(c, c, c);
const STATES: Record<string, Inside> = {
  stateA: { host: 'zoo1', floors: [thrice('key:taken'), thrice('key:empty'), thrice('files:taken'), thrice('files:empty')] },
  stateB: { host: 'zoo2', floors: [thrice('vault:taken'), thrice('vault:empty'), thrice('vault:locked'), thrice('files:locked')] },
  stateC: { host: 'zoo3', floors: [row('camera:on', 'door:on', 'key:on', 'program:on'), row('camera:off', 'door:off', 'key:off', 'program:off'), row('key:mystery', 'person:mystery', 'vault:mystery', 'person:taken'), thrice('mail:locked')] },
};
Object.assign(SAMPLES, STATES);
const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement, bare = q.has('bare');
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.32; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.setPixelRatio(1);
const scene = new Scene(); scene.fog = new FogExp2(HAZE.clone().multiplyScalar(0.32), 0.0014); scene.background = new Color('#0b1620'); const camera = new PerspectiveCamera(32, 1, 2, 2200);
scene.add(createSky()); { const env = new Scene(); env.add(createSky()); const g = new PMREMGenerator(renderer); scene.environment = g.fromScene(env, 0, 1, 1200).texture; scene.environmentIntensity = 0.9; g.dispose(); }
scene.add(new HemisphereLight('#8fa6c2', '#2b2c30', 0.7)); const sun = new DirectionalLight('#ff9a6a', 0.9); sun.position.set(-150, 78, -165); scene.add(sun); const moon = new DirectionalLight('#b4c6de', 1.05); moon.position.set(120, 150, 95); scene.add(moon);
const models = await loadModels(() => {}), buildings = bare ? null : createBuildings(models);
if (buildings) { const water = createWater(1024, () => {}); water.tick(3); scene.add((createGround as (px: number, m: unknown) => ReturnType<typeof createGround>)(9, models).group, buildings.mesh, water.mesh); }
/** The host app fades the real building and lowers whatever stands in front of it. */
const hide = (host: string) => {
  if (!buildings) return; const a = lotOf(host);
  buildings.update(HOSTS.map((h) => { const l = lotOf(h.id); return { infected: 0, dark: 0, damaged: 0, isolated: 0, pulse: 0, shield: 0, fog: 0, suspicious: 0, cut: h.id === host ? 1 : l.y <= a.y + 1 && l.cz >= a.cz - 1 && Math.abs(l.cx - a.cx) < 4 + (l.cz - a.cz) * 0.55 ? 0.99 : 0 }; }) as never, -1, -1);
};
const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new Vector2(4, 4), 0.34, 0.5, 0.95); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
const interior = createInterior({ quality: (q.get('quality') as 'high') ?? 'high', reduced: q.has('reduced') }); scene.add(interior.group);
let time = 10, progress = 1, sample = 'dc'; const base = { calls: 0, triangles: 0 };
const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); };
const aim = (s: { target: { x: number; y: number; z: number }; position: { x: number; y: number; z: number } }) => { camera.position.set(s.position.x, s.position.y, s.position.z); camera.lookAt(s.target.x, s.target.y, s.target.z); camera.updateMatrixWorld(true); };
const api = {
  interior, renderer, scene, camera, samples: SAMPLES,
  open(id: string, status: HostStatus = 'healthy', at = /^(zoo|state)/.test(id) ? 'dc' : id) { sample = id; SAMPLES[id] ??= insideOf(id); const l = lotOf(at); hide(at); interior.open({ inside: SAMPLES[id], x: l.cx, y: l.y, z: l.cz, width: l.size, depth: l.size, height: 20, status }); progress = 1; interior.update(1, time, 0); aim(interior.camera(camera.aspect)); },
  put(inside: Inside, at = 'fin-03') { SAMPLES.now = inside; api.open('now', 'healthy', at); },
  change(inside: Inside) { SAMPLES[sample] = inside; return interior.change(inside); },
  run(s: number) { for (let k = 0; k < Math.round(s * 60); k++) { time += 1 / 60; interior.update(progress, time, 1 / 60); } },
  insideOf,
  set(p: number, t = time) { progress = p; time = t; interior.update(p, t, 0); },
  wide(k = 1) { const s = interior.camera(camera.aspect); s.position.lerp(s.target, 1 - k); aim(s); },
  floor(f: number) { const n = SAMPLES[sample].floors[f].items.length, a = interior.focus(f, 0, camera.aspect), b = interior.focus(f, n - 1, camera.aspect); a.target.lerp(b.target, 0.5); a.position.lerp(b.position, 0.5).sub(a.target).multiplyScalar(2.05).add(a.target); aim(a); },
  focus(f: number, i: number, hi = true) { aim(interior.focus(f, i, camera.aspect)); interior.highlight(hi ? { floor: f, item: i } : null); interior.update(progress, time, 0); },
  draw(dt = 0) { if (dt) { time += dt; interior.update(progress, time, dt); } renderer.info.autoReset = false; renderer.info.reset(); composer.render(dt); renderer.info.autoReset = true; return { ...renderer.info.render, ...renderer.info.memory, programs: renderer.info.programs?.length }; },
  cost() { const all = api.draw(); interior.group.visible = false; const off = api.draw(); interior.group.visible = true; base.calls = all.calls - off.calls; base.triangles = all.triangles - off.triangles; return { ...base, ...interior.stats() }; },
  bench(n = 12) { const ms: number[] = []; for (let k = 0; k < n; k++) { api.open(['dc', 'fin-03', 'jump', 'erp-db'][k % 4]); ms.push(Math.round(interior.stats().buildMs)); } return ms; },
  leak(n = 50) { const at = () => { api.draw(); return { ...renderer.info.memory, programs: renderer.info.programs!.length }; }; for (const h of ['dc', 'fin-03', 'jump']) { api.open(h); api.draw(1 / 60); } interior.close(); const a = at(); for (let k = 0; k < n; k++) { api.open(['dc', 'fin-03', 'jump'][k % 3]); api.draw(1 / 60); interior.close(); } return [a, at()]; },
  pickAll() { const r = new Raycaster(), out: string[] = []; SAMPLES[sample].floors.forEach((f, i) => f.items.forEach((_, k) => { const a = interior.anchor(i, k); r.set(camera.position, a.clone().sub(camera.position).normalize()); const h = interior.pick(r); if (!h || h.floor !== i || h.item !== k) out.push(`${i}.${k} -> ${h ? `${h.floor}.${h.item}` : 'none'}`); })); return out; },
};
size(); addEventListener('resize', () => { size(); api.wide(); }); await document.fonts.load("700 30px 'Overpass Variable'"); await interior.warm(renderer, camera);
(window as never as { __in: typeof api }).__in = api; api.open(q.get('host') ?? 'dc'); if (q.has('play')) { const go = () => { progress = 0.5 - 0.5 * Math.cos(Math.min(1, ((performance.now() / 4000) % 2)) * Math.PI); api.draw(1 / 60); requestAnimationFrame(go); }; go(); } else api.draw();
document.documentElement.dataset.ready = '1';
