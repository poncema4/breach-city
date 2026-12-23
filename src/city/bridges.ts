import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { bake } from './bake';
import { BRIDGES, bridgeSpan, ROAD } from './layout';

/** Drawbridges. Raising one is what blocked network traffic looks like. */
export function createBridges(): { group: Group; /** Switches off tower lamps that would shine into an open building. */ clearFront(at: { x: number; z: number } | null): void; update(lift: Record<string, number>, time: number): void } {
  const group = new Group();
  const steel = new MeshStandardMaterial({ color: '#5e7480', roughness: 0.6, metalness: 0.35 }), deck = new MeshStandardMaterial({ color: '#33373c', roughness: 0.95 });
  const stone = new MeshStandardMaterial({ color: '#8f8778', roughness: 0.95 }), dash = new MeshStandardMaterial({ color: '#d8d0ba', roughness: 0.9 });
  const parts = BRIDGES.map((b) => {
    const s = bridgeSpan(b), root = new Group(), half = s.length / 2;
    root.position.set((s.ax + s.bx) / 2, 0, (s.az + s.bz) / 2);
    if (b.ax === b.bx) root.rotation.y = -Math.PI / 2 * Math.sign(b.bz - b.az);
    const box = (parent: Group, w: number, h: number, d: number, x: number, y: number, z: number, m: MeshStandardMaterial | MeshBasicMaterial) => {
      const q = new Mesh(new BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; parent.add(q); return q;
    };
    const lamp = new MeshBasicMaterial({ color: new Color(3, 1.7, 0.8) }), edge = new MeshBasicMaterial({ color: '#000000' });
    const leaves = [-1, 1].map((side) => {
      const leaf = new Group(); leaf.position.set(side * half, 0, 0);
      const L = half - 0.06, cx = -side * (L / 2);
      box(leaf, L, 0.4, ROAD, cx, -0.21, 0, deck);
      for (const z of [-1, 1]) {
        box(leaf, L, 0.75, 0.28, cx, -0.62, z * (ROAD / 2 - 0.3), steel); box(leaf, L, 0.12, 0.12, cx, 0.95, z * (ROAD / 2 - 0.1), steel);
        const n = Math.max(2, Math.round(L / 1.6)); for (let k = 0; k <= n; k++) box(leaf, 0.1, 0.95, 0.1, -side * (0.1 + (k / n) * (L - 0.2)), 0.47, z * (ROAD / 2 - 0.1), steel);
      }
      for (let x = 1; x < L - 0.6; x += 2.2) box(leaf, 1.1, 0.02, 0.14, -side * (x + 0.5), 0.005, 0, dash);
      box(leaf, 0.18, 0.3, ROAD, -side * (L - 0.09), 0.02, 0, edge);
      root.add(leaf); return { leaf, side };
    });
    const tall = s.length > 15;
    for (const side of [-1, 1]) for (const z of [-1, 1]) {
      const h = tall ? 8.5 : 4.6, x = side * (half + 1.1), zz = z * (ROAD / 2 + 0.95);
      box(root, 1.7, h, 1.7, x, h / 2 - 0.2, zz, stone); box(root, 2.05, 0.4, 2.05, x, h, zz, stone); box(root, 0.7, 0.75, 0.7, x, h + 0.55, zz, lamp);
    }
    if (tall) for (const side of [-1, 1]) box(root, 0.7, 0.8, ROAD + 1.9, side * (half + 1.1), 7.4, 0, steel);
    for (const l of leaves) bake(l.leaf); bake(root); group.add(root);
    return { id: b.id, leaves, lamp, edge, root };
  });
  return {
    group,
    clearFront(at) { for (const p of parts) p.root.visible = !at || Math.hypot(p.root.position.x - at.x, p.root.position.z - at.z) > 34; },
    update(lift, time) {
      for (const p of parts) {
        const k = lift[p.id] ?? 0, ease = k * k * (3 - 2 * k);
        for (const { leaf, side } of p.leaves) leaf.rotation.z = -side * ease * 1.08;
        const blink = k > 0.01 ? 0.55 + 0.45 * Math.sin(time * 9) : 0;
        p.lamp.color.setRGB(3 * (1 - k) + 0.5 * k, 1.7 * (1 - k) + 3 * k * (0.5 + blink * 0.5), 0.8 * (1 - k) + 2.1 * k * (0.5 + blink * 0.5));
        p.edge.color.setRGB(0.25 * k, 2.6 * k, 1.8 * k);
      }
    },
  };
}
