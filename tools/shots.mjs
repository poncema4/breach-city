// Headless screenshots of named moments. node tools/shots.mjs <outDir> <shot...> [--phone] ; shots are defined below.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const args = process.argv.slice(2), phone = args.includes('--phone'), [out, ...names] = args.filter((a) => !a.startsWith('--'));
const url = process.env.BREACH_URL ?? 'http://localhost:5199/?capture&seed=7';
const run = (page, s) => page.evaluate((n) => { for (let k = 0; k < n * 20; k++) window.__breach.step(1 / 20); }, s);
const app = (page, fn, ...a) => page.evaluate(([f, x]) => window.__breach.app[f](...x), [fn, a]);
const host = (page, id) => page.evaluate((x) => window.__breach.hostIndex(x), id);
const SHOTS = {
  title: async (p) => { await run(p, 3); },
  cases: async (p) => { await app(p, 'go', 'cases'); await run(p, 4); },
  attack: async (p) => { await app(p, 'set', { side: 'attacker' }); await app(p, 'begin'); await run(p, 3); },
  defend: async (p) => { await app(p, 'set', { side: 'defender' }); await app(p, 'begin'); await run(p, 3); },
  explore: async (p) => { await app(p, 'go', 'explore'); await run(p, 3); },
  visit: async (p) => { await app(p, 'go', 'explore'); await app(p, 'choose', await host(p, 'dc')); await run(p, 4); },
  office: async (p) => { await app(p, 'go', 'explore'); await app(p, 'choose', await host(p, 'fin-03')); await run(p, 4); },
  cloud: async (p) => { await app(p, 'go', 'explore'); await app(p, 'choose', await host(p, 'assistant')); await run(p, 4); },
  inside: async (p) => { await app(p, 'go', 'explore'); await app(p, 'enter', await host(p, 'fin-03')); await run(p, 5); },
  guide: async (p) => { await run(p, 1); await p.click('[aria-label="Open the field guide"]'); await p.waitForTimeout(500); },
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
await Promise.all(names.map(async (n) => {
  const page = await (await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone })).newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`${n} [${m.type()}]`, m.text().slice(0, 400)); });
  page.on('pageerror', (e) => console.log(`${n} [pageerror]`, e.stack?.slice(0, 500)));
  await page.goto(url); await page.waitForSelector('html[data-ready="1"]', { state: 'attached', timeout: 90000 });
  await SHOTS[n](page); await page.waitForTimeout(700); await page.evaluate(() => window.__breach.step(0.001));
  await page.screenshot({ path: `${out}/${n}${phone ? '-phone' : ''}.png` });
}));
await browser.close();
