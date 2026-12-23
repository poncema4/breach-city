import { describe, expect, it } from 'vitest';
import { along, BRIDGES, bridgeSpan, ISLANDS, islandHalf, lotOf, route } from '../src/city/layout';
import { LEAD_IN, Playback, hostIndex } from '../src/city/playback';
import { simulate } from '../src/sim/engine';
import { HOSTS } from '../src/sim/world';

describe('city plan', () => {
  it('gives every computer its own lot', () => {
    for (const a of HOSTS) for (const b of HOSTS) {
      if (a.id >= b.id) continue;
      const p = lotOf(a.id), q = lotOf(b.id), gap = (p.size + q.size) / 2;
      if (p.y !== q.y) continue;
      expect(Math.abs(p.cx - q.cx) >= gap || Math.abs(p.cz - q.cz) >= gap, `${a.id} and ${b.id} overlap`).toBe(true);
    }
  });

  it('keeps water between the islands', () => {
    for (const a of ISLANDS) for (const b of ISLANDS) {
      if (a.id >= b.id) continue;
      const p = islandHalf(a), q = islandHalf(b);
      expect(Math.abs(a.cx - b.cx) > p.hx + q.hx + 3 || Math.abs(a.cz - b.cz) > p.hz + q.hz + 3).toBe(true);
    }
  });

  it('runs every bridge straight along one axis with water under it', () => {
    for (const b of BRIDGES) {
      expect(b.ax === b.bx || b.az === b.bz, b.id).toBe(true);
      expect(bridgeSpan(b).length).toBeGreaterThan(4);
    }
  });

  it('connects every computer to every other by road', () => {
    for (const a of HOSTS) for (const b of HOSTS) if (a !== b) expect(route(a.id, b.id).length).toBeGreaterThan(0);
  });

  it('crosses the right bridge from the offices to the servers', () => {
    expect(route('fin-03', 'jump').bridges.map((b) => b.id)).toEqual(['office-core']);
    expect(route('fin-03', 'fin-02').bridges).toEqual([]);
    const r = route('internet', 'mail');
    expect(along(r, r.length)).toMatchObject({ x: r.points.at(-1)!.x, z: r.points.at(-1)!.z });
  });
});

describe('playback', () => {
  it('starts healthy and ends exactly where the simulation ended', () => {
    for (const d of [[], ['mfa'], ['segmentation'], ['edr'], ['least-privilege'], ['immutable-backups']] as const) {
      const result = simulate(d), p = new Playback(result);
      expect(p.at(0).hosts.every((h) => h.infected + h.dark + h.damaged + h.isolated === 0)).toBe(true);
      const end = p.at(p.length).hosts;
      for (const h of HOSTS) {
        const v = end[hostIndex(h.id)], s = result.final[h.id];
        expect(v.dark, h.id).toBe(s === 'encrypted' ? 1 : 0);
        expect(v.isolated, h.id).toBe(s === 'isolated' ? 1 : 0);
        expect(v.damaged, h.id).toBe(s === 'damaged' ? 1 : 0);
      }
    }
  });

  it('lifts the server bridge when segmentation blocks the crossing, and stops short of it', () => {
    const p = new Playback(simulate(['segmentation']));
    const b = p.beats.find((x) => x.lifts)!;
    expect(b.lifts).toBe('office-core');
    expect(b.reach).toBeLessThan(b.path!.bridges[0].start);
    expect(p.at(b.start + b.duration - 0.6).lift['office-core']).toBe(1);
  });


  it('never sends anything across a raised bridge', () => {
    const p = new Playback(simulate(['segmentation']));
    for (let t = 0; t < p.length; t += 0.03) {
      const v = p.at(t), b = p.beats[v.beat], live = v.trails.find((x) => x.beat === v.beat);
      if (!b?.path || !live || t - b.start > b.arrive) continue;
      for (const c of b.path.bridges) if (live.head > c.start && live.head < c.end) expect(v.lift[c.id], `at ${t.toFixed(2)}`).toBeLessThan(0.02);
    }
  });
  it('never runs the clock backwards', () => {
    const p = new Playback(simulate([]));
    let last = -1;
    for (let t = LEAD_IN; t < p.length; t += 0.05) { const m = p.at(t).minutes; expect(m).toBeGreaterThanOrEqual(last - 1e-9); last = m; }
  });
});
