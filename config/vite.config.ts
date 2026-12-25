import { defineConfig } from 'vitest/config';

const at = (path: string) => decodeURIComponent(new URL(path, import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');

/** The page lives in src. Everything that is built goes to dist in the main folder. */
export default defineConfig({
  root: at('../src'), publicDir: at('../public'), cacheDir: at('../node_modules/.vite'),
  build: { outDir: at('../dist'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { port: 5198, fs: { allow: [at('..')] } }, preview: { port: 5198 },
  // Whole games are played in here. On a busy computer that can take minutes, and slow is not the same as wrong.
  test: { root: at('..'), dir: at('../tests'), testTimeout: 300_000, hookTimeout: 300_000 },
});
