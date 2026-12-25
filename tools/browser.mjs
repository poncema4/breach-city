// The browser and the video tool for all scripts in this folder. Uses Edge or Chrome, whichever is installed, and the browser of Playwright itself when neither is.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import path from 'node:path';
mkdirSync('media', { recursive: true });
/** A package of this project, or one from the folder named in BREACH_TOOLS for whoever keeps such tools in one place. */
export const need = (name) => {
  for (const from of [import.meta.url, process.env.BREACH_TOOLS && path.join(process.env.BREACH_TOOLS, 'package.json')].filter(Boolean)) try { return createRequire(from)(name); } catch { /* the next place */ }
  throw new Error(`This script needs ${name}. Run: npm install --no-save ${name}`);
};
export const pw = need('playwright-core'), { devices, webkit, firefox } = pw;
export const chromium = {
  async launch(options = {}) {
    const args = (options.args ?? []).filter((a) => process.platform === 'win32' || !a.includes('d3d11')); let last;
    for (const channel of ['msedge', 'chrome', undefined]) try { return await pw.chromium.launch({ ...options, channel, args }); } catch (e) { last = e; }
    throw new Error(`No browser found. Install Edge or Chrome, or run: npx playwright-core install chromium\n${last.message}`);
  },
};
