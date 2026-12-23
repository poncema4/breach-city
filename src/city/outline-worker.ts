import { section, type Section } from './outline';

/** Measures buildings and fits their rooms beside the main thread, so the city never stutters for it. */
export interface Task { id: number; pos: Float32Array; need: number; rooms: number }
export interface Result { id: number; section: Section }
self.onmessage = (e: MessageEvent<Task>) => { const { id, pos, need, rooms } = e.data, n = pos.length / 3, index = new Uint32Array(n); for (let i = 0; i < n; i++) index[i] = i; self.postMessage({ id, section: section({ pos, index, start: 0, count: n, cx: 0, cy: 0, cz: 0 }, need, rooms) } satisfies Result); };
