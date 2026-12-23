import { describe, expect, it } from 'vitest';
import { hostIndex, LiveCity, type LiveStatus } from '../src/city/playback';
import { route } from '../src/city/layout';
import { caseById, lessonById, LESSONS } from '../src/content';
import { PLAIN_IDS } from '../src/content/names';
import { createGame } from '../src/game';
import { LESSON_IDS } from '../src/game/lessons';
import { SCENARIOS } from '../src/game/scenarios';
import type { Side } from '../src/game/types';
import { HOSTS } from '../src/sim/world';

const FIELD: Partial<Record<LiveStatus, 'infected' | 'dark' | 'damaged' | 'isolated' | 'suspicious'>> = { compromised: 'infected', encrypted: 'dark', damaged: 'damaged', isolated: 'isolated', suspicious: 'suspicious' };

describe('the city during play', () => {
  it('always settles on exactly what the player knows', () => {
    for (const s of SCENARIOS) for (const side of ['attacker', 'defender'] as Side[]) {
      const game = createGame({ scenario: s.id, side, difficulty: 'guided', seed: 3 }), city = new LiveCity();
      const status = (i: number) => { const v = game.view().hosts[HOSTS[i].id]; return { status: v.status, known: v.known }; };
      city.reset(status);
      for (let n = 0; n < 40 && game.view().phase !== 'over'; n++) {
        const hint = game.view().hint?.move, move = game.moves().find((m) => m.id === hint && !m.locked);
        city.push((move ? game.play(move.id) : game.advance(5)).filter((e) => e.seen), status);
        for (let k = 0; k < 2000 && city.busy; k++) city.step(0.1);
        let look = city.step(0.1); for (let k = 0; k < 110; k++) look = city.step(0.1);
        HOSTS.forEach((h, i) => {
          const want = status(i), key = FIELD[want.status];
          for (const f of Object.values(FIELD)) expect(look.hosts[i][f] > 0.5, `${s.id} ${side} ${h.id} ${f}`).toBe(f === key);
          expect(look.hosts[i].fog > 0.5).toBe(!want.known);
        });
      }
    }
  }, 60_000);

  it('raises and lowers a held bridge smoothly', () => {
    const city = new LiveCity(); city.held.add('office-core');
    let last = 0; for (let k = 0; k < 40; k++) { const v = city.step(0.05).lift['office-core']; expect(v).toBeGreaterThanOrEqual(last); expect(v - last).toBeLessThan(0.08); last = v; }
    expect(last).toBe(1); city.held.clear(); for (let k = 0; k < 40; k++) last = city.step(0.05).lift['office-core']; expect(last).toBe(0);
  });
});

describe('game and lessons', () => {
  it('has a plain name for every technique', () => { for (const l of LESSONS) if (l.kind === 'technique') expect(PLAIN_IDS, l.id).toContain(l.id); });
  it('has a lesson behind every link', () => {
    for (const id of LESSON_IDS) expect(lessonById.has(id), id).toBe(true);
    for (const s of SCENARIOS) { expect(caseById.has(s.realCase), s.realCase).toBe(true); expect(HOSTS.some((h) => h.id === s.entry)).toBe(true); }
  });
  it('can draw a path from outside to every machine', () => { for (const h of HOSTS) { expect(route('internet', h.id).length).toBeGreaterThan(0); expect(hostIndex(h.id)).toBeGreaterThanOrEqual(0); } });
});
