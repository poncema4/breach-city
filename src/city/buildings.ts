import { Color, BufferGeometry, BufferAttribute, DataArrayTexture, DataTexture, FloatType, Group, Mesh, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, RedFormat, RGBADepthPacking, RGBAFormat, ShaderMaterial, type IUniform, type Object3D, Sphere, Vector3, Vector4 } from 'three';
import type { Host } from '../sim/types';
import { HOSTS } from '../sim/world';
import { lotOf } from './layout';
import type { Section, Shape } from './outline';
import { MeshBuilder, Surface } from './mesh-builder';
import type { HostLook } from './playback';
import { rng } from './rng';

const W = Surface.Windows, L = Surface.Light;
const LAMP = '#ffc37a';

type Make = (m: MeshBuilder, size: number, r: () => number, host: Host) => void;

const FACADES: [string, string][] = [
  ['#8c5b49', '#b99a7c'], ['#a98f72', '#d2c1a3'], ['#7f8890', '#a9b0b5'], ['#5e6d7d', '#8796a5'], ['#b7a88f', '#d8ccb6'], ['#6d5a5c', '#9f8a86'],
];
const DEPT_FACADE: Record<string, number> = { Dispatch: 3, Sales: 4, Finance: 1, People: 0, Legal: 5, IT: 2, Leadership: 1 };

/** Which building stands on each office lot: model, quarter turns, and sometimes a facade other than the department's. */
const OFFICES: Record<string, [number, number, number?]> = {
  'dsp-01': [6, 0], 'dsp-02': [1, 0], 'dsp-03': [3, 0, 2], 'dsp-04': [10, 1], 'dsp-05': [7, 0],
  'sal-01': [2, 0], 'sal-02': [9, 0], 'sal-03': [5, 0], 'sal-04': [4, 0], 'sal-05': [1, 2],
  'fin-01': [10, 0], 'fin-02': [1, 0], 'fin-03': [7, 0, 0], 'fin-04': [2, 3], 'fin-05': [8, 0],
  'hrs-01': [9, 2], 'hrs-02': [7, 2], 'hrs-03': [2, 0], 'leg-01': [5, 0, 4], 'leg-02': [3, 2],
  'itd-01': [6, 2], 'itd-02': [10, 0], 'itd-03': [1, 0], 'exe-01': [8, 2, 4], 'exe-02': [4, 1],
};

function rooftop(m: MeshBuilder, x: number, y: number, z: number, w: number, r: () => number) {
  const kind = r();
  if (kind < 0.36) { // water tank on legs
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) m.box(x + dx, y, z + dz, 0.14, 1.1, 0.14, { color: '#3b332e' });
    m.cylinder(x, y + 1.1, z, 0.95, 0.95, 1.5, 10, { color: '#6f4f3a' });
    m.cylinder(x, y + 2.6, z, 1.08, 0.02, 0.7, 10, { color: '#4b4f55' }, false);
  } else if (kind < 0.72) { // air handlers
    m.box(x - w * 0.16, y, z, 1.6, 0.9, 1.1, { color: '#7c858d' });
    m.box(x + w * 0.18, y, z + 0.5, 1.1, 0.6, 1.4, { color: '#69737c' });
    m.cylinder(x - w * 0.16, y + 0.9, z, 0.36, 0.36, 0.16, 8, { color: '#2a3037' });
  } else { // stair house and mast
    m.box(x, y, z, 1.7, 1.2, 1.5, { color: '#59636d' });
    m.box(x + 0.5, y + 1.2, z, 0.09, 3, 0.09, { color: '#aeb6bd' });
    m.box(x + 0.5, y + 4.2, z, 0.22, 0.22, 0.22, { color: '#ff5a3c', surface: L });
  }
}

/** Five kinds of office block, colored by department, so a street reads as a team. */
const workstation: Make = (m, s, r, host) => {
  const [wall, trim] = FACADES[DEPT_FACADE[host.dept]];
  const senior = host.dept === 'Leadership' || host.id === 'fin-05' || host.id === 'sal-04';
  const style = senior ? 4 : Math.floor(r() * 4), w = s * (0.82 + r() * 0.14), d = s * (0.78 + r() * 0.16);
  const h = senior ? 25 + r() * 6 : 8 + r() * 10;
  if (style === 0) { // brick walk-up with shops
    m.box(0, 0, 0, w, 2.4, d, { color: trim, surface: W, bay: [1.9, 2.4] });
    m.block(0, 2.4, 0, w, h * 0.8, d, wall, trim);
    rooftop(m, r() * 2 - 1, 2.4 + h * 0.8 + 0.4, r() * 2 - 1, w, r);
  } else if (style === 1) { // L-shaped block around a courtyard
    m.block(-w * 0.26, 0, 0, w * 0.48, h, d, wall, trim);
    m.block(w * 0.24, 0, -d * 0.24, w * 0.52, h * 0.66, d * 0.52, wall, trim);
    rooftop(m, -w * 0.26, h + 0.4, 0, w * 0.5, r);
  } else if (style === 2) { // stepped tower
    m.block(0, 0, 0, w, h * 0.5, d, wall, trim);
    m.block(0, h * 0.5 + 0.4, 0, w * 0.74, h * 0.45, d * 0.74, wall, trim);
    m.block(0, h * 0.95 + 0.8, 0, w * 0.46, h * 0.28, d * 0.46, wall, trim);
    m.cylinder(0, h * 1.23 + 1.2, 0, 0.12, 0.05, 3, 5, { color: '#b9c0c6' });
  } else if (style === 3) { // twin slabs with a link
    m.block(-w * 0.27, 0, 0, w * 0.36, h * 1.15, d, wall, trim);
    m.block(w * 0.27, 0, 0, w * 0.36, h * 0.85, d, wall, trim);
    m.box(0, h * 0.4, 0, w * 0.3, 1.8, d * 0.3, { color: '#9fb4c2', surface: W });
    rooftop(m, w * 0.27, h * 0.85 + 0.4, 0, w * 0.36, r);
  } else { // landmark office tower with a crown
    m.box(0, 0, 0, w, 3, d, { color: trim, surface: W, bay: [2.2, 3] });
    m.block(0, 3, 0, w * 0.82, h * 0.72, d * 0.82, wall, trim, [0.95, 1.5]);
    m.block(0, 3.4 + h * 0.72, 0, w * 0.62, h * 0.18, d * 0.62, wall, trim, [0.95, 1.5]);
    m.cylinder(0, 3.8 + h * 0.9, 0, w * 0.32, 0.05, 4.6, 4, { color: '#4d8274' }, false);
    m.box(0, 8.4 + h * 0.9, 0, 0.26, 0.26, 0.26, { color: LAMP, surface: L });
  }
};

/** City hall with a clock tower: the place that decides who may enter. */
const domainController: Make = (m, s) => {
  const stone = '#c6b594', trim = '#e2d6bb', copper = '#4b8b7a';
  m.box(0, 0, 0, s, 1, s * 0.86, { color: '#8f8571' });
  m.block(0, 1, -s * 0.06, s * 0.92, 7.5, s * 0.62, stone, trim, [1.5, 2.5]);
  for (const x of [-0.36, 0.36]) { m.block(x * s, 1, 0, s * 0.22, 9.4, s * 0.74, stone, trim, [1.3, 2.3]); m.cylinder(x * s, 10.8, 0, s * 0.155, 0.05, 3.2, 4, { color: copper }, false); }
  for (let i = -2; i <= 2; i++) m.cylinder(i * 1.35, 1, s * 0.3, 0.3, 0.26, 5.4, 8, { color: trim });
  m.gable(0, 6.4, s * 0.27, 7.2, 1.7, 2.4, trim);
  m.block(0, 8.6, -1, 5, 13, 5, stone, trim, [1.6, 2.6]);
  m.box(0, 22, -1, 5.6, 4.6, 5.6, { color: trim });
  for (const [dx, dz, w, d] of [[0, 2.86, 3.3, 0.12], [0, -2.86, 3.3, 0.12], [2.86, 0, 0.12, 3.3], [-2.86, 0, 0.12, 3.3]]) m.box(dx, 22.65, -1 + dz, w, 3.3, d, { color: '#ffe3ae', surface: L });
  for (const dz of [1.95, -3.95]) { m.box(0, 24.2, dz, 0.2, 1.4, 0.06, { color: '#241d16' }); m.box(0.45, 24.15, dz, 1, 0.2, 0.06, { color: '#241d16' }); }
  m.cylinder(0, 26.6, -1, 3.7, 1.1, 4, 4, { color: copper });
  m.box(0, 30.6, -1, 1.1, 1.4, 1.1, { color: LAMP, surface: L });
  m.cylinder(0, 32, -1, 0.85, 0.03, 4.4, 4, { color: copper }, false);
};

/** A records hall with a factory roof: long, low and full of paper. */
const fileServer: Make = (m, s) => {
  m.box(0, 0, 0, s, 1, s * 0.84, { color: '#6f655b' });
  m.box(0, 1, 0, s * 0.95, 5.6, s * 0.78, { color: '#97604a', surface: W, bay: [1.5, 2.8] }, '#4c4540');
  const teeth = 4, d = (s * 0.78) / teeth;
  for (let i = 0; i < teeth; i++) m.tooth(0, 6.6, -s * 0.39 + d * (i + 0.5), s * 0.95, 2.5, d, '#7d8890');
  m.box(-s * 0.36, 1, s * 0.42, 2.8, 3.2, 1.4, { color: '#c9b89a', surface: W, bay: [2.8, 3.2] });
  m.cylinder(s * 0.38, 0, -s * 0.36, 1, 0.75, 15, 10, { color: '#8b5443' });
  m.cylinder(s * 0.38, 15, -s * 0.36, 0.95, 0.95, 0.5, 10, { color: '#c9b89a' });
};

/** The orders database: a cluster of steel silos joined by pipes. */
const erpDb: Make = (m, s) => {
  m.box(0, 0, 0, s, 0.8, s, { color: '#5d656c' });
  const steel = '#a9b5bd';
  for (const [x, z, r, h] of [[-0.24, -0.22, 0.2, 15], [0.22, -0.22, 0.2, 15], [-0.24, 0.24, 0.2, 11.5], [0.22, 0.24, 0.2, 11.5]]) {
    m.cylinder(x * s, 0.8, z * s, r * s, r * s, h, 20, { color: steel, surface: W, bay: [2.2, 3.7] });
    for (let k = 1; k * 3.7 < h; k++) m.cylinder(x * s, 0.8 + k * 3.7 - 0.15, z * s, r * s + 0.14, r * s + 0.14, 0.3, 20, { color: '#6d7a84' });
    m.cylinder(x * s, 0.8 + h, z * s, r * s + 0.1, 0.5, 1.9, 20, { color: '#78868f' });
    m.box(x * s, h + 2.7, z * s, 0.5, 0.5, 0.5, { color: LAMP, surface: L });
  }
  m.box(0, 12.6, -0.22 * s, s * 0.1, 0.5, 0.9, { color: '#d9913d' });
  m.box(0, 9.4, 0.24 * s, s * 0.1, 0.5, 0.9, { color: '#d9913d' });
  m.box(-0.24 * s, 9.8, 0, 0.9, 0.5, s * 0.1, { color: '#d9913d' });
};

/** The orders app: a pair of glass towers, because everyone is inside it all day. */
const erpApp: Make = (m, s) => {
  m.block(0, 0, 0, s * 0.96, 4, s * 0.86, '#8a98a3', '#c5ced4', [1.7, 2]);
  const glass = '#476073';
  m.box(-s * 0.22, 4.4, -1, s * 0.34, 31, s * 0.44, { color: glass, surface: W, bay: [0.9, 1.35] });
  m.box(s * 0.22, 4.4, 1, s * 0.34, 24, s * 0.44, { color: glass, surface: W, bay: [0.9, 1.35] });
  for (const [x, z, y] of [[-0.22 * s, -1, 35.4], [0.22 * s, 1, 28.4]]) {
    for (const dx of [-1, 1]) m.box(x + dx * s * 0.17, 4.4, z, 0.35, y - 4, s * 0.46, { color: '#c5ced4' });
    m.box(x, y, z, s * 0.38, 0.6, s * 0.48, { color: '#c5ced4' });
  }
  m.box(0, 20, 0, s * 0.14, 2, 2.6, { color: '#9fc0d2', surface: W });
  m.cylinder(-s * 0.22, 36, -1, 0.16, 0.04, 8, 5, { color: '#d2d9de' });
  m.box(-s * 0.22, 44, -1, 0.3, 0.3, 0.3, { color: '#ff5a3c', surface: L });
};

/** The backup vault: thick walls, almost no windows, one round door. */
const backup: Make = (m, s) => {
  m.cylinder(0, 0, 0, s * 0.62, s * 0.5, 2.6, 8, { color: '#59605f' });
  m.cylinder(0, 2.6, 0, s * 0.44, s * 0.37, 5.6, 8, { color: '#7a817d' });
  m.cylinder(0, 8.2, 0, s * 0.39, s * 0.39, 0.7, 8, { color: '#9aa19b' });
  m.cylinder(0, 8.9, 0, s * 0.3, s * 0.1, 2.6, 16, { color: '#5d6663' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; m.box(Math.sin(a) * 2.3, 3.6 + 2.3 + Math.cos(a) * 2.3 - 0.2, s * 0.415, 0.42, 0.42, 0.7, { color: LAMP, surface: L }); }
  for (let k = 0; k < 9; k++) { const y = -1.9 + k * 0.42, w = 2 * Math.sqrt(Math.max(0, 4 - (y + 0.2) ** 2)); m.box(0, 5.7 + y, s * 0.41, w, 0.43, 0.9, { color: '#b8a06a' }); }
  m.box(0, 5.55, s * 0.41 + 0.55, 2.5, 0.28, 0.3, { color: '#3f3a2c' }); m.box(0, 4.45, s * 0.41 + 0.55, 0.28, 2.5, 0.3, { color: '#3f3a2c' });
};

/** The security watchtower. Its searchlight is a separate object. */
const soc: Make = (m, s) => {
  m.block(0, 0, 0, s * 0.8, 4.4, s * 0.8, '#59708a', '#93a7b8', [1.5, 2.2]);
  m.cylinder(0, 4.8, 0, 2.5, 1.7, 20, 8, { color: '#8494a2' });
  m.cylinder(0, 24.8, 0, 1.8, 4.2, 2.2, 12, { color: '#59708a' });
  m.cylinder(0, 27, 0, 4.2, 4.5, 2.6, 12, { color: '#bfe3e0', surface: W, bay: [1, 2.6] });
  m.cylinder(0, 29.6, 0, 4.8, 4.8, 0.5, 12, { color: '#93a7b8' });
  m.cylinder(0, 30.1, 0, 1.2, 1, 1.5, 10, { color: '#d8f7ee', surface: L });
};

/** The admin jump server: a gatehouse at the end of the bridge. */
const jump: Make = (m, s) => {
  const stone = '#857d77', trim = '#aba39b';
  for (const x of [-0.3, 0.3]) {
    m.block(x * s, 0, 0, s * 0.27, 13, s * 0.5, stone, trim, [1.6, 2.6]);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(x * s + dx * s * 0.11, 13.4, dz * s * 0.2, 1.1, 1.2, 1.1, { color: trim });
    m.cylinder(x * s, 13.4, 0, 1.8, 0.05, 4.4, 4, { color: '#3f4e5c' }, false);
  }
  m.box(0, 7, 0, s * 0.36, 4.6, s * 0.4, { color: stone, surface: W, bay: [1.4, 2.3] });
  m.box(0, 11.6, 0, s * 0.38, 0.5, s * 0.43, { color: trim });
  for (let i = -2; i <= 2; i++) m.box(i * 1.05, 0, s * 0.18, 0.16, 7, 0.16, { color: '#2b2f35' });
  m.box(0, 5.6, s * 0.21, 1.6, 0.5, 0.3, { color: LAMP, surface: L });
};

const plainServer = (wall: string, trim: string, h: number, extra?: Make): Make => (m, s, r, host) => {
  m.block(0, 0, 0, s * 0.9, h * 0.55, s * 0.78, wall, trim, [1.4, 1.9]);
  m.block(-s * 0.1, h * 0.55 + 0.4, 0, s * 0.56, h * 0.45, s * 0.52, wall, trim, [1.4, 1.9]);
  rooftop(m, s * 0.3, h * 0.55 + 0.4, 0, s * 0.4, r);
  extra?.(m, s, r, host);
};

/** The warehouse system: a depot with container stacks. */
const warehouse: Make = (m, s, r) => {
  m.box(0, 0, -s * 0.16, s * 0.96, 6.2, s * 0.56, { color: '#6c7f86', surface: W, bay: [3.1, 6.2] });
  m.gable(0, 6.2, -s * 0.16, s * 1, 3, s * 0.6, '#4c5a63', '#6c7f86');
  const boxes = ['#b4553a', '#d29a3e', '#3f7f86', '#54718f', '#c9c0ad'];
  for (let i = 0; i < 5; i++) for (let k = 0; k < 1 + Math.floor(r() * 3); k++) m.box(-s * 0.38 + i * s * 0.19, k * 1.35, s * 0.33, s * 0.17, 1.3, 3.2, { color: boxes[Math.floor(r() * 5)] });
};

const vpn: Make = (m, s) => { // lighthouse
  m.cylinder(0, 0, 0, s * 0.42, s * 0.38, 1.6, 12, { color: '#7a7468' });
  m.block(-s * 0.2, 1.6, 0.4, 4.6, 3, 4, '#d5c8ad', '#a4543f', [1.5, 1.5]);
  for (let i = 0; i < 5; i++) m.cylinder(1.4, 1.6 + i * 3.4, 0, 2.2 - i * 0.18, 2.02 - i * 0.18, 3.4, 14, { color: i % 2 ? '#b5523c' : '#e4dccb' });
  m.cylinder(1.4, 18.6, 0, 2, 2, 0.4, 14, { color: '#3f4a54' });
  m.cylinder(1.4, 19, 0, 1.05, 1.05, 2, 10, { color: '#fff0c9', surface: L });
  m.cylinder(1.4, 21, 0, 1.5, 0.05, 1.7, 14, { color: '#b5523c' }, false);
};

const mail: Make = (m, s) => { // harbor post office
  m.block(0, 0, -0.6, s * 0.94, 5.4, s * 0.62, '#b79a72', '#e0d0ae', [1.6, 2.7]);
  m.gable(0, 5.9, -0.6, s * 0.98, 2.8, s * 0.68, '#3f6f68', '#b79a72');
  m.block(0, 0, -0.6, 3.6, 11, 3.6, '#b79a72', '#e0d0ae', [1.8, 2.7]);
  m.cylinder(0, 11.4, -0.6, 2.7, 0.05, 3.2, 4, { color: '#3f6f68' }, false);
  m.box(0, 8.2, 1.3, 1.9, 1.3, 0.16, { color: '#ffe3ae', surface: L });
  m.box(s * 0.36, 0, s * 0.36, 0.5, 9, 0.5, { color: '#d29a3e' }); m.box(s * 0.36, 9, s * 0.52, 0.5, 0.5, 8, { color: '#d29a3e' });
};

const proxy: Make = (m, s) => { // customs house with a dome
  m.block(0, 0, 0, s * 0.94, 6.4, s * 0.74, '#a7a297', '#d3cec1', [1.5, 2.1]);
  m.cylinder(0, 6.8, 0, 3.3, 3.3, 2.4, 16, { color: '#a7a297', surface: W, bay: [1.1, 2.4] });
  m.cylinder(0, 9.2, 0, 3.6, 2.7, 1.7, 16, { color: '#4b8b7a' }); m.cylinder(0, 10.9, 0, 2.7, 0.8, 1.4, 16, { color: '#4b8b7a' });
  m.cylinder(0, 12.3, 0, 0.5, 0.5, 1, 8, { color: LAMP, surface: L });
};

const website: Make = (m, s) => { // showroom with a lit sign
  m.box(0, 0, 0, s * 0.94, 4.2, s * 0.74, { color: '#8fa4b0', surface: W, bay: [2.3, 4.2] });
  m.box(0, 4.2, 0, s, 0.6, s * 0.8, { color: '#d9d3c6' });
  for (const x of [-4, 4]) m.box(x, 4.8, 0, 0.3, 3.2, 0.3, { color: '#3c444d' });
  m.box(0, 7.2, 0, 11, 4.6, 0.6, { color: '#2e363f' });
  m.box(0, 7.6, 0.36, 10.2, 3.8, 0.1, { color: '#f0b45c', surface: L });
  for (let i = 0; i < 4; i++) m.box(-3.6 + i * 2.4, 8.3, 0.44, 1.5, 2.4, 0.1, { color: '#2e363f' });
};

const partner: Make = (m, s) => { // container terminal
  m.block(-s * 0.26, 0, -s * 0.12, s * 0.38, 8, s * 0.5, '#6d7f8d', '#a9b7c1', [1.4, 1.9]);
  for (const x of [0.05, 0.42]) for (const z of [-0.3, 0.3]) m.box(x * s, 0, z * s, 0.55, 11, 0.55, { color: '#c4563b' });
  for (const x of [0.05, 0.42]) m.box(x * s, 11, s * 0.06, 0.6, 0.7, s * 1.02, { color: '#c4563b' });
  m.box(s * 0.235, 11.7, s * 0.1, s * 0.44, 1.2, 2, { color: '#d9d3c6', surface: W, bay: [1.4, 1.2] });
  for (let k = 0; k < 3; k++) m.box(s * 0.235, k * 1.35, 0, 3.8, 1.3, 7, { color: ['#3f7f86', '#d29a3e', '#54718f'][k] });
};

const MAKERS: Record<Host['kind'], Make> = {
  workstation, 'domain-controller': domainController, 'file-server': fileServer, 'erp-app': erpApp, 'erp-db': erpDb, backup, jump, soc,
  print: plainServer('#8a6a55', '#bda68c', 11), patch: plainServer('#68788a', '#9dabb8', 15), intranet: plainServer('#a5917a', '#d2c3a8', 13),
  'hr-app': plainServer('#7d6466', '#b19c97', 17), 'warehouse-app': warehouse, 'mail-archive': plainServer('#7f8890', '#a9b0b5', 10),
  'cloud-app': plainServer('#8fa4b0', '#d9e0e4', 9), 'object-storage': plainServer('#8c9aa4', '#c9d3da', 8), 'key-vault': plainServer('#7a817d', '#b8a06a', 7), 'data-warehouse': plainServer('#6c7f86', '#b7c4ca', 9), 'ai-assistant': plainServer('#a5a9b4', '#e2e5ea', 11), 'build-server': plainServer('#97775c', '#d2b58c', 8),
  'mail-gateway': mail, vpn, proxy, website, 'partner-api': partner,
  // Stand-ins for the reflection, and for a model that did not arrive.
  'terminal-system': plainServer('#7f8890', '#c9d3da', 13), 'control-room': soc, historian: erpDb, 'crane-controller': partner, 'gate-system': plainServer('#a09078', '#d2c3a8', 7), 'cold-store': plainServer('#a9b5bd', '#e2e5ea', 9), 'engineering-station': fileServer, 'safety-system': plainServer('#9a4a38', '#d2c1a3', 13),
};

export interface Buildings { mesh: Mesh; /** The same city in plain blocks, for the reflection in the water. */ twin: Mesh; /** See-through copies, for the moment in which a building steps aside for the one you visit. */ glass: Group; heights: number[]; /** Which part of the index each building uses. */ slices: { start: number; count: number }[]; time: IUniform<number>;
  /** The triangles of one building, measured from the middle of its lot. */
  shape(i: number): Shape;
  /** What its walls are made of, for the face where they are cut: 0 plaster, 3 brick, 4 stone, 5 steel. */
  stuff(i: number): { color: string; pattern: number };
  /** Marks where one building is cut open, or none. */
  slice(i: number, s: Section | null): void;
  /** How far its front is drawn up: 0 closed, 1 open. */ curtain: IUniform<number>;
  update(hosts: HostLook[], hover: number, selected: number, targets?: ReadonlySet<number>, clearView?: boolean): void }

/** One see-through copy per building. They share the corners of the big mesh and only differ in which part they draw. */
/** A fine even grain over the screen, for one building fading into another state in place. */
/** From here on a see-through copy stands in for the building. It starts just as solid and then fades away completely, so nothing lies across the building you look at. */
const HANDOVER = 0.02, AWAY = 0.93;
/**
 * Three chance numbers for one window. Whole numbers only: with fractions every graphics card rounds a little differently, and each would light other windows.
 * The side of a wall is its direction in the city, never as seen from the camera, or windows would switch while the view turns.
 */
const CHANCE = `vec3 chance(vec2 cell, float host, float side) {
        uvec3 v = uvec3(ivec3(int(floor(cell.x + 0.5)) + 4096, int(floor(cell.y + 0.5)) + 4096, int(host + 0.5) * 32 + int(side + 0.5))) * 1664525u + 1013904223u;
        v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
        return vec3(v >> 8u) / 16777216.0; }`;
const SIDE = 'floor(normal.x * 2.0 + 2.513) * 5.0 + floor(normal.z * 2.0 + 2.513)';
function createGlass(geo: BufferGeometry, slices: { start: number; count: number }[], state: DataTexture): Group {
  const group = new Group(), material = new ShaderMaterial({
    transparent: true, uniforms: { uState: { value: state }, uGone: { value: 0 }, uSky: { value: new Color('#8fa6c2').multiplyScalar(0.7 / Math.PI) }, uEarth: { value: new Color('#2b2c30').multiplyScalar(0.7 / Math.PI) }, uSun: { value: new Color('#ff9a6a').multiplyScalar(0.9 / Math.PI) }, uMoon: { value: new Color('#b4c6de').multiplyScalar(1.05 / Math.PI) } }, // the lights of scene.ts
    vertexShader: `attribute vec2 aWin; attribute vec4 aMeta; attribute vec4 aCol; uniform sampler2D uState;
      varying vec3 vN, vV, vTone, vWin, vUp; varying float vCut, vRise, vRed, vFog, vDark; flat varying float vHost, vSide; flat varying vec2 vPane;
      void main() { vUp = normal; vSide = ${SIDE}; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; vTone = aCol.rgb; vWin = vec3(aWin, aMeta.y); vRise = aMeta.z / 255.0; vHost = aMeta.x; vPane = floor(aWin);
        int id = int(aMeta.x + 0.5); vec4 s0 = texelFetch(uState, ivec2(id, 0), 0), s2 = texelFetch(uState, ivec2(id, 2), 0); vCut = s2.z; vFog = s2.x; vRed = s0.x; vDark = max(s0.y, s0.w); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float uGone; uniform vec3 uSky, uEarth, uSun, uMoon; varying vec3 vN, vV, vTone, vWin, vUp; varying float vCut, vRise, vRed, vFog, vDark; flat varying float vHost, vSide; flat varying vec2 vPane;
      ${CHANCE}
      void main() {
        float window = step(0.5, vWin.z) * step(vWin.z, 1.5), lit = window * step(chance(vWin.y > 500.0 ? vPane : floor(vWin.xy), vHost, vWin.y > 500.0 ? 0.0 : vSide).x, 0.56); // the same windows are lit as in the solid building
        vec2 f = abs(fract(vWin.xy) - 0.5); float shape = window * step(max(f.x, f.y), 0.3), pane = shape * step(0.5, lit) * (1.0 - vFog) * (1.0 - vDark);
        vec3 up = normalize(vUp), wall = mix(vTone, vec3(0.035, 0.05, 0.07), shape * 0.9);
        wall = mix(wall, vec3(dot(wall, vec3(0.3, 0.5, 0.2))) * vec3(0.42, 0.52, 0.66), vFog * 0.85);
        vec3 solid = wall * (mix(uEarth, uSky, up.y * 0.5 + 0.5) + uSun * max(0.0, dot(up, normalize(vec3(-150.0, 78.0, -165.0)))) + uMoon * max(0.0, dot(up, normalize(vec3(120.0, 150.0, 95.0)))));
        vec3 glow = mix(vec3(1.0, 0.52, 0.17), vec3(1.6, 0.16, 0.06), vRed);
        gl_FragColor = vec4(solid + glow * pane * 0.75, (1.0 - smoothstep(0.02, 0.9, vCut)) * (1.0 - uGone));
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
  });
  const depth = material.clone(); depth.uniforms = material.uniforms; depth.colorWrite = false; depth.depthWrite = true; material.depthWrite = false; // first only the outermost skin is measured, so nothing inside shows through
  for (const [i, { start, count }] of slices.entries()) {
    const lot = lotOf(HOSTS[i].id), g = new BufferGeometry(); g.boundingSphere = new Sphere(new Vector3(lot.cx, lot.y + 9, lot.cz), 24); // given here, or three.js would read through every corner of the whole city to find it
    for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
    g.setIndex(geo.index); g.setDrawRange(start, count);
    const mesh = new Mesh(g, material), skin = new Mesh(g, depth); mesh.renderOrder = 50; skin.renderOrder = 49; mesh.frustumCulled = skin.frustumCulled = false; mesh.visible = false; mesh.add(skin); group.add(mesh);
  }
  return group;
}

export function createBuildings(models: ReadonlyMap<string, Object3D>): Buildings {
  const m = new MeshBuilder(), plain = new MeshBuilder();
  HOSTS.forEach((h, i) => {
    const lot = lotOf(h.id);
    m.begin(i, lot.cx, lot.y, lot.cz);
    const plan = OFFICES[h.id], model = models.get(plan ? `office-${plan[0]}` : h.id);
    if (model && plan) { const [main, trim] = FACADES[plan[2] ?? DEPT_FACADE[h.dept]]; m.model(model, plan[1] * Math.PI / 2, { main, trim }); }
    else if (model) m.model(model); else MAKERS[h.kind](m, lot.size, rng(i * 7919 + 13), h);
    m.end();
    plain.begin(i, lot.cx, lot.y, lot.cz);
    MAKERS[h.kind](plain, lot.size, rng(i * 7919 + 13), h); plain.end();
  });

  const n = HOSTS.length, data = new Float32Array(n * 3 * 4);
  const tex = new DataTexture(data, n, 3, RGBAFormat, FloatType);
  tex.minFilter = tex.magFilter = NearestFilter;
  const time = { value: 0 }, curtain = { value: 0 };
  // The section of the one open building: per level the cutting plane, the back of the rooms and up to three stretches of rooms.
  const LEVELS = 128, cutData = new Float32Array(LEVELS * 4 * 4), cutTex = new DataTexture(cutData, 4, LEVELS, RGBAFormat, FloatType); cutTex.minFilter = cutTex.magFilter = NearestFilter; cutTex.needsUpdate = true;
  const GRID = 80, keepData = new Uint8Array(GRID * GRID * LEVELS), keepTex = new DataArrayTexture(keepData, GRID, GRID, LEVELS), grid = { value: new Vector4(0, 0, 1, 0) }; keepTex.format = RedFormat; keepTex.minFilter = keepTex.magFilter = NearestFilter; keepTex.unpackAlignment = 1; keepTex.needsUpdate = true;
  const which = { value: -1 }, spot = { value: new Vector4(0, 0, 0, 1) }, tall = { value: 1 };

  const material = new MeshStandardMaterial({ roughness: 0.78, metalness: 0.05 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uState = { value: tex };
    Object.assign(shader.uniforms, { uTime: time, uCurtain: curtain, uCutHost: which, uSpot: spot, uTall: tall, uSection: { value: cutTex }, uKeep: { value: keepTex }, uGrid: grid });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aWin; attribute vec4 aMeta; attribute vec4 aCol; attribute float aLoose; varying float vLoose;
        uniform sampler2D uState;
        varying vec3 vWin, vPlace; varying vec3 vTone; varying float vRise; flat varying float vHost, vSide; flat varying vec2 vPane; /* flat: exactly the value of the corner. Some graphics cards blend equal values with a tiny error, and a window would flip between lit and dark from pixel to pixel */ varying vec4 vS0; varying vec4 vS1; varying vec4 vS2;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlace = position; vLoose = aLoose; vSide = ${SIDE};
        vWin = vec3(aWin, aMeta.y); vRise = aMeta.z / 255.0; vHost = aMeta.x; vPane = floor(aWin); vTone = aCol.rgb; float aHost = aMeta.x;
        vS0 = texelFetch(uState, ivec2(int(aHost + 0.5), 0), 0);
        vS1 = texelFetch(uState, ivec2(int(aHost + 0.5), 1), 0);
        vS2 = texelFetch(uState, ivec2(int(aHost + 0.5), 2), 0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uCurtain, uCutHost, uTall; uniform vec4 uSpot; uniform highp sampler2D uSection; uniform mediump sampler2DArray uKeep; uniform vec4 uGrid; varying float vLoose;
        varying vec3 vWin, vPlace; varying vec3 vTone; varying float vRise; flat varying float vHost, vSide; flat varying vec2 vPane; /* flat: exactly the value of the corner. Some graphics cards blend equal values with a tiny error, and a window would flip between lit and dark from pixel to pixel */ varying vec4 vS0; varying vec4 vS1; varying vec4 vS2;
        ${CHANCE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vS2.z > ${HANDOVER}) discard; // fades where it stands: a building never sinks or shrinks
        float lip = 0.0; // the open building: its front is gone below the curtain, and nothing of the shell is left inside the rooms
        if (abs(vHost - uCutHost) < 0.5 && vLoose > 0.5) { if (vLoose > 1.5 && uCurtain * (uTall + 1.0) > vPlace.y - uSpot.y) discard; } // a planter or a bollard on the forecourt: whole, or not at all
        else if (abs(vHost - uCutHost) < 0.5) {
          vec3 q = vPlace - uSpot.xyz; int level = int(floor(q.y / uSpot.w)); vec4 cut = texelFetch(uSection, ivec2(0, clamp(level, 0, 127)), 0); float up = uCurtain * (uTall + 1.0) - q.y;
          float keep = uGrid.w < 0.5 ? 0.0 : texelFetch(uKeep, ivec3(ivec2(clamp((q.xz - uGrid.xy) / uGrid.z, vec2(0.0), vec2(79.0))), clamp(level, 0, 127)), 0).r; if (keep > 0.25 && keep < 0.75 && up > 0.0) discard; // 1 stays, a half goes
          if (cut.z > 0.5 && q.y > 0.0 && q.z > cut.y) {
            float front = 0.0; bool room = false; // only the stretches of front before the rooms open: a wing, a gate or a leg beside them stays
            for (int i = 1; i < 4; i++) { vec4 r = texelFetch(uSection, ivec2(i, clamp(level, 0, 127)), 0); if (q.x > r.x && q.x < r.y) room = true; if (q.x > r.z && q.x < r.w) front = 1.0; }
            if (up > 0.0) {
              if (q.z > cut.x) { if (front > 0.5 && keep < 0.5) discard; }
              else { if (room) discard; lip = smoothstep(cut.x - 0.14, cut.x - 0.05, q.z) * front; }
            } else if (q.z > cut.x) lip = smoothstep(-0.32, -0.05, up) * 1.6 * step(uCurtain, 0.995) * front;
          }
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = vTone;
        float fogged = vS2.x, doubt = vS2.y;
        float infected = vS0.x, dark = vS0.y, damaged = vS0.z, isolated = vS0.w;
        vec2 cell = vWin.y > 500.0 ? vPane : floor(vWin.xy), f = fract(vWin.xy), aa = fwidth(vWin.xy);
        float isWin = step(0.5, vWin.z) * step(vWin.z, 1.5), isLight = step(1.5, vWin.z);
        float distant = smoothstep(0.09, 0.3, length(fwidth(vPlace)) * 0.7); if (vWin.y < 500.0) distant = max(distant, smoothstep(0.6, 1.3, max(aa.x, aa.y))); // a pane of two pixels must not flash on and off: from afar a wall shows its average light
        vec3 luck = chance(cell, vHost, vWin.y > 500.0 ? 0.0 : vSide); float r1 = luck.x, r2 = luck.y, r3 = luck.z; // windows of a model carry their own number
        float near = 1.0 - smoothstep(0.35, 0.95, max(aa.x, aa.y));
        vec2 e = clamp(aa, 0.001, 0.4);
        float pane = smoothstep(0.17 - e.x, 0.17 + e.x, f.x) * smoothstep(0.83 + e.x, 0.83 - e.x, f.x)
                   * smoothstep(0.2 - e.y, 0.2 + e.y, f.y) * smoothstep(0.8 + e.y, 0.8 - e.y, f.y);
        pane = mix(0.4, pane, near) * isWin;
        float mullion = smoothstep(0.5 - 0.035 - e.x, 0.5 - 0.035, f.x) * smoothstep(0.5 + 0.035 + e.x, 0.5 + 0.035, f.x) * near;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.05, 0.07), pane * 0.9);
        // Soot: encrypted buildings lose their color as well as their lights.
        float sweep = 1.0 - vRise * 0.8 - r3 * 0.2;
        float gone = smoothstep(sweep - 0.06, sweep + 0.02, dark * 1.08);
        diffuseColor.rgb *= mix(1.0, 0.36, gone);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * vec3(0.42, 0.52, 0.66), fogged * 0.85);
        float hurt = max(gone, step(r3, damaged * 0.55));`)
      .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(2.6));\n#include <opaque_fragment>')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.34, pane);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lit = step(r1, 0.56);
        vec3 warm = mix(vec3(1.0, 0.36, 0.07), vec3(1.0, 0.62, 0.24), r2) * (0.4 + r3 * 1.3);
        float climb = smoothstep(vRise * 0.75 + r3 * 0.25, vRise * 0.75 + r3 * 0.25 + 0.05, infected * 1.06);
        float flick = 0.72 + 0.28 * sin(uTime * (3.0 + r2 * 7.0) + r1 * 40.0);
        vec3 red = vec3(3.0, 0.14, 0.045) * flick * (0.7 + r2);
        vec3 glow = mix(mix(warm * lit, vec3(0.6, 0.3, 0.095), distant * 0.7), mix(red * step(r1, 0.8), vec3(2.2, 0.1, 0.034), distant * 0.7), climb);
        glow = mix(glow, vec3(0.2, 0.42, 0.62) * step(r1, 0.35) * 0.55, isolated);
        glow *= 1.0 - hurt;
        glow = mix(glow, vec3(0.10, 0.17, 0.26) * step(r1, 0.3), fogged);
        glow = mix(glow, vec3(1.7, 0.95, 0.08) * step(r1, 0.75) * (0.55 + 0.45 * sin(uTime * 3.4)), doubt * 0.85);
        glow += vec3(0.75, 0.035, 0.012) * gone * step(0.93, r1) * (0.5 + 0.5 * sin(uTime * 1.3 + r2 * 20.0));
        totalEmissiveRadiance += glow * pane * (1.0 - mullion * 0.75) * 0.8;
        vec3 lamp = mix(diffuseColor.rgb * 1.7, vec3(2.4, 0.14, 0.05), infected);
        totalEmissiveRadiance += lamp * isLight * (1.0 - gone) * (1.0 - isolated * 0.8) * (1.0 - fogged * 0.85);
        // A band of light climbs the walls when something reaches this building.
        float band = exp(-pow((vRise - fract(uTime * 0.75)) * 9.0, 2.0));
        vec3 hit = mix(vec3(1.0, 0.16, 0.05), vec3(0.35, 1.0, 0.75), step(vS1.x, vS1.y));
        totalEmissiveRadiance += hit * band * max(vS1.x, vS1.y) * 0.55;
        totalEmissiveRadiance += vec3(0.95, 0.12, 0.04) * infected * (1.0 - gone) * exp(-vRise * 5.0) * 0.32;
        totalEmissiveRadiance += vec3(0.85, 0.9, 1.0) * vS1.z * 0.035;
        // The tool in hand can be used here.
        float brim = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)))), 2.0);
        totalEmissiveRadiance += vec3(1.0, 0.66, 0.2) * vS2.w * (0.05 + brim * 0.55) * (0.75 + 0.25 * sin(uTime * 3.0));
        totalEmissiveRadiance += vec3(1.25, 0.78, 0.4) * lip * 0.55;`);
  };

  const mesh = new Mesh(m.geometry(), material);
  const loose = new Uint8Array(mesh.geometry.getAttribute('position').count), looseAt = new BufferAttribute(loose, 1); mesh.geometry.setAttribute('aLoose', looseAt); // what the forecourt of the open building is made of
  const glass = createGlass(mesh.geometry, m.slices, tex);
  mesh.castShadow = mesh.receiveShadow = true;
  // A building that has stepped aside takes its shadow with it, or an empty lot would lie in the shade of nothing.
  const shade = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  shade.onBeforeCompile = (shader) => {
    shader.uniforms.uState = { value: tex };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMeta; uniform sampler2D uState;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (texelFetch(uState, ivec2(int(aMeta.x + 0.5), 2), 0).z > 0.5) transformed *= 0.0;');
  };
  mesh.customDepthMaterial = shade;
  const twin = new Mesh(plain.geometry(), material); twin.visible = false;
  return {
    mesh, twin, glass, heights: m.heights, slices: m.slices, time,
    curtain,
    shape(i) { const l = lotOf(HOSTS[i].id), { start, count } = m.slices[i]; return { pos: mesh.geometry.getAttribute('position').array, index: mesh.geometry.index!.array, start, count, cx: l.cx, cy: l.y, cz: l.cz }; },
    stuff(i) { // the color that covers most of its upright walls
      const g = mesh.geometry, pos = g.getAttribute('position').array, ix = g.index!.array, col = g.getAttribute('aCol'), nor = g.getAttribute('normal'), meta = g.getAttribute('aMeta'), { start, count } = m.slices[i], sum = new Map<string, { area: number; r: number; g: number; b: number }>();
      for (let t = start; t < start + count; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (Math.abs(nor.getY(a)) > 0.4 || meta.getY(a) > 1.5) continue; const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2], area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), r = col.getX(a), q = col.getY(a), h = col.getZ(a), key = `${Math.round(r * 12)},${Math.round(q * 12)},${Math.round(h * 12)}`, e = sum.get(key) ?? { area: 0, r, g: q, b: h }; e.area += area; sum.set(key, e); }
      const top = [...sum.values()].sort((p, q) => q.area - p.area)[0] ?? { r: 0.6, g: 0.55, b: 0.45 }, pattern = top.r > top.g * 1.75 ? 3 : top.b > top.r * 1.12 ? 5 : top.r > 0.62 ? 0 : 4; return { color: '#' + new Color(top.r, top.g, top.b).lerp(new Color(0.86, 0.8, 0.7), 0.22).multiplyScalar(top.g > 0.6 ? 0.82 : 1).getHexString(), pattern };
    },
    slice(i, s) {
      which.value = i; cutData.fill(0); grid.value.w = 0; if (s) { const { start, count } = m.slices[i], ix = mesh.geometry.index!.array; loose.fill(0); if (s.pieces) for (let t = 0; t < count; t++) loose[ix[start + t]] = s.pieces[(t / 3) | 0]; looseAt.needsUpdate = true; }
      if (s?.keep) { const { at, drop, x0, z0, cell } = s.keep; grid.value.set(x0, z0, cell, 1); keepData.fill(0); for (let n = 0; n < at.length; n++) if (at[n] | drop[n]) for (let b = 0; b < 8; b++) keepData[n * 8 + b] = at[n] & (1 << b) ? 255 : drop[n] & (1 << b) ? 128 : 0; keepTex.needsUpdate = true; }
      if (s) { const l = lotOf(HOSTS[i].id); spot.value.set(l.cx, l.y, l.cz, s.step); tall.value = s.top; s.cut.forEach((c, k) => { if (!c || k >= LEVELS) return; cutData.set([c.zf, c.zb, 1, 0], k * 16); c.fronts.slice(0, 3).forEach(([a, b], j) => cutData.set([c.runs[j]?.[0] ?? 0, c.runs[j]?.[1] ?? 0, a, b], k * 16 + 4 + j * 4)); }); } cutTex.needsUpdate = true;
    },
    update(hosts, hover, selected, targets, clearView = false) {
      const veil = ((glass.children[0] as Mesh).material as ShaderMaterial).uniforms.uGone; veil.value += ((clearView ? 1 : 0) - veil.value) * 0.12; if (clearView && veil.value > 0.985) veil.value = 1;
      glass.children.forEach((g, i) => { g.visible = hosts[i].cut > HANDOVER && hosts[i].cut < AWAY && veil.value < 1; });
      hosts.forEach((h, i) => {
        data.set([h.infected, h.dark, h.damaged, h.isolated], i * 4);
        data.set([h.pulse, h.shield, i === selected ? 1 : i === hover ? 0.6 : 0, 0], (n + i) * 4);
        data.set([h.fog, h.suspicious, h.cut, targets?.has(i) ? 1 : 0], (n * 2 + i) * 4);
      });
      tex.needsUpdate = true;
    },
  };
}
