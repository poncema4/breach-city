// Presses every button on every screen, on a phone and on a desktop, and reports anything that breaks or does nothing.
// node tools/every-button.mjs [url] [phone|desktop]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/?capture&flat&seed=11', only = process.argv[3], part = process.argv[4]?.split(','), browser = await chromium.launch({ channel: 'msedge', headless: true }); let bad = 0, pressed = 0, gone = 0;
const SCREENS = {
  title: () => window.__breach.app.go('title'),
  cases: () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'invoice' }); a.go('cases'); },
  'cases as defender': () => { const a = window.__breach.app; a.set({ side: 'defender', scenario: 'invoice' }); a.go('cases'); },
  explore: () => window.__breach.app.go('explore'),
  building: () => { const a = window.__breach.app; a.go('explore'); a.choose(window.__breach.hostIndex('dc')); },
  room: () => { const a = window.__breach.app; a.go('explore'); a.enter(window.__breach.hostIndex('fin-03')); },
  map: () => { const a = window.__breach.app; a.go('explore'); a.setMap(true); },
  attack: () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'invoice', level: 'guided' }); a.begin(); },
  'attack, later': () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'invoice', level: 'guided' }); a.begin(); for (let k = 0; k < 5; k++) { a.settle(); a.step(0.1, false); const t = a.state(), m = t.moves.find((x) => x.id === t.view.hint?.move); if (m) a.act(m); } a.settle(); },
  shop: () => { const a = window.__breach.app; a.set({ side: 'defender', scenario: 'invoice', level: 'guided' }); a.begin(); },
  alert: () => { const a = window.__breach.app; a.set({ side: 'defender', scenario: 'invoice', level: 'guided' }); a.begin(); for (let k = 0; k < 60; k++) { a.settle(); a.step(0.1, false); const t = a.state(); if (t.view.alerts.length) break; const m = t.moves.find((x) => x.id === t.view.hint?.move); if (m) a.act(m); else { a.resume(); for (let q = 0; q < 30; q++) a.step(0.1, false); } } },
  report: () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'invoice', level: 'guided' }); a.begin(); for (let k = 0; k < 300 && a.state().screen !== 'debrief'; k++) { a.settle(); a.step(0.1, false); const t = a.state(); if (t.view?.phase === 'over') { for (let q = 0; q < 200; q++) a.step(0.1, false); continue; } const m = t.moves.find((x) => x.id === t.view.hint?.move); if (m) a.act(m); else a.resume(); } },
};
const settle = (p) => p.evaluate(() => { for (let k = 0; k < 4; k++) window.__breach.app.step(0.1); });
const names = (p) => p.evaluate(() => { const top = document.querySelector('dialog[open]') ?? document; return [...top.querySelectorAll('button, summary, input')].filter((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return r.width > 1 && s.visibility !== 'hidden' && !b.disabled; }).map((b, n) => ({ n, name: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 60), dead: b.getAttribute('aria-disabled') === 'true' || !!b.closest('.tabs') && b.getAttribute('aria-pressed') === 'true' })); });
const press = (p, n, name) => p.evaluate(([k, want]) => { const top = document.querySelector('dialog[open]') ?? document; const all = [...top.querySelectorAll('button, summary, input')].filter((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return r.width > 1 && s.visibility !== 'hidden' && !b.disabled; }); const called = (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 60); const it = want === undefined || (all[k] && called(all[k]) === want) ? all[k] : all.find((b) => called(b) === want); it?.click(); return !!it; }, [n, name]);
const look = (p) => p.evaluate(() => { const a = document.querySelector('#app'), q = window.__breach.app.state(); return JSON.stringify([a.dataset.screen, a.hasAttribute('data-map'), a.textContent, [...document.querySelectorAll('[aria-checked],[aria-pressed],[aria-current],[aria-expanded],[aria-label],[open],input,[data-tried]')].map((x) => [x.getAttribute('aria-checked'), x.getAttribute('aria-expanded'), x.getAttribute('aria-pressed'), x.hasAttribute('aria-current'), x.hasAttribute('open'), x.value, x.checked, x.getAttribute('aria-label')]), q.room, q.paused, q.view?.minute, document.activeElement?.textContent]); });
await Promise.all(Object.entries({ desktop: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }).filter(([k]) => !only || only === k).flatMap(([device, opts]) => {
  const list = Object.entries(SCREENS).filter(([k]) => !part || part.includes(k)); return [0, 1].map((lane) => (async () => {
    const context = await browser.newContext({ ...opts, reducedMotion: 'reduce' }), p = await context.newPage(); let where = ''; await context.grantPermissions(['clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
    const fail = (what) => { bad++; console.log(`FAIL ${device}, ${where}: ${what}`); };
    p.on('pageerror', (e) => fail(e.message)); p.on('console', (m) => { if (m.type() === 'error') fail(m.text().slice(0, 200)); });
    await p.addInitScript(() => { navigator.share = async () => { document.querySelector('#app').setAttribute('aria-label', 'shared'); document.querySelector('#notice').textContent = `shared ${Date.now()}`; }; }); // the phone's own share window is outside the page
    const open = async () => { await p.goto(url); await p.waitForSelector('html[data-ready="1"]', { state: 'attached' }); }; await open();
    for (const [name, go] of list.filter((_, k) => k % 2 === lane)) {
      const reach = async () => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.evaluate(go); await settle(p); };
      where = name; await reach(); await p.waitForTimeout(500); await settle(p); const all = await names(p);
      for (const b of all) {
        where = `${name} > ${b.name}`; await reach(); const before = await look(p); if (!(await press(p, b.n, b.name))) { gone++; continue; } /* every game is dealt anew, so this one may not have that button */ await p.waitForTimeout(60); await settle(p); pressed++;
        if (!b.dead && (await look(p)) === before) { await p.waitForTimeout(500); await settle(p); if ((await look(p)) === before) {
          // A button in a notice ignores the first half second, so that it cannot slide under a finger. Once that has passed it has to work.
          const late = await p.evaluate((want) => { const it = [...document.querySelectorAll('#notice.on button')].find((x) => x.textContent.trim() === want); it?.click(); return !!it; }, b.name); if (late) { await p.waitForTimeout(60); await settle(p); }
          if ((await look(p)) === before) fail('nothing happened'); } }
        // One level deeper: everything inside a window that opened.
        if (await p.evaluate(() => !!document.querySelector('dialog[open]:not(#bench)'))) { const inner = await names(p), some = inner.length > 14 ? inner.filter((_, k) => k % Math.ceil(inner.length / 14) === 0) : inner; for (const c of some) { if (/load the city again/i.test(c.name)) continue; where = `${name} > ${b.name} > ${c.name}`; if (!(await p.evaluate(() => !!document.querySelector('dialog[open]')))) { await reach(); await press(p, b.n, b.name); await p.waitForTimeout(60); } await press(p, c.n, c.name); await p.waitForTimeout(25); pressed++; } }
      }
    }
    await context.close();
  })());
}));
console.log(`${pressed} buttons pressed, ${gone} not in the game that was dealt, ${bad ? `${bad} problems` : 'all of them work'}`); await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad ? 1 : 0);
