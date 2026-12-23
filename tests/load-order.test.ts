import { expect, it, vi } from 'vitest';

/** Files of the rules may point at each other, but whichever is loaded first, nothing may break. */
const FILES = import.meta.glob(['../src/game/**/*.ts', '../src/content/*.ts', '../src/sim/*.ts']);
for (const [path, load] of Object.entries(FILES)) it(`can be loaded first: ${path.replace('../src/', '')}`, async () => { vi.resetModules(); await expect(load()).resolves.toBeDefined(); });
