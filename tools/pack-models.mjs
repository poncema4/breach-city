// Shrinks the Blender exports in art/export into models/ (meshopt). Run after any change in art/.
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync('models', { recursive: true }); let a = 0, b = 0;
const from = ['art/export'].filter(existsSync);
for (const [dir, f] of from.flatMap((d) => readdirSync(d).filter((x) => x.endsWith('.glb')).map((x) => [d, x]))) {
  const doc = await io.read(`${dir}/${f}`);
  await doc.transform(dedup(), weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16 }));
  await io.write(`models/${f}`, doc); a += statSync(`${dir}/${f}`).size; b += statSync(`models/${f}`).size;
}
console.log(`${(a / 1e6).toFixed(2)} MB -> ${(b / 1e6).toFixed(2)} MB`);
