import { Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Inside, ItemKind } from '../src/content/types';
import { createInterior, type LiveInside } from '../src/city/interior';
import { Builder, K, paint } from '../src/city/interior/geo';
import { BACK, fit, FRONT, IN_BACK, IN_L, IN_R, layout, LIFT, MAX_WIDER, OPEN_Z, SIZE, STOREY, stage } from '../src/city/interior/plan';

const KINDS: ItemKind[] = ['door', 'person', 'key', 'files', 'program', 'screen', 'vault', 'mail', 'robot', 'camera', 'pipe'];
const sample = (floors: number, items: number, seed = 0): Inside => ({
  host: `test-${floors}-${items}-${seed}`,
  floors: Array.from({ length: floors }, (_, f) => ({ name: `Floor ${f}`, about: '', items: Array.from({ length: items }, (_, i) => ({ kind: KINDS[(f * 5 + i * 3 + seed) % KINDS.length], name: `${f}.${i}`, about: '', prize: (f + i) % 4 === 0 })) })),
});
const CASES = [3, 4].flatMap((f) => [3, 4, 5].flatMap((n) => Array.from({ length: 11 }, (_, s) => sample(f, n, s))));
const lot = { x: 20, y: 0, z: -7, width: 9.4, depth: 9.4, height: 18, status: 'healthy' as const };

describe('interior layout', () => {
  it('keeps items apart, clear of the lift and inside the walls', () => {
    for (const c of CASES) {
      const slots = layout(c);
      for (const s of slots) {
        expect(s.x - s.hx).toBeGreaterThan(LIFT.x + LIFT.half); expect(s.x - s.hx).toBeGreaterThan(IN_L); expect(s.x + s.hx).toBeLessThan(IN_R);
        expect(s.z - s.hz).toBeGreaterThan(IN_BACK); expect(s.z + s.hz).toBeLessThan(OPEN_Z); expect(s.h).toBeLessThan(STOREY);
        for (const q of slots) if (q !== s && q.floor === s.floor) expect(Math.abs(q.x - s.x)).toBeGreaterThanOrEqual(q.hx + s.hx);
      }
    }
  });
  it('fits the lot, at most 1.35 times wider', () => {
    for (const [w, d] of [[9.4, 9.4], [12.4, 12.4], [16.4, 16.4], [10.4, 8], [8, 14]]) for (const n of [3, 4]) { const f = fit(w, d, n); expect(f.width).toBeLessThanOrEqual(w * MAX_WIDER); expect(f.depth).toBeLessThanOrEqual(d * MAX_WIDER); expect(f.scale).toBeGreaterThan(0.4); }
  });
});

describe('interior models', () => {
  it('faces every surface outward', () => {
    const shapes: Record<string, (b: Builder) => void> = {
      box: (b) => b.box(1, 2, 3, 1, 1, 1, P, 0.1), lathe: (b) => b.cyl(0, 0, 0, 1, 0.6, 2, P), ball: (b) => b.ball(1, 1, 1, 1, 2, 1, P), rod: (b) => b.rod([0, 0, 0], [1, 2, 3], 0.2, P), tube: (b) => b.tube([[0, 0, 0], [0, 2, 0], [2, 2, 0], [2, 2, 2]], 0.07, P),
      plate: (b) => b.plate(0, 0, 0, [[-1, -1], [1, -1], [1, 1], [-1, 1]], 0.4, P), torus: (b) => b.torus(0, 0, 0, 1, 0.2, P), card: (b) => b.card(0, 0, 0, 1, 1, P),
    }, P = paint('#ffffff', K.Matte), a = new Vector3(), c = new Vector3(), d = new Vector3(), n = new Vector3();
    for (const [name, make] of Object.entries(shapes)) {
      const b = new Builder([]); make(b); const g = b.geometry(), p = g.getAttribute('position'), q = g.getAttribute('normal'), ix = g.index!; let wrong = 0;
      for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); c.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); d.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); c.cross(d); if (c.length() < 1e-6) continue; n.fromBufferAttribute(q, ix.getX(i)); if (c.dot(n) < 0) wrong++; }
      expect(wrong, name).toBe(0);
    }
  });
  it('keeps every model inside its box, whatever moves', () => {
    const it1 = createInterior({ quality: 'low' }), slack = 0.13;
    for (const kind of KINDS) for (let seed = 0; seed < 3; seed++) {
      it1.open({ ...lot, x: 0, z: 0, inside: { host: `box-${kind}-${seed}`, floors: [{ name: '', about: '', items: [{ kind, name: '', about: '' }, { kind, name: '', about: '' }, { kind, name: '', about: '' }] }] } });
      for (const time of [0, 2.3, 7.9, 31]) { it1.update(1, time, 0); for (const r of it1.extents()) { const s = r.slot, tag = `${kind} ${s.variant} at ${time}`; expect(r.box.min.x, tag).toBeGreaterThan(s.x - SIZE[kind][s.variant].w / 2 - slack); expect(r.box.max.x, tag).toBeLessThan(s.x + SIZE[kind][s.variant].w / 2 + slack); expect(r.box.min.z, tag).toBeGreaterThan(s.z - s.hz - slack); expect(r.box.max.z, tag).toBeLessThan(s.z + s.hz + slack); expect(r.box.max.y, tag).toBeLessThan(s.y + s.h + slack); } }
    }
    it1.dispose();
  });
  it('stays under the triangle budget', () => { const i = createInterior({ quality: 'high' }); for (const c of CASES.slice(-11)) { i.open({ ...lot, inside: c }); expect(i.stats().triangles).toBeLessThan(80000); } i.dispose(); });
});

describe('interior anchors and picking', () => {
  it('puts each anchor over its item, and a ray at the anchor finds that item', () => {
    const i = createInterior({ quality: 'low' });
    for (const c of CASES.filter((_, k) => k % 5 === 0)) {
      i.open({ ...lot, inside: c }); i.update(1, 3, 0); const slots = layout(c), k = fit(lot.width, lot.depth, c.floors.length).scale;
      for (const s of slots) {
        const a = i.anchor(s.floor, s.item); expect(a.x).toBeCloseTo(lot.x + s.x * k, 4); expect(a.y).toBeGreaterThan(s.y * k); expect(a.y).toBeLessThan((s.y + s.h) * k + 0.001); expect(Math.abs(a.z - lot.z - s.z * k)).toBeLessThanOrEqual(s.hz * k);
        expect(i.pick(new Raycaster(new Vector3(a.x, a.y, lot.z + 40), new Vector3(0, 0, -1)))).toEqual({ floor: s.floor, item: s.item });
      }
      const box = i.bounds(); expect(box.max.x - box.min.x).toBeLessThanOrEqual(lot.width * MAX_WIDER + 1e-6); expect(box.max.z - box.min.z).toBeLessThanOrEqual((FRONT - BACK) * k + 1e-6);
    }
    i.dispose();
  });
  it('does not pick while closed', () => { const i = createInterior({ quality: 'low' }), ray = new Raycaster(new Vector3(20, 3, 40), new Vector3(0, 0, -1)); expect(i.pick(ray)).toBeNull(); i.open({ ...lot, inside: sample(3, 3) }); i.update(0.4, 0, 0); expect(i.pick(ray)).toBeNull(); i.dispose(); });
});

describe('interior states', () => {
  const STATES = ['mystery', 'taken', 'empty', 'locked', 'on', 'off'] as const;
  const live = (state?: (typeof STATES)[number], n = 3): LiveInside => { const base = sample(4, n, 2); return { host: 'states', floors: base.floors.map((f) => ({ ...f, items: f.items.map((x) => ({ ...x, ...(state ? { state } : {}) })) })) }; };
  it('gives nothing away under the dust sheet', () => { // the same shape whatever is below
    const i = createInterior({ quality: 'low' }), sizes = new Set<string>(); i.open({ ...lot, inside: live('mystery') }); i.update(1, 0, 0); for (const e of i.extents()) sizes.add(e.box.getSize(new Vector3()).toArray().map((v) => v.toFixed(1)).join()); expect(sizes.size).toBe(1); i.dispose();
  });
  it('keeps every thing in place, pickable and labelled in every state', () => {
    for (const quality of ['low', 'high'] as const) { const i = createInterior({ quality }); i.open({ ...lot, inside: live() }); i.update(1, 2, 0); const at = live().floors.flatMap((f, a) => f.items.map((_, b) => i.anchor(a, b)));
      for (const s of STATES) { i.change(live(s)); i.update(1, 3, 2); let n = 0; live().floors.forEach((f, a) => f.items.forEach((_, b) => { const p = i.anchor(a, b); expect(p.x).toBeCloseTo(at[n++].x, 5); expect(i.pick(new Raycaster(new Vector3(p.x, p.y, lot.z + 40), new Vector3(0, 0, -1)))).toEqual({ floor: a, item: b }); })); expect(i.stats().triangles).toBeLessThan(100000); } i.dispose(); }
  });
  it('does not move the furniture when a login turns into an empty hook', () => {
    const i = createInterior({ quality: 'low' }), a = sample(3, 4, 1) as LiveInside; i.open({ ...lot, inside: a }); i.update(1, 1, 0); const before = i.extents().map((e) => e.slot.x + e.slot.z), next: LiveInside = { ...a, floors: a.floors.map((f, k) => ({ ...f, items: f.items.map((x, n) => (k === 1 && n === 1 ? { kind: 'key' as const, name: '', about: '', state: 'taken' as const } : x)) })) };
    i.change(next); i.update(1, 1, 2); expect(i.extents().map((e) => e.slot.x + e.slot.z)).toEqual(before); i.dispose();
  });
  it('plays each change once, keeps the selection, and ends where a fresh room starts', () => {
    const i = createInterior({ quality: 'low' }); i.open({ ...lot, inside: live('mystery') }); i.update(1, 0, 0); expect(i.change(live()).every((c) => c.effect === 'revealed')).toBe(true); for (let k = 0; k < 90; k++) i.update(1, 5, 1 / 60);
    const played = JSON.stringify(i.extents().map((e) => e.box)); i.open({ ...lot, inside: live() }); i.update(1, 5, 0); expect(JSON.stringify(i.extents().map((e) => e.box))).toBe(played);
    expect(i.change(live('taken')).length).toBe(12); expect(i.change(live('taken'))).toEqual([]); i.dispose();
    const still = createInterior({ quality: 'low', reduced: true }); still.open({ ...lot, inside: live('mystery') }); still.update(1, 0, 0); expect(still.change(live())).toEqual([]); still.dispose();
  });
});

describe('interior animation', () => {
  it('only ever moves forward as progress grows, and finishes', () => {
    const all: [string, (p: number) => number][] = [['shell', stage.shell], ['leaf', stage.leaf], ['lift', stage.lift]]; for (let f = 0; f < 4; f++) { all.push([`slab ${f}`, (p) => stage.slab(p, f)], [`lamp ${f}`, (p) => stage.lamp(p, f)]); for (let k = 0; k < 5; k++) all.push([`item ${f}.${k}`, (p) => stage.item(p, f, k)]); for (let k = 0; k < 3; k++) all.push([`dress ${f}.${k}`, (p) => stage.dress(p, f, k)]); }
    for (const [name, fn] of all) { let last = 0; expect(fn(0), name).toBe(0); for (let p = 0; p <= 1.0001; p += 0.01) { const v = fn(Math.min(1, p)); expect(v, name).toBeGreaterThanOrEqual(last - 1e-9); last = v; } expect(fn(1), name).toBeCloseTo(1, 6); }
    for (let f = 1; f < 4; f++) expect(stage.slab(0.35, f)).toBeLessThanOrEqual(stage.slab(0.35, f - 1));
  });
  it('gives the same pose forward and backward', () => {
    const i = createInterior({ quality: 'low' }); i.open({ ...lot, inside: sample(4, 5) }); const at = (p: number) => { i.update(p, 5, 0); return i.extents().map((e) => e.box.min.toArray().concat(e.box.max.toArray())).flat(); };
    const steps = Array.from({ length: 11 }, (_, k) => k / 10), up = steps.map(at), down = [...steps].reverse().map(at).reverse(); expect(down).toEqual(up); i.dispose();
  });
  it('holds still when less motion is asked for', () => { const i = createInterior({ quality: 'low', reduced: true }); i.open({ ...lot, inside: sample(3, 5) }); i.update(1, 1, 0.016); const a = JSON.stringify(i.extents()); i.update(1, 9, 0.016); expect(JSON.stringify(i.extents())).toBe(a); i.dispose(); });
  it('opens and closes fifty times and leaves nothing behind', () => { const i = createInterior({ quality: 'high' }); for (let k = 0; k < 50; k++) { i.open({ ...lot, inside: CASES[k % CASES.length] }); i.update(1, k, 0.016); i.close(); expect(i.group.children.length).toBe(0); } i.dispose(); }, 30000);
});
