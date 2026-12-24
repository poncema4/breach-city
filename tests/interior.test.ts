import { readdirSync, readFileSync } from 'node:fs';
import { PerspectiveCamera, Raycaster, Vector3, type BufferAttribute, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBuildings, type Buildings } from '../src/city/buildings';
import { createInterior, type Interior, type LiveInside } from '../src/city/interior';
import { Builder, K, paint } from '../src/city/interior/geo';
import { overlaps } from '../src/city/interior/coplanar';
import { FORMS } from '../src/city/interior/forms';
import { lookOf } from '../src/city/interior/looks';
import { formOf } from '../src/city/interior/names';
import { boxPlan, layout, needOf, planOf, SIZE, stage, STOREY, widthFor, type Plan } from '../src/city/interior/plan';
import { apart, block, floating, measure, partsOf, removed, section, without, type Section } from '../src/city/outline';
import { insideOf } from '../src/content';
import type { Inside, ItemKind } from '../src/content/types';
import { HOSTS } from '../src/sim/world';

const KINDS: ItemKind[] = ['door', 'person', 'key', 'files', 'program', 'screen', 'vault', 'mail', 'robot', 'camera', 'pipe'];
const sample = (floors: number, items: number, seed = 0): Inside => ({
  host: `test-${floors}-${items}-${seed}`,
  floors: Array.from({ length: floors }, (_, f) => ({ name: `Floor ${f}`, about: '', items: Array.from({ length: items }, (_, i) => ({ kind: KINDS[(f * 5 + i * 3 + seed) % KINDS.length], name: `${f}.${i}`, about: '', prize: (f + i) % 4 === 0 })) })),
});
const CASES = [3, 4].flatMap((f) => [3, 4, 5].flatMap((n) => Array.from({ length: 11 }, (_, s) => sample(f, n, s))));
const boxed = (inside: LiveInside, w = 12, h = 20, d = 11) => { const need = needOf(inside); return { inside, need, section: section(block(w, h, d), need, inside.floors.length), x: 20, y: 0, z: -7, status: 'healthy' as const }; };
const show = (i: Interior, o: Parameters<Interior['open']>[0], time = 3) => { i.open(o); i.finish(); i.update(1, time, 0); };
const down = (v: Vector3) => new Raycaster(new Vector3(v.x, v.y, v.z + 60), new Vector3(0, 0, -1));

/** Every building of the city as the player sees it, once from the real models and once built from code for slow machines. */
interface Case { id: string; low: boolean; index: number; city: Buildings; inside: Inside; need: number; sec: Section; plan: Plan }
const REAL: Case[] = [];
beforeAll(async () => {
  await MeshoptDecoder.ready; const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map<string, Object3D>();
  for (const f of readdirSync('models').filter((x) => x.endsWith('.glb'))) { const b = readFileSync(`models/${f}`); models.set(f.replace('.glb', ''), (await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '')).scene); }
  for (const low of [false, true]) { const city = createBuildings(low ? new Map() : models); HOSTS.forEach((h, index) => { const inside = insideOf(h.id), need = needOf(inside), sec = section(city.shape(index), need, inside.floors.length); REAL.push({ id: `${h.id}${low ? ' (built from code)' : ''}`, low, index, city, inside, need, sec, plan: planOf(sec, inside.floors.length, need) }); }); }
});
const each = (fn: (c: Case) => void) => { expect(REAL.length).toBe(HOSTS.length * 2); for (const c of REAL) fn(c); };

describe('the outline of a building', () => {
  it('measures a block and fits rooms into it', () => {
    const b = block(12, 20, 10), o = measure(b.pos, b.index, 0, b.count, 0, 0, 0); let full = 0; for (let q = 0; q < o.size * o.size; q++) full += o.solid[q]; expect(full * o.cell * o.cell).toBeGreaterThan(115); expect(full * o.cell * o.cell).toBeLessThan(132); expect(o.top).toBe(20);
    const s = section(b, widthFor(3), 3); expect(s.cells.length).toBeGreaterThanOrEqual(3); for (const c of s.cells) { expect(c.x0).toBeGreaterThan(-6); expect(c.x1).toBeLessThan(6); expect(c.zb).toBeGreaterThan(-5); expect(c.zf).toBeLessThan(5); expect(c.y + c.h).toBeLessThanOrEqual(20); }
  });
  it('gives every host its story floors, wide enough for what stands on them', () => each((c) => {
    expect(c.plan.story, c.id).toBe(c.inside.floors.length); const s = c.plan.rooms.slice(0, c.plan.story); s.forEach((r, f) => { expect(r.story, c.id).toBe(true); expect(r.x1 - r.x0, `${c.id} floor ${f}`).toBeGreaterThan(4.4); expect(r.zf - r.zb, `${c.id} floor ${f}`).toBeGreaterThan(2.6); if (f) expect(r.y, c.id).toBeGreaterThanOrEqual(s[f - 1].y); });
  }));
  it('keeps every room inside the true walls, at every height', () => each((c) => {
    const s = c.city.shape(c.index), o = measure(s.pos, s.index, s.start, s.count, s.cx, s.cy, s.cz), at = (x: number, y: number, z: number) => o.solid[Math.min(o.levels - 1, Math.floor(y / o.step)) * o.size * o.size + Math.floor((z - o.z0) / o.cell) * o.size + Math.floor((x - o.x0) / o.cell)];
    for (const q of c.sec.cells) for (const v of [0.12, 0.5, 0.88]) for (const z of [q.zb + o.cell, (q.zb + q.zf) / 2]) for (const x of [q.x0 + o.cell, (q.x0 + q.x1) / 2, q.x1 - o.cell]) expect(at(x, q.y + q.h * v, z), `${c.id} room at height ${q.y.toFixed(1)}`).toBe(1);
  }));
  it('never lets two rooms overlap', () => each((c) => { c.sec.cells.forEach((a, i) => c.sec.cells.slice(i + 1).forEach((b) => { expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.01 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.01 && Math.min(a.zf, b.zf) - Math.max(a.zb, b.zb) > 0.01, c.id).toBe(false); })); }));
  it('closes the cut without putting a wall or a floor through a room', () => { const wrong = new Set<string>(); each((c) => { for (const r of c.sec.cells) {
    for (const [a0, b0, a1, b1, y, zb, zf] of c.sec.lids) { const x0 = Math.min(a0, a1), x1 = Math.max(b0, b1); if (y > r.y && y < r.y + r.h - 0.2 * c.sec.scale && Math.min(x1, r.x1) - Math.max(x0, r.x0) > 0.03 && Math.min(zf, r.zf) - Math.max(zb, r.zb) > 0.03) wrong.add(`${c.id}: floor at ${y.toFixed(2)} in room ${r.y.toFixed(2)}-${(r.y + r.h).toFixed(2)} z ${zb.toFixed(2)}..${zf.toFixed(2)} room z ${r.zb.toFixed(2)}..${r.zf.toFixed(2)} x ${x0.toFixed(1)}..${x1.toFixed(1)} room ${r.x0.toFixed(1)}..${r.x1.toFixed(1)}`); }
    for (const [a0, b0, a1, b1, lo, hi, z] of c.sec.faces) if (Math.min(hi, r.y + r.h) - Math.max(lo, r.y) > 0.2 && Math.min(Math.max(b0, b1), r.x1) - Math.max(Math.min(a0, a1), r.x0) > 0.25 && z > r.zb + 0.1) wrong.add(`${c.id}: wall z ${z.toFixed(2)} y ${lo.toFixed(2)}-${hi.toFixed(2)} x ${a0.toFixed(1)}..${b0.toFixed(1)} room y ${r.y.toFixed(2)}-${(r.y + r.h).toFixed(2)} x ${r.x0.toFixed(1)}..${r.x1.toFixed(1)} zf ${r.zf.toFixed(2)}`); } }); expect([...wrong]).toEqual([]); });
  it('leaves the things on the forecourt whole or takes them away whole, never a stump', () => { const wrong: string[] = []; let whole = 0, away = 0; each((c) => {
    const s = c.city.shape(c.index), o = measure(s.pos, s.index, s.start, s.count, s.cx, s.cy, s.cz), gone = removed(c.sec, o), zf = c.sec.cut.find(Boolean)!.zf, made = partsOf(s), { parts, of } = made, out = apart(s, made, o, c.sec.cut), tag = new Map<number, number>(); of.forEach((id, t) => tag.set(id, c.sec.pieces?.[t] ?? 0));
    for (const p of parts) { const { box: [x0, x1, y0, y1, z0, z1], id } = p; if (!out(p) || y0 > 0.6 || y1 - y0 < 0.08 || z0 < zf - 0.05 || Math.max(x1 - x0, z1 - z0) > 6) continue; const t = tag.get(id); if (t === 1) { whole++; continue; } if (t === 2) { away++; continue; }
      const q = Math.floor(((z0 + z1) / 2 - o.z0) / o.cell) * o.size + Math.floor(((x0 + x1) / 2 - o.x0) / o.cell); let left = 0; for (let n = 0; n < 40; n++) if (!gone(Math.min(o.levels - 1, Math.floor((y0 + ((y1 - y0) * (n + 0.5)) / 40) / o.step)), q)) left++; if (left && left < 24) wrong.push(`${c.id}: ${Math.round(left * 2.5)}% left of ${(x1 - x0).toFixed(1)} x ${(z1 - z0).toFixed(1)}, ${y0.toFixed(2)} to ${y1.toFixed(2)}, at ${x0.toFixed(1)} ${z0.toFixed(1)}`); } }); expect(wrong).toEqual([]); expect(whole).toBeGreaterThan(20); expect(away).toBeGreaterThan(50); });
  it('leaves nothing hanging in the air: every piece that stays reaches the ground', () => { const wrong: string[] = []; each((c) => { const s = c.city.shape(c.index), look = (...tags: number[]) => { const q = without(s, c.sec.pieces, ...tags); return measure(q.pos, q.index, q.start, q.count, q.cx, q.cy, q.cz, o).solid; }, o = measure(s.pos, s.index, s.start, s.count, s.cx, s.cy, s.cz), house = c.sec.pieces ? look(1, 2) : o.solid, whole = c.sec.pieces ? look(0, 2) : null, cut = removed(c.sec, o), loose = floating(o, (k, n) => { const t = k * o.size * o.size + n; return !whole?.[t] && (!house[t] || cut(k, n)); }); if (loose.length) wrong.push(`${c.id}: ${loose.length} cells from level ${loose[0][0]} of ${o.levels}`); }); expect(wrong).toEqual([]); });
  it('lets no deep front hang over an opening', () => each((c) => { const q = c.city.shape(c.index), o = measure(q.pos, q.index, q.start, q.count, q.cx, q.cy, q.cz), N = o.size * o.size, gone = removed(c.sec, o); for (let k = 1; k < o.levels; k++) { const below = c.sec.cut[k - 1]; if (!below || c.sec.cut[k]) continue; const line = Math.floor((below.zf - o.z0) / o.cell); for (const [a, b] of below.fronts) { const x = Math.floor(((Math.max(a, o.x0) + Math.min(b, -o.x0)) / 2 - o.x0) / o.cell); let j = line; while (j < o.size && o.solid[k * N + j * o.size + x] && !gone(k, j * o.size + x)) j++; expect((j - line) * o.cell, `${c.id} level ${k}`).toBeLessThan(1.6); } } }), 60000);
  it('reads as one group: few quiet floors between two floors of the story', () => {
    each((c) => { if (c.low) return; const levels = [...new Set(c.plan.rooms.map((r) => +r.y.toFixed(2)))].sort((p, q) => p - q), s = c.plan.rooms.slice(0, c.plan.story).map((r) => levels.indexOf(+r.y.toFixed(2)));
      for (let f = 1; f < s.length; f++) { const between = levels.slice(s[f - 1] + 1, s[f]), roomy = between.filter((y) => c.plan.rooms.some((r) => Math.abs(r.y - y) < 0.02 && r.x1 - r.x0 >= c.need && r.zf - r.zb >= 3.29)); expect(roomy.length, c.id).toBeLessThanOrEqual(2); expect(between.length, c.id).toBeLessThanOrEqual(4); } }); // a narrow waist cannot hold a floor of the story
  });
  it('opens the building without moving a single corner of it', () => { const c = REAL[0], p = c.city.mesh.geometry.getAttribute('position') as BufferAttribute, before = p.version, size = c.city.mesh.scale.toArray(); c.city.slice(c.index, c.sec); c.city.curtain.value = 1; expect(p.version).toBe(before); expect(c.city.mesh.scale.toArray()).toEqual(size); c.city.slice(-1, null); c.city.curtain.value = 0; });
});

describe('interior layout', () => {
  it('keeps items apart and inside the walls', () => {
    const check = (inside: Inside, plan: Plan, tag: string) => { const slots = layout(inside, plan); for (const s of slots) { const r = plan.rooms[s.floor]; expect(s.x - s.hx, tag).toBeGreaterThanOrEqual(r.x0); expect(s.x + s.hx, tag).toBeLessThanOrEqual(r.x1); expect(s.z - s.hz, tag).toBeGreaterThan(r.zb); expect(s.z + s.hz, tag).toBeLessThan(r.zf + 0.05); expect(s.h, tag).toBeLessThan(STOREY); for (const q of slots) if (q !== s && q.floor === s.floor) expect(Math.abs(q.x - s.x), tag).toBeGreaterThanOrEqual(q.hx + s.hx - 1e-6); } };
    for (const c of CASES) check(c, boxPlan(c.floors.length), c.host); each((c) => check(c.inside, c.plan, c.id));
  });
  it('gives every host a look of its own', () => { for (const h of HOSTS) expect(lookOf(h.id).rooms.length, h.id).toBeGreaterThan(0); });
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
      const o = { ...boxed({ host: `box-${kind}-${seed}`, floors: [{ name: '', about: '', items: [{ kind, name: '', about: '' }, { kind, name: '', about: '' }, { kind, name: '', about: '' }] }] }), x: 0, z: 0 }; show(it1, o);
      for (const time of [0, 2.3, 7.9, 31]) { it1.update(1, time, 0); for (const r of it1.extents()) { const s = r.slot, z = SIZE[kind][s.variant], tag = `${kind} ${s.variant} at ${time}`; expect(r.box.min.x, tag).toBeGreaterThan(s.x - (z.w / 2) * s.fit - slack); expect(r.box.max.x, tag).toBeLessThan(s.x + (z.w / 2) * s.fit + slack); expect(r.box.min.z, tag).toBeGreaterThan(s.z - s.hz - slack); expect(r.box.max.z, tag).toBeLessThan(s.z + s.hz + slack); expect(r.box.max.y, tag).toBeLessThan(s.y + s.h + slack); } }
    }
    it1.dispose();
  });
  it('gives things the shape of their name, and every shape fits its place', () => {
    expect(formOf('Diary of visitors', 'camera')).toBe('book'); expect(formOf('Wind speed, 31 miles per hour', 'screen')).toBe('wind'); expect(formOf('Jory Bakker, crane driver', 'person')).toBe('cab'); expect(formOf('Alarm list, 212 lines', 'screen')).toBeUndefined();
    const used = new Map<string, { name: string; kind: ItemKind }>(); for (const h of HOSTS) for (const f of insideOf(h.id).floors) for (const x of f.items) { const n = formOf(x.name, x.kind); if (n) used.set(`${n}/${x.kind}`, x); } expect(new Set([...used.keys()].map((k) => k.split('/')[0]))).toEqual(new Set(Object.keys(FORMS)));
    const it2 = createInterior({ quality: 'high' }); for (const [id, x] of used) for (let v = 0; v < 3; v++) { const o = { ...boxed({ host: `form-${v}`, floors: [{ name: '', about: '', items: [x, x, x].map((q) => ({ ...q, about: '' })) }] }), x: 0, z: 0 }; show(it2, o, 2.3 + v); for (const r of it2.extents()) { const s = r.slot, tag = `${id} ${s.variant}`; expect(r.box.min.x, tag).toBeGreaterThan(s.x - s.hx - 0.1); expect(r.box.max.x, tag).toBeLessThan(s.x + s.hx + 0.1); expect(r.box.min.z, tag).toBeGreaterThan(s.z - s.hz - 0.1); expect(r.box.max.z, tag).toBeLessThan(s.z + s.hz + 0.1); expect(r.box.max.y, tag).toBeLessThan(s.y + s.h + 0.12); } } it2.dispose();
  });
  it('knows two faces in one plane when it sees them', () => {
    const quad = (z: number, x: number) => [x, 0, z, x + 1, 0, z, x + 1, 1, z, x, 0, z, x + 1, 1, z, x, 1, z], of = (a: number[], b: number[], paint = [1, 1, 2, 2], decal = [0, 0, 0, 0]) => overlaps({ corners: new Float32Array([...a, ...b]), paint: new Int32Array(paint), decal: new Uint8Array(decal), name: String }).length;
    expect(of(quad(0, 0), quad(0, 0.5))).toBeGreaterThan(0); expect(of(quad(0, 0), quad(0.0008, 0.5))).toBeGreaterThan(0); expect(of(quad(0, 0), quad(0.01, 0.5))).toBe(0); expect(of(quad(0, 0), quad(0, 1.2))).toBe(0); expect(of(quad(0, 0), quad(0, 0.5), [1, 1, 1, 1])).toBe(0); expect(of(quad(0, 0), quad(0, 0.5), [1, 1, 2, 2], [0, 0, 1, 1])).toBe(0);
  });
  it('has no two surfaces fighting for the same depth in any room', () => { const i = createInterior({ quality: 'medium' }), wrong: string[] = []; each((c) => { show(i, { inside: c.inside, section: c.sec, need: c.need, x: 0, y: 0, z: 0, status: 'healthy' }); for (const o of overlaps(i.faces()).slice(0, 4)) wrong.push(`${c.id} ${o}`); }); expect(wrong).toEqual([]); i.dispose(); }, 90000);
  it('has a clear place for an intruder on every floor of the story', () => { const i = createInterior({ quality: 'low' }); each((c) => { show(i, { inside: c.inside, section: c.sec, need: c.need, x: 0, y: 0, z: 0, status: 'compromised' }); const at = i.intruders(); expect(at.length, c.id).toBe(c.plan.story); at.forEach((p, f) => { const r = c.plan.rooms[f], s = c.plan.scale; expect(p.x, c.id).toBeGreaterThan(r.x0 * s); expect(p.x, c.id).toBeLessThan(r.x1 * s); expect(p.z, c.id).toBeLessThan(r.zf * s); }); }); i.dispose(); });
  it('shows the intruder from the resting view, never behind a plant or a cupboard', () => {
    const i = createInterior({ quality: 'medium' }), wrong: string[] = [], u = new Vector3(), v = new Vector3(), h = new Vector3(), q = new Vector3(), o = new Vector3(), d = new Vector3();
    each((c) => { show(i, { inside: c.inside, section: c.sec, need: c.need, x: 0, y: 0, z: 0, status: 'compromised' }); const { corners: g, name } = i.faces(), k = c.plan.scale, at = i.intruders();
      for (const aspect of [1.7, 0.46]) { o.copy(i.rest(aspect).position).divideScalar(k); at.forEach((p, f) => { let free = 0; const by = new Set<string>(); for (const y of [0.7, 1.05, 1.4]) { d.set(p.x / k, c.plan.rooms[f].y + y, p.z / k).sub(o); let hit = '';
        for (let n = 0; n < g.length && !hit; n += 9) { u.set(g[n + 3] - g[n], g[n + 4] - g[n + 1], g[n + 5] - g[n + 2]); v.set(g[n + 6] - g[n], g[n + 7] - g[n + 1], g[n + 8] - g[n + 2]); h.crossVectors(d, v); const a = u.dot(h); if (Math.abs(a) < 1e-9) continue; q.set(o.x - g[n], o.y - g[n + 1], o.z - g[n + 2]); const s = q.dot(h) / a; if (s < 0 || s > 1) continue; q.cross(u); const t = d.dot(q) / a; if (t < 0 || s + t > 1) continue; const l = v.dot(q) / a; if (l > 0 && l < 1 - 0.55 / d.length()) hit = name(n / 9); }
        if (hit) by.add(hit); else free++; } if (free < 2) wrong.push(`${c.id} floor ${f} at ${aspect}: ${[...by].join(', ')}`); }); } });
    expect(wrong).toEqual([]); i.dispose();
  }, 90000);
  it('builds all hosts with nothing in the way, inside the building, under the triangle budget, and every thing can be clicked', () => {
    const rigs = { high: createInterior({ quality: 'high' }), low: createInterior({ quality: 'low' }) }, wrong: string[] = [];
    each((c) => {
      const i = rigs[c.low ? 'low' : 'high'], s = c.city.shape(c.index); show(i, { inside: c.inside, section: c.sec, need: c.need, x: s.cx, y: s.cy, z: s.cz, status: 'healthy' });
      const t = i.stats().triangles; if (t > (c.low ? 78000 : 115000)) wrong.push(`${c.id}: ${t} triangles`); i.clashes().slice(0, 3).forEach((w) => wrong.push(`${c.id}: ${w}`));
      c.inside.floors.forEach((f, a) => f.items.forEach((_, b) => { const got = i.pick(down(i.middle(a, b))); if (got?.floor !== a || got.item !== b) wrong.push(`${c.id}: ${a}.${b} cannot be clicked`); }));
      const b = i.bounds(); let x0 = Infinity, x1 = -Infinity; for (let q = s.start; q < s.start + s.count; q++) { const x = s.pos[s.index[q] * 3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if (b.min.x < x0 - 0.05 || b.max.x > x1 + 0.05 || b.max.y > s.cy + c.sec.top + 0.05) wrong.push(`${c.id}: rooms reach out of the building`);
    });
    expect(wrong).toEqual([]); rigs.high.dispose(); rigs.low.dispose();
  });
});

describe('interior cameras', () => {
  const see = (shot: { position: Vector3; target: Vector3 }, aspect: number) => { const cam = new PerspectiveCamera(32, aspect, 0.1, 900); cam.position.copy(shot.position); cam.lookAt(shot.target); cam.updateMatrixWorld(); return (v: Vector3) => v.clone().project(cam); };
  it('shows the whole building first, then every floor of the story, on a desktop and on a phone', () => {
    const i = createInterior({ quality: 'low', fov: 32 });
    each((c) => { if (c.low) return; const s = c.city.shape(c.index); i.open({ inside: c.inside, section: c.sec, need: c.need, x: s.cx, y: s.cy, z: s.cz, status: 'healthy' });
      for (const aspect of [1.7, 0.92, 0.46]) { const all = see(i.camera(aspect), aspect), rest = see(i.rest(aspect), aspect); for (const y of [0.3, c.sec.top - 0.3]) expect(Math.abs(all(new Vector3(s.cx, s.cy + y, s.cz)).y), `${c.id} whole at ${aspect}`).toBeLessThan(1); c.inside.floors.forEach((f, a) => f.items.forEach((_, b) => { const p = rest(i.middle(a, b)); expect(Math.max(Math.abs(p.x), Math.abs(p.y)), `${c.id} ${a}.${b} at ${aspect}`).toBeLessThan(1); })); } });
    i.dispose();
  });
});

describe('interior anchors and picking', () => {
  it('puts each anchor over its item, and a ray at the anchor finds that item', () => {
    const i = createInterior({ quality: 'low' });
    for (const c of CASES.filter((_, k) => k % 5 === 0)) { const o = boxed(c), k = o.section.scale; show(i, o); for (const s of layout(c, i.plan()!)) { const a = i.anchor(s.floor, s.item); expect(a.x).toBeCloseTo(o.x + s.x * k, 4); expect(a.y).toBeGreaterThan(s.y * k); expect(a.y).toBeLessThan((s.y + s.h) * k + 0.001); expect(Math.abs(a.z - o.z - s.z * k)).toBeLessThanOrEqual(s.hz * k + 1e-6); expect(i.pick(down(a))).toEqual({ floor: s.floor, item: s.item }); } }
    i.dispose();
  });
  it('does not pick while closed or half open', () => { const i = createInterior({ quality: 'low' }), o = boxed(sample(3, 3)); expect(i.pick(down(new Vector3(20, 3, 0)))).toBeNull(); i.open(o); expect(i.pick(down(i.middle(0, 0)))).toBeNull(); i.finish(); i.update(0.4, 0, 0); expect(i.pick(down(i.middle(0, 0)))).toBeNull(); i.update(1, 0, 0); expect(i.pick(down(i.middle(0, 0)))).toEqual({ floor: 0, item: 0 }); i.dispose(); });
});

describe('interior states', () => {
  const STATES = ['mystery', 'taken', 'empty', 'locked', 'on', 'off'] as const;
  const live = (state?: (typeof STATES)[number], n = 3): LiveInside => { const base = sample(4, n, 2); return { host: 'states', floors: base.floors.map((f) => ({ ...f, items: f.items.map((x) => ({ ...x, ...(state ? { state } : {}) })) })) }; };
  const change = (i: Interior, to: LiveInside) => { const c = i.change(to); i.finish(); return c; };
  it('gives nothing away under the dust sheet', () => { // the same shape whatever is below
    const i = createInterior({ quality: 'low' }), sizes = new Set<string>(); show(i, boxed(live('mystery')), 0); for (const e of i.extents()) sizes.add(e.box.getSize(new Vector3()).divideScalar(e.slot.fit).toArray().map((v) => v.toFixed(1)).join()); expect(sizes.size).toBe(1); i.dispose();
  });
  it('keeps every thing in place, pickable and labelled in every state', () => {
    for (const quality of ['low', 'high'] as const) { const i = createInterior({ quality }); show(i, boxed(live()), 2); const at = live().floors.flatMap((f, a) => f.items.map((_, b) => i.anchor(a, b)));
      for (const s of STATES) { change(i, live(s)); i.update(1, 3, 2); let n = 0; live().floors.forEach((f, a) => f.items.forEach((_, b) => { const p = i.anchor(a, b); expect(p.x).toBeCloseTo(at[n++].x, 5); expect(i.pick(down(p))).toEqual({ floor: a, item: b }); })); expect(i.stats().triangles).toBeLessThan(112000); } i.dispose(); }
  });
  it('keeps the old room on show until the changed one is ready', () => { const i = createInterior({ quality: 'low' }); show(i, boxed(live())); i.change(live('taken')); expect(i.ready).toBe(true); expect(i.group.children.length).toBeGreaterThan(0); i.dispose(); });
  it('does not move the furniture when a login turns into an empty hook', () => {
    const i = createInterior({ quality: 'low' }), a = sample(3, 4, 1) as LiveInside; show(i, boxed(a), 1); const before = i.extents().map((e) => e.slot.x + e.slot.z), next: LiveInside = { ...a, floors: a.floors.map((f, k) => ({ ...f, items: f.items.map((x, n) => (k === 1 && n === 1 ? { kind: 'key' as const, name: '', about: '', state: 'taken' as const } : x)) })) };
    change(i, next); i.update(1, 1, 2); expect(i.extents().map((e) => e.slot.x + e.slot.z)).toEqual(before); i.dispose();
  });
  it('plays each change once, and ends where a fresh room starts', () => {
    const i = createInterior({ quality: 'low' }); show(i, boxed(live('mystery')), 0); expect(change(i, live()).every((c) => c.effect === 'revealed')).toBe(true); for (let k = 0; k < 90; k++) i.update(1, 5, 1 / 60);
    const played = JSON.stringify(i.extents().map((e) => e.box)); show(i, boxed(live()), 5); expect(JSON.stringify(i.extents().map((e) => e.box))).toBe(played);
    expect(change(i, live('taken')).length).toBe(12); expect(change(i, live('taken'))).toEqual([]); i.dispose();
    const still = createInterior({ quality: 'low', reduced: true }); show(still, boxed(live('mystery')), 0); expect(change(still, live())).toEqual([]); still.dispose();
  });
  it('goes through every trouble and back without a broken number', () => {
    const i = createInterior({ quality: 'low' }); show(i, boxed(live()));
    for (const s of ['compromised', 'encrypted', 'damaged', 'isolated', 'healthy'] as const) { i.setStatus(s); for (let k = 0; k < 40; k++) i.update(1, 5 + k / 10, 0.1); for (const e of i.extents()) expect([...e.box.min.toArray(), ...e.box.max.toArray()].every(Number.isFinite), s).toBe(true); expect(i.pick(down(i.middle(0, 0)))).toEqual({ floor: 0, item: 0 }); } i.dispose();
  });
});

describe('interior animation', () => {
  it('only ever moves forward as progress grows, and finishes', () => {
    const all: [string, (p: number) => number][] = [['curtain', stage.curtain]]; for (const up of [0, 0.3, 0.6, 1]) { all.push([`lamp ${up}`, (p) => stage.lamp(p, up)]); for (let k = 0; k < 5; k++) all.push([`item ${up}.${k}`, (p) => stage.item(p, up, k)]); for (let k = 0; k < 3; k++) all.push([`dress ${up}.${k}`, (p) => stage.dress(p, up, k)]); }
    for (const [name, fn] of all) { let last = 0; expect(fn(0), name).toBe(0); for (let p = 0; p <= 1.0001; p += 0.01) { const v = fn(Math.min(1, p)); expect(v, name).toBeGreaterThanOrEqual(last - 1e-9); last = v; } expect(fn(1), name).toBeCloseTo(1, 6); }
    expect(stage.lamp(0.3, 0)).toBeGreaterThan(stage.lamp(0.3, 0.5));
  });
  it('gives the same pose forward and backward', () => {
    const i = createInterior({ quality: 'low' }); show(i, boxed(sample(4, 4))); const at = (p: number) => { i.update(p, 5, 0); return i.extents().map((e) => e.box.min.toArray().concat(e.box.max.toArray())).flat(); };
    const steps = Array.from({ length: 11 }, (_, k) => k / 10), up = steps.map(at), back = [...steps].reverse().map(at).reverse(); expect(back).toEqual(up); i.dispose();
  });
  it('holds still when less motion is asked for', () => { const i = createInterior({ quality: 'low', reduced: true }); show(i, boxed(sample(3, 4)), 1); const a = JSON.stringify(i.extents()); i.update(1, 9, 0.016); expect(JSON.stringify(i.extents())).toBe(a); i.dispose(); });
  it('spreads the building work over many frames', () => { const i = createInterior({ quality: 'high' }); i.open(boxed(sample(4, 4))); let n = 0; while (!i.ready && n < 5000) { i.update(0, 0, 0.016); n++; } expect(i.ready).toBe(true); expect(n).toBeGreaterThan(2); i.dispose(); });
  it('opens and closes fifty times and leaves nothing behind', () => { const i = createInterior({ quality: 'high' }); for (let k = 0; k < 50; k++) { i.open(boxed(CASES[k % CASES.length])); if (k % 3) i.finish(); i.update(1, k, 0.016); i.close(); expect(i.group.children.length).toBe(0); } i.dispose(); });
});
