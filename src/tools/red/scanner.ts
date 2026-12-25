import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { film } from './art';
import { family, kindOf, redTool } from './match';
import { bench, clamp, drag, holdKeys, INK, MONO, rank, short, stopper, surface, variant, type Open, type Spot, type Tool } from './shared';

/**
 * Move a beam over the glass and stay on faint echoes until they come into focus. Fast swings make noise.
 * Three screens: echoes that stand still, echoes that drift around, and a dark screen where they only show close to the beam.
 */

export const KINDS = ['still', 'drift', 'dark'] as const;
export type Kind = (typeof KINDS)[number];
export interface Signal { x: number; y: number; name: string; watched: boolean; focus: number }
export interface Scan { signals: Signal[]; aim: Spot; noise: number; time: number; limit: number; speed: number; kind: Kind; /** How fast everything drifts, in turns of the circle. */ spin: number }
const SAFE = 1.25, REACH = 0.24, WATCH = 0.17;

/** Watched spots never sit next to each other, so there is always a way around them. */
function ring(n: number, w: number, r: () => number): boolean[] { for (;;) { const k = shuffle([...Array(n).fill(false), ...Array(w).fill(true)] as boolean[], r); if (w < 2 || n < w || !k.some((x, i) => x && k[(i + 1) % k.length])) return k; } }
/** `real` names are shown as they are and set how many echoes there are. Otherwise the level decides. */
export function makeScan(seed: number, level: 0 | 1 | 2, names: string[], real = false, kind: Kind = 'still'): Scan {
  const r = dice(seed), n = real ? names.length : [3, 4, 5][level], w = [0, 1, 2][level], total = n + w, turn = r() * 6.283, kinds = ring(n, w, r), words = real ? names : shuffle(names, r);
  let k = 0; const signals = kinds.map((watched, i) => { const a = turn + ((i + (r() - 0.5) * 0.24) / total) * 6.283, d = 0.5 + r() * 0.26; return { x: Math.cos(a) * d, y: Math.sin(a) * d, name: watched ? 'Watched' : words[k++ % words.length], watched, focus: 0 }; });
  return { signals, aim: { x: 0, y: -0.12 }, noise: 0, time: 0, limit: [0, 40, 36][level] + n * 2 + (kind === 'dark' ? 10 : 0), speed: 0, kind, spin: kind === 'drift' ? [0.1, 0.13, 0.16][level] * (r() < 0.5 ? -1 : 1) : 0 };
}
/** The beam is heavy. It follows the hand, and a far target makes it swing fast. */
export function stepScan(s: Scan, want: Spot, dt: number): Signal | undefined {
  const dx = want.x - s.aim.x, dy = want.y - s.aim.y, d = Math.hypot(dx, dy), v = d < 0.003 ? 0 : Math.min(3, d * 6), go = d ? Math.min(1, (v * dt) / d) : 0;
  s.aim = { x: s.aim.x + dx * go, y: s.aim.y + dy * go }; s.speed = v; s.time += dt; if (v > SAFE) s.noise = clamp(s.noise + (v - SAFE) * dt * 0.42);
  if (s.spin) { const c = Math.cos(s.spin * dt), n = Math.sin(s.spin * dt); for (const q of s.signals) { const x = q.x * c - q.y * n; q.y = q.x * n + q.y * c; q.x = x; } }
  let found: Signal | undefined;
  for (const q of s.signals) {
    const far = Math.hypot(q.x - s.aim.x, q.y - s.aim.y);
    if (q.watched) { q.focus = clamp(q.focus + (far < 0.34 ? dt * 3 : -dt)); if (far < WATCH) s.noise = clamp(s.noise + dt * 0.3); }
    else if (q.focus < 1) { q.focus = clamp(q.focus + (far < REACH ? dt * (0.45 + 0.6 * (1 - far / REACH)) : -dt * 0.12)); if (q.focus >= 1) found = q; }
  }
  return found;
}
export const scanLeft = (s: Scan) => s.signals.filter((q) => !q.watched && q.focus < 1).length;
export const scanSkill = (s: Scan) => { const n = s.signals.filter((q) => !q.watched).length; return clamp(((n - scanLeft(s)) / n) * (1 - 0.6 * s.noise)); };

const SETS: Record<string, { names: string[]; ask: string }> = {
  'look-around': { names: ['Laptop', 'File store', 'Printer', 'Server', 'Admin door', 'Mail room', 'Camera'], ask: 'Look for machines.' },
  'study-defenses': { names: ['Empty guard post', 'Dark camera', 'Open gate', 'Blank log book', 'Silent alarm'], ask: 'Look for defenses.' },
  research: { names: ['Names', 'Suppliers', 'Job adverts', 'Hours', 'Photos', 'New system'], ask: 'Look for public facts.' },
  prep: { names: ['Build room', 'Signing desk', 'Test bench', 'Update list', 'Release day', 'Night shift'], ask: 'Learn how they ship.' },
  'listen-in': { names: ['First alarm', 'Suspect', 'Shift plan', 'Next step', 'Meeting', 'Phone list'], ask: 'Tune in to the security team.' },
};

const open: Open = (job, stage, done) => {
  const goal = () => `${set.ask} Catch all ${s.signals.filter((q) => !q.watched).length} signals: ${s.kind === 'dark' ? 'they only show near the beam. Stay on each one' : s.kind === 'drift' ? 'follow each one as it drifts' : 'move there slowly and stay on each one'} until it is clear.${s.signals.some((q) => q.watched) ? ' Avoid red.' : ''}`;
  const set = SETS[kindOf(job.move) === 'prep' ? 'prep' : family(job.move) ?? ''] ?? SETS['look-around'], level = rank(job.level), studies = family(job.move) === 'study-defenses',
    // What answers is what is really there. A company with few defenses shows its empty places instead.
    own = (studies || family(job.move) === 'look-around') && job.evidence ? job.evidence.lines.flatMap((l) => (l.who ? [short(l.who)] : [])) : [], truth = studies ? [...own, ...set.names.slice(0, Math.max(0, 3 - own.length))] : own, groups = truth.length ? Array.from({ length: Math.min(truth.length, [4, 5, 5][level]) }, (_, i) => truth.filter((_, k) => k % Math.min(truth.length, [4, 5, 5][level]) === i)) : [], all = (name: string, brief = false) => { const q = groups.find((x) => x[0] === name) ?? [name]; return brief && q.length > 1 ? `${q[0]} and ${q.length - 1} more` : q.join(', '); }, s = makeScan(job.seed, level, truth.length ? groups.map((q) => q[0]) : set.names, truth.length > 0, variant('scanner', job.seed, KINDS)), b = bench('scanner', job, stage, done, goal()), { life } = b, real = s.signals.filter((q) => !q.watched);
  const glass = h('div', { class: 'r-glass', tabindex: 0, role: 'group', 'aria-label': 'Scanner screen. Arrow keys move the beam. Stay on an echo to focus it.' }), list = h('ul', { class: 'r-found', 'aria-label': 'Found so far', 'aria-live': 'polite' }, ...real.map(() => h('li', {}, 'Unknown'))), noise = gauge('Noise', 0.6), score = h('p', { class: 'r-count' }, h('b', {}, '0'), ` of ${real.length}`, h('span', { class: 'wide' }, ' signals'));
  b.root.append(h('div', { class: 'r-work' }, glass, list), h('div', { class: 'r-foot' }, noise.el, score, h('button', { class: 'k-key', type: 'button', onclick: () => end() }, 'Stop here')));
  const c = surface(life, glass), R = () => Math.min(c.w, c.h) / 2 - 8, rim = (x: number, y: number) => { const d = Math.max(1, Math.hypot(x, y) / 0.97); return { x: x / d, y: y / d }; }; let want = { ...s.aim }, sweep = 0, warned = false, steering = false;
  const point = (p: Spot) => { want = rim((p.x - c.w / 2) / R(), (p.y - c.h / 2) / R()); };
  drag(life, glass, { start: point, move: point }); life.on<PointerEvent>(glass, 'pointermove', (e) => { if (e.pointerType !== 'mouse' || life.over) return; const r = glass.getBoundingClientRect(); point({ x: e.clientX - r.left, y: e.clientY - r.top }); b.wake(); }); const keys = holdKeys(life, glass, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']); glass.focus({ preventScroll: true });
  const end = () => {
    const left = scanLeft(s), what = truth.length ? studies ? 'Every defense' : (truth.length === 1 ? 'The one machine' : `All ${truth.length} machines`) : 'Every signal';
    b.end(scanSkill(s), left === 0 && s.noise < 0.3 ? `${what} showed up under slow, light touches, and slow looking hides in the normal hum of a real network.` : left === 0 ? 'You caught every signal, but fast sweeps knock on many doors at once, and that burst is what real alarms look for.' : s.noise > 0.5 ? 'You swung the beam too hard, and a rush of knocks from one machine is one of the clearest signs of an intruder.' : `You left ${left} ${left === 1 ? 'signal' : 'signals'} uncaught, and an intruder who does not know the map makes louder mistakes later.`);
  };
  let aid = 0; const next = () => real.filter((q) => q.focus < 1).sort((a, c) => Math.hypot(a.x - s.aim.x, a.y - s.aim.y) - Math.hypot(c.x - s.aim.x, c.y - s.aim.y))[0];
  b.assist(() => { aid = 1; b.say('One is hiding in the bright part of the screen. Go there slowly and stay.'); }, () => { aid = 2; b.say('Put the beam into the dashed ring and hold still.'); });
  life.tick((dt) => {
    if (!b.root.dataset.help) aid = 0;
    if (!life.over) {
      const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) { want = rim(s.aim.x + kx * 0.13, s.aim.y + ky * 0.13); steering = true; } else if (steering) { want = { ...s.aim }; steering = false; }
      const hit = b.live ? stepScan(s, want, dt) : undefined; noise.set(s.noise);
      if (hit) { b.progress(); job.sound.tap(); score.firstChild!.textContent = String(real.length - scanLeft(s)); [...list.children].forEach((li, i) => { const on = real[i].focus >= 1; li.toggleAttribute('data-on', on); li.textContent = on ? all(real[i].name, true) : 'Unknown'; }); const [head, ...rest] = all(hit.name).split(', '); b.say(rest.length ? `${head} answers. Behind it: ${rest.join(', ')}.` : `Found: ${head}.`); }
      if (!warned && s.signals.some((q) => q.watched && q.focus > 0.6)) { warned = true; b.say('Red is watched. It makes noise and is not one of yours. Go around it.'); }
      if (!scanLeft(s) || (b.timed && s.time > s.limit)) end();
    }
    if (real.some((q) => q.focus < 1 && q.focus > 0.45)) b.progress();
    sweep += dt; draw();
  });
  function draw() {
    const { g, w, h: H } = c, r = R(), X = w / 2, Y = H / 2; g.clearRect(0, 0, w, H);
    const scope = film('scanner-scope'), eye = film('scanner-watch'), towers = [1, 2, 3].map((k) => film(`scanner-echo-${k}`)); if (scope) g.drawImage(scope, X - r * 1.06, Y - r * 1.06, r * 2.12, r * 2.12); else for (const [color, more] of [[INK.brassDark, 7], [INK.brass, 5], [INK.glass, 0]] as const) { g.fillStyle = color; g.beginPath(); g.arc(X, Y, r + more, 0, 7); g.fill(); }
    g.save(); g.beginPath(); g.arc(X, Y, r, 0, 7); g.clip(); g.strokeStyle = INK.grid; g.lineWidth = 1; for (const k of [0.33, 0.66, 0.985]) { g.beginPath(); g.arc(X, Y, r * k, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(X - r, Y); g.lineTo(X + r, Y); g.moveTo(X, Y - r); g.lineTo(X, Y + r); g.stroke();
    for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283, k = i % 4 ? 0.95 : 0.9; g.beginPath(); g.moveTo(X + Math.cos(a) * r * k, Y + Math.sin(a) * r * k); g.lineTo(X + Math.cos(a) * r * 0.985, Y + Math.sin(a) * r * 0.985); g.stroke(); }
    const A = Math.atan2(s.aim.y, s.aim.x), D = Math.hypot(s.aim.x, s.aim.y), near = Math.max(0, ...real.filter((q) => q.focus < 1).map((q) => 1 - Math.hypot(q.x - s.aim.x, q.y - s.aim.y) / 0.5));
    const lost = aid && !life.over ? next() : undefined; if (lost && aid === 1) { const m = Math.atan2(lost.y, lost.x); g.fillStyle = 'rgba(240, 180, 92, .2)'; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r, m - 0.45, m + 0.45); g.fill(); } if (lost && aid === 2) { g.strokeStyle = INK.amber; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.arc(X + lost.x * r, Y + lost.y * r, r * 0.17, 0, 7); g.stroke(); g.setLineDash([]); }
    g.fillStyle = 'rgba(120, 200, 180, .1)'; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r, A - 0.2, A + 0.2); g.fill();
    const taken: [x: number, y: number, half: number][] = [];
    s.signals.forEach((q, i) => {
      const x = X + q.x * r, y = Y + q.y * r, ang = Math.abs(((Math.atan2(q.y, q.x) - A + 9.4248) % 6.2832) - 3.1416), lit = clamp(1 - ang / 0.7), blur = 1 - q.focus, size = r * 0.075;
      if (q.watched) { const p = 0.5 + 0.5 * Math.sin(sweep * 7); g.globalAlpha = 0.28 + lit * 0.2 + q.focus * 0.5; g.strokeStyle = g.fillStyle = INK.red; g.lineWidth = 2; if (eye) { g.globalAlpha = Math.min(1, g.globalAlpha * 1.6); g.drawImage(eye, x - size * 1.4, y - size * 1.4, size * 2.8, size * 2.8); } else { g.beginPath(); g.ellipse(x, y, size * 1.5, size * 0.95, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, size * 0.45, 0, 7); g.fill(); } g.setLineDash([3, 5]); g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * WATCH, 0, 7); g.globalAlpha *= job.calm ? 0.6 : 0.4 + p * 0.4; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; return; }
      g.fillStyle = q.focus >= 1 ? INK.phosphor : '#9fd3c6'; const dark = s.kind === 'dark' && q.focus < 1 ? clamp(1.25 - Math.hypot(q.x - s.aim.x, q.y - s.aim.y) / 0.42) : 1;
      if (blur > 0) for (let k = 0; k < 16; k++) { const t = k * 2.4 + i, m = job.calm ? 0 : Math.sin(sweep * 3 + k * 1.7) * 0.15, d = (0.35 + (k % 5) * 0.28 + m) * blur * r * 0.13; g.globalAlpha = Math.min(1, [0.42, 0.34, 0.28][level] + lit * 0.45 + q.focus * 0.3) * dark; g.fillRect(x + Math.cos(t) * d - 1.3, y + Math.sin(t) * d - 1.3, 2.6, 2.6); }
      if (q.focus > 0.15) { const tower = towers[i % 3]; g.globalAlpha = q.focus; if (tower) g.drawImage(tower, x - size * 1.45, y + size * 1.1 - size * 2.9, size * 2.9, size * 2.9); else { g.fillRect(x - size, y - size * 0.7, size * 2, size * 1.7); g.fillStyle = INK.glass; for (const o of [-0.55, 0.15]) g.fillRect(x + size * o, y - size * 0.3, size * 0.4, size * 0.4); } }
      g.globalAlpha = 1; if (q.focus > 0.03 && q.focus < 1) { g.strokeStyle = INK.amber; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.17, -1.57, -1.57 + q.focus * 6.283); g.stroke(); }
      if (q.focus >= 1) { g.font = `600 ${r > 130 ? 15 : 13}px ${MONO}`; g.textAlign = 'center'; const half = g.measureText(q.name).width / 2, at = (ty: number) => { const room = Math.max(0, Math.sqrt(Math.max(0, r * r - (Math.abs(ty - Y) + 6) ** 2)) - half - 8); return clamp(x, X - room, X + room); }, free = (ty: number) => Math.abs(ty - Y) < r - 12 && !taken.some(([a, c, w2]) => Math.abs(a - at(ty)) < half + w2 + 6 && Math.abs(c - ty) < 18);
        // Two names never lie on each other: below the echo, above it, or a line further down.
        const spots = [y + size + 16, y - size - 8, y + size + 34, y - size - 26], ty = spots.find(free) ?? spots[0]; taken.push([at(ty), ty, half]); g.fillStyle = INK.text; g.fillText(q.name, at(ty), ty); }
    });
    // The beam is a wave: rough when it touches nothing, smooth when something is there.
    g.strokeStyle = s.speed > SAFE ? INK.red : INK.phosphor; g.lineWidth = 2; g.beginPath(); const len = D * r, amp = Math.min(9, len / 8), still = job.calm ? 0 : sweep;
    for (let k = 0; k <= len; k += 3) { const env = Math.sin((k / Math.max(1, len)) * 3.1416), y = env * amp * (near * Math.sin(k * 0.22 - still * 9) + (1 - near) * Math.sin(k * 1.9 + still * 31) * Math.cos(k * 0.7 - still * 17)), px = X + Math.cos(A) * k - Math.sin(A) * y, py = Y + Math.sin(A) * k + Math.cos(A) * y; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke();
    g.beginPath(); g.arc(X + s.aim.x * r, Y + s.aim.y * r, r * 0.09, 0, 7); g.stroke(); g.restore();
  }
  return stopper(b);
};
export const scanner: Tool = { id: 'scanner', name: 'Scanner', what: 'Finds machines, people and defenses by listening for faint echoes.', side: 'attacker', icon: 'M10 10 15.5 5M10 3a7 7 0 1 0 7 7M10 6.5a3.5 3.5 0 1 0 3.5 3.5', fits: (m) => redTool(m) === 'scanner', open };
