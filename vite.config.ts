import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { watch: { ignored: ['**/media/**', '**/art/**', '**/tests/**'] } },
  test: { dir: 'tests', testTimeout: 60_000 },
});
