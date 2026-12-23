import { describe, expect, it } from 'vitest';
import { CASES } from '../src/content/cases';
import { RECENT_CASES } from '../src/content/cases-recent';
import type { Sector } from '../src/content/cases-recent';
import { LESSONS } from '../src/content/lessons';

/** Written by others as game stories. */
const TAKEN = [/nagoya/, /mgm/, /arup/, /moveit/];
const count = (...s: Sector[]) => RECENT_CASES.filter((c) => s.includes(c.sector)).length;
const inYear = (y: number) => RECENT_CASES.filter((c) => c.year === y).length;
const sentences = (s: string) => s.match(/[.!?](\s|$)/g)?.length ?? 0;
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';

/** Every string a player can read, with a path for the error message. URLs and ids are not prose. */
function texts(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return /\.(url|id|lessons\.\d+)$/.test(path) ? [] : [[path, value]];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => texts(v, `${path}.${k}`));
  return [];
}
const ALL = RECENT_CASES.flatMap((c) => texts(c, c.id));
const PROSE = ALL.filter(([p]) => !p.includes('.sources.'));

describe('recent cases', () => {
  it('has 14 to 18 of them, with ids nobody else uses', () => {
    expect(RECENT_CASES.length).toBeGreaterThanOrEqual(14);
    expect(RECENT_CASES.length).toBeLessThanOrEqual(18);
    const ids = RECENT_CASES.map((c) => c.id);
    expect(new Set([...ids, ...CASES.map((c) => c.id)]).size).toBe(ids.length + CASES.length);
    for (const id of ids) for (const t of TAKEN) expect(id).not.toMatch(t);
  });
  it('covers recent years and many kinds of place', () => {
    expect(inYear(2026)).toBeGreaterThanOrEqual(6);
    expect(inYear(2025)).toBeGreaterThanOrEqual(4);
    expect(count('city')).toBeGreaterThanOrEqual(4);
    expect(count('hospital')).toBeGreaterThanOrEqual(2);
    expect(count('shop')).toBeGreaterThanOrEqual(2);
    expect(count('software')).toBeGreaterThanOrEqual(2);
    for (const s of ['school', 'transport', 'factory', 'utility', 'government'] as const) expect(count(s), s).toBeGreaterThanOrEqual(1);
    expect(RECENT_CASES.some((c) => c.lessons.includes('ai-guardrails')), 'one about AI').toBe(true);
  });
  it('runs from newest to oldest', () => {
    const when = RECENT_CASES.map((c) => c.when);
    expect(when).toEqual([...when].sort().reverse());
  });
  it.each(RECENT_CASES)('$id is complete', (c) => {
    expect(c.when).toMatch(/^20\d\d-(0[1-9]|1[0-2])$/);
    expect(Number(c.when.slice(0, 4))).toBe(c.year);
    expect(c.year).toBeGreaterThanOrEqual(2023);
    expect(c.when <= new Date().toISOString().slice(0, 7), 'in the future').toBe(true);
    expect(c.id.endsWith(`-${c.year}`)).toBe(true);
    expect(c.story.length).toBeGreaterThanOrEqual(4);
    expect(c.story.length).toBeLessThanOrEqual(6);
    for (const s of c.story) expect(s.when && s.what).toBeTruthy();
    expect(c.name && c.who && c.place && c.damage && c.lesson).toBeTruthy();
    expect(sentences(c.matters)).toBeGreaterThanOrEqual(2);
    expect(sentences(c.matters)).toBeLessThanOrEqual(3);
  });
  it.each(RECENT_CASES)('$id mentions no date after today', (c) => {
    for (const [path, t] of texts(c, c.id)) {
      for (const [, month, day, year] of t.matchAll(new RegExp(`\\b(${MONTHS}) (\\d{1,2}), (20\\d\\d)`, 'g'))) {
        expect(new Date(`${month} ${day}, ${year}`).getTime(), path).toBeLessThanOrEqual(Date.now());
      }
    }
  });
  it.each(RECENT_CASES)('$id links to real lessons', (c) => {
    const known = new Set(LESSONS.map((l) => l.id));
    expect(c.lessons.length).toBeGreaterThanOrEqual(2);
    expect(new Set(c.lessons).size).toBe(c.lessons.length);
    for (const id of c.lessons) expect(known.has(id), id).toBe(true);
  });
  it.each(RECENT_CASES)('$id has at least two sources from different places', (c) => {
    expect(c.sources.length).toBeGreaterThanOrEqual(2);
    expect(new Set(c.sources.map((s) => s.url)).size).toBe(c.sources.length);
    expect(new Set(c.sources.map((s) => new URL(s.url).hostname)).size).toBeGreaterThanOrEqual(2);
    for (const s of c.sources) {
      expect(new URL(s.url).protocol, s.url).toBe('https:');
      expect(new URL(s.url).hostname, s.url).not.toMatch(/\.onion$|wikipedia/);
      expect(s.title && s.publisher, s.url).toBeTruthy();
    }
  });
});

describe('writing in the recent cases', () => {
  it('avoids banned characters and stray spaces', () => {
    const banned = /[\u2012-\u2015;\u2018\u2019\u201C\u201D\u2026]|\p{Extended_Pictographic}|--|\s{2,}|^\s|\s$/u;
    expect(ALL.filter(([, t]) => banned.test(t))).toEqual([]);
  });
  it('avoids hype and stock phrases', () => {
    const banned = /\bnot just\b|\bnot only\b|\bdelve|\bleverag|\bcrucial|\brobust\b|\bseamless|\blandscape\b|\bgame.changer|\bcutting.edge|\bin today's\b|\bit's important to\b/i;
    expect(PROSE.filter(([, t]) => banned.test(t))).toEqual([]);
  });
  it('uses American spelling', () => {
    const british = /\b(colour|behaviour|favour|neighbour|defence|licence|organis|recognis|realis|centre|cheque|practis)\w*|\bprogrammes?\b/i;
    expect(PROSE.filter(([, t]) => british.test(t))).toEqual([]);
  });
  it('contains no commands or tool recipes', () => {
    const recipe = /\.exe\b|\bmimikatz\b|\bcobalt strike\b|\bvssadmin\b|\bwevtutil\b|\bpsexec\b|\s--?[a-z]{2,}\b|HKLM|C:\\/i;
    expect(ALL.filter(([, t]) => recipe.test(t))).toEqual([]);
  });
  it('keeps sentences short', () => {
    const long = PROSE.flatMap(([p, t]) => t.split(/(?<=[.!?])\s+/).filter((s) => s.split(/\s+/).length > 34).map((s) => `${p}: ${s}`));
    expect(long).toEqual([]);
  });
});
