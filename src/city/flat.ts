import { HOSTS } from '../sim/world';
import { along, BRIDGES, bridgeSpan, CABLES, ISLANDS, islandHalf, lotOf, ROAD, xLine, zLine } from './layout';
import type { CityView, Timeline } from './playback';
import { rng } from './rng';
import type { CameraMode, City, Item } from './scene';

const WALL: Record<string, string> = { Dispatch: '#5e6d7d', Sales: '#b7a88f', Finance: '#a98f72', People: '#8c5b49', Legal: '#6d5a5c', IT: '#7f8890', Leadership: '#c0a77f', Servers: '#8796a5', Edge: '#a08d78', Cloud: '#b9c4cb' };
const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), c = (s: number) => Math.round(Math.min(255, ((n >> s) & 255) * k)); return `rgb(${c(16)},${c(8)},${c(0)})`; };

/** The city as a drawn map, for devices without 3D. Same rules, same screens, same names. */
export function createFlatCity(canvas: HTMLCanvasElement, progress: (f: number) => void): City {
  const g = canvas.getContext('2d')!, r = rng(4);
  const blocks = HOSTS.map((h, i) => ({ i, lot: lotOf(h.id), h: h.kind === 'workstation' ? 8 + r() * 9 : h.kind === 'domain-controller' ? 26 : h.kind === 'soc' ? 24 : h.kind === 'erp-app' ? 28 : 11 + r() * 6, wall: WALL[h.dept] ?? '#8796a5', seed: Math.floor(r() * 1e6) }))
    .sort((a, b) => a.lot.y - b.lot.y || a.lot.cx + a.lot.cz - (b.lot.cx + b.lot.cz));
  const view = { x: 4, z: 0, zoom: 3 }, to = { x: 4, z: 0, zoom: 3 }, pad = { l: 0, r: 0, t: 0, b: 0 };
  let targets: ReadonlySet<number> = new Set();
  let line: Timeline | undefined, hover = -1, selected = -1, at = -1, inside = false, mode: CameraMode = 'orbit', time = 0, W = 0, H = 0, ratio = 1, manual = () => {}, frames = 0;
  const S = (x: number, y: number, z: number): [number, number] => { const a = x - view.x, b = z - view.z; return [W / 2 + (pad.l - pad.r) / 2 + (a - b) * 0.72 * view.zoom, H / 2 + (pad.t - pad.b) / 2 + ((a + b) * 0.4 - y * 0.86) * view.zoom]; };
  const poly = (p: [number, number][], fill: string) => { g.beginPath(); p.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const slab = (x0: number, z0: number, x1: number, z1: number, y: number, depth: number, top: string, side: string) => {
    poly([S(x0, y, z1), S(x1, y, z1), S(x1, y - depth, z1), S(x0, y - depth, z1)], side); poly([S(x1, y, z1), S(x1, y, z0), S(x1, y - depth, z0), S(x1, y - depth, z1)], shade('#2a3038', 0.8)); poly([S(x0, y, z0), S(x1, y, z0), S(x1, y, z1), S(x0, y, z1)], top);
  };
  const fit = () => { const w = W - pad.l - pad.r, h = H - pad.t - pad.b; return Math.max(1.1, Math.min(w / 300, h / 215)); };
  const home = () => { to.x = 4; to.z = -14; to.zoom = fit(); };

  const drawIsland = (id: string) => {
    const i = ISLANDS.find((q) => q.id === id)!, { hx, hz } = islandHalf(i);
    slab(i.cx - hx, i.cz - hz, i.cx + hx, i.cz + hz, i.y, 4, '#59574f', '#3b3a37');
    g.strokeStyle = '#33363b'; g.lineWidth = ROAD * view.zoom * 0.62; g.beginPath();
    for (let c = 0; c <= i.cols; c++) { g.moveTo(...S(xLine(i, c), i.y, zLine(i, 0))); g.lineTo(...S(xLine(i, c), i.y, zLine(i, i.rows))); }
    for (let q = 0; q <= i.rows; q++) { g.moveTo(...S(xLine(i, 0), i.y, zLine(i, q))); g.lineTo(...S(xLine(i, i.cols), i.y, zLine(i, q))); }
    g.stroke();
  };
  const drawBlock = (b: (typeof blocks)[number], v: CityView) => {
    const s = v.hosts[b.i], { cx, cz, y, size } = b.lot, k = size * 0.42, x0 = cx - k, x1 = cx + k, z0 = cz - k, z1 = cz + k, top = y + b.h, dim = s.dark > 0.5 ? 0.35 : s.fog > 0.5 ? 0.45 : b.i === hover || b.i === selected ? 1.25 : targets.has(b.i) ? 1.15 + 0.12 * Math.sin(time * 3) : targets.size ? 0.6 : 0.85;
    poly([S(x0, top, z1), S(x1, top, z1), S(x1, y, z1), S(x0, y, z1)], shade(b.wall, dim * 0.8)); poly([S(x1, top, z1), S(x1, top, z0), S(x1, y, z0), S(x1, y, z1)], shade(b.wall, dim * 0.58)); poly([S(x0, top, z0), S(x1, top, z0), S(x1, top, z1), S(x0, top, z1)], shade(b.wall, dim * 1.02));
    const q = rng(b.seed), paint = new Map<string, Path2D>(), pane = (p: [number, number][], col: string) => { let path = paint.get(col); if (!path) paint.set(col, (path = new Path2D())); path.moveTo(...p[0]); for (let n = 1; n < 4; n++) path.lineTo(...p[n]); path.closePath(); }, rows = Math.max(2, Math.floor(b.h / 2.6)), cols = 4;
    for (let a = 0; a < rows; a++) for (let c = 0; c < cols * 2; c++) {
      const on = q() < 0.62, late = q(), low = y + 0.8 + (a / rows) * (b.h - 1.2), t0 = ((c % cols) + 0.22) / cols, t1 = ((c % cols) + 0.74) / cols, up = low + 1.25;
      let col = on ? '#ffbe68' : '#17222c';
      if (s.fog > 0.5) col = '#1c2a36'; else if (s.infected > late) col = '#ff4327'; else if (s.suspicious > 0.5 && on) col = Math.sin(time * 3) > -0.3 ? '#ffd24a' : '#7a5d16'; if (s.isolated > 0.5) col = on ? '#3e6c8d' : '#17222c'; if (s.damaged > late * 1.7 || s.dark > late) col = '#0d1115';
      if (c < cols) pane([S(x0 + (x1 - x0) * t0, up, z1), S(x0 + (x1 - x0) * t1, up, z1), S(x0 + (x1 - x0) * t1, low, z1), S(x0 + (x1 - x0) * t0, low, z1)], col);
      else pane([S(x1, up, z1 - (z1 - z0) * t0), S(x1, up, z1 - (z1 - z0) * t1), S(x1, low, z1 - (z1 - z0) * t1), S(x1, low, z1 - (z1 - z0) * t0)], col);
    }
    for (const [col, path] of paint) { g.fillStyle = col; g.fill(path); }
    if (s.beacon) { const [px, py] = S(cx, top, cz), tall = 46 * view.zoom * 0.86, light = g.createLinearGradient(0, py, 0, py - tall); light.addColorStop(0, s.beacon > 1 ? 'rgba(255,80,45,.75)' : 'rgba(255,190,70,.75)'); light.addColorStop(1, 'rgba(255,190,70,0)'); g.fillStyle = light; g.fillRect(px - view.zoom * 1.4, py - tall, view.zoom * 2.8, tall); }
    const mark = Math.max(s.pulse, s.shield); if (mark > 0.02) { g.strokeStyle = s.shield > s.pulse ? '#74e2bd' : '#ff6f4d'; g.globalAlpha = mark; g.lineWidth = 3; const [px, py] = S(cx, y, cz), w = size * view.zoom * (0.9 + ((time * 0.7) % 1) * 0.5); g.beginPath(); g.ellipse(px, py, w, w * 0.55, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  };
  const visit = (i: number, zoom: number) => { const l = lotOf(HOSTS[i].id); to.x = l.cx - l.y * 0.9; to.z = l.cz - l.y * 0.9; to.zoom = zoom; at = i; };

  // Drag to move, wheel or pinch to zoom.
  const fingers = new Map<number, { x: number; y: number }>(); let gap = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 0 && mode !== 'free') { mode = 'free'; manual(); }
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap) to.zoom = view.zoom = Math.max(1, Math.min(16, view.zoom * (d / gap))); gap = d; return; }
    const u = dx / (0.72 * view.zoom), w = dy / (0.4 * view.zoom); view.x -= (u + w) / 2; view.z -= (w - u) / 2; to.x = view.x; to.z = view.z;
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { fingers.delete((e as PointerEvent).pointerId); gap = 0; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); to.zoom = Math.max(1, Math.min(16, to.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });

  const city: City = {
    canvas, get mode() { return mode; }, set mode(m) { mode = m; if (m === 'orbit') { at = -1; home(); } }, get at() { return at; }, get inside() { return inside; },
    load(t) { line = t; }, setHover(i) { hover = i; }, setSelected(i) { selected = i; }, setTargets(list) { targets = new Set(list); },
    pick(x, y) { for (const b of [...blocks].reverse()) { const s = b.lot.size * 0.42, [cx, top] = S(b.lot.cx, b.lot.y + b.h, b.lot.cz), [, low] = S(b.lot.cx + s, b.lot.y, b.lot.cz + s); if (Math.abs(x - cx) < s * 1.3 * view.zoom && y > top - s * 0.6 * view.zoom && y < low) return b.i; } return -1; },
    project(i) { const b = blocks.find((q) => q.i === i)!, [x, y] = S(b.lot.cx, b.lot.y + b.h + 1, b.lot.cz); return { x, y }; },
    pickCar() { return null; }, gather() { home(); mode = 'free'; }, overview() { inside = false; at = -1; mode = 'free'; home(); }, visit(i) { inside = false; mode = 'free'; visit(i, Math.max(6, fit() * 2.6)); },
    enter(i) { inside = true; mode = 'free'; visit(i, 11); }, refresh: () => [], leave() { inside = false; if (at >= 0) visit(at, Math.max(6, fit() * 2.6)); },
    pickItem: (): Item | null => null, showItem() {}, projectItem: () => null, setInsideStatus() {},
    inset(l, q, t, b) { Object.assign(pad, { l, r: q, t, b }); if (at < 0) home(); }, onManual(cb) { manual = cb; }, quality: () => 'low', celebrate() {},
    resize() { W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(devicePixelRatio, 2); canvas.width = W * ratio; canvas.height = H * ratio; if (at < 0) home(); },
    frame(v, dt) {
      time += dt; if (++frames % 2) return; dt *= 2; const k = 1 - Math.exp(-dt * 4);
      const b = line?.beats[v.beat];
      if (mode === 'follow' && b?.path) { const q = along(b.path, v.trails.find((t) => t.beat === v.beat)?.head ?? b.reach); to.x = q.x - q.y * 0.9; to.z = q.z - q.y * 0.9; to.zoom = fit() * (b.event.effects.length > 8 ? 1 : 1.7); }
      view.x += (to.x - view.x) * k; view.z += (to.z - view.z) * k; view.zoom += (to.zoom - view.zoom) * k;
      g.setTransform(ratio, 0, 0, ratio, 0, 0); const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3a3547'); sky.addColorStop(0.4, '#16303f'); sky.addColorStop(1, '#0a1b28'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const trail = (cloud: boolean) => { for (const t of v.trails) { const q = line?.beats[t.beat]; if (!q?.path) continue; const pts = q.path.points; if (cloud !== pts.some((p) => p.y > 5)) continue; g.strokeStyle = q.event.outcome === 'defender' ? '#74e2bd' : '#ff5a36'; g.globalAlpha = t.glow; g.lineWidth = Math.max(2, view.zoom * 0.7); g.beginPath(); let left = t.head; g.moveTo(...S(pts[0].x, pts[0].y, pts[0].z)); for (let n = 1; n < pts.length && left > 0; n++) { const a = pts[n - 1], c = pts[n], len = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z), f = Math.min(1, left / (len || 1)); g.lineTo(...S(a.x + (c.x - a.x) * f, a.y + (c.y - a.y) * f, a.z + (c.z - a.z) * f)); left -= len; } g.stroke(); g.globalAlpha = 1; } };
      for (const id of ['office', 'core', 'edge', 'port']) drawIsland(id);
      for (const q of BRIDGES) { const s = bridgeSpan(q), up = v.lift[q.id] ?? 0; g.strokeStyle = up > 0.1 ? '#74e2bd' : '#4a4f55'; g.lineWidth = ROAD * view.zoom * 0.7; const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2, f = 1 - up * 0.55; g.beginPath(); g.moveTo(...S(s.ax, 0, s.az)); g.lineTo(...S(s.ax + (mx - s.ax) * f, up * 7, s.az + (mz - s.az) * f)); g.moveTo(...S(s.bx, 0, s.bz)); g.lineTo(...S(s.bx + (mx - s.bx) * f, up * 7, s.bz + (mz - s.bz) * f)); g.stroke(); }
      trail(false); for (const q of blocks) if (q.lot.y === 0) drawBlock(q, v);
      for (const c of CABLES) { g.strokeStyle = (v.lift[c.id] ?? 0) > 0.1 ? '#74e2bd' : '#0c1319'; g.lineWidth = 2; g.beginPath(); g.moveTo(...S(c.a.x, 6, c.a.z)); g.lineTo(...S(c.b.x, c.b.y, c.b.z)); g.stroke(); }
      drawIsland('cloud'); trail(true); for (const q of blocks) if (q.lot.y > 0) drawBlock(q, v);
    },
  };
  city.resize(); Object.assign(view, to); progress(1); return city;
}
