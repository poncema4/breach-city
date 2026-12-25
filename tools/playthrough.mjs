// Plays whole games through the real interface, following the hints, and reports errors and dead ends.
// node tools/playthrough.mjs [outDir] [scenario:side ...]
import { chromium } from './browser.mjs';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'media/play', all = ['invoice', 'forgotten-login', 'trusted-update', 'helpful-assistant', 'cold-port', 'help-desk-call', 'familiar-face', 'unlocked-window'].flatMap((s) => [`${s}:attacker`, `${s}:defender`]), jobs = process.argv.slice(3).length ? process.argv.slice(3) : all;
const url = process.env.BREACH_URL ?? 'http://localhost:5198/?capture&flat&seed=11'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
let bad = 0;
const left = [...jobs]; // four at a time, so an ordinary laptop keeps up
await Promise.all([1, 2, 3, 4].map(async () => { for (let job = left.shift(); job; job = left.shift()) await playOne(job); }));
async function playOne(job) {
  const [scenario, side] = job.split(':'), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage(), errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errors.push(e.stack?.slice(0, 500)));
  await page.goto(url); await page.waitForSelector('html[data-ready="1"]', { state: 'attached', timeout: 60000 });
  await page.evaluate(([s, d]) => { const a = window.__breach.app; a.set({ scenario: s, side: d, level: 'guided' }); a.begin(); }, [scenario, side]);
  const trail = [], tools = new Set(), plain = new Set(); let shot = 0;
  for (let n = 0; n < 160; n++) {
    const s = await page.evaluate(() => { const a = window.__breach.app; a.settle(); for (let k = 0; k < 12; k++) a.step(1 / 20, false); a.settle(); const q = a.state(); return { screen: q.screen, hint: q.view?.hint, over: q.view?.phase, moves: q.moves.filter((m) => !m.locked).map((m) => m.id), minute: q.view?.minute }; });
    if (s.screen === 'debrief') break;
    if (s.over === 'over') { await page.evaluate(() => { for (let k = 0; k < 200; k++) window.__breach.app.step(1 / 20, false); }); continue; }
    const id = s.hint?.move && s.moves.includes(s.hint.move) ? s.hint.move : null;
    if (id) { // do it the way a person would: ask to be shown, pick the job, use the tool the quick way
      const find = async () => { for (const q of [`.right [data-key="${id}"]`, `.left [data-key="a:${id}"]`]) { const l = page.locator(q).first(); if (await l.count()) return l; } };
      const step = () => page.evaluate(() => { for (let k = 0; k < 3; k++) window.__breach.app.step(0.05, false); });
      // On a busy computer a tool can open a moment later than expected. Finish that work first, as a person would.
      if (await page.locator('#bench[open]').count()) { tools.add(await page.locator('#bench h2').first().textContent()); await page.locator('#bench footer .second').click(); await page.waitForTimeout(20); continue; }
      let button = await find(); if (!button && await page.locator('.right [data-key="show"]').count()) { await page.locator('.right [data-key="show"]').first().click(); await step(); button = await find(); }
      if (!button) { await page.evaluate(() => { const a = window.__breach.app; a.choose(-1); a.step(0.05, false); }); button = await find(); }
      await page.evaluate(() => document.querySelectorAll('.right details').forEach((d) => { d.open = true; }));
      if (button) { await button.click({ timeout: 9000 }).catch(async (e) => { if (!await page.locator('#bench[open]').count()) errors.push(`could not click ${id}: ${e.message.slice(0, 160)}`); }); await page.waitForTimeout(30); if (await page.locator('#bench').count()) { tools.add(await page.locator('#bench h2').first().textContent()); await page.locator('#bench footer .second').click(); await page.waitForTimeout(20); } else plain.add(id.split(':')[0]); }
      else if (await page.evaluate((m) => { const x = window.__breach.app.state().moves.find((q) => q.id === m && !q.locked); if (x) window.__breach.app.act(x); return !!x; }, id)) errors.push(`advised move not on screen: ${id}`); // if it is gone, the moment has simply passed
      trail.push(id);
    } else if (side === 'defender') await page.evaluate(() => { const a = window.__breach.app; a.resume(); for (let k = 0; k < 60; k++) a.step(1 / 10, false); });
    else { errors.push(`no usable hint at ${s.minute}`); await page.evaluate((m) => { const a = window.__breach.app; a.act(a.state().moves.find((x) => x.id === m)); }, s.moves[0]); }
    if (n === 5 || n === 14) await page.evaluate(() => { for (let k = 0; k < 40; k++) window.__breach.app.step(1 / 20); }), await page.screenshot({ path: `${out}/${scenario}-${side}-${++shot}.png` });
  }
  await page.waitForTimeout(150); const end = await page.evaluate(() => { const q = window.__breach.app.state(); return { screen: q.screen, e: q.view?.ending }; });
  await page.screenshot({ path: `${out}/${scenario}-${side}-end.png` });
  console.log(`${job.padEnd(28)} ${end.screen === 'debrief' ? `${end.e.winner} wins, grade ${end.e.grade}, ${trail.length} moves, lost ${end.e.machinesLost}\n   tools: ${[...tools].join(', ')}${plain.size ? `\n   without a tool: ${[...plain].join(', ')}` : ''}` : 'DID NOT FINISH'}${errors.length ? `\n   ${[...new Set(errors)].slice(0, 5).join('\n   ')}` : ''}`);
  if (end.screen !== 'debrief' || errors.length) bad++;
  await page.context().close();
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad ? 1 : 0);
