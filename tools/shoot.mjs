// Headless stills and film, rendered frame by frame. Never opens a window.
// node tools/shoot.mjs still out.png [t] [defenses,comma] [WxH]     |  node tools/shoot.mjs film out.mp4 script.json
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
const req = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'));
const { chromium } = req('playwright-core'), ffmpeg = req('ffmpeg-static');
const [mode, out, ...rest] = process.argv.slice(2);
const url = process.env.BREACH_URL ?? 'http://localhost:5199/?capture';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
const open = async (w, h, mobile) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: !!mobile, hasTouch: !!mobile })).newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url); await page.waitForSelector('html[data-ready="1"]', { state: 'attached', timeout: 60000 });
  return page;
};
if (mode === 'still') {
  const [w, h] = (rest[2] ?? '1440x900').split('x').map(Number), page = await open(w, h, w < 700);
  await page.evaluate(([t, d]) => { const b = window.__breach; if (d) b.defend(d.split(',')); b.seek(Math.max(0, t - 3)); for (let k = 0; k < 45; k++) { b.seek(Math.max(0, t - 3 + k / 15)); b.step(1 / 15); } b.seek(t); b.step(0.001); }, [Number(rest[0] ?? 0), rest[1] === '-' ? '' : rest[1]]);
  await page.waitForTimeout(350); await page.evaluate(() => window.__breach.step(0.001));
  console.log(await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
  await page.screenshot({ path: out });
}
if (mode === 'film') {
  // script: { size, fps, defenses, warm, cuts: [[from, to, speed?]] } in attack seconds; { idle: n } holds the opening shot.
  const s = JSON.parse(readFileSync(rest[0], 'utf8')), [w, h] = s.size, page = await open(w, h, w < 700), dt = 1 / s.fps;
  const ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(s.fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const cdp = await page.context().newCDPSession(page), began = Date.now(); let frames = 0;
  const shoot = async () => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); frames++;
  };
  const first = s.cuts.find((c) => c.defend)?.defend, at = Array.isArray(s.cuts[0]) ? s.cuts[0][0] : 0;
  await page.evaluate(([n, a, d]) => { if (d) window.__breach.defend(d); window.__breach.seek(a); for (let k = 0; k < n; k++) window.__breach.step(1 / 15); }, [45, at, first]);
  for (const cut of s.cuts) {
    if (cut.defend) await page.evaluate((d) => window.__breach.defend(d), cut.defend);
    if (cut.idle) { for (let k = 0; k < cut.idle * s.fps; k++) { await page.evaluate((d) => window.__breach.step(d), dt); await shoot(); } continue; }
    const [from, to, speed = 1] = cut, len = await page.evaluate(() => window.__breach.length()), end = to < 0 ? len : to;
    for (let t = from; t < end; t += dt * speed) { await page.evaluate(([a, d]) => { window.__breach.seek(a); window.__breach.step(d); }, [t, dt]); await shoot(); }
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  console.log(`${frames} frames in ${((Date.now() - began) / 1000).toFixed(0)}s -> ${out}`);
}
if (mode === 'beats') { const page = await open(800, 500); for (const d of [[], ['segmentation']]) console.log(d, await page.evaluate((x) => { window.__breach.defend(x); return window.__breach.beats().map((b) => `${b.start.toFixed(1)} ${b.title}`).concat(String(window.__breach.length())); }, d)); }
await browser.close();
