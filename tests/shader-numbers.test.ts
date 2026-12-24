import { expect, it } from 'vitest';

/**
 * Some graphics cards blend equal corner values with a tiny error. A number that picks something (which building, which window, which part)
 * must therefore be passed as `flat`, or every pixel may decide differently, and windows turn into random dots.
 */
const FILES = import.meta.glob(['../src/city/**/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const PICKS = /\bv(Host|Side|Pane|Part|Slot|Info)\b/;
for (const [path, code] of Object.entries(FILES)) for (const m of code.matchAll(/(flat\s+|centroid\s+)?varying\s+\w+\s+([^;]+);/g)) if (PICKS.test(m[2])) it(`${path.replace('../src/city/', '')}: ${m[2].trim()} is flat`, () => { expect(m[1]?.trim()).toBe('flat'); });
it('looks at the shaders at all', () => { expect(Object.values(FILES).filter((c) => c.includes('varying')).length).toBeGreaterThan(4); });
