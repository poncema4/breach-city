import { describe, expect, it } from 'vitest';
import { caseById, CASES, INSIDE, insideOf, lessonById, LESSONS } from '../src/content';
import type { ItemKind, Source } from '../src/content';
import { currentId } from '../src/content/names';
import { HOSTS } from '../src/sim/world';
import { headings } from '../src/ui/guide';

const TECHNIQUES = ['T1566.001', 'T1204.002', 'T1059.001', 'T1071.001', 'T1003.001', 'T1018', 'T1021.002', 'T1021.001', 'T1078', 'T1078.002', 'T1078.004',
  'T1133', 'T1195.002', 'T1552', 'T1550.001', 'T1530', 'T1567.002', 'T1114', 'T1490', 'T1484.001', 'T1486', 'T1070.001',
  'T1566.004', 'T1606.002', 'T1136.002', 'T1560', 'T1072', 'T1041', 'T1567',
  'T1656', 'T1621', 'T1190', 'T1657', 'T1591', 'T1098.005', 'T1505.003', 'T1588.007', 'T0822', 'T0846', 'T0826', 'T0855'];
const DEFENSES = ['mfa', 'segmentation', 'edr', 'least-privilege', 'immutable-backups', 'patching', 'email-filtering', 'logging', 'incident-response',
  'network-isolation', 'password-reset', 'threat-hunting', 'app-allowlisting', 'vendor-risk', 'ai-guardrails', 'cloud-permissions',
  'ot-segmentation', 'emergency-patching', 'data-cleanup', 'desk-checks', 'phishing-resistant', 'call-back', 'two-approvers', 'paper-plan'];
const CONCEPTS = ['prompt-injection', 'ransomware', 'zero-trust', 'domain-controller', 'lateral-movement', 'phishing', 'deepfakes', 'zero-day'];
const CASE_IDS = ['hse-2021', 'colonial-2021', 'solarwinds-2020', 'echoleak-2025', 'maersk-notpetya-2017', 'target-2013', 'capital-one-2019', 'nagoya-2023', 'mgm-2023', 'arup-2024', 'moveit-2023'];
const STORIED = ['fin-03', 'itd-01', 'exe-01', 'mail', 'vpn', 'proxy', 'website', 'partner', 'jump', 'dc', 'files', 'erp-app', 'erp-db', 'backup', 'soc', 'patch',
  'wms', 'hr-app', 'intranet', 'print', 'cloud-app', 'storage', 'data', 'vault', 'assistant', 'build', 'tos', 'scada', 'historian', 'eng', 'gate', 'crane', 'reefer', 'safety'];
const KINDS: ItemKind[] = ['door', 'person', 'key', 'files', 'program', 'screen', 'vault', 'mail', 'robot', 'camera', 'pipe'];

const words = (s: string) => s.trim().split(/\s+/).length;
const INTERIORS = HOSTS.map((h) => insideOf(h.id));

/** Every string a player can read, with a path for the error message. URLs are not prose. */
function texts(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return path.endsWith('.url') ? [] : [[path, value]];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => texts(v, `${path}.${k}`));
  return [];
}
const ALL = [
  ...LESSONS.flatMap((l) => texts(l, l.id)), ...CASES.flatMap((c) => texts(c, c.id)), ...INTERIORS.flatMap((i) => texts(i, i.host)),
];

const checkSources = (id: string, sources: Source[]) => {
  expect(sources.length, id).toBeGreaterThan(0);
  expect(new Set(sources.map((s) => s.url)).size, `${id} repeats a source`).toBe(sources.length);
  for (const s of sources) {
    expect(new URL(s.url).protocol, s.url).toBe('https:');
    expect(s.title && s.publisher, s.url).toBeTruthy();
  }
};

describe('lessons', () => {
  it('has exactly one lesson for every required id', () => {
    expect(LESSONS.map((l) => l.id).sort()).toEqual([...TECHNIQUES, ...DEFENSES, ...CONCEPTS].sort());
    expect(lessonById.size).toBe(LESSONS.length);
  });
  it('files each lesson under the right kind', () => {
    for (const id of TECHNIQUES) expect(lessonById.get(id)?.kind, id).toBe('technique');
    for (const id of DEFENSES) expect(lessonById.get(id)?.kind, id).toBe('defense');
    for (const id of CONCEPTS) expect(lessonById.get(id)?.kind, id).toBe('concept');
  });
  it.each(LESSONS)('$id is complete and the right length', (l) => {
    expect(l.name && l.signs).toBeTruthy();
    expect(words(l.how), 'words in how').toBeGreaterThanOrEqual(60);
    expect(words(l.how), 'words in how').toBeLessThanOrEqual(110);
    expect(words(l.simple), 'words in simple').toBeLessThan(30);
    expect(l.simple.replace(/"[^"]*"/g, '').match(/[.!?](\s|$)/g)?.length, 'simple is one sentence').toBe(1);
    expect(l.stops.length).toBeGreaterThanOrEqual(3);
    checkSources(l.id, l.sources);
  });
});

describe('how a lesson is shown', () => {
  it('says a defense helps stop things, never that it needs them', () => {
    for (const l of LESSONS) {
      const head = headings(l), helps = l.kind === 'defense' || l.id === 'zero-trust';
      expect(head.stops, l.id).toBe(helps ? 'What it helps stop' : l.id === 'domain-controller' ? 'How to protect it' : 'What stops it');
      expect(head.how, l.id).toBe(helps || l.id === 'domain-controller' ? 'How it works' : 'How it happens');
    }
  });
  it('shows the number MITRE uses today', () => {
    expect(currentId('T1070.001')).toBe('T1685.005');
    expect(lessonById.get('T1070.001')!.how).toMatch(/T1685\.005.*T1070\.001/);
    expect(lessonById.get('T1656')!.how).toMatch(/T1684\.001.*T1656/);
    expect(lessonById.get('T0855')!.how).toMatch(/T1692\.001.*T0855/);
    // The link opens the page with the number on show.
    for (const l of LESSONS) if (l.kind === 'technique') expect(l.sources[0].url, l.id).toBe(`https://attack.mitre.org/techniques/${currentId(l.id).replace('.', '/')}/`);
  });
});

describe('real cases', () => {
  it('has every required case once', () => {
    expect(CASES.map((c) => c.id).sort()).toEqual([...CASE_IDS].sort());
    expect(caseById.size).toBe(CASES.length);
  });
  it.each(CASES)('$id tells its story in four to six steps', (c) => {
    expect(c.id.endsWith(String(c.year))).toBe(true);
    expect(c.story.length).toBeGreaterThanOrEqual(4);
    expect(c.story.length).toBeLessThanOrEqual(6);
    for (const s of c.story) expect(s.when && s.what).toBeTruthy();
    expect(c.name && c.who && c.damage && c.lesson).toBeTruthy();
    checkSources(c.id, c.sources);
  });
});

describe('interiors', () => {
  it('has a story for every important building, once, and only for real hosts', () => {
    expect(INSIDE.map((i) => i.host).sort()).toEqual([...STORIED].sort());
    const ids = new Set(HOSTS.map((h) => h.id));
    for (const i of INSIDE) expect(ids.has(i.host), i.host).toBe(true);
  });
  it.each(INTERIORS)('$host is furnished', (i) => {
    expect(i.floors.length).toBeGreaterThanOrEqual(3);
    expect(i.floors.length).toBeLessThanOrEqual(4);
    const names = i.floors.flatMap((f) => f.items.map((x) => x.name));
    expect(new Set(names).size, 'item names repeat').toBe(names.length);
    for (const f of i.floors) {
      expect(f.name && f.about).toBeTruthy();
      expect(f.items.length).toBeGreaterThanOrEqual(3);
      expect(f.items.length).toBeLessThanOrEqual(5);
      for (const x of f.items) {
        expect(KINDS).toContain(x.kind);
        expect(x.name.length, x.name).toBeLessThanOrEqual(48);
        expect(x.about.length, x.name).toBeGreaterThan(20);
      }
    }
    expect(i.floors.some((f) => f.items.some((x) => x.prize)), 'something worth stealing').toBe(true);
    expect(i.floors.some((f) => f.items.some((x) => x.kind === 'door')), 'a way in').toBe(true);
  });
  it('gives every ordinary desk its own person', () => {
    const people = INTERIORS.filter((i) => !STORIED.includes(i.host)).map((i) => i.floors[1].items[0].name);
    expect(new Set(people).size).toBe(people.length);
    expect(people).not.toContain('A member of staff');
  });
  it('copes with a host it has never heard of', () => {
    expect(insideOf('new-laptop').floors.length).toBe(3);
  });
  it('agrees with the rules of the game about where the big keys are', () => {
    const keys = (id: string) => insideOf(id).floors.flatMap((f) => f.items).filter((x) => x.prize).map((x) => x.name).join(' | ');
    expect(keys('fin-03')).toMatch(/Help desk login/);
    expect(keys('jump')).toMatch(/Domain administrator login/);
    expect(keys('itd-02')).toMatch(/Domain administrator login/);
    expect(keys('vpn')).toMatch(/contractor/i);
    expect(keys('wms')).toMatch(/contractor/i);
    for (const id of ['build', 'vault']) expect(keys(id)).toMatch(/master cloud key/);
    for (const id of ['itd-03', 'cloud-app']) expect(keys(id)).toMatch(/build robot/);
  });
});

describe('writing', () => {
  it('avoids banned characters and stray spaces', () => {
    const banned = /[\u2012-\u2015;\u2018\u2019\u201C\u201D\u2026]|\p{Extended_Pictographic}|--|\s{2,}|^\s|\s$/u;
    expect(ALL.filter(([, t]) => banned.test(t))).toEqual([]);
  });
  it('avoids hype and stock phrases', () => {
    const banned = /\bnot just\b|\bnot only\b|\bdelve|\bleverag|\bcrucial|\brobust\b|\bseamless|\blandscape\b|\bgame.changer|\bcutting.edge|\bin today's\b|\bit's important to\b/i;
    expect(ALL.filter(([p, t]) => !/\.sources\./.test(p) && banned.test(t))).toEqual([]);
  });
  it('uses American spelling', () => {
    // Titles of British publications keep their own spelling.
    const british = /\b(colour|behaviour|favour|neighbour|defence|licence|organis|recognis|realis|centre|cheque|practis)\w*|\bprogrammes?\b/i;
    expect(ALL.filter(([p, t]) => !/\.sources\./.test(p) && british.test(t.replace('National Cyber Security Centre', '')))).toEqual([]);
  });
  it('contains no commands or tool recipes', () => {
    const recipe = /\.exe\b|\bmimikatz\b|\bcobalt strike\b|\bvssadmin\b|\bwevtutil\b|\bpsexec\b|\s--?[a-z]{2,}\b|HKLM|C:\\/i;
    expect(ALL.filter(([, t]) => recipe.test(t))).toEqual([]);
  });
});
