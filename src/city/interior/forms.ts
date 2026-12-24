import { ART, Scr } from './art';
import { K, paint, type Part } from './geo';
import { AMBER, BLACK, BRASS, CREAM, DARK, DTEAL, fabric, GREEN, INK, IRON, Kit, NAVY, OAK, OAKV, PALE, PICTURE, RED, SHEET, SILVER, STEEL, TEAL, WALNUT, WALNUTV, WHITE } from './props';
import { clockFace, crate, disc, flat, PIECES, Spot, type PieceName } from './pieces';
import type { FormName } from './names';
import type { Slot } from './plan';

/**
 * Things that look like what they are called. A diary is a book and a gauge has a needle, whatever kind of item the story made of it.
 * Every form is at most 1.4 wide, 0.9 deep and 1.9 high and stands around (0, 0, 0), looking toward +z.
 */

type Make = (k: Kit, p: Part, s: Slot, r: () => number, spot: Spot) => void;
const PI = Math.PI, YELLOW = paint('#d9a233', K.Gloss), PLATED = paint('#5d6c74', K.Metal), PAPER = paint('#cfc3a6'), LEAF = paint('#d6cbb0'), FACE = paint('#cfc8b8', K.Art);
const piece = (name: PieceName): Make => (_k, _p, _s, _r, spot) => PIECES[name].make(spot);
/** A post with a sloping top, for something to read or to press. */
const lectern = (k: Kit, wood = WALNUT) => { const b = k.b; b.box(0, 0, 0, 0.66, 0.07, 0.5, wood, 0.02); b.box(0, 0.07, 0, 0.5, 0.05, 0.36, wood, 0.015); b.box(0, 0.12, -0.02, 0.2, 0.84, 0.16, wood, 0.02); b.box(0, 0.93, -0.02, 0.34, 0.06, 0.26, wood, 0.015); };

export const FORMS = {
  gauge: (_k, _p, _s, _r, s) => { // one big needle, two small ones, and a pipe that ends in them
    const b = s.b, dial = (x: number, y: number, z: number, R: number, o: number) => { flat(b, x, y, z - 0.07, R * 1.14, R * 1.1, 0.09, BRASS, 26); disc(b, x, y, z + 0.022, R, FACE, ART.gauge, 28); s.move(x, y, z + 0.034, (q) => { q.box(0, -R * 0.16, 0, R * 0.09, R * 0.92, 0.01, RED, 0); q.ball(0, 0, 0.006, R * 0.1, R * 0.1, 0.014, BRASS, 10); }, (q, m) => { q.node.rotation.z = -0.5 + Math.sin(m.mt * 0.7 + o) * 0.28 + Math.sin(m.mt * 2.3 + o) * 0.05 + m.dead * 1.6; }); };
    b.box(0, 0, 0, 0.94, 0.1, 0.6, PLATED, 0.02); b.box(0, 0.1, -0.05, 0.7, 0.62, 0.4, paint('#3f6a64', K.Metal), 0.035); for (const x of [-0.26, 0.26]) for (const y of [0.18, 0.62]) b.ball(x, y, 0.155, 0.022, 0.022, 0.014, BRASS, 6); b.rod([0, 0.7, -0.05], [0, 0.94, -0.05], 0.06, BRASS, 0.05, 12);
    dial(0, 1.32, 0, 0.4, 1); dial(-0.17, 0.42, 0.18, 0.12, 2.4); dial(0.17, 0.42, 0.18, 0.12, 4.1); for (const x of [-0.42, 0.42]) b.tube([[x * 0.7, 0.62, -0.1], [x, 0.8, -0.1], [x, 1.2, -0.1], [x * 0.86, 1.3, -0.08]], 0.028, BRASS, 0.1, 7);
  },
  wind: (_k, _p, _s, _r, s) => { // cups that turn in the wind, and how fast that is
    FORMS.gauge(_k, _p, _s, _r, s); s.b.rod([0, 1.74, -0.05], [0, 1.9, -0.05], 0.02, IRON, 0.02, 6); s.move(0, 1.9, -0.05, (q) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; q.rod([0, 0, 0], [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], 0.012, IRON, 0.012, 5); q.ball(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32, 0.075, 0.075, 0.075, RED, 10); } q.ball(0, 0, 0, 0.04, 0.04, 0.04, BRASS, 8); }, (q, m) => { q.node.rotation.y = m.mt * 4; });
  },
  book: (k, _p, s) => { // a heavy book, open at today
    const b = k.b, cover = fabric(['#7c3527', '#24505a', '#2c4257', '#6b4f2f'][s.seed % 4]); lectern(k); b.at(0, 1.02, 0.03, () => {
      b.box(0, 0, 0, 1.0, 0.045, 0.62, WALNUT, 0.015); b.box(0, 0.045, 0.3, 0.9, 0.04, 0.03, BRASS, 0.008); b.box(0, 0.045, -0.02, 0.88, 0.022, 0.54, cover, 0.01);
      for (const m of [-1, 1]) { b.at(m * 0.21, 0.066, -0.02, () => { for (let i = 0; i < 4; i++) b.box(m * -i * 0.006, i * 0.013, 0, 0.4 - i * 0.012, 0.012, 0.48, i % 2 ? LEAF : PAPER, 0); for (let i = 0; i < 9; i++) b.box(-0.02 + (i % 3) * 0.012, 0.053, -0.18 + i * 0.043, 0.28 - ((i * 5) % 4) * 0.03, 0.002, 0.011, INK, 0); }, 0, 1, 0, m * 0.04); } b.box(0.04, 0.12, 0.1, 0.03, 0.003, 0.5, fabric('#a8402c'), 0);
      b.at(0.36, 0.13, 0.06, () => { b.rod([0, 0, 0], [0.12, 0.02, -0.22], 0.011, BRASS, 0.009, 6); b.rod([0, 0, 0], [-0.02, -0.004, 0.035], 0.008, INK, 0.002, 5); });
    }, 0, 1, 0.42); b.cyl(-0.42, 1.18, -0.2, 0.05, 0.06, 0.07, NAVY, 10); b.cyl(-0.42, 1.25, -0.2, 0.025, 0.03, 0.02, BRASS, 8); b.box(-0.42, 1.14, -0.2, 0.14, 0.04, 0.14, WALNUT, 0.01);
  },
  siren: (k, p, s, _r, spot) => { // a bell, a red lamp and a horn on a post
    const b = k.b; b.box(0, 0, 0, 0.62, 0.08, 0.5, IRON, 0.02); b.box(0, 0.08, -0.02, 0.42, 1.0, 0.24, RED, 0.03); b.box(0, 0.2, 0.105, 0.32, 0.36, 0.02, CREAM, 0.008); b.card(0, 0.44, 0.117, 0.28, 0.1, paint('#ffffff', K.Art), ART.stripes); for (let i = 0; i < 3; i++) b.box(0, 0.25 + i * 0.035, 0.117, 0.22 - i * 0.03, 0.012, 0.004, INK, 0); b.rod([0, 1.08, -0.02], [0, 1.34, -0.02], 0.04, IRON, 0.04, 8);
    flat(b, 0, 0.82, 0.12, 0.15, 0.13, 0.06, BRASS, 20); flat(b, 0, 0.82, 0.17, 0.05, 0.03, 0.05, IRON, 12); for (const m of [-1, 1]) b.at(m * 0.1, 1.36, 0, () => { b.lathe(0, 0, 0, [[0.05, 0], [0.06, 0.12], [0.17, 0.3], [0.16, 0.3], [0, 0.14]], YELLOW, 16); }, 0, 1, 0.35, -m * 1.25);
    b.cyl(0, 1.4, -0.02, 0.13, 0.14, 0.05, IRON, 18); spot.move(0, 1.45, -0.02, (q) => { q.lathe(0, 0, 0, [[0.11, 0], [0.11, 0.14], [0.08, 0.2], [0, 0.22]], paint('#ff5038', K.Lamp, 0.9), 16); q.box(0.085, 0.03, 0, 0.03, 0.12, 0.1, paint('#ffd0a8', K.Lamp, 1.6), 0.01); }, (q, m) => { q.node.rotation.y = m.mt * 1.6; }); k.halo(p, s.floor, 0, 1.56, 0.08, 0.5, '#ff5a3c', 0.5);
  },
  stop: (k, p, s, _r, spot) => { // big, red and never to be used for fun
    const b = k.b; b.box(0, 0, 0, 0.72, 0.07, 0.6, IRON, 0.02); b.box(0, 0.07, -0.02, 0.4, 0.82, 0.32, YELLOW, 0.03); for (let i = 0; i < 4; i++) b.at(0, 0.18 + i * 0.16, 0.142, () => b.box(0, 0, 0, 0.36, 0.06, 0.006, BLACK, 0), 0, 1, 0, 0.45);
    b.at(0, 0.89, 0, () => { b.box(0, 0, 0, 0.72, 0.09, 0.56, YELLOW, 0.03); b.cyl(0, 0.09, 0, 0.23, 0.25, 0.03, CREAM, 28); b.cyl(0, 0.12, 0, 0.1, 0.1, 0.05, SILVER, 18); }, 0, 1, 0.5); spot.move(0, 1.04, 0.075, (q) => q.at(0, 0, 0, () => q.lathe(0, 0, 0, [[0.09, -0.02], [0.17, 0.02], [0.185, 0.07], [0.15, 0.125], [0, 0.145]], paint('#d8281c', K.Gloss), 28), 0, 1, 0.5), (q, m) => { const u = 1 + Math.sin(m.t * 2.2) * 0.015; q.node.scale.set(u, u, u); });
    b.rod([-0.3, 1.0, -0.2], [-0.3, 1.5, -0.24], 0.018, IRON, 0.018, 6); b.rod([0.3, 1.0, -0.2], [0.3, 1.5, -0.24], 0.018, IRON, 0.018, 6); b.box(0, 1.38, -0.24, 0.74, 0.3, 0.03, RED, 0.02); b.box(0, 1.46, -0.222, 0.62, 0.05, 0.004, WHITE, 0); b.box(0, 1.55, -0.222, 0.44, 0.05, 0.004, WHITE, 0); k.halo(p, s.floor, 0, 1.14, 0.16, 0.6, '#ff4a34', 0.45);
  },
  lever: (k, _p, s, _r, spot) => { // a switch you need your whole arm for
    const b = k.b; b.box(0, 0, 0, 0.9, 0.08, 0.5, IRON, 0.02); for (const x of [-0.36, 0.36]) b.box(x, 0.08, -0.12, 0.08, 1.62, 0.08, IRON, 0.015); b.box(0, 0.5, -0.12, 0.86, 1.2, 0.07, paint('#30363a', K.Gloss), 0.03); for (const y of [0.72, 1.4]) for (const x of [-0.2, 0.2]) { b.box(x, y, -0.04, 0.1, 0.12, 0.12, BRASS, 0.012); b.box(x, y + 0.03, 0.03, 0.03, 0.1, 0.1, BRASS, 0.004); }
    spot.move(0, 0.8, 0.03, (q) => { for (const x of [-0.2, 0.2]) q.box(x, 0, 0, 0.05, 0.66, 0.03, BRASS, 0.008); q.box(0, 0.6, 0, 0.5, 0.07, 0.05, WALNUTV, 0.02); q.rod([0, 0.64, 0.02], [0, 0.72, 0.3], 0.03, IRON, 0.03, 8); q.ball(0, 0.73, 0.34, 0.075, 0.075, 0.075, RED, 14); }, (q, m) => { q.node.rotation.x = 0.16 + Math.sin(m.t * 0.6) * 0.02 + m.shut * 0.7; }); b.card(0, 0.6, -0.083, 0.44, 0.1, paint('#ffffff', K.Art), ART.stripes); for (const [x, c] of [[-0.3, GREEN], [0.3, s.seed % 2 ? AMBER : RED]] as const) b.ball(x, 1.62, -0.07, 0.035, 0.035, 0.025, c, 10);
  },
  phone: (k, p, s) => { // a telephone and the book with the numbers
    const b = k.b; b.box(0, 0.6, 0, 1.1, 0.05, 0.6, WALNUT, 0.02); b.box(0, 0.46, 0, 1.0, 0.14, 0.5, WALNUT, 0.02); b.at(0, 0, 0, () => k.legs(0.94, 0.44, 0.46, 0.05, BRASS)); k.front(0, 0.47, 0.25, 0.4, 0.12, WALNUT, 'knob'); const c = [RED, DTEAL, BLACK][s.seed % 3];
    b.at(-0.2, 0.65, 0, () => { b.lathe(0, 0, 0, [[0.24, 0], [0.25, 0.03], [0.18, 0.12], [0.12, 0.2], [0, 0.21]], c, 20); b.at(0, 0.12, 0.13, () => { flat(b, 0, 0, 0, 0.115, 0.11, 0.025, BRASS, 20); disc(b, 0, 0, 0.027, 0.1, PICTURE, ART.dial, 20); }, 0, 1, -0.7); for (const m of [-1, 1]) { b.box(m * 0.1, 0.2, 0, 0.05, 0.09, 0.1, c, 0.012); b.lathe(m * 0.2, 0.26, 0, [[0.05, -0.04], [0.075, -0.02], [0.06, 0.05], [0, 0.06]], c, 12); } b.rod([-0.18, 0.31, 0], [0.18, 0.31, 0], 0.036, c, 0.036, 10); }, 0.25);
    b.at(0.32, 0.65, 0.02, () => { b.box(0, 0, 0, 0.34, 0.05, 0.44, fabric('#24505a'), 0.012); b.box(0.01, 0.05, 0, 0.31, 0.03, 0.41, SHEET, 0); for (let i = 0; i < 7; i++) b.box(-0.02, 0.081, -0.15 + i * 0.05, 0.22, 0.002, 0.014, INK, 0); }, -0.2); k.deskLamp(p, s.floor, 0.46, 0.65, -0.2, BRASS, -0.5);
  },
  radio: (k, p, s, _r, spot) => { // the set the drivers talk to
    const b = k.b, wood = [WALNUT, OAK][s.seed % 2]; b.box(0, 0, 0, 1.2, 0.68, 0.5, wood, 0.03); for (const x of [-0.3, 0.3]) k.front(x, 0.08, 0.25, 0.54, 0.5, wood, 'knob'); b.box(0, 0.68, 0, 1.28, 0.05, 0.56, BRASS, 0.012);
    b.box(-0.12, 0.73, -0.04, 0.86, 0.56, 0.36, paint('#4d6b52', K.Metal), 0.035); b.box(-0.3, 0.82, 0.142, 0.4, 0.36, 0.012, IRON, 0.01); for (let i = 0; i < 7; i++) b.box(-0.3, 0.85 + i * 0.045, 0.15, 0.35, 0.018, 0.008, BRASS, 0); b.box(0.12, 1.06, 0.142, 0.32, 0.14, 0.012, paint('#ffd9a0', K.Lamp, 0.7), 0.004); spot.move(0.12, 1.07, 0.158, (q) => q.box(0, 0, 0, 0.012, 0.12, 0.004, RED, 0), (q, m) => { q.node.position.x += 0; q.node.position.x = Math.sin(m.mt * 0.8) * 0.12; }); for (const x of [0.02, 0.13, 0.24]) { flat(b, x, 0.9, 0.14, 0.04, 0.035, 0.04, CREAM, 12); }
    b.rod([0.24, 1.29, -0.12], [0.36, 1.88, -0.16], 0.012, SILVER, 0.006, 6); b.at(0.46, 0.73, 0.08, () => { b.cyl(0, 0, 0, 0.09, 0.1, 0.03, IRON, 14); b.tube([[0, 0.03, 0], [0, 0.22, -0.02], [0, 0.34, 0.08]], 0.014, BRASS, 0.08, 6); b.at(0, 0.36, 0.1, () => flat(b, 0, 0, 0, 0.055, 0.045, 0.09, SILVER, 14), -0.3); }); k.halo(p, s.floor, 0.12, 1.13, 0.2, 0.4, '#ffbe6a', 0.5);
  },
  clock: (k, _p, _s, _r, spot) => { // what has to happen, and when
    const b = k.b; b.box(0, 0, 0, 0.8, 0.12, 0.46, WALNUT, 0.025); b.box(0, 0.12, -0.02, 0.62, 0.86, 0.34, WALNUT, 0.02); b.box(0, 0.2, 0.152, 0.4, 0.7, 0.012, INK, 0.006); b.box(0, 0.98, -0.02, 0.78, 0.07, 0.42, BRASS, 0.015); b.box(0, 1.05, -0.02, 0.92, 0.78, 0.34, WALNUT, 0.06); clockFace(b, 0, 1.45, 0.17, 0.34); b.at(0, 1.83, -0.02, () => { b.box(0, 0, 0, 0.6, 0.05, 0.3, BRASS, 0.012); });
    spot.move(0, 0.9, 0.17, (q) => { q.rod([0, 0, 0], [0, -0.5, 0], 0.012, BRASS, 0.012, 6); q.ball(0, -0.54, 0, 0.09, 0.09, 0.025, BRASS, 16); }, (q, m) => { q.node.rotation.z = Math.sin(m.mt * 3.1) * 0.16; });
  },
  badges: (k, p, s) => { // cards on hooks, each with a face
    const b = k.b; b.box(0, 0, 0, 1.1, 0.08, 0.42, IRON, 0.02); for (const x of [-0.5, 0.5]) b.box(x, 0.08, -0.04, 0.07, 1.68, 0.07, WALNUTV, 0.012); b.box(0, 0.62, -0.05, 1.04, 1.12, 0.05, fabric('#2f5a55'), 0.012); b.box(0, 1.72, -0.04, 1.14, 0.1, 0.1, WALNUT, 0.015); b.box(0, 0.54, 0.02, 1.08, 0.05, 0.26, WALNUT, 0.012);
    const gap = s.seed % 9; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x = -0.36 + i * 0.24, y = 1.6 - j * 0.34; b.ball(x, y, -0.01, 0.018, 0.018, 0.018, BRASS, 6); if (j * 4 + i === gap) continue; const o = x * 5 + y; const q = k.part(p, s.floor, x, y, 0.006, () => { for (const m of [-1, 1]) b.rod([0, 0, 0], [m * 0.03, -0.08, 0], 0.006, fabric(['#a8402c', '#2f6d6a', '#c39a55'][(i + j) % 3]), 0.006, 3); b.box(0, -0.25, 0, 0.15, 0.17, 0.01, WHITE, 0); b.box(0, -0.12, 0.006, 0.13, 0.03, 0.002, [RED, TEAL, YELLOW][(i + j) % 3], 0); b.ball(0, -0.165, 0.007, 0.024, 0.027, 0.003, paint(['#c98d63', '#8d5a3a', '#e0b08a'][(i * 2 + j) % 3]), 8); b.box(0, -0.235, 0.006, 0.09, 0.012, 0.002, INK, 0); }); k.anim((m) => { q.node.rotation.z = Math.sin(m.t * 1.2 + o) * 0.05; }); }
    b.box(-0.28, 0.59, 0.03, 0.2, 0.05, 0.14, RED, 0.01); b.rod([0.2, 0.59, 0.03], [0.2, 0.74, 0.03], 0.03, WALNUTV, 0.022, 8); b.ball(0.2, 0.76, 0.03, 0.045, 0.04, 0.045, WALNUTV, 10); b.box(0.2, 0.59, 0.03, 0.14, 0.035, 0.09, BRASS, 0.006);
  },
  sticky: (k, p, s, r) => { // the password, where everybody can read it
    const b = k.b, top = [OAK, PALE][s.seed % 2]; b.box(0, 0.7, 0, 1.24, 0.05, 0.7, top, 0.02); for (const x of [-0.54, 0.54]) for (const z of [-0.28, 0.28]) b.box(x, 0, z, 0.06, 0.7, 0.06, OAKV, 0.01); b.cyl(0, 0.75, -0.16, 0.14, 0.15, 0.02, IRON, 16); b.box(0, 0.76, -0.18, 0.07, 0.2, 0.04, IRON, 0.01); k.screen(0, 1.0, -0.13, 0.8, 0.52, Scr.Login, INK, 0.05); b.box(0, 0.75, 0.16, 0.5, 0.026, 0.17, CREAM, 0.01);
    const note = (x: number, y: number, z: number, w: number, a: number, hex: string) => b.at(x, y, z, () => { b.box(0, -w, 0, w, w, 0.006, paint(hex), 0); for (let i = 0; i < 3; i++) b.box(-w * 0.04, -w * 0.32 - i * w * 0.2, 0.004, w * (0.72 - i * 0.14), w * 0.075, 0.002, INK, 0); }, 0, 1, -0.05, a); note(0.33, 1.6, -0.08, 0.25, -0.12, '#ffe071'); note(-0.37, 1.26, -0.08, 0.17, 0.1, '#ffb0a0'); k.halo(p, s.floor, 0.33, 1.48, 0.0, 0.42, '#ffe28a', 0.45); k.mug(-0.45, 0.75, 0.12, TEAL); k.papers(0.44, 0.75, 0.12, r, 3);
  },
  envelope: (k, p, s) => { // behind glass, to be broken on the worst day
    const b = k.b; lectern(k); b.box(0, 0.99, 0, 0.94, 0.07, 0.5, WALNUT, 0.02); b.at(0, 1.08, -0.02, () => { b.box(0, 0, 0, 0.62, 0.42, 0.03, PAPER, 0.004); b.card(0, 0.21, 0.017, 0.58, 0.38, PICTURE, ART.envelope); flat(b, 0, 0.18, 0.02, 0.07, 0.065, 0.02, paint('#a32a1e', K.Gloss), 16); }, 0, 1, -0.16); for (const x of [-0.42, 0.42]) for (const z of [-0.2, 0.2]) b.rod([x, 1.06, z], [x, 1.62, z], 0.014, BRASS, 0.014, 6); b.box(0, 1.62, 0, 0.9, 0.04, 0.46, BRASS, 0.012);
    b.at(0.56, 0.98, 0.12, () => { b.rod([0, 0, 0], [0, 0.3, 0], 0.016, WALNUTV, 0.014, 6); b.box(0, 0.28, 0, 0.14, 0.06, 0.06, RED, 0.01); }); k.halo(p, s.floor, 0, 1.3, 0.12, 0.7, '#ffd9a0', 0.4);
  },
  curtain: (_k, _p, _s, _r, s) => { // two posts, and beams that nobody may cross
    const b = s.b; for (const x of [-0.56, 0.56]) { b.box(x, 0, 0, 0.26, 0.08, 0.36, IRON, 0.02); b.box(x, 0.08, 0, 0.16, 1.6, 0.18, YELLOW, 0.025); b.box(x - Math.sign(x) * 0.082, 0.24, 0, 0.012, 1.3, 0.08, BLACK, 0); b.box(x, 1.68, 0, 0.2, 0.06, 0.22, IRON, 0.015); b.ball(x, 1.78, 0, 0.05, 0.05, 0.05, GREEN, 10); }
    for (let i = 0; i < 9; i++) s.move(0, 0.32 + i * 0.145, 0, (q) => q.box(0, 0, 0, 0.96, 0.012, 0.012, paint('#ff5a44', K.Led, 1.7), 0), (q, m) => { q.node.scale.set(1, 0.7 + 0.5 * Math.sin(m.mt * 3 + i * 0.7) ** 2, m.dead > 0.5 ? 0.001 : 1); });
  },
  crate: (k, _p, s) => { // clipboards and radios, for the day the screens go dark
    const b = k.b; crate(b, 0, 0, 0, 1.2, 0.62, 0.72); b.box(0, 0.6, 0, 1.1, 0.03, 0.62, DARK, 0); b.at(0, 0.62, -0.38, () => b.box(0, 0, 0, 1.2, 0.68, 0.05, PALE, 0.012), 0, 1, -0.1);
    for (let i = 0; i < 4; i++) b.at(-0.4 + i * 0.13, 0.62, 0.04, () => { b.box(0, 0, 0, 0.032, 0.42, 0.32, i % 2 ? OAKV : WALNUTV, 0.006); b.box(0.02, 0.03, 0, 0.008, 0.35, 0.27, SHEET, 0); b.box(0.02, 0.36, 0, 0.03, 0.05, 0.12, SILVER, 0.006); }, 0.08, 1, 0, -0.12 - i * 0.03);
    for (let i = 0; i < 4; i++) b.at(0.18 + i * 0.125, 0.62, 0.02 + (i % 2) * 0.08, () => { b.box(0, 0, 0, 0.09, 0.34, 0.13, [YELLOW, BLACK][(i + s.seed) % 2], 0.014); b.rod([-0.02, 0.34, 0.03], [-0.02, 0.58, 0.03], 0.012, BLACK, 0.008, 6); b.box(0.0, 0.2, 0.067, 0.06, 0.08, 0.004, SILVER, 0); b.ball(0.025, 0.31, 0.067, 0.01, 0.01, 0.006, GREEN, 6); }, 0.1 * i);
  },
  cable: (_k, _p, _s, _r, s) => { // thick cables into a cabinet, and power running through them
    const b = s.b, C = [RED, INK, YELLOW]; b.box(0, 0, -0.08, 1.24, 0.12, 0.6, PLATED, 0.02); b.box(0.24, 0.12, -0.1, 0.72, 1.5, 0.42, paint('#6d7f80', K.Metal), 0.035); b.box(0.24, 0.18, 0.115, 0.62, 1.36, 0.02, paint('#7e9192', K.Metal), 0.015); b.at(0.24, 1.2, 0.13, () => b.plate(0, 0, 0, [[-0.13, -0.1], [0.13, -0.1], [0, 0.14]], 0.012, YELLOW)); b.at(0.24, 1.2, 0.143, () => b.plate(0, 0, 0, [[-0.01, 0.07], [-0.04, -0.01], [-0.005, -0.01], [-0.025, -0.075], [0.035, 0.015], [0.0, 0.015], [0.025, 0.07]], 0.004, BLACK)); b.box(0.5, 0.8, 0.13, 0.04, 0.16, 0.03, BRASS, 0.008);
    for (let i = 0; i < 3; i++) { const x = -0.5 + i * 0.13; b.tube([[x, 1.86, -0.24], [x, 0.9, -0.2], [x, 0.42 + i * 0.08, 0.02], [-0.04, 0.42 + i * 0.13, 0.02]], 0.042, C[i], 0.18, 9); for (const y of [1.5, 1.06]) b.box(x, y, -0.235, 0.12, 0.05, 0.08, IRON, 0.008); s.move(0, 0, 0, (q) => q.ball(0, 0, 0, 0.022, 0.05, 0.022, paint('#ffdf9a', K.Lamp, 1.5), 7), (q, m) => { const u = (m.mt * 0.5 + i * 0.33) % 1; q.node.position.set(x, 1.8 - u * 0.8, -0.165); q.node.scale.setScalar(m.dead > 0.5 ? 0.001 : 1); }); } for (const [x, c] of [[0.08, GREEN], [0.2, GREEN], [0.32, AMBER]] as const) b.ball(x, 1.46, 0.13, 0.026, 0.026, 0.016, c, 8);
  },
  software: (k, _p, s) => { // boxes with a check mark: these may be used
    const b = k.b, C = ['#2f6d6a', '#c39a55', '#8d3c2d', '#33506a', '#ddcfae']; for (const x of [-0.62, 0.62]) b.box(x, 0, 0, 0.06, 1.8, 0.42, WALNUT, 0.012); b.box(0, 0, -0.2, 1.2, 1.8, 0.03, DARK, 0); for (let j = 0; j < 5; j++) { b.box(0, j * 0.435, 0, 1.24, 0.04, 0.42, WALNUT, 0.01); if (j > 3) break; for (let i = 0; i < 5; i++) { if ((i * 3 + j + s.seed) % 7 === 0) continue; const x = -0.46 + i * 0.23, h = 0.3 + ((i + j) % 3) * 0.03; b.box(x, j * 0.435 + 0.04, 0.03, 0.19, h, 0.26, fabric(C[(i + j * 2) % 5]), 0.008); b.box(x, j * 0.435 + 0.1, 0.162, 0.13, 0.13, 0.004, SHEET, 0); b.rod([x - 0.03, j * 0.435 + 0.165, 0.168], [x - 0.005, j * 0.435 + 0.135, 0.168], 0.009, GREEN, 0.009, 4); b.rod([x - 0.005, j * 0.435 + 0.135, 0.168], [x + 0.045, j * 0.435 + 0.2, 0.168], 0.009, GREEN, 0.009, 4); } }
  },
  photos: (k, _p, s) => { // people, not machines
    const b = k.b; b.box(0, 0.12, 0, 1.3, 0.6, 0.44, WALNUT, 0.025); k.legs(1.2, 0.36, 0.14, 0.05, BRASS); for (const x of [-0.32, 0.32]) k.front(x, 0.16, 0.22, 0.6, 0.5, WALNUT, 'knob'); b.box(0, 0.72, 0, 1.38, 0.05, 0.5, WALNUT, 0.015); const art = ['portrait', 'harbor', 'leaf', 'portrait', 'wave'] as const;
    for (let i = 0; i < 4; i++) { const x = -0.5 + i * 0.33, z = i % 2 ? 0.08 : -0.08, w = i % 2 ? 0.24 : 0.28, h = i % 2 ? 0.28 : 0.36; b.at(x, 0.77, z, () => { b.box(0, 0, 0, w, h, 0.03, [BRASS, WALNUTV, SILVER, RED][(i + s.seed) % 4], 0.01); b.card(0, h / 2, 0.0165, w * 0.8, h * 0.82, PICTURE, ART[art[(i + s.seed) % 5]]); }, (i - 1.5) * -0.12, 1, -0.14); } k.picture(0, 1.6, -0.2, 0.8, 0.46, 'harbor', BRASS); b.box(0, 0.77, -0.21, 0.06, 0.62, 0.03, WALNUTV, 0.01);
  },
  drawings: (k, _p, s) => { // a big plan on a sloping table, and rolls of older ones
    const b = k.b, wood = [OAK, WALNUT][s.seed % 2]; for (const x of [-0.5, 0.5]) { b.rod([x, 0, 0.28], [x, 1.02, -0.18], 0.028, wood, 0.028, 7); b.rod([x, 0, -0.3], [x, 0.98, 0.14], 0.028, wood, 0.028, 7); } b.rod([-0.5, 0.42, 0.08], [0.5, 0.42, 0.08], 0.02, BRASS, 0.02, 6); b.at(0, 0.92, 0.12, () => { b.box(0, 0, 0, 1.36, 0.045, 0.94, wood, 0.015); b.at(0, 0.048, 0, () => b.card(0, 0, 0, 1.22, 0.8, PICTURE, ART.plan), 0, 1, -PI / 2); b.box(0, 0.045, 0.44, 1.2, 0.035, 0.04, BRASS, 0.008); b.at(0.3, 0.056, 0.1, () => b.box(0, 0, 0, 0.7, 0.012, 0.045, STEEL, 0), 0.5); b.rod([-0.34, 0.066, 0.2], [-0.16, 0.066, 0.05], 0.01, RED, 0.008, 6); }, 0, 1, 0.62);
    b.cyl(-0.5, 0, -0.18, 0.13, 0.13, 0.42, BRASS, 14); for (let i = 0; i < 4; i++) b.rod([-0.5 + Math.sin(i * 1.6) * 0.05, 0.1, -0.18 + Math.cos(i * 1.6) * 0.05], [-0.5 + Math.sin(i * 1.6) * 0.1, 0.78 + (i % 2) * 0.1, -0.18 + Math.cos(i * 1.6) * 0.08], 0.03, i % 2 ? SHEET : paint('#7fa3b5'), 0.03, 8);
  },
  cab: (k, p, s, r, spot) => { // a seat, two sticks and a pane of glass with the harbor far below
    const b = k.b, seat = fabric('#33383c'); b.box(0, 0, 0.1, 1.36, 0.06, 0.8, YELLOW, 0.02); b.at(0, 0.064, 0.3, () => b.card(0, 0, 0, 1.1, 0.36, paint('#ffffff', K.Art, 0.35), ART.harbor), 0, 1, -PI / 2); for (const x of [-0.56, 0, 0.56]) b.box(x, 0.06, 0.3, 0.035, 0.018, 0.4, IRON, 0); for (const z of [0.1, 0.5]) b.box(0, 0.06, z, 1.16, 0.018, 0.035, IRON, 0);
    b.box(0, 0.06, -0.12, 0.3, 0.28, 0.3, IRON, 0.02); b.box(0, 0.34, -0.1, 0.54, 0.11, 0.5, seat, 0.04); b.at(0, 0.42, -0.33, () => { b.box(0, 0, 0, 0.5, 0.74, 0.1, seat, 0.04); b.box(0, 0.76, 0, 0.3, 0.17, 0.1, seat, 0.035); }, 0, 1, -0.12);
    for (const m of [-1, 1]) { b.box(m * 0.4, 0.06, 0.02, 0.2, 0.54, 0.5, paint('#7e9192', K.Metal), 0.03); b.box(m * 0.4, 0.6, 0.02, 0.24, 0.04, 0.54, IRON, 0.012); for (let i = 0; i < 3; i++) b.ball(m * (0.35 + (i % 2) * 0.1), 0.645, -0.14 + i * 0.05, 0.02, 0.016, 0.02, [RED, GREEN, AMBER][i], 6); spot.move(m * 0.4, 0.64, 0.17, (q) => { q.lathe(0, 0, 0, [[0.05, 0], [0.03, 0.05], [0.012, 0.06]], BLACK, 10); q.rod([0, 0.04, 0], [0, 0.18, 0], 0.012, SILVER, 0.012, 6); q.ball(0, 0.2, 0, 0.036, 0.045, 0.036, m < 0 ? RED : BLACK, 10); }, (q, a) => { q.node.rotation.x = Math.sin(a.t * 0.9 + m) * 0.16; q.node.rotation.z = Math.sin(a.t * 0.7 - m * 2) * 0.12; }); }
    if (s.state !== 'taken' && s.state !== 'empty') k.person(p, s.floor, 0, 0.02, -0.06, 0.12, r, { sit: true, hands: 'type', drive: true });
  },
  recorder: piece('recorder'), boom: piece('barrier'),
} satisfies Record<FormName, Make>;

export function makeForm(k: Kit, p: Part, s: Slot, r: () => number, size: { w: number; h: number; d: number }): void {
  const fit = Math.min(1, size.w / 1.5, size.d / 1.04, size.h / 1.98), hold = k.b.newPart(p, 0, 0, s.wall ? -size.d / 2 + 0.47 * fit : 0); hold.node.scale.setScalar(fit);
  k.b.on(hold, s.floor, () => FORMS[s.form!](k, hold, s, r, new Spot(k, hold, s.floor, r)));
}
