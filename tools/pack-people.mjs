// Shrinks the people and their movements in art/people/export into models/people. Run after any change in art/people/.
// People stay ordinary .glb files with bones and weights. The movements go into one small file of their own, clips.bin: a list of clips, then
// all turns of all bones and all shifts of the few bones that shift, packed by meshopt. src/city/people-clips.ts reads it back.
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const from = 'art/people/export', to = 'models/people', only = process.argv.slice(2), SHIFTS = /^(hips|prop|brow)/; mkdirSync(to, { recursive: true }); let a = 0, b = 0;
const short = (v) => v.map((x) => +x.toFixed(5));

function packClips(doc) {
  const clips = [], turns = [], shifts = [];
  for (const an of doc.getRoot().listAnimations()) {
    const ch = an.listChannels(), pick = (path) => ch.filter((c) => c.getTargetPath() === path && c.getTargetNode()); let frames = 0, end = 0;
    for (const c of ch) { const t = c.getSampler().getInput(); frames = Math.max(frames, t.getCount()); end = Math.max(end, t.getMax([])[0]); }
    const read = (c, size) => { const s = c.getSampler(), t = s.getInput(), v = s.getOutput(), out = []; for (let f = 0, k = 0; f < frames; f++) { const at = (f / (frames - 1)) * end; while (k < t.getCount() - 2 && t.getElement(k + 1, [])[0] <= at + 1e-6) k++; const t0 = t.getElement(k, [])[0], t1 = t.getElement(Math.min(k + 1, t.getCount() - 1), [])[0], u = t1 > t0 ? Math.min(1, Math.max(0, (at - t0) / (t1 - t0))) : 0, p = v.getElement(k, []), q = v.getElement(Math.min(k + 1, t.getCount() - 1), []); const r = p.map((x, i) => x + (q[i] - x) * u); if (size === 4) { const l = Math.hypot(...r); r.forEach((x, i) => { r[i] = x / l; }); } out.push(r); } return out; };
    const turn = [], shift = [];
    for (const c of pick('rotation')) { const n = c.getTargetNode().getName(); if (n === 'root' || n === 'Person') continue; const v = read(c, 4), still = v.every((q) => Math.abs(q.reduce((s, x, i) => s + x * v[0][i], 0)) > 0.9999998); if (still) turn.push([n, 1]), turns.push(v[0]); else turn.push([n, frames]), turns.push(...v); }
    for (const c of pick('translation')) { const n = c.getTargetNode().getName(); if (!SHIFTS.test(n)) continue; const v = read(c, 3), still = v.every((q) => q.every((x, i) => Math.abs(x - v[0][i]) < 2e-5)); if (still) shift.push([n, 1]), shifts.push(v[0]); else shift.push([n, frames]), shifts.push(...v); }
    clips.push({ name: an.getName(), frames, end: +end.toFixed(5), turn, shift });
  }
  const q = MeshoptEncoder.encodeFilterQuat(new Float32Array(turns.flat()), turns.length, 8, 13), Q = MeshoptEncoder.encodeGltfBuffer(q, turns.length, 8, 'ATTRIBUTES'), s = new Int16Array(shifts.length * 4); shifts.forEach((v, i) => v.forEach((x, k) => { s[i * 4 + k] = Math.round(x * 16000); }));
  const S = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(s.buffer), shifts.length, 8, 'ATTRIBUTES'), stride = doc.getRoot().listNodes().map((n) => n.getExtras().stride).find(Boolean) ?? {}, head = new TextEncoder().encode(JSON.stringify({ clips, stride, turns: turns.length, shifts: shifts.length, q: Q.length, s: S.length })), out = new Uint8Array(4 + head.length + Q.length + S.length);
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); out.set(Q, 4 + head.length); out.set(S, 4 + head.length + Q.length); writeFileSync(`${to}/clips.bin`, out); b += out.length; console.log('clips.bin'.padEnd(18), `${(out.length / 1e3).toFixed(1)} kB`, `(${clips.length} clips)`);
  for (const an of doc.getRoot().listAnimations()) { an.listChannels().forEach((c) => c.dispose()); an.listSamplers().forEach((x) => x.dispose()); an.dispose(); }
}

for (const f of readdirSync(from).filter((x) => x.endsWith('.glb') && (!only.length || only.includes(x.replace('.glb', ''))))) {
  const doc = await io.read(`${from}/${f}`), clips = doc.getRoot().listAnimations().length > 0; let name = f; a += statSync(`${from}/${f}`).size;
  if (clips) { packClips(doc); name = 'props.glb'; }
  for (const n of doc.getRoot().listNodes()) { n.setTranslation(short(n.getTranslation())); n.setRotation(short(n.getRotation())); }
  await doc.transform(dedup(), weld(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 11, quantizeColor: 8, quantizeWeight: 8 }));
  for (const n of doc.getRoot().listNodes()) { n.setTranslation(short(n.getTranslation())); n.setScale(n.getScale().map((x) => +x.toFixed(8))); }
  await io.write(`${to}/${name}`, doc); b += statSync(`${to}/${name}`).size; console.log(name.padEnd(18), `${(statSync(`${to}/${name}`).size / 1e3).toFixed(1)} kB`);
}
rmSync(`${to}/clips.glb`, { force: true }); console.log(`${(a / 1e6).toFixed(2)} MB -> ${(b / 1e3).toFixed(0)} kB`);
