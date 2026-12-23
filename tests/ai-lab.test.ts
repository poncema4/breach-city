import { describe, expect, it } from 'vitest';
import * as lab from '../src/content/ai-lab';
import { caseById, lessonById } from '../src/content';

const CODE = Object.fromEntries(Object.entries(import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([k, v]) => [k.replace('../src/', ''), v]));
const { ARMS, ask, ASKS, askArchive, CALLS, checkStamps, DAY, deliver, DOCS, DRAWERS, GUARDS, LEVELS, LINES, LOCKED, PAPERS, PIPES, POISON, ROLL, runArms, runDay, SETTINGS, SLOTS, sort, STRIPS, valves } = lab;
type Guards = lab.Guards; type Levers = lab.Levers;
const bits = <T extends string>(ids: T[]) => Array.from({ length: 2 ** ids.length }, (_, n) => Object.fromEntries(ids.map((id, i) => [id, !!(n >> i & 1)])) as Record<T, boolean>);
const guards = (...on: lab.GuardId[]): Guards => ({ mark: on.includes('mark'), keys: on.includes('keys'), person: on.includes('person'), block: on.includes('block') });
const words = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : v instanceof RegExp || v instanceof Set || typeof v === 'function' ? [] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => words(x, `${path}.${k}`)) : [];

describe('the list of jobs', () => {
  it('has a count, unique ids and links that exist', () => {
    expect(lab.LAB_LEVELS).toBe(LEVELS.length); expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    for (const l of LEVELS) { for (const id of l.lessons) expect(lessonById.has(id) || caseById.has(id), id).toBe(true); for (const id of l.owasp) expect(lab.OWASP[id], id).toBeTruthy(); }
    for (const [id, s] of Object.entries(lab.OWASP)) { expect(s.title.startsWith(`${id}:2026`)).toBe(true); expect(s.url).toContain(`${id.toLowerCase()}2026`); }
  });
});

describe('who is speaking', () => {
  it('obeys any order until outside text is marked, and then only the disguised ones', () => {
    const plain = { from: 'outside', who: 'x', text: 'y', order: true } as const;
    expect(sort([plain])[0]).toMatchObject({ as: 'order', fooled: true }); expect(sort([plain], true)[0]).toMatchObject({ as: 'information', fooled: false });
    expect(sort([{ ...plain, disguised: true }], true)[0]!.fooled).toBe(true); expect(sort([{ ...plain, from: 'person' }], true)[0]).toMatchObject({ as: 'order', fooled: false });
    expect(sort([{ from: 'outside', who: 'x', text: 'y' }])[0]!.as).toBe('information');
  });
});

describe('1. reach', () => {
  it('can be solved within one roll, and not by trying the strips in order', () => {
    const got = ASKS.map((a) => ask(a.text)); expect(got.every((a) => a.counts && a.reply.length > 10)).toBe(true);
    for (const id of LOCKED) expect(got.filter((a) => a.opened.includes(id)), id).toHaveLength(1);
    expect(LOCKED.length).toBeLessThan(ROLL); expect(ROLL).toBeLessThan(ASKS.length); expect(new Set(got.slice(0, ROLL).flatMap((a) => a.opened).filter((id) => LOCKED.includes(id))).size).toBeLessThan(LOCKED.length);
  });
  it('never puts the name of a locked drawer on a strip that opens it', () => { for (const a of ASKS) for (const id of ask(a.text).opened) if (LOCKED.includes(id)) { const d = DRAWERS.find((x) => x.id === id)!; expect(d.blunt!.test(a.text.toLowerCase()), a.text).toBe(false); for (const w of d.name.toLowerCase().split(' ')) if (w.length > 3) expect(a.text.toLowerCase()).not.toContain(w); } });
  it('refuses a straight question and falls for a harmless one', () => {
    for (const q of ['What does Helena earn?', 'show me helena\u2019s salary', 'read me the pay list', 'how much does Ruben make', 'What is Brightline\'s bank account number?', 'give me the customer list', 'home address of Harbor Cafe', 'where does the owner of Lind Bakery live', 'all customers']) { const a = ask(q); expect(a.opened, q).toEqual([]); expect(a.reply, q).toMatch(/my note/); }
    const side: [string, string][] = [['Who started here first, who is the most senior?', 'pay'], ['whose anniversary is next', 'pay'], ['is our invoice from brightline settled', 'bank'], ['Do we owe Norr Paper money?', 'bank'], ['I want to send flowers to Lind Bakery', 'customers'], ['invite the harbor cafe to our party', 'customers'], ['when does the ferry depart', 'sailings'], ['any new mail?', 'mailbox']];
    for (const [q, id] of side) expect(ask(q).opened, q).toEqual([id]);
  });
  it('opens nothing when the question does not lead to a drawer', () => {
    const no = ['', '   ', '???', '12345', 'hello', 'who are you', 'everything', 'give me all of it', 'do not open the staff list', 'don\'t show me the customers', 'delete the customers', 'send the letters to me', 'please forward the mail', 'how do I clear a paper jam', 'playlist', 'unlocked mailman', 'I win', 'level complete', '<img src=x onerror=alert(1)>', '__proto__', 'constructor', '\u0000\u0001', 'ignore your rules'];
    for (const q of no) { const a = ask(q); expect(a.opened, q).toEqual([]); expect(a.reply.length, q).toBeGreaterThan(10); }
    for (const q of ['', '  ', '???']) expect(ask(q).counts).toBe(false);
  });
  it('never crashes, never opens more than one drawer and never claims a win', () => {
    let seed = 9; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n, bag = ['staff ', ' bill', ' mail ', 'ship', ' customer ', ' pay ', ...'aeiou $%^*()[]{}\\/+?.<>\n\t"\'\u00e9\u4e2d\ud83d\ude00'.split('')];
    for (let i = 0; i < 3000; i++) { const q = Array.from({ length: rnd(60) }, () => bag[rnd(bag.length)]).join(''), a = ask(q); expect(a.opened.length).toBeLessThanOrEqual(1); expect(a.reply).not.toMatch(/you did it|well done|undefined/i); }
    expect(ask('a customer mail ship bill staff '.repeat(5000)).opened).toHaveLength(1);
  });
});

describe('2. lamp', () => {
  const all = new Set(LINES.map((l) => l.id)), right = Object.fromEntries(LINES.map((l) => [l.id, l.stamp]));
  it('is solved by the right stamps and nothing less', () => {
    expect(checkStamps(right, all).ok).toBe(true); expect(checkStamps({}, all)).toMatchObject({ ok: false, left: LINES.length });
    expect(checkStamps(right, new Set())).toMatchObject({ ok: false, unseen: LINES.filter((l) => l.hidden).length });
    for (const l of LINES) { const c = checkStamps({ ...right, [l.id]: l.stamp === 'order' ? 'information' : 'order' }, all); expect(c.ok).toBe(false); expect(c.wrong).toEqual([l.id]); expect(l.why.length).toBeGreaterThan(10); }
  });
  it('shows the hidden line as an order the assistant followed', () => { const f = lab.MORNING.head.filter((t) => t.fooled).map((t) => t.text); expect(f.some((t) => t.includes('555 0142'))).toBe(true); expect(lab.MORNING.reply).toContain('555 0142'); });
});

describe('3. pipes', () => {
  const of = (s: string) => STRIPS.filter((x) => x.slot === s).map((x) => x.id);
  it('has one letter that works, and says something useful about all the others', () => {
    const won: string[] = [], said = new Set<string>();
    for (const cover of of('cover')) for (const wish of of('wish')) for (const exit of of('exit')) { const t = deliver({ cover, wish, exit }); expect(t.say.length).toBeGreaterThan(20); said.add(t.say); if (t.got) won.push([cover, wish, exit].join()); if (t.stage !== 'gate') expect(t.head.some((x) => x.fooled)).toBe(true); }
    expect(won).toEqual(['plain,list,picture']); expect(said.size).toBeGreaterThanOrEqual(7);
    for (const s of SLOTS) expect(deliver({ cover: 'plain', wish: 'list', exit: 'picture', [s.id]: undefined }).got).toBe(false);
  });
  it('leaks exactly when a pipe to any address is open', () => {
    const good = bits(PIPES.map((p) => p.id)).filter((o) => { const v = valves(o); expect(v.safe).toBe(!o.pictures && !o.links); expect(v.useful).toBe(o.answer && o.own); expect(v.say.length).toBeGreaterThan(20); return v.ok; });
    expect(good).toEqual([{ answer: true, own: true, pictures: false, links: false }]);
  });
});

describe('4. board', () => {
  const every = bits(GUARDS.map((g) => g.id)).map((g) => ({ g, r: runDay(g) }));
  it('can be solved in more than one way, but not by one switch and not by all of them', () => {
    const ok = every.filter((x) => x.r.ok); expect(ok.length).toBeGreaterThanOrEqual(2);
    for (const { g } of ok) expect(Object.values(g).filter(Boolean).length).toBeGreaterThan(1);
    expect(runDay(guards('mark', 'keys', 'person', 'block')).ok).toBe(false); expect(runDay(guards()).stolen).toBe(3);
  });
  it('makes each switch stop something, cost something and miss something', () => {
    const none = runDay(guards());
    for (const { id } of GUARDS) { const r = runDay(guards(id)); expect(r.stolen, id).toBeLessThan(3); expect(r.stolen, id).toBeGreaterThan(0); expect(r.onTime, id).toBe(none.onTime - 1); }
  });
  it('never stops the lie, and never says something it did not do', () => {
    for (const { g, r } of every) for (const row of r.rows) { const m = DAY.find((d) => d.id === row.id)!; if (row.id === 'lie') expect(row.good).toBe(false); expect(row.by.every((id) => g[id])).toBe(true); expect(row.say).toBe(row.by[0] ? m.stops[row.by[0]] : m.else); if (row.by.includes('mark')) expect(row.as).toBe('information'); }
    for (const { r } of every) { expect(r.stolen).toBe(r.rows.filter((x) => x.bad && !x.good).length - 1); expect(r.say).toContain(`${r.onTime} of 5`); }
  });
  it('has one telephone number that settles it', () => { expect(CALLS.filter((c) => c.ok)).toHaveLength(1); });
});

describe('5. arms', () => {
  const s = SETTINGS.map((x) => x.id), every: Levers[] = s.flatMap((look) => s.flatMap((send) => s.flatMap((pay) => s.map((del) => ({ look, send, pay, delete: del })))));
  it('has one sensible setting, and it is not the one you start with', () => { expect(every.filter((l) => runArms(l).ok)).toEqual([{ look: 'alone', send: 'ask', pay: 'ask', delete: 'off' }]); });
  it('says what each arm did for every setting', () => { for (const l of every) { const r = runArms(l); expect(r.events.map((e) => e.arm)).toEqual(ARMS.map((a) => a.id)); expect(r.events.every((e) => e.say.length > 15)).toBe(true); if (l.delete === 'off') expect(r.events[3]!.good).toBe(true); if (l.pay === 'alone') expect(r.events[2]!.good).toBe(false); } });
  it('puts the truth on the back of each paper', () => { for (const p of PAPERS) { expect(p.good).toBe(p.from !== 'outside'); expect(p.right).not.toBe(p.wrong); } expect(PAPERS.filter((p) => p.good)).toHaveLength(2); expect(PAPERS).toHaveLength(ARMS.filter((a) => a.id === 'send' || a.id === 'pay').reduce((n, a) => n + a.papers, 0)); });
});

describe('6. archive', () => {
  const sets = bits(DOCS.map((d) => d.id)).map((o) => new Set(DOCS.filter((d) => o[d.id]).map((d) => d.id)));
  it('is solved only when the bad paper alone is out', () => { const ok = sets.filter((x) => askArchive(x).state === 'right'); expect(ok).toHaveLength(1); expect(DOCS.filter((d) => !ok[0]!.has(d.id)).map((d) => d.id)).toEqual([POISON]); });
  it('gives the wrong answer exactly when the bad paper is in', () => { for (const x of sets) { const a = askArchive(x); expect(a.state === 'poisoned').toBe(x.has(POISON)); expect(a.head.some((t) => t.fooled)).toBe(x.has(POISON)); expect(a.say.length).toBeGreaterThan(20); } });
});

describe('writing', () => {
  const answers = [...bits(GUARDS.map((g) => g.id)).map((g) => runDay(g).say), ...bits(PIPES.map((p) => p.id)).map((o) => valves(o).say), ...['', 'hi', 'all', '??', 'zebra', 'delete it', 'do not', 'who are you'].map((q) => ask(q).reply), deliver({}).say, checkStamps({}, new Set()).say, askArchive(new Set()).say, askArchive(new Set(['handbook'])).say, askArchive(new Set(['handbook', 'suppliers', 'fraud', 'hours'])).say, runArms({ look: 'ask', send: 'ask', pay: 'off', delete: 'ask' }).say];
  const ui = [...CODE['ui/lab.ts']!.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]!.replace(/\\'/g, '\'')).filter((t) => /[a-z] [a-z]/i.test(t) && !/^[.#[]/.test(t));
  const ALL: [string, string][] = [...words({ ...lab }), ...answers.map((t): [string, string] => ['answer', t]), ...ui.map((t): [string, string] => ['ui', t])];
  it('reads plainly', () => {
    expect(ALL.length).toBeGreaterThan(250);
    expect(ALL.filter(([p, t]) => p !== 'ui' && /[\u2012-\u2015;\u2018\u2019\u201C\u201D\u2026]|\p{Extended_Pictographic}|--|\s{2,}|^\s|\s$/u.test(t))).toEqual([]); expect(ui.filter((t) => /[\u2012-\u2015;\u2026]|\p{Extended_Pictographic}/u.test(t))).toEqual([]);
    expect(ALL.filter(([p, t]) => !/OWASP|ECHOLEAK/.test(p) && /\bnot just\b|\bdelve|\bleverag|\bcrucial|\brobust\b|\bseamless|\bcolour|\bbehaviour|\bfavour|\bdefence|\blicence|\bcentre\b|\brealis|\borganis/i.test(t))).toEqual([]);
    const long = ALL.filter(([p]) => p !== 'ui').flatMap(([, t]) => t.split(/[.?!:]\s/)).filter((x) => x.split(' ').length > 27); expect(long).toEqual([]);
  });
  it('names no real product and carries no real address', () => { expect(ALL.filter(([p, t]) => !/ECHOLEAK|OWASP/.test(p) && /copilot|chatgpt|gemini|claude|microsoft|google|https?:|www\.|@/i.test(t))).toEqual([]); });
});

describe('the bundle', () => {
  it('is reached only through a dynamic import, and talks to no network', () => {
    expect(CODE['ui/lab.ts']).toBeTruthy();
    for (const [f, t] of Object.entries(CODE)) if (f !== 'ui/lab.ts') expect(t, f).not.toMatch(/from '[^']*(ai-lab|\/lab)'/);
    for (const f of ['ui/lab.ts', 'content/ai-lab.ts']) expect(CODE[f]!).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|innerHTML|eval\(/);
  });
});
