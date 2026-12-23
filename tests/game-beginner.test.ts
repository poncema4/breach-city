import { describe, expect, it } from 'vitest';

import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { insideOf } from '../src/content/inside';
import { playAttack, playDefense } from '../src/game/bots';
import type { Side } from '../src/game/types';
import { guided } from './shared/results';

const SIDES: Side[] = ['attacker', 'defender'];
const FAILED = /does not fall for it|gets suspicious|^That did not work|^You are not sure|does not answer|knows Ruben's laugh|hangs up$|refuses to help/;

describe('a first game', () => {
  it('begins with a move that works, in every story and on both sides', () => {
    for (const s of SCENARIOS) for (const side of SIDES) for (const skill of [0.5, 0.9]) for (let seed = 0; seed < 12; seed++) guided(s.id, side, seed, skill, true, ({ events, first }) => {
      if (first) expect(events.filter((e) => e.side === side).every((e) => e.outcome !== 'blocked' && !FAILED.test(e.title)), `${s.id} ${side} ${seed}: ${events[0]?.title}`).toBe(true);
    });
  }, 100_000);
  it('never praises a job that failed', () => {
    let failed = 0;
    for (const s of SCENARIOS) for (const side of SIDES) for (let seed = 0; seed < 6; seed++) guided(s.id, side, seed, 0.15, true, ({ events }) => {
      const f = events[0]?.feedback; if (!f || !events.some((e) => FAILED.test(e.title))) return;
      failed++; expect(f.text, events[0].title).not.toMatch(/^(Good move|Right|Sound choice|Well played|Yes)\./); if (f.good) expect(f.text, events[0].title).toMatch(/hands|hasty|rushed|careful|people are not|fails now|quickly|skipped|Take your time/);
    });
    expect(failed).toBeGreaterThan(30);
  }, 100_000);
  it('never lets a call succeed after the other side has hung up', () => {
    let hung = 0;
    for (const s of SCENARIOS) for (const difficulty of ['guided', 'expert'] as const) for (let seed = 0; seed < 8; seed++) {
      const g = newGame({ scenario: s.id, side: 'attacker', difficulty, seed });
      playAttack({ ...g, play: (id) => {
        const m = g.moves().find((x) => x.id === id)!, talk = /^(phone-call|fake-face|ask-assistant)$/.test(m.family ?? '') && !id.startsWith('voice:');
        // The first call goes wrong in every possible way, the later ones are done well.
        if (!talk || hung % 3 === 2) { hung += talk ? 1 : 0; return g.play(id); }
        const was = g.view(), e = g.play(id, { skill: [0, 0.2, 0.4][seed % 3] }), mine = e.filter((x) => x.side === 'attacker'), v = g.view(); hung++;
        if (mine.some((x) => x.title === 'The connection drops') || v.phase === 'over') return e;
        expect(mine.some((x) => /hangs up$|refuses to help/.test(x.title)), `${s.id} ${id} ${mine.map((x) => x.title)}`).toBe(true); expect(mine.every((x) => x.outcome === 'info')).toBe(true);
        expect(v.keys.length).toBeLessThanOrEqual(was.keys.length); if (e[0].feedback?.good) expect(e[0].feedback.text).toMatch(/hands|hasty|rushed/);
        return e; } });
    }
    expect(hung).toBeGreaterThan(40);
  });
  it('finds less with hasty hands, and leaves the rest for a second try', () => {
    const g = (skill: number) => { const x = newGame({ scenario: 'invoice', side: 'attacker', difficulty: 'guided', seed: 1 }); for (const id of ['mail:fin-03']) x.play(id, { skill: 0.9 }); const known = () => Object.values(x.view().hosts).filter((h) => h.known).length, before = known(); x.play('look:fin-03', { skill }); return { found: known() - before, again: x.moves().some((m) => m.id === 'look:fin-03') }; };
    const poor = g(0.1), good = g(0.5); expect(good.again).toBe(false); expect(poor.again).toBe(true); expect(poor.found).toBeGreaterThan(0); expect(poor.found).toBeLessThan(good.found / 2);
  });
  it('gives advice in the words of the map', () => {
    for (const s of SCENARIOS) for (const side of SIDES) guided(s.id, side, 2, 0.5, true, ({ was }) => { expect(was.hint!.text).not.toMatch(/admin door|front gate|remote access gateway|file gateway|order database/); });
  });
  it('lists the doors worth opening first, and few that look the same', () => {
    for (const s of SCENARIOS) for (let seed = 0; seed < 4; seed++) { const g = newGame({ scenario: s.id, side: 'attacker', difficulty: 'guided', seed }); playAttack({ ...g, play: (id) => { const go = g.moves().filter((m) => m.id.startsWith('go:')), open = go.findIndex((m) => m.locked); expect(go.filter((m) => /^[a-z]{3}-\d\d$/.test(m.to!) && !/^(itd|exe)/.test(m.to!) && !m.locked).length).toBeLessThanOrEqual(4); if (open >= 0) expect(go.slice(open).every((m) => m.locked || m.to === 'vpn'), go.map((m) => `${m.label}${m.locked ? ' (locked)' : ''}`).join(' | ')).toBe(true); return g.play(id); } }); }

  });
});

describe('the end of the day', () => {
  it('says why it is over and what is still open', () => {
    let beats = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: s.id, side: 'defender', difficulty: seed % 2 ? 'guided' : 'standard', seed }); playDefense(g); const v = g.view(), last = g.history().at(-1)!; if (v.ending!.winner !== 'defender') continue;
      const open = v.alerts.filter((a) => a.state === 'new').length, off = Object.values(v.hosts).filter((h) => h.status === 'isolated').length; beats++;
      expect(last.seen).toBe(true); expect(last.title, s.id).toMatch(/pack up|experts arrive|take what they can/);
      if (open) expect(last.detail).toMatch(/alerts? (are|is) still unanswered/); if (off) expect(last.detail).toMatch(/rebuilt/); if (!open && !off) expect(last.detail).toContain('Nothing is left open');
    }
    expect(beats).toBeGreaterThan(20);
  });
});

describe('rooms after a theft', () => {
  it('show what is gone', () => {
    let spare = 0, files = 0;
    for (const id of ['cold-port', 'unlocked-window', 'help-desk-call'] as const) for (let seed = 0; seed < 6; seed++) {
      const g = newGame({ scenario: id, side: 'attacker', difficulty: 'guided', seed }); playAttack(g); const names = (h: string) => insideOf(h, g.view().rooms![h]).floors.flatMap((f) => f.items), done = g.history().map((e) => e.title);
      if (done.includes('The spare copy is gone')) { spare++; const v = names('historian').find((x) => x.kind === 'vault')!; expect(v.state).toBe('empty'); expect(v.prize).toBeFalsy(); }
      if (done.some((t) => /copy the payslips|take everything/.test(t))) { files++; expect(names('partner').some((x) => x.state === 'taken')).toBe(true); }
      if (id === 'help-desk-call' && done.includes('The customer list is packed')) expect([...names('data'), ...names('erp-db')].some((x) => x.state === 'taken')).toBe(true);
    }
    expect(spare).toBeGreaterThan(0); expect(files).toBeGreaterThan(0);
  });
  it('do not talk about cutting off what is cut off', () => { const g = newGame({ scenario: 'invoice', side: 'defender', difficulty: 'guided', seed: 1 }); g.play('open-doors'); g.play('isolate:hr-app'); expect(g.view().hosts['hr-app'].facts.some((f) => f.label === 'If you cut it off')).toBe(false); });
  it('say who a person is when the text does', () => { const p = insideOf('itd-02').floors.flatMap((f) => f.items).find((x) => x.kind === 'person')!; expect(p.figure).toBe('he'); expect(insideOf('crane').floors.flatMap((f) => f.items).find((x) => x.name.startsWith('Jory'))!.figure).toBeUndefined(); });
});
