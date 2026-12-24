import { dice } from '../kit';

/** Which face a tool shows today. The seed picks it, and the same face never comes twice in a row. */

const last = new Map<string, number>(), fixed = new Map<string, number>();
export function turn(tool: string, seed: number, faces: number): number {
  const set = fixed.get(tool); if (set !== undefined) return set % faces;
  const r = dice(seed ^ 0x5bd1e995); let v = Math.floor(r() * faces); if (v === last.get(tool)) v = (v + 1 + Math.floor(r() * (faces - 1))) % faces;
  last.set(tool, v); return v;
}
/** For tests and the preview page only. */
export const force = (tool: string, face?: number) => { if (face === undefined) fixed.delete(tool); else fixed.set(tool, face); };
export const forget = () => { last.clear(); fixed.clear(); };
