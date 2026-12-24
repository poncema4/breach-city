import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Reads the movements of the people back from the small file tools/pack-people.mjs writes: turns for every bone, shifts for the few that shift. */
interface Head { clips: { name: string; frames: number; end: number; turn: [bone: string, keys: number][]; shift: [bone: string, keys: number][] }[]; stride: Record<string, number>; turns: number; shifts: number; q: number; s: number }
export interface Moves { clips: Map<string, AnimationClip>; /** How far somebody comes in one second of a walking clip. */ stride: Record<string, number> }
export async function readClips(file: ArrayBuffer): Promise<Moves> {
  await MeshoptDecoder.ready; const n = new DataView(file).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, n))) as Head, clips = new Map<string, AnimationClip>();
  const q = new Uint8Array(h.turns * 8), s = new Uint8Array(h.shifts * 8); MeshoptDecoder.decodeGltfBuffer(q, h.turns, 8, new Uint8Array(file, 4 + n, h.q), 'ATTRIBUTES', 'QUATERNION'); MeshoptDecoder.decodeGltfBuffer(s, h.shifts, 8, new Uint8Array(file, 4 + n + h.q, h.s), 'ATTRIBUTES'); const Q = new Int16Array(q.buffer), S = new Int16Array(s.buffer); let i = 0, k = 0;
  let t0 = performance.now(); for (const c of h.clips) {
    if (performance.now() - t0 > 5) { await new Promise((r) => setTimeout(r)); t0 = performance.now(); } // a few milliseconds at a time
    const tracks: KeyframeTrack[] = [], all = Float32Array.from({ length: c.frames }, (_, f) => (f / (c.frames - 1)) * c.end), one = new Float32Array([0]), last = new Float32Array(4);
    for (const [bone, keys] of c.turn) { // neighbors on the short way round, so a turn never takes the long one
      const v = new Float32Array(keys * 4); for (let f = 0; f < keys; f++, i++) { let d = 0; for (let e = 0; e < 4; e++) d += Q[i * 4 + e] * last[e]; const g = f && d < 0 ? -1 : 1; for (let e = 0; e < 4; e++) v[f * 4 + e] = last[e] = (g * Q[i * 4 + e]) / 32767; } tracks.push(new QuaternionKeyframeTrack(`${bone}.quaternion`, (keys === 1 ? one : all) as unknown as number[], v as unknown as number[]));
    }
    for (const [bone, keys] of c.shift) { const v = new Float32Array(keys * 3); for (let f = 0; f < keys; f++, k++) for (let e = 0; e < 3; e++) v[f * 3 + e] = S[k * 4 + e] / 16000; tracks.push(new VectorKeyframeTrack(`${bone}.position`, (keys === 1 ? one : all) as unknown as number[], v as unknown as number[])); }
    clips.set(c.name, new AnimationClip(c.name, c.end, tracks));
  }
  return { clips, stride: h.stride };
}
