import { readFileSync } from 'node:fs';
import { AnimationClip, Color, Matrix4, NumberKeyframeTrack, Object3D, QuaternionKeyframeTrack, Quaternion, Vector3, VectorKeyframeTrack } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBridges, halves } from '../src/city/bridges';
import { place, poseAt, sampleClips, STEPS, strengthen } from '../src/city/clips';
import { createCloud } from '../src/city/clouds';
import { BRIDGES, bridgeSpan } from '../src/city/layout';
import { Crowd } from '../src/city/lod';
import { choose } from '../src/city/models';
import { createProp } from '../src/city/props';
import { behind, createBoats, createTraffic } from '../src/city/traffic';

const NAMES = Object.keys(import.meta.glob('../models/*.glb')).map((p) => p.split('/').at(-1)!.replace('.glb', ''));
const models = new Map<string, Object3D>();
/** Opens models the way the game does. */
const load = async (id: string) => { const b = readFileSync(`models/${id}.glb`) as unknown as Uint8Array, { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ''); scene.animations = animations; return scene; };
beforeAll(async () => { for (const n of NAMES) if (!n.startsWith('office-')) models.set(n, await load(n)); });
const fresh = async (...names: string[]) => new Map(await Promise.all(names.map(async (n) => [n, await load(n)] as const)));
const triangles = (o: Object3D) => { let n = 0; o.traverse((q) => { const g = (q as { geometry?: { index: { count: number } | null } }).geometry; if (g?.index) n += g.index.count / 3; }); return n; };
const draws = (o: Object3D) => { let n = 0; o.traverse((q) => { if ((q as { isMesh?: boolean }).isMesh) n++; }); return n; };

describe('reading a clip', () => {
  const root = () => { const r = new Object3D(), arm = new Object3D(), hand = new Object3D(); arm.name = 'arm'; hand.name = 'hand'; arm.position.set(2, 0, 0); hand.position.set(1, 0, 0); arm.add(hand); r.add(arm); return { r, arm, hand }; };
  const turn = (a: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), a).toArray();

  it('takes a point where Blender takes it, and carries along what hangs on it', () => {
    const { r } = root(), clip = new AnimationClip('Up', 2, [new QuaternionKeyframeTrack('arm.quaternion', [0, 2], [...turn(0), ...turn(Math.PI / 2)]), new VectorKeyframeTrack('hand.position', [0, 2], [1, 0, 0, 1, 0, 0])]), m = sampleClips(r, [clip])!;
    expect(m.clips).toEqual([{ name: 'Up', seconds: 2, loop: false }]); const row = (n: string) => m.bones.get(r.getObjectByName(n)!)!.row, at = (n: string, k: number, p: Vector3) => p.clone().applyMatrix4(poseAt(m, row(n), k, new Matrix4()));
    const tip = new Vector3(3, 0, 0); // where the hand is at rest
    for (const n of ['arm', 'hand']) { expect(at(n, 0, tip).distanceTo(tip)).toBeLessThan(1e-5); expect(at(n, 1, tip).distanceTo(new Vector3(2, 1, 0))).toBeLessThan(1e-5); expect(at(n, 0.5, tip).distanceTo(new Vector3(2 + Math.SQRT1_2, Math.SQRT1_2, 0))).toBeLessThan(1e-3); }
  });
  it('leaves the model as it found it, and ignores what it cannot use', () => {
    const { r, arm } = root(); arm.rotation.z = 0.3; const before = arm.quaternion.clone(); sampleClips(r, [new AnimationClip('A', 1, [new QuaternionKeyframeTrack('arm.quaternion', [0, 1], [...turn(1), ...turn(2)])])]); expect(arm.quaternion.angleTo(before)).toBeLessThan(1e-6);
    expect(sampleClips(r, [])).toBeNull(); expect(sampleClips(r, [new AnimationClip('B', 1, [new NumberKeyframeTrack('nobody.position', [0, 1], [0, 1])])])).toBeNull();
  });
  it('knows a loop from a movement that ends, and holds the ends', () => {
    const { r } = root(), m = sampleClips(r, [new AnimationClip('Rock', 1, [new QuaternionKeyframeTrack('arm.quaternion', [0, 0.5, 1], [...turn(0), ...turn(0.4), ...turn(0)])])])!; expect(m.clips[0].loop).toBe(true);
    expect(place(1.25, true)).toBeCloseTo((STEPS - 1) / 4); expect(place(-0.25, true)).toBeCloseTo((STEPS - 1) * 0.75); expect(place(1.25, false)).toBe(STEPS - 1); expect(place(-1, false)).toBe(0); expect(place(1, false)).toBe(STEPS - 1);
  });
  it('makes a swing stronger without moving what it hangs from', () => { const m = strengthen(new Matrix4().makeRotationX(0.03), 3), a = new Quaternion().setFromRotationMatrix(m).angleTo(new Quaternion()); expect(a).toBeCloseTo(0.09, 3); expect(new Vector3().setFromMatrixPosition(m).length()).toBe(0); });
});

describe('the clips made in Blender', () => {
  it.each([['bridge-steel', { Raise: false, Wave: true }], ['bridge-stone', { Raise: false, Wave: true }], ['bridge-steel-lite', { Raise: false, Wave: true }], ['gondola', { Sway: true }], ['grip', { Run: true }], ['tug', { Radar: true }], ['buoy', { Bob: true }], ['gull', { Flap: true }], ['dock-crane', { Work: true }], ['forklift', { Lift: true }], ['tree-1', { Sway: true }], ['tree-3-lite', { Sway: true }], ['car-1', { Roll: true }], ['car-4-lite', { Roll: true }]] as [string, Record<string, boolean>][])('%s moves as named', (id, want) => {
    const root = models.get(id)!, m = sampleClips(root, root.animations)!; expect(Object.fromEntries(m.clips.map((c) => [c.name, c.loop]))).toEqual(want); expect(m.table.every(Number.isFinite)).toBe(true); expect(m.bones.size).toBeLessThan(255);
  });
  it('keeps the rods on the beams and on the leaf through the whole lift', () => {
    for (const [id, a] of [['bridge-steel', 6.6], ['bridge-stone', 3.7], ['bridge-steel-lite', 6.6]] as const) {
      const root = models.get(id)!, m = sampleClips(root, root.animations)!, row = (n: string) => m.bones.get(root.getObjectByName(n)!)!.row, foot = new Vector3(a, 0, 0);
      let top = 0; for (let k = 0; k <= 40; k++) { const leaf = foot.clone().applyMatrix4(poseAt(m, row('leaf'), k / 40, new Matrix4())), rod = foot.clone().applyMatrix4(poseAt(m, row('rod'), k / 40, new Matrix4())); expect(leaf.distanceTo(rod), `${id} at ${k / 40}`).toBeLessThan(0.02); top = Math.max(top, leaf.y); }
      const angle = (k: number) => { const p = new Vector3(1, 0, 0).applyMatrix4(poseAt(m, row('leaf'), k, new Matrix4())); return Math.atan2(p.y, p.x); };
      expect(angle(0)).toBeCloseTo(0, 4); expect(angle(1)).toBeCloseTo(1.08, 3); expect(top).toBeGreaterThan(a * Math.sin(1.08) + 0.01); // it swings a touch too far, then settles
    }
  });
});

describe('bridges', () => {
  it('meet in the middle, or reach the far shore', () => {
    for (const b of BRIDGES) { const h = halves(b.id), s = bridgeSpan(b), reach = (id: string) => (id.includes('port') || id === 'office-core' ? 12.5 : 6); expect(h[0].fixed).toBeGreaterThanOrEqual(0); expect(h[0].fixed).toBeLessThanOrEqual(2.75); expect(h.length * (reach(b.id) + h[0].fixed), b.id).toBeCloseTo(s.length, 5); }
  });
  it('stand exactly as far open as the game says', async () => {
    const b = createBridges(await fresh('bridge-steel', 'bridge-stone', 'bridge-steel-lite', 'bridge-stone-lite')), eye = new Vector3(0, 40, 60);
    for (const k of [0, 0.37, 1, 0.5, 0]) { b.update({ 'office-core': k }, 1, eye); const [core, edge] = b.group.children.map((g) => g.children.find((m) => m.visible) as unknown as { stands(n: number, c: string): number; light(n: string): Vector3 }); expect(core.stands(0, 'Raise')).toBeCloseTo(k, 6); expect(core.stands(1, 'Raise')).toBeCloseTo(k, 6); expect(edge.stands(0, 'Raise')).toBe(0); expect(core.light('Edge').y).toBeCloseTo(3.6 * k, 5); expect(edge.light('Edge').y).toBe(0); }
    b.clearFront({ x: 0, z: -2 }); expect(b.group.children[0].visible).toBe(false); b.clearFront(null); expect(b.group.children.every((g) => g.visible)).toBe(true);
  });
});

describe('cable cars', () => {
  it('stand still while their line is stopped, and only then', async () => {
    const c = createCloud(await fresh('gondola', 'grip', 'sheave', 'pylon', 'pylon-rim', 'platform')), cabins = c.group.children.filter((o) => (o as { moves?: { clips: { name: string }[] } }).moves?.clips[0].name === 'Sway') as unknown as { instanceMatrix: { array: Float32Array } }[], spot = (l: number) => [...cabins[l].instanceMatrix.array.slice(12, 15)]; expect(cabins).toHaveLength(2);
    c.update({}, 0, 4); const a = spot(0), b = spot(1); for (let k = 1; k < 30; k++) c.update({ 'office-cloud': 1 }, k * 0.1, 0.1);
    expect(spot(0)).toEqual(a); expect(Math.hypot(...spot(1).map((v, n) => v - b[n]))).toBeGreaterThan(1); c.update({}, 3, 1); expect(spot(0)).not.toEqual(a);
  });
});

describe('traffic', () => {
  const at = (x: number, dx = 1) => ({ x, y: 0, z: 0, dx, dz: 0, half: 1 });
  it('keeps cars from driving into each other', () => { expect(behind(at(0), at(2.2))).toBe(true); expect(behind(at(2.2), at(0))).toBe(false); expect(behind(at(0), at(4))).toBe(false); expect(behind(at(0), at(2, -1))).toBe(false); expect(behind(at(0), { ...at(2), z: 2.3 })).toBe(false); });
  it('never lets a car onto a raised bridge', async () => {
    const t = createTraffic(36, await fresh('car-1', 'car-2', 'car-3', 'car-4')), up = { 'office-core': 1 }, calm = Array.from({ length: 60 }, () => ({ dark: 0, isolated: 0 })) as never; for (let k = 0; k < 40; k++) t.tick(0.1, calm, {}, new Vector3()); for (let k = 0; k < 30; k++) t.tick(0.1, calm, up, new Vector3());
    for (let k = 0; k < 400; k++) { t.tick(0.1, calm, up, new Vector3()); t.each((x, _y, z) => { if (Math.abs(z + 2) < 2) expect(Math.abs(x), 'a car on the open bridge').toBeGreaterThan(12.5); }); }
  });
});

describe('budgets', () => {
  it('gives every device what it needs and nothing twice', () => {
    const all = choose(NAMES, false), slow = choose(NAMES, true); expect(all.size).toBe(NAMES.length); expect(slow.get('tree-1')).toBe('tree-1-lite'); expect(slow.has('tree-1-lite')).toBe(false); expect(slow.get('dc')).toBe('dc'); expect([...slow.keys()].some((k) => k.startsWith('office-'))).toBe(false);
  });
  it.each([['tree-', 1400, 460], ['car-', 4000, 1900], ['lamp', 600, 130], ['container-stack', 2700, 820], ['quay-', 300, 90], ['bridge-', 10100, 4500], ['forklift', 2400, 0], ['gondola', 1700, 0], ['pylon', 4500, 0], ['tug', 5000, 0], ['jetty', 5500, 0]] as const)('%s stays light', (id, most, lite) => { for (const n of NAMES.filter((q) => q.startsWith(id))) expect(triangles(models.get(n)!), n).toBeLessThanOrEqual(n.endsWith('-lite') ? lite : most); });
  it('draws any prop in one go, whatever it is made of', () => { for (const n of ['bridge-steel', 'car-3', 'tug', 'container-ship']) { const m = createProp(models.get(n)!, 3, { tint: 'Paint', glow: { Light: [1, 1, 1] } }); expect(m.isInstancedMesh).toBe(true); expect(m.geometry.index!.count / 3).toBe(triangles(models.get(n)!)); expect(m.geometry.groups).toHaveLength(0); } });
  it('needs few draw calls for everything that moves', async () => {
    const boats = createBoats(await fresh('boat-mail', 'ferry', 'tug', 'outsider', 'container-ship', 'buoy', 'gull')), cars = createTraffic(58, models), bridges = createBridges(models); expect(draws(boats.group)).toBeLessThanOrEqual(7); expect(draws(cars.group)).toBeLessThanOrEqual(8); expect(draws(bridges.group)).toBeLessThanOrEqual(8);
  });
  it('deals copies out between the full model and its light twin', () => {
    const c = new Crowd(models, 'lamp', 10, {}, undefined, 20); for (let k = 0; k < 10; k++) c.set(k, new Matrix4().makeTranslation(k * 5, 0, 0)); c.aim(new Vector3(0, 0, 0)); expect(c.split).toEqual([4, 6]); c.aim(new Vector3(0.5, 0, 0)); expect(c.split).toEqual([4, 6]);
    c.aim(new Vector3(200, 0, 0)); expect(c.split).toEqual([0, 10]); c.hide((x) => x < 11); c.aim(new Vector3(200, 0, 0)); expect(c.split).toEqual([0, 7]); c.hide(null); c.aim(new Vector3(0, 0, 0)); expect(c.split[0] + c.split[1]).toBe(10);
    const t = new Crowd(models, 'tree-1', 2, { tint: 'Leaf' }); t.tint(1, new Color('#ff0000')); t.set(0, new Matrix4()); t.set(1, new Matrix4()); t.aim(new Vector3()); expect([...t.meshes[0].instanceColor!.array.slice(3, 6)]).toEqual([1, 0, 0]);
  });
});
