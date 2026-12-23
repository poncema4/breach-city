import { describe, expect, it } from 'vitest';
import { loginAccepted, networkAllows, PATIENT_ZERO, simulate } from '../src/sim/engine';
import type { DefenseId, HostStatus } from '../src/sim/types';
import { HOSTS, HOST_BY_ID } from '../src/sim/world';

const ALL: DefenseId[] = ['least-privilege', 'segmentation', 'edr', 'mfa', 'immutable-backups'];
const subsets = Array.from({ length: 1 << ALL.length }, (_, bits) => ALL.filter((_, i) => bits & (1 << i)));
const count = (final: Record<string, HostStatus>, s: HostStatus) => Object.values(final).filter((x) => x === s).length;

describe('attack engine', () => {
  it('takes every domain-joined machine and the backups when nothing is defended', () => {
    const r = simulate([]);
    expect(count(r.final, 'encrypted')).toBe(HOSTS.filter((h) => h.domainJoined).length);
    expect(r.recoverable).toBe(false);
    expect(r.dataStolen).toBe(true);
    for (const h of HOSTS.filter((x) => x.segment === 'edge' || x.segment === 'cloud')) expect(r.final[h.id]).toBe('healthy');
  });

  it('least privilege holds it to one laptop and one shared folder', () => {
    const r = simulate(['least-privilege']);
    expect(count(r.final, 'encrypted')).toBe(1);
    expect(r.final.files).toBe('damaged');
    expect(r.recoverable).toBe(true);
  });

  it('segmentation stops laptop hopping and the bridge crossing', () => {
    const r = simulate(['segmentation']);
    expect(r.events.filter((e) => e.outcome === 'blocked').map((e) => e.by)).toEqual(['segmentation', 'segmentation']);
    expect(count(r.final, 'encrypted')).toBe(1);
  });

  it('MFA protects the servers but not the laptops', () => {
    const r = simulate(['mfa']);
    expect(count(r.final, 'encrypted')).toBe(5);
    expect(r.final.jump).toBe('healthy');
    expect(r.final.dc).toBe('healthy');
  });

  it('endpoint detection isolates the machines before anything is encrypted', () => {
    const r = simulate(['edr']);
    expect(count(r.final, 'encrypted')).toBe(0);
    expect(count(r.final, 'isolated')).toBe(5);
    expect(r.events.at(-1)!.outcome).toBe('defender');
  });

  it('locked backups do not stop the attack, they make it survivable', () => {
    const r = simulate(['immutable-backups']);
    expect(r.final.dc).toBe('encrypted');
    expect(r.final.backup).toBe('healthy');
    expect(r.recoverable).toBe(true);
  });

  it('gives the same answer every time', () => {
    for (const s of subsets) expect(simulate(s)).toEqual(simulate(s));
  });

  it('adding a defense never makes the outcome worse', () => {
    const lost = (s: DefenseId[]) => { const f = simulate(s).final; return count(f, 'encrypted') + count(f, 'damaged'); };
    for (const s of subsets) for (const d of ALL) if (!s.includes(d)) expect(lost([...s, d])).toBeLessThanOrEqual(lost(s));
  });

  it('keeps every event well formed in all 32 combinations', () => {
    for (const s of subsets) {
      const { events } = simulate(s);
      events.forEach((e, i) => {
        expect(e.index).toBe(i);
        if (i) expect(e.at).toBeGreaterThanOrEqual(events[i - 1].at);
        for (const id of [e.from, e.to]) if (id && id !== 'internet') expect(HOST_BY_ID.has(id)).toBe(true);
        if (e.by) expect(s).toContain(e.by);
        if (e.outcome === 'blocked') { expect(e.by).toBeDefined(); expect(e.effects).toEqual([]); }
        if (e.technique) expect(e.technique.id).toMatch(/^T\d{4}(\.\d{3})?$/);
      });
    }
  });

  it('still lets people work when segmentation is on', () => {
    const seg = new Set<DefenseId>(['segmentation']);
    expect(networkAllows(PATIENT_ZERO, 'files', 'file-share', seg)).toBe(true);
    expect(networkAllows(PATIENT_ZERO, 'proxy', 'web', seg)).toBe(true);
    expect(networkAllows('itd-02', 'jump', 'rdp', seg)).toBe(true);
    expect(networkAllows('sal-01', 'jump', 'rdp', seg)).toBe(false);
    expect(loginAccepted('dc', 'helpdesk', new Set())).toBe(false);
  });
});
