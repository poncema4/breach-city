import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Move } from '../src/game/types';
import { HOSTS } from '../src/sim/world';
import { BLUE_TOOLS, NO_TOOL } from '../src/tools/blue';
import { board, breakerSkill, rejoinSkill } from '../src/tools/blue/breaker';
import { ANY, closeSkill, fitsRule, onSpan, roadOf, rule, ruleSkill, SPAN, traffic, under, type Road } from '../src/tools/blue/gate';
import { ledgerSkill, realStack, stack, type Theme as ListTheme } from '../src/tools/blue/ledger';
import { cabinet, lockSkill, same } from '../src/tools/blue/locksmith';
import { summary, told } from '../src/tools/blue/evidence';
import { letter, mailSkill, realLetter } from '../src/tools/blue/mail';
import { bestPosts, caught, netSkill, plan, ROWS } from '../src/tools/blue/net';
import { fitsHole, kit, patchSkill } from '../src/tools/blue/patch';
import { call, phoneSkill } from '../src/tools/blue/phone';
import { MAX, MIN, pulse, pulseSkill, share } from '../src/tools/blue/pulse';
import { breaks, isMail, readerSkill, records, strip, subjectOf, type Theme } from '../src/tools/blue/reader';
import { changed, lastClean, reel, rewindSkill } from '../src/tools/blue/rewind';
import { realRoom, room, torchSkill } from '../src/tools/blue/torch';
import { BLOCKS, chain, checkSkill, LIMIT, lockupSkill, rack, wind } from '../src/tools/blue/vault';
import { STAFF } from '../src/tools/blue/who';
import type { ToolJob, ToolResult } from '../src/tools/types';

const LV = [0, 1, 2] as const, SEEDS = 200, LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
const each = (fn: (seed: number, level: 0 | 1 | 2) => void) => { for (const level of LV) for (let seed = 0; seed < SEEDS; seed++) fn(seed * 7919 + 3, level); };
const score = (n: number) => { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(1); return n; };

describe('every puzzle can be solved, whatever the seed', () => {
  it('log reader: exactly one line breaks a habit', () => each((seed, level) => {
    for (const t of ['login', 'proof', 'remote', 'blocked', 'program', 'files', 'money', 'port', 'web'] as Theme[]) for (const id of [undefined, HOSTS[seed % HOSTS.length].id]) { const who = subjectOf(t, id), p = records(seed, level, t, who); if (who) expect(p.lines[p.odd].who).toBe(who); const odd = p.lines.map((l, i) => (breaks(l, p.habits[l.who]) ? i : -1)).filter((i) => i >= 0); expect(odd).toEqual([p.odd]); expect(p.lines.every((l) => l.at >= 0 && l.at < 1440)).toBe(true); }
    for (let n = 0; n < 5; n++) score(readerSkill(n)); expect(readerSkill(0)).toBe(1);
  }));
  it('rhythm: the comb fits one line and no other', () => each((seed, level) => {
    const p = pulse(seed, level), even = p.strips.filter((s) => s.even); expect(even).toHaveLength(1); expect(p.period > MIN && p.period < MAX).toBe(true); expect(share(even[0].ticks, p.period)).toBe(1); expect(score(pulseSkill(true, 1, 0))).toBe(1);
    for (const s of p.strips) if (!s.even) { let top = 0; for (let g = MIN; g <= MAX; g += 0.002) top = Math.max(top, share(s.ticks, g)); expect(top).toBeLessThan(0.75); } score(pulseSkill(false, 1, 2));
  }));
  it('mail bench: something does not match, and the card shows it', () => each((seed, level) => {
    const l = letter(seed, level), pins = l.parts.map((x) => !x.fits), site = l.card[0][1], phone = l.card[2][1]; expect(pins.some(Boolean) && !pins.every(Boolean)).toBe(true); expect(mailSkill(l, pins)).toBe(1); score(mailSkill(l, pins.map((x) => !x))); score(mailSkill(l, pins.map(() => false)));
    for (const x of l.parts.slice(0, 2)) expect(x.under === site).toBe(x.fits); expect(l.parts[3].under === phone).toBe(l.parts[3].fits); for (const x of l.parts.slice(0, 2)) expect(x.under).toMatch(/\.example$/);
  }));
  it('torch: the number it announces is really there', () => each((seed, level) => { const p = room(seed, level); expect(p.things.filter((t) => t.stamp !== 'anchor')).toHaveLength(p.odd); expect(p.things.length % 5).toBe(0); expect(torchSkill(p.odd, p.odd, 0, 5, false)).toBe(1); score(torchSkill(0, p.odd, 9, 999, false)); }));
  it('tripwire net: the best places reach full marks, a lazy column does not', () => each((seed, level) => {
    const p = plan(seed, level), best = bestPosts(p); expect(best.count).toBe(p.best); expect(best.at.length).toBeLessThanOrEqual(p.posts); expect(netSkill(p, caught(p.walks, best.at))).toBe(1); score(netSkill(p, 0)); for (const w of p.walks) { expect(w).toHaveLength(p.cols); expect(w.slice(1).every((row, i) => Math.abs(row - w[i]) <= 1)).toBe(true); }
    if (level > 0) for (let c = 1; c < p.cols - 1; c++) { const at = [0, 1, 2, 3].map((r) => c * ROWS + r).sort((a, b) => caught(p.walks, [b]) - caught(p.walks, [a])).slice(0, p.posts); expect(caught(p.walks, at)).toBeLessThan(p.best); }
  }));
  it('phone: the right number is on the list once, and all three facts are said', () => each((seed, level) => {
    for (const bank of [false, true]) { const p = call(seed, level, bank ? 'The bank' : 'Omar', bank), all = [...p.list.map((x) => x.number), ...(p.note ? [p.note] : [])]; expect(new Set(all).size).toBe(all.length); for (const n of all) expect(n).toMatch(/^\d{3}$/); expect(p.list[p.right].name).toBe(bank ? 'The bank' : 'Omar'); expect(new Set(p.list.map((x) => x.name)).size).toBe(3); expect(p.said.filter((x) => x.fact !== undefined).map((x) => x.fact).sort()).toEqual([0, 1, 2]); expect(p.said[0].fact).toBeUndefined(); }
    expect(phoneSkill(3, 0, 0, false, 0)).toBe(1); score(phoneSkill(0, 9, 9, true, 9));
  }));
  it('card index: every tag has one hook or none', () => each((seed, level) => {
    for (const t of ['accounts', 'files', 'port', 'screens'] as ListTheme[]) { const p = stack(seed, level, t); expect(p.cards.length).toBe([6, 8, 10][level]); expect(p.cards.some((c) => !c.listed)).toBe(true); expect(new Set(p.list).size).toBe(p.list.length); for (const c of p.cards) { expect(!!c.hook).toBe(c.listed); if (c.hook) expect(p.list).toContain(c.hook); else expect(p.list).not.toContain(c.text); } const used = p.cards.flatMap((c) => c.hook ?? []); expect(new Set(used).size).toBe(used.length); expect(ledgerSkill(p.cards.length, 0)).toBe(1); score(ledgerSkill(p.cards.length, p.cards.length)); }
  }));
  it('breaker: the machine is always on the board', () => each((seed, level) => { const h = HOSTS[seed % HOSTS.length], p = board(seed, level, h.id); expect(p.ids[p.right]).toBe(h.id); expect(new Set(p.ids).size).toBe(3); expect([...p.ends].sort()).toEqual([0, 1, 2]); if (level > 0) expect(p.ends[p.right]).not.toBe(p.right); score(breakerSkill(9, 9, 1)); expect(breakerSkill(0, 0, 0)).toBe(1); score(rejoinSkill(true)); }));
  it('gatekeeper: there is a gap to close in, and a rule that fits', () => each((seed, level) => {
    const start = traffic(seed, level); let gap = false; for (let t = 0; t < 400 && !gap; t += 2) gap = !under(start.map((x) => x + t)); expect(gap).toBe(true); expect(onSpan([SPAN.end])).toBe(false); expect(onSpan([300])).toBe(true); expect(closeSkill(0, 1, false)).toBe(1); score(closeSkill(9, 14, false));
    for (const road of ['bridge', 'cables', 'outside', 'money', 'updates', 'phones'] as Road[]) { const p = rule(seed, level, road); expect(ruleSkill(p, p.answer, 0)).toBe(1); expect(p.carts.filter((c) => c.good).length).toBe(p.carts.length / 2); for (const c of p.carts) expect(fitsRule(c, p, p.answer)).toBe(c.good); expect(p.wheels.every((w) => w.values[0] === ANY)).toBe(true); expect(ruleSkill(p, p.wheels.map(() => 0), 0)).toBeLessThan(0.5); }
  }));
  it('locksmith: the announced number of doors shares the old key', () => each((seed, level) => { for (const kind of ['staff', 'admins', 'programs', 'other']) { const p = cabinet(seed, level, kind); expect(p.locks.filter((l) => same(l.cut, p.old))).toHaveLength(p.opens); expect(lockSkill(p.opens, p.opens, 0)).toBe(1); score(lockSkill(0, p.opens, 9)); } }));
  it('patch kit: one plate fits, in one position', () => each((seed, level) => { const p = kit(seed, level), fits = p.plates.map((s) => [0, 1, 2, 3].filter((n) => fitsHole(p.hole, s, n)).length); expect(p.plates).toHaveLength(3); expect(fits.filter(Boolean)).toHaveLength(1); expect(fits[p.right]).toBeGreaterThan(0); expect(fitsHole(p.hole, p.plates[p.right], 0)).toBe(false); expect(patchSkill(0)).toBe(1); score(patchSkill(9)); }));
  it('rewind: the best copy is the night before the first unplanned change', () => each((seed, level) => { const p = reel(seed, level), n = lastClean(p); expect(n).toBe(p.first - 1); expect(n).toBeGreaterThan(0); expect(rewindSkill(p, n)).toBe(1); for (let k = 0; k < p.nights; k++) if (k !== n) expect(score(rewindSkill(p, k))).toBeLessThan(1); expect(p.changes.some((c) => c.night === p.first && changed(p, p.first, c.item) && !changed(p, n, c.item))).toBe(true); expect(p.planned[p.first]).toBeUndefined(); }));
  it('vault: a steady hand reads everything, a wild one does not, and one full copy is newest', () => each((seed, level) => {
    const calm = Array<boolean>(BLOCKS[level]).fill(false), wild = [...calm]; for (let x = 0; x < calm.length; x += 0.05) { wind(calm, x, x + 0.05, LIMIT[level] - 1, LIMIT[level]); wind(wild, x, x + 0.05, LIMIT[level] + 1, LIMIT[level]); } expect(checkSkill(calm)).toBe(1); expect(score(checkSkill(wild))).toBeLessThan(0.2);
    const c = rack(seed, level), need = chain(c); expect(need[0].full).toBe(true); expect(need.map((x) => x.ago)).toEqual(need.map((_, i) => need.length - i)); expect(need.slice(1).every((x) => !x.full)).toBe(true); expect(c.length).toBeGreaterThan(need.length); expect(lockupSkill(0)).toBe(1); score(lockupSkill(20));
  }));
});

/** Every defender move of real games, by playing them at random. */
let known: Move[] | undefined;
function allMoves(): Move[] {
  if (known) return known; const seen = new Map<string, Move>();
  for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < 4; seed++) {
    const g = newGame({ scenario: s.id, side: 'defender', difficulty, seed }); let k = seed * 131 + 7;
    for (let n = 0; n < 90 && g.view().phase !== 'over'; n++) {
      const all = g.moves(); for (const m of all) seen.set(`${m.id.replace(/:a\d+$/, '')}|${/^check/.test(m.id) ? m.why : m.group}`, m);
      const open = all.filter((m) => !m.locked && m.family !== 'buy-defense' && m.family !== 'sell-defense'), rare = open.filter((m) => !/^(look|call|isolate|hunt|check)/.test(m.id)); k = (k * 48271) % 2147483647;
      if (g.view().phase === 'prepare') g.play('open-doors'); else if (k % 3 === 0 && rare.length) g.play(rare[k % rare.length].id, { skill: 0.6 }); else if (k % 3 === 1 && open.length) g.play(open[k % open.length].id, { skill: 0.6 }); else g.advance(15);
    }
  }
  return (known = [...seen.values()]);
}
describe('the case fits the game', () => {
  it('every defender move has exactly one tool, or is listed as having none', () => {
    const moves = allMoves();
    const families = new Map<string, Set<string>>();
    for (const m of moves) { const fit = BLUE_TOOLS.filter((t) => t.fits(m)).map((t) => t.id); if (NO_TOOL.includes(m.family ?? '')) expect(fit, m.id).toEqual([]); else expect(fit, `${m.id} (${m.family})`).toHaveLength(1); families.set(m.family ?? '?', (families.get(m.family ?? '?') ?? new Set()).add(fit[0] ?? 'none')); }
    const met = [...families.keys()]; for (const f of ['check-alert', 'call-person', 'search-machine', 'hunt', 'review-accounts', 'cut-off', 'reconnect', 'rebuild', 'reset-passwords', 'close-account', 'switch-path', 'stop-updates', 'patch-hole', 'clear-files', 'check-backups', 'lock-backups', 'hold-payments', 'recall-money', 'warn-people', 'block-phones', 'paper-plan']) expect(met).toContain(f);
  });
  it('still finds the tool when a move has no family', () => { for (const m of allMoves()) if (!NO_TOOL.includes(m.family ?? '')) { const bare = { ...m, family: undefined }; expect(BLUE_TOOLS.filter((t) => t.fits(bare)).length, m.id).toBe(1); } });
  it('shows exactly what the rules say is there, and nothing hostile beside it', () => {
    let n = 0; const met = new Set<string>();
    for (const c of SCENARIOS) for (let seed = 0; seed < 5; seed++) {
      const g = newGame({ scenario: c.id, side: 'defender', difficulty: 'standard', seed }); g.play('open-doors');
      for (let k = 0; k < 40 && g.view().phase === 'live'; k++) {
        for (const m of g.moves()) if (m.group === 'investigate' && (k % 8 === 0 || m.family === 'check-alert')) {
          const ev = g.evidence(m.id); if (!ev) continue; n++; met.add(`${m.family} ${ev.leads}`); const real = ev.lines.filter((l) => l.odd).length;
          if (m.family === 'check-alert' && !isMail(m.why)) { const s = strip(k, 1, 'login', undefined, ev); expect(s.filter((x) => x.odd)).toHaveLength(real); for (const l of ev.lines) expect(s.some((x) => x.what === l.what)).toBe(true); expect(s.length).toBeGreaterThan(5); }
          if (ev.letter) { const l = realLetter(ev); expect(l.parts.every((x) => x.fits)).toBe(ev.leads === 'harmless'); expect(mailSkill(l, l.parts.map((x) => !x.fits))).toBe(1); }
          if (m.family === 'search-machine') { const p = realRoom(k, 1, 'Nadia', ev); expect(p.odd).toBe(real); expect(torchSkill(p.odd, p.odd, 0, 1, false)).toBe(1); }
          if (m.family === 'review-accounts') { const p = realStack(k, 1, ev); expect(p.cards.filter((x) => !x.listed)).toHaveLength(real); for (const x of p.cards) if (x.hook) expect(p.list).toContain(x.hook); }
          if (m.family === 'call-person') { const p = call(k, 1, 'Nadia', false, ev), quote = ev.says?.match(/"([^"]+)"/)?.[1]; const facts = p.said.filter((x) => x.fact !== undefined).map((x) => x.text).join(' '); if (quote) { expect(facts.length).toBeGreaterThan(4); expect(quote.startsWith(facts)).toBe(true); } else expect(p.said).toHaveLength(0); }
          const note = told(ev, true); if (real && ev.leads === 'harmless') expect(note).not.toMatch(/does not belong/); if (ev.leads === 'intruder' && real) expect(note).toMatch(/does not belong/); expect(note).not.toMatch(/[\u2013\u2014;]/); expect(summary({ move: m, evidence: ev } as ToolJob, 1)!.lines.length).toBeGreaterThan(0);
        }
        g.advance(20);
      }
    }
    expect(n).toBeGreaterThan(200); expect(met.has('check-alert harmless') && met.has('check-alert intruder')).toBe(true);
  });
  it('a card nobody can place never belongs to a real colleague', () => each((seed, level) => { const real = new Set(STAFF.map((x) => x.full)); for (const c of stack(seed, level, 'accounts').cards) if (!c.listed) expect(real.has(c.text)).toBe(false); }));
  it('never picks up a tool for the attacker', () => { for (const s of SCENARIOS) for (const m of newGame({ scenario: s.id, side: 'attacker', difficulty: 'standard', seed: 1 }).moves()) expect(BLUE_TOOLS.some((t) => t.fits(m)), m.id).toBe(false); });
  it('knows which road a move is about', () => { expect(roadOf({ id: 'stop-cables', family: 'switch-path' })).toBe('cables'); expect(roadOf({ id: 'raise-port', family: 'switch-path' })).toBe('bridge'); expect(roadOf({ id: 'freeze:phones', family: 'block-phones' })).toBe('phones'); expect(roadOf({ id: 'hold:payments', family: 'hold-payments' })).toBe('money'); });
  it('reads well: no dashes, semicolons or shouting', () => { for (const t of BLUE_TOOLS) { expect(t.what).toMatch(/\.$/); expect(t.what + t.name).not.toMatch(/[\u2013\u2014;]/); expect(t.icon).toMatch(/^M/); } });
  opens();
});

/* A very small stand-in for the page: enough to open every tool, end it and count what is left behind. */
class Fake {
  children: Fake[] = []; parentElement: Fake | null = null; attrs = new Map<string, string>(); hears = new Map<string, Set<(e: unknown) => void>>(); text = ''; value = ''; clientWidth = 340; clientHeight = 300; offsetWidth = 60; offsetHeight = 50; offsetLeft = 0; offsetTop = 0; dataset: Record<string, string> = {};
  style = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k === 'setProperty' ? (a: string, b: string) => { o[a] = b; } : (o[k] ?? '')), set: (o, k: string, v) => { o[k] = v; return true; } });
  private names = new Set<string>(); classList = { add: (...c: string[]) => c.forEach((x) => this.names.add(x)), remove: (...c: string[]) => c.forEach((x) => this.names.delete(x)), contains: (c: string) => this.names.has(c), toggle: (c: string, on = !this.names.has(c)) => { if (on) this.names.add(c); else this.names.delete(c); return on; } };
  constructor(readonly tagName = 'DIV') {}
  get disabled() { return this.attrs.has('disabled'); } set disabled(on: boolean) { this.toggleAttribute('disabled', on); }
  set className(v: string) { this.names = new Set(v.split(' ')); } set innerHTML(_: string) { this.children = []; } get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); } set textContent(t: string) { this.text = t; this.children = []; }
  get isConnected() { return true; } get firstElementChild() { return this.children.find((c) => c.tagName !== '#text'); } get lastElementChild() { return this.children.filter((c) => c.tagName !== '#text').at(-1); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); if (k === 'class') this.className = v; if (k === 'value') this.value = v; } getAttribute(k: string) { return this.attrs.get(k) ?? null; } removeAttribute(k: string) { this.attrs.delete(k); } toggleAttribute(k: string, on: boolean) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  append(...c: (Fake | string)[]) { for (const x of c) { const n = typeof x === 'string' ? Object.assign(new Fake('#text'), { text: x }) : x; n.parentElement = this; this.children.push(n); } } replaceChildren(...c: Fake[]) { this.children = []; this.append(...c); } replaceWith(...c: Fake[]) { const up = this.parentElement; if (!up) return; const at = up.children.indexOf(this); up.children.splice(at, 1, ...c); for (const x of c) x.parentElement = up; } remove() { const up = this.parentElement; if (up) up.children = up.children.filter((x) => x !== this); }
  addEventListener(t: string, f: (e: unknown) => void) { this.hears.set(t, (this.hears.get(t) ?? new Set()).add(f)); } removeEventListener(t: string, f: (e: unknown) => void) { this.hears.get(t)?.delete(f); }
  private all(): Fake[] { return this.children.flatMap((c) => [c, ...c.all()]); } querySelectorAll(q: string) { return this.all().filter((c) => q.split(',').some((s) => { const x = s.trim(); return x.startsWith('.') ? c.names.has(x.slice(1).split(/[.: >]/)[0]) : c.tagName === x.toUpperCase(); })); } querySelector(q: string) { return this.querySelectorAll(q)[0] ?? null; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 340, bottom: 300, width: 340, height: 300, x: 0, y: 0 }; } matches() { return false; } contains() { return false; } closest() { return null; } focus() {} setPointerCapture() {}
  count(): number { return [...this.hears.values()].reduce((n, s) => n + s.size, 0); }
}
function opens() {
  let win: Fake;
  beforeEach(() => {
    vi.useFakeTimers(); win = new Fake('WINDOW'); let id = 0; const frames = new Map<number, ReturnType<typeof setTimeout>>();
    vi.stubGlobal('window', win); vi.stubGlobal('innerHeight', 800); vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { frames.set(++id, setTimeout(() => f(performance.now()), 16)); return id; }); vi.stubGlobal('cancelAnimationFrame', (n: number) => clearTimeout(frames.get(n)));
    vi.stubGlobal('document', { activeElement: null, createElement: (t: string) => new Fake(t.toUpperCase()), createElementNS: (_: string, t: string) => new Fake(t.toUpperCase()) });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const kinds = () => [...new Map(allMoves().filter((m) => !NO_TOOL.includes(m.family ?? '')).map((m) => [`${m.family}|${m.group}|${/^check/.test(m.id) ? m.why.split(/ on | from | at /)[0] : m.id.split(':')[0]}`, m])).values()];
  const target = (m: Move) => /^ring:([a-z])([a-z]+)/.exec(m.id)?.slice(1).reduce((a, x) => a.toUpperCase() + x) ?? (/^Call the night/.test(m.label) ? 'Night shift' : /^Call the sales/.test(m.label) ? 'Sales team' : /^Call ([A-Z][a-z]+)/.exec(m.label)?.[1] ?? 'Nadia');
  const job = (move: Move, level: Difficulty, calm: boolean): ToolJob => ({ move, side: 'defender', level, view: { alerts: [] } as unknown as ToolJob['view'], to: HOSTS.find((h) => h.id === move.to), toName: 'Nadia, FIN-03', fromName: '', seed: 5, calm, learn() {}, sound: { tap() {}, good() {}, bad() {} } });
  it('cleans up timers and listeners when the player leaves early, and stays silent', () => {
    for (const m of kinds()) for (const calm of [false, true]) for (const level of LEVELS) {
      const stage = new Fake(), done = vi.fn(), work = BLUE_TOOLS.find((t) => t.fits(m))!.open(job(m, level, calm), stage as unknown as HTMLElement, done);
      vi.advanceTimersByTime(700); work.stop(); expect(vi.getTimerCount(), m.id).toBe(0); expect(win.count(), m.id).toBe(0); vi.advanceTimersByTime(60_000); expect(done, m.id).not.toHaveBeenCalled(); work.stop();
    }
  });
  it('calls done once, with a skill from 0 to 1 and a plain sentence, however hard the keys are hammered', () => {
    const heard = new Map<string, ToolResult>();
    for (const m of kinds()) for (const calm of [false, true]) {
      const stage = new Fake(), done = vi.fn(), work = BLUE_TOOLS.find((t) => t.fits(m))!.open(job(m, 'standard', calm), stage as unknown as HTMLElement, done), press = (el: Fake, type: string, e: object) => { for (const f of [...(el.hears.get(type) ?? [])]) f({ preventDefault() {}, target: el, currentTarget: el, detail: 0, button: 0, ...e }); };
      if (work && m.family === 'call-person' || m.family === 'recall-money') { const bank = m.family === 'recall-money', list = stage.querySelectorAll('.p-list')[0].querySelectorAll('p') as Fake[], line = list.find((x) => x.children[0].textContent === (bank ? 'The bank' : target(m)))!; for (const d of line.children[1].textContent) press(stage.children[0], 'keydown', { key: d }); }
      press(stage.children[0], 'keydown', { key: 'x' });
      for (let n = 0; n < 400 && !done.mock.calls.length; n++) { const list = (stage.querySelectorAll('button,div,input') as Fake[]).filter((x) => x.count() && !x.disabled); for (const el of list) { press(el, 'keydown', { key: m.family === 'check-backups' ? 'ArrowRight' : ['ArrowRight', 'Enter', 'ArrowDown', 'ArrowUp', '4'][n % 5] }); press(el, 'click', {}); } vi.advanceTimersByTime(180); if (n % 7 === 0) for (const el of list) press(el, 'keyup', {}); }
      expect(done, `${m.id} calm ${calm}`).toHaveBeenCalledTimes(1); const r = done.mock.calls[0][0] as ToolResult; score(r.skill); expect(r.note, m.id).toMatch(/^[A-Z0-9][^\u2013\u2014;]{40,260}\.$/); heard.set(m.id, r); vi.advanceTimersByTime(30_000); expect(done).toHaveBeenCalledTimes(1); expect(vi.getTimerCount(), m.id).toBe(0); expect(win.count(), m.id).toBe(0); work.stop();
    }
    expect(heard.size).toBeGreaterThan(20);
  });
}
