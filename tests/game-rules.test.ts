import { describe, expect, it } from 'vitest';
import { attackScore, best, playAttack, playDefense } from '../src/game/bots';
import { GAME_DEFENSES } from '../src/game/defenses';
import { attackMoves } from '../src/game/attack-moves';
import { createGame, newGame } from '../src/game/game';
import { LESSON_IDS } from '../src/game/lessons';
import { STORIES } from '../src/game/stories';
import { attackHolds } from '../src/game/rules';
import { SCENARIOS } from '../src/game/scenarios';
import { createState } from '../src/game/state';
import { COMPANY_DEFENSES } from '../src/game/setup';
import type { Difficulty, Game, GameEvent, ScenarioId, Side } from '../src/game/types';
import type { DefenseId } from '../src/sim/types';
import { HOSTS } from '../src/sim/world';

const attack = (scenario: ScenarioId, defenses: DefenseId[] = [], seed = 1, difficulty: Difficulty = 'guided') => newGame({ scenario, side: 'attacker', difficulty, seed, task: 'classic' }, { defenses, day: 'flu' });
const defend = (scenario: ScenarioId, seed = 1, difficulty: Difficulty = 'standard') => newGame({ scenario, side: 'defender', difficulty, seed });
const has = (g: Game, id: string) => g.moves().find((m) => m.id === id);
/** Plays toward one move with the bot's judgement for the steps in between. */
function reach(g: Game, id: string): GameEvent[] {
  for (let n = 0; n < 60 && g.view().phase === 'live'; n++) {
    const m = has(g, id);
    if (m && !m.locked) return g.play(id);
    const v = g.view();
    g.play(best(g.moves(), (x) => (x.group === 'finish' ? 0 : attackScore(x, v))).move!.id);
  }
  throw new Error(`never reached ${id}`);
}

describe('the promise in types.ts', () => {
  it('plays the same game from the same seed', () => {
    for (const side of ['attacker', 'defender'] as Side[]) for (const s of SCENARIOS) {
      const run = (seed: number) => { const g = createGame({ scenario: s.id, side, difficulty: 'standard', seed }); if (side === 'attacker') playAttack(g); else playDefense(g); return JSON.stringify([g.history(), g.view()]); };
      expect(run(9)).toBe(run(9));
      expect(run(9)).not.toBe(run(10));
    }
  });

  it('hands out fresh data that cannot change the game', () => {
    for (const side of ['attacker', 'defender'] as Side[]) {
      const g = createGame({ scenario: 'invoice', side, difficulty: 'guided', seed: 2 }), before = JSON.stringify(g.view()), v = g.view();
      v.hosts.dc.status = 'encrypted'; v.defenses.push('mfa'); v.scenario.title = 'x'; v.scenario.targets.length = 0; g.moves().length = 0; g.moves()[0].label = 'x';
      expect(JSON.stringify(g.view())).toBe(before);
    }
  });

  it('offers unique moves, refuses locked and unknown ones, and always leaves something to do', () => {
    const g = attack('invoice', ['edr']);
    for (let n = 0; n < 60 && g.view().phase === 'live'; n++) {
      const ms = g.moves();
      expect(new Set(ms.map((m) => m.id)).size).toBe(ms.length);
      expect(ms.some((m) => !m.locked)).toBe(true);
      for (const m of ms) { expect(Object.keys(m)).not.toContain('kind'); if (m.locked) expect(() => g.play(m.id)).toThrow(/locked/); }
      const v = g.view(); g.play(best(ms, (m) => attackScore(m, v)).move!.id);
    }
    expect(() => g.play('nonsense')).toThrow();
    expect(g.moves()).toEqual([]);
    expect(g.advance(50)).toEqual([]);
  });

  it('counts small slices of time the same as one big slice', () => {
    const a = defend('invoice'), b = defend('invoice');
    a.play('open-doors'); b.play('open-doors');
    for (let i = 0; i < 480; i++) a.advance(0.25);
    b.advance(120);
    expect(a.view().minute).toBe(120);
    expect(JSON.stringify(a.history())).toBe(JSON.stringify(b.history()));
    expect(a.advance(-5)).toEqual([]); expect(a.advance(NaN)).toEqual([]);
  });

  it('names people on laptop moves', () => {
    expect(has(attack('invoice'), 'mail:fin-03')!.label).toBe('Send a fake document to Nadia in accounts payable (FIN-03)');
    for (const m of defend('invoice').moves()) if (m.to && /^(isolate|look|call)/.test(m.id) && HOSTS.find((h) => h.id === m.to)!.kind === 'workstation') expect(m.label).toMatch(/([A-Z][a-z]+('s laptop| (in|on) [a-z' ]+)|night shift|demo|sales team).* \([A-Z]{3}-\d\d\)/);
  });
});

describe('what a player may know', () => {
  it('a defender never sees an attack nobody noticed', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 5; seed++) {
      const g = defend(s.id, seed); g.play('open-doors');
      while (g.view().phase === 'live') {
        const shown = g.advance(11), v = g.view();
        if (v.phase !== 'live') break;
        for (const e of shown) { expect(e.seen).toBe(true); for (const f of e.effects) expect(f.status).not.toBe('compromised'); }
        // Nothing was investigated, so no machine may be called compromised.
        const alarmed = new Set(v.alerts.filter((a) => a.state === 'new').map((a) => a.host));
        expect(Object.values(v.hosts).filter((h) => h.status === 'compromised' || h.access !== 'none' || (h.status === 'suspicious' && !alarmed.has(h.id)))).toEqual([]);
        expect(v.heat).toBe(0); expect(v.keys).toEqual([]); expect(v.goals).toBeUndefined();
        expect(JSON.stringify([v, g.moves()])).not.toMatch(/"(real|stopped|kind|infected|handled|key)"/);
        for (const a of v.alerts) expect(a.finding).toBeUndefined();
      }
      expect(g.history().some((e) => !e.seen && e.side === 'attacker')).toBe(true);
    }
  });

  it('plugging an infected machine back in does not say so', () => {
    for (let seed = 0; seed < 30; seed++) {
      const g = defend('invoice', seed, 'guided'); g.play('open-doors'); g.advance(60);
      const bad = g.history().find((e) => e.effects[0]?.status === 'compromised')?.effects[0].host;
      if (!bad || g.view().phase !== 'live') continue;
      g.play(`isolate:${bad}`);
      const back = g.play(`reconnect:${bad}`).find((e) => e.title.startsWith('You reconnect'))!;
      expect(back.effects).toEqual([{ host: bad, status: 'healthy' }]);
      expect(g.view().hosts[bad].status).not.toBe('compromised');
      expect(g.history().filter((e) => e.title === back.title).at(-1)!.effects[0].status).toBe('compromised');
      return;
    }
    throw new Error('no infected machine found');
  });

  it('an attacker is not told about defenses or machines they have not met', () => {
    const open = attack('invoice', []), shut = attack('invoice', ['mfa', 'segmentation', 'immutable-backups', 'least-privilege']);
    expect(JSON.stringify([open.view(), open.moves()])).toBe(JSON.stringify([shut.view(), shut.moves()]));
    open.play('mail:fin-03'); shut.play('mail:fin-03');
    expect(JSON.stringify(shut.moves())).toBe(JSON.stringify(open.moves()));
    expect(shut.view().defenses).toEqual([]);
    const v = shut.view();
    for (const h of Object.values(v.hosts)) if (!h.known) { expect(h.facts).toEqual([]); expect(h.access).toBe('none'); }
    for (const m of shut.moves()) if (m.to && m.group !== 'get-in') expect(v.hosts[m.to].known, m.id).toBe(true);
  });

  it('what a player watches happen, the player knows', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 6; seed++) {
      const g = createGame({ scenario: s.id, side, difficulty: 'standard', seed });
      const check = (events: GameEvent[]) => {
        const last = new Map<string, string>();
        for (const e of events) for (const f of e.effects) last.set(f.host, f.status);
        const v = g.view();
        for (const [h, status] of last) { expect(v.hosts[h].known).toBe(true); expect([status, ...(status === 'healthy' && side === 'defender' ? ['suspicious'] : [])], `${s.id} ${side} ${h}`).toContain(v.hosts[h].status); }
      };
      const spy: Game = { ...g, play: (id) => { const e = g.play(id); check(e); return e; }, advance: (m) => { const e = g.advance(m); check(e); return e; } };
      if (side === 'attacker') playAttack(spy); else playDefense(spy);
    }
  });
});

describe('every defense does what it says', () => {
  const stops = (g: Game, id: string, by: DefenseId) => {
    const e = reach(g, id).find((x) => x.outcome === 'blocked');
    expect(e?.by, `${by} against ${id}`).toBe(by);
    expect(g.view().defenses).toContain(by);
  };
  it('email filtering stops the document', () => stops(attack('invoice', ['email-filtering']), 'mail:fin-03', 'email-filtering'));
  it('approved programs only stops what the document starts', () => stops(attack('invoice', ['app-allowlisting']), 'mail:fin-03', 'app-allowlisting'));
  it('multi-factor login stops a leaked password at the gate', () => stops(attack('forgotten-login', ['mfa']), 'go:contractor:vpn', 'mfa'));
  it('multi-factor login stops a stolen login at the admin door', () => stops(attack('invoice', ['mfa']), 'go:helpdesk:jump', 'mfa'));
  it('segmentation stops laptops from steering each other', () => { const g = attack('invoice', ['segmentation']); ['mail:fin-03', 'look:fin-03', 'memory:fin-03'].forEach((id) => g.play(id)); stops(g, 'go:helpdesk:itd-02', 'segmentation'); });
  it('least privilege leaves no admin password behind', () => { const g = attack('invoice', ['least-privilege']); g.play('mail:fin-03'); g.play('memory:fin-03'); expect(g.view().keys.map((k) => k.id)).toEqual(['staff']); });
  it('patching closes old holes', () => { stops(attack('invoice', ['patching']), 'flaw:website', 'patching'); stops(attack('helpful-assistant', ['patching']), 'flaw:cloud-app', 'patching'); });
  it('supplier checks catch the poisoned update', () => stops(attack('trusted-update', ['vendor-risk']), 'poison:patch', 'vendor-risk'));
  it('AI guardrails ignore orders hidden in text', () => { stops(attack('helpful-assistant', ['ai-guardrails']), 'note:mail', 'ai-guardrails'); stops(attack('helpful-assistant', ['ai-guardrails']), 'note:document', 'ai-guardrails'); });
  it('tight cloud permissions limit the assistant', () => { stops(attack('helpful-assistant', ['cloud-permissions']), 'ask-wide:assistant', 'cloud-permissions'); stops(attack('helpful-assistant', ['cloud-permissions']), 'ask-secrets:assistant', 'cloud-permissions'); });
  it('locked backups survive an administrator', () => { const g = attack('invoice', ['immutable-backups']); for (let n = 0; n < 40 && !(has(g, 'wreck:backup') && !has(g, 'wreck:backup')!.locked); n++) { const v = g.view(); g.play(best(g.moves(), (x) => (x.group === 'finish' ? 0 : attackScore(x, v))).move!.id); } stops(g, 'wreck:backup', 'immutable-backups'); });
  it('central logging keeps erased records', () => { const g = attack('invoice', ['logging']); g.play('mail:fin-03'); g.play('memory:fin-03'); stops(g, 'clean:fin-03', 'logging'); });
  it('a practiced plan calls back', () => { const g = attack('invoice', ['mfa', 'incident-response']); reach(g, 'go:helpdesk:jump'); stops(g, 'desk:itd-01', 'incident-response'); });
  it('endpoint detection reports password theft', () => {
    const seen = (d: DefenseId[]) => { let n = 0; for (let seed = 0; seed < 30; seed++) { const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed }, { defenses: d }); g.play('open-doors'); while (g.view().phase === 'live') g.advance(20); if (g.view().alerts.some((a) => a.title.includes('password memory'))) n++; } return n; };
    expect(seen(['edr'])).toBeGreaterThan(seen([]) + 5);
  });
  it('has a price and a plain explanation for each', () => { for (const d of GAME_DEFENSES) { expect(d.cost).toBeGreaterThan(0); expect(d.what.length).toBeGreaterThan(30); expect(LESSON_IDS as readonly string[]).toContain(d.id); } });
  it('cannot all be bought', () => { const g = defend('invoice', 1, 'guided'), all = GAME_DEFENSES.reduce((n, d) => n + d.cost, 0); expect(all).toBeGreaterThan(g.view().budget * 2); });
});

describe('the cost of defending', () => {
  const start = () => { const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 4 }, { defenses: ['email-filtering', 'app-allowlisting'] }); g.play('open-doors'); return g; };
  it('work stops while things are switched off, more for bigger things', () => {
    const after = (id?: string) => { const g = start(); if (id) g.play(id); g.advance(40); return g.view().uptime; };
    expect(after()).toBe(100);
    expect(after('isolate:sal-05')).toBeGreaterThanOrEqual(98);
    expect(after('isolate:dc')).toBeLessThan(after('isolate:sal-05'));
    expect(after('block-outside')).toBeLessThan(after('isolate:dc'));
  });
  it('locked machines cost work at once, for both sides and in the ending', () => {
    const g = attack('invoice'); playAttack(g);
    const e = g.view().ending!;
    expect(e.winner).toBe('attacker'); expect(e.machinesLost).toBeGreaterThan(20); expect(e.uptime).toBeLessThan(10); expect(g.view().uptime).toBe(e.uptime);
    const d = defend('invoice'); d.play('open-doors'); while (d.view().phase === 'live') d.advance(20);
    expect(d.view().ending!.uptime).toBeLessThan(10);
    const small = attack('invoice'); small.play('mail:fin-03'); small.play('settle');
    expect(small.view().ending!.uptime).toBeGreaterThan(95); expect(small.view().ending!.uptime).toBeLessThan(100);
  });
  it('says what living backups mean when the attacker left them alone', () => {
    let alive = 0, dead = 0;
    for (let seed = 0; seed < 25; seed++) for (const scenario of ['invoice', 'forgotten-login'] as ScenarioId[]) {
      const g = attack(scenario, [], seed); playAttack(g, (id) => scenario === 'invoice' && seed % 2 === 0 && id.startsWith('copy'));
      const e = g.view().ending!;
      if (e.winner !== 'attacker') continue;
      if (e.recoverable) { alive++; expect(e.summary).toContain('The backups survived'); } else { dead++; expect(e.summary).toContain('backups are gone'); }
    }
    expect(alive).toBeGreaterThan(0); expect(dead).toBeGreaterThan(0);
  });
});

describe('what the game teaches is true', () => {
  it('names the right technique for each step', () => {
    const seen = new Map<string, Set<string>>();
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      const g = attack(s.id, seed % 3 ? [] : ['mfa'], seed), spy: Game = { ...g, play: (id) => { const m = has(g, id)!, k = id.startsWith('copy') ? (m.lesson === 'T1560' ? 'copy' : 'copy-other') : id; const e = g.play(id); for (const x of e) if (x.side === 'attacker' && x.technique) { if (!seen.has(k)) seen.set(k, new Set()); seen.get(k)!.add(x.technique.id); } return e; } };
      playAttack(spy);
    }
    // A careful player rarely needs the help desk any more, so this one is asked for directly.
    const door = attack('invoice', ['mfa']); reach(door, 'go:helpdesk:jump'); seen.set('desk:itd-01', new Set(door.play('desk:itd-01', { skill: 0.9 }).filter((e) => e.side === 'attacker' && e.technique).map((e) => e.technique!.id)));
    expect(reach(attack('invoice'), 'spare').find((e) => e.side === 'attacker')!.technique!.id).toBe('T1136.002');
    const want: Record<string, string> = { 'forge:dc': 'T1606.002', copy: 'T1560', 'rig:dc': 'T1484.001', 'desk:itd-01': 'T1566.004' };
    for (const [id, t] of Object.entries(want)) expect([...(seen.get(id) ?? [])], id).toEqual([t]);
    // Talking to an assistant is not an attachment and not a network scan.
    for (const id of ['note:mail', 'ask-where:assistant']) expect(seen.has(id), id).toBe(false);
    const g = attack('invoice'); reach(g, 'flaw:patch'); expect(reach(g, 'rig:patch').find((e) => e.side === 'attacker')!.technique!.id).toBe('T1072');
  });

  it('does not blame least privilege for a login that belongs on the machine', () => {
    let told = 0;
    for (let seed = 0; seed < 12; seed++) {
      const g = attack('trusted-update', [], seed); reach(g, 'wake:itd-01');
      if (!has(g, 'memory:itd-01')) continue;
      g.play('memory:itd-01');
      playAttack(g);
      for (const t of g.view().ending!.turningPoints) if (t.title === 'Powerful logins were left lying around' && t.lesson.includes('memory on Theo\'s laptop (ITD-01)')) { told++; expect(t.lesson).toContain('laptop admin password'); expect(t.lesson).not.toContain('help desk login'); }
    }
    expect(told).toBeGreaterThan(0);
  });

  it('never promises that one defense would have ended it', () => {
    for (let seed = 0; seed < 8; seed++) { const g = attack('invoice', [], seed); playAttack(g); for (const t of g.view().ending!.turningPoints) expect(t.lesson).not.toContain('would have stopped you'); }
  });

  it('office tools do not report on the cloud', () => {
    const cloud = new Set(HOSTS.filter((h) => h.segment === 'cloud').map((h) => h.id)); let shared = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 10; seed++) {
      const g = defend(s.id, seed); g.play('open-doors'); while (g.view().phase === 'live') g.advance(20);
      for (const a of g.view().alerts) { if (cloud.has(a.host)) expect(a.raw).not.toMatch(/^Proxy log/); if (a.raw.includes('sharing link')) { shared++; expect(cloud).toContain(a.host); } }
    }
    expect(shared).toBeGreaterThan(0);
  });

  it('a sleeping copy cannot wake while the supplier\'s program is off', () => {
    const s = createState({ scenario: 'trusted-update', side: 'defender', difficulty: 'guided', seed: 1 });
    s.phase = 'live'; s.updatePoisoned = true; s.infected.set('patch', 'admin'); s.status.patch = 'compromised'; s.done.add('listen');
    const wake = () => attackMoves(s).find((m) => m.id === 'wake:itd-02')!;
    expect(wake().locked).toBeUndefined();
    s.updatesOff = true;
    expect(wake().locked).toContain('cannot wake');
    expect(attackHolds(s, wake())).toBe(false);
  });
});

describe('the words', () => {
  it('are plain, clean and point at real lessons', () => {
    const used = new Set<string>(), text = new Set<string>(), collect = (g: Game) => {
      for (const m of g.moves()) { text.add(m.label); text.add(m.why); if (m.locked) text.add(m.locked); if (m.lesson) used.add(m.lesson); }
      const v = g.view();
      for (const a of v.alerts) for (const t of [a.title, a.raw, a.plain, a.finding ?? '']) text.add(t);
      for (const h of Object.values(v.hosts)) for (const f of h.facts) text.add(f.value);
      if (v.hint) { text.add(v.hint.text); if (v.hint.move) expect(g.moves().some((m) => m.id === v.hint!.move && !m.locked), v.hint.move).toBe(true); }
      if (v.ending) { text.add(v.ending.title); text.add(v.ending.summary); for (const t of v.ending.turningPoints) { text.add(t.title); text.add(t.lesson); used.add(t.learn); } }
    };
    for (const s of SCENARIOS) {
      for (const t of [s.title, s.hook, ...Object.values(s.briefing), ...Object.values(s.goal)]) text.add(t);
      for (const side of ['attacker', 'defender'] as Side[]) for (let seed = 0; seed < 6; seed++) {
        const g = createGame({ scenario: s.id, side, difficulty: seed % 2 ? 'guided' : 'expert', seed });
        let n = 0;
        const spy: Game = { ...g, play: (id) => { if (n++ % 3 === 0) collect(g); return g.play(id); } };
        if (side === 'attacker') playAttack(spy); else playDefense(spy);
        collect(g);
        for (const e of g.history()) { text.add(e.title); text.add(e.detail); if (e.technique) used.add(e.technique.id); }
      }
    }
    // A few steps are on the list only now and then, so the stories are asked directly.
    for (const st of Object.values(STORIES)) for (const x of [...st!.steps, ...st!.cares]) used.add(x.lesson);
    for (const id of used) expect(LESSON_IDS as readonly string[], id).toContain(id);
    for (const id of LESSON_IDS) expect([...used], `${id} is listed but never used`).toContain(id);
    expect(text.size).toBeGreaterThan(400);
    for (const t of text) { expect(t).not.toMatch(/[\u2013\u2014;!]|\p{Extended_Pictographic}|undefined|NaN|\bthe the\b|  |\.\./u); expect(t).toBe(t.trim()); }
  });

  it('uses only known hosts, defenses and cases', () => {
    const ids = new Set(HOSTS.map((h) => h.id)), defenses = new Set(GAME_DEFENSES.map((d) => d.id));
    for (const s of SCENARIOS) { expect(ids).toContain(s.entry); s.targets.forEach((t) => expect(ids).toContain(t)); for (const sets of Object.values(COMPANY_DEFENSES[s.id])) for (const set of sets) set.forEach((d) => expect(defenses).toContain(d)); }
  });
});
