// A reload must not cost anyone their game, and Back must leave politely.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1280, height: 760 } })).newPage(); let bad = 0;
const say = (ok, t) => { console.log(ok ? 'ok  ' : 'FAIL', t); if (!ok) bad++; }; p.on('pageerror', (e) => say(false, e.message)); const ready = () => p.waitForSelector('#loader', { state: 'detached', timeout: 60000 });
await p.goto(`${url}?quality=low&seed=7`); await ready(); await p.click('css=.side.attack'); await p.click('text=Start the attack'); await p.waitForTimeout(1500); while (await p.$('#intro')) await p.click('#intro .primary'); await p.waitForTimeout(300); while (await p.$('#coach')) await p.click('#coach .primary'); await p.click('.belt [data-hint]'); await p.waitForTimeout(1700); if (!(await p.$('#bench'))) await p.locator('.right .move button').first().click(); await p.click('text=Do it the quick way'); await p.waitForTimeout(7000);
const clock = await p.locator('.top .when').textContent(), goal = await p.locator('.left .now h2').textContent(); await p.reload(); await ready(); await p.click('text=Continue your game'); await p.waitForTimeout(1500);
say((await p.locator('.top .when').textContent()) === clock, `the clock is where it was (${clock})`); say((await p.locator('.left .now h2').textContent()) === goal, `the story is where it was (${goal})`);
await p.goBack(); await p.waitForTimeout(600); say(await p.locator('.cases').isVisible(), 'Back returns to the cases');
await p.keyboard.press('Tab'); await p.locator('.case-list [aria-checked=true]').focus(); await p.keyboard.press('ArrowDown'); say((await p.locator('.case-list [aria-checked=true] b').textContent()) === 'The forgotten login', 'arrow keys choose a case');
await b.close(); process.exit(bad ? 1 : 0);
