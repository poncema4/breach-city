import { AdditiveBlending, Color, DoubleSide, Matrix4, ShaderMaterial, Vector3, Vector4, type IUniform, type Texture } from 'three';

/**
 * The cutaway lights itself. Each floor has up to four lamps that are worked out per pixel, corners darken the way they do in a
 * real model box, and one museum key light casts shadows. No scene lights are added, so opening a building never forces the city
 * to rebuild its shaders.
 */
export const LAMPS_PER_FLOOR = 4;
/** What the shader knows about each room, eight numbers-of-four per row: walls, height and light, four lamps, place in the building. */
export const ROOM_ROW = 8;
export type Uniforms = Record<string, IUniform>;

export function createUniforms(screens: Texture, art: Texture, sky: Texture, white: Texture): Uniforms {
  return {
    uPose: { value: null }, uScreens: { value: screens }, uArt: { value: art }, uSky: { value: sky }, uRoom: { value: white },
    uRooms: { value: null }, uMean: { value: 0 },
    uLampColor: { value: new Color(1, 0.77, 0.53) }, uTime: { value: 0 }, uPlace: { value: new Vector4(0, 0, 0, 1) },
    uThreat: { value: 0 }, uDark: { value: 0 }, uCold: { value: 0 }, uDamage: { value: 0 }, uOpen: { value: 0 },
    uKeyDir: { value: new Vector3() }, uKeyMat: { value: new Matrix4() }, uShadow: { value: null }, uShadowOn: { value: 0 },
  };
}

const POSE = /* glsl */ `
  uniform highp sampler2D uPose;
  attribute vec4 aCol; attribute vec4 aData;
  mat4 poseOf(float part, out vec4 more) {
    int y = int(part + 0.5); vec4 a = texelFetch(uPose, ivec2(0, y), 0), b = texelFetch(uPose, ivec2(1, y), 0), c = texelFetch(uPose, ivec2(2, y), 0); more = texelFetch(uPose, ivec2(3, y), 0);
    return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }`;

const f1 = (n: number) => n.toFixed(4);

const COMMON = /* glsl */ `
  uniform highp sampler2D uRooms; uniform vec3 uLampColor, uKeyDir; uniform vec4 uPlace; uniform float uTime, uThreat, uDark, uCold, uDamage, uOpen, uMean;
  #define uCam ((cameraPosition - uPlace.xyz) * uPlace.w) // the eye, in dollhouse units
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

/** Samples spread evenly over a disc, written out one by one because the driver dislikes shadow lookups in a loop. */
const taps = (n: number) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n) * 0.006, t = i * 2.39996; return `s += ${f1(1 / n)} * texture(uShadow, vec3(q.xy + vec2(${(Math.cos(t) * r).toFixed(6)}, ${(Math.sin(t) * r).toFixed(6)}), q.z - 0.0022));`; }).join('\n        ');

export function solidMaterial(u: Uniforms, quality: 'high' | 'medium' | 'low'): ShaderMaterial {
  return new ShaderMaterial({
    name: 'interior', uniforms: u, side: DoubleSide, defines: { KEY: quality === 'low' ? 0 : 1 },
    vertexShader: POSE + /* glsl */ `
      uniform mat4 uKeyMat; uniform vec4 uPlace;
      varying vec3 vP, vO, vN; centroid varying vec3 vEdge; varying vec4 vCol, vMore; varying vec3 vKey; varying vec2 vUv; flat varying vec3 vInfo; flat varying float vPart;
      void main() {
        mat4 m = poseOf(aData.x, vMore); vec4 p = m * vec4(position, 1.0);
        vP = p.xyz; vO = position; vN = vEdge = mat3(m) * normal; vCol = aCol; vInfo = aData.yzw; vPart = aData.x; vUv = uv;
        vKey = (uKeyMat * p).xyz;
        vec4 seen = modelViewMatrix * p; // a picture, a label or a screen lies on something: it is drawn a hair closer, so the two never fight
        if ((aData.y > 5.5 && aData.y < 7.5) || (aData.y > 9.5 && aData.y < 10.5)) seen.xyz *= 1.0 - min(0.02, (0.003 / uPlace.w + length(seen.xyz) * 0.00005) / max(length(seen.xyz), 0.01));
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: COMMON + /* glsl */ `
      uniform sampler2D uScreens, uArt, uSky, uRoom; uniform highp sampler2DShadow uShadow; uniform float uShadowOn;
      varying vec3 vP, vO, vN; centroid varying vec3 vEdge; varying vec4 vCol, vMore; varying vec3 vKey; varying vec2 vUv; flat varying vec3 vInfo; flat varying float vPart;
      float sieve(vec2 p) { ivec2 q = ivec2(p) & 3; int a = q.x ^ q.y, b = q.y; return (float(((a & 1) << 3) | ((b & 1) << 2) | (a & 2) | ((b & 2) >> 1)) + 0.5) / 16.0; } // an even dot screen for fading
      float keyShade(vec3 n) {
        #if KEY == 1
        if (uShadowOn < 0.5) return 1.0;
        vec3 q = vKey; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
        float s = 0.0; // the same samples in every pixel: turning them at random made the edges of shadows crawl
        ${taps(quality === 'high' ? 14 : 9)}
        return s;
        #else
        return 0.75;
        #endif
      }
      vec3 around(vec3 r, float lamp, vec3 warm) { // what shiny things reflect: a dark room, a warm ceiling, the evening outside
        vec3 c = mix(vec3(0.035, 0.028, 0.022), vec3(0.2, 0.15, 0.1), smoothstep(-0.5, 0.6, r.y));
        c += warm * lamp * (smoothstep(0.55, 0.92, r.y) * 1.5 + smoothstep(0.1, 0.5, r.y) * 0.22);
        c += vec3(0.42, 0.4, 0.5) * smoothstep(0.35, 0.95, r.z) * smoothstep(-0.25, 0.3, r.y) * 0.7;
        return c;
      }
      // Fine lines are filtered by the size of a pixel: as wide as they should be up close, a soft tone far away. w is that size along each axis,
      // taken from the plain position, because it jumps wherever a pattern starts again and that would tear the lines.
      float seam(vec2 edge, float hw, vec2 w) { vec2 q = max(w, vec2(1e-4)), c = (1.0 - smoothstep(vec2(hw) - q * 0.6, vec2(hw) + q * 0.6, edge)) * min(vec2(1.0), 2.0 * hw / q); return 1.0 - max(c.x, c.y); }
      float calm(float size, vec2 w) { return 1.0 - smoothstep(size * 0.22, size * 0.7, max(w.x, w.y)); } // 1 while a detail of this size can be seen
      vec2 planks(vec2 p, vec2 size, vec2 w) { float row = floor(p.y / size.y); p.x += h21(vec2(row, 3.7)) * size.x; vec2 c = vec2(floor(p.x / size.x), row), e = (0.5 - abs(fract(p / size) - 0.5)) * size; return vec2(mix(0.5, h21(c + 1.3), calm(size.y, w)), seam(e, 0.006, w)); }
      void main() {
        if (vMore.z > 0.001 && vMore.z > sieve(gl_FragCoord.xy)) discard;
        int k = int(vInfo.x + 0.5); float e = vInfo.y; int fl = int(vInfo.z + 0.5); bool room = vInfo.z > -0.5;
        vec3 N = normalize(vEdge), V = normalize(uCam - vP), turn3 = fwidth(vN) / max(length(vEdge), 1e-4); if (!gl_FrontFacing) N = -N;
        float bend = smoothstep(0.12, 0.5, length(turn3)); // how much of a curve one pixel has to show: a key far away must not glitter, and a narrow edge must not break into dashes. At the rim of a thing vEdge stays inside it, where vN would shoot past
        N = normalize(mix(N, V, bend * 0.75));
        vec3 base = vCol.rgb; float rough = 0.75, metal = 0.0, gloss = 0.035; vec3 glow = vec3(0.0); float ao = vCol.a;
        vec4 box = vec4(-1.0, 1.0, -1.0, 1.0), tall = vec4(0.0, 3.0, uMean, 0.0), rest = vec4(0.1, -1.0, 0.0, 0.0); if (room) { box = texelFetch(uRooms, ivec2(0, fl), 0); tall = texelFetch(uRooms, ivec2(1, fl), 0); rest = texelFetch(uRooms, ivec2(6, fl), 0); }
        float level = tall.z;
        float dead = clamp(uDark + tall.w, 0.0, 1.0);
        float reach = rest.x, creep = uThreat * smoothstep(reach * 0.75, reach * 0.75 + 0.3, uThreat * 1.05);

        if (k == 1) { // wood
          vec2 g = e < 0.5 ? vec2(vO.x * 1.3, (vO.y + vO.z) * 15.0) : vec2(vO.y * 1.3, (vO.x + vO.z) * 15.0);
          vec3 d = fwidth(vO); vec2 w = vec2(max(d.x, max(d.y, d.z))); float n = mix(0.5, noise(g + vPart * 3.1) * 0.6 + noise(g * vec2(2.0, 3.1)) * 0.4, calm(0.07, w)); base *= 0.8 + n * 0.38; rough = 0.5; gloss = 0.05;
        } else if (k == 2) { rough = 0.26; metal = 1.0; }
        else if (k == 3) { rough = 0.42; metal = 0.55; gloss = 0.08; }
        else if (k == 4) { rough = 0.2; gloss = 0.06; }
        else if (k == 7) { base *= texture2D(uArt, vUv).rgb; if (e > 0.0) glow = base * e * level * mix(vec3(1.0), mix(vec3(1.4, 0.3, 0.16), vec3(0.4, 0.6, 0.9), uCold), max(creep * 0.8, uCold)); }
        else if (k == 8) { // floors: 0 boards, 1 herringbone, 2 checker, 3 large tiles
          vec2 p = vP.xz, w = fwidth(p); float wide = max(w.x, w.y);
          if (e < 0.5) { vec2 q = planks(p, vec2(2.3, 0.3), w); float n = mix(0.5, noise(vec2(p.x * 2.0, p.y * 26.0) + q.x * 40.0), calm(0.08, w)); base *= (0.74 + q.x * 0.34 + n * 0.14) * mix(0.45, 1.0, q.y); rough = 0.36; gloss = 0.05; }
          else if (e < 1.5) { float s = 0.62; vec2 c = floor(p / s), f = p - c * s; bool odd = mod(c.x + c.y, 2.0) > 0.5; if (odd) { f = f.yx; } vec2 u = odd ? w.yx : w; float row = floor(f.y / (s / 4.0)); vec2 g = vec2(f.x, f.y - row * s / 4.0), ed = min(g, vec2(s, s / 4.0) - g); float t = mix(0.5, h21(c * 7.3 + row + 1.3), calm(s / 4.0, w)); base *= (0.72 + t * 0.38) * mix(0.5, 1.0, seam(ed, 0.006, u)) * mix(0.94, odd ? 1.0 : 0.88, calm(s, w)); rough = 0.34; gloss = 0.05; }
          else if (e < 2.5) { vec2 c = p / 0.62, f = 0.5 - abs(fract(c) - 0.5), v = w / 0.62; vec2 tri = (abs(fract((c - 0.5 * v) / 2.0) - 0.5) - abs(fract((c + 0.5 * v) / 2.0) - 0.5)) * 2.0 / max(v, vec2(1e-3)); float ch = 0.5 - 0.5 * clamp(tri.x, -1.0, 1.0) * clamp(tri.y, -1.0, 1.0); base = mix(base, vec3(0.055, 0.115, 0.125), ch); base *= (0.98 + (h21(floor(c)) - 0.5) * 0.12 * calm(0.62, w)) * mix(0.55, 1.0, seam(f * 0.62, 0.008, w)); rough = 0.2; gloss = 0.05; }
          else if (e > 3.5) {
            if (e < 4.5) { vec2 q = p / 0.17; q = vec2(q.x + q.y, q.x - q.y); vec2 f = fract(q) - 0.5; float odd = mod(floor(q.x) + floor(q.y), 2.0); float bar = odd > 0.5 ? max(abs(f.x) * 1.0, abs(f.y) * 3.4) : max(abs(f.x) * 3.4, abs(f.y)); vec2 g = 0.5 - abs(fract(p / 1.4) - 0.5); base *= (0.99 + calm(0.07, w) * 0.36 * (0.75 - smoothstep(0.28, 0.46, bar))) * mix(0.5, 1.0, seam(g * 1.4, 0.009, w)); rough = 0.4; metal = 0.35; gloss = 0.08; }
            else { vec2 q = p / vec2(0.95, 0.72); q.x += h21(vec2(floor(q.y), 9.0)); vec2 f = 0.5 - abs(fract(q) - 0.5); base *= (0.74 + mix(0.5, h21(floor(q)), calm(0.72, w)) * 0.36 + (noise(p * 6.0) - 0.5) * 0.2 * calm(0.17, w)) * mix(0.42, 1.0, seam(f * vec2(0.95, 0.72), 0.014, w)); rough = 0.6; gloss = 0.03; }
          }
          else { vec2 c = p / 1.05, f = 0.5 - abs(fract(c) - 0.5); base *= (0.84 + mix(0.5, h21(floor(c)), calm(1.05, w)) * 0.2 + noise(p * 5.0) * 0.08 * calm(0.2, w)) * mix(0.55, 1.0, seam(f * 1.05, 0.009, w)); rough = 0.3; gloss = 0.05; }
        } else if (k == 9) { // 0 plaster, 1 stripes, 2 small diamonds, 3 brick, 4 cut stone, 5 riveted plate, 6 upright boards, 7 corrugated, 8 stretched canvas
          float h = abs(N.x) > 0.5 ? vP.z : vP.x; vec2 p = vec2(h, vP.y); float w = max(fwidth(p.x), fwidth(p.y)), far = 1.0 - smoothstep(0.02, 0.09, w);
          if (e < 0.5) base *= 0.95 + noise(p * 2.3) * 0.09;
          else if (e < 1.5) base *= 1.0 - far * 0.1 * smoothstep(0.5 - w * 4.0, 0.5 + w * 4.0, abs(fract(p.x * 2.2) - 0.5) * 2.0);
          else if (e < 2.5) { vec2 q = p * 2.6; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = abs(fract(q) - 0.5); base *= 1.0 + far * 0.34 * (1.0 - smoothstep(0.12, 0.17, f.x + f.y)) - far * 0.12 * (1.0 - smoothstep(0.06, 0.1, f.x + f.y)); }
          else if (e > 3.5) {
            if (e < 4.5) { vec2 s = vec2(0.92, 0.42), q = p / s; q.x += mod(floor(q.y), 2.0) * 0.5 + h21(vec2(floor(q.y), 4.0)) * 0.24; vec2 f = 0.5 - abs(fract(q) - 0.5); float m = smoothstep(0.0, 0.03 + w, min(f.x * s.x, f.y * s.y) - 0.008); base *= (0.78 + h21(floor(q)) * 0.3 + (noise(p * 7.0) - 0.5) * 0.18 * far) * mix(0.62, 1.0, m); }
            else if (e < 5.5) { vec2 s = vec2(1.3, 0.95), q = p / s; vec2 f = (0.5 - abs(fract(q) - 0.5)) * s; float d = min(f.x, f.y), m = smoothstep(0.0, 0.014 + w, d - 0.004); vec2 c = vec2(f.x < f.y ? f.x : f.y, f.x < f.y ? p.y : p.x); float rv = length(vec2(c.x - 0.075, (fract(c.y / 0.16) - 0.5) * 0.16)); base *= (0.88 + h21(floor(q)) * 0.16) * mix(0.5, 1.0, m) * (1.0 + far * (0.55 * (1.0 - smoothstep(0.012, 0.022, rv)) - 0.3 * (smoothstep(0.02, 0.026, rv) - smoothstep(0.026, 0.045, rv)))); rough = 0.44; metal = 0.35; gloss = 0.08; }
            else if (e < 6.5) { float q = p.x / 0.24, f = 0.5 - abs(fract(q) - 0.5); base *= (0.86 + h21(vec2(floor(q), 1.7)) * 0.2 + (noise(vec2(p.x * 26.0, p.y * 1.4)) - 0.5) * 0.14 * far) * mix(0.55, 1.0, smoothstep(0.0, 0.05 + w * 4.0, f)); rough = 0.6; }
            else if (e < 7.5) { base *= 1.0 + 0.24 * sin(p.x * 34.0) * (1.0 - smoothstep(0.02, 0.07, w)); rough = 0.5; metal = 0.2; }
            else { float q = p.x / 1.62, f = abs(fract(q) - 0.5) * 2.0; base *= (1.0 - 0.2 * f * f) * mix(0.7, 1.0, smoothstep(0.0, 0.02 + w, (1.0 - f) * 0.8)) * (0.96 + 0.08 * noise(p * 3.0)); }
          }
          else { vec2 s = vec2(0.42, 0.15), q = p / s; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = 0.5 - abs(fract(q) - 0.5); float m = smoothstep(0.0, 0.02 + w, min(f.x * s.x, f.y * s.y) - 0.008); base *= mix(1.0, (0.8 + h21(floor(q)) * 0.36), 1.0) * mix(0.72, 1.0, mix(1.0, m, far)); }
        } else if (k == 10) { float t = texture2D(uRoom, vUv).r; base = mix(vec3(0.016, 0.03, 0.04), vec3(0.93, 0.8, 0.55), t); rough = 0.4; glow = vec3(0.5, 0.4, 0.24) * t * (1.0 - uDark * 0.7); }
        else if (k == 14) { base *= 0.8 + 0.35 * mix(0.5, noise(vO.xy * 9.0), calm(0.11, fwidth(vO.xy))); gloss = 0.04; rough = 0.55; }
        else if (k == 15) { base *= 0.93 + 0.12 * mix(0.5, noise(vO.xy * 38.0), calm(0.027, fwidth(vO.xy))); rough = 0.95; gloss = 0.02; if (e > 0.0) glow = vec3(1.0, 0.5, 0.16) * (exp(-vO.y * 5.5) * 1.15 + exp(-vO.y * 1.6) * 0.14) * (0.88 + 0.12 * sin(uTime * 1.5 + vPart)) * (0.3 + 0.7 * max(level, 0.45 * uDark)) * vMore.x; }

        // --- light from the lamps on this floor
        rough = mix(rough, max(rough, 0.85), bend); vec3 light = vec3(0.0), shine = vec3(0.0); float a = rough * rough, sp = 2.0 / max(a * a, 0.002) - 1.0;
        vec3 warm = mix(mix(uLampColor, vec3(1.0, 0.15, 0.07), creep * 0.7), vec3(0.32, 0.58, 0.95), uCold);
        float corner = 1.0, contact = 1.0;
        if (room) {
          for (int i = 0; i < ${LAMPS_PER_FLOOR}; i++) {
            vec4 q = texelFetch(uRooms, ivec2(2 + i, fl), 0); if (q.w <= 0.0) continue;
            vec3 d = q.xyz - vP; float r2 = dot(d, d); vec3 L = d / sqrt(r2 + 1e-4);
            float nl = clamp((dot(N, L) + 0.3) / 1.3, 0.0, 1.0), at = q.w / (0.72 + r2 * 0.33) * mix(0.42, 1.0, smoothstep(-0.35, 0.45, L.y));
            light += nl * nl * at; shine += pow(max(dot(N, normalize(L + V)), 0.0), sp) * (sp + 2.0) * 0.125 * at * nl;
          }
          float y0 = tall.x, y1 = tall.x + tall.y;
          corner *= 1.0 - 0.42 * exp(-max(vP.z - box.z, 0.0) * 2.4) * (1.0 - abs(N.z));
          corner *= 1.0 - 0.42 * exp(-max(vP.x - box.x, 0.0) * 2.2) * (1.0 - abs(N.x)) - 0.42 * exp(-max(box.y - vP.x, 0.0) * 2.2) * (1.0 - abs(N.x));
          corner *= 1.0 - 0.38 * exp(-max(vP.y - y0, 0.0) * 3.2) * (1.0 - abs(N.y)) - 0.44 * exp(-max(y1 - vP.y, 0.0) * 2.6) * (1.0 - abs(N.y));
          if (k == 8 || (k == 7 && N.y > 0.9 && vP.y < y0 + 0.1)) {
            vec2 c = vec2((vP.x - box.x) / (box.y - box.x), clamp((vP.z - box.z) / (box.w - box.z), 0.02, 0.98));
            if (c.x > 0.0 && c.x < 1.0 && rest.y > -0.5) contact = texture2D(uRoom, vec2(c.x, 1.0 - (rest.y + c.y) * ${f1(96 / 576)})).r;
          }
        }
        light *= warm * 1.42 * level; shine *= warm * 1.2 * level;
        float open = room ? smoothstep(box.z, box.w + 0.6, vP.z) : 1.0;
        vec3 bounce = warm * level * mix(0.34, 0.2, N.y * 0.5 + 0.5) * vec3(1.0, 0.92, 0.84) * (room ? 1.0 : 0.3);
        vec3 fill = mix(vec3(0.05, 0.052, 0.07), vec3(0.15, 0.17, 0.25), open) * (0.75 + 0.25 * N.y) * mix(1.0, 0.55, uDark);
        vec3 key = vec3(0.0); float kl = clamp(dot(N, uKeyDir), 0.0, 1.0);
        if (kl > 0.0) { float sh = room ? keyShade(N) * mix(1.0, smoothstep(0.05, 0.4, tall.x + tall.y - vP.y), smoothstep(0.0, 0.5, box.w - vP.z)) : 1.0; // no light creeps in under the ceiling, and the cut face itself stands in the open
          key = mix(room ? vec3(1.0, 0.93, 0.85) : vec3(0.72, 0.72, 0.78), vec3(0.4, 0.52, 0.72), max(uCold, uDark * 0.8)) * kl * sh * mix(1.0, 0.36, uDark); shine += key * pow(max(dot(N, normalize(uKeyDir + V)), 0.0), sp) * (sp + 2.0) * 0.1; }
        // Trouble arrives from below, floor by floor.
        vec3 red = vec3(1.0, 0.09, 0.035) * creep * (0.55 + 0.45 * sin(uTime * 1.7 + float(fl) * 0.9)) * (1.0 - uDark) * (0.35 + 0.65 * max(0.0, -N.y * 0.5 + 0.5)) * 0.9;
        float occ = ao * corner;
        vec3 diff = base * (1.0 - metal) * ((light * mix(0.62, 1.0, occ) + bounce * occ + fill * occ + red * occ) * contact + key * mix(0.75, 1.0, ao) * mix(0.6, 1.0, contact));
        vec3 F0 = mix(vec3(gloss), base, metal); float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
        vec3 spec = F0 * shine * (metal > 0.5 ? 1.0 : 1.4) + mix(F0, vec3(1.0), fr * (1.0 - rough) * 0.5 * (1.0 - bend)) * mix(around(reflect(-V, N), level, warm), vec3(0.1, 0.085, 0.075) + warm * level * 0.3, bend * 0.85) * mix(0.35, 1.0, metal) * (1.0 - rough * 0.6) * occ * contact * (metal > 0.5 ? 1.5 : 1.0) * mix(1.0, 0.4, uDark);
        vec3 col = diff + spec + glow;

        if (k == 5) { // lamp glass
          float on = (room ? level : level * vMore.x); vec3 lampCol = mix(vCol.rgb, mix(vec3(1.0, 0.2, 0.1), vec3(0.45, 0.72, 1.0), uCold), max(creep * 0.8, uCold)); col = col * 0.5 + lampCol * e * on * (0.62 + 0.5 * max(dot(N, V), 0.0));
        } else if (k == 6) { // screens
          float id = h21(vec2(vPart, floor(vUv.x * 3.0) + floor(vUv.y * 4.0) * 3.0)); vec2 q = vUv, cell = vec2(1.0 / 3.012, 0.25), in3 = fract(vUv * vec2(3.012, 4.0));
          float lock = step(id * 0.6 + 0.2, dead), alarm = step(0.62, id) * step(0.45, creep) * step(0.35, fract(uTime * 0.23 + id));
          if (lock > 0.5) q = vec2((1.0 + in3.x) * cell.x, in3.y * cell.y); else if (alarm > 0.5) q = vec2((2.0 + in3.x) * cell.x, in3.y * cell.y);
          vec3 s = texture2D(uScreens, q).rgb; float fl2 = 0.95 + 0.05 * sin(uTime * (5.0 + id * 6.0) + id * 40.0), scan = 0.96 + 0.04 * sin(vP.y * 90.0 - uTime * 3.0);
          float on = mix(smoothstep(0.1, 0.7, level + dead), 1.0, dead); s = mix(s, vec3(dot(s, vec3(0.33))) * vec3(0.6, 0.8, 1.1), uCold * 0.75);
          col = vec3(0.012, 0.016, 0.02) + s * (0.92 + 0.2 * e) * fl2 * scan * on * mix(1.0, 0.85 + 0.25 * sin(uTime * 1.4 + id * 9.0), lock) + spec * 0.5;
        } else if (k == 11) { float on = 1.0 - dead; vec3 c = mix(vCol.rgb, vec3(1.0, 0.12, 0.05), creep * 0.9); col = col * 0.3 + c * e * on * (0.7 + 0.3 * sin(uTime * (1.6 + fract(vPart * 0.37) * 2.4) + vPart)); }
        else if (k == 12) { // evening behind the windows
          vec3 s = texture2D(uSky, vUv).rgb; col = mix(s * 0.95, s * vec3(0.5, 0.56, 0.68), uDark) + spec * 0.35;
        } else if (k == 13) { // windows in the front, warm until it opens
          vec2 f = fract(vUv * vec2(1.0, 1.0)); vec3 c = mix(vec3(1.0, 0.44, 0.13), vec3(1.0, 0.64, 0.28), h21(vec2(vPart, e))) * (0.45 + 0.55 * f.y) * (1.15 + 0.5 * h21(vec2(e, 4.0)));
          c = mix(c, vec3(1.0, 0.14, 0.05), uThreat * step(e / 16.0, uThreat)); c = mix(c, vec3(0.2, 0.34, 0.5), uCold); col = mix(vec3(0.03, 0.045, 0.06) + spec, c, (1.0 - uDark) * 0.3 * step(0.22, h21(vec2(e, 9.0))));
        }
        col *= 1.0 - vMore.w * (k == 5 || k == 6 || k == 11 ? 1.5 : 0.8);
        if (vMore.y > 0.001) { float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.2); col = col * (1.0 + vMore.y * 0.1) + vec3(1.0, 0.66, 0.28) * vMore.y * (rim * 0.55 + 0.03) * (1.0 - 0.8 * clamp(dot(col, vec3(0.4)), 0.0, 1.0)); }
        col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.72, 0.9, 1.18), uCold * 0.5);
        gl_FragColor = vec4(min(col, vec3(k == 5 ? 2.2 : 1.7)), 1.0); // beside a very bright spot no edge can be smoothed
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Glass: nearly clear, brighter at the edge. */
export function glassMaterial(u: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    name: 'interior-glass', uniforms: u, transparent: true, depthWrite: false,
    vertexShader: POSE + 'varying vec3 vP, vN; varying vec4 vCol; void main() { vec4 more; mat4 m = poseOf(aData.x, more); vec4 p = m * vec4(position, 1.0); vP = p.xyz; vN = mat3(m) * normal; vCol = aCol; gl_Position = projectionMatrix * modelViewMatrix * p; }',
    fragmentShader: COMMON + /* glsl */ `
      varying vec3 vP, vN; varying vec4 vCol;
      void main() {
        vec3 N = normalize(vN), V = normalize(uCam - vP), R = reflect(-V, N); float f = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.6), lv = uMean;
        float streak = (1.0 - smoothstep(0.0, 0.1, abs(N.x + 0.52))) * 0.42 + (1.0 - smoothstep(0.0, 0.05, abs(N.x - 0.7))) * 0.2 + smoothstep(0.86, 0.97, R.y) * 0.5;
        vec3 c = vCol.rgb * (0.16 + lv * 0.34) + vec3(1.0, 0.86, 0.66) * streak * lv;
        gl_FragColor = vec4(c, clamp(0.05 + f * 0.5 + streak * 0.7, 0.0, 0.8));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Soft light in the air: halos round the lamps, the brass glow of things an attacker wants, dust, light on the ground. */
export function glowMaterial(u: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    name: 'interior-glow', uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: POSE + /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec4 vCol, vMore; flat varying vec3 vInfo;
      void main() {
        mat4 m = poseOf(aData.x, vMore); vCol = aCol; vInfo = aData.yzw; vUv = uv; vec4 p;
        if (aData.y < 1.5) { // turns to face the camera; the corner is in the normal, the size in aCol.a
          p = modelViewMatrix * m * vec4(position, 1.0); float s = length(modelViewMatrix[0].xyz);
          if (aData.y > 0.5) p.xyz += (modelViewMatrix * vec4(sin(uTime * 0.13 + aData.z * 7.0) * 0.5, sin(uTime * 0.09 + aData.z * 13.0) * 0.4, cos(uTime * 0.11 + aData.z * 5.0) * 0.4, 0.0)).xyz;
          p.xy += (uv - 0.5) * 2.0 * aCol.a * s * mix(1.0, length(vec3(m[0])), 0.999);
        } else p = modelViewMatrix * m * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: COMMON + /* glsl */ `
      varying vec2 vUv; varying vec4 vCol, vMore; flat varying vec3 vInfo;
      void main() {
        float d = length(vUv - 0.5) * 2.0, k = vInfo.x, lv = vInfo.z > -0.5 ? texelFetch(uRooms, ivec2(1, int(vInfo.z + 0.5)), 0).z : uMean; vec3 c = vCol.rgb; float a;
        if (k < 0.5) { a = pow(max(0.0, 1.0 - d), 2.4) * vInfo.y * lv; c = mix(mix(c, vec3(1.0, 0.16, 0.06), uThreat * 0.7), vec3(0.35, 0.6, 1.0), uCold); }
        else if (k < 1.5) { float r = max(0.0, 1.0 - d); a = r * r * 0.05 * lv * (0.5 + 0.5 * sin(uTime * 0.7 + vInfo.y * 31.0)); }
        else if (k < 2.5) { a = pow(max(0.0, 1.0 - d), 1.8) * 0.34 * lv * uOpen; c = mix(mix(c, vec3(1.0, 0.1, 0.04), uThreat * 0.8), vec3(0.2, 0.4, 0.75), uCold); }
        else if (k < 3.5) { a = pow(max(0.0, 1.0 - d), 1.7) * vInfo.y * vMore.x * (0.85 + 0.15 * sin(uTime * 1.5 + vCol.a * 9.0)) * (1.0 - uDark * 0.8); }
        else { float ring = (1.0 - smoothstep(0.0, 0.09, abs(d - 0.84))) + (1.0 - smoothstep(0.2, 0.9, d)) * 0.16; a = ring * vMore.y; }
        gl_FragColor = vec4(c * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Depth only, seen from the key light. */
export function depthMaterial(u: Uniforms): ShaderMaterial {
  return new ShaderMaterial({ name: 'interior-depth', uniforms: { uPose: u.uPose }, side: DoubleSide, colorWrite: false, vertexShader: POSE + 'void main() { vec4 more; gl_Position = projectionMatrix * modelViewMatrix * poseOf(aData.x, more) * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
}
