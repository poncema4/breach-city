// Does anything in the city sparkle while the camera moves? Counts pixels that flash for one frame while the view moves by a fraction of a pixel. node tools/flicker.mjs url [quality]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', q = process.argv[3] ?? 'medium', b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); await p.goto(`${url}?capture&seed=11&quality=${q}`); await p.waitForSelector('html[data-ready="1"]', { state: 'attached', timeout: 60000 });
const r = await p.evaluate(() => { // the title screen turns slowly by itself
  const c = document.querySelector('#city'), k = document.createElement('canvas'), W = k.width = c.width, H = k.height = c.height, x = k.getContext('2d', { willReadFrequently: true }), grab = () => { x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return g; };
  for (let i = 0; i < 30; i++) window.__breach.step(1 / 30); const f = []; for (let i = 0; i < 14; i++) { window.__breach.step(1 / 240); f.push(grab()); }
  let flash = 0, strong = 0; for (let t = 1; t < f.length - 1; t++) for (let i = 0; i < W * H; i++) { const a = f[t][i] - f[t - 1][i], z = f[t][i] - f[t + 1][i]; if (a * z > 0) { const m = Math.min(Math.abs(a), Math.abs(z)); if (m > 25) flash++; if (m > 60) strong++; } }
  return { W, H, flash: Math.round(flash / 12), strong: Math.round(strong / 12) };
});
console.log(`${q}: ${r.flash} pixels flash per frame, ${r.strong} strongly (picture ${r.W} x ${r.H})`); await Promise.race([b.close(), new Promise((s) => setTimeout(s, 3000))]); process.exit(0);
