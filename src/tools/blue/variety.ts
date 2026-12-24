import { dice } from '../kit';

/** Which face a tool shows today. All of them come by before one returns, in an order the seed picks, and never the same one twice in a row. */

const last = new Map<string, number>(), shown = new Map<string, number[]>(), fixed = new Map<string, number>();
export function turn(tool: string, seed: number, faces: number): number {
  const set = fixed.get(tool); if (set !== undefined) return set % faces;
  const r = dice(seed ^ 0x5bd1e995), n = shown.get(tool) ?? Array<number>(faces).fill(0), few = Math.min(...n), open = [...n.keys()].filter((i) => n[i] === few), other = open.filter((i) => i !== last.get(tool)), from = other.length ? other : [...n.keys()].filter((i) => i !== last.get(tool));
  const v = from[Math.floor(r() * from.length)] ?? 0; n[v]++; shown.set(tool, n); last.set(tool, v); return v;
}
/** For tests and the preview page only. */
export const force = (tool: string, face?: number) => { if (face === undefined) fixed.delete(tool); else fixed.set(tool, face); };
export const forget = () => { last.clear(); shown.clear(); fixed.clear(); };
