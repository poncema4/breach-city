import { InstancedMesh, Mesh, type BufferGeometry, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Joins the plain meshes directly under `parent` that share a material into one each. They look the same and are drawn in one go.
 * Handing hundreds of small pieces to the graphics card is what slows an old phone down. Groups inside `parent` are left alone, so things that move still can.
 */
export function bake(parent: Object3D): void {
  const sets = new Map<string, Mesh[]>();
  for (const o of parent.children) {
    const m = o as Mesh; if (!m.isMesh || m instanceof InstancedMesh || m.children.length || Array.isArray(m.material) || !m.visible) continue;
    const key = `${(m.material as Material).uuid} ${m.castShadow} ${m.receiveShadow} ${m.renderOrder} ${Object.keys(m.geometry.attributes).sort().join()} ${!!m.geometry.index}`; const set = sets.get(key); if (set) set.push(m); else sets.set(key, [m]);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => { m.updateMatrix(); const g: BufferGeometry = m.geometry.clone().applyMatrix4(m.matrix); return g; }), joined = mergeGeometries(parts); if (!joined) continue;
    const one = new Mesh(joined, list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.renderOrder = list[0].renderOrder;
    for (const m of list) { parent.remove(m); m.geometry.dispose(); } for (const g of parts) g.dispose(); parent.add(one);
  }
}
