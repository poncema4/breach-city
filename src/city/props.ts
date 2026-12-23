import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Matrix3, MeshStandardMaterial, Vector3, type IUniform, type Mesh, type Object3D } from 'three';

/** How each named Blender material behaves on a small repeated object. */
export interface PropLook { tint?: string; glow?: Record<string, [number, number, number]> }

/** Turns a small Blender model into one instanced mesh: a single draw call for every copy in the city. */
export function createProp(root: Object3D, count: number, look: PropLook, power: IUniform<number> = { value: 1 }): InstancedMesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], part: number[] = [], idx: number[] = [], v = new Vector3(), n = new Vector3(), turn = new Matrix3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh; if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial, g = mesh.geometry, p = g.getAttribute('position'), q = g.getAttribute('normal'), ix = g.index, glow = look.glow?.[mat.name], c = glow ? new Color(...glow) : mat.color;
    turn.getNormalMatrix(mesh.matrixWorld);
    const at = pos.length / 3; for (let k = 0; k < (ix?.count ?? p.count); k++) idx.push(at + (ix ? ix.getX(k) : k));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(turn).normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); part.push(mat.name === look.tint ? 1 : 0, glow ? 1 : 0);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('aCol', new Float32BufferAttribute(col, 3)); g.setAttribute('aPart', new Float32BufferAttribute(part, 2));
  g.setIndex(idx);
  const m = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.08 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPower = power;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec2 aPart; varying vec3 vCol; varying vec2 vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vPart = aPart;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPower; varying vec3 vCol; varying vec2 vPart;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\nvec3 tint = vColor.rgb;\n#else\nvec3 tint = vec3(1.0);\n#endif\ndiffuseColor.rgb = mix(vCol, tint, vPart.x) * (1.0 - vPart.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vCol * vPart.y * uPower;');
  };
  const mesh = new InstancedMesh(g, m, count); mesh.frustumCulled = false; return mesh;
}
