import { describe, expect, it } from 'vitest';
import { newGame } from '../src/game/game';
import { SCENARIOS } from '../src/game/scenarios';
import { summary } from '../src/tools/blue/evidence';
import type { Difficulty, Game, ScenarioId } from '../src/game/types';
import type { ToolJob } from '../src/tools/types';

/** Below ordinary work the tool says that nothing is proven. The game must not know better in the next breath. */
const open = (scenario: ScenarioId, seed: number, difficulty: Difficulty = 'guided') => { const g = newGame({ scenario, side: 'defender', difficulty, seed }); g.play('open-doors'); return g; };
const news = (g: Game) => g.view().alerts.filter((a) => a.state === 'new');
const wait = (g: Game) => { for (let n = 0; n < 300 && g.view().phase === 'live' && !news(g).length; n++) g.advance(5); return news(g)[0]; };
const HELP = 'A colleague looks with you', PLAIN = /[\u2013\u2014;!]|undefined|\{|\bthe the\b| {2}|\.\./;

describe('hasty looking', () => {
  it('leaves every question open, in the same words as the tool', () => {
    let seen = 0;
    for (const s of SCENARIOS) for (const difficulty of ['guided', 'expert'] as Difficulty[]) for (let seed = 0; seed < 6; seed++) for (const skill of [0, 0.3, 0.49]) {
      const g = open(s.id, seed, difficulty), a = wait(g); if (!a) continue;
      const jobs = g.moves().filter((m) => m.group === 'investigate' && !m.locked), m = jobs.find((x) => x.id === `check:${a.id}`)!, ev = g.evidence(m.id)!;
      const tool = summary({ move: m, evidence: ev } as ToolJob, skill)!, e = g.play(m.id, { skill })[0]; seen++;
      expect(e.title, s.id).toMatch(/^You are not sure yet about /); expect(tool.title).toBe('Not sure yet'); expect(e.detail.startsWith(tool.lines[0].text)).toBe(true);
      expect(`${e.title} ${e.detail}`).not.toMatch(PLAIN); expect(`${e.title} ${e.detail}`).not.toMatch(/Someone else controls|harmless|false alarm/i);
      const now = g.view().alerts.find((x) => x.id === a.id)!; if (g.view().phase !== 'live' || g.view().hosts[a.host].status === 'encrypted') continue;
      expect(now.state).toBe('new'); expect(now.finding).toBeUndefined();
      const again = g.moves().find((x) => x.id === m.id)!; expect(again.minutes).toBeLessThan(m.minutes);
      expect(again.clues!.filter((c) => c.label === 'You saw')).toHaveLength(1);
    }
    expect(seen).toBeGreaterThan(150);
  });
  it('is true for searching, calling, hunting and reading the list of accounts as well', () => {
    const kinds = new Set<string>();
    for (const s of SCENARIOS) for (let seed = 0; seed < 3; seed++) { const first = open(s.id, seed); wait(first);
      for (const m of first.moves().filter((x) => x.group === 'investigate' && !x.locked)) {
        const g = open(s.id, seed); wait(g); const ev = g.evidence(m.id); if (!ev) continue;
        const e = g.play(m.id, { skill: 0.2 })[0]; kinds.add(m.id.split(':')[0]);
        expect(e.title, m.id).toMatch(/^You are not sure yet about /); expect(`${e.title} ${e.detail}`, m.id).not.toMatch(PLAIN);
        expect(e.detail, m.id).not.toMatch(/Someone else|somebody else/i); if (m.id.startsWith('look')) expect(g.view().hosts[m.to!].facts.some((f) => f.label.startsWith('Checked at'))).toBe(false);
      } }
    for (const k of ['check', 'look', 'call', 'hunt', 'review-accounts']) expect([...kinds]).toContain(k);
  }, 150_000);
  it('does not end in a dead end: a colleague helps after a few tries', () => {
    for (const [difficulty, tries] of [['guided', 2], ['expert', 3]] as [Difficulty, number][]) for (let seed = 0; seed < 8; seed++) {
      const g = open('invoice', seed, difficulty), a = wait(g);
      for (let n = 1; n <= tries; n++) {
        if (!g.moves().some((m) => m.id === `check:${a.id}`)) break;
        const e = g.play(`check:${a.id}`, { skill: 0.1 }); if (g.view().phase !== 'live' || !g.view().alerts.some((x) => x.id === a.id)) break;
        const helped = e.some((x) => x.title === HELP); if (n < tries) expect(helped).toBe(false);
        if (helped) expect(g.view().alerts.find((x) => x.id === a.id)!.state).not.toBe('new');
      }
    }
  });
  it('changes nothing for ordinary work', () => {
    for (const s of SCENARIOS) { const g = open(s.id, 1), a = wait(g), says = g.evidence(`check:${a.id}`)!.says!, e = g.play(`check:${a.id}`, { skill: 0.5 })[0]; expect(e.detail).toBe(says); expect(g.view().alerts.find((x) => x.id === a.id)!.state).not.toBe('new'); }
  });
  it('is remembered in the hint, the news and the ending', () => {
    let hints = 0, news_ = 0, ends = 0;
    for (const s of SCENARIOS) for (let seed = 0; seed < 8; seed++) {
      const g = open(s.id, seed); let once: string | undefined;
      for (let n = 0; n < 400 && g.view().phase === 'live'; n++) {
        const a = news(g).find((x) => x.id !== once); if (once || !a) { g.advance(5); continue; }
        g.play(`check:${a.id}`, { skill: 0.2 }); once = a.id; const v = g.view();
        if (v.news?.some((x) => x.title === 'The question is still open')) news_++; if (v.hint?.move === `check:${a.id}`) { hints++; expect(v.hint.text).toMatch(/not sure about/); }
      }
      for (const t of g.view().ending!.turningPoints) { if (/stayed a question/.test(t.title)) ends++; expect(t.title + t.lesson).not.toMatch(PLAIN); }
    }
    expect(hints).toBeGreaterThan(5); expect(news_).toBeGreaterThan(20); expect(ends).toBeGreaterThan(5);
  });
});
