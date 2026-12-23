// Real frame rate on this machine, per quality level. node tools/perf.mjs [quality...]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const base = process.env.BREACH_URL ?? 'http://localhost:5199/', browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
for (const q of process.argv.slice(2).length ? process.argv.slice(2) : ['high', 'medium', 'low']) {
  const page = await (await browser.newContext({ viewport: { width: 1536, height: 864 } })).newPage(), t = Date.now();
  await page.goto(`${base}?quality=${q}`); await page.waitForSelector('#loader', { state: 'detached', timeout: 60000 }); const load = Date.now() - t;
  const r = await page.evaluate(() => new Promise((done) => { const d = []; let last = performance.now(); const f = (n) => { d.push(n - last); last = n; if (d.length < 240) requestAnimationFrame(f); else done(d.slice(20).sort((a, b) => a - b)); }; requestAnimationFrame(f); }));
  console.log(q.padEnd(7), `loaded ${load} ms, median ${r[r.length >> 1].toFixed(1)} ms (${(1000 / r[r.length >> 1]).toFixed(0)} fps), slowest 5% ${r[Math.floor(r.length * 0.95)].toFixed(1)} ms`);
  await page.close();
}
await browser.close();
