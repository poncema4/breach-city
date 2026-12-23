import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { watch: { ignored: ['**/media/**', '**/art/**', '**/tests/**'] } },
  // Whole games are played in here. On a busy computer that can take minutes, and slow is not the same as wrong.
  test: { dir: 'tests', testTimeout: 300_000, hookTimeout: 300_000 },
});
