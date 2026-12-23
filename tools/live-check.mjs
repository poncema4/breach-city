// Opens the published site the way a visitor does and reports errors, download size and load time.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
let bytes = 0, n = 0; const errors = []; page.on('response', async (r) => { n++; bytes += Number(r.headers()['content-length'] ?? 0); if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.message));
const t = Date.now(); await page.goto(process.argv[2] ?? 'https://breach-city.vercel.app/'); await page.waitForSelector('#loader', { state: 'detached', timeout: 90000 });
console.log(`ready in ${((Date.now() - t) / 1000).toFixed(1)} s, ${n} files, ${(bytes / 1e6).toFixed(1)} MB`); await page.waitForTimeout(1200); await page.screenshot({ path: process.argv[3] ?? 'media/live.png' });
await page.click('text=Break in'); await page.click('text=Start the attack'); await page.waitForTimeout(2500); await page.locator('.move.choice button, .move.hint button').first().click(); await page.waitForTimeout(6500); await page.screenshot({ path: 'media/live-play.png' });
console.log(errors.length ? errors.join('\n') : 'no errors'); await browser.close(); process.exit(errors.length ? 1 : 0);
