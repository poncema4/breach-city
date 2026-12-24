import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import type { Difficulty, Move } from '../src/game/types';
import { HOSTS } from '../src/sim/world';
import { BLUE_TOOLS, NO_TOOL } from '../src/tools/blue';
import { summary, told } from '../src/tools/blue/evidence';
import { roadOf } from '../src/tools/blue/gate';
import { realStack, stack } from '../src/tools/blue/ledger';
import { realLetter } from '../src/tools/blue/mail';
import { call } from '../src/tools/blue/phone';
import { isMail, strip } from '../src/tools/blue/reader';
import { looks, realRoom } from '../src/tools/blue/torch';
import { force, forget } from '../src/tools/blue/variety';
import { STAFF } from '../src/tools/blue/who';
import type { Evidence, ToolJob, ToolResult } from '../src/tools/types';

const LV = [0, 1, 2] as const, SEEDS = 300, LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];
const each = (fn: (seed: number, level: 0 | 1 | 2) => void) => { for (const level of LV) for (let seed = 0; seed < SEEDS; seed++) fn(seed * 7919 + 3, level); };
const score = (n: number) => { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(1); return n; };

/** The least and the most that the rules can hand over. */
const real = (lines: Evidence['lines'], more: Partial<Evidence> = {}): Evidence => ({ kind: 'login', where: "Nadia's laptop (FIN-03)", lines, leads: lines.some((l) => l.odd) ? 'intruder' : 'harmless', ...more });
const EXTREME: Evidence[] = [real([]), real([{ what: 'the clock was read' }]), real([{ what: 'a session was opened', odd: true }]), real(Array.from({ length: 12 }, (_, i) => ({ at: `1h ${String(i + 10)}m`, who: 'Nadia', what: `did thing ${i}`, usual: 'every morning', ...(i === 7 ? { odd: true, because: 'Nobody knows why.' } : {}) })))];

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
          if (m.family === 'check-alert' && !isMail(m.why)) { const s = strip(k, 1, 'login', undefined, ev, k % 2 ? 8 : 12, g.view().minute); const mins = (x: string) => { const q = /(\d+)h (\d+)/.exec(x); return q ? Number(q[1]) * 60 + Number(q[2]) : -1; }; for (const x of s) expect(mins(x.at)).toBeLessThanOrEqual(g.view().minute); const hot = s.filter((x) => x.odd && x.at); if (hot.length) expect(s.filter((x) => !x.odd && hot.some((o) => o.at === x.at)).length).toBeGreaterThan(1); for (const x of s) if (!x.odd) expect(x.usual).not.toMatch(/breakfast|lunch|morning|evening|night/); expect(s.filter((x) => x.odd)).toHaveLength(real); for (const l of ev.lines) expect(s.some((x) => x.what === l.what)).toBe(true); expect(s.length).toBeGreaterThan(4); expect(s.length).toBeLessThanOrEqual(12); }
          if (ev.letter) { const l = realLetter(ev); expect(l.parts.every((x) => x.fits)).toBe(ev.leads === 'harmless'); const card = new Map(l.card), site = card.get('Site')!; expect(l.parts.every((x) => (x.name === 'From' || x.name === 'Button' ? x.under.split('@').at(-1)!.split('/')[0] === site : x.name === 'File' ? !/program/.test(x.under) : x.under === 'a normal question') === x.fits)).toBe(true); expect(new Set(l.parts.map((x) => x.name)).size).toBe(l.parts.length); }
          if (m.family === 'search-machine') { const p = realRoom(k, 1, 'Nadia', ev); expect(p.odd).toBe(real); for (const l of ev.lines) if (/phone program/.test(l.what)) expect(p.things.find((t) => /phone program/.test(t.name))!.shape).toBe(looks('the phone program')); }
          if (m.family === 'review-accounts') { const p = realStack(k, 1, ev); expect(p.cards.filter((x) => !x.listed)).toHaveLength(real); for (const x of p.cards) if (x.hook) expect(p.list).toContain(x.hook); }
          if (m.family === 'call-person') { const p = call(k, 1, 'Nadia', false, ev), quote = ev.says?.match(/"([^"]+)"/)?.[1]; const facts = p.said.filter((x) => x.fact !== undefined).map((x) => x.text).join(' '); if (quote) { expect(facts.length).toBeGreaterThan(4); for (const x of p.said) if (x.fact !== undefined && p.heads.length > 1) expect(x.text).not.toMatch(/^[^.]*\?$/); expect(quote.startsWith(facts)).toBe(true); } else expect(p.said).toHaveLength(0); }
          const note = told(ev, true); if (real && ev.leads === 'harmless') expect(note).not.toMatch(/does not belong/); if (ev.leads === 'intruder' && real) expect(note).toMatch(/does not belong/); expect(note).not.toMatch(/[\u2013\u2014;]/); expect(summary({ move: m, evidence: ev } as ToolJob, 1)!.lines.length).toBeGreaterThan(0);
        }
        g.advance(20);
      }
    }
    expect(n).toBeGreaterThan(200); expect(met.has('check-alert harmless') && met.has('check-alert intruder')).toBe(true);
  });
  it('copes with no evidence, with one line and with a dozen', () => {
    for (const ev of EXTREME) for (let k = 0; k < SEEDS; k++) for (const level of LV) {
      const n = ev.lines.filter((l) => l.odd).length, rows = strip(k, level, 'login', undefined, ev, 8); expect(rows.length).toBeGreaterThan(0); if (ev.lines.length) expect(rows.filter((x) => x.odd)).toHaveLength(n);
      const r = realRoom(k, level, 'Nadia', ev); expect(r.things.filter((t) => t.stamp !== 'anchor')).toHaveLength(n); if (ev.lines.length) { const st = realStack(k, level, ev); expect(st.cards.length).toBeGreaterThan(0); for (const c of st.cards) if (c.hook) expect(st.list).toContain(c.hook); const l = realLetter({ ...ev, kind: 'mail' }); expect(l.parts.length).toBeGreaterThan(0); expect(l.parts.length).toBeLessThanOrEqual(4); expect(l.parts.some((x) => !x.fits)).toBe(n > 0); for (const x of l.parts) expect(l.card.some(([q]) => q === x.name)).toBe(true); }
      for (const says of ['Nobody answers.', '"Yes."', '"One. Two. Three. Four. Five. Six."']) { const c = call(k, level, 'Nadia', false, { ...ev, kind: 'call', says, lines: [{ who: 'Nadia', what: says.replace(/"/g, '') }] }); expect(c.heads.length).toBe(says.startsWith('"') ? Math.min(4, says.split('.').length - 1) : 0); }
    }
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
  setAttribute(k: string, v: string) { this.attrs.set(k, v); if (k === 'class') this.className = v; if (k === 'value') this.value = v; } getAttribute(k: string) { return this.attrs.get(k) ?? null; } hasAttribute(k: string) { return this.attrs.has(k); } removeAttribute(k: string) { this.attrs.delete(k); } toggleAttribute(k: string, on: boolean) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  append(...c: (Fake | string)[]) { for (const x of c) { const n = typeof x === 'string' ? Object.assign(new Fake('#text'), { text: x }) : x; n.parentElement = this; this.children.push(n); } } replaceChildren(...c: Fake[]) { this.children = []; this.append(...c); } replaceWith(...c: Fake[]) { const up = this.parentElement; if (!up) return; const at = up.children.indexOf(this); up.children.splice(at, 1, ...c); for (const x of c) x.parentElement = up; } tabIndex = 0; hidden = false; scrollTop = 0; prepend(...c: Fake[]) { for (const x of c) { x.remove(); x.parentElement = this; this.children.unshift(x); } } remove() { const up = this.parentElement; if (up) up.children = up.children.filter((x) => x !== this); }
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
  const job = (move: Move, level: Difficulty, calm: boolean): ToolJob => ({ move, side: 'defender', level, view: { alerts: [] } as unknown as ToolJob['view'], to: HOSTS.find((h) => h.id === move.to), toName: 'Nadia, FIN-03', fromName: '', seed: 5, calm, learn() {}, sound: { tap() {}, good() {}, bad() {} } });
  const KEYS = ['records', 'pulse', 'mail', 'torch', 'net', 'phone', 'ledger', 'breaker', 'rejoin', 'close', 'rule', 'lock', 'patch', 'rewind', 'proof', 'store'];
  afterEach(() => forget());
  it('cleans up timers and listeners in every face when the player leaves early, and stays silent', () => {
    for (const face of [0, 1, 2, 3]) { KEYS.forEach((k) => force(k, face)); for (const m of kinds()) for (const calm of face ? [false] : [false, true]) for (const ev of /^(check|look|call|ring|hunt|review)/.test(m.id) ? [undefined, EXTREME[2], EXTREME[3]] : [undefined]) {
      const stage = new Fake(), done = vi.fn(), work = BLUE_TOOLS.find((t) => t.fits(m))!.open({ ...job(m, LEVELS[face % 3], calm), evidence: ev }, stage as unknown as HTMLElement, done);
      vi.advanceTimersByTime(face === 1 && !ev ? 60_000 : 2_000); work.stop(); expect(vi.getTimerCount(), `${m.id} ${face}`).toBe(0); expect(win.count(), m.id).toBe(0); vi.advanceTimersByTime(60_000); expect(done, `${m.id} ends by itself`).not.toHaveBeenCalled(); work.stop();
    } }
  });
  it('ends once at most, with a fair skill and a plain sentence, however hard the keys are hammered', () => {
    let ended = 0; for (const face of [0, 1, 2, 3]) { KEYS.forEach((k) => force(k, face)); for (const m of kinds()) {
      const stage = new Fake(), done = vi.fn(), work = BLUE_TOOLS.find((t) => t.fits(m))!.open(job(m, 'standard', false), stage as unknown as HTMLElement, done), press = (el: Fake, type: string, e: object) => { for (const f of [...(el.hears.get(type) ?? [])]) f({ preventDefault() {}, target: el, currentTarget: el, detail: 0, button: 0, ...e }); };
      press(stage.children[0], 'keydown', { key: 'x' });
      for (let n = 0; n < 90 && !done.mock.calls.length; n++) { const list = (stage.querySelectorAll('button,div,input') as Fake[]).filter((x) => x.count() && !x.disabled); for (const el of list) { press(el, 'keydown', { key: ['ArrowRight', 'Enter', 'ArrowDown', 'ArrowUp', '4'][n % 5] }); press(el, 'click', {}); } vi.advanceTimersByTime(180); if (n % 7 === 0) for (const el of list) press(el, 'keyup', {}); }
      expect(done.mock.calls.length, m.id).toBeLessThanOrEqual(1); if (done.mock.calls.length) { ended++; const r = done.mock.calls[0][0] as ToolResult; score(r.skill); expect(r.note, m.id).toMatch(/^[A-Z0-9"][^\u2013\u2014;]{40,260}\.$/); vi.advanceTimersByTime(30_000); expect(done).toHaveBeenCalledTimes(1); } work.stop(); expect(vi.getTimerCount(), m.id).toBe(0); expect(win.count(), m.id).toBe(0);
    } }
    expect(ended).toBeGreaterThan(30);
  });
}
