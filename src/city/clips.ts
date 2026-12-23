import { Matrix4, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';

/**
 * Plays Blender animations without a mixer. Each clip is read once, at load, into a small table of poses: one row for every
 * part that moves, STEPS poses along it. The graphics card looks its pose up there, so two hundred trees cost as much as one.
 */
export const STEPS = 33;

export interface Clip { name: string; seconds: number; /** Ends where it began, so it can run round and round. */ loop: boolean }
export interface Moves {
  clips: Clip[];
  /** Which row and which clip moves a part. Parts that hang on it move along. */
  bones: Map<Object3D, { row: number; clip: number }>;
  /** STEPS poses per row, each the top three lines of the matrix that takes the part from rest to that pose. */
  table: Float32Array<ArrayBuffer>;
}

export function sampleClips(root: Object3D, animations: readonly AnimationClip[]): Moves | null {
  const bones: Moves['bones'] = new Map(), jobs = animations.map((a) => {
    const parts = new Map<Object3D, { set(t: number): void }[]>();
    for (const track of a.tracks) {
      const cut = track.name.lastIndexOf('.'), node = root.getObjectByName(track.name.slice(0, cut)), what = track.name.slice(cut + 1) as 'position' | 'quaternion' | 'scale';
      if (!node || !(what === 'position' || what === 'quaternion' || what === 'scale')) continue;
      const curve = (track as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant(), list = parts.get(node) ?? []; parts.set(node, list);
      list.push({ set: (t) => { const v = curve.evaluate(t); if (what === 'quaternion') node.quaternion.set(v[0], v[1], v[2], v[3]).normalize(); else node[what].set(v[0], v[1], v[2]); } });
    }
    return { clip: a, parts };
  }).filter((j) => j.parts.size);
  if (!jobs.length) return null;
  jobs.forEach((j, clip) => { for (const node of j.parts.keys()) if (!bones.has(node)) bones.set(node, { row: bones.size, clip }); });
  const table = new Float32Array(bones.size * STEPS * 12), clips: Clip[] = [], m = new Matrix4(), home = new Matrix4();
  root.updateMatrixWorld(true); home.copy(root.matrixWorld).invert();
  const rest = new Map([...bones.keys()].map((n) => [n, { inverse: new Matrix4().multiplyMatrices(home, n.matrixWorld).invert(), p: n.position.clone(), q: n.quaternion.clone(), s: n.scale.clone() }]));
  jobs.forEach(({ clip, parts }, c) => {
    for (let k = 0; k < STEPS; k++) {
      for (const list of parts.values()) for (const track of list) track.set((k / (STEPS - 1)) * clip.duration);
      root.updateMatrixWorld(true);
      for (const [node, b] of bones) {
        if (b.clip !== c) continue; m.multiplyMatrices(home, node.matrixWorld).multiply(rest.get(node)!.inverse); const e = m.elements;
        for (let line = 0; line < 3; line++) for (let q = 0; q < 4; q++) table[(b.row * STEPS + k) * 12 + line * 4 + q] = e[q * 4 + line];
      }
    }
    for (const [node, r] of rest) { node.position.copy(r.p); node.quaternion.copy(r.q); node.scale.copy(r.s); }
    let gap = 0; for (const b of bones.values()) if (b.clip === c) for (let q = 0; q < 12; q++) gap = Math.max(gap, Math.abs(table[b.row * STEPS * 12 + q] - table[(b.row * STEPS + STEPS - 1) * 12 + q]));
    clips.push({ name: clip.name, seconds: clip.duration, loop: gap < 1e-3 });
  });
  root.updateMatrixWorld(true);
  return { clips, bones, table };
}

/** Where a clip stands: `phase` 0 is its first pose and 1 its last. Loops wrap around, the others stop at their ends. */
export const place = (phase: number, loop: boolean): number => (loop ? phase - Math.floor(phase) : Math.max(0, Math.min(1, phase))) * (STEPS - 1);

/** One pose from the table, for the few things that are moved by the code. */
export function poseAt(m: Moves, row: number, phase: number, out: Matrix4): Matrix4 {
  const clip = [...m.bones.values()].find((b) => b.row === row)!.clip, at = place(phase, m.clips[clip].loop), k = Math.min(STEPS - 2, Math.floor(at)), f = at - k, a = (row * STEPS + k) * 12, t = m.table, v = (q: number) => t[a + q] + (t[a + q + 12] - t[a + q]) * f;
  return out.set(v(0), v(1), v(2), v(3), v(4), v(5), v(6), v(7), v(8), v(9), v(10), v(11), 0, 0, 0, 1);
}

const P = new Vector3(), Q = new Quaternion(), S = new Vector3(), still = new Quaternion();
/** Makes a small movement smaller or bigger. */
export function strengthen(m: Matrix4, by: number): Matrix4 { m.decompose(P, Q, S); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); const q = still.clone(); q.set(Q.x * by, Q.y * by, Q.z * by, Q.w).normalize(); return m.compose(P.multiplyScalar(by), q, S); }
