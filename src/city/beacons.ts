import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Points, ShaderMaterial } from 'three';
import { HOSTS } from '../sim/world';
import { lotOf } from './layout';
import type { HostLook } from './playback';

/** Columns of light over buildings that need a look: amber for an unchecked alert, red for a known intruder. */
export function createBeacons(heights: number[]): { group: Group; update(looks: HostLook[], time: number, dt: number): void } {
  const n = HOSTS.length, power = new Float32Array(n), kind = new Float32Array(n), now = new Float32Array(n);
  const geo = new CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
  geo.setAttribute('aPower', new InstancedBufferAttribute(power, 1)); geo.setAttribute('aKind', new InstancedBufferAttribute(kind, 1));
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute float aPower, aKind; varying float vY, vP, vK; varying vec3 vN, vV; void main(){ vY = position.y; vP = aPower; vK = aKind; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vec4 v = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float uTime; varying float vY, vP, vK; varying vec3 vN, vV;
      void main(){ float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), fade = pow(max(0.0, 1.0 - vY), 1.6), rise = 0.7 + 0.3 * sin(vY * 26.0 - uTime * 6.0);
        vec3 c = mix(vec3(1.5, 0.82, 0.14), vec3(1.9, 0.16, 0.05), vK); gl_FragColor = vec4(c * core * fade * rise * vP * 0.85, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new InstancedMesh(geo, mat, n), m = new Matrix4(), group = new Group(); mesh.frustumCulled = false; group.add(mesh);
  return {
    group,
    update(looks, time, dt) {
      mat.uniforms.uTime.value = time; let any = false;
      looks.forEach((h, i) => {
        const want = h.beacon > 0 && h.cut < 0.5 ? 1 : 0; now[i] += (want - now[i]) * Math.min(1, dt * 3.5); if (h.beacon) kind[i] += ((h.beacon > 1 ? 1 : 0) - kind[i]) * Math.min(1, dt * 3);
        power[i] = now[i] * (0.75 + 0.25 * Math.sin(time * 3 + i)); if (now[i] < 0.01) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); return; }
        any = true; const l = lotOf(HOSTS[i].id), r = l.size * 0.17; mesh.setMatrixAt(i, m.makeScale(r, 46 * now[i], r).setPosition(l.cx, l.y + heights[i] * 0.55, l.cz));
      });
      mesh.visible = any; if (any) { mesh.instanceMatrix.needsUpdate = true; geo.getAttribute('aPower').needsUpdate = true; geo.getAttribute('aKind').needsUpdate = true; }
    },
  };
}

/** Fireworks over the harbor, for a city that held. */
export function createFireworks(): { points: Points; celebrate(seconds: number): void; update(time: number, dt: number): void } {
  const BURSTS = 9, EACH = 110, n = BURSTS * EACH, dir = new Float32Array(n * 3), burst = new Float32Array(n), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = i * 2.399963, y = 1 - ((i % EACH) / EACH) * 2, r = Math.sqrt(1 - y * y), v = 0.75 + ((i * 7919) % 100) / 400; dir.set([Math.cos(a) * r * v, y * v, Math.sin(a) * r * v], i * 3); burst[i] = Math.floor(i / EACH); seed[i] = ((i * 104729) % 1000) / 1000; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(dir, 3)); g.setAttribute('aBurst', new BufferAttribute(burst, 1)); g.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const colors = ['#ffcf7a', '#ff7a4d', '#8cf0cf', '#ffe9c4', '#7fb8ff'].map((c) => new Color(c));
  const uniforms = { uAge: { value: new Float32Array(BURSTS).fill(9) }, uAt: { value: new Float32Array(BURSTS * 3) }, uTint: { value: new Float32Array(BURSTS * 3) } };
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms,
    vertexShader: `uniform float uAge[${BURSTS}]; uniform vec3 uAt[${BURSTS}], uTint[${BURSTS}]; attribute float aBurst, aSeed; varying vec3 vC; varying float vA;
      void main(){ int b = int(aBurst + 0.5); float t = uAge[b]; float grow = 1.0 - exp(-t * 2.3); vec3 p = uAt[b] + position * grow * 31.0 - vec3(0.0, t * t * 3.2, 0.0);
        if (t < 0.0) { p = uAt[b] + vec3(0.0, t * 46.0 - aSeed * 5.0, 0.0); } vA = t < 0.0 ? (aSeed < 0.2 ? 0.9 : 0.0) : clamp(1.0 - t / 2.3, 0.0, 1.0) * (0.6 + 0.4 * sin(t * 24.0 + aSeed * 40.0)); vC = uTint[b];
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(2300.0 / -v.z, 2.5, 16.0); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vA < 0.01) discard; gl_FragColor = vec4(vC * vA * (smoothstep(0.5, 0.0, d) + smoothstep(0.16, 0.0, d)) * 2.0, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const points = new Points(g, mat); points.frustumCulled = false; points.visible = false;
  let left = 0, next = 0, turn = 0;
  return {
    points,
    celebrate(seconds) { left = seconds; next = 0; points.visible = true; },
    update(_time, dt) {
      if (!points.visible) return; left -= dt; next -= dt;
      for (let b = 0; b < BURSTS; b++) uniforms.uAge.value[b] += dt;
      if (left > 0 && next <= 0) {
        const b = turn++ % BURSTS, a = turn * 2.4, c = colors[turn % colors.length]; next = 0.26 + (turn % 3) * 0.16;
        uniforms.uAge.value[b] = -0.9; uniforms.uAt.value.set([8 + Math.cos(a) * 70, 62 + (turn % 4) * 9, -36 + Math.sin(a) * 34], b * 3); uniforms.uTint.value.set([c.r, c.g, c.b], b * 3);
      }
      if (left < -3) points.visible = false;
    },
  };
}
