import {
  Box3, BufferGeometry, DataTexture, DepthTexture, FloatType, Group, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, Ray, RGBAFormat, Scene, Sphere, UnsignedIntType, Vector3,
  WebGLRenderTarget, type Camera, type Raycaster, type Texture, type WebGLRenderer,
} from 'three';
import type { ItemKind } from '../../content/types';
import type { HostStatus } from '../../sim/types';
import { artSheet, roomSheet, screenSheet } from './art';
import { Builder, K, paint, type Paint, type Part } from './geo';
import { block, section, type Section } from '../outline';
import { layout, planOf, settle, stage, type LiveInside, type Memory, type Plan, type Slot } from './plan';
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
  /** Where the building is cut and which rooms fit into it. */
  section: Section; /** Width of a story room the section was made for. */ need: number;
  /** Color of the walls where they are cut, and their pattern: 0 plaster, 3 brick, 4 stone, 5 steel. */
  stuff?: { color: string; pattern: number };
}
export interface Change { floor: number; item: number; effect: Effect }
export interface Shot { target: Vector3; position: Vector3 }
export interface Interior {
  group: Group;
  /** Starts building the rooms. The work is spread over the next frames by update(). */
  open(o: OpenOptions): void;
  /** True when the rooms can be seen. */
  readonly ready: boolean;
  /** Does whatever is left to build at once. */
  finish(): void;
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
  /** The center of a thing, for finding the one closest to a fingertip. */
  middle(floor: number, item: number): Vector3;
  /** Where somebody who should not be here stands, one place on each floor of the story. */
  intruders(): Vector3[];
  /** The whole building. */
  camera(aspect: number): Shot;
  /** The floors of the story, as large as they go. */
  rest(aspect: number): Shot;
  focus(floor: number, item: number, aspect: number): Shot;
  dispose(): void;
  /** Builds the shaders ahead of time, so the first opening has no hitch. Call once while the city loads. */
  warm(renderer: WebGLRenderer, camera: Camera): Promise<void>;
  /** World size of the building. */
  bounds(): Box3;
  /** Exact size of every item right now, in dollhouse units. Slow; for tests. */
  extents(): { slot: Slot; box: Box3 }[];
  /** Corners of furniture and walls that poke into the space of a clickable thing or a floor's name. Slow; for tests. */
  clashes(): string[];
  plan(): Plan | null;
  stats(): { buildMs: number; triangles: number; meshes: number };
}

/** The key light comes from above the viewer's left shoulder, low enough to reach well into each room. */
const KEY = new Vector3(-0.42, 0.5, 1).normalize();

/** One second and a bit: long enough to notice, short enough not to wait for. */
const PLAY = 1.15;
interface Play extends Change { t: number; run: (t: number) => void }

type Pending = Omit<Play, 'run'>;
/** What is known before the first wall stands: enough to aim a camera and to name things. */
interface Base { o: OpenOptions; plan: Plan; slots: Slot[] }
interface Live extends Base {
  mesh: Mesh; glass: Mesh; glow: Mesh; depth: Mesh; depthScene: Scene; parts: Part[]; root: Part; room: Rooms; roomData: Float32Array; roomTex: DataTexture; kit: Kit; roots: { part: Part; from: number; to: number; made: Made }[]; plays: Play[];
  pose: Float32Array; poseTex: DataTexture; sheet: Texture; floors: number; triangles: number; hi: Float32Array;
}

export function createInterior(options: InteriorOptions): Interior {
  const { quality, reduced = false, fov = 32 } = options, group = new Group(); group.name = 'interior'; group.visible = false;
  const screens = screenSheet(), art = artSheet(), blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const u = createUniforms(screens, art, blank), solid = solidMaterial(u, quality), glassMat = glassMaterial(u), glowMat = glowMaterial(u), depthMat = depthMaterial(u);
  u.uKeyDir.value.copy(KEY);
  const shadowSize = quality === 'high' ? 2048 : 1024, keyCam = new OrthographicCamera(-1, 1, 1, -1, 1, 60);
  let shadow: WebGLRenderTarget | null = null, live: Live | null = null, selected = -1, lastProgress = -1, shown = 0, shadowDirty = true, frame = 0, lost = 0;
  let base: Base | null = null, job: { work: Generator<void, Live>; first: boolean; plays: Pending[]; ms: number } | null = null;
  const mood = { threat: 0, dark: 0, cold: 0, damage: 0, mend: 0 }, goal = { ...mood }, inv = new Matrix4(), v = new Vector3();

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

  const drop = (L: Live) => { for (const m of [L.mesh, L.glass, L.glow]) { group.remove(m); m.geometry.dispose(); } L.depthScene.clear(); L.poseTex.dispose(); L.roomTex.dispose(); L.sheet.dispose(); };
  const close = () => {
    job = null; base = null; if (live) drop(live); u.uRooms.value = null; u.uPose.value = null; u.uRoom.value = blank;
    shadow?.dispose(); shadow = null; u.uShadow.value = null; u.uShadowOn.value = 0; live = null; group.visible = false; selected = -1;
  };

  const setStatus = (s: HostStatus) => {
    if (s === 'healthy' && base && (goal.dark || goal.damage || goal.threat)) mood.mend = 1; // back from the worst: for a while somebody is still repairing
    goal.threat = s === 'compromised' ? 1 : s === 'encrypted' || s === 'damaged' ? 0.35 : 0; goal.dark = s === 'encrypted' ? 1 : 0; goal.cold = s === 'isolated' ? 1 : 0; goal.damage = s === 'damaged' ? 1 : 0;
  };

  const memory: Memory = new Map(); let buildMs = 0;
  const lay = (o: OpenOptions): Base => { const plan = planOf(o.section, o.inside.floors.length, o.need); return { o, plan, slots: layout(o.inside, plan, memory) }; };

  /** Builds everything, a room or a thing at a time. */
  function* construct({ o, plan, slots }: Base, playing: Pending[]): Generator<void, Live> {
    const floors = o.inside.floors.length, parts: Part[] = [], b = new Builder(parts, 60000), g = new Builder(parts), h = new Builder(parts, 800), stuff: Paint = paint(o.stuff?.color ?? '#d9ccb0', K.Wall, o.stuff?.pattern ?? 0); b.detail = g.detail = quality === 'high' ? 1 : quality === 'medium' ? 0.8 : 0.62; b.soft = quality === 'high' ? 0.19 : quality === 'medium' ? 0.32 : 0.6; const kit = new Kit(b, g, h), root = b.newPart(null);
    const room = yield* buildRooms(kit, root, o.inside, slots, plan, o.section, stuff), roots: Live['roots'] = [], walls = b.ni;
    for (const slot of slots) {
      const s = slot.fit < 1 ? { ...slot, hx: slot.hx / slot.fit, hz: slot.hz / slot.fit, h: slot.h / slot.fit } : slot, from = parts.length, part = b.newPart(room.slabs[s.floor], s.x, 0, s.z), made = makeItem(kit, part, s);
      kit.pool(part, s.floor, 0, 0.022, 0.02, s.hx * 2.5, s.hz * 2.5, '#ffb04a', 1, 4);
      if (s.prize && s.state !== 'mystery' && s.state !== 'taken' && s.state !== 'empty') { // worth stealing: a brass inlay in the floor and a soft glow behind
        b.on(part, s.floor, () => { const p = paint('#d9a45a', K.Brass); for (const q of [-1, 1]) { b.box(0, 0.002, q * (s.hz + 0.02), s.hx * 2 + 0.02, 0.028, 0.035, p, 0.006); b.box(q * (s.hx - 0.01), 0.002, 0, 0.035, 0.028, s.hz * 2, p, 0.006); } });
        kit.halo(part, s.floor, 0, Math.min(1.35, s.h * 0.56), -s.hz * 0.2, Math.max(1.15, s.h * 0.62), '#ffb03c', 0.36, 3);
      }
      roots.push({ part, from, to: parts.length, made }); yield;
    }
    const plays: Play[] = playing.flatMap((q) => { const i = slots.findIndex((s) => s.floor === q.floor && s.item === q.item); return i < 0 ? [] : [{ ...q, run: makeEffect(kit, room.slabs[q.floor], slots[i], q.effect, roots[i].part, roots[i].made) }]; });
    if (quality !== 'low') for (let i = 0; i < 26; i++) { const f = i % floors, q = plan.rooms[f]; kit.halo(root, f, q.x0 + 0.4 + ((i * 2.618) % 1) * (q.x1 - q.x0 - 0.8), q.y + 0.5 + ((i * 0.77) % 2), q.zb + 1 + ((i * 1.37) % 1) * (q.zf - q.zb - 1.3), 0.016, '#ffd9a0', i / 26, 1); }
    b.drawFirst(walls); yield;
    const geo = b.geometry(); yield; const sheet = roomSheet(o.inside.floors.map((f) => f.name), plan.rooms, slots, room.extras); yield;
    const pose = new Float32Array(parts.length * 16), poseTex = new DataTexture(pose, 4, parts.length, RGBAFormat, FloatType); poseTex.minFilter = poseTex.magFilter = NearestFilter;
    const make = (geometry: BufferGeometry, mat: Mesh['material'], order: number) => { const m = new Mesh(geometry, mat); geometry.boundingSphere = new Sphere(new Vector3(0, plan.top / 2, 0), plan.top); m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {}; m.castShadow = m.receiveShadow = false; return m; };
    const mesh = make(geo, solid, -10), glass = make(g.geometry(), glassMat, 20), glow = make(h.geometry(), glowMat, 21); mesh.onBeforeRender = before as unknown as Mesh['onBeforeRender']; for (const m of [glass, glow]) m.onBeforeRender = (_r, _s, camera) => { skipMirror(m, camera); };
    const depthScene = new Scene(), depth = new Mesh(geo, depthMat); depth.frustumCulled = false; depthScene.add(depth);
    const roomData = new Float32Array(plan.rooms.length * ROOM_ROW * 4), roomTex = new DataTexture(roomData, ROOM_ROW, plan.rooms.length, RGBAFormat, FloatType), count = plan.rooms.map(() => 0); roomTex.minFilter = roomTex.magFilter = NearestFilter;
    plan.rooms.forEach((q, i) => { const at = i * ROOM_ROW * 4; roomData.set([q.x0, q.x1, q.zb, q.zf, q.y, q.h - 0.3, 0, 0], at); roomData.set([q.up, i < floors ? i : -1, 0, 0], at + 24); }); for (const l of room.lamps) if (count[l.floor] < 4) roomData.set([l.x, l.y, l.z, l.power], (l.floor * ROOM_ROW + 2 + count[l.floor]++) * 4);
    return { o, plan, slots, mesh, glass, glow, depth, depthScene, parts, root, room, kit, roots, plays, pose, poseTex, sheet, roomData, roomTex, floors, triangles: (b.ni + g.ni + h.ni) / 3, hi: new Float32Array(slots.length) };
  }
  const install = (L: Live) => {
    const old = live; if (old) { if (old.hi.length === L.hi.length) L.hi.set(old.hi); drop(old); }
    group.add(L.mesh, L.glass, L.glow); u.uPose.value = L.poseTex; u.uRoom.value = L.sheet; u.uRooms.value = L.roomTex; u.uLampColor.value.set(lookOf(L.o.inside.host).light); aimKey(L.plan); shadowDirty = true; lastProgress = -1; live = L;
  };
  /** Goes on building for a few milliseconds, or until it is done. */
  const work = (budget: number) => { const j = job; if (!j) return; const t0 = performance.now(); let n = j.work.next(); while (!n.done && performance.now() - t0 < budget) n = j.work.next(); j.ms += performance.now() - t0; if (n.done) { job = null; buildMs = j.ms; install(n.value); } };

  const open = (o: OpenOptions) => {
    close(); base = lay(o); const { scale } = base.plan; group.position.set(o.x, o.y, o.z); group.scale.setScalar(scale); u.uPlace.value.set(o.x, o.y, o.z, 1 / scale); group.updateMatrixWorld(true);
    setStatus(o.status); Object.assign(mood, goal, { mend: 0 }); lost = 0; job = { work: construct(base, []), first: true, plays: [], ms: 0 };
  };
  const change = (inside: LiveInside): Change[] => {
    if (!base) return []; const was = base.o.inside, fresh: Change[] = [], playing: Pending[] = [...(job?.plays ?? []), ...(live && !job ? live.plays.filter((q) => q.t < 1).map(({ floor, item, effect, t }) => ({ floor, item, effect, t })) : [])];
    if (!reduced && shown > 0.9) inside.floors.forEach((fl, floor) => fl.items.forEach((it, item) => { const old = was.floors[floor]?.items[item], effect = old ? effectOf(old.state, it.state) : null; if (!effect) return; const at = playing.findIndex((q) => q.floor === floor && q.item === item); if (at >= 0) playing.splice(at, 1); playing.push({ floor, item, effect, t: 0 }); fresh.push({ floor, item, effect }); }));
    base = lay({ ...base.o, inside }); job = { work: construct(base, playing), first: !live, plays: playing, ms: 0 }; return fresh; // the old room stays in view until the new one stands
  };

  const update = (progress: number, time: number, dt: number) => {
    work(quality === 'low' ? 5 : 7); const L = live, p = Math.max(0, Math.min(1, progress)); shown = p; if (!L) return; const n = L.floors, { room } = L;
    group.visible = p > 0.0005;
    const k = 1 - Math.exp(-dt * 1.6); for (const q of Object.keys(mood) as (keyof typeof mood)[]) { if (q === 'mend') { mood.mend = Math.max(0, mood.mend - dt / 40); continue; } mood[q] += (goal[q] - mood[q]) * k; if (Math.abs(goal[q] - mood[q]) < 0.002) mood[q] = goal[q]; }
    const t = reduced ? 4.2 : time; if (!reduced) lost += dt * Math.max(mood.dark, mood.cold * 0.75);
    const m: Moment = { t, mt: t - lost, shut: mood.cold, dead: mood.dark, on: 1 - mood.dark };
    for (const a of L.kit.anims) a(m);

    // --- the opening: the front is drawn up like a curtain and each room comes to life as it passes
    const D = L.roomData; let mean = 0;
    L.plan.rooms.forEach((q, f) => {
      const on = stage.lamp(p, q.up), dead = mood.damage * (f === n - 1 ? 1 : 0), lit = on * on * (3 - 2 * on) * (q.story ? 1 : 0.62) * (1 - mood.dark) * (1 - dead) * (1 - mood.damage * (0.25 + 0.3 * Math.max(0, Math.sin(t * 7.3 + f * 2.1) * Math.sin(t * 2.9 + f)))) * (1 - mood.cold * 0.35), at = f * ROOM_ROW * 4; D[at + 6] = lit; D[at + 7] = dead; if (q.story) mean += lit / n;
      room.dress[f].forEach((e, i) => { const d = settle(stage.dress(p, q.up, i % 3), 0.8); e.node.scale.set(0.6 + d * 0.4, Math.max(0.001, d), 0.6 + d * 0.4); if (d <= 0) e.node.scale.setScalar(0.001); });
      room.tape[f].node.scale.set(Math.max(0.001, mood.cold), mood.cold > 0.01 ? 1 : 0.001, 1);
    });
    L.roomTex.needsUpdate = true; u.uMean.value = mean; u.uOpen.value = stage.curtain(p);
    for (const h of room.hung) h.part.node.scale.setScalar(Math.max(0.001, settle(stage.dress(p, L.plan.rooms[h.floor].up, 0), 0.8)));
    const bad = Math.max(0, Math.min(1, (mood.threat - 0.45) * 2.4)); room.thief.forEach((q, i) => { const e = settle(Math.max(0, Math.min(1, bad * 1.5 - i * 0.16)) * stage.dress(p, L.plan.rooms[i].up, 2), 0.9); q.node.scale.set(0.5 + e * 0.5, Math.max(0.001, e), 0.5 + e * 0.5); if (e <= 0) q.node.scale.setScalar(0.001); });
    const broken = settle(Math.max(mood.damage, Math.min(1, mood.mend * 1.6)) * p, 0.7); room.wreck.forEach((q) => q.node.scale.set(1, Math.max(0.001, broken), broken > 0.02 ? 1 : 0.001)); if (mood.damage > 0.01) room.hung.forEach((h, i) => { h.part.node.rotation.z += mood.damage * (i % 3 ? 0.34 : -0.42) * (i % 2 ? 1 : 0.5); });
    const busy = settle(Math.min(1, mood.mend * 8), 0.9); room.mend.forEach((q) => q.node.scale.set(0.6 + busy * 0.4, Math.max(0.001, busy), 0.6 + busy * 0.4));
    L.slots.forEach((s, i) => {
      const e = stage.item(p, L.plan.rooms[s.floor].up, s.item), d = settle(e, 1.3), r = L.roots[i], node = r.part.node; node.scale.setScalar(Math.max(0.001, d * s.fit)); node.rotation.y = (1 - Math.min(1, e * 1.2)) * -0.5; node.position.y = (1 - e) * (1 - e) * 0.35 * (e > 0 ? 1 : 0);
      const want = i === selected ? 1 : 0; L.hi[i] += (want - L.hi[i]) * (1 - Math.exp(-dt * 9)); if (dt === 0) L.hi[i] = want; const glow = e * (s.kind === 'door' && !s.prize ? 1 - mood.cold : 1); for (let q = r.from; q < r.to; q++) { L.parts[q].hi = L.hi[i]; L.parts[q].glow = glow; }
    });
    for (const q of L.plays) { q.t = Math.min(1, q.t + dt / PLAY); q.run(q.t); }
    u.uTime.value = t; u.uThreat.value = mood.threat; u.uDark.value = mood.dark; u.uCold.value = mood.cold; u.uDamage.value = mood.damage;

    L.root.node.updateMatrixWorld(true);
    for (const q of L.parts) { const e = q.node.matrixWorld.elements, o = q.id * 16; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) L.pose[o + r * 4 + c] = e[c * 4 + r]; L.pose[o + 12] = q.glow; L.pose[o + 13] = q.hi; L.pose[o + 14] = q.fade; L.pose[o + 15] = q.dim; }
    L.poseTex.needsUpdate = true; if (p !== lastProgress || (!reduced && ++frame % (quality === 'high' ? 3 : 6) === 0)) shadowDirty = true; lastProgress = p;
  };

  const slotOf = (floor: number, item: number) => { const s = base?.slots.find((q) => q.floor === floor && q.item === item); if (!s) throw new Error(`No item ${item} on floor ${floor}`); return s; };
  const world = (x: number, y: number, z: number) => group.localToWorld(new Vector3(x, y, z));
  /** A camera that fits a rectangle, w by h, standing at z. */
  const shot = (x: number, y: number, z: number, w: number, h: number, yaw: number, pitch: number, aspect: number, depth = 0): Shot => {
    const tan = Math.tan((fov * Math.PI) / 360), d = Math.max(h / 2 / tan, w / 2 / (tan * aspect)) + depth, c = Math.cos(pitch);
    return { target: world(x, y, z), position: world(x + Math.sin(yaw) * c * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * c * d) };
  };

  const span = (rooms: Plan['rooms']) => ({ x0: Math.min(...rooms.map((q) => q.x0)), x1: Math.max(...rooms.map((q) => q.x1)), y0: Math.min(...rooms.map((q) => q.y)), y1: Math.max(...rooms.map((q) => q.y + q.h)), zf: Math.max(...rooms.map((q) => q.zf)) });

  return {
    group, open, change, close, setStatus, update, get ready() { return !!live; }, finish: () => work(Infinity), plan: () => base?.plan ?? null,
    pick(raycaster) {
      if (!live || shown < 0.9) return null; const ray = new Ray().copy(raycaster.ray).applyMatrix4(inv.copy(group.matrixWorld).invert()), box = new Box3(); let best: { floor: number; item: number } | null = null, near = Infinity;
      for (const s of live.slots) { box.min.set(s.x - s.hx, s.y, s.z - s.hz); box.max.set(s.x + s.hx, s.y + s.h, s.z + s.hz); const hit = ray.intersectBox(box, v); if (hit) { const d = hit.distanceToSquared(ray.origin); if (d < near) { near = d; best = { floor: s.floor, item: s.item }; } } }
      return best;
    },
    highlight(i) { selected = i && base ? base.slots.findIndex((s) => s.floor === i.floor && s.item === i.item) : -1; },
    anchor(floor, item) { const s = slotOf(floor, item); return world(s.x, s.y + s.h * 0.86, s.z + s.hz * 0.5); },
    intruders: () => live ? live.room.thief.map((q) => { const p = q.node.getWorldPosition(new Vector3()); return world(p.x, p.y, p.z); }) : [],
    middle(floor, item) { const s = slotOf(floor, item); return world(s.x, s.y + s.h / 2, s.z); },
    camera(aspect) { // all of it, so a tower is seen as a tower
      if (!base) return shot(0, 5, 0, 14, 14, 0.2, 0.17, aspect); const { rooms, top } = base.plan, q = span(rooms), tall = aspect < 0.8; return shot((q.x0 + q.x1) / 2, top * 0.49, 0, q.x1 - q.x0 + (tall ? 2.4 : 4), top * 1.1 + 2, tall ? 0.14 : 0.24, top > 34 ? 0.1 : 0.16, aspect, q.zf);
    },
    rest(aspect) { // close enough that every thing can be tapped on a phone, with as much of a wide building as fits beside the story
      if (!base) return this.camera(aspect); const { rooms, story } = base.plan, q = span(rooms.slice(0, story)), all = span(rooms), tall = aspect < 0.8, edge = tall ? 0.7 : 2.4, h = q.y1 - q.y0 + 1.6, own = q.x1 - q.x0 + edge, w = Math.min(all.x1 - all.x0 + edge, Math.max(own, h * aspect) * (tall ? 1.1 : 1.75)), x = Math.max(q.x1 - (w - edge) / 2, Math.min(q.x0 + (w - edge) / 2, (all.x0 + all.x1) / 2)), whole = this.camera(aspect);
      const near = shot(x, (q.y0 + q.y1) / 2 - 0.2, q.zf * 0.5, w, h, tall ? 0.1 : 0.2, 0.1, aspect, q.zf * 0.5);
      return near.position.distanceTo(near.target) < whole.position.distanceTo(whole.target) * 0.94 ? near : whole;
    },
    focus(floor, item, aspect) { const s = slotOf(floor, item), q = base!.plan.rooms[floor], side = -(s.x - (q.x0 + q.x1) / 2) / 6; return shot(s.x, s.y + 1.32, s.z + s.hz * 0.4, aspect < 0.8 ? 3.1 : 5, 3.75, side * 0.42, 0.13, aspect); },
    bounds() { const q = base ? span(base.plan.rooms) : { x0: -5, x1: 5, zf: 5 }; return new Box3(world(q.x0, 0, -q.zf), world(q.x1, base?.plan.top ?? 10, q.zf)); },
    async warm(renderer, camera) { // opens a rehearsal building off screen: compiles the shaders and gets the browser to optimize the builder
      const kinds: ItemKind[] = ['door', 'person', 'key', 'files', 'program', 'screen', 'vault', 'mail', 'robot', 'camera', 'pipe'], stand = group.parent, room = new Scene(), t = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), old = renderer.getRenderTarget();
      room.add(group); const practice = section(block(9, 14, 9), 8.6, 4);
      for (let k = 0; k < 3; k++) { open({ inside: { host: `rehearsal-${k}`, floors: [0, 1, 2, 3].map((f) => ({ name: '', about: '', items: [0, 1, 2, 3].map((i) => ({ kind: kinds[(f * 4 + i + k * 5) % 11], name: '', about: '' })) })) }, x: 0, y: 0, z: 0, section: practice, need: 8.6, status: 'healthy' }); work(Infinity); update(1, 0, 0); await new Promise((r) => setTimeout(r)); }
      renderer.setRenderTarget(t); const ready = renderer.compileAsync(room, camera); renderer.setRenderTarget(old); await ready;
      if (live) { renderer.setRenderTarget(t); renderer.render(room, camera); renderer.setRenderTarget(old); } close(); t.dispose(); stand?.add(group);
    },
    extents() {
      if (!live) return []; const L = live, geos = [L.mesh.geometry, L.glass.geometry], out = L.slots.map((slot) => ({ slot, box: new Box3() })), owner = new Int32Array(L.parts.length).fill(-1); L.roots.forEach((r, i) => owner.fill(i, r.from, r.to));
      for (const g of geos) { const q = g.getAttribute('position'), d = g.getAttribute('aData'); for (let i = 0; i < q.count; i++) { const id = d.getX(i), o = owner[id]; if (o >= 0) out[o].box.expandByPoint(v.fromBufferAttribute(q, i).applyMatrix4(L.parts[id].node.matrixWorld)); } } return out;
    },
    clashes() {
      if (!live) return []; const L = live, owner = new Uint8Array(L.parts.length), out = new Set<string>(); L.roots.forEach((r) => owner.fill(1, r.from, r.to)); for (const h of [...L.room.thief, ...L.room.mend, ...L.room.wreck, ...L.room.tape]) h.node.scale.setScalar(1); L.root.node.updateMatrixWorld(true);
      for (const geo of [L.mesh.geometry, L.glass.geometry]) { const q = geo.getAttribute('position'), d = geo.getAttribute('aData'); for (let i = 0; i < q.count; i++) {
        const id = d.getX(i); if (owner[id] || d.getY(i) === K.Leaf) continue; /* the tips of a plant may reach over */ v.fromBufferAttribute(q, i).applyMatrix4(L.parts[id].node.matrixWorld);
        for (const s of L.slots) if (v.y > s.y + 0.06 && v.y < s.y + Math.min(s.h, 2.05) && Math.abs(v.x - s.x) < s.hx - 0.06 && v.z > s.z - s.hz + 0.06 && v.z < s.z + s.hz - 0.06) out.add(`${s.kind} ${s.floor}.${s.item}: something at ${v.toArray().map((n) => n.toFixed(2)).join(' ')}`);
        for (const r of L.plan.rooms) if (r.story && v.y > r.y + 0.45 && v.y < r.y + r.h - 0.95 && v.x > r.x0 + 0.12 && v.x < r.x1 - 0.12 && v.z > r.zf + 0.2 && v.z < r.zf + 6) out.add(`in front of a room at ${v.toArray().map((n) => n.toFixed(2)).join(' ')}`);
      } } return [...out];
    },
    stats: () => ({ buildMs, triangles: live?.triangles ?? 0, meshes: live ? 3 : 0 }),
    dispose() { close(); for (const m of [solid, glassMat, glowMat, depthMat]) m.dispose(); for (const t of [screens, art, blank]) t.dispose(); group.removeFromParent(); },
  };
}
export type { Effect, LiveInside };
