import { CASES } from './cases';
import { LESSONS } from './lessons';
import type { Lesson, RealCase } from './types';

export { CASES } from './cases';
export { INSIDE, insideOf } from './inside';
export { LESSONS } from './lessons';
export type { Inside, ItemKind, Lesson, RealCase, Source } from './types';

export const lessonById: ReadonlyMap<string, Lesson> = new Map(LESSONS.map((l) => [l.id, l]));
export const caseById: ReadonlyMap<string, RealCase> = new Map(CASES.map((c) => [c.id, c]));
