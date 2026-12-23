import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { lotOf } from '../src/city/layout';
import { HOSTS } from '../src/sim/world';

/** Every 3D model in the game, opened and measured the way the game does it. A missing or broken one fails here, not on somebody's screen. */
const files = Object.keys(import.meta.glob('../models/*.glb')).map((p) => p.split('/').at(-1)!.replace('.glb', ''));
const props = ['boat-mail', 'car-1', 'car-2', 'car-3', 'car-4', 'container-ship', 'container-stack', 'ferry', 'forklift', 'lamp', 'outsider', 'platform', 'tree-1', 'tree-2', 'tree-3'];
const offices = Array.from({ length: 10 }, (_, k) => `office-${k + 1}`), landmarks = HOSTS.filter((h) => h.kind !== 'workstation').map((h) => h.id);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const open = async (id: string) => { const doc = await io.read(`models/${id}.glb`), root = doc.getRoot(), scene = root.getDefaultScene() ?? root.listScenes()[0]; return { root, box: getBounds(scene), triangles: root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')!.getCount()) / 3, 0) }; };

beforeAll(() => MeshoptDecoder.ready);

describe('models', () => {
  it('has a model for every landmark, office and prop, and nothing left over', () => { expect([...files].sort()).toEqual([...landmarks, ...offices, ...props].sort()); });

  it.each(files)('%s opens complete', async (id) => {
    const { root, box, triangles } = await open(id); expect(triangles).toBeGreaterThan(20); expect(triangles).toBeLessThan(60_000);
    for (const v of [...box.min, ...box.max]) expect(Number.isFinite(v)).toBe(true);
    for (const p of root.listMeshes().flatMap((m) => m.listPrimitives())) { expect(p.getAttribute('NORMAL'), 'normals').toBeTruthy(); expect(p.getMaterial()?.getName(), 'material').toBeTruthy(); if (p.getMaterial()!.getName().startsWith('Window') && !props.includes(id)) expect(p.getAttribute('TEXCOORD_0'), 'windows can be lit').toBeTruthy(); }
  });

  it.each([...landmarks, ...offices])('%s stands on its lot', async (id) => {
    const { box } = await open(id), size = id.startsWith('office-') ? lotOf('fin-03').size : lotOf(id).size, half = size / 2 + 0.75; // steps and awnings may reach onto the pavement
    expect(box.min[1]).toBeGreaterThan(-0.6); expect(box.min[1]).toBeLessThan(0.3); expect(box.max[1]).toBeGreaterThan(5); expect(box.max[1]).toBeLessThan(60);
    for (const k of [0, 2]) { expect(box.min[k]).toBeGreaterThan(-half); expect(box.max[k]).toBeLessThan(half); }
  });
});
