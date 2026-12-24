// A reload must not cost anyone their game, and Back must leave politely.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1280, height: 760 } })).newPage(); let bad = 0;
const say = (ok, t) => { console.log(ok ? 'ok  ' : 'FAIL', t); if (!ok) bad++; }; p.on('pageerror', (e) => say(false, e.message)); const ready = () => p.waitForSelector('#loader', { state: 'detached', timeout: 60000 });
await p.goto(`${url}?quality=low&seed=7`); await ready(); await p.click('css=.side.attack'); await p.click('text=Start the attack'); await p.waitForTimeout(1500); while (await p.$('#intro')) await p.click('#intro .primary'); await p.waitForTimeout(300); while (await p.$('#coach')) await p.click('#coach .primary'); await p.click('.belt [data-hint]'); await p.waitForTimeout(1700); if (!(await p.$('#bench'))) await p.locator('.right .move button').first().click(); await p.click('text=Do it the quick way'); await p.waitForTimeout(7000);
const clock = await p.locator('.top .when').textContent(), goal = await p.locator('.left .now h2').textContent(); await p.reload(); await ready();
// With a game to continue the start page has the most to show, and a small phone the least room for it.
for (const [width, height] of [[320, 568], [320, 640], [360, 640], [375, 667], [390, 844], [667, 375], [844, 390], [768, 1024], [1280, 640]]) {
  await p.setViewportSize({ width, height }); await p.waitForTimeout(350);
  const r = await p.evaluate(() => { const on = [...document.querySelectorAll('.brand.big h1, .start button, .sides .side, .extras button, #corner button')].map((e) => ({ t: (e.textContent.trim() || e.getAttribute('aria-label') || e.tagName).slice(0, 24), r: e.getBoundingClientRect() })).filter((x) => x.r.width && x.r.height), out = [];
    on.forEach((x, i) => { if (x.r.left < -1 || x.r.top < -1 || x.r.right > innerWidth + 1 || x.r.bottom > innerHeight + 1) out.push(`${x.t} leaves the screen`); on.slice(i + 1).forEach((y) => { if (Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left) > 1 && Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top) > 1) out.push(`${x.t} over ${y.t}`); }); }); return { n: on.length, start: !!document.querySelector('.start button'), out }; });
  say(r.n > 8 && r.start && !r.out.length, `start page with a saved game at ${width}x${height}${r.out.length ? `: ${r.out.join(', ')}` : ` (${r.n} things, none in the way of another)`}`); if (process.argv[3]) await p.screenshot({ path: `${process.argv[3]}/start-${width}x${height}.png` });
}
await p.setViewportSize({ width: 1280, height: 760 }); await p.waitForTimeout(300); await p.click('.extras .now'); await p.waitForTimeout(1500);
say((await p.locator('.top .when').textContent()) === clock, `the clock is where it was (${clock})`); say((await p.locator('.left .now h2').textContent()) === goal, `the story is where it was (${goal})`);
await p.goBack(); await p.waitForTimeout(600); say(await p.locator('.cases').isVisible(), 'Back returns to the cases');
await p.keyboard.press('Tab'); await p.locator('.case-list [aria-checked=true]').focus(); await p.keyboard.press('ArrowDown'); say((await p.locator('.case-list [aria-checked=true] b').textContent()) === 'The forgotten login', 'arrow keys choose a case');
await b.close(); process.exit(bad ? 1 : 0);
