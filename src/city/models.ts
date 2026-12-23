import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Everything modelled in Blender (sources in art/). A building without a model is generated in buildings.ts instead. */
const files = import.meta.glob('../../models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export async function loadModels(progress: (f: number) => void, light: boolean): Promise<Map<string, Object3D>> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), found = new Map<string, Object3D>(), list = Object.entries(files).filter(([path]) => !light || !path.includes('/office-'));
  let done = 0;
  await Promise.all(list.map(async ([path, url]) => {
    const id = path.split('/').at(-1)!.replace('.glb', '');
    for (let attempt = 0; attempt < 3; attempt++) {
      try { const res = await fetch(url); if (!res.ok) throw new Error(String(res.status)); found.set(id, (await loader.parseAsync(await res.arrayBuffer(), '')).scene); break; }
      catch { await new Promise((r) => setTimeout(r, 300 * (attempt + 1))); } // a missing model falls back to the generated building
    }
    progress(++done / list.length);
  }));
  return found;
}
