import { describe, expect, it } from 'vitest';
import { caseById, CASES, lessonById, LESSONS } from '../src/content';
import { QUESTIONS, questionFor } from '../src/content/quiz';
import { tagById, TAGS } from '../src/content/tags';
import { ISLANDS } from '../src/city/layout';
import { GAME_DEFENSES } from '../src/game/defenses';
import { KEYS } from '../src/game/state';
import { HOSTS } from '../src/sim/world';

const words = (s: string) => s.trim().split(/\s+/).length;
const sentences = (s: string) => s.replace(/\b([ap])\.m\./g, '$1m').match(/[.!?]["']?(?=\s|$)/g)?.length ?? 0;
const missing = (ids: string[], has: { has: (id: string) => boolean }) => ids.filter((id) => !has.has(id));

describe('tags', () => {
  it('has one tag for every id', () => {
    expect(tagById.size).toBe(TAGS.length);
  });
  it('explains every machine and nothing that does not exist', () => {
    expect(missing(HOSTS.map((h) => `host:${h.id}`), tagById), 'machines without a tag').toEqual([]);
    const real = new Set(HOSTS.map((h) => `host:${h.id}`));
    expect(TAGS.filter((t) => t.id.startsWith('host:') && !real.has(t.id)).map((t) => t.id), 'tags for unknown machines').toEqual([]);
    for (const h of HOSTS) expect(tagById.get(`host:${h.id}`)!.name).toBe(h.name);
  });
  it('explains every defense under the name the shop uses', () => {
    expect(missing(GAME_DEFENSES.map((d) => `defense:${d.id}`), tagById), 'defenses without a tag').toEqual([]);
    expect(GAME_DEFENSES.filter((d) => tagById.get(`defense:${d.id}`)!.name !== d.name).map((d) => `${d.id}: ${d.name}`), 'defenses with another name').toEqual([]);
  });
  it('explains every login and every district', () => {
    expect(missing(Object.keys(KEYS).map((k) => `key:${k}`), tagById), 'logins without a tag').toEqual([]);
    for (const [k, v] of Object.entries(KEYS)) expect(tagById.get(`key:${k}`)!.name).toBe(v.name);
    expect(missing(ISLANDS.map((i) => `island:${i.id}`), tagById), 'districts without a tag').toEqual([]);
    for (const i of ISLANDS) expect(tagById.get(`island:${i.id}`)!.name).toBe(i.label);
  });
  it('explains every level of noise, disruption, status, alert, access and grade', () => {
    const ids = [
      ...[0, 1, 2, 3].flatMap((n) => [`noise:${n}`, `disruption:${n}`]),
      ...['healthy', 'suspicious', 'compromised', 'isolated', 'encrypted', 'damaged', 'unknown', 'mine'].map((s) => `status:${s}`),
      ...['low', 'medium', 'high'].map((s) => `severity:${s}`), ...['new', 'confirmed', 'false-alarm', 'closed', 'urgent'].map((s) => `alert:${s}`),
      ...['none', 'user', 'admin'].map((s) => `access:${s}`), ...'SABCD'.split('').map((g) => `grade:${g}`),
      ...['machines-lost', 'data-stolen', 'backups', 'work'].map((s) => `report:${s}`),
      'minutes', 'points', 'heat', 'uptime', 'machine-code', 'attack-id', 'red-team', 'blue-team', 'bridge', 'cable'];
    expect(missing(ids, tagById)).toEqual([]);
  });
  it('points only at lessons that exist', () => {
    expect(TAGS.filter((t) => t.lesson && !lessonById.has(t.lesson)).map((t) => `${t.id} -> ${t.lesson}`)).toEqual([]);
  });
  it.each(TAGS)('$id is short', (t) => {
    expect(t.name).toBeTruthy();
    expect(sentences(t.what)).toBeGreaterThanOrEqual(1);
    expect(sentences(t.what)).toBeLessThanOrEqual(2);
    expect(words(t.what)).toBeLessThanOrEqual(40);
    if (t.why) { expect(sentences(t.why)).toBe(1); expect(words(t.why)).toBeLessThanOrEqual(30); }
  });
});

describe('questions', () => {
  it('has one for every lesson and every real case', () => {
    expect(missing(LESSONS.map((l) => l.id), questionFor), 'lessons without a question').toEqual([]);
    expect(missing(CASES.map((c) => c.id), questionFor), 'cases without a question').toEqual([]);
  });
  it('is about something that exists', () => {
    expect(QUESTIONS.filter((x) => !lessonById.has(x.about) && !caseById.has(x.about)).map((x) => x.about)).toEqual([]);
  });
  it('never repeats', () => {
    expect(new Set(QUESTIONS.map((x) => x.id)).size).toBe(QUESTIONS.length);
    expect(new Set(QUESTIONS.map((x) => x.ask.toLowerCase())).size).toBe(QUESTIONS.length);
  });
  it.each(QUESTIONS)('$id has one right answer and explains them all', (x) => {
    expect(x.options.length).toBeGreaterThanOrEqual(3);
    expect(x.options.length).toBeLessThanOrEqual(4);
    expect(x.options.filter((o) => o.right).length).toBe(1);
    expect(new Set(x.options.map((o) => o.text.toLowerCase())).size).toBe(x.options.length);
    expect(new Set(x.options.map((o) => o.because)).size).toBe(x.options.length);
    expect(x.ask).toMatch(/\?$/);
    expect(words(x.ask)).toBeLessThanOrEqual(50);
    for (const o of x.options) {
      expect(words(o.text), o.text).toBeLessThanOrEqual(16);
      expect(o.text, 'options are phrases, without a full stop').not.toMatch(/[.!]$/);
      expect(words(o.because), o.because).toBeGreaterThanOrEqual(6);
      expect(o.because).toMatch(/[.]$/);
    }
  });
  it('puts the right answer in every place about equally often', () => {
    const at = [0, 0, 0, 0];
    for (const x of QUESTIONS) at[x.options.findIndex((o) => o.right)]++;
    for (const n of at.slice(0, 3)) {
      expect(n / QUESTIONS.length, `right answers by place: ${at}`).toBeGreaterThan(0.22);
      expect(n / QUESTIONS.length, `right answers by place: ${at}`).toBeLessThan(0.42);
    }
  });
  it('does not give the answer away by its length', () => {
    let right = 0, wrong = 0, longest = 0, expected = 0;
    for (const x of QUESTIONS) {
      const r = x.options.find((o) => o.right)!.text.length, others = x.options.filter((o) => !o.right).map((o) => o.text.length);
      right += r; wrong += others.reduce((a, b) => a + b, 0) / others.length;
      if (r > Math.max(...others)) longest++;
      expected += 1 / x.options.length;
    }
    expect(right / wrong).toBeGreaterThan(0.9);
    expect(right / wrong).toBeLessThan(1.1);
    expect(longest, `the right answer is the longest ${longest} times, chance would give ${expected.toFixed(1)}`).toBeLessThan(expected * 1.3);
  });
  it('looks through both pairs of eyes', () => {
    const red = QUESTIONS.filter((x) => x.side === 'attacker').length, blue = QUESTIONS.filter((x) => x.side === 'defender').length;
    expect(red / (red + blue)).toBeGreaterThan(0.35);
    expect(red / (red + blue)).toBeLessThan(0.65);
  });
});

describe('writing', () => {
  const ALL: [string, string][] = [
    ...TAGS.flatMap((t) => [t.name, t.what, t.why ?? ''].filter(Boolean).map((s): [string, string] => [t.id, s])),
    ...QUESTIONS.flatMap((x) => [x.ask, ...x.options.flatMap((o) => [o.text, o.because])].map((s): [string, string] => [x.id, s]))];
  const bad = (re: RegExp) => ALL.filter(([, s]) => re.test(s));
  it('keeps to the rules of the house', () => {
    expect(bad(/[\u2012-\u2015;\u2018\u2019\u201C\u201D\u2026]|\p{Extended_Pictographic}|--|\s{2,}|^\s|\s$/u)).toEqual([]);
    expect(bad(/\bnot just\b|\bnot only\b|\bdelve|\bleverag|\bcrucial|\brobust\b|\bseamless|\blandscape\b|\bgame.changer|\bcutting.edge|\bin today's\b|\bit's important to\b|\brealm\b|\bgenuine/i)).toEqual([]);
    expect(bad(/\b(colour|behaviour|favour|neighbour|defence|licence|organis|recognis|realis|centre|cheque|practis|cancell(ed|ing)\b)\w*|\bprogrammes?\b/i)).toEqual([]);
  });
  it('contains no commands or tool recipes', () => {
    expect(bad(/\.exe\b|\bmimikatz\b|\bcobalt strike\b|\bvssadmin\b|\bwevtutil\b|\bpsexec\b|\s--?[a-z]{2,}\b|HKLM|C:\\/i)).toEqual([]);
  });
});
