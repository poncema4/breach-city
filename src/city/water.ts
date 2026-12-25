import { Color, PlaneGeometry, type ShaderMaterial } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WATER_Y } from './layout';

/** A real mirror of the city, broken up by moving ripples and smeared downward the way lights are on night water. */
export function createWater(size: number, swap: (mirror: boolean) => void): { mesh: Reflector; tick(time: number): void; every: number; /** Less haze from far away. */ clear: { value: number } } {
  const mesh = new Reflector(new PlaneGeometry(1800, 1800), {
    textureWidth: size, textureHeight: Math.round(size * 0.6), clipBias: 0.02, multisample: 0,
    shader: {
      name: 'HarborWater',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uMirror: { value: 1 }, uClear: { value: 1 }, uDeep: { value: new Color('#06131d') } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vPos;
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uMirror, uClear; uniform vec3 uDeep; varying vec4 vUv; varying vec3 vPos;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float wave(vec2 p){ float t = uTime;
          return n(p*0.16 + vec2(t*0.11, t*0.07)) * 1.1 + n(p*0.42 + vec2(-t*0.22, t*0.16)) * 0.55 + n(p*1.3 + vec2(t*0.34, -t*0.3)) * 0.3 + n(p*2.9 + vec2(-t*0.6, t*0.5)) * 0.09; }
        void main(){
          float dist = length(cameraPosition - vPos), e = 0.25;
          float w0 = wave(vPos.xz), wx = wave(vPos.xz + vec2(e, 0.0)), wz = wave(vPos.xz + vec2(0.0, e));
          float calm = 1.0 / (1.0 + dist * 0.006);
          vec3 nrm = normalize(vec3((w0 - wx) * 0.42 * calm, e, (w0 - wz) * 0.42 * calm));
          vec3 view = normalize(cameraPosition - vPos);
          float fres = 0.06 + 0.94 * pow(1.0 - clamp(dot(view, nrm), 0.0, 1.0), 4.0);
          float close = smoothstep(260.0, 60.0, dist); // near water smears light into long soft streaks instead of breaking it into bits
          vec2 uv = vUv.xy / vUv.w + nrm.xz * mix(vec2(0.035, 0.075), vec2(0.012, 0.05), close);
          vec3 dir = reflect(-view, nrm); float west = pow(max(dot(normalize(dir.xz + 1e-5), normalize(vec2(-0.62, -0.78))) * 0.5 + 0.5, 0.0), 7.0);
          vec3 r = mix(mix(vec3(0.075, 0.13, 0.185), vec3(0.46, 0.21, 0.19), west), vec3(0.028, 0.075, 0.13), smoothstep(0.02, 0.42, dir.y)); float sum = 0.0;
          if (uMirror > 0.5) { r = vec3(0.0);
          for (int k = 0; k < 6; k++) { float o = float(k); float wt = 1.0 - o * 0.13; r += min(texture2D(tDiffuse, uv + vec2(nrm.x * 0.02 * o, (0.004 + abs(nrm.z) * 0.02 + close * 0.009) * o)).rgb, vec3(3.0)) * wt; sum += wt; }
          r /= sum; }
          vec3 c = mix(uDeep, r, clamp(fres * 1.2 + 0.24, 0.0, 0.92));
          c += vec3(0.32, 0.17, 0.1) * pow(max(dot(reflect(-view, nrm), normalize(vec3(-0.62, 0.16, -0.78))), 0.0), 40.0) * 0.6;
          float fog = 1.0 - exp(-pow(dist * uClear * 0.00165, 2.0));
          c = mix(c, vec3(0.075, 0.105, 0.14), fog);
          gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>

        }`,
    },
  });
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = WATER_Y;
  const u = (mesh.material as ShaderMaterial).uniforms;
  // The mirror is a second drawing of the whole city, so slower devices refresh it less often, or not at all.
  const mirror = mesh.onBeforeRender; let n = 0;
  const water = { mesh, every: 1, clear: u.uClear, tick(time: number) { u.uTime.value = time; u.uMirror.value = water.every ? 1 : 0; n++; } };
  mesh.onBeforeRender = (...args) => { if (!water.every || n % water.every) return; swap(true); mirror.apply(mesh, args); swap(false); };
  return water;
}
