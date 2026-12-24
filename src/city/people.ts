import {
  AnimationMixer, BufferAttribute, BufferGeometry, Color, Group, LoopOnce, LoopRepeat, Matrix4, Mesh, Object3D, Scene, ShaderMaterial, SkinnedMesh, Vector3, Vector4, WebGLRenderTarget, HalfFloatType, Bone, Skeleton, AdditiveBlending, DoubleSide,
  type AnimationAction, type AnimationClip, type Camera, type IUniform, type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CAST, castFor, outfitFor, paletteOf, SLOTS, type Look, type Slot, TOP, type Who } from './people-cast';
import { readClips } from './people-clips';
import { BEAM_FRAGMENT, BEAM_VERTEX, DEPTH_VERTEX, FRAGMENT, VERTEX } from './people-shader';

/**
 * The people inside the buildings. Shapes, bones and movements are made in Blender (art/people); colors are in people-cast.ts.
 * Files are fetched when the first person is asked for, one small file each, and everybody shares one set of movements.
 *
 *   const people = createPeople({ calm: false }); parent.add(people.group);
 *   const p = people.add({ who: 'Nadia', x: 1, y: 0, z: 0.5, turn: 0.4, clip: 'type' });
 *   people.update(dt); p.play('startle'); p.light({ lamps: [[0, 2.4, 1, 1]], level: 1 }); p.dispose();
 *
 * Units are those of the rooms: a person is about 1.7 tall, looks along +z when turn is 0, and y is the floor.
 */
export const CLIPS = ['idle', 'type', 'sit', 'drive', 'phone', 'read', 'coffee', 'walk', 'carry', 'startle', 'jolt', 'sneak', 'search', 'torch', 'lookback'] as const;
export type Clip = (typeof CLIPS)[number];
/** What a clip needs in the hand, the moment that makes a good still picture (seconds), what follows a clip that plays once, and how far a walker comes in a second. */
export const CLIP_INFO: Record<Clip, { prop?: Prop; still: number; then?: Clip; stride?: number; sits?: boolean }> = {
  idle: { still: 1.2 }, type: { still: 0.6, sits: true }, sit: { still: 1.0, sits: true }, drive: { still: 1.0, sits: true }, phone: { still: 1.5, prop: 'phone' }, read: { still: 1.0, prop: 'papers' }, coffee: { still: 0.4, prop: 'mug' },
  walk: { still: 0.1, stride: 0 }, carry: { still: 0.1, stride: 0, prop: 'box' }, startle: { still: 0.5, then: 'idle' }, jolt: { still: 0.5, then: 'type', sits: true },
  sneak: { still: 0.2, stride: 0, prop: 'torch' }, search: { still: 1.6, prop: 'torch' }, torch: { still: 0.8, prop: 'torch' }, lookback: { still: 1.3, prop: 'torch' },
};
export type Prop = 'phone' | 'papers' | 'mug' | 'box' | 'torch';

export interface PeopleOptions { /** No movement: everybody holds a good pose. */ calm?: boolean; /** Called when a person could not be loaded, so something simpler can stand there. */ missing?: (who: Who) => void; /** The rooms' own shadow map: people stand in it and throw shadows into it. */ shadow?: { map: IUniform; matrix: IUniform; on: IUniform } }
export interface PersonOptions {
  /** A name from the game ("Nadia Brandt"), a cast id, or a role: 'staff', 'dock', 'analyst', 'intruder'. */
  who: string; /** What the game calls them. A stranger gets a figure to match. */ figure?: 'she' | 'he'; /** Chooses among possible people and varies colors, size and timing. */ seed?: number;
  x?: number; y?: number; z?: number; /** Radians. 0 looks along +z. */ turn?: number; clip?: Clip; /** Seconds into the clip to start at. Default: from the seed, so that no two people move as one. */ from?: number;
  colors?: Partial<Record<Slot, string>>; /** The colors of this person's portrait, so they look the same everywhere. */ look?: Look; /** Fades in once loaded. Default true. */ fade?: boolean;
}
export interface PersonLight { /** Up to four lamps: x, y, z and power, in the space of people.group. */ lamps?: readonly (readonly [number, number, number, number])[]; color?: Color | string; /** 0 off to 1 fully lit. */ level?: number; threat?: number; dark?: number; cold?: number; /** Golden rim, for a thing that is pointed at. */ highlight?: number }
export interface Person {
  readonly who: Who; /** Moves with the person. Parent it anywhere inside people.group, or leave it. */ readonly root: Group; readonly ready: boolean; readonly clip: Clip; /** From the floor to the top of the head or hat, as this person stands or sits now. */ readonly height: number;
  /** Cross-fades to a clip. A clip that plays once returns to what comes after it. */ play(clip: Clip, fade?: number): void;
  place(x: number, y: number, z: number, turn?: number): void; /** Stands exactly where this matrix says, in the space of people.group, instead of at a place. */ follow(m: Matrix4): void; /** For a shadow map: the same body, drawn as depth only. Add it to the scene of the light, whose space is that of people.group. */ readonly caster: Group; paint(colors: Partial<Record<Slot, string>>): void; light(l: PersonLight): void;
  /** 0 gone, 1 there. Uses a dot pattern, so nothing has to be sorted. */ show(f: number): void; dispose(): void;
}
export interface People {
  readonly group: Group; /** Fetches people ahead of time, one after the other, with pauses for the city to draw. */ load(who?: string[]): Promise<void>; /** Builds the shaders before anybody is seen. */ warm(renderer: WebGLRenderer, camera: Camera): Promise<void>;
  add(o: PersonOptions): Person; update(dt: number): void; /** Direction the big soft light comes from. */ readonly key: Vector3; /** For a shadow map: draw people.group with every mesh using this instead. */ readonly depth: ShaderMaterial;
  setCalm(calm: boolean): void; stats(): { people: number; triangles: number; draws: number; bones: number }; dispose(): void;
}

const files = import.meta.glob('../../models/people/*.{glb,bin}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (id: string) => files[`../../models/people/${id.includes('.') ? id : `${id}.glb`}`];

interface Model { geometry: BufferGeometry; bones: Object3D; root: string }
interface Library { clips: Map<string, AnimationClip>; props: Map<string, Mesh>; hold: Map<string, { bone: string; at: Matrix4 }> }

export function createPeople(options: PeopleOptions = {}): People {
  let calm = !!options.calm, gone = false; const group = new Group(); group.name = 'people';
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map<Who, Promise<Model>>(), here = new Map<Who, Model>(), living = new Set<Live>(); let library: Promise<Library> | null = null, lib: Library | null = null;
  const key = new Vector3(-0.42, 0.5, 1).normalize(), shared: Record<string, IUniform> = { uKeyDir: { value: key }, uEye: { value: new Vector3() }, uTime: { value: 0 }, uShadow: options.shadow?.map ?? { value: null }, uKeyMat: options.shadow?.matrix ?? { value: new Matrix4() }, uShadowOn: options.shadow?.on ?? { value: 0 } };
  const depth = new ShaderMaterial({ name: 'person-depth', colorWrite: false, vertexShader: DEPTH_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });

  const fetchData = async (id: string) => { const url = urlOf(id); if (!url) throw new Error(`No file for ${id}`); for (let k = 0; ; k++) try { const res = await fetch(url); if (!res.ok) throw new Error(String(res.status)); return await res.arrayBuffer(); } catch (e) { if (k >= 2) throw e; await new Promise((r) => setTimeout(r, 300 * (k + 1))); } };
  const fetchFile = async (id: string) => loader.parseAsync(await fetchData(id), '');
  const need = (who: Who) => { let m = models.get(who); if (!m) { m = fetchFile(who).then((g) => { let mesh: SkinnedMesh | null = null; g.scene.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh; }); if (!mesh) throw new Error(`${who} has no skin`); const s = mesh as SkinnedMesh, bones = g.scene.children.find((c) => c.getObjectByName('hips')) ?? g.scene; s.removeFromParent(); s.geometry.userData.skeleton = s.skeleton; s.geometry.userData.bind = s.bindMatrix.clone(); const out: Model = { geometry: s.geometry, bones, root: 'root' }; here.set(who, out); return out; }); models.set(who, m); m.catch(() => { models.delete(who); }); } return m; };
  const moves = () => library ??= Promise.all([fetchFile('props'), fetchData('clips.bin').then(readClips)]).then(([g, { clips, stride }]) => {
    const props = new Map<string, Mesh>(), hold = new Map<string, { bone: string; at: Matrix4 }>(); g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if ((o as Mesh).isMesh) { const [name, bone] = o.name.split('__'); if (!bone) return; const b = g.scene.getObjectByName(bone); if (!b) return; props.set(name, o as Mesh); hold.set(name, { bone, at: new Matrix4().copy(b.matrixWorld).invert().multiply(o.matrixWorld) }); } });
    for (const [k, v] of Object.entries(stride)) if (CLIP_INFO[k as Clip]) CLIP_INFO[k as Clip].stride = v; return (lib = { clips, props, hold });
  }).catch((e: unknown) => { library = null; throw e; });

  const uniformsOf = (who: Who, outfit: number, colors?: PersonOptions['colors'], look?: Look): Record<string, IUniform> => {
    const p = paletteOf(who, outfit, colors, look);
    return { uPalette: { value: p.a }, uSecond: { value: p.b }, uLamps: { value: [0, 1, 2, 3].map(() => new Vector4()) }, uLampColor: { value: new Color(1, 0.77, 0.53) }, uMood: { value: new Vector4(1, 0, 0, 0) }, uShow: { value: new Vector4(1, 0, 0, 0) }, uPlace: { value: new Matrix4() } };
  };
  // Two materials for everybody, one for bodies and one for things in the hand. A material of one's own would be looked up again by the renderer
  // for every newcomer, and a program the driver has not seen yet costs a second. So each person lays their colors and light in just before they are drawn.
  const material = () => new ShaderMaterial({ name: 'person', defines: { SHADE: options.shadow ? 1 : 0 }, uniforms: { ...shared, ...uniformsOf('nadia', 0) }, vertexShader: VERTEX, fragmentShader: FRAGMENT }), bodyMat = material(), thingMat = material();
  const wear = (mat: ShaderMaterial, u: Record<string, IUniform>) => { for (const k in u) mat.uniforms[k].value = u[k].value; mat.uniformsNeedUpdate = true; };
  const toGroup = new Matrix4(), eye = new Vector3(), sizeOf = new Vector3();

  class Live implements Person {
    readonly root = new Group(); readonly caster = new Group(); shade: SkinnedMesh | null = null; ready = false; clip: Clip; mesh: SkinnedMesh | null = null; mixer: AnimationMixer | null = null; action: AnimationAction | null = null; readonly u: Record<string, IUniform>; readonly seed: number; readonly outfit: number; readonly look: Look | undefined; readonly size: number;
    held: Object3D[] = []; bones: Object3D | null = null; in = 0; shown = 1; over = false; readonly from: number | undefined; readonly fades: boolean;
    constructor(readonly who: Who, o: PersonOptions) {
      this.seed = o.seed ?? 0; this.outfit = outfitFor(o.who, this.seed); this.look = o.look; const r = ((Math.sin(this.seed * 12.9898 + who.length) * 43758.5453) % 1 + 1) % 1; this.size = CAST[who].size * (1 + (r - 0.5) * 0.02); this.from = o.from; this.fades = o.fade !== false; this.clip = o.clip ?? 'idle'; this.u = uniformsOf(who, this.outfit, o.colors, o.look); this.root.name = `person-${who}`; this.place(o.x ?? 0, o.y ?? 0, o.z ?? 0, o.turn ?? 0); this.u.uShow.value.x = 0; group.add(this.root); living.add(this);
      const now = here.get(who); if (now && lib) this.stand(now); else Promise.all([need(who), moves()]).then(([m]) => { if (!this.over && !gone) this.stand(m); }, () => { if (!this.over) options.missing?.(who); });
    }
    stand(m: Model) {
      const bones = m.bones.clone(true), map = new Map<string, Object3D>(); bones.traverse((b) => map.set(b.name, b)); const old = m.geometry.userData.skeleton as Skeleton, list = old.bones.map((b) => map.get(b.name) as Bone), sk = new Skeleton(list, old.boneInverses);
      const mesh = new SkinnedMesh(m.geometry, bodyMat); mesh.bind(sk, m.geometry.userData.bind as Matrix4); mesh.frustumCulled = false; mesh.name = `skin-${this.who}`; mesh.onBeforeRender = (_r, _s, camera) => { this.hideBelow(camera); toGroup.copy(group.matrixWorld).invert(); (shared.uEye.value as Vector3).copy(eye.setFromMatrixPosition(camera.matrixWorld)).applyMatrix4(toGroup); (this.u.uPlace.value as Matrix4).multiplyMatrices(toGroup, mesh.matrixWorld); wear(bodyMat, this.u); };
      this.root.add(bones, mesh); const shade = new SkinnedMesh(m.geometry, depth); shade.bindMode = 'detached'; shade.skeleton = sk; shade.bindMatrix.copy(mesh.bindMatrix); shade.frustumCulled = false; this.shade = shade; this.caster.add(shade); this.caster.matrixAutoUpdate = false; this.bones = bones; this.mesh = mesh; this.mixer = new AnimationMixer(bones); this.mixer.addEventListener('finished', () => { const then = CLIP_INFO[this.clip].then; if (then) this.play(then, 0.45); }); this.ready = true; this.in = this.fades && !calm ? 0 : 1; this.start(0, this.from ?? (CLIP_INFO[this.clip].then ? 0 : this.seed * 1.37)); this.mixer.update(0); this.apply();
    }
    private start(fade: number, at = 0) {
      const clip = lib!.clips.get(this.clip); if (!clip || !this.mixer) return; const info = CLIP_INFO[this.clip], next = this.mixer.clipAction(clip), old = this.action; next.reset(); next.setLoop(info.then ? LoopOnce : LoopRepeat, Infinity); next.clampWhenFinished = true; next.enabled = true; next.setEffectiveWeight(1); next.timeScale = calm ? 0 : 1; next.time = calm ? info.still % clip.duration : info.then ? Math.min(at, clip.duration) : at % clip.duration;
      if (old && old !== next && fade > 0 && !calm) next.crossFadeFrom(old, fade, false); else if (old && old !== next) old.stop(); next.play(); this.action = next; this.hold(info.prop); if (calm) this.mixer.update(0);
    }
    private hold(prop?: Prop) {
      for (const h of this.held) h.removeFromParent(); this.held = []; if (!prop || !lib) return; const src = lib.props.get(prop), where = lib.hold.get(prop), bone = where && this.bones?.getObjectByName(where.bone); if (!src || !where || !bone) return;
      const m = new Mesh(src.geometry, thingMat); where.at.decompose(m.position, m.quaternion, m.scale); m.name = `prop-${prop}`; m.frustumCulled = false; m.onBeforeRender = (_r, _s, camera) => { this.hideBelow(camera); toGroup.copy(group.matrixWorld).invert(); (this.u.uPlace.value as Matrix4).multiplyMatrices(toGroup, m.matrixWorld); wear(thingMat, this.u); }; bone.add(m); this.held.push(m);
      const ray = prop === 'torch' && lib.props.get('beam'); if (ray) { const b = new Mesh(ray.geometry, beamMat); b.applyMatrix4(new Matrix4().copy(where.at).invert().multiply(lib.hold.get('beam')!.at)); m.add(b); b.frustumCulled = false; b.renderOrder = 22; b.onBeforeRender = () => { beamMat.uniforms.uOn.value = this.u.uShow.value.x; beamMat.uniformsNeedUpdate = true; }; }
    }
    play(clip: Clip, fade = 0.35) { if (clip === this.clip && !CLIP_INFO[clip].then) return; if (calm && CLIP_INFO[clip].then) return; this.clip = clip; if (this.ready) this.start(fade); }
    get height() { return TOP[this.who] * this.size - (CLIP_INFO[this.clip].sits ? 0.31 : 0); }
    still() { if (this.ready) { this.mixer!.stopAllAction(); this.action = null; this.start(0, this.seed * 1.37); } }
    place(x: number, y: number, z: number, turn = this.root.rotation.y) { this.root.position.set(x, y, z); this.root.rotation.y = turn; this.root.scale.setScalar(this.size); }
    follow(m: Matrix4) { this.root.matrixAutoUpdate = false; this.root.matrix.copy(m).scale(sizeOf.setScalar(this.size)); this.root.matrixWorldNeedsUpdate = true; this.caster.matrix.copy(this.root.matrix); this.caster.matrixWorldNeedsUpdate = true; this.shade?.bindMatrixInverse.multiplyMatrices(group.matrixWorld, this.root.matrix).invert(); }
    paint(colors: Partial<Record<Slot, string>>) { const p = paletteOf(this.who, this.outfit, colors, this.look); this.u.uPalette.value = p.a; this.u.uSecond.value = p.b; }
    light(l: PersonLight) { const m = this.u.uMood.value as Vector4; if (l.lamps) (this.u.uLamps.value as Vector4[]).forEach((v, i) => { const q = l.lamps![i]; if (q) v.set(q[0], q[1], q[2], q[3]); else v.set(0, 0, 0, 0); }); if (l.color) (this.u.uLampColor.value as Color).set(l.color); if (l.level !== undefined) m.x = l.level; if (l.threat !== undefined) m.y = l.threat; if (l.dark !== undefined) m.z = l.dark; if (l.cold !== undefined) m.w = l.cold; if (l.highlight !== undefined) this.u.uShow.value.y = l.highlight; }
    show(f: number) { this.shown = f; this.apply(); }
    apply() { const f = this.in * this.shown; this.u.uShow.value.x = f; this.root.visible = f > 0.001; }
    /** The harbor draws the city again from under the water. People sit that one out. */
    hideBelow(camera: Camera) { this.u.uShow.value.z = camera.matrixWorld.elements[13] < group.matrixWorld.elements[13] - 1 ? 1 : 0; }
    step(dt: number) { if (!this.ready) return; if (this.in < 1) { this.in = Math.min(1, this.in + dt / 0.35); this.apply(); } if (!calm && this.root.visible) this.mixer!.update(dt); }
    dispose() { if (this.over) return; this.over = true; living.delete(this); this.mixer?.stopAllAction(); if (this.bones) this.mixer?.uncacheRoot(this.bones); this.mesh?.skeleton.dispose(); this.root.removeFromParent(); this.caster.removeFromParent(); }
  }
  const beamMat = new ShaderMaterial({ name: 'torch-beam', uniforms: { uOn: { value: 1 } }, vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });

  const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const load = async (who?: string[]) => { await moves(); for (const w of new Set((who ?? Object.keys(CAST)).map((x) => castFor(x, 0)))) { if (gone) return; await need(w); await rest(who ? 0 : 60); } }; // one at a time, so nobody notices
  return {
    group, key, depth, load,
    async warm(renderer, camera) { // one triangle dressed like a person: the shaders are ready before the first model is even fetched
      const g = new BufferGeometry(), n = 3, bone = new Bone(), sk = new Skeleton([bone]), fill = (name: string, size: number, v: number) => g.setAttribute(name, new BufferAttribute(new Float32Array(n * size).fill(v), size)); fill('position', 3, 0); fill('normal', 3, 1); fill('uv', 2, 0); fill('color', 4, 0); g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
      const s = new Scene(), t = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), a = new SkinnedMesh(g, bodyMat), c = new SkinnedMesh(g, depth), held = new Mesh(g, thingMat), light = new Mesh(g, beamMat); for (const m of [a, c]) { m.add(bone); m.bind(sk); } for (const m of [a, c, held, light]) { m.frustumCulled = false; s.add(m); }
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(t); const ready = renderer.compileAsync(s, camera); renderer.setRenderTarget(old); await ready; renderer.setRenderTarget(t); renderer.render(s, camera); renderer.setRenderTarget(old); g.dispose(); sk.dispose(); t.dispose();
    },
    add: (o) => new Live(castFor(o.who, o.seed ?? 0, o.figure), o),
    update(dt) { shared.uTime.value += dt; for (const p of living) p.step(dt); },
    setCalm(v) { if (v !== calm) { calm = v; for (const p of living) p.still(); } },
    stats() { let triangles = 0, draws = 0, bones = 0; for (const p of living) if (p.mesh && p.root.visible) { triangles += p.mesh.geometry.index!.count / 3; draws++; bones = Math.max(bones, p.mesh.skeleton.bones.length); for (const h of p.held) h.traverse((o) => { if ((o as Mesh).isMesh) { draws++; triangles += (o as Mesh).geometry.index!.count / 3; } }); } return { people: living.size, triangles, draws, bones }; },
    dispose() { gone = true; for (const p of [...living]) p.dispose(); for (const m of here.values()) { m.geometry.dispose(); } lib?.props.forEach((m) => m.geometry.dispose()); beamMat.dispose(); bodyMat.dispose(); thingMat.dispose(); depth.dispose(); group.removeFromParent(); here.clear(); models.clear(); },
  };
}
export { castFor, SLOTS, type Slot, type Who };
