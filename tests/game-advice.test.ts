import { describe, expect, it } from 'vitest';
import { hintFor } from '../src/game/hints';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { daysOf } from '../src/game/day';
import { SURPRISES } from '../src/game/surprises';
import { begin, KINDS, makePlan, solve, step as stepOn, walkNote } from '../src/tools/red/routes';
import { attackScore, best } from '../src/game/bots';
import type { Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../src/game/types';

/** Whole guided games, read the way a first-time player reads them. The advice has to make sense from the first line to the last. */
const PLAIN = /[\u2013\u2014;!]|undefined|\{|\bthe the\b| {2}/;
type Turn = { was: GameView; move: Move; events: GameEvent[]; now: GameView; minute: number };
/** Everything that was on the list at the last stop, by id. */
let marked = new Map<string, Move>();
/** `pick` 0 follows the advice, 1 and 2 take the other choices now and then, 3 and more take them in turn. */
function play(scenario: ScenarioId, side: Side, seed: number, pick: number, look: (t: Turn, g: Game) => void, skill = 0.6): Game {
  const g = newGame({ scenario, side, difficulty: 'guided', seed });
  for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) {
    const was = g.view(), h = was.hint!; if (!h.move) { g.advance(4); continue; }
    const id = pick && h.choices && (pick > 2 || n % 3 === 0) ? h.choices[(n + pick) % 3] : h.move, move = g.moves().find((m) => m.id === id)!; marked = new Map(g.moves().map((m) => [m.id, m])); const events = g.play(id, { skill });
    look({ was, move, events, now: g.view(), minute: was.minute }, g);
  }
  return g;
}

describe('advice for the defender', () => {
  it('never comes back to the same thing without a new reason', () => {
    const wrong: string[] = []; let looks = 0, hunts = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) for (const pick of [0, 1]) {
      const done = new Map<string, { at: number; text: string; alerts: number; proofs: number }>(), clean = new Map<string, number>(), seen = new Set<string>(), proofs = (v: GameView) => { for (const a of v.alerts) if (a.finding) seen.add(a.id); return seen.size; };
      play(s.id, 'defender', seed, pick, ({ was, move, now, minute }) => {
        const advised = was.hint!.move!, where = `${s.id} ${seed} ${pick} ${minute}m ${advised}: ${was.hint!.text}`;
        if (was.phase === 'prepare') return;
        const kind = advised.split(':')[0], host = advised.split(':')[1], last = done.get(advised);
        // Somebody searched or cleaned it. A reason to go back has to be younger than that.
        if (kind === 'look') { looks++; const at = clean.get(host); if (at !== undefined && proofs(was) <= at) wrong.push(where); }
        if (kind === 'hunt') hunts++;
        // A switch that the player has thrown back is a reason of its own.
        if (last && !/not sure about/.test(was.hint!.text) && !/^(lower|raise|open|block|start|stop|shield|unshield|hold|release)/.test(kind)) {
          // A machine that was cut off, went back to work and is proven to be in the wrong hands once more is a new reason, whatever proved it.
          const again = kind === 'isolate' && was.hosts[host].status === 'compromised';
          const fresh = again || was.alerts.length > last.alerts || proofs(was) > last.proofs;
          if (!fresh && minute - last.at < 200) wrong.push(`${where} (again after ${minute - last.at}m)`);
          if (kind === 'hunt' && last.text === was.hint!.text && !fresh) wrong.push(`${where} (same words)`);
        }
        if (move.id === advised) done.set(advised, { at: now.minute, text: was.hint!.text, alerts: was.alerts.length, proofs: proofs(now) });
        if (/^(look|restore):/.test(move.id)) clean.set(move.to!, proofs(now));
      });
    }
    if (wrong.length) console.log(wrong.join('\n'));
    expect(wrong).toEqual([]); expect(looks).toBeGreaterThan(20); expect(hunts).toBeGreaterThan(30);
  });
  it('says that nothing is left when nothing is left, and names the machine it talks about', () => {
    const v = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 1 }).view(); v.phase = 'live';
    expect(hintFor(v, [])).toMatchObject({ wait: true, text: expect.stringMatching(/^Nothing urgent/) });
    v.alerts.push({ id: 'a1', minute: 5, host: 'fin-03', title: 'x', raw: 'x', plain: 'x', severity: 'high', state: 'confirmed', finding: 'Someone else controls it.' });
    expect(hintFor(v, [])).toMatchObject({ wait: true, text: expect.stringMatching(/nothing left to do right now/) });
    for (const s of SCENARIOS) for (let seed = 0; seed < 10; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed });
      for (let n = 0; n < 900 && g.view().phase !== 'over'; n++) {
        const v = g.view(), h = v.hint!; expect(h.text).not.toMatch(/found one of them here/);
        for (const id of h.text.match(/found one of them on .*?\(([A-Z]{3}-\d\d)\)/)?.slice(1) ?? []) expect(['compromised', 'isolated'], h.text).toContain(v.hosts[id.toLowerCase()].status);
        if (!h.move) { if (v.alerts.some((a) => a.finding?.includes('Someone else controls'))) { expect(h.text).toMatch(/nothing left to do right now/); expect(Object.values(v.hosts).some((x) => x.status === 'compromised'), h.text).toBe(false); } g.advance(4); } else g.play(h.move);
      }
    }
  });
});

describe('advice for the attacker', () => {
  it('always says why, and the reason is the plan on the screen', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) play(s.id, 'attacker', seed, 0, ({ was, move }) => {
      const t = was.hint!.text, steps = was.plan.steps.map((x) => x.toLowerCase().replace(/\byour\b/g, 'our'));
      expect(t, `${s.id} ${seed} ${move.id}: ${t}`).toMatch(/plan|step|[Tt]hat is how we|We need it to|It helps us to|wall|hang on one machine/); expect(t).not.toMatch(PLAIN);
      const named = steps.findIndex((x) => t.toLowerCase().includes(`${x}.`)); if (named >= 0) expect(named, `${s.id} ${seed} ${move.id}: ${t}`).toBeGreaterThanOrEqual(was.plan.done);
      if (/^rig/.test(move.id)) expect(t).toContain('lock the company');
    });
  });
  it('gives good work its due before it says what stopped it, and never calls that a mistake or a success', () => {
    let held = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 14; seed++) play(s.id, 'attacker', seed, 3 + seed % 3, ({ events }) => {
      const b = events.find((e) => e.outcome === 'blocked' && e.side === 'attacker'); if (!b) return;
      expect(b.detail, b.title).toMatch(/^Your [a-z -]+ was perfect, but /); const f = events[0].feedback; if (!f) return;
      held++; expect(f.good).toBe(false); expect(f.held).toBe(true); expect(f.text).not.toMatch(/Good move|Well played|stronger move|better to/);
    }, 0.9);
    expect(held).toBeGreaterThan(10);
  });
  it('says at the end that it worked, and what it was for', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) { const e = play(s.id, 'attacker', seed, 0, () => {}).view().ending!; if (e.winner === 'attacker') expect(e.summary).toMatch(/^You won\. This is what you came for: [^.]{8,}\./); else expect(e.summary).not.toMatch(/You won/); expect(e.summary).not.toMatch(PLAIN); }
  });
  it('counts new machines the same way everywhere', () => {
    let seen = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) for (const found of [undefined, 1, 0.6]) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      for (let n = 0; n < 12 && g.view().phase !== 'over'; n++) {
        const id = g.view().hint!.move!, lines = g.evidence(id)?.lines.length, known = () => Object.values(g.view().hosts).filter((h) => h.known).length, before = known(), e = g.play(id, { skill: 0.6, ...(found === undefined ? {} : { found }) }), told = e.map((x) => /^(\w+) new machines? on your map/.exec(x.detail)?.[1]).find(Boolean);
        if (!id.startsWith('look:') || !told || Number.isNaN(Number(told))) continue;
        seen++; expect(Number(told)).toBe(Math.round(lines! * (found ?? 1))); if (!e.some((x) => x.title.includes('unlocked'))) expect(known() - before).toBe(Number(told));
      }
    }
    expect(seen).toBeGreaterThan(15);
  });
});

/** Read as a player would: what the words ask for, held against the step that is marked. Written without looking at how the engine picks them. */
const TALK = new Set(['phone-call', 'fake-face', 'write-message', 'fake-page', 'push-sign-in', 'send-document']);
function clash(v: GameView, m: Move): string[] {
  const out: string[] = [], hint = v.hint!.text, all = `${hint} ${v.now?.tip ?? ''}`, still = m.id === 'lay-low' || m.id.startsWith('clean:'), noise = m.noise ?? 0, busy = ['drill', 'meeting'].includes(v.now?.id ?? ''), sweep = v.now?.id === 'sweep', at = v.now?.host;
  const no = (words: RegExp, when: boolean, why: string, text = all) => { if (when && words.test(text)) out.push(why); };
  no(/watching closely|They are close|getting nervous|People are looking/, busy, 'nobody can look, and they watch closely', hint);
  no(/watching closely|They are close|getting nervous|People are looking/, v.heat < 35 && !sweep, 'the bar is low, and they are close', hint);
  no(/while it is quiet|Nobody is paying|nobody will look twice|Nobody looks/, !busy && (sweep || v.heat >= 35), 'somebody looks, and it is quiet', hint);
  no(/[Kk]eep it quiet/, noise > 0 && !still, 'keep quiet, and then a step that is not');
  no(/something loud to do, do it now/, noise < 2, 'do something loud, and then a quiet step');
  no(/nobody sits at a desk/, TALK.has(m.family ?? ''), 'nobody is at a desk, and then talk to somebody');
  no(/quiet half hour/, still, 'use the half hour, and then sit still');
  no(/open door, and it closes soon/, m.to !== at, 'take the open laptop, and then another step');
  no(/Use another one/, still || !m.from || m.from === 'internet' || m.from === at, 'use another machine, and then no other machine');
  no(/Work from another machine/, m.from === at && noise > 0 && !still, 'leave that laptop, and then work on it');
  no(/Give it half an hour/, m.to === at && TALK.has(m.family ?? ''), 'wait for the visitor to go, and then talk to them');
  no(/good moment to talk/, m.to !== at || !TALK.has(m.family ?? ''), 'talk to them now, and then another step');
  no(/Everyone uses the shared folders/, !m.id.startsWith('go:staff:'), 'everyone uses it, and it is not the login of an employee');
  no(/Quiet work pays today/, noise > 1, 'quiet pays, and then a loud step'); no(/safer than logins/, m.family === 'log-in', 'no logins, and then a login'); no(/skip the homework/, ['research', 'prep', 'probe'].includes(m.id.split(':')[0]), 'skip the homework, and then homework'); no(/Look there first/, !m.id.startsWith('leak'), 'look there first, and then somewhere else'); no(/gateway[^.]* is closed/, m.to === 'vpn', 'the gateway is closed, and then the gateway');
  return out;
}
const LEVELS: Difficulty[] = ['guided', 'standard', 'expert'];

describe('one advice, one direction', () => {
  it('never lets what is going on today pull against the step that is marked', () => {
    const wrong = new Set<string>(), seen = new Set<string>(); let sweeps = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 24; seed++) play(s.id, 'attacker', seed, seed % 4, ({ was }, g) => {
      void g; const m = marked.get(was.hint!.move!); if (!m) return;
      if (was.now) seen.add(was.now.id); if (was.now?.id === 'sweep') sweeps++;
      for (const w of clash(was, m)) wrong.add(`${s.id} ${seed} ${m.id} at ${was.heat}: ${w}: ${was.hint!.text} / ${was.now?.tip}`);
    }, [0.6, 0.2, 0.95][seed % 3]);
    expect([...wrong]).toEqual([]); expect(seen.size).toBe(SURPRISES.length); expect(sweeps).toBeGreaterThan(30);
  });
  it('holds for every surprise beside every step, also those that chance did not bring together', () => {
    const wrong = new Set<string>(); let pairs = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) play(s.id, 'attacker', seed, 0, ({ was }) => {
      const all = [...marked.values()].filter((m) => !m.locked && m.id !== 'settle');
      for (const x of SURPRISES) for (const m of all.slice(0, 14)) for (const host of [m.to, m.from, 'hrs-02']) for (const heat of [10, 70]) {
        if (!host || host === 'internet') continue;
        // Only one move on the list, so the advice has to be about this one.
        const v: GameView = { ...was, heat, minute: 50, now: { id: x.id, title: '', text: '', tip: x.tip, until: 90, host, fresh: true } }, hint = hintFor(v, [m]); if (hint?.move !== m.id) continue;
        // The card on the screen shows what view() makes of it, so here only the advice itself is read.
        pairs++; for (const w of clash({ ...v, now: { ...v.now!, tip: '' }, hint }, m)) wrong.add(`${x.id} ${m.id} n${m.noise} at ${heat}: ${w}: ${hint.text}`);
      }
    });
    expect([...wrong].slice(0, 20)).toEqual([]); expect(pairs).toBeGreaterThan(5000);
  });
  it('holds for the first advice of every day in every story', () => {
    const wrong = new Set<string>(); let days = 0;
    for (const s of SCENARIOS) for (const d of daysOf(s.id)) for (let seed = 0; seed < 12; seed++) { const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }, { day: d.id }), v = g.view(), m = g.moves().find((x) => x.id === v.hint!.move)!; days++; for (const w of clash(v, m)) wrong.add(`${s.id} ${d.id} ${m.id}: ${w}: ${v.hint!.text}`); }
    expect([...wrong]).toEqual([]); expect(days).toBeGreaterThan(500);
  });
  it('calls the shared folders everyday work for the login of an employee only', () => {
    const v = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 1 }).view(), go = (key: string): Move => ({ id: `go:${key}:files`, side: 'attacker', group: 'spread', label: 'Open the file server', why: 'x', minutes: 8, noise: 1, from: 'fin-03', to: 'files', family: 'log-in' });
    v.minute = 30; expect(hintFor(v, [go('staff')])!.text).toContain('Everyone uses the shared folders');
    for (const key of ['domain-admin', 'service', 'helpdesk', 'local-admin']) expect(hintFor(v, [go(key)])!.text, key).not.toContain('Everyone');
  });
});

describe('a surprise', () => {
  it('ends when it is used up or no longer true', () => {
    const seen = new Map<string, number>();
    for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < 12; seed++) for (const reach of [false, true]) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed });
      for (let n = 0; n < 120 && g.view().phase !== 'over'; n++) {
        const v = g.view(), moves = g.moves(), open = moves.filter((m) => !m.locked && m.id !== 'settle'), now = v.now, where = `${s.id} ${difficulty} ${seed} ${v.minute}m ${now?.id} ${now?.host}`;
        if (now) {
          seen.set(now.id, (seen.get(now.id) ?? 0) + 1); expect(v.minute, where).toBeLessThan(now.until); const h = now.host ? v.hosts[now.host] : undefined;
          if (now.id === 'unlocked') { expect(h!.access, where).toBe('none'); expect(h!.status, where).toBe('healthy'); }
          if (now.id === 'lunch' || now.id === 'restart') expect(h!.access, where).not.toBe('none');
          if (now.id === 'restart') expect(open.some((m) => m.to === now.host || m.from === now.host), where).toBe(false);
          if (now.id === 'visitor' || now.id === 'alone') expect(moves.some((m) => m.to === now.host && TALK.has(m.family ?? '')), where).toBe(true);
        }
        // Half of the players walk straight to the machine that the surprise is about.
        const to = reach && now?.host ? open.find((m) => m.to === now.host && m.from !== m.to) : undefined;
        g.play((to ?? best(open, (m) => attackScore(m, v)).move!).id, { skill: 0.7 });
      }
    }
    expect(seen.size).toBe(SURPRISES.length); expect(seen.get('unlocked')).toBeGreaterThan(40);
  });
});

describe('what the hands did', () => {
  it('joins the doubts in the tool with the success in the story', () => {
    let doubts = 0;
    for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < 8; seed++) for (const skill of [0.2, 0.42, 0.6]) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const v = g.view(), m = best(g.moves(), (x) => attackScore(x, v)).move!, events = g.play(m.id, { skill }), won = events.filter((e) => e.side === 'attacker' && e.outcome === 'success' && TALK.has(m.family ?? ''));
        for (const e of events) if (skill >= 0.45 || !TALK.has(m.family ?? '')) expect(e.detail).not.toContain('had doubts');
        if (skill < 0.45) for (const e of won) { doubts++; expect(e.detail, m.id).toMatch(/^[A-Z][a-z ]+ had doubts and (opened it|pressed yes|went along) anyway, so this raised more suspicion than usual\. [A-Z]/); if (events[0].feedback) expect(events[0].feedback.text).not.toMatch(/^(Good move|Right|Well played|Yes)\./); }
      }
    }
    expect(doubts).toBeGreaterThan(100);
  });
  it('says twice why clean work still moves the bar, and then never again', () => {
    let told = 0;
    for (const s of SCENARIOS) for (const difficulty of LEVELS) for (let seed = 0; seed < 6; seed++) for (const skill of [0.5, 0.95]) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed }); let n = 0;
      for (let k = 0; k < 90 && g.view().phase !== 'over'; k++) { const v = g.view(), e = g.play(best(g.moves(), (m) => attackScore(m, v)).move!.id, { skill }); if (e.some((x) => x.detail.includes('Every move leaves a trace'))) { n++; expect(g.view().heat).toBeGreaterThan(v.heat); expect(e.some((x) => x.outcome === 'blocked')).toBe(false); } }
      if (skill < 0.8 || difficulty === 'expert') expect(n).toBe(0); else { told += n; expect(n).toBeLessThanOrEqual(2); }
    }
    expect(told).toBeGreaterThan(80);
  });
});

describe('verdicts', () => {
  it('praise a job for what it found', () => {
    const met: Record<string, number> = {};
    for (const s of SCENARIOS) for (let seed = 0; seed < 24; seed++) play(s.id, 'defender', seed, seed % 3, ({ was, move, events, now }) => {
      const t = events[0]?.feedback?.text; if (!t || !/^(check|call|look|hunt):/.test(move.id)) return;
      const kind = move.id.split(':')[0], alert = kind === 'check' ? now.alerts.find((a) => `check:${a.id}` === move.id) : undefined, where = `${s.id} ${seed} ${move.id} ${alert?.state}: ${t}`;
      const found = events.some((e) => /hunt finds an? ?intruder|hunt finds intruders/.test(e.title)) || !!move.to && now.hosts[move.to].status === 'compromised';
      if (kind === 'check' && events.every((e) => !/^You are not sure/.test(e.title))) { const what = found ? 'intruder' : alert!.state; met[what] = (met[what] ?? 0) + 1; }
      if (found || alert && alert.state !== 'false-alarm') expect(t, where).not.toMatch(/false alarm|It was nothing|settled what a search|find nothing/);
      if (!found) expect(t, where).not.toMatch(/really is in there|real intruder|rest of them|They were hiding|you found somebody|somebody else is at work/);
      if (alert && alert.state === 'false-alarm') expect(t, where).not.toMatch(/real try|They knocked|was real/); void was;
    });
    expect(met.intruder).toBeGreaterThan(40); expect(met['false-alarm']).toBeGreaterThan(40); expect(met.closed).toBeGreaterThan(5);
  });
  it('never scold for a choice that was on offer and worked', () => {
    let worked = 0;
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 9; seed++) play(s.id, side, seed, 1 + seed % 2, ({ was, move, events, now }) => {
      const f = events[0]?.feedback; if (!f || was.phase === 'prepare') return;
      const proof = side === 'attacker' ? events.some((e) => e.side === 'attacker' && e.outcome === 'success') && !events.some((e) => e.side === 'attacker' && e.outcome === 'blocked') : /^(check|call|look):/.test(move.id) && now.hosts[move.to!].status === 'compromised' && was.hosts[move.to!].status !== 'compromised';
      if (proof) { worked++; expect(f.good, `${s.id} ${move.id}: ${f.text}`).toBe(true); }
    });
    expect(worked).toBeGreaterThan(200);
  });
});

describe('hard words', () => {
  it('come with a few plain ones, once', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) {
      const text: string[] = []; play(s.id, side, 1, 0, ({ was, events }) => { text.push(was.hint!.text, ...events.map((e) => e.detail)); });
      for (const [term, plain] of [['the domain controller', 'which decides who may log in'], ['the admin jump server', 'the one door to all the servers'], ['the VPN gateway', 'the door for people who work from home']]) { const n = text.filter((t) => t.includes(`${term.slice(4)}, ${plain}`)).length; expect(n, `${s.id} ${side} ${term}`).toBeLessThanOrEqual(1); }
      for (const t of text) expect(t).not.toMatch(PLAIN);
    }
    const g = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 3 }); expect(g.view().hint!.text).toBe(g.view().hint!.text);
  });
});

describe('the route table', () => {
  it('ends with words that are true for the way that was walked', () => {
    const met = { none: 0, some: 0, many: 0 };
    for (let seed = 0; seed < 60; seed++) for (const kind of KINDS) for (const blind of [false, true]) {
      const p = makePlan(seed, (seed % 3) as 0 | 1 | 2, kind), w = begin(p); for (const to of solve(p, blind)!.path.slice(1)) stepOn(p, w, to);
      const t = walkNote(p, w), where = `${seed} ${kind}: ${w.quiet} quiet, ${w.seen} seen: ${t}`; expect(t, where).not.toMatch(PLAIN); if (w.seen) { expect(t, where).toContain('A guard crossed your path'); continue; }
      if (!w.quiet) { met.none++; expect(t, where).toContain('roads that people use all day'); } else { expect(t, where).toMatch(/quiet road/); if (w.quiet > p.best.quiet) met.many++; else { met.some++; expect(t, where).toContain(w.quiet === 1 ? 'one quiet road and' : `${w.quiet} quiet roads and`); } }
    }
    expect(met.none).toBeGreaterThan(5); expect(met.some).toBeGreaterThan(20);
  });
});
