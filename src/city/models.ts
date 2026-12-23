import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Everything modelled in Blender (sources in art/). A building without a model is generated in buildings.ts instead. */
const files = import.meta.glob('../../models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const LITE = '-lite';
/** Which files a device needs, by the name the city asks for. Some small things have a lighter twin: slow phones fetch only that one, the rest use it for what is far away. */
export function choose(names: readonly string[], light: boolean): Map<string, string> {
  const out = new Map<string, string>(), all = new Set(names);
  for (const n of names) {
    if (n.endsWith(LITE)) { out.set(light ? n.slice(0, -LITE.length) : n, n); }
    else if (!(light && (n.startsWith('office-') || all.has(n + LITE)))) out.set(n, n);
  }
  return out;
}

/** Animations stay on the model they belong to, as `animations`. */
export async function loadModels(progress: (f: number) => void, light: boolean): Promise<Map<string, Object3D>> {
  const urls = new Map(Object.entries(files).map(([path, url]) => [path.split('/').at(-1)!.replace('.glb', ''), url])), list = [...choose([...urls.keys()], light)];
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), found = new Map<string, Object3D>();
  let done = 0;
  await Promise.all(list.map(async ([id, file]) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { const res = await fetch(urls.get(file)!); if (!res.ok) throw new Error(String(res.status)); const { scene, animations } = await loader.parseAsync(await res.arrayBuffer(), ''); scene.animations = animations; found.set(id, scene); break; }
      catch { await new Promise((r) => setTimeout(r, 300 * (attempt + 1))); } // a missing model falls back to the generated building
    }
    progress(++done / list.length);
  }));
  return found;
}
