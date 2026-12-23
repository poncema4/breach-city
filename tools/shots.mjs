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
const play = (page, scenario, side, count) => page.evaluate(([s, d, n]) => {
  const a = window.__breach.app; a.set({ scenario: s, side: d, level: 'guided' }); a.begin(); let done = 0;
  for (let k = 0; k < 400 && done < n; k++) {
    a.settle(); for (let q = 0; q < 10; q++) a.step(1 / 20, false); const t = a.state(); if (t.screen === 'debrief' || t.view.phase === 'over') break;
    const m = t.moves.find((x) => x.id === t.view.hint?.move && !x.locked); if (m) { a.act(m); done++; } else { a.resume(); for (let q = 0; q < 40; q++) a.step(1 / 10, false); }
  }
}, [scenario, side, count]);
const bare = (p) => p.addStyleTag({ content: '#ui,#corner,#labels,#app::before,#app::after{display:none!important}' });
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
  // Plays along the hints for a number of moves, then lets the last one play out on screen.
  midattack: async (p) => { await play(p, 'invoice', 'attacker', 5); await run(p, 2.2); },
  bridge: async (p) => { await play(p, 'invoice', 'attacker', 7); await run(p, 2.4); },
  middefend: async (p) => { await play(p, 'invoice', 'defender', 7); await run(p, 3); },
  steal: async (p) => { await play(p, 'invoice', 'attacker', 1); await run(p, 7); await app(p, 'enter', await host(p, 'fin-03')); await run(p, 5); await p.screenshot({ path: 'media/steal-before.png' }); await p.evaluate(() => { const a = window.__breach.app, m = a.state().moves.find((x) => x.item?.room === 'fin-03' && x.group === 'steal' && !x.locked); if (m) a.act(m); }); for (let k = 0; k < 14; k++) { await run(p, 0.35); await p.screenshot({ path: `media/steal-${String(k).padStart(2, '0')}.png` }); } await run(p, 2); },
  shop: async (p) => { await app(p, 'set', { side: 'defender', scenario: 'invoice' }); await app(p, 'begin'); await run(p, 2); await p.evaluate(() => { const a = window.__breach.app; a.act(a.state().moves[2]); }); await run(p, 2); },
  after: async (p) => { await play(p, 'invoice', 'attacker', 3); await run(p, 9); },
  alert: async (p) => { await p.evaluate(() => { const a = window.__breach.app; a.set({ scenario: 'invoice', side: 'defender', level: 'guided' }); a.begin(); for (let k = 0; k < 400; k++) { a.settle(); a.step(0.1, false); const t = a.state(); if (t.view.alerts.length) break; const m = t.moves.find((x) => x.id === t.view.hint?.move); if (m) a.act(m); else a.resume(); } }); await run(p, 5); },
  fireworks: async (p) => { await play(p, 'invoice', 'defender', 99); for (let k = 0; k < 40; k++) { await run(p, 1); if ((await app(p, 'state')).screen === 'debrief') break; } await run(p, 5); },
  dark: async (p) => { await play(p, 'invoice', 'attacker', 99); await run(p, 3.6); },
  darkend: async (p) => { await play(p, 'invoice', 'attacker', 99); await run(p, 6.3); },
  replay: async (p) => { await play(p, 'invoice', 'defender', 99); await run(p, 14); await p.click('text=See what really happened'); await run(p, 9); },
  debrief: async (p) => { await play(p, 'invoice', 'attacker', 99); await run(p, 14); },
  debriefd: async (p) => { await play(p, 'invoice', 'defender', 99); await run(p, 14); },
  // Pictures for the title screen, cropped from the game itself.
  boat: async (p) => { await app(p, 'set', { side: 'attacker', scenario: 'invoice' }); await app(p, 'begin'); await run(p, 2); await p.evaluate(() => { const a = window.__breach.app; a.act(a.state().moves.find((m) => m.id === a.state().view.hint.move)); }); await run(p, 2.1); await bare(p); },
  share: async (p) => { await p.setViewportSize({ width: 1200, height: 630 }); await p.evaluate(() => window.__breach.city.resize()); await run(p, 3); await p.addStyleTag({ content: '.sides,.extras,#corner,.brand p,#app::after{display:none!important}' }); },
  tower: async (p) => { await app(p, 'go', 'explore'); await app(p, 'choose', await host(p, 'soc')); await run(p, 5.5); await bare(p); },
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
