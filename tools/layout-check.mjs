// Measures every screen at several sizes: nothing overlaps, nothing is cut off, buttons are big enough.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.env.BREACH_URL ?? 'http://localhost:5198/?capture&flat&seed=11', browser = await chromium.launch({ channel: 'msedge', headless: true });
const sizes = [[320, 640], [360, 740], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [844, 390], [667, 375], [740, 360]]; let bad = 0;
await Promise.all(sizes.map(async ([w, h]) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...(h < 500 ? { isMobile: true, hasTouch: true } : {}) })).newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { timeout: 90000 }); await page.waitForSelector('html[data-ready="1"]', { state: 'attached' });
  const visit = {
    title: () => window.__breach.app.go('title'), title2: () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'help-desk-call' }); a.begin(); const t = a.state(), m = t.moves.find((x) => x.id === t.view.hint?.move); a.act(m); a.settle(); a.go('title'); }, cases: () => window.__breach.app.go('cases'), explore: () => window.__breach.app.go('explore'),
    building: () => window.__breach.app.choose(window.__breach.hostIndex('dc')), room: () => window.__breach.app.enter(window.__breach.hostIndex('fin-03')),
    attack: () => { const a = window.__breach.app; a.set({ side: 'attacker', scenario: 'invoice' }); a.begin(); },
    attack2: () => { const a = window.__breach.app; for (let k = 0; k < 5; k++) { a.settle(); a.step(0.1, false); const t = a.state(), m = t.moves.find((x) => x.id === t.view.hint?.move); if (m) a.act(m); } a.settle(); },
    prepare: () => { const a = window.__breach.app; a.set({ side: 'defender', scenario: 'invoice' }); a.begin(); },
    defend: () => { const a = window.__breach.app; for (let k = 0; k < 40; k++) { a.settle(); a.step(0.1, false); const t = a.state(), m = t.moves.find((x) => x.id === t.view.hint?.move); if (t.view.alerts.length > 1) break; if (m) a.act(m); else { a.resume(); for (let q = 0; q < 30; q++) a.step(0.1, false); } } },
    report: () => { const a = window.__breach.app; for (let k = 0; k < 900 && document.querySelector('[data-screen]').dataset.screen !== 'debrief'; k++) { a.settle(); const s = a.state(), m = s.view?.phase === 'live' && k % 3 === 0 && s.moves.find((x) => x.id === s.view.hint?.move && !x.locked); if (m) a.act(m); else { a.resume(); a.step(0.5, false); } } },
  };
  for (const [name, go] of Object.entries(visit)) {
    await page.evaluate((n) => { window.__want = n === 'report' ? 'debrief' : ''; }, name); await page.evaluate(go); if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${w}x${h}-${name}.png` }); } await page.evaluate(() => { for (let k = 0; k < 3; k++) window.__breach.app.step(0.1); });
    const found = await page.evaluate(() => {
      const out = [], shown = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.1; }, name = (e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${(e.textContent ?? '').trim().slice(0, 26)}"`;
      const blocks = [...document.querySelectorAll('#ui > .panel, #ui > .brand, #ui > .sides, #ui > .extras, #corner, #mapbar')].filter(shown);
      blocks.forEach((a, i) => { const p = a.getBoundingClientRect(); if (p.left < -1 || p.right > innerWidth + 1 || p.top < -1 || p.bottom > innerHeight + 1) out.push(`off screen: ${name(a)}`); blocks.slice(i + 1).forEach((b) => { const q = b.getBoundingClientRect(), x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (innerHeight < 500 && a.matches('.cases, #corner') && b.matches('.cases, #corner')) return; /* sideways the icons sit in the empty corner of this panel */ if (x > 1 && y > 1) out.push(`overlap ${Math.round(x)}x${Math.round(y)}: ${name(a)} and ${name(b)}`); }); });
      for (const b of document.querySelectorAll('button, a, summary, input')) { if (!shown(b) || b.matches('.place')) continue; const r = b.getBoundingClientRect(); if (r.height < 30 || r.width < 30) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)}: ${name(b)}`); }
      for (const e of document.querySelectorAll('#ui *')) if (shown(e) && !e.matches('.case-detail') && e.scrollWidth > e.clientWidth + 2 && !['auto', 'scroll', 'hidden'].includes(getComputedStyle(e).overflowX) && e.clientWidth && getComputedStyle(e).display !== 'inline') out.push(`text spills: ${name(e)}`);
      const kids = [...document.querySelectorAll('.move')].filter(shown); for (const m of kids) { const t = m.querySelector('b'), l = m.querySelector('.link'); if (!t || !l) continue; const range = document.createRange(); range.selectNodeContents(t); const L = l.getBoundingClientRect(); for (const p of range.getClientRects()) if (Math.min(p.right, L.right) - Math.max(p.left, L.left) > 0 && Math.min(p.bottom, L.bottom) - Math.max(p.top, L.top) > 0) out.push(`Why touches: ${name(m)}`); }
      // Held sideways, a new player still has to see that there is more than one story.
      const list = document.querySelector('.case-list'), foot = document.querySelector('.cases .go')?.getBoundingClientRect().top; if (list && innerHeight < 500) for (const b of list.children) if (b.getBoundingClientRect().bottom > foot + 1) out.push(`story out of sight: ${name(b)}`);
      if (window.__want && document.documentElement.dataset.screen !== window.__want && !document.querySelector(`#app[data-screen=${window.__want}]`)) out.push(`never reached ${window.__want}`);
      return [...new Set(out)];
    });
    if (found.length) { bad += found.length; console.log(`${w}x${h} ${name}\n   ${found.slice(0, 5).join('\n   ')}`); }
  }
  if (errors.length) { bad++; console.log(w, errors[0]); }
}));
console.log(bad ? `${bad} problems` : 'all screens clean at all sizes'); await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad ? 1 : 0);
