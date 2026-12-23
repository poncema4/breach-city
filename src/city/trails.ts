import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PointLight, RingGeometry, ShaderMaterial, SphereGeometry } from 'three';
import { along, lotOf, SEA_LENGTH } from './layout';
import { hostIndex, type CityView, type Timeline } from './playback';
import type { SimEvent } from '../sim/types';
import { HOSTS } from '../sim/world';

const ATTACK = new Color(3.2, 0.32, 0.1), DEFEND = new Color(0.35, 2.6, 1.8);
/** Calls and money have their own colors, so they are never mistaken for a break-in. */
const SHOW: Record<string, Color> = { call: new Color(0.14, 0.5, 1.15), message: new Color(0.14, 0.5, 1.15), money: new Color(1.05, 0.55, 0.03), 'money-back': new Color(1.05, 0.55, 0.03) };
const colorOf = (e: SimEvent) => SHOW[(e as SimEvent & { show?: string }).show ?? ''] ?? (e.outcome === 'defender' ? DEFEND : ATTACK);
const LIFT = 0.32, WIDTH = 0.62;

/** The path an attack takes through the streets: a burning line with a bright head. */
export function createTrails(): { group: Group; load(p: Timeline): void; update(v: CityView, p: Timeline, time: number): void; dispose(): void } {
  const group = new Group(), ribbons = new Map<number, Mesh<BufferGeometry, ShaderMaterial>>();
  const headMat = new MeshBasicMaterial({ color: ATTACK.clone() });
  const head = new Mesh(new SphereGeometry(0.62, 16, 12), headMat), glow = new PointLight('#ff4a22', 0, 34, 1.6);
  const ringMat = new MeshBasicMaterial({ color: DEFEND.clone(), transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2 });
  const ring = new Mesh(new RingGeometry(0.94, 1, 72).rotateX(-Math.PI / 2), ringMat), ring2 = new Mesh(ring.geometry, ringMat);
  group.add(head, glow, ring, ring2);

  let current: Timeline | undefined, built = 0;
  const clear = () => { for (const m of ribbons.values()) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } ribbons.clear(); };
  return {
    group, dispose: clear,
    load(p) {
      if (p !== current) { clear(); current = p; built = 0; }
      p.beats.forEach((b, i) => {
        if (i < built || !b.path) return;
        const pos: number[] = [], at: number[] = []; let d = 0;
        for (let k = 1; k < b.path.points.length; k++) {
          const A = b.path.points[k - 1], B = b.path.points[k], len = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z);
          if (len < 0.01) continue;
          const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len, flat = Math.hypot(ux, uz) || 1, px = (-uz / flat) * WIDTH / 2, pz = (ux / flat) * WIDTH / 2, ext = WIDTH / 2;
          const a = [A.x - ux * ext, A.y + LIFT, A.z - uz * ext], c = [B.x + ux * ext, B.y + LIFT, B.z + uz * ext];
          const V = (q: number[], s: number, dist: number) => { pos.push(q[0] + px * s, q[1], q[2] + pz * s); at.push(dist, s); };
          V(a, -1, d); V(c, -1, d + len); V(c, 1, d + len); V(a, -1, d); V(c, 1, d + len); V(a, 1, d); d += len;
        }
        const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new Float32BufferAttribute(at, 2));
        const mat = new ShaderMaterial({
          transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
          uniforms: { uHead: { value: 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uColor: { value: colorOf(b.event).clone() } },
          vertexShader: 'attribute vec2 aAt; varying vec2 vAt; void main(){ vAt = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform float uHead, uGlow, uTime; uniform vec3 uColor; varying vec2 vAt;
            void main(){ if (vAt.x > uHead) discard; float core = 1.0 - smoothstep(0.35, 1.0, abs(vAt.y));
              float near = exp(-(uHead - vAt.x) * 0.075); float dash = 0.6 + 0.4 * smoothstep(0.25, 0.5, abs(fract(vAt.x * 0.22 - uTime * 0.9) - 0.5) * 2.0);
              gl_FragColor = vec4(uColor * core * dash * (0.5 + near * 1.1) * uGlow, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }`,
        });
        const mesh = new Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; ribbons.set(i, mesh); group.add(mesh);
      });
      built = p.beats.length;
    },
    update(v, p, time) {
      for (const m of ribbons.values()) m.visible = false;
      for (const t of v.trails) {
        const m = ribbons.get(t.beat); if (!m || t.glow < 0.01) continue;
        m.visible = true; m.material.uniforms.uHead.value = t.head; m.material.uniforms.uGlow.value = t.glow; m.material.uniforms.uTime.value = time;
      }
      const b = p.beats[v.beat], live = b?.path ? v.trails.find((t) => t.beat === v.beat) : undefined;
      if (b?.path && live) {
        const q = along(b.path, live.head), color = colorOf(b.event), stopped = b.event.outcome === 'blocked' && live.head > b.reach - 0.5;
        head.visible = b.event.from !== 'internet' || b.path.points[0].y > 0 || live.head > SEA_LENGTH;
        head.position.set(q.x, q.y + 0.8, q.z); head.scale.setScalar(live.glow * (stopped ? 0.8 + 0.35 * Math.sin(time * 14) : 1)); headMat.color.copy(color);
        glow.position.set(q.x, q.y + 5, q.z); glow.intensity = 150 * live.glow; glow.color.copy(color).multiplyScalar(0.35);
      } else { head.visible = false; glow.intensity = 0; }

      const s = HOSTS.findIndex((h) => { const q = v.hosts[hostIndex(h.id)]; return q.shield > 0.01; });
      const hit = s >= 0 ? s : HOSTS.findIndex((h) => v.hosts[hostIndex(h.id)].pulse > 0.01);
      ring.visible = ring2.visible = hit >= 0;
      if (hit >= 0) {
        const lot = lotOf(HOSTS[hit].id), k = Math.max(v.hosts[hit].shield, v.hosts[hit].pulse), good = s >= 0 || b?.event.outcome === 'defender';
        ringMat.color.copy(good ? DEFEND : ATTACK).multiplyScalar(k * 0.55);
        [ring, ring2].forEach((q, n) => { const f = (time * 0.55 + n * 0.5) % 1; q.position.set(lot.cx, lot.y + 0.4, lot.cz); q.scale.setScalar(lot.size * (0.62 + f * 0.75)); });
        ringMat.opacity = 1;
      }
    },
  };
}
