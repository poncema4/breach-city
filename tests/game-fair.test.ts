import { describe, expect, it } from 'vitest';
import { attackScore, best } from '../src/game/bots';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { START } from '../src/game/game';
import type { Game } from '../src/game/types';
import { callName, makeCopy } from '../src/tools/red/copycat';
import { habitsOf } from '../src/game/people';
import { TRACES } from '../src/game/traces';
import { Playback } from '../src/city/playback';

/** The game may only say about the player what the player really did, knew and held. */
function shift(g: Game, wait: number) {
  const told = new Map<string, number>(); g.play(START); let cut = 0;
  for (let n = 0; n < 160 && g.view().phase !== 'over'; n++) {
    const v = g.view(), a = v.alerts.find((x) => x.state === 'new'), m = a && g.moves().find((x) => !x.locked && x.id.startsWith('check:') && x.to === a.host);
    if (!m) { g.advance(10); continue; }
    const said = g.play(m.id, { skill: 0.9 }).some((e) => /^(The alert is real|You find an intruder)/.test(e.title)); if (!said || g.view().phase === 'over') continue;
    told.set(a!.host, g.view().minute); if (wait) g.advance(wait);
    const off = g.moves().find((x) => !x.locked && x.id === `isolate:${a!.host}`); if (off && g.view().phase === 'live') { g.play(off.id, { skill: 0.9 }); cut++; }
  }
  return { told, cut, late: (g.view().ending?.turningPoints ?? []).filter((t) => /^You knew about .* and waited$/.test(t.title)) };
}

describe('the report is fair', () => {
  it('never says that somebody waited who acted at once, and counts from the minute they were told', () => {
    let cuts = 0, waits = 0;
    for (const s of SCENARIOS) for (const difficulty of ['standard', 'expert'] as const) for (let seed = 0; seed < 10; seed++) {
      const at = `${s.id} ${difficulty} ${seed}`, quick = shift(newGame({ scenario: s.id, side: 'defender', difficulty, seed }), 0); cuts += quick.cut;
      expect(quick.late.map((t) => t.title), at).toEqual([]);
      const slow = shift(newGame({ scenario: s.id, side: 'defender', difficulty, seed }), 30);
      for (const t of slow.late) { waits++; expect([...slow.told.values()], `${at} ${t.title}`).toContain(t.minute); }
    }
    expect(cuts).toBeGreaterThan(30); expect(waits).toBeGreaterThan(5);
  });
  it('gives exactly the logins that were caught by hand', () => {
    let seen = 0, part = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 12; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'standard', seed });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const v = g.view(), m = g.moves().find((x) => !x.locked && x.family === 'take-passwords' && x.id.startsWith('memory')) ?? best(g.moves().filter((x) => !x.locked && x.id !== 'settle'), (x) => attackScore(x, v)).move!;
        if (!m.id.startsWith('memory')) { g.play(m.id, { skill: 0.9 }); continue; }
        const names = (g.evidence(m.id)?.lines ?? []).map((l) => l.who!), had = new Set(v.keys.map((k) => k.name)), fresh = names.filter((x) => !had.has(x)); if (!fresh.length) { g.play(m.id, { skill: 0.9 }); continue; }
        const took = seed % 3 === 0 ? [] : fresh.slice(-1), e = g.play(m.id, { skill: 0.2, took }), now = g.view().keys.map((k) => k.name); seen++; if (fresh.length > took.length) part++;
        for (const x of fresh) expect(now.includes(x), `${s.id} ${seed} ${x}`).toBe(took.includes(x));
        if (!took.length) expect(e.map((q) => q.detail).join(' ')).not.toMatch(/already hold every login/);
        break;
      }
    }
    expect(seen).toBeGreaterThan(20); expect(part).toBeGreaterThan(8);
  });
  it('does not say that work goes down while all of it runs', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) { const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed }); g.play(START); for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) { const v = g.view(); if (v.toll) expect(v.toll.startsWith('Work goes down'), `${s.id} ${seed} ${v.uptime} ${v.toll}`).toBe(v.uptime < 100); if (v.hint?.move) g.play(v.hint.move, { skill: 0.7 }); else g.advance(10); } }
  });
  it('writes to a team by its name, never to "The"', () => {
    expect(callName('Nadia Brandt')).toBe('Nadia'); expect(callName('The night shift')).toBe('night shift');
    for (const sender of ['The law firm', 'The drivers', 'Halden Foods', 'Margot Lindgren']) for (let seed = 0; seed < 5; seed++) for (const t of makeCopy(seed, 1, habitsOf('dsp-04')!, sender)) for (const w of t.ways) expect(w).not.toMatch(/\bThe[,.]|\bThe$|^T\.$/);
  });
  it('gives nothing to hands that caught nothing, and lets them try again', () => {
    let seen = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed });
      for (let n = 0; n < 60 && g.view().phase !== 'over'; n++) {
        const v = g.view(), list = g.moves().filter((x) => !x.locked && x.id !== 'settle'), m = list.find((x) => x.family === 'pack-data') ?? best(list, (x) => attackScore(x, v)).move!;
        if (m.family !== 'pack-data') { g.play(m.id, { skill: 0.95 }); continue; }
        const done = v.plan.done, e = g.play(m.id, { skill: 0 }); seen++; if (g.view().phase === 'over' || e.some((x) => x.title === 'The connection drops')) break;
        expect(e.some((x) => x.title === 'You come away with nothing' || x.outcome === 'blocked'), `${s.id} ${seed} ${m.id}: ${e.map((x) => x.title).join(' / ')}`).toBe(true); expect(g.view().plan.done).toBeLessThanOrEqual(done);
        break;
      }
    }
    expect(seen).toBeGreaterThan(15);
  });
  it('never hears that all is well while a stranger is talking to Grace', () => {
    let rang = 0;
    for (let seed = 0; seed < 60; seed++) {
      const g = newGame({ scenario: 'familiar-face', side: 'defender', difficulty: 'standard', seed }); g.play(START);
      for (let n = 0; n < 80 && g.view().phase !== 'over'; n++) {
        const m = g.moves().find((x) => x.id === 'ring:margot' && !x.locked); if (!m || !g.view().alerts.some((a) => a.state === 'new')) { g.advance(10); continue; }
        const before = g.history(), said = g.play(m.id, { skill: 0.9 }).find((e) => /Margot/.test(e.title)); if (!said) continue; rang++;
        const last = (re: RegExp) => before.map((e) => re.test(e.title)).lastIndexOf(true), inTouch = last(/^Grace (answers the email|saves the new number)/) > last(/no idea|answers the phone|alert is real|bank stops/);
        if (inTouch) expect(said.title, `seed ${seed}`).not.toBe('Margot is busy, and all is well');
      }
    }
    expect(rang).toBeGreaterThan(60);
  });
  it('says about the calls to Margot only what holds in every game', () => {
    let paid = 0;
    for (let seed = 0; seed < 40; seed++) {
      const g = newGame({ scenario: 'familiar-face', side: 'attacker', difficulty: 'standard', seed });
      for (let n = 0; n < 70 && g.view().phase !== 'over'; n++) { const v = g.view(); g.play(best(g.moves().filter((x) => !x.locked && x.id !== 'settle'), (x) => attackScore(x, v)).move!.id, { skill: 0.9 }); }
      const e = g.view().ending; if (!e || !g.history().some((x) => x.title === 'Security rings the real Margot')) continue; paid++;
      expect(JSON.stringify([e.summary, e.turningPoints]), `seed ${seed}`).not.toMatch(/Nobody called the real Margot|One phone call to the real Margot would|never reached a person/);
    }
    expect(paid).toBeGreaterThan(8);
  });
  it('explains a sign-in from another place with a reason about the place', () => { for (const g of TRACES.login.good) expect(g.from, g.why).toBeDefined(); });
  it('only says that the money is gone when nothing can be bought', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) { const g = newGame({ scenario: s.id, side: 'defender', difficulty: 'guided', seed }); for (let n = 0; n < 12; n++) { const v = g.view(), h = v.hint; if (!h?.move || h.move === START) { if (/all we can afford/.test(h?.text ?? '')) expect(g.moves().filter((m) => m.id.startsWith('buy:') && !m.locked).map((m) => m.id), `${s.id} ${seed}`).toEqual([]); break; } g.play(h.move); } }
  });
  it('shows the minute of the moment in the replay, also right after a jump', () => {
    const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 3 }); g.play(START); for (let n = 0; n < 40 && g.view().phase !== 'over'; n++) g.advance(20);
    const film = new Playback({ events: g.history() }); expect(film.beats.length).toBeGreaterThan(4);
    for (const b of film.beats) expect(film.at(b.start + 0.001).minutes).toBe(b.event.at);
  });
});
