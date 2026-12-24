import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, NoColorSpace, type Texture } from 'three';
import { rng } from '../rng';
import type { Room, Slot } from './plan';

/** Every picture in the cutaway is drawn here in code. Nothing is downloaded. */

type Ctx = CanvasRenderingContext2D;
export type Rect = readonly [number, number, number, number];
const FONT = "'Overpass Variable', 'Segoe UI', sans-serif";
const inset = (x: number, y: number, w: number, h: number, W: number, H: number): Rect => [(x + 1) / W, (y + 1) / H, (x + w - 1) / W, (y + h - 1) / H];

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: Ctx } | null {
  if (typeof document === 'undefined') return null; // unit tests
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, g: c.getContext('2d')! };
}
function texture(cv: { c: HTMLCanvasElement } | null, color = true): Texture {
  const t = cv ? new CanvasTexture(cv.c) : new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.minFilter = cv ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = !!cv; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- screens: 3 columns by 4 rows

const SW = 170, SH = 128;
export const enum Scr { Chart = 0, Table = 1, Map = 2, Mail = 3, Log = 4, Calendar = 5, Pulse = 6, Ship = 7, Login = 8, Face = 9, Lock = 10, Alert = 11 }
export const screenUV = (s: Scr): Rect => inset((s % 3) * SW, Math.floor(s / 3) * SH, SW, SH, 512, 512);

export function screenSheet(): Texture {
  const cv = canvas(512, 512); if (!cv) return texture(null);
  const g = cv.g, INK = '#0d2230', CREAM = '#f3e6c8', TEAL = '#5fb8a6', AMB = '#f2b04e', DIM = '#33566a', r = rng(5);
  const tile = (i: number, bg: string, fn: () => void) => { g.save(); g.translate((i % 3) * SW, Math.floor(i / 3) * SH); g.beginPath(); g.rect(0, 0, SW, SH); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, SW, SH); fn(); g.restore(); };
  const R = (x: number, y: number, w: number, h: number, c: string, rad = 2) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); };
  const line = (pts: number[][], c: string, w = 3) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const dot = (x: number, y: number, rad: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  const bar = (c = DIM) => { R(0, 0, SW, 15, c, 0); for (let k = 0; k < 3; k++) dot(9 + k * 9, 7.5, 2.4, k ? '#9db4b8' : AMB); };
  tile(Scr.Chart, INK, () => { bar(); [30, 46, 38, 62, 54, 78].forEach((h, i) => R(14 + i * 17, 112 - h, 11, h, i === 5 ? AMB : TEAL)); line([[14, 60], [31, 52], [48, 55], [65, 38], [82, 42], [103, 24]], CREAM, 2.5); g.strokeStyle = TEAL; g.lineWidth = 9; g.beginPath(); g.arc(141, 52, 16, 0, 4.2); g.stroke(); g.strokeStyle = AMB; g.beginPath(); g.arc(141, 52, 16, 4.3, 6.2); g.stroke(); for (let k = 0; k < 3; k++) R(124, 84 + k * 10, 34 - k * 7, 5, DIM); });
  tile(Scr.Table, '#efe6d2', () => { bar('#2f6d6a'); for (let y = 0; y < 8; y++) { if (y % 2) R(6, 22 + y * 13, SW - 12, 12, '#e0d3b6'); for (let x = 0; x < 4; x++) R(11 + x * 39, 26 + y * 13, x === 0 ? 26 : 14 + r() * 14, 4, y === 0 ? '#1c3a48' : x === 3 && r() > 0.6 ? '#c8703a' : '#5b7077'); } });
  tile(Scr.Map, '#12354a', () => { R(-20, 78, 90, 70, '#7f8a63', 22); R(104, -16, 90, 66, '#8c9569', 26); R(122, 96, 60, 50, '#7f8a63', 18); g.setLineDash([5, 5]); line([[56, 92], [84, 66], [112, 44]], AMB, 3); line([[60, 100], [100, 96], [132, 104]], CREAM, 2.5); g.setLineDash([]); for (const [x, y] of [[56, 92], [114, 42], [134, 104]]) { dot(x, y, 6, CREAM); dot(x, y, 3.2, '#c4502f'); } R(78, 62, 13, 7, '#fff'); });
  tile(Scr.Mail, '#f1e9d8', () => { bar('#37566b'); R(0, 15, 40, 113, '#d9cdb2', 0); for (let k = 0; k < 5; k++) R(7, 24 + k * 14, 26, 5, k ? '#8b9a9b' : '#c4693a'); for (let k = 0; k < 6; k++) { R(46, 20 + k * 18, 118, 15, k === 1 ? '#f6d9a0' : '#fbf6ea'); dot(54, 27.5 + k * 18, 4, ['#c4693a', '#2f8a7c', '#54718f'][k % 3]); R(63, 24 + k * 18, 40 + r() * 20, 3.4, '#33484f'); R(63, 29.5 + k * 18, 70 + r() * 22, 2.4, '#a3aaa4'); } });
  tile(Scr.Log, '#0b1a22', () => { for (let y = 0; y < 12; y++) { let x = 9 + (y % 4 === 1 ? 12 : y % 4 === 2 ? 22 : 0); for (let k = 0; k < 4 && x < 150; k++) { const w = 10 + r() * 32; R(x, 9 + y * 9.6, Math.min(w, 160 - x), 4.4, [TEAL, CREAM, AMB, '#6d8fa3'][Math.floor(r() * 4)]); x += w + 6; } } });
  tile(Scr.Calendar, '#f3ead6', () => { R(0, 0, SW, 24, '#a84a32', 0); R(12, 9, 54, 6, '#f7e8c9'); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { R(9 + x * 22, 31 + y * 19, 19, 16, x > 4 ? '#e3d6ba' : '#fbf7ec'); if (r() > 0.62) R(12 + x * 22, 40 + y * 19, 13, 4, ['#2f8a7c', '#e0a13f', '#54718f'][Math.floor(r() * 3)]); } });
  tile(Scr.Pulse, '#0c2529', () => { for (let k = 1; k < 6; k++) R(0, k * 21, SW, 1, '#1c4448', 0); line([[0, 70], [30, 70], [38, 60], [46, 70], [56, 70], [62, 26], [70, 104], [77, 70], [104, 70], [112, 60], [120, 70], [130, 70], [136, 32], [144, 98], [150, 70], [170, 70]], '#8ff0cf', 3.4); R(10, 10, 34, 6, TEAL); R(132, 10, 28, 6, AMB); });
  tile(Scr.Ship, '#d98b55', () => { const s = g.createLinearGradient(0, 0, 0, 90); s.addColorStop(0, '#4a5f86'); s.addColorStop(1, '#f3b277'); g.fillStyle = s; g.fillRect(0, 0, SW, 90); dot(122, 74, 16, '#ffe3ae'); R(0, 84, SW, 50, '#1d4257', 0); g.fillStyle = '#7e2f24'; g.beginPath(); g.moveTo(18, 74); g.lineTo(132, 74); g.lineTo(118, 96); g.lineTo(32, 96); g.fill(); ['#d9a13f', '#3f7f86', '#c9c0ad', '#b4553a', '#54718f'].forEach((c, i) => R(42 + i * 15, 60, 13, 13, c)); R(24, 46, 14, 28, '#efe6d2'); });
  tile(Scr.Login, '#1c4152', () => { dot(85, 42, 19, CREAM); g.fillStyle = '#1c4152'; g.beginPath(); g.arc(85, 37, 7.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(85, 57, 13, 10, 0, 0, 7); g.fill(); R(38, 72, 94, 14, '#f3e6c8', 7); for (let k = 0; k < 6; k++) dot(50 + k * 10, 79, 2.8, '#1c4152'); R(58, 94, 54, 15, AMB, 7); });
  tile(Scr.Face, '#0c2a30', () => { for (const x of [52, 118]) { R(x - 11, 34, 22, 32, '#a9fbe4', 11); } g.strokeStyle = '#a9fbe4'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(85, 74, 24, 0.5, 2.64); g.stroke(); });
  tile(Scr.Lock, '#2a0a08', () => { g.strokeStyle = '#ff7a58'; g.lineWidth = 9; g.beginPath(); g.arc(85, 50, 17, Math.PI, 0); g.lineTo(102, 62); g.moveTo(68, 50); g.lineTo(68, 62); g.stroke(); R(56, 58, 58, 44, '#ff7a58', 6); dot(85, 76, 6, '#2a0a08'); R(82, 78, 6, 14, '#2a0a08'); });
  tile(Scr.Alert, '#3a0d08', () => { g.fillStyle = '#ff7e56'; g.beginPath(); g.moveTo(85, 16); g.lineTo(134, 104); g.lineTo(36, 104); g.closePath(); g.fill(); R(80, 44, 10, 32, '#3a0d08'); dot(85, 89, 6, '#3a0d08'); });
  return texture(cv);
}

// ---------------------------------------------------------------- printed things: rugs, pictures, paper, book spines

const A = 512;
export const ART = {
  rugRed: inset(0, 0, 256, 128, A, A), rugTeal: inset(256, 0, 256, 128, A, A), rugNavy: inset(0, 128, 256, 128, A, A), runner: inset(256, 128, 256, 64, A, A),
  spines: inset(256, 192, 256, 64, A, A), harbor: inset(0, 256, 128, 96, A, A), plan: inset(128, 256, 128, 96, A, A), portrait: inset(256, 256, 72, 96, A, A), wave: inset(328, 256, 88, 96, A, A), leaf: inset(416, 256, 96, 96, A, A),
  world: inset(0, 352, 192, 96, A, A), clock: inset(192, 352, 96, 96, A, A), paper: inset(288, 352, 72, 96, A, A), envelope: inset(360, 352, 96, 64, A, A), gauge: inset(456, 352, 56, 56, A, A), card: inset(360, 416, 48, 32, A, A), keyhole: inset(408, 416, 48, 32, A, A),
  dial: inset(0, 448, 64, 64, A, A), label: inset(64, 448, 96, 32, A, A), stripes: inset(160, 448, 96, 32, A, A), vent: inset(64, 480, 96, 32, A, A), tag: inset(456, 416, 26, 32, A, A), poster: inset(256, 448, 64, 64, A, A), notes: inset(320, 448, 128, 64, A, A), passage: inset(448, 448, 64, 64, A, A),
} as const;

export function artSheet(): Texture {
  const cv = canvas(A, A); if (!cv) return texture(null);
  const g = cv.g, r = rng(11);
  const R = (x: number, y: number, w: number, h: number, c: string, rad = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); };
  const at = (x: number, y: number, w: number, h: number, fn: () => void) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(); g.restore(); };
  const dot = (x: number, y: number, rad: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  const diamond = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.fill(); };
  const rug = (x: number, y: number, a: string, b: string, c: string, d: string) => at(x, y, 256, 128, () => {
    R(0, 0, 256, 128, a); R(7, 7, 242, 114, c); R(11, 11, 234, 106, b); for (let k = 0; k < 19; k++) { diamond(18 + k * 12.2, 19, 5, 5, c); diamond(18 + k * 12.2, 109, 5, 5, c); } for (let k = 1; k < 7; k++) { diamond(19, 19 + k * 12.8, 5, 5, c); diamond(237, 19 + k * 12.8, 5, 5, c); }
    R(28, 28, 200, 72, c); R(31, 31, 194, 66, a); for (const dx of [-62, 0, 62]) { diamond(128 + dx, 64, 34, 30, c); diamond(128 + dx, 64, 28, 24, b); diamond(128 + dx, 64, 17, 14, d); diamond(128 + dx, 64, 8, 7, c); } for (const dx of [-93, -31, 31, 93]) for (const dy of [-22, 22]) diamond(128 + dx, 64 + dy, 7, 7, d);
    g.globalAlpha = 0.09; for (let k = 0; k < 64; k++) R(0, k * 2, 256, 1, '#000'); g.globalAlpha = 1;
  });
  rug(0, 0, '#7c2f26', '#5a2320', '#d8b27a', '#2f6d6a'); rug(256, 0, '#2c6562', '#1f4b4d', '#e2cfa2', '#c8703a'); rug(0, 128, '#22394f', '#182a3c', '#c9a566', '#8d3c2d');
  at(256, 128, 256, 64, () => { R(0, 0, 256, 64, '#c9b48b'); R(0, 6, 256, 5, '#8a4a34'); R(0, 53, 256, 5, '#8a4a34'); for (let k = 0; k < 16; k++) { diamond(8 + k * 16, 32, 8, 16, k % 2 ? '#2f6d6a' : '#8a4a34'); diamond(8 + k * 16, 32, 3, 6, '#ead9b4'); } });
  at(256, 192, 256, 64, () => { R(0, 0, 256, 64, '#20160f'); let x = 1; const cs = ['#8d3c2d', '#2c6562', '#22394f', '#c39a55', '#ddcfae', '#5b3a28', '#54718f', '#7b7f55']; while (x < 254) { const w = 5 + r() * 8, h = 42 + r() * 20, c = cs[Math.floor(r() * cs.length)]; R(x, 64 - h, w - 0.8, h, c, 1); R(x + 1, 64 - h + 6, w - 3, 2, '#e6cf97'); R(x + 1, 64 - 12, w - 3, 2, '#e6cf97'); x += w; } });
  at(0, 256, 128, 96, () => { const s = g.createLinearGradient(0, 0, 0, 60); s.addColorStop(0, '#50658a'); s.addColorStop(1, '#eeb27c'); g.fillStyle = s; g.fillRect(0, 0, 128, 96); dot(88, 50, 11, '#ffe9bd'); R(0, 58, 128, 40, '#2b5466'); for (let k = 0; k < 9; k++) R(70 + r() * 30, 61 + k * 4, 8 + r() * 16, 1.6, '#f3c58e'); R(12, 34, 12, 26, '#6d3b30'); R(26, 42, 16, 18, '#84523f'); R(45, 28, 8, 32, '#5b3a3a'); g.fillStyle = '#f3e6c8'; g.beginPath(); g.moveTo(64, 66); g.lineTo(64, 40); g.lineTo(80, 62); g.fill(); R(58, 65, 26, 5, '#7c2f26', 2); });
  at(128, 256, 128, 96, () => { R(0, 0, 128, 96, '#1f4a63'); g.strokeStyle = '#cfe3e2'; g.lineWidth = 1.6; g.strokeRect(14, 14, 100, 68); g.strokeRect(14, 14, 42, 34); g.strokeRect(74, 48, 40, 34); g.beginPath(); g.moveTo(56, 30); g.lineTo(114, 30); g.moveTo(35, 48); g.lineTo(35, 82); g.arc(74, 66, 12, 3.14, 4.7); g.stroke(); g.lineWidth = 0.5; for (let k = 0; k < 13; k++) { g.beginPath(); g.moveTo(k * 10, 0); g.lineTo(k * 10, 96); g.moveTo(0, k * 10); g.lineTo(128, k * 10); g.globalAlpha = 0.35; g.stroke(); } g.globalAlpha = 1; });
  at(256, 256, 72, 96, () => { R(0, 0, 72, 96, '#38504c'); g.fillStyle = '#1d2b36'; g.beginPath(); g.ellipse(36, 92, 29, 30, 0, 0, 7); g.fill(); g.fillStyle = '#efe3cb'; g.beginPath(); g.moveTo(28, 62); g.lineTo(44, 62); g.lineTo(36, 84); g.fill(); g.fillStyle = '#d2a07c'; g.beginPath(); g.ellipse(36, 42, 14, 18, 0, 0, 7); g.fill(); g.fillStyle = '#c9c2b4'; g.beginPath(); g.ellipse(36, 28, 16, 10, 0, 0, 7); g.fill(); R(28, 50, 16, 5, '#c9c2b4', 2); });
  at(328, 256, 88, 96, () => { R(0, 0, 88, 96, '#e9dcbd'); ['#c8703a', '#2f6d6a', '#22394f', '#d8a44b'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 38 + i * 15); g.bezierCurveTo(28, 14 + i * 16, 54, 66 + i * 12, 88, 32 + i * 16); g.lineTo(88, 96); g.lineTo(0, 96); g.fill(); }); dot(62, 22, 9, '#c8502f'); });
  at(416, 256, 96, 96, () => { R(0, 0, 96, 96, '#efe6d2'); g.strokeStyle = '#2f5a48'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(48, 90); g.quadraticCurveTo(44, 50, 50, 12); g.stroke(); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { g.save(); g.translate(47, 78 - k * 12); g.rotate(s * 0.9); g.fillStyle = k % 2 ? '#3f7a5e' : '#2f5a48'; g.beginPath(); g.ellipse(0, -15 + k, 5, 15 - k, 0, 0, 7); g.fill(); g.restore(); } });
  at(0, 352, 192, 96, () => { R(0, 0, 192, 96, '#2b5b6b'); g.fillStyle = '#d9c391'; for (const [x, y, a, b, t] of [[38, 30, 24, 15, 0.3], [30, 20, 18, 9, 0], [58, 64, 10, 20, -0.2], [98, 26, 14, 10, 0], [104, 54, 14, 20, 0.1], [136, 28, 30, 15, 0.1], [148, 44, 12, 9, 0.5], [164, 70, 13, 8, 0.1], [66, 12, 9, 6, 0]]) { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); } g.strokeStyle = '#c4502f'; g.lineWidth = 1.8; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(48, 38); g.quadraticCurveTo(74, 24, 92, 30); g.quadraticCurveTo(120, 70, 158, 66); g.stroke(); g.setLineDash([]); for (const [x, y] of [[48, 38], [92, 30], [158, 66]]) dot(x, y, 3.2, '#c4502f'); });
  at(192, 352, 96, 96, () => { dot(48, 48, 48, '#f5ead0'); dot(48, 48, 2, '#241d16'); for (let k = 0; k < 12; k++) { g.save(); g.translate(48, 48); g.rotate((k / 12) * Math.PI * 2); R(-1.6, -42, 3.2, k % 3 ? 6 : 11, '#241d16'); g.restore(); } });
  const paper = (x: number, y: number, w: number, h: number) => at(x, y, w, h, () => { R(0, 0, w, h, '#f4ecd9'); R(8, 9, w * 0.5, 5, '#37566b'); for (let k = 0; k < (h - 28) / 8; k++) R(8, 22 + k * 8, (w - 16) * (0.6 + r() * 0.4), 2.4, '#8d9696'); }); paper(288, 352, 72, 96);
  at(360, 352, 96, 64, () => { R(0, 0, 96, 64, '#efe3c8'); g.strokeStyle = '#b39f78'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(48, 36); g.lineTo(96, 0); g.stroke(); R(74, 44, 15, 13, '#a84a32'); R(10, 48, 34, 3, '#6b7a7c'); R(10, 54, 24, 3, '#6b7a7c'); });
  at(456, 352, 56, 56, () => { dot(28, 28, 28, '#f5ead0'); g.lineWidth = 5; g.strokeStyle = '#2f8a7c'; g.beginPath(); g.arc(28, 28, 20, 2.4, 5.3); g.stroke(); g.strokeStyle = '#c4502f'; g.beginPath(); g.arc(28, 28, 20, 5.4, 6.9); g.stroke(); });
  at(360, 416, 48, 32, () => { R(0, 0, 48, 32, '#f7f1e2'); R(4, 5, 14, 17, '#54718f'); dot(11, 12, 4, '#e0b08a'); R(22, 7, 20, 4, '#1c3a48'); R(22, 15, 15, 3, '#8d9696'); R(22, 21, 18, 3, '#8d9696'); });
  at(456, 416, 26, 32, () => { R(0, 0, 26, 32, '#f4e8cc'); g.strokeStyle = '#a8402c'; g.lineWidth = 1.4; g.strokeRect(2, 2, 22, 28); dot(13, 6, 1.8, '#6b4a30'); g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(8, 12.5); g.lineTo(18, 22.5); g.moveTo(18, 12.5); g.lineTo(8, 22.5); g.stroke(); R(6, 26, 14, 1.6, '#6b7a7c'); });
  at(408, 416, 48, 32, () => { R(0, 0, 48, 32, '#c9a566'); dot(24, 13, 5, '#1a1410'); R(21.5, 14, 5, 12, '#1a1410'); });
  at(0, 448, 64, 64, () => { dot(32, 32, 32, '#20272c'); for (let k = 0; k < 40; k++) { g.save(); g.translate(32, 32); g.rotate((k / 40) * Math.PI * 2); R(-0.7, -30, 1.4, k % 5 ? 4 : 8, '#e8dcc0'); g.restore(); } dot(32, 32, 14, '#c0a467'); R(30.5, 20, 3, 12, '#20272c'); });
  at(64, 448, 96, 32, () => { R(0, 0, 96, 32, '#efe3c8'); g.strokeStyle = '#8f7747'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 93, 29); R(14, 9, 68, 4, '#33484f'); R(24, 18, 46, 4, '#33484f'); });
  at(160, 448, 96, 32, () => { R(0, 0, 96, 32, '#d8a13c'); g.fillStyle = '#22282c'; for (let k = -1; k < 7; k++) { g.beginPath(); g.moveTo(k * 18, 32); g.lineTo(k * 18 + 9, 32); g.lineTo(k * 18 + 25, 0); g.lineTo(k * 18 + 16, 0); g.fill(); } });
  at(64, 480, 96, 32, () => { R(0, 0, 96, 32, '#3b474d'); for (let k = 0; k < 6; k++) { R(6, 3 + k * 5, 84, 2.6, '#12181b'); } });
  at(256, 448, 64, 64, () => { R(0, 0, 64, 64, '#b4553a'); dot(32, 26, 15, '#f0d6a2'); R(14, 40, 36, 12, '#1d3345'); R(26, 32, 12, 9, '#1d3345'); });
  at(320, 448, 128, 64, () => { R(0, 0, 128, 64, '#b98f5e'); for (let k = 0; k < 320; k++) R(r() * 128, r() * 64, 1.4, 1.4, r() > 0.5 ? '#a37a4b' : '#cda574'); [['#f4ecd9', 8, 8, 26, 32], ['#f2c45f', 42, 6, 18, 18], ['#8fc3b4', 66, 10, 18, 18], ['#f4ecd9', 92, 8, 28, 22], ['#e58f62', 46, 34, 18, 18], ['#f4ecd9', 74, 36, 36, 22]].forEach(([c, x, y, w, h]) => { R(+x, +y, +w, +h, String(c)); for (let k = 0; k < +h / 7 - 1; k++) R(+x + 3, +y + 6 + k * 6, +w - 8, 1.6, '#5d6a6c'); dot(+x + +w / 2, +y + 2, 2, '#a83a24'); }); });
  at(448, 448, 64, 64, () => { R(0, 0, 64, 64, '#c98d4e'); const quad = (p: number[], c: string) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
    quad([0, 64, 64, 64, 42, 42, 22, 42], '#8a5630'); quad([0, 0, 22, 20, 22, 42, 0, 64], '#d9a05c'); quad([64, 0, 42, 20, 42, 42, 64, 64], '#b97b40'); quad([0, 0, 64, 0, 42, 20, 22, 20], '#f0c488'); R(22, 20, 20, 22, '#ffe2ad'); R(27, 25, 10, 17, '#fff4d6'); quad([14, 64, 50, 64, 38, 42, 26, 42], '#7c2f26'); for (const [x, y, w, h] of [[6, 16, 7, 26], [51, 16, 7, 26]]) R(x, y, w, h, '#a56a38'); for (const k of [6, 13]) R(28 - k, 4 + k * 0.4, 8 + k * 2, 2.4, '#fff1cc'); });
  return texture(cv);
}

// ---------------------------------------------------------------- the evening outside the windows

/** A dusk sky over the city, painted once. Windows show a piece of it each, so no two look alike. */
export function skySheet(): Texture {
  const cv = canvas(1024, 512); if (!cv) return texture(null);
  const g = cv.g, r = rng(23), sky = g.createLinearGradient(0, 0, 0, 512); for (const [t, c] of [[0, '#2b3a63'], [0.3, '#5a5583'], [0.52, '#a8697b'], [0.68, '#e08a63'], [0.8, '#f3b077']] as const) sky.addColorStop(t, c); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
  g.filter = 'blur(9px)'; for (let i = 0; i < 13; i++) { g.fillStyle = `rgba(255,${176 + Math.floor(r() * 40)},150,${0.1 + r() * 0.13})`; g.beginPath(); g.ellipse(r() * 1024, 70 + r() * 220, 70 + r() * 120, 7 + r() * 11, 0, 0, 7); g.fill(); } g.filter = 'none';
  const row = (base: number, low: number, high: number, wide: number, color: string, lit: number, pane: number) => { // one line of roofs, near ones darker and with larger windows
    for (let x = -20; x < 1034;) { const w = wide * (0.7 + r() * 0.8), h = low + r() * (high - low), y = base - h, top = Math.floor(r() * 4); g.fillStyle = color; g.fillRect(x, y, w + 1, 512 - y);
      if (top === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - w * 0.42); g.lineTo(x + w, y); g.fill(); } else if (top === 1) g.fillRect(x + w * 0.22, y - 15, w * 0.56, 16); else if (top === 2) { g.fillRect(x + w * 0.18, y - 10, w * 0.64, 11); g.fillRect(x + w * 0.47, y - 40, 4, 34); }
      if (pane) for (let q = y + 18; q < base - 6; q += pane * 2.3) for (let u = x + pane * 0.9; u < x + w - pane * 1.4; u += pane * 2) if (r() < lit) { g.fillStyle = ['#ffc470', '#ffab57', '#ffd896'][Math.floor(r() * 3)]; g.fillRect(u, q, pane, pane * 1.3); }
      x += w; } };
  row(400, 40, 120, 46, '#7d5a72', 0, 0); row(440, 60, 190, 74, '#4a4263', 0.16, 11); row(500, 40, 150, 104, '#232a45', 0.24, 16);
  return texture(cv);
}

// ---------------------------------------------------------------- made fresh for each building: contact shadows and nameplates

export const plateUV = (f: number): Rect => inset((f % 2) * 256, 384 + Math.floor(f / 2) * 64, 256, 64, 512, 576), signUV: Rect = inset(0, 512, 512, 64, 512, 576);
/** Soft shadows where furniture meets the floor (one band per floor) and an engraved name for each floor. */
export function roomSheet(floors: string[], rooms: Room[], slots: Slot[], extra: { floor: number; x: number; z: number; hx: number; hz: number }[], sign = ''): Texture {
  const cv = canvas(512, 576); if (!cv) return texture(null, false);
  const g = cv.g; g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 384);
  floors.forEach((_, f) => {
    const { x0, x1, zb, zf } = rooms[f], sx = 512 / (x1 - x0), sz = 96 / (zf - zb); g.save(); g.beginPath(); g.rect(0, f * 96, 512, 96); g.clip(); g.shadowOffsetX = 2000;
    const drop = (x: number, z: number, hx: number, hz: number, a: number, blur: number) => {
      g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur; g.fillStyle = '#000';
      g.beginPath(); g.roundRect((x - hx - x0) * sx - 2000, (z - hz - zb) * sz + f * 96, hx * 2 * sx, hz * 2 * sz, 8); g.fill();
    };
    for (const s of slots) if (s.floor === f) { drop(s.x, s.z, s.hx * 0.86, s.hz * 0.8, 0.42, 16); drop(s.x, s.z, s.hx * 0.7, s.hz * 0.6, 0.4, 6); }
    for (const s of extra) if (s.floor === f) { drop(s.x, s.z, s.hx, s.hz, 0.42, 12); drop(s.x, s.z, s.hx * 0.8, s.hz * 0.8, 0.35, 5); }
    g.restore();
  });
  floors.forEach((name, f) => {
    g.save(); g.translate((f % 2) * 256, 384 + Math.floor(f / 2) * 64); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 34; g.font = `700 ${px}px ${FONT}`;
    while (g.measureText(name).width > 232 && px > 14) g.font = `700 ${--px}px ${FONT}`;
    g.fillText(name, 128, 35); g.restore();
  });
  g.save(); g.translate(0, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 58; g.font = `800 ${px}px ${FONT}`; while (g.measureText(sign).width > 480 && px > 20) g.font = `800 ${--px}px ${FONT}`; g.fillText(sign, 256, 36); g.restore();
  return texture(cv, false);
}
