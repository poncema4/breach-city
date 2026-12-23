// Is every text easy to read on every screen? Finds text that is too small, squeezed, cut off, too tight or too wide. node tools/text-check.mjs [url] [WxH,WxH]
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LOCALAPPDATA, 'claude-web-tools', 'package.json'))('playwright-core');
const url = process.argv[2] ?? 'http://localhost:5198/?capture&flat&seed=11', sizes = (process.argv[3] ?? '320x568,360x740,390x664,430x932,844x390,768x1024,1024x768,1280x720,1440x900,1920x1080,2560x1440').split(',').map((s) => s.split('x').map(Number));
const play = (side, scenario, n) => `(() => { const a = window.__breach.app; a.set({ side: '${side}', scenario: '${scenario}', level: 'guided' }); a.begin(); for (let k = 0; k < ${n}; k++) { a.settle(); a.step(0.1, false); const t = a.state(); if (t.view.phase === 'over') break; if ('${side}' === 'defender' && t.view.alerts.length) break; const m = t.moves.find((x) => x.id === t.view.hint?.move && !x.locked); if (m) a.act(m); else { a.resume(); for (let q = 0; q < 30; q++) a.step(0.1, false); } } a.settle(); })()`;
const click = (sel) => `document.querySelector(${JSON.stringify(sel)})?.click()`, byText = (t) => `[...document.querySelectorAll('button')].find((b) => b.getBoundingClientRect().width && (b.textContent + (b.getAttribute('aria-label') ?? '')).includes(${JSON.stringify(t)}))?.click()`;
const SCREENS = {
  title: `window.__breach.app.go('title')`, 'stories, attack': `window.__breach.app.set({ side: 'attacker' }); window.__breach.app.go('cases')`, 'stories, defend': `window.__breach.app.set({ side: 'defender' }); window.__breach.app.go('cases')`,
  building: `window.__breach.app.go('explore'); window.__breach.app.choose(window.__breach.hostIndex('dc'))`, room: `window.__breach.app.go('explore'); window.__breach.app.enter(window.__breach.hostIndex('fin-03'))`,
  attack: play('attacker', 'invoice', 0), 'attack, later': play('attacker', 'invoice', 5), 'attack, tools': `${play('attacker', 'invoice', 5)}; ${click('.tabs button:last-child')}`, shop: play('defender', 'invoice', 0), alert: play('defender', 'invoice', 60),
  report: `(() => { ${play('attacker', 'invoice', 300)}; const a = window.__breach.app; for (let q = 0; q < 300 && a.state().screen !== 'debrief'; q++) a.step(0.1, false); })()`,
  'how to play': `window.__breach.app.go('title'); ${byText('How to play')}`, settings: `window.__breach.app.go('title'); ${byText('Settings')}`, 'field guide': `window.__breach.app.go('title'); ${byText('Field guide')}`, record: `window.__breach.app.go('title'); ${byText('Your record')}`, 'ai lab': `window.__breach.app.go('title'); ${byText('Test the AI')}`,
};
const measure = () => {
  const top = document.querySelector('dialog[open]') ?? document.querySelector('#app'), out = [];
  for (const el of top.querySelectorAll('*')) {
    if (el.closest('svg, .sr, .label, #labels') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim().length > 1)) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || Number(s.opacity) < 0.1) continue;
    const text = el.textContent.trim().replace(/\s+/g, ' '), range = document.createRange(); range.selectNodeContents(el); const rows = []; for (const q of range.getClientRects()) if (q.width > 1 && !rows.some((y) => Math.abs(y - q.top) < 6)) rows.push(q.top);
    const size = parseFloat(s.fontSize), lh = parseFloat(s.lineHeight) || size * 1.2, per = text.length / rows.length, say = (what) => out.push(`${what} | ${el.tagName.toLowerCase()}.${el.className || el.parentElement.className} "${text.slice(0, 46)}"`);
    if (size === 0) continue; // on the smallest phones the map button is only its picture
    if (size < 12.5) say(`too small, ${size}px`);
    if (size > 100) say(`too big, ${size}px`);
    if (rows.length > 1 && lh / size < (size > 24 ? 0.88 : 1.1)) say(`lines too tight, ${(lh / size).toFixed(2)}`);
    if (rows.length > 3 && per < 11) say(`squeezed, ${rows.length} lines of ${per.toFixed(0)} letters`);
    if (rows.length > 2 && per > 100) say(`lines too long, ${per.toFixed(0)} letters`);
    if (s.overflow !== 'visible' && s.overflowX !== 'auto' && s.overflowY !== 'auto' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3)) say('cut off');
    if (s.letterSpacing !== 'normal' && parseFloat(s.letterSpacing) / size < -0.05) say('letters too close');
  }
  return [...new Set(out)];
};
const browser = await chromium.launch({ channel: 'msedge', headless: true }), found = new Map(); let seen = 0;
const queue = [...sizes]; // four sizes at a time, in one browser
await Promise.all([0, 1, 2, 3].map(async () => { for (let next = queue.shift(); next; next = queue.shift()) {
  const [width, height] = next;
  const phone = width < 900, c = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', (e) => found.set(`error: ${e.message}`, [`${width}x${height}`]));
  await p.goto(url); await p.waitForSelector('html[data-ready="1"]', { state: 'attached' });
  for (const [name, go] of Object.entries(SCREENS)) {
    await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.evaluate(go); await p.waitForTimeout(name === 'ai lab' ? 500 : 120); await p.evaluate(() => { for (let k = 0; k < 4; k++) window.__breach.app.step(0.1); }); seen++;
    for (const f of await p.evaluate(measure)) { const k = `${name}: ${f}`; found.set(k, [...(found.get(k) ?? []), `${width}x${height}`]); }
  }
  await c.close();
} }));
for (const [k, v] of found) console.log(`${k}   at ${v.length === sizes.length ? 'every size' : v.join(' ')}`);
console.log(found.size ? `${found.size} texts to look at` : `${seen} screens read well`); await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(found.size ? 1 : 0);
