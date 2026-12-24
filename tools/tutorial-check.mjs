// Plays the whole tutorial by hand: drags, zooms, presses what the card asks for. node tools/tutorial-check.mjs [url] [desk|phone] [picture folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/', phone = process.argv[3] === 'phone', dir = process.argv[4]; if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: phone ? { width: 390, height: 780 } : { width: 1366, height: 768 }, isMobile: phone, hasTouch: phone }), p = await c.newPage(); let bad = 0, n = 0;
const say = (ok, t) => { console.log(ok ? 'ok  ' : 'FAIL', t); if (!ok) bad++; }, wait = (ms) => p.waitForTimeout(ms); p.on('pageerror', (e) => say(false, e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) say(false, m.text().slice(0, 200)); });
await p.goto(`${url}?quality=low`); await p.waitForSelector('#loader', { state: 'detached', timeout: 90000 }); await wait(500); say(await p.locator('.first').textContent() === 'Start here: learn to play', 'a newcomer is offered the tutorial first'); await p.click('.first'); await p.waitForSelector('#tutorial .card'); const cdp = phone ? await c.newCDPSession(p) : null;
const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), card = () => p.locator('.card[aria-labelledby=tutorial-title]'), hit = (sel) => p.locator(sel).first().click({ timeout: 8000 });
const DO = {
  'Turn the city': async () => { if (phone) { await touch('touchStart', [[200, 520]]); for (let k = 1; k <= 12; k++) await touch('touchMove', [[200 - k * 14, 520]]); await touch('touchEnd', []); } else { await p.mouse.move(700, 300); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(700 - k * 14, 300); await p.mouse.up(); } },
  'Get closer': async () => { if (phone) { await touch('touchStart', [[180, 520], [220, 520]]); for (let k = 1; k <= 10; k++) await touch('touchMove', [[180 - k * 8, 520], [220 + k * 8, 520]]); await touch('touchEnd', []); } else { await p.mouse.move(700, 300); await p.mouse.wheel(0, -300); } },
  'Your next step is always here': () => hit('.right .next .primary'), 'This is a tool': () => hit('#bench footer .second'), 'Look inside': () => hit('.right [data-key=enter]'), 'Rooms full of things': () => hit('.right .things button'), 'Out again': async () => { for (let k = 0; k < 3 && await p.locator('.right .backlink').count() && !/The whole city/.test(await p.locator('.right .backlink').textContent()); k++) { await hit('.right .backlink'); await wait(700); } },
  'Now you protect the city': () => hit('.right .move button'), 'Open the city': () => hit('.stick .primary'), 'An alert': () => hit('.left .alert .acts button'), 'Look for what does not fit': () => hit('#bench footer .second'),
};
// The parts that take several jobs: whatever the game marks as the next step, done the quick way.
const work = async () => {
  if (await p.locator('#bench footer .second').count()) { await hit('#bench footer .second'); return; }
  for (const sel of ['.tabs [data-key=t2][aria-pressed=false]', '.right .next .primary', '.right .move.hint button', '.right .run', '.left .alert .acts button']) { const l = p.locator(sel).first(); if (await l.isVisible().catch(() => false) && await l.isEnabled().catch(() => false)) { const name = (await l.textContent().catch(() => '')).trim(), ok = await l.click({ timeout: 4000 }).then(() => true, () => false); if (!sel.startsWith('.tabs')) { if (ok) jobs++; if (dir) console.log(`      ${Math.round((Date.now() - t0) / 1000)} s  ${ok ? '' : 'could not press '}${name}`); return; } } }
};
let last = '', jobs = 0; const t0 = Date.now(), seen = [];
while (Date.now() - t0 < 420000 && await card().count()) {
  const title = await card().locator('b').first().textContent().catch(() => ''); if (!title) break;
  if (title !== last) { last = title; seen.push(title); await wait(900); if (dir) await p.screenshot({ path: `${dir}/${String(n++).padStart(2, '0')}.png` });
    const o = await p.evaluate(() => { const c = document.querySelector('.card[aria-labelledby=tutorial-title]'), r = c.getBoundingClientRect(), ring = document.querySelector('#tutorial .ring')?.getBoundingClientRect(), inside = r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, x = ring && ring.width ? Math.max(0, Math.min(r.right, ring.right) - Math.max(r.left, ring.left)) * Math.max(0, Math.min(r.bottom, ring.bottom) - Math.max(r.top, ring.top)) / (ring.width * ring.height) : 0; return { inside, cover: Math.round(x * 100), box: [r.left, r.top, r.right, r.bottom].map(Math.round) }; });
    say(o.inside, `"${title}" is fully on the screen${o.inside ? '' : ` (${o.box})`}`); if (o.lost) say(false, `"${title}" points at something out of sight`); if (o.cover > 12) say(false, `"${title}" covers ${o.cover}% of what it points at`); }
  if (title === 'They caught you this time') say(false, 'somebody who follows the red button loses the lesson');
  if (title === 'You know how to play') { say(true, 'reached the end'); say(jobs > 8, `${jobs} jobs were done on the way`); await hit('#tutorial .ends .primary'); await wait(1500); say(await p.locator('#intro').count() > 0 || await p.locator('.left').isVisible(), 'and the first real game begins'); break; }
  const act = DO[title] ?? (/^(Part \d|Keep the city)/.test(title) ? work : undefined), next = p.locator('#tutorial .row .primary'); if (act) await act().catch((e) => say(false, `"${title}": ${e.message.split('\n')[0]}`)); else if (await next.isVisible().catch(() => false)) await next.click().catch(() => {}); await wait(700);
}
say(last === 'You know how to play', `went through ${seen.length} steps in ${Math.round((Date.now() - t0) / 1000)} s, last: ${last}`); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); console.log(bad ? `${bad} problems` : 'the tutorial can be played from start to end'); process.exit(bad ? 1 : 0);
