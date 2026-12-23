import {
  Box3, BufferGeometry, DataTexture, DepthTexture, FloatType, Group, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, Ray, RGBAFormat, Scene, UnsignedIntType, Vector3,
  WebGLRenderTarget, type Camera, type Raycaster, type Texture, type WebGLRenderer,
} from 'three';
import type { ItemKind } from '../../content/types';
import type { HostStatus } from '../../sim/types';
import { artSheet, roomSheet, screenSheet } from './art';
import { Builder, type Part } from './geo';
import { blockOutline, section, type Outline, type Section } from '../outline';
import { layout, planOf, settle, stage, widthFor, type LiveInside, type Memory, type Plan, type Slot } from './plan';
import { lookOf } from './looks';
import { Kit, type Moment } from './props';
import { effectOf, makeEffect, makeItem, type Effect, type Made } from './states';
import { buildRooms, type Rooms } from './room';
import { createUniforms, ROOM_ROW, depthMaterial, glassMaterial, glowMaterial, solidMaterial } from './shader';

export interface InteriorOptions {
  quality: 'high' | 'medium' | 'low';
  /** No idle movement: people, screens, machines and the lift hold still. The opening still plays; skip it by passing progress 1. */
  reduced?: boolean;
  /** Vertical field of view of the camera that will look at it, in degrees. The city uses 32. */
  fov?: number;
}
export interface OpenOptions {
  inside: LiveInside; /** Middle of the building's lot, on the ground. */ x: number; y: number; z: number; status: HostStatus;
  /** The measured shape of the building the rooms go into. */
  outline: Outline;
}
export interface Change { floor: number; item: number; effect: Effect }
export interface Shot { target: Vector3; position: Vector3 }
export interface Interior {
  group: Group;
  /** Builds the rooms into the building. Returns where the building has to be cut open to see them. */
  open(o: OpenOptions): Section;
  /**
   * The game changed something in the open room. Rebuilds it in place, at the same moment of the opening and with the same status and
   * selection, and plays what happened: a stolen key lifts off, a dust sheet slides away, chains fall, a lamp comes on. The host only
   * keeps calling update(). Returns what is being played.
   */
  change(inside: LiveInside): Change[];
  close(): void;
  setStatus(s: HostStatus): void;
  update(progress: number, time: number, dt: number): void;
  pick(raycaster: Raycaster): { floor: number; item: number } | null;
  highlight(i: { floor: number; item: number } | null): void;
  anchor(floor: number, item: number): Vector3;
  camera(aspect: number): Shot;
  focus(floor: number, item: number, aspect: number): Shot;
  dispose(): void;
  /** Builds the shaders ahead of time, so the first opening has no hitch. Call once while the city loads. */
  warm(renderer: WebGLRenderer, camera: Camera): Promise<void>;
  /** World size of the building. */
  bounds(): Box3;
  /** Exact size of every item right now, in dollhouse units. Slow; for tests. */
  extents(): { slot: Slot; box: Box3 }[];
  stats(): { buildMs: number; triangles: number; meshes: number };
}

/** The key light comes from above the viewer's left shoulder, low enough to reach well into each room. */
const KEY = new Vector3(-0.42, 0.5, 1).normalize();

/** One second and a bit: long enough to notice, short enough not to wait for. */
const PLAY = 1.15;
interface Play extends Change { t: number; run: (t: number) => void }

interface Live {
  mesh: Mesh; glass: Mesh; glow: Mesh; depth: Mesh; depthScene: Scene; parts: Part[]; root: Part; room: Rooms; plan: Plan; sec: Section; roomData: Float32Array; roomTex: DataTexture; kit: Kit; slots: Slot[]; roots: { part: Part; from: number; to: number; made: Made }[]; plays: Play[];
  pose: Float32Array; poseTex: DataTexture; sheet: Texture; floors: number; buildMs: number; triangles: number; hi: Float32Array;
}

export function createInterior(options: InteriorOptions): Interior {
  const { quality, reduced = false, fov = 32 } = options, group = new Group(); group.name = 'interior'; group.visible = false;
  const screens = screenSheet(), art = artSheet(), blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const u = createUniforms(screens, art, blank), solid = solidMaterial(u, quality), glassMat = glassMaterial(u), glowMat = glowMaterial(u), depthMat = depthMaterial(u);
  u.uKeyDir.value.copy(KEY);
  const shadowSize = quality === 'high' ? 2048 : 1024, keyCam = new OrthographicCamera(-1, 1, 1, -1, 1, 60);
  let shadow: WebGLRenderTarget | null = null, live: Live | null = null, selected = -1, lastProgress = -1, shown = 0, shadowDirty = true, frame = 0, lost = 0;
  const mood = { threat: 0, dark: 0, cold: 0, damage: 0 }, goal = { ...mood }, inv = new Matrix4(), v = new Vector3();

  const shadowMap = () => {
    if (quality === 'low') return null;
    if (!shadow) { // only the depth is used, compared in hardware for soft edges
      const d = new DepthTexture(shadowSize, shadowSize, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter;
      shadow = new WebGLRenderTarget(shadowSize, shadowSize, { depthTexture: d, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false }); u.uShadow.value = d;
    }
    return shadow;
  };

  const aimKey = (plan: Plan) => { // fits the light's view around the rooms
    const all = new Box3(); for (const q of plan.rooms) { all.expandByPoint(v.set(q.x0 - 0.3, q.y, q.zb - 0.2)); all.expandByPoint(v.set(q.x1 + 0.3, q.y + q.h, q.zf + 0.3)); } const c = all.getCenter(new Vector3()); keyCam.position.copy(c).addScaledVector(KEY, 60); keyCam.up.set(0, 1, 0); keyCam.lookAt(c); keyCam.updateMatrixWorld(true);
    const box = new Box3(), m = keyCam.matrixWorld.clone().invert(); for (const x of [all.min.x, all.max.x]) for (const y of [all.min.y, all.max.y]) for (const z of [all.min.z, all.max.z]) box.expandByPoint(v.set(x, y, z).applyMatrix4(m));
    Object.assign(keyCam, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z - 0.5, far: -box.min.z + 0.5 }); keyCam.updateProjectionMatrix();
    u.uKeyMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(keyCam.projectionMatrix).multiply(keyCam.matrixWorldInverse);
  };

  /** The harbor draws the city a second time for its reflection, from below. The cutaway sits that one out. */
  const skipMirror = (mesh: Mesh, camera: Camera) => { const under = camera.matrixWorld.elements[13] < group.position.y - 1; mesh.geometry.setDrawRange(0, under ? 0 : Infinity); return under; };
  /** Runs just before the cutaway is drawn and refreshes the shadows if something moved. */
  const before = (renderer: WebGLRenderer, _scene: Scene, camera: Camera) => {
    if (!live || skipMirror(live.mesh, camera)) return;
    const map = shadowMap(); if (!map || !shadowDirty) return; shadowDirty = false;
    const target = renderer.getRenderTarget(), auto = renderer.autoClear, sm = renderer.shadowMap.autoUpdate; u.uShadow.value = null; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(map); renderer.autoClear = false; renderer.clear(true, true, false); live.mesh.geometry.setDrawRange(0, Infinity); renderer.render(live.depthScene, keyCam);
    renderer.setRenderTarget(target); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sm; u.uShadow.value = map.depthTexture; u.uShadowOn.value = 1;
  };

  const close = () => {
    if (!live) return;
    for (const m of [live.mesh, live.glass, live.glow]) { group.remove(m); m.geometry.dispose(); }
    live.depthScene.clear(); live.poseTex.dispose(); live.roomTex.dispose(); u.uRooms.value = null; live.sheet.dispose(); u.uPose.value = null; u.uRoom.value = blank;
    shadow?.dispose(); shadow = null; u.uShadow.value = null; u.uShadowOn.value = 0; live = null; group.visible = false; selected = -1;
  };

  const setStatus = (s: HostStatus) => { goal.threat = s === 'compromised' ? 1 : s === 'encrypted' || s === 'damaged' ? 0.35 : 0; goal.dark = s === 'encrypted' ? 1 : 0; goal.cold = s === 'isolated' ? 1 : 0; goal.damage = s === 'damaged' ? 1 : 0; };

  /** The same building gives the same rooms, and fitting them takes a moment, so remember the last few. */
  const fitted = new WeakMap<Outline, Map<string, Section>>(), again = (o: Outline, need: number, floors: number) => { let m = fitted.get(o); if (!m) fitted.set(o, m = new Map()); const key = `${need}/${floors}`; let x = m.get(key); if (!x) m.set(key, x = section(o, need, floors)); return x; };
  const memory: Memory = new Map(); let opened: OpenOptions | null = null, clock = 0;
  const open = (o: OpenOptions, playing: Omit<Play, 'run'>[] = []): Section => {
    close(); const t0 = performance.now(), floors = o.inside.floors.length, need = widthFor(Math.max(...o.inside.floors.map((f) => f.items.length))), sec = again(o.outline, need, floors), plan = planOf(sec, floors, need), slots = layout(o.inside, plan, memory), parts: Part[] = [];
    const b = new Builder(parts, 90000), g = new Builder(parts), h = new Builder(parts, 600); b.detail = g.detail = quality === 'high' ? 1 : quality === 'medium' ? 0.8 : 0.62; b.soft = quality === 'high' ? 0.19 : quality === 'medium' ? 0.32 : 0.6; const kit = new Kit(b, g, h), root = b.newPart(null);
    const room = buildRooms(kit, root, o.inside, slots, plan, sec), roots: Live['roots'] = [], walls = b.ni;
    for (const s of slots) {
      const from = parts.length, part = b.newPart(room.slabs[s.floor], s.x, 0, s.z), made = makeItem(kit, part, s);
      kit.pool(part, s.floor, 0, 0.022, 0.02, s.hx * 2.5, s.hz * 2.5, '#ffb04a', 1, 4);
      if (s.prize && s.state !== 'mystery' && s.state !== 'taken' && s.state !== 'empty') { // worth stealing: a brass inlay in the floor and a soft glow behind
        b.on(part, s.floor, () => { const p = { r: 0.68, g: 0.4, b: 0.1, k: 2, e: 0 }; for (const q of [-1, 1]) { b.box(0, 0.002, q * (s.hz + 0.02), s.hx * 2 + 0.02, 0.028, 0.035, p, 0.006); b.box(q * (s.hx - 0.01), 0.002, 0, 0.035, 0.028, s.hz * 2, p, 0.006); } });
        kit.halo(part, s.floor, 0, Math.min(1.35, s.h * 0.56), -s.hz * 0.2, Math.max(1.15, s.h * 0.62), '#ffb03c', 0.36, 3);
      }
      roots.push({ part, from, to: parts.length, made });
    }
    const plays: Play[] = playing.flatMap((q) => { const i = slots.findIndex((s) => s.floor === q.floor && s.item === q.item); return i < 0 ? [] : [{ ...q, run: makeEffect(kit, room.slabs[q.floor], slots[i], q.effect, roots[i].part, roots[i].made) }]; });
    if (quality !== 'low') for (let i = 0; i < 26; i++) { const f = i % floors, q = plan.rooms[f]; kit.halo(root, f, q.x0 + 0.4 + ((i * 2.618) % 1) * (q.x1 - q.x0 - 0.8), q.y + 0.5 + ((i * 0.77) % 2), q.zb + 1 + ((i * 1.37) % 1) * (q.zf - q.zb - 1.3), 0.016, '#ffd9a0', i / 26, 1); }
    b.drawFirst(walls);
    const pose = new Float32Array(parts.length * 16), poseTex = new DataTexture(pose, 4, parts.length, RGBAFormat, FloatType); poseTex.minFilter = poseTex.magFilter = NearestFilter;
    const make = (geo: BufferGeometry, mat: Mesh['material'], order: number) => { const m = new Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {}; m.castShadow = m.receiveShadow = false; group.add(m); return m; };
    const mesh = make(b.geometry(), solid, -10), glass = make(g.geometry(), glassMat, 20), glow = make(h.geometry(), glowMat, 21); mesh.onBeforeRender = before as unknown as Mesh['onBeforeRender']; for (const m of [glass, glow]) m.onBeforeRender = (_r, _s, camera) => { skipMirror(m, camera); };
    const depthScene = new Scene(), depth = new Mesh(mesh.geometry, depthMat); depth.frustumCulled = false; depthScene.add(depth);
    const sheet = roomSheet(o.inside.floors.map((f) => f.name), plan.rooms, slots, room.extras);
    Object.assign(u.uPose, { value: poseTex }); u.uRoom.value = sheet; 
    const roomData = new Float32Array(plan.rooms.length * ROOM_ROW * 4), roomTex = new DataTexture(roomData, ROOM_ROW, plan.rooms.length, RGBAFormat, FloatType), count = plan.rooms.map(() => 0); roomTex.minFilter = roomTex.magFilter = NearestFilter; u.uRooms.value = roomTex; u.uLampColor.value.set(lookOf(o.inside.host).light);
    plan.rooms.forEach((q, i) => { const at = i * ROOM_ROW * 4; roomData.set([q.x0, q.x1, q.zb, q.zf, q.y, q.h - 0.3, 0, 0], at); roomData.set([q.up, i < floors ? i : -1, 0, 0], at + 24); }); for (const l of room.lamps) if (count[l.floor] < 4) roomData.set([l.x, l.y, l.z, l.power], (l.floor * ROOM_ROW + 2 + count[l.floor]++) * 4);
    group.position.set(o.x, o.y, o.z); group.scale.setScalar(plan.scale); u.uPlace.value.set(o.x, o.y, o.z, 1 / plan.scale); group.updateMatrixWorld(true); aimKey(plan);
    setStatus(o.status); Object.assign(mood, goal); lost = 0; lastProgress = -1; shadowDirty = true;
    live = { mesh, glass, glow, depth, depthScene, parts, root, room, kit, slots, roots, plays, pose, poseTex, sheet, plan, sec, roomData, roomTex, floors, buildMs: 0, triangles: (b.ni + g.ni + h.ni) / 3, hi: new Float32Array(slots.length) };
    opened = o; update(0, 0, 0); live.buildMs = performance.now() - t0; return sec;
  };

  const change = (inside: LiveInside): Change[] => {
    const L = live, was = opened; if (!L || !was) return []; const keep = { ...mood }, aim = { ...goal }, { hi } = L, sel = selected, p = shown, late = lost;
    const playing: Omit<Play, 'run'>[] = L.plays.filter((q) => q.t < 1).map(({ floor, item, effect, t }) => ({ floor, item, effect, t }));
    const fresh: Change[] = [];
    if (!reduced && p > 0.9) inside.floors.forEach((fl, floor) => fl.items.forEach((it, item) => { const old = was.inside.floors[floor]?.items[item], effect = old ? effectOf(old.state, it.state) : null; if (!effect) return; const at = playing.findIndex((q) => q.floor === floor && q.item === item); if (at >= 0) playing.splice(at, 1); playing.push({ floor, item, effect, t: 0 }); fresh.push({ floor, item, effect }); }));
    open({ ...was, inside }, playing); Object.assign(mood, keep); Object.assign(goal, aim); lost = late; selected = sel; if (live && live.hi.length === hi.length) live.hi.set(hi); const now: Live | null = live as Live | null, held = now && Float32Array.from(now.hi); update(p, clock, 0); if (now && held) now.hi.set(held);
    return fresh;
  };

  const update = (progress: number, time: number, dt: number) => {
    const L = live; if (!L) return; const p = Math.max(0, Math.min(1, progress)), n = L.floors, { room } = L;
    group.visible = p > 0.0005; shown = p; clock = time;
    const k = 1 - Math.exp(-dt * 1.6); for (const q of Object.keys(mood) as (keyof typeof mood)[]) { mood[q] += (goal[q] - mood[q]) * k; if (Math.abs(goal[q] - mood[q]) < 0.002) mood[q] = goal[q]; }
    const t = reduced ? 4.2 : time; if (!reduced) lost += dt * Math.max(mood.dark, mood.cold * 0.75);
    const m: Moment = { t, mt: t - lost, shut: mood.cold, dead: mood.dark, on: 1 - mood.dark };
    for (const a of L.kit.anims) a(m);

    // --- the opening: the front is drawn up like a curtain and each room comes to life as it passes
    const D = L.roomData; let mean = 0;
    L.plan.rooms.forEach((q, f) => {
      const on = stage.lamp(p, q.up), dead = mood.damage * (f === n - 1 ? 1 : 0), lit = on * on * (3 - 2 * on) * (q.story ? 1 : 0.62) * (1 - mood.dark) * (1 - dead) * (1 - mood.cold * 0.35), at = f * ROOM_ROW * 4; D[at + 6] = lit; D[at + 7] = dead; if (q.story) mean += lit / n;
      room.dress[f].forEach((e, i) => { const d = settle(stage.dress(p, q.up, i % 3), 0.8); e.node.scale.set(0.6 + d * 0.4, Math.max(0.001, d), 0.6 + d * 0.4); if (d <= 0) e.node.scale.setScalar(0.001); });
      room.tape[f].node.scale.set(Math.max(0.001, mood.cold), mood.cold > 0.01 ? 1 : 0.001, 1);
    });
    L.roomTex.needsUpdate = true; u.uMean.value = mean; u.uOpen.value = stage.curtain(p);
    for (const h of room.hung) h.part.node.scale.setScalar(Math.max(0.001, settle(stage.dress(p, L.plan.rooms[h.floor].up, 0), 0.8)));
    const bad = Math.max(0, Math.min(1, (mood.threat - 0.45) * 2.4)); room.thief.forEach((q, i) => { const e = settle(Math.max(0, Math.min(1, bad * 1.5 - i * 0.16)) * stage.dress(p, L.plan.rooms[i].up, 2), 0.9); q.node.scale.set(0.5 + e * 0.5, Math.max(0.001, e), 0.5 + e * 0.5); if (e <= 0) q.node.scale.setScalar(0.001); });
    L.slots.forEach((s, i) => {
      const e = stage.item(p, L.plan.rooms[s.floor].up, s.item), d = settle(e, 1.3), r = L.roots[i], node = r.part.node; node.scale.setScalar(Math.max(0.001, d)); node.rotation.y = (1 - Math.min(1, e * 1.2)) * -0.5; node.position.y = (1 - e) * (1 - e) * 0.35 * (e > 0 ? 1 : 0);
      const want = i === selected ? 1 : 0; L.hi[i] += (want - L.hi[i]) * (1 - Math.exp(-dt * 9)); if (dt === 0) L.hi[i] = want; const glow = e * (s.kind === 'door' && !s.prize ? 1 - mood.cold : 1); for (let q = r.from; q < r.to; q++) { L.parts[q].hi = L.hi[i]; L.parts[q].glow = glow; }
    });
    for (const q of L.plays) { q.t = Math.min(1, q.t + dt / PLAY); q.run(q.t); }
    u.uTime.value = t; u.uThreat.value = mood.threat; u.uDark.value = mood.dark; u.uCold.value = mood.cold; u.uDamage.value = mood.damage;

    L.root.node.updateMatrixWorld(true);
    for (const q of L.parts) { const e = q.node.matrixWorld.elements, o = q.id * 16; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) L.pose[o + r * 4 + c] = e[c * 4 + r]; L.pose[o + 12] = q.glow; L.pose[o + 13] = q.hi; L.pose[o + 14] = q.fade; L.pose[o + 15] = q.dim; }
    L.poseTex.needsUpdate = true; if (p !== lastProgress || (!reduced && ++frame % (quality === 'high' ? 3 : 6) === 0)) shadowDirty = true; lastProgress = p;
  };

  const slotOf = (floor: number, item: number) => { const s = live?.slots.find((q) => q.floor === floor && q.item === item); if (!s) throw new Error(`No item ${item} on floor ${floor}`); return s; };
  const world = (x: number, y: number, z: number) => group.localToWorld(new Vector3(x, y, z));
  /** A camera that fits a rectangle, w by h, standing at z. */
  const shot = (x: number, y: number, z: number, w: number, h: number, yaw: number, pitch: number, aspect: number): Shot => {
    const tan = Math.tan((fov * Math.PI) / 360), d = Math.max(h / 2 / tan, w / 2 / (tan * aspect)), c = Math.cos(pitch);
    return { target: world(x, y, z), position: world(x + Math.sin(yaw) * c * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * c * d) };
  };

  return {
    group, open: (o) => open(o), change, close, setStatus, update,
    pick(raycaster) {
      if (!live || shown < 0.9) return null; const ray = new Ray().copy(raycaster.ray).applyMatrix4(inv.copy(group.matrixWorld).invert()), box = new Box3(); let best: { floor: number; item: number } | null = null, near = Infinity;
      for (const s of live.slots) { box.min.set(s.x - s.hx, s.y, s.z - s.hz); box.max.set(s.x + s.hx, s.y + s.h, s.z + s.hz); const hit = ray.intersectBox(box, v); if (hit) { const d = hit.distanceToSquared(ray.origin); if (d < near) { near = d; best = { floor: s.floor, item: s.item }; } } }
      return best;
    },
    highlight(i) { selected = i && live ? live.slots.findIndex((s) => s.floor === i.floor && s.item === i.item) : -1; },
    anchor(floor, item) { const s = slotOf(floor, item); return world(s.x, s.y + s.h * 0.86, s.z + s.hz * 0.5); },
    camera(aspect) { // the whole building, so a tower is seen as a tower
      if (!live) return shot(0, 5, 0, 14, 14, 0.2, 0.17, aspect); const rooms = live.plan.rooms, w = Math.max(...rooms.map((q) => q.x1)) - Math.min(...rooms.map((q) => q.x0)), top = live.plan.top, tall = aspect < 0.8; return shot(0, top * 0.5, 0, w + (tall ? 2 : 4), top * 1.12 + 1.5, tall ? 0.14 : 0.24, top > 34 ? 0.1 : 0.16, aspect);
    },
    focus(floor, item, aspect) { const s = slotOf(floor, item), q = live!.plan.rooms[floor], side = -(s.x - (q.x0 + q.x1) / 2) / 6; return shot(s.x, s.y + 1.32, s.z + s.hz * 0.4, aspect < 0.8 ? 3.1 : 5, 3.75, side * 0.42, 0.13, aspect); },
    bounds() { const o = live?.sec.outline; return new Box3(v.set(-1, 0, -1).add(group.position).clone(), v.set(1, o?.top ?? 10, 1).add(group.position).clone()); },
    async warm(renderer, camera) { // opens a rehearsal building off screen: compiles the shaders and gets the browser to optimize the builder
      const kinds: ItemKind[] = ['door', 'person', 'key', 'files', 'program', 'screen', 'vault', 'mail', 'robot', 'camera', 'pipe'], stand = group.parent, room = new Scene(), t = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), old = renderer.getRenderTarget();
      room.add(group); const practice = blockOutline(9, 14, 9);
      for (let k = 0; k < 3; k++) { open({ inside: { host: `rehearsal-${k}`, floors: [0, 1, 2, 3].map((f) => ({ name: '', about: '', items: [0, 1, 2, 3].map((i) => ({ kind: kinds[(f * 4 + i + k * 5) % 11], name: '', about: '' })) })) }, x: 0, y: 0, z: 0, outline: practice, status: 'healthy' }); update(1, 0, 0); await new Promise((r) => setTimeout(r)); }
      renderer.setRenderTarget(t); const ready = renderer.compileAsync(room, camera); renderer.setRenderTarget(old); await ready;
      if (live) { renderer.setRenderTarget(t); renderer.render(room, camera); renderer.setRenderTarget(old); } close(); t.dispose(); stand?.add(group);
    },
    extents() {
      if (!live) return []; const L = live, geos = [L.mesh.geometry, L.glass.geometry], out = L.slots.map((slot) => ({ slot, box: new Box3() })), owner = new Int32Array(L.parts.length).fill(-1); L.roots.forEach((r, i) => owner.fill(i, r.from, r.to));
      for (const g of geos) { const q = g.getAttribute('position'), d = g.getAttribute('aData'); for (let i = 0; i < q.count; i++) { const id = d.getX(i), o = owner[id]; if (o >= 0) out[o].box.expandByPoint(v.fromBufferAttribute(q, i).applyMatrix4(L.parts[id].node.matrixWorld)); } } return out;
    },
    stats: () => ({ buildMs: live?.buildMs ?? 0, triangles: live?.triangles ?? 0, meshes: live ? 3 : 0 }),
    dispose() { close(); for (const m of [solid, glassMat, glowMat, depthMat]) m.dispose(); for (const t of [screens, art, blank]) t.dispose(); group.removeFromParent(); },
  };
}
export type { Effect, LiveInside };
