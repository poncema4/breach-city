import { BufferAttribute, BufferGeometry, Color, DataTexture, FloatType, InstancedBufferAttribute, InstancedMesh, Matrix3, MeshStandardMaterial, RGBAFormat, Vector3, Vector4, type IUniform, type Mesh, type Object3D } from 'three';
import { place, sampleClips, STEPS, type Moves } from './clips';

/** How each named Blender material behaves on a small repeated object. */
export interface PropLook {
  /** The material that takes the color of each copy. */
  tint?: string;
  /** Materials that give light, and how much. Any of them can be changed later through `light`. */
  glow?: Record<string, readonly [number, number, number]>;
  /** Other colors for some materials. */
  paint?: Record<string, string>;
  /** Parts to leave out. */
  without?: readonly string[];
  /** Jump from pose to pose instead of blending. Cheaper, and nobody sees it on slow small movements far away. */
  coarse?: boolean;
  /** Only draw it while it can be seen. For big things that stand still. */
  cull?: boolean;
}
type Glow = [number, number, number];
const GLOWS = 8;

/**
 * A Blender model as one instanced mesh: a single draw call for every copy in the city, whatever it is made of.
 * Its animations run on the graphics card. A clip is moved for all copies at once with `run`, and for one copy with `phase`.
 */
export class PropMesh extends InstancedMesh<BufferGeometry, MeshStandardMaterial> {
  private readonly clock = new Vector4(); private readonly lights = new Map<string, number>(); private readonly glows: Vector3[]; private readonly phases: InstancedBufferAttribute;
  constructor(g: BufferGeometry, m: MeshStandardMaterial, count: number, readonly moves: Moves | null, glow: Record<string, readonly [number, number, number]>, power: IUniform<number>, coarse = false) {
    super(g, m, count);
    this.glows = Array.from({ length: GLOWS }, () => new Vector3()); Object.entries(glow).forEach(([name, c], k) => { this.lights.set(name, k); this.glows[k].fromArray(c as Glow); });
    const uniforms: Record<string, IUniform> = { uPower: power, uGlow: { value: this.glows } };
    // Every prop has the same attributes and settings, used or not, so the graphics card prepares one program for all of them.
    const t = new DataTexture(moves?.table ?? new Float32Array(STEPS * 12), STEPS * 3, moves?.bones.size ?? 1, RGBAFormat, FloatType); t.needsUpdate = true;
    this.phases = new InstancedBufferAttribute(new Float32Array(count * 4), 4); g.setAttribute('aPhase', this.phases); this.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    Object.assign(uniforms, { uMoves: { value: t }, uClock: { value: this.clock }, uLoop: { value: new Vector4(...[0, 1, 2, 3].map((k) => (moves?.clips[k]?.loop ? 1 : 0))) }, uCoarse: { value: coarse } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aCol, aPart; uniform vec3 uGlow[${GLOWS}]; varying vec3 vCol, vGlow, vFeel;
attribute vec4 aPhase; uniform highp sampler2D uMoves; uniform vec4 uClock, uLoop; uniform bool uCoarse;
mat4 moved() {
  if (aPart.x < 0.5) return mat4(1.0);
  int c = int(aPart.y + 0.5), row = int(aPart.x + 0.5) - 1; float t = aPhase[c] + uClock[c]; t = mix(clamp(t, 0.0, 1.0), fract(t), uLoop[c]) * ${(STEPS - 1).toFixed(1)};
  vec4 r[3];
  if (uCoarse) { int x = int(t + 0.5) * 3; for (int i = 0; i < 3; i++) r[i] = texelFetch(uMoves, ivec2(x + i, row), 0); }
  else {
  float k = min(floor(t), ${(STEPS - 2).toFixed(1)}), f = t - k; int x = int(k) * 3;
  for (int i = 0; i < 3; i++) r[i] = mix(texelFetch(uMoves, ivec2(x + i, row), 0), texelFetch(uMoves, ivec2(x + i + 3, row), 0), f); }
  return transpose(mat4(r[0], r[1], r[2], vec4(0.0, 0.0, 0.0, 1.0)));
}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
mat4 move = moved(); objectNormal = mat3(move) * objectNormal;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed = (move * vec4(transformed, 1.0)).xyz;
vCol = aCol.rgb; float feel = floor(aCol.a * 255.0 + 0.5); vFeel = vec3(floor(feel / 16.0) / 15.0, mod(feel, 16.0) / 15.0, aPart.w); vGlow = aPart.z > 0.5 ? uGlow[int(aPart.z + 0.5) - 1] : vec3(0.0);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPower; varying vec3 vCol, vGlow, vFeel;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol * mix(vec3(1.0), vColor.rgb, vFeel.z);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFeel.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFeel.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uPower;');
    };
  }
  private clip(name: string) { return this.moves?.clips.findIndex((c) => c.name === name) ?? -1; }
  /** Moves a clip on for every copy: seconds for a loop at its own speed, or `phase` to say exactly where it stands. */
  run(name: string, seconds: number) { const c = this.clip(name); if (c >= 0) { const t = seconds / this.moves!.clips[c].seconds; this.clock.setComponent(c, this.moves!.clips[c].loop ? t % 1 : t); } }
  /** Where a clip stands for one copy, 0 to 1. Loops wrap around. */
  phase(copy: number, name: string, value: number) { const c = this.clip(name); if (c < 0) return; const a = this.phases; if (a.array[copy * 4 + c] === value) return; a.array[copy * 4 + c] = value; a.needsUpdate = true; }
  /** The light of a material, to change while the game runs. */
  light(name: string): Vector3 { return this.glows[this.lights.get(name) ?? GLOWS - 1]; }
  /** The pose a clip has for one copy, as the graphics card will see it. */
  stands(copy: number, name: string): number { const c = this.clip(name); return c < 0 ? 0 : place(this.phases.array[copy * 4 + c] + this.clock.getComponent(c), this.moves!.clips[c].loop) / (STEPS - 1); }
}

const cache = new WeakMap<Object3D, Moves | null>();
/** Turns a Blender model into one instanced mesh. */
export function createProp(root: Object3D, count: number, look: PropLook, power: IUniform<number> = { value: 1 }): PropMesh {
  let moves = cache.get(root); if (moves === undefined) cache.set(root, moves = sampleClips(root, root.animations));
  const pos: number[] = [], nor: number[] = [], col: number[] = [], part: number[] = [], idx: number[] = [], v = new Vector3(), n = new Vector3(), turn = new Matrix3(), glows = Object.keys(look.glow ?? {});
  /** What the drawing needs to know of a material. Our own props carry theirs as a list, so that each part is a single piece. */
  const list = root.userData.materials as [string, number, number, number, number, number][] | undefined;
  const skin = (name: string, color: Color, rough: number, metal: number) => {
    const glow = glows.indexOf(name) + 1, tinted = name === look.tint, dim = !!glow && look.glow![name].every((q) => !q);
    return { glow, tinted, base: tinted ? new Color('#ffffff') : look.paint?.[name] ? new Color(look.paint[name]) : color, lit: !!glow && !dim, feel: (Math.round(rough * 15) * 16 + Math.round(metal * 15)) * 257 };
  };
  const skins = list?.map(([name, r, g, b, rough, metal]) => skin(name, new Color(r, g, b), rough, metal));
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh; if (!mesh.isMesh) return;
    let bone: { row: number; clip: number } | undefined; for (let q: Object3D | null = o; q; q = q.parent) { if (look.without?.includes(q.name)) return; bone ??= moves?.bones.get(q); }
    const mat = mesh.material as MeshStandardMaterial, g = mesh.geometry, p = g.getAttribute('position'), q = g.getAttribute('normal'), shade = g.getAttribute('color'), ix = g.index, one = skins && shade ? null : skin(mat.name, mat.color, mat.roughness, mat.metalness);
    turn.getNormalMatrix(mesh.matrixWorld);
    const at = pos.length / 3; for (let k = 0; k < (ix?.count ?? p.count); k++) idx.push(at + (ix ? ix.getX(k) : k));
    for (let i = 0; i < p.count; i++) {
      const c = one ?? skins![Math.round(shade.getY(i) * 255)], s = (c.lit ? 0 : shade ? shade.getX(i) : 1) * 65535; // shading from Blender lies in the red channel, the material's number in green
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(turn).normalize();
      pos.push(v.x, v.y, v.z); nor.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127), 0);
      col.push(Math.round(Math.min(1, c.base.r) * s), Math.round(Math.min(1, c.base.g) * s), Math.round(Math.min(1, c.base.b) * s), c.feel); part.push(bone ? bone.row + 1 : 0, bone?.clip ?? 0, c.glow, c.tinted ? 1 : 0);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('aCol', new BufferAttribute(new Uint16Array(col), 4, true)); g.setAttribute('aPart', new BufferAttribute(new Uint8Array(part), 4));
  g.setIndex(new BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  const mesh = new PropMesh(g, new MeshStandardMaterial(), count, moves, look.glow ?? {}, power, look.coarse); mesh.frustumCulled = !!look.cull; return mesh;
}

/** For things that stand still: finds out how much room every copy takes, moving parts included, so it is only drawn in view. */
export function measure(mesh: PropMesh, spare = 1.35): void { mesh.computeBoundingSphere(); if (mesh.boundingSphere) mesh.boundingSphere.radius *= spare; }
