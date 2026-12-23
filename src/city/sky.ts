import { BackSide, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry } from 'three';
import { rng } from './rng';

export const HAZE = new Color('#53626f');

/** Twenty minutes after sunset: a warm band low in the west, deep blue overhead. */
export function createSky(): Group {
  const group = new Group();
  const dome = new Mesh(new SphereGeometry(900, 48, 32), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return n(p)*0.5 + n(p*2.1)*0.27 + n(p*4.3)*0.14 + n(p*8.7)*0.07; }
      void main(){
        vec3 d = normalize(vDir); float y = max(d.y, 0.0);
        float west = pow(max(dot(normalize(d.xz + 1e-5), normalize(vec2(-0.62, -0.78))) * 0.5 + 0.5, 0.0), 7.0);
        vec3 zenith = vec3(0.010, 0.026, 0.060), mid = vec3(0.045, 0.105, 0.175);
        vec3 low = mix(vec3(0.075, 0.135, 0.19), vec3(0.98, 0.36, 0.155), west);
        vec3 band = mix(vec3(0.075, 0.13, 0.185), vec3(0.50, 0.215, 0.20), west);
        vec3 c = mix(low, band, smoothstep(0.0, 0.10, y));
        c = mix(c, mid, smoothstep(0.06, 0.30, y)); c = mix(c, zenith, smoothstep(0.25, 0.85, y));
        float cl = fbm(vec2(d.x * 3.4 + d.z * 1.7, y * 15.0 + d.z * 0.8)); cl = smoothstep(0.47, 0.72, cl) * smoothstep(0.02, 0.09, y) * (1.0 - smoothstep(0.2, 0.42, y));
        c = mix(c, mix(vec3(0.05, 0.075, 0.11), vec3(0.62, 0.19, 0.12), west * (1.0 - smoothstep(0.05, 0.2, y))), cl * 0.75);
        vec2 sp = vec2(atan(d.x, d.z) * 90.0, d.y * 120.0); float s = step(0.9965, h(floor(sp))) * smoothstep(0.35, 0.05, length(fract(sp) - 0.5));
        c += s * smoothstep(0.2, 0.55, y) * 0.55;
        gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>

      }`,
  }));
  group.add(dome);

  // Hills across the bay, with a few lit houses.
  const r = rng(5);
  for (const [radius, height, color, seed] of [[560, 46, '#2c3b4a', 1.7], [430, 26, '#1c2a37', 4.2]] as const) {
    const pos: number[] = [], N = 180;
    const top = (k: number) => { const a = (k / N) * Math.PI * 2; return height * (0.45 + 0.3 * Math.sin(a * 5 + seed) + 0.18 * Math.sin(a * 13 + seed * 3) + 0.1 * Math.sin(a * 29 + seed)); };
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, b = ((k + 1) / N) * Math.PI * 2, A = [Math.sin(a) * radius, Math.cos(a) * radius], B = [Math.sin(b) * radius, Math.cos(b) * radius];
      const ya = Math.max(2, top(k)), yb = Math.max(2, top((k + 1) % N));
      pos.push(A[0], -5, A[1], B[0], -5, B[1], B[0], yb, B[1], A[0], -5, A[1], B[0], yb, B[1], A[0], ya, A[1]);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    group.add(new Mesh(g, new MeshBasicMaterial({ color, side: 2, fog: false })));
  }
  const lights: number[] = [];
  for (let k = 0; k < 260; k++) {
    const a = r() * Math.PI * 2, y = 0.5 + r() * r() * 9, R = 424, s = 0.35 + r() * 0.5, t = [Math.cos(a), -Math.sin(a)], c = [Math.sin(a) * R, Math.cos(a) * R];
    const P = (u: number, v: number) => [c[0] + t[0] * u * s, y + v * s, c[1] + t[1] * u * s];
    lights.push(...P(-1, -1), ...P(1, -1), ...P(1, 1), ...P(-1, -1), ...P(1, 1), ...P(-1, 1));
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(lights, 3));
  group.add(new Mesh(g, new MeshBasicMaterial({ color: new Color(1.5, 0.95, 0.5), side: 2, fog: false })));
  return group;
}
