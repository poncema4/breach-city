import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'meshoptimizer';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIP_INFO, CLIPS } from '../src/city/people';
import { readClips, type Moves } from '../src/city/people-clips';
import { CAST, castFor, outfitFor, paletteOf, SLOTS, TOP } from '../src/city/people-cast';

/** The people inside the buildings: their models, bones and movements, measured from the files the game loads. */
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), who = Object.keys(CAST), at = (id: string) => `models/people/${id}.glb`, docs = new Map<string, Document>();
const files = Object.keys(import.meta.glob('../models/people/*.glb')).map((p) => p.split('/').at(-1)!.replace('.glb', '')); let props: Document, moves: Moves;
beforeAll(async () => { await MeshoptDecoder.ready; props = await io.read(at('props')); { const f = readFileSync('models/people/clips.bin'); moves = await readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer); } for (const w of who) docs.set(w, await io.read(at(w))); });

describe('people', () => {
  it('has a model for everybody in the cast, and nothing left over', () => { expect([...files].sort()).toEqual([...who, 'props'].sort()); });
  it('stays under 900 kB together', () => { expect([...who.map(at), at('props'), 'models/people/clips.bin'].reduce((n, f) => n + readFileSync(f).length, 0)).toBeLessThan(900_000); });

  it.each(who)('%s is one mesh of 3,000 to 5,000 triangles on at most 40 bones', (w) => {
    const root = docs.get(w)!.getRoot(), prims = root.listMeshes().flatMap((m) => m.listPrimitives()), skin = root.listSkins()[0]; expect(prims).toHaveLength(1); expect(root.listMaterials()).toHaveLength(1);
    const p = prims[0], n = p.getIndices()!.getCount() / 3; expect(n).toBeGreaterThanOrEqual(3000); expect(n).toBeLessThanOrEqual(5000); expect(skin.listJoints().length).toBeLessThanOrEqual(40);
    expect(p.getAttribute('JOINTS_1'), 'more than four bones on a point').toBeNull(); const c = p.getAttribute('COLOR_0')!, v: number[] = []; for (let i = 0; i < c.getCount(); i++) { const s = (c.getElement(i, v)[0] * 255) / 8; expect(Math.abs(s - Math.round(s))).toBeLessThan(0.05); expect(Math.round(s)).toBeLessThan(SLOTS.length); }
    const q = p.getAttribute('WEIGHTS_0')!; for (let i = 0; i < q.getCount(); i += 7) expect(q.getElement(i, v).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 1);
  });
  it.each(who)('knows how tall %s is, so a name tag stays off the hat', (w) => {
    const r = docs.get(w)!.getRoot(), skin = r.listSkins()[0], rest = new Matrix4().fromArray(skin.listJoints()[0].getWorldMatrix()).multiply(new Matrix4().fromArray(skin.getInverseBindMatrices()!.getElement(0, []))), p = r.listMeshes()[0].listPrimitives()[0].getAttribute('POSITION')!, v = new Vector3(); let top = 0; for (let i = 0; i < p.getCount(); i++) top = Math.max(top, v.fromArray(p.getElement(i, [])).applyMatrix4(rest).y); expect(Math.abs(TOP[w as keyof typeof TOP] - top), `${top}`).toBeLessThan(0.02);
  });
  it('gives everybody the same bones, and every movement bones that exist', () => {
    const bones = new Set(props.getRoot().listNodes().map((n) => n.getName())); for (const w of who) for (const j of docs.get(w)!.getRoot().listSkins()[0].listJoints()) expect(bones.has(j.getName()), `${w}: ${j.getName()}`).toBe(true);
    for (const c of moves.clips.values()) for (const t of c.tracks) expect(bones.has(t.name.split('.')[0]), `${c.name}: ${t.name}`).toBe(true);
  });
  it('has exactly the clips the game asks for', () => { expect([...moves.clips.keys()].sort()).toEqual([...CLIPS].sort()); });
  it('knows how far each walk comes, and a thing for every hand that holds one', () => { for (const c of ['walk', 'carry', 'sneak']) expect(moves.stride[c]).toBeGreaterThan(0.2); const have = props.getRoot().listNodes().map((n) => n.getName().split('__')[0]); for (const i of Object.values(CLIP_INFO)) if (i.prop) expect(have).toContain(i.prop); });

  it.each(CLIPS.map((c) => [c]))('%s ends where it begins and never jumps', (name) => {
    const c = moves.clips.get(name)!; expect(CLIP_INFO[name].still).toBeLessThan(c.duration); const deg = (a: Quaternion, b: Quaternion) => (a.angleTo(b) * 180) / Math.PI;
    for (const t of c.tracks) {
      const n = t.values.length / t.times.length, at = (i: number) => Array.from(t.values.slice(i * n, i * n + n)), last = t.times.length - 1;
      if (n === 4) { const q = (i: number) => new Quaternion().fromArray(at(i)).normalize(); expect(deg(q(0), q(last)), `${t.name} at the seam`).toBeLessThan(0.3); for (let i = 1; i <= last; i++) expect(deg(q(i - 1), q(i)), `${t.name} at ${i}`).toBeLessThan(60); }
      else expect(Math.hypot(...at(0).map((x, i) => x - at(last)[i])), `${t.name} at the seam`).toBeLessThan(0.0005);
    }
  });

  it('knows the people of the game', () => {
    expect(castFor('Nadia Brandt, accounts payable')).toBe('nadia'); expect(castFor('Theo Marsh, help desk')).toBe('theo'); expect(castFor('Amara Diallo, security analyst')).toBe('amara'); expect(castFor('intruder')).toBe('intruder'); expect(['joss', 'marta']).toContain(castFor('dock', 3));
    for (let i = 0; i < 40; i++) expect(['intruder', 'joss', 'marta', 'amara']).not.toContain(castFor('Somebody new', i)); expect(new Set(Array.from({ length: 40 }, (_, i) => castFor('staff', i))).size).toBeGreaterThan(5);
    for (let i = 0; i < 20; i++) { expect(['nadia', 'margot', 'grace', 'sofia', 'mei']).toContain(castFor('Night dispatcher', i, 'she')); expect(['ruben', 'theo', 'yusuf', 'arthur']).toContain(castFor('Night dispatcher', i, 'he')); } expect(castFor('Joss Lindqvist, warehouse lead', 0, 'she')).toBe('marta');
    expect(outfitFor('Nadia Brandt', 5)).toBe(0); expect(outfitFor('Colette Aubry', 5)).toBeGreaterThan(0); // the same body, other clothes and hair
    for (const w of who) { const p = paletteOf(w as keyof typeof CAST, 0); expect(p.a).toHaveLength(SLOTS.length); expect(p.b).toHaveLength(SLOTS.length); }
  });
});
