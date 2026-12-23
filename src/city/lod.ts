import { Group, type Color, type IUniform, type Matrix4, type Object3D, type Vector3 } from 'three';
import { createProp, type PropLook, type PropMesh } from './props';

/** Finds a model and, if there is one, its lighter twin. */
export type Models = ReadonlyMap<string, Object3D>;

/**
 * Many copies of a small thing: the full model for those near the camera, its lighter twin for the rest. Two draw calls at most,
 * and one on slow phones, where only the light one is loaded.
 */
export class Crowd {
  readonly group = new Group();
  private readonly near: PropMesh; private readonly far: PropMesh | null;
  private readonly at: Float32Array; private readonly colors: Float32Array | null; private readonly phases = new Map<string, Float32Array>(); private readonly hidden: Uint8Array; private readonly close: Uint8Array;
  private dirty = true; private ex = Infinity; private ey = 0; private ez = 0;

  constructor(models: Models, name: string, readonly count: number, look: PropLook, power?: IUniform<number>, /** How far away a copy may be and still get the full model. */ readonly reach = 70) {
    const full = models.get(name)!, lite = models.get(`${name}-lite`); this.near = createProp(full, count, lite ? { ...look, coarse: false } : look, power); this.far = lite ? createProp(lite, count, look, power) : null;
    this.at = new Float32Array(count * 16); this.hidden = new Uint8Array(count); this.close = new Uint8Array(count); this.colors = look.tint ? new Float32Array(count * 3).fill(1) : null;
    for (const m of this.meshes) { m.name = name; this.group.add(m); }
  }
  get meshes(): PropMesh[] { return this.far ? [this.near, this.far] : [this.near]; }
  set shadow(on: boolean) { for (const m of this.meshes) m.castShadow = m.receiveShadow = on; }
  set(k: number, m: Matrix4) { m.toArray(this.at, k * 16); this.dirty = true; }
  tint(k: number, c: Color) { c.toArray(this.colors!, k * 3); this.dirty = true; }
  phase(k: number, clip: string, v: number) { let p = this.phases.get(clip); if (!p) this.phases.set(clip, p = new Float32Array(this.count)); p[k] = v; this.dirty = true; }
  /** Changes the light of a material, on near and far copies alike. */
  light(name: string, r: number, g: number, b: number) { for (const m of this.meshes) m.light(name).set(r, g, b); }
  run(clip: string, seconds: number) { for (const m of this.meshes) m.run(clip, seconds); }
  /** Leaves out the copies for which `out` says so. */
  hide(out: ((x: number, z: number) => boolean) | null) { for (let k = 0; k < this.count; k++) this.hidden[k] = out?.(this.at[k * 16 + 12], this.at[k * 16 + 14]) ? 1 : 0; this.dirty = true; }
  /** How many copies are drawn in full and how many lightly. */
  get split(): [number, number] { return [this.near.count, this.far?.count ?? 0]; }

  /** Deals the copies out again. Does nothing while neither they nor the camera have moved. */
  aim(eye: Vector3) {
    const moved = Math.hypot(eye.x - this.ex, eye.y - this.ey, eye.z - this.ez) > this.reach * 0.06; if (!this.dirty && !moved) return;
    this.dirty = false; this.ex = eye.x; this.ey = eye.y; this.ez = eye.z; let n = 0, f = 0;
    for (let k = 0; k < this.count; k++) {
      if (this.hidden[k]) continue; const a = k * 16, d = Math.hypot(this.at[a + 12] - eye.x, this.at[a + 13] - eye.y, this.at[a + 14] - eye.z);
      const near = !this.far || d < this.reach * (this.close[k] ? 1.08 : 1); this.close[k] = near ? 1 : 0; // a little slack, so nothing flickers on the line
      const mesh = near ? this.near : this.far!, to = near ? n++ : f++, m = mesh.instanceMatrix.array; for (let q = 0; q < 16; q++) m[to * 16 + q] = this.at[a + q];
      if (this.colors) { const c = mesh.instanceColor!.array; for (let q = 0; q < 3; q++) c[to * 3 + q] = this.colors[k * 3 + q]; }
      for (const [clip, p] of this.phases) mesh.phase(to, clip, p[k]);
    }
    this.near.count = n; if (this.far) this.far.count = f;
    for (const m of this.meshes) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (this.colors) m.instanceColor!.needsUpdate = true; }
  }
}
