/** How people are lit and colored. One program for everybody: what a surface is made of comes from the palette, its shading from the sculpt. */

const SKIN = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  void pose(out vec3 p, out vec3 n) {
    #include <skinbase_vertex>
    vec3 objectNormal = normal;
    #include <skinnormal_vertex>
    vec3 transformed = position;
    #include <skinning_vertex>
    p = transformed; n = objectNormal;
  }`;

export const VERTEX = SKIN + /* glsl */ `
  attribute vec4 color; uniform mat4 uPlace, uKeyMat; uniform vec4 uShow; centroid varying vec3 vKey;
  centroid varying vec3 vP, vN, vRest; centroid varying vec2 vUv; centroid varying vec3 vPaint; flat varying int vSlot;
  void main() {
    vec3 p, n; pose(p, n); vec4 q = uPlace * vec4(p, 1.0); vP = q.xyz; vN = mat3(uPlace) * n; vRest = position; vUv = (uv - vec2(0.5, 0.3)) / 0.3; vPaint = color.gba; vSlot = int(color.r * 255.0 / 8.0 + 0.5);
    vKey = (uKeyMat * q).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); if (uShow.z > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

export const DEPTH_VERTEX = SKIN + /* glsl */ `
  void main() { vec3 p, n; pose(p, n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;

export const FRAGMENT = /* glsl */ `
  uniform vec4 uPalette[32], uSecond[32]; uniform vec4 uLamps[4]; uniform vec4 uMood, uShow; uniform vec3 uLampColor, uKeyDir, uEye; uniform float uTime;
  centroid varying vec3 vP, vN, vRest, vKey; centroid varying vec2 vUv; centroid varying vec3 vPaint; flat varying int vSlot;
  uniform highp sampler2DShadow uShadow; uniform float uShadowOn;
  float shade() { // the room's own shadow map: who stands behind a cabinet is in its shadow
    #if SHADE == 1
    vec3 q = vKey; if (uShadowOn < 0.5 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0; float s = 0.0, z = q.z - 0.0034;
    s += texture(uShadow, vec3(q.xy + vec2(0.0016, 0.0006), z)); s += texture(uShadow, vec3(q.xy + vec2(-0.0006, 0.0016), z)); s += texture(uShadow, vec3(q.xy + vec2(-0.0016, -0.0006), z)); s += texture(uShadow, vec3(q.xy + vec2(0.0006, -0.0016), z)); return s * 0.25;
    #else
    return 0.8;
    #endif
  }
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float sieve(vec2 p) { ivec2 q = ivec2(p) & 3; int a = q.x ^ q.y, b = q.y; return (float(((a & 1) << 3) | ((b & 1) << 2) | (a & 2) | ((b & 2) >> 1)) + 0.5) / 16.0; }
  float band(float x, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, abs(fract(x) - 0.5)); }
  void main() {
    if (uShow.x < 0.999 && uShow.x <= sieve(gl_FragCoord.xy)) discard;
    vec4 pal = uPalette[vSlot], sec = uSecond[vSlot]; int kind = int(pal.a + 0.5), pat = int(sec.a + 0.5); vec3 N = normalize(vN + vec3(0.0, 1e-5, 0.0)), V = normalize(uEye - vP), base = pal.rgb; float ao = clamp(vPaint.z, 0.0, 1.0), tint = clamp(vPaint.x, 0.0, 1.0) * 2.0, px = length(fwidth(vUv)) + 1e-5, far = 1.0 - smoothstep(0.0025, 0.009, px);
    float rough = 0.8, metal = 0.0, gloss = 0.035, sheen = 0.0; vec3 glow = vec3(0.0);
    // --- woven, knitted and printed cloth, in meters round and along the garment
    if (pat == 1) base = mix(base, sec.rgb, band(vUv.x / 0.024, 0.07, px / 0.024) * 0.85);                                        // pinstripe
    else if (pat == 2) base = mix(base, sec.rgb, band(vUv.y / 0.044, 0.23, px / 0.044));                                          // sailor stripes
    else if (pat == 3) { vec2 q = vUv / 0.082; float a = band(q.x, 0.24, px / 0.082), b = band(q.y, 0.24, px / 0.082), l = max(band(q.x + 0.5, 0.025, px / 0.082), band(q.y + 0.5, 0.025, px / 0.082)); base = mix(base, sec.rgb, (a + b) * 0.42); base = mix(base, vec3(0.92, 0.84, 0.66), l * 0.45); } // lumberjack check
    else if (pat == 4) { vec2 q = vec2(vUv.x / 0.013, vUv.y / 0.011); q.y += abs(fract(q.x) - 0.5) * 1.1; float k = 0.5 + 0.5 * cos(6.2832 * q.x), r = 0.5 + 0.5 * cos(6.2832 * q.y); base *= mix(0.94, 0.72 + 0.26 * k + 0.12 * r * k, far); N = normalize(N + far * 0.16 * vec3(sin(6.2832 * q.x), 0.0, 0.0)); }  // knitted
    else if (pat == 5) { vec2 q = vUv / 0.030; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - 0.5; base = mix(base, sec.rgb, 1.0 - smoothstep(0.15 - px / 0.03, 0.15 + px / 0.03, length(f))); } // dots
    else if (pat == 6) { vec2 q = vUv / 0.016; float s = mod(floor(q.x), 2.0) * 2.0 - 1.0; base = mix(base, sec.rgb, far * 0.55 * smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(6.2832 * (q.y * 1.2 + fract(q.x) * s)))); base *= 0.92 + 0.16 * noise(vUv * 260.0); } // herringbone tweed
    else if (pat == 7) { base *= 0.90 + 0.22 * noise(vUv * vec2(520.0, 110.0)) * far + 0.10 * noise(vRest.xy * 14.0); base = mix(base, sec.rgb, 0.35 * smoothstep(0.55, 0.95, ao) * smoothstep(0.35, 0.75, noise(vRest.xy * vec2(9.0, 5.0) + vRest.z * 7.0))); } // denim, worn where it is touched
    else if (pat == 8) { vec2 q = vUv / 0.056; base = mix(base, sec.rgb, max(band(q.x, 0.035, px / 0.056), band(q.y, 0.035, px / 0.056)) * 0.8); } // window check
    else if (pat == 9) base *= 1.0 - 0.22 * far * (0.5 + 0.5 * sin(vUv.x * 900.0));                                                 // ribbed
    if (kind == 0) { rough = 0.86; sheen = 0.35; if (pat != 4) base *= 0.955 + 0.09 * noise(vUv * 420.0) * far; base *= 0.96 + 0.08 * noise(vRest.xy * 11.0); }
    else if (kind == 1) { rough = 0.92; gloss = 0.012; base = mix(base, base * vec3(1.10, 0.66, 0.60), vPaint.y * 0.62); }              // skin
    else if (kind == 2 && pat == 10) { rough = 0.8; gloss = 0.02; float c = noise(vRest.xy * 190.0 + vRest.z * 130.0) * 0.6 + noise(vRest.zy * 95.0 + vRest.x * 80.0) * 0.4; base *= 0.62 + 0.95 * c; base = mix(base, sec.rgb, smoothstep(0.55, 0.85, c) * 0.6); N = normalize(N + (c - 0.5) * 0.7 * far * vec3(0.6, 0.8, 0.3)); sheen = 0.25; } // tight curls
    else if (kind == 2) { rough = 0.55; gloss = 0.03; float s = noise(vec2(vUv.x * 330.0 + noise(vUv * 26.0) * 6.0, vUv.y * 12.0)); base *= 0.88 + 0.24 * s; base = mix(base, sec.rgb, 0.45 * smoothstep(0.45, 1.0, noise(vec2(vUv.x * 75.0, vUv.y * 5.0)))); } // hair
    else if (kind == 3) { rough = 0.52; gloss = 0.035; }                                                                             // leather, lacquer
    else if (kind == 4) { rough = 0.30; metal = 1.0; }
    else if (kind == 5) { rough = 0.48; gloss = 0.03; }                                                                            // plastic
    else if (kind == 6) { glow = base * 0.34 + base * pow(max(dot(N, V), 0.0), 6.0) * 0.75; rough = 0.4; }                          // reflective tape answers the viewer
    else if (kind == 7) { // an eye: white, iris, pupil and a spark of light
      float r = length(vUv), w = fwidth(r) + 0.004; vec3 white = vec3(0.93, 0.89, 0.83) * (1.0 - 0.25 * smoothstep(0.35, 0.8, r));
      vec3 iris = base * mix(0.55, 1.75, smoothstep(0.26, -0.36, vUv.y)); iris = mix(iris, base * 0.30, smoothstep(0.36, 0.45, r)); iris = mix(iris, vec3(0.016, 0.011, 0.010), 1.0 - smoothstep(0.255 - w, 0.255 + w, r)); base = mix(iris, white, smoothstep(0.455 - w, 0.455 + w, r)); base *= 0.55 + 0.45 * smoothstep(0.30, 0.02, vUv.y);
      glow = vec3(0.98, 0.94, 0.88) * (1.0 - smoothstep(0.082 - w, 0.082 + w, length(vUv - vec2(-0.115, 0.095)))) * (0.35 + 0.65 * uMood.x); rough = 0.9; gloss = 0.0; ao = 1.0; glow *= tint;
    }
    else if (kind == 8) { rough = 1.0; gloss = 0.0; }                                                                               // dark hollows
    base *= tint;
    // --- the same lamps, bounce and evening light as the rooms
    float level = uMood.x; vec3 warm = mix(mix(uLampColor, vec3(1.0, 0.15, 0.07), uMood.y * 0.7), vec3(0.32, 0.58, 0.95), uMood.w), light = vec3(0.0), shine = vec3(0.0), through = vec3(0.0); float a = rough * rough, sp = 2.0 / max(a * a, 0.002) - 1.0; bool skin = kind == 1;
    for (int i = 0; i < 4; i++) {
      vec4 q = uLamps[i]; if (q.w <= 0.0) continue; vec3 d = q.xyz - vP; float r2 = dot(d, d); vec3 L = d / sqrt(r2 + 1e-4); float at = q.w / (0.72 + r2 * 0.33) * mix(0.42, 1.0, smoothstep(-0.35, 0.45, L.y)), c = dot(N, L), nl = clamp((c + 0.3) / 1.3, 0.0, 1.0);
      light += nl * nl * at; if (skin) through += vec3(1.0, 0.28, 0.13) * at * smoothstep(-0.45, 0.1, c) * (1.0 - smoothstep(0.05, 0.55, c)) * 0.20;
      if (kind == 2 && pat != 10) { vec3 T = normalize(vec3(0.0, 1.0, 0.0) - N * N.y + 1e-3); float th = dot(T, normalize(L + V)); shine += pow(sqrt(max(1.0 - th * th, 0.0)), 38.0) * at * nl * 1.0; } else shine += pow(max(dot(N, normalize(L + V)), 0.0), sp) * (sp + 2.0) * 0.125 * at * nl;
    }
    light = (light + through) * warm * 1.42 * level; shine *= warm * 1.2 * level;
    vec3 bounce = warm * level * mix(0.34, 0.2, N.y * 0.5 + 0.5) * vec3(1.0, 0.92, 0.84), fill = vec3(0.14, 0.155, 0.225) * (0.75 + 0.25 * N.y) * mix(1.0, 0.55, uMood.z), kc = mix(vec3(1.0, 0.93, 0.85), vec3(0.4, 0.52, 0.72), max(uMood.w, uMood.z * 0.8)) * mix(1.0, 0.36, uMood.z);
    float kd = dot(N, uKeyDir), kl = skin ? smoothstep(-0.22, 1.0, kd) : clamp(kd, 0.0, 1.0); float sh = shade(); vec3 key = kc * kl * 0.72 * sh; if (skin) key += sh * kc * vec3(0.30, 0.07, 0.03) * smoothstep(-0.35, 0.05, kd) * (1.0 - smoothstep(0.05, 0.6, kd)); shine += key * pow(max(dot(N, normalize(uKeyDir + V)), 0.0), sp) * (sp + 2.0) * 0.09;
    vec3 red = vec3(1.0, 0.09, 0.035) * uMood.y * (0.55 + 0.45 * sin(uTime * 1.7)) * (1.0 - uMood.z) * (0.35 + 0.65 * max(0.0, -N.y * 0.5 + 0.5)) * 0.9;
    vec3 occ = pow(vec3(ao), skin ? vec3(0.62, 0.95, 1.05) : vec3(1.0)); // in the folds of a face the shade is warm
    vec3 col = base * (1.0 - metal) * (light * mix(vec3(0.5), vec3(1.0), occ) + (bounce + fill + red) * occ + key * mix(vec3(0.6), vec3(1.0), occ));
    float fr = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 4.0); vec3 F0 = mix(vec3(gloss), base, metal), R = reflect(-V, N), env = mix(vec3(0.05, 0.04, 0.032), vec3(0.24, 0.18, 0.12), smoothstep(-0.5, 0.6, R.y)) + warm * level * smoothstep(0.5, 0.92, R.y) * 1.2 + vec3(0.30, 0.29, 0.36) * smoothstep(0.35, 0.95, R.z) * smoothstep(-0.25, 0.3, R.y);
    col += F0 * shine * (metal > 0.5 ? 1.0 : 1.4) * ao + mix(F0, vec3(1.0), fr * (1.0 - rough) * 0.5) * env * mix(0.4, 1.4, metal) * (1.0 - rough * 0.6) * ao; col += base * sheen * fr * (warm * level * 0.8 + fill) * ao + glow * (kind == 6 ? 0.35 + level * 0.65 : 1.0);
    col *= 1.0 + 0.14 * uShow.y; // chosen: a little brighter as a whole. The ring on the floor does the pointing, no lines on a face
     col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.72, 0.9, 1.18), uMood.w * 0.5);
    gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.6)), 1.0); // never a value the glow around lamps would catch
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const BEAM_VERTEX = /* glsl */ `varying float vAlong, vEdge; void main() { vAlong = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vEdge = abs(dot(normalize(normalMatrix * normal + 1e-5), normalize(p.xyz))); gl_Position = projectionMatrix * p; }`;
export const BEAM_FRAGMENT = /* glsl */ `uniform float uOn; varying float vAlong, vEdge; void main() { float a = pow(clamp(vAlong, 0.0, 1.0), 1.7) * smoothstep(0.05, 0.95, vEdge) * smoothstep(1.0, 0.86, vAlong) * 0.19 * uOn; gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
