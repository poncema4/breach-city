/** The two things the tests need from Node, so the game itself is never typed as if it ran there. */
declare module 'node:fs' { export function readdirSync(path: string): string[]; export function readFileSync(path: string): Uint8Array; }
