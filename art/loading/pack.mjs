// Packs the graded PNGs into what the site downloads. node art/loading/pack.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';
const from = 'media/loading', to = 'public/pics';
/** Highest quality that stays under the budget. */
const fit = async (png, budget, max) => { for (let q = max; ; q -= 2) { const b = await sharp(png).webp({ quality: q, effort: 6, smartSubsample: true, preset: 'photo' }).toBuffer(); if (b.length <= budget || q < 20) return [b, q]; } };
let css = '';
for (const [name, sleep, awake] of [['wide', 58_000, 122_000], ['tall', 52_000, 112_000]]) {
  if (!existsSync(`${from}/${name}-awake.png`)) continue;
  const [a, qa] = await fit(`${from}/${name}-sleep.png`, sleep, 86), [b, qb] = await fit(`${from}/${name}-awake.png`, awake, 86);
  const o = await sharp(`${from}/${name}-order.png`).webp({ lossless: true, effort: 6 }).toBuffer();
  writeFileSync(`${to}/loading-${name}-sleep.webp`, a); writeFileSync(`${to}/loading-${name}-awake.webp`, b); writeFileSync(`${to}/loading-${name}-order.webp`, o);
  const tiny = await sharp(readFileSync(`${from}/${name}-sleep.png`)).resize({ width: name === 'wide' ? 48 : 20 }).blur(1.1).webp({ quality: 82 }).toBuffer();
  css += `${name}: data:image/webp;base64,${tiny.toString('base64')}\n`;
  console.log(name, 'sleep', a.length, `q${qa}`, 'awake', b.length, `q${qb}`, 'order', o.length, 'total', a.length + b.length + o.length, 'blur', tiny.length);
}
writeFileSync(`${from}/blur.txt`, css);
