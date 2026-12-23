import { describe, expect, it } from 'vitest';
import { playAttack, playDefense } from '../src/game/bots';
import { deliver, makeAlert, type AlertKind } from '../src/game/alerts';
import { defendMoves } from '../src/game/defend-moves';
import { finishDefend } from '../src/game/defend-run';
import { evidenceFor } from '../src/game/evidence';
import { newGame } from '../src/game/game';
import { createState } from '../src/game/state';
import { TRACES } from '../src/game/traces';
import { SCENARIOS } from '../src/game/scenarios';
import type { Evidence } from '../src/tools/types';
import type { Difficulty, Game, GameEvent, GameView, Move } from '../src/game/types';
import type { DefenseId } from '../src/sim/types';
import { HOSTS } from '../src/sim/world';

/** What the hands uncover and what the game says afterwards are the same thing. */

const LOOKS = new Set(['check-alert', 'search-machine', 'hunt', 'review-accounts', 'call-person']);
type Seen = { m: Move; ev: Evidence; e: GameEvent[]; was: GameView; now: GameView; skill: number };
/** Plays defender games, opens the tool before every look, and hands both sides of the story to a test. */
function everyLook(seeds: number, look: (x: Seen, where: string) => void, levels: Difficulty[] = ['guided', 'expert']): number {
  let n = 0;
  for (const s of SCENARIOS) for (let seed = 0; seed < seeds; seed++) for (const skill of [0.5, 0.9]) {
    const g = newGame({ scenario: s.id, side: 'defender', difficulty: levels[seed % levels.length], seed });
    let busy = 0;
    const open = (id: string) => {
      const m = g.moves().find((x) => x.id === id)!;
      if (!LOOKS.has(m.family!) || g.view().phase !== 'live') return g.play(id, { skill });
      const was = g.view(), ev = g.evidence(id)!; expect(ev, `${s.id} ${id}`).toBeDefined();
      const e = g.play(id, { skill }); n++; look({ m, ev, e, was, now: g.view(), skill }, `${s.id} ${seed} ${id} ${e[0]?.title}`); return e;
    };
    // Now and then somebody searches a machine nothing points at, or rings for no reason.
    playDefense({ ...g, play: (id) => { if (g.view().phase === 'live' && ++busy % 4 === 0) { const extra = g.moves().filter((m) => LOOKS.has(m.family!) && !m.locked); if (extra.length) open(extra[(busy * 7 + seed) % extra.length].id); if (g.view().phase !== 'live' || !g.moves().some((m) => m.id === id && !m.locked)) return []; } return open(id); } });
  }
  return n;
}
const hostile = (ev: Evidence) => ev.lines.filter((l) => l.odd && /This is how they came in|Nobody here installed it|Someone else controls|From here they moved on/.test(l.because ?? ''));

describe('evidence', () => {
  it('leads where the game leads, word for word', () => {
    const leads = new Set<string>();
    const n = everyLook(3, ({ ev, e, now }, where) => {
      leads.add(ev.leads);
      expect(e[0].detail.startsWith(ev.says!), `${where}\n${ev.says}\n${e[0].detail}`).toBe(true);
      const t = e[0].title;
      if (t === 'A false alarm' || t.endsWith('looks clean') && ev.leads !== 'unclear' && ev.leads !== 'tried') expect(ev.leads, where).toBe('harmless');
      if (/^The alert is real|^You find an intruder|hunt finds an? intruder|hunt finds intruders/.test(t)) expect(ev.leads, where).toBe('intruder');
      if (t.startsWith('Someone tried')) expect(ev.leads, where).toBe('tried');
      if (now.phase === 'live' && ev.leads === 'harmless') expect(hostile(ev), where).toEqual([]);
      if (t === 'A false alarm') { const odd = ev.lines.filter((l) => l.odd); expect(odd).toHaveLength(1); expect(odd[0].because, where).toBe(ev.says); }
      if (ev.leads === 'intruder') expect(ev.lines.some((l) => l.odd && l.because), where).toBe(true);
    });
    expect(n).toBeGreaterThan(700); expect([...leads].sort()).toEqual(['harmless', 'intruder', 'tried', 'unclear']);
  }, 100_000);
  it('names the person, the machine and the time of the alert', () => {
    everyLook(2, ({ m, ev, was, e }, where) => {
      if (m.family !== 'check-alert') return;
      const a = was.alerts.find((x) => `check:${x.id}` === m.id)!, odd = ev.lines.find((l) => l.odd)!, h = Math.floor(a.minute / 60), t = `${h}h ${String(a.minute % 60).padStart(2, '0')}m`;
      expect(odd.at, where).toBe(t); expect(m.label.toLowerCase(), where).toContain(ev.where.toLowerCase());
      const from = e[0].detail.match(/They came from (.+?)\.(?= |$)/)?.[1]; if (from) expect(JSON.stringify(ev.lines), where).toContain(from);
    });
  });
  it('shows the letter the verdict talks about', () => {
    let seen = 0;
    // Whoever answers every alert by looking at it meets letters of both kinds.
    for (const scenario of ['invoice', 'forgotten-login', 'familiar-face'] as const) for (let seed = 0; seed < 14; seed++) {
      const g = newGame({ scenario, side: 'defender', difficulty: 'guided', seed }); g.play('open-doors');
      for (let n = 0; n < 60 && g.view().phase === 'live'; n++) {
        const a = g.view().alerts.find((x) => x.state === 'new' && x.title.startsWith('Strange email')); if (!a) { g.advance(6); continue; }
        const ev = g.evidence(`check:${a.id}`)!, l = ev.letter!, e = g.play(`check:${a.id}`), where = `${scenario} ${seed} ${e[0].title}`;
        seen++; expect(l, where).toBeDefined();
        if (ev.leads === 'harmless') { expect(l.fileIs ?? '', where).not.toMatch(/program/); expect(e[0].detail.toLowerCase(), where).toContain(l.from.split(/[ ,]/)[0].toLowerCase()); }
        else if (ev.leads === 'tried') { expect(`${l.fileIs ?? ''}${l.leadsTo ?? ''}`, where).toMatch(/program|login/); expect(e[0].detail, where).toContain(l.from); }
      }
    }
    expect(seen).toBeGreaterThan(5);
    // Real ones are rare in play, so a few are put on the desk by hand.
    for (let minute = 10; minute < 60; minute += 7) {
      const s = createState({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: minute }); s.phase = 'live'; s.minute = minute; deliver(s, makeAlert(s, 'report', 'fin-03', true, undefined, true));
      const act = defendMoves(s).find((m) => m.kind === 'check')!, ev = evidenceFor(s, act)!, l = ev.letter!; expect(ev.leads).toBe('tried'); expect(`${l.fileIs ?? ''}${l.leadsTo ?? ''}`).toMatch(/program|login/);
      finishDefend(s, act); expect(s.events.at(-1)!.detail).toBe(ev.says); expect(ev.says).toContain(l.from);
    }
  });
  it('changes nothing, and says the same when asked twice', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as const) {
      const run = (ask: boolean) => { const g = newGame({ scenario: s.id, side, difficulty: 'standard', seed: 3 }); const spy: Game = { ...g, play: (id) => { if (ask) for (const m of g.moves()) { const one = JSON.stringify(g.evidence(m.id)); expect(JSON.stringify(g.evidence(m.id))).toBe(one); } return g.play(id); } }; if (side === 'attacker') playAttack(spy); else playDefense(spy); return JSON.stringify(g.history()); };
      expect(run(true), `${s.id} ${side}`).toBe(run(false));
    }
  });
  it('knows exactly as much about the trail as the finding does, with central logging and without', () => {
    const met = { named: 0, unnamed: 0 };
    for (const defenses of [['logging'], []] as DefenseId[][]) for (const difficulty of ['guided', 'expert'] as const) for (const scenario of ['invoice', 'forgotten-login', 'trusted-update', 'cold-port'] as const) for (let seed = 0; seed < 14; seed++) {
      const g = newGame({ scenario, side: 'defender', difficulty, seed }, { defenses }); g.play('open-doors');
      // Late searches meet machines from which somebody has moved on.
      for (let n = 0; n < 40 && g.view().phase === 'live'; n++) {
        g.advance(40); if (g.view().phase !== 'live') break;
        for (const m of g.moves().filter((x) => x.id.startsWith('look:') || x.id.startsWith('check:')).filter((x, i) => x.id.startsWith('check:') || i % 5 === n % 5)) {
          const ev = g.evidence(m.id)!; if (ev.leads !== 'intruder' || !ev.says!.includes('Someone else controls')) continue;
          const where = `${scenario} ${difficulty} ${defenses} ${seed} ${m.id}: ${ev.says}`, to = ev.lines.filter((l) => l.what.startsWith('went on to ')), named = to.filter((l) => !l.what.includes('name is missing')).map((l) => l.what.slice(11));
          const told = ev.says!.match(/moved on to (?!another machine)(.+?)\.(?= |$)/)?.[1];
          if (told) { met.named++; for (const x of named) expect(told, where).toContain(x); expect(named.length, where).toBe(told.split(/, | and (?=[A-Z][a-z]+'s|the |cloud)/).length); } else expect(named, where).toEqual([]);
          const vague = ev.says!.includes('do not say which'); if (vague) met.unnamed++; expect(to.some((l) => l.what.includes('name is missing')), where).toBe(vague);
          const from = ev.says!.match(/They came from (.+?)\.(?= |$)/)?.[1]; expect(ev.lines.filter((l) => l.what.startsWith('was entered from ')).map((l) => l.what.slice(17)), where).toEqual(from ? [from] : []);
          const erased = ev.says!.includes('records were erased'); expect(ev.lines.some((l) => l.what.includes('lost some pages')), where).toBe(erased);
        }
      }
    }
    expect(met.named).toBeGreaterThan(20); expect(met.unnamed).toBeGreaterThan(20);
    // Wiped records are rare, so one machine is wiped by hand.
    for (const logging of [true, false]) {
      const s = createState({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 3 }, { defenses: logging ? ['logging'] : [] }); s.phase = 'live'; s.minute = 90;
      s.infected.set('itd-01', 'admin'); s.status['itd-01'] = 'compromised'; s.wiped.add('itd-01'); s.hops.push({ from: 'fin-03', to: 'itd-01', minute: 40 }, { from: 'itd-01', to: 'jump', minute: 60 }); deliver(s, makeAlert(s, 'web', 'itd-01', true));
      const act = defendMoves(s).find((m) => m.kind === 'check')!, ev = evidenceFor(s, act)!, text = JSON.stringify(ev.lines);
      expect(ev.says!.includes('records were erased')).toBe(!logging); expect(text.includes('lost some pages')).toBe(!logging); expect(/Nadia|jump server/.test(text), text).toBe(logging);
    }
  }, 100_000);
  it('reads who and what as one sentence for logins, proofs, traffic and refusals', () => {
    const joined = new Set(['login', 'proof', 'traffic', 'blocked']), list = new Set<string>(), check = (kind: string, l: Evidence['lines'][number]) => {
      if (!joined.has(kind)) return;
      list.add(`${kind.padEnd(8)} ${l.who ? `${l.who} ` : ''}${l.what}. Usual: ${l.usual}.`);
      if (l.who) { expect(l.what, `${l.who} ${l.what}`).not.toMatch(/^((an?|the|one|two|this|its|their)\b|\d|[A-Z])/); expect(l.what.toLowerCase().startsWith(l.who.toLowerCase())).toBe(false); }
    };
    const s = createState({ scenario: 'cold-port', side: 'defender', difficulty: 'guided', seed: 1 }); s.phase = 'live'; s.minute = 80;
    const place: Partial<Record<AlertKind, string[]>> = { 'vendor-login': ['eng', 'vpn'], scan: ['scada', 'fin-03'], bulk: ['proxy'], blocked: ['mail', 'dsp-01'], login: ['fin-03', 'dsp-04', 'sal-05', 'files'], remote: ['fin-03', 'wms'] };
    for (const [kind, t] of Object.entries(TRACES)) if (joined.has(t.kind)) for (const h of place[kind as AlertKind] ?? ['fin-03']) for (const from of ['internet', 'itd-01']) for (const real of [false, true]) {
      s.alerts = []; deliver(s, makeAlert(s, kind as AlertKind, h, real, from));
      const ev = evidenceFor(s, defendMoves(s).find((m) => m.kind === 'check')!)!; for (const l of ev.lines) check(ev.kind, l);
    }
    everyLook(2, ({ ev }) => { for (const l of ev.lines) check(ev.kind, l); });
    expect(list.size).toBeGreaterThan(60);
  }, 100_000);
  it('is written for people', () => {
    const text = new Set<string>();
    everyLook(2, ({ ev }) => { for (const l of ev.lines) for (const t of [l.who, l.what, l.usual, l.because]) if (t) text.add(t); for (const t of Object.values(ev.letter ?? {})) text.add(t); });
    for (const t of text) expect(t).not.toMatch(/[\u2013\u2014;!]|undefined|\{|\bthe the\b| {2}/);
  });
  it('tells the attacker whose logins lie here and what can be seen from here', () => {
    let took = 0, looked = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 4; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      playAttack({ ...g, play: (id) => {
        const ev = g.evidence(id), known = Object.values(g.view().hosts).filter((h) => h.known).length, keys = g.view().keys.map((k) => k.name), e = g.play(id);
        if (e[0]?.title === 'The connection drops') return e;
        if (id.startsWith('memory:')) { took++; for (const k of g.view().keys) if (!keys.includes(k.name)) expect(ev!.lines.some((l) => l.who === k.name), k.name).toBe(true); }
        if (id.startsWith('look:')) { looked++; expect(Object.values(g.view().hosts).filter((h) => h.known).length - known).toBe(ev!.lines.length); }
        return e; } });
    }
    expect(took).toBeGreaterThan(10); expect(looked).toBeGreaterThan(5);
  });
});

describe('habits', () => {
  it('belong to every person, stay the same and use real names', () => {
    const g = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 1 });
    for (const h of HOSTS) if (h.kind === 'workstation') { const p = g.habits(h.id); expect(p, h.id).toBeDefined(); expect(g.habits(h.id)).toEqual(p); for (const t of Object.values(p!)) if (typeof t === 'string') expect(t.length).toBeGreaterThan(2); }
    expect(g.habits('ruben')).toEqual(g.habits('itd-02')); for (const id of ['dc', 'nobody', '', 'constructor', undefined]) expect(g.habits(id), String(id)).toBeUndefined();
    expect(g.habits('fin-03')!.trusts).toBe('Brightwater Pallets');
  });
});
