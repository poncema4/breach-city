// Behaves like a first-time visitor, with real clicks in real time, and checks what broke before. node tools/smoke.mjs [url]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
let bad = 0; const say = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) bad++; };
const open = async (phone) => {
  const page = await (await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 760 } })).newPage(), heard = new Set(); page.heard = heard;
  page.on('pageerror', (e) => say(false, e.message)); page.on('console', (m) => { if (m.type() === 'error') say(false, m.text().slice(0, 200)); }); page.on('response', (r) => { const m = r.url().match(/music\/(\w+)\.m4a/); if (m) { heard.add(m[1]); if (r.status() >= 400) say(false, `music ${r.status()}`); } });
  await page.goto(`${url}?quality=low&seed=7`); await page.waitForSelector('#loader', { state: 'detached', timeout: 60000 }); return page;
};
const label = async (p, text) => { const b = await p.locator('.label.on', { hasText: text }).first().boundingBox().catch(() => null); return b && [Math.round(b.x), Math.round(b.y)]; };
const color = (p, sel) => p.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor);
const tour = async (p) => { await p.waitForSelector('#intro, #coach', { timeout: 5000 }); let told = 0; while (await p.$('#intro') && told++ < 8) { await p.click('#intro .primary'); await p.waitForTimeout(250); } if (told) say(told >= 3 && told <= 5, `the city explains the story in ${told} steps`); await p.waitForSelector('#coach', { timeout: 5000 }); let n = 0; while (await p.$('#coach') && n++ < 8) { await p.click('#coach .primary'); await p.waitForTimeout(120); } return n; };
await Promise.all([
  (async () => { // attacker on a desktop
    const p = await open(); say(await p.locator('.first').isVisible(), 'a newcomer is told where to start'); await p.click('text=Break in');
    for (let k = 1; k < 3; k++) { const b = p.locator('.case-list button').nth(k); await b.click(); await p.waitForTimeout(250); say(await b.getAttribute('aria-checked') === 'true' && await color(p, `.case-list button:nth-child(${k + 1})`) !== await color(p, '.case-list button:nth-child(1)'), `story ${k + 1} looks selected while the pointer is on it`); }
    await p.locator('.case-list button').first().click(); await p.click('text=Start the attack'); say(await tour(p) === 2, 'two short tips point at the screen');
    await p.waitForTimeout(2200); const before = await label(p, 'Mail gateway');
    await p.click('.belt [data-hint]'); await p.waitForTimeout(1700); if (!(await p.$('#bench'))) await p.locator('.right .move button').first().click(); await p.waitForSelector('#bench'); say(true, `a tool opens on the bench: ${await p.locator('#bench h2').first().textContent()}`);
    await p.click('text=Do it the quick way'); await p.waitForTimeout(7000); say((await p.locator('.top .when').textContent()) !== '0h 00m', 'the job counts');
    await p.click('text=Map'); await p.waitForTimeout(2800); say(await p.locator('#mapbar').isVisible() && !(await p.locator('.left').isVisible()), 'the map hides the panels'); await p.click('text=Back to the game'); await p.waitForTimeout(2800); say(await p.locator('.left').isVisible(), 'and brings them back');
    const after = await label(p, 'Mail gateway'); say(!!before && !!after && Math.hypot(before[0] - after[0], before[1] - after[1]) < 14, `whole city returns to the same view (${before} then ${after})`);
    say(p.heard.has('red'), `red team music loads (${[...p.heard]})`); await p.keyboard.press('m'); say(await p.locator('[aria-label="Turn the sound on"]').isVisible(), 'M turns the sound off');
    await p.click('[aria-label="Back to the start"]'); await p.waitForTimeout(400); say(await p.locator('text=Hold the city').isVisible(), 'home works in the middle of a game');
  })(),
  (async () => { // defender on a phone
    const p = await open(true); await p.tap('text=Hold the city'); await p.waitForTimeout(300); await p.tap('.go .primary'); await tour(p); await p.waitForTimeout(500);
    await p.locator('.right .move button').first().tap(); await p.waitForTimeout(300); const start = p.locator('.stick .primary'); say(await start.isVisible(), 'the start button is always in reach'); await start.tap(); await p.waitForTimeout(3500);
    const seen = await p.locator('.top .when').textContent(); say(seen !== '0h 00m', `time runs after opening the city (${seen})`);
    await p.waitForFunction(() => document.querySelectorAll('.alert').length > 0 || document.querySelector('#coach'), null, { timeout: 25000 }); if (await p.waitForSelector('#coach', { timeout: 4000 }).catch(() => null)) await tour(p); say(await p.locator('.belt').isVisible() || (await p.tap('.tabs button:nth-child(2)'), await p.waitForTimeout(200), await p.locator('.belt').isVisible()), 'the tool belt is there on a phone'); say(p.heard.has('blue') || p.heard.has('danger'), `blue team music loads (${[...p.heard]})`);
  })(),
]);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); console.log(bad ? `${bad} problems` : 'a visitor can play'); process.exit(bad ? 1 : 0);
