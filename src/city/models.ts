import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Landmarks modelled in Blender (sources in art/). Everything else is generated in buildings.ts. */
const LANDMARKS = ['dc', 'erp-db', 'erp-app', 'backup', 'soc', 'vpn', 'mail', 'proxy', 'jump', 'files', 'boat-mail', 'ferry'];

export async function loadModels(): Promise<Map<string, Object3D>> {
  const loader = new GLTFLoader(), found = new Map<string, Object3D>();
  await Promise.all(LANDMARKS.map(async (id) => {
    const res = await fetch(`${import.meta.env.BASE_URL}models/${id}.glb`);
    if (!res.ok || res.headers.get('content-type')?.includes('text/html')) return;
    found.set(id, (await loader.parseAsync(await res.arrayBuffer(), '')).scene);
  }));
  return found;
}
