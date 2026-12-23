// Shrinks the Blender exports in art/export into models/ (meshopt). Run after any change in art/.
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/**
 * Props (art/props) are drawn in one go whatever they are made of, so each part becomes one piece here: the corner color keeps the baked
 * shading in red and the number of its material in green, and the materials travel as a list on the scene. Half the file was bookkeeping before.
 */
function flatten(doc) {
  const root = doc.getRoot(), mats = root.listMaterials(), list = mats.map((m) => [m.getName(), ...m.getBaseColorFactor().slice(0, 3).map((c) => +c.toFixed(4)), +m.getRoughnessFactor().toFixed(3), +m.getMetallicFactor().toFixed(3)]), buffer = root.listBuffers()[0];
  for (const mesh of root.listMeshes()) {
    const pos = [], nor = [], col = [], idx = [], v = [];
    for (const p of mesh.listPrimitives()) {
      const at = pos.length / 3, P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), C = p.getAttribute('COLOR_0'), I = p.getIndices(), n = mats.indexOf(p.getMaterial());
      for (let i = 0; i < P.getCount(); i++) { pos.push(...P.getElement(i, v).slice(0, 3)); nor.push(...N.getElement(i, v).slice(0, 3)); col.push(C.getElement(i, v)[0], n / 255, 0, 1); }
      for (let i = 0; i < I.getCount(); i++) idx.push(at + I.getScalar(i));
      mesh.removePrimitive(p); p.dispose();
    }
    const put = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    mesh.addPrimitive(doc.createPrimitive().setAttribute('POSITION', put('VEC3', new Float32Array(pos))).setAttribute('NORMAL', put('VEC3', new Float32Array(nor))).setAttribute('COLOR_0', put('VEC4', new Float32Array(col))).setIndices(put('SCALAR', new Uint32Array(idx))));
  }
  for (const m of mats) m.dispose();
  root.listScenes()[0].setExtras({ materials: list });
}

mkdirSync('models', { recursive: true }); let a = 0, b = 0; const only = process.argv.slice(2);
const from = ['art/export'].filter(existsSync);
for (const [dir, f] of from.flatMap((d) => readdirSync(d).filter((x) => x.endsWith('.glb') && (!only.length || only.includes(x.replace('.glb', '')))).map((x) => [d, x]))) {
  const doc = await io.read(`${dir}/${f}`), prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()), prop = prims.every((p) => p.getAttribute('COLOR_0'));
  if (prop) flatten(doc);
  await doc.transform(resample({ tolerance: 1e-3 }), dedup(), weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: prop ? 12 : 14, quantizeNormal: 8, quantizeTexcoord: 16 }));
  await io.write(`models/${f}`, doc); a += statSync(`${dir}/${f}`).size; b += statSync(`models/${f}`).size;
}
console.log(`${(a / 1e6).toFixed(2)} MB -> ${(b / 1e6).toFixed(2)} MB`);
