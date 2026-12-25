// Opens every tool on phones held sideways and upright and on laptops, and makes sure that each button can be seen and really pressed.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.env.BREACH_URL ?? 'http://localhost:5198/?capture&flat', pics = process.env.PICS, browser = await chromium.launch({ channel: 'msedge', headless: true });
const sizes = (process.env.SIZES ?? '844x390,667x375,740x360,390x844,1366x768,1280x640').split(',').map((s) => s.split('x').map(Number)), STORIES = ['invoice', 'forgotten-login', 'trusted-update', 'helpful-assistant', 'unlocked-window', 'familiar-face', 'help-desk-call', 'cold-port'];
let bad = 0;
for (const [w, h] of sizes) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, ...(w < 1000 ? { isMobile: true, hasTouch: true } : {}) })).newPage(), seen = new Map(); page.on('pageerror', (e) => { bad++; console.log('error', e.message); });
  for (const [k, side] of [['attacker'], ['defender']].entries()) if ((process.env.SIDES ?? 'attacker,defender').includes(side[0])) for (const [n, scenario] of STORIES.entries()) for (const seed of [11, 12]) {
    await page.goto(`${url}&seed=${seed + n + k}`); await page.waitForSelector('html[data-ready="1"]', { state: 'attached' });
    const ok = await page.evaluate(([s, c, l]) => { try { const a = window.__breach.app; a.set({ side: s, scenario: c, level: l }); a.begin(); return a.state().view.scenario.id === c; } catch { return false; } }, [side[0], scenario, seed % 2 ? 'guided' : 'standard']); if (!ok) continue;
    await page.waitForTimeout(250);
    for (let turn = 0; turn < 14; turn++) {
      const ids = await page.evaluate(() => { const a = window.__breach.app; a.settle(); a.step(0.1, false); const t = a.state(); return t.view.phase === 'live' ? [...new Map(t.moves.filter((m) => !m.locked && m.id !== 'settle').map((m) => [m.family ?? m.id.split(':')[0], m.id])).values()] : t.view.phase === 'over' ? null : []; }); if (!ids) break;
      for (const id of ids) {
        const kind = await page.evaluate((i) => { const a = window.__breach.app, m = a.state().moves.find((x) => x.id === i); if (m) a.work(m); const q = document.querySelector('#bench .stage > *'); return q ? `${q.className} ${q.querySelector('[class*="k-"]')?.className ?? ''}` : ''; }, id); if (!kind) break;
        if ((seen.get(kind) ?? 0) < (/r-copy/.test(kind) ? 5 : 2)) {
          seen.set(kind, (seen.get(kind) ?? 0) + 1); await page.waitForTimeout(380); await page.waitForFunction(() => !(document.querySelector('#bench')?.getAnimations() ?? []).some((a) => a.playState === 'running'), null, { timeout: 8000 }); // a slow laptop may still be sliding it in
          const wrong = await page.evaluate(() => {
            const out = [], box = document.querySelector('#bench'), stage = box.querySelector('.stage'), over = stage.scrollHeight - stage.clientHeight, name = (e) => `"${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 34)}"`;
            if (over > 6) out.push(`the work is ${over} px too tall`);
            for (const e of box.querySelectorAll('.stage *')) { if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const s = getComputedStyle(e), q = document.createRange(); q.selectNodeContents(e); const r = q.getBoundingClientRect(), b = e.closest('button'); if (!b || r.height < 2 || s.visibility === 'hidden' || s.clip !== 'auto' || e.closest('.sr, [aria-hidden=true]')) continue; const B = b.getBoundingClientRect(); if ((r.bottom > B.bottom + 4 || r.top < B.top - 4) && !b.matches('.r-block')) out.push(`the text of ${name(e)} leaves its button`); }
            const cover = (x, y) => { const p = x.getBoundingClientRect(), q = y.getBoundingClientRect(); return Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3; }, first = (s) => [...box.querySelectorAll(s)];
            for (const [s, z] of [['.c-chip', '.c-cart'], ['.d-hook', '.d-card:not(.used), .d-dish'], ['.k-key, .b-main', '.k-key, .b-main'], ['.r-foot', '.r-pad, .r-sheet2, .r-table, .r-stream'], ['.v-crank', '.v-reel, .v-tape']]) for (const x of first(s)) for (const y of first(z)) if (x !== y && !x.contains(y) && !y.contains(x) && x.offsetParent && y.offsetParent && cover(x, y)) out.push(`${name(x)} lies on ${name(y)}`);
            for (const e of box.querySelectorAll('.r-drum')) if (e.getBoundingClientRect().height < 70) out.push(`a wheel is only ${Math.round(e.getBoundingClientRect().height)} px tall`);
            for (const e of box.querySelectorAll('button, input')) { const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (e.disabled || r.width < 2 || r.height < 2 || s.visibility === 'hidden' || +s.opacity < 0.1 || s.pointerEvents === 'none' || e.closest('[aria-hidden=true]')) continue; const key = e.closest('.r-foot, footer, header') || e.matches('.b-main, .k-key, .primary, .second'); if (!key) continue; e.scrollIntoView({ block: 'nearest' }); const q = e.getBoundingClientRect(); if (q.bottom > innerHeight + 1 || q.top < -1 || q.right > innerWidth + 1) { out.push(`${name(e)} is off the screen`); continue; } const spots = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]].filter(([x, y]) => { const hit = document.elementFromPoint(q.left + q.width * x, q.top + q.height * y); return !(hit && (e.contains(hit) || hit.contains(e) && !hit.matches('button'))); }); if (spots.length) { const hit = document.elementFromPoint(q.left + q.width * spots[0][0], q.top + q.height * spots[0][1]); out.push(`${name(e)} is covered by ${hit?.tagName}.${hit?.className}`); } }
            return out;
          });
          if (pics) await page.screenshot({ path: `${pics}/${w}x${h}-${kind.trim().replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}-${seen.get(kind)}.png` });
          if (wrong.length) { bad += wrong.length; console.log(`${w}x${h} ${kind.trim()} (${id}, ${scenario})\n   ${wrong.slice(0, 4).join('\n   ')}`); }
        }
        await page.evaluate(() => { const d = document.querySelector('#bench'); d.close?.(); }); await page.waitForFunction(() => !document.querySelector('#bench'), null, { timeout: 5000 }); await page.waitForTimeout(30);
      }
      await page.evaluate(() => { const a = window.__breach.app; a.settle(); const t = a.state(), m = t.moves.find((x) => x.id === t.view.hint?.move && !x.locked) ?? t.moves.find((x) => !x.locked && x.id !== 'settle' && x.id !== 'lay-low'); if (t.view.phase === 'prepare' || t.view.side === 'attacker' || t.view.hint?.move) { if (m) a.act(m, { skill: 0.9, note: '' }); } else { a.resume(); for (let q = 0; q < 40; q++) a.step(0.1, false); } a.settle(); });
    }
  }
  console.log(`${w}x${h}: ${seen.size} kinds of work opened`); if (seen.size < (process.env.SIDES ? 9 : 25)) { bad++; console.log('   too few, so this check did not do its job'); } await page.context().close();
}
console.log(bad ? `${bad} problems` : 'every button can be pressed at every size'); await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad ? 1 : 0);
