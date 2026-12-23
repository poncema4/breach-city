// Behaves like a visitor, with real clicks in real time, and checks what broke before. node tools/smoke.mjs [url]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0; const say = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const open = async () => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage(); page.on('pageerror', (e) => say(false, e.message)); page.on('console', (m) => { if (m.type() === 'error') say(false, m.text().slice(0, 200)); }); await page.goto(`${url}?quality=low&seed=7`); await page.waitForSelector('#loader', { state: 'detached', timeout: 60000 }); return page; };
const label = async (p, text) => { const b = await p.locator('.label.on', { hasText: text }).first().boundingBox().catch(() => null); return b && [Math.round(b.x), Math.round(b.y)]; };
await Promise.all([
  (async () => { // attacker: the whole-city view must be the same place every time
    const p = await open(); await p.click('text=Break in'); await p.click('text=Start the attack'); await p.waitForTimeout(2600); const before = await label(p, 'Public website');
    for (let k = 0; k < 2; k++) { await p.locator('.right .move button').first().click(); await p.waitForTimeout(6500); }
    await p.click('[aria-label="See the whole city"]'); await p.waitForTimeout(3800); const after = await label(p, 'Public website');
    say(before && after && Math.hypot(before[0] - after[0], before[1] - after[1]) < 12, `whole city returns to the same view (${before} then ${after})`);
    await p.click('[aria-label="Back to the start"]'); await p.waitForTimeout(400); say(await p.locator('text=Hold the city').isVisible(), 'home works in the middle of a game');
  })(),
  (async () => { // defender: opening the city starts the clock
    const p = await open(); await p.click('text=Hold the city'); await p.click('text=Start the shift'); await p.waitForTimeout(1500); await p.locator('.right .move button').first().click(); await p.waitForTimeout(300);
    const start = p.locator('.stick .primary'); say(await start.isVisible(), 'the start button is always in reach'); await start.click(); await p.waitForTimeout(3500);
    const seen = await p.locator('.top .when').textContent(); await p.screenshot({ path: 'media/smoke-clock.png' }); say(seen !== '0h 00m', `time runs after opening the city (${seen})`);
  })(),
]);
await browser.close(); process.exit(bad ? 1 : 0);
