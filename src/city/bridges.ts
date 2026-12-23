import { Group, Matrix4, type Vector3 } from 'three';
import { BRIDGES, bridgeSpan } from './layout';
import { Crowd, type Models } from './lod';

/** Which model carries each crossing. The leaf is as long as Blender made it; whatever is left over becomes a fixed piece on a pier. */
const KINDS: Record<string, { model: string; paint: Record<string, string> }> = {
  'office-core': { model: 'bridge-steel', paint: {} }, 'core-port': { model: 'bridge-steel', paint: { Teal: '#ad5a42' } },
  'core-edge': { model: 'bridge-stone', paint: {} }, 'office-edge': { model: 'bridge-stone', paint: { Navy: '#6b8f76' } },
};
const LEAF: Record<string, number> = { 'bridge-steel': 12.5, 'bridge-stone': 6 };

/** Where the halves of a bridge stand: the hinge, and which way its leaf points. A narrow crossing has a single leaf. */
export function halves(id: string): { x: number; z: number; turn: number; fixed: number }[] {
  const b = BRIDGES.find((q) => q.id === id)!, s = bridgeSpan(b), leaf = LEAF[KINDS[id].model], ux = (s.bx - s.ax) / s.length, uz = (s.bz - s.az) / s.length, turn = Math.atan2(-uz, ux);
  const one = s.length < leaf * 1.5, fixed = one ? s.length - leaf : s.length / 2 - leaf, a = { x: s.ax + ux * fixed, z: s.az + uz * fixed, turn, fixed };
  return one ? [a] : [a, { x: s.bx - ux * fixed, z: s.bz - uz * fixed, turn: turn + Math.PI, fixed }];
}

/** Drawbridges. Raising one is what blocked network traffic looks like. */
export function createBridges(models: Models): { group: Group; /** Switches off tower lamps that would shine into an open building. */ clearFront(at: { x: number; z: number } | null): void; update(lift: Record<string, number>, time: number, eye: Vector3): void } {
  const group = new Group(), m = new Matrix4();
  const parts = BRIDGES.flatMap((b) => {
    if (!models.has(KINDS[b.id].model)) return [];
    const at = halves(b.id), mesh = new Crowd(models, KINDS[b.id].model, at.length, { paint: KINDS[b.id].paint, glow: { Light: [2.6, 1.25, 0.42], Signal: [3, 1.7, 0.8], Edge: [0, 0, 0], Window: [1.35, 0.8, 0.34], Lamp: [0.5, 0.1, 0.05] }, without: at[0].fixed < 0.1 ? ['approach'] : [] }, undefined, 95);
    at.forEach((h, k) => mesh.set(k, m.makeRotationY(h.turn).setPosition(h.x, 0, h.z))); mesh.shadow = true; group.add(mesh.group);
    return [{ id: b.id, mesh, x: (b.ax + b.bx) / 2, z: (b.az + b.bz) / 2 }];
  });
  return {
    group,
    clearFront(at) { for (const p of parts) p.mesh.group.visible = !at || Math.hypot(p.x - at.x, p.z - at.z) > 34; },
    update(lift, time, eye) {
      for (const { id, mesh } of parts) {
        const k = lift[id] ?? 0; for (let n = 0; n < mesh.count; n++) mesh.phase(n, 'Raise', k); mesh.run('Wave', time); mesh.aim(eye);
        const blink = k > 0.01 ? 0.55 + 0.45 * Math.sin(time * 9) : 0;
        const calm = 1 - k, call = k * (0.5 + blink * 0.5); // the lanterns must be seen from across the bay: warm while the road is open, green while it is cut
        mesh.light('Signal', 4.2 * calm + 0.7 * k, 2.2 * calm + 4.6 * call, 0.9 * calm + 3.2 * call);
        mesh.light('Edge', 0.35 * k, 3.6 * k, 2.5 * k); mesh.light('Lamp', 0.5 + 2.2 * k * blink, 0.1 + 0.3 * k * blink, 0.05 + 0.1 * k * blink);
      }
    },
  };
}
