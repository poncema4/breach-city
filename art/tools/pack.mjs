// Packs the rendered tool pictures into what the site downloads. node art/tools/pack.mjs [prefix]
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
const from = 'media/tools-art', to = 'src/tools/art', only = process.argv[2] ?? ''; mkdirSync(to, { recursive: true });
let sum = 0;
for (const f of readdirSync(from).filter((n) => n.endsWith('.png') && !n.startsWith('zz') && n.startsWith(only)).sort()) {
  const s = sharp(`${from}/${f}`), { width, isOpaque = (await s.stats()).isOpaque } = await s.metadata();
  const out = await s.webp({ quality: isOpaque ? 74 : 84, alphaQuality: 88, effort: 6, smartSubsample: true }).toFile(`${to}/${f.replace('.png', '.webp')}`);
  sum += out.size; console.log(f, width, `${(out.size / 1024).toFixed(1)} KB`);
}
console.log('total', `${(sum / 1024).toFixed(0)} KB`);
