import { h } from '../../ui/dom';
import type { Difficulty, Move } from '../../game/types';
import { brief, loop } from '../kit';
import type { Tool, ToolJob, ToolResult } from '../types';
import './red.css';

/** What all attacker tools share: one ending, one way to clean up, and the parts that several of them use. */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const rank = (d: Difficulty): 0 | 1 | 2 => (d === 'guided' ? 0 : d === 'standard' ? 1 : 2);
export const pick = <T,>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)];

/** Owns every timer and listener of a tool. It ends once, and nothing runs after that. */
export class Life {
  over = false;
  private bin: (() => void)[] = [];
  constructor(private readonly done: (r: ToolResult) => void) {}
  add(clean: () => void) { this.bin.push(clean); }
  on<E extends Event>(t: EventTarget, type: string, fn: (e: E) => void, o?: AddEventListenerOptions) { t.addEventListener(type, fn as EventListener, o); this.add(() => t.removeEventListener(type, fn as EventListener, o)); }
  later(ms: number, fn: () => void) { const id = setTimeout(fn, ms); this.add(() => clearTimeout(id)); }
  tick(fn: (dt: number) => void) { this.add(loop(fn)); }
  /** Lets the last movement play out, then reports. */
  finish(skill: number, note: string, hold = 1100) {
    if (this.over) return; this.over = true;
    this.later(hold, () => { this.stop(); this.done({ skill: clamp(Number.isFinite(skill) ? skill : 0), note }); });
  }
  stop() { this.over = true; for (const f of this.bin.splice(0)) f(); }
}

export interface Bench { life: Life; root: HTMLElement; say(t: string): void; end(skill: number, note: string, hold?: number): void }
/** Builds the frame of a tool: one line of instruction, then whatever the tool puts under it. */
export function bench(id: string, job: ToolJob, stage: HTMLElement, done: (r: ToolResult) => void, first: string): Bench {
  const life = new Life(done), b = brief(first), root = h('div', { class: `r r-${id}`, 'data-calm': job.calm }, b.el);
  stage.append(root); life.on(root, 'contextmenu', (e) => e.preventDefault());
  return { life, root, say: b.say, end(skill, note, hold) { if (life.over) return; root.dataset.over = skill >= 0.5 ? 'good' : 'bad'; if (skill >= 0.5) job.sound.good(); else job.sound.bad(); life.finish(skill, note, hold); } };
}
export const stopper = (b: Bench) => ({ stop() { b.life.stop(); b.root.remove(); } });
export type Open = Tool['open'];
export type { Move, Tool, ToolJob };

export interface Surface { el: HTMLCanvasElement; g: CanvasRenderingContext2D; w: number; h: number }
/** A canvas that stays sharp and follows the size of its box. */
export function surface(life: Life, box: HTMLElement): Surface {
  const el = h('canvas', { 'aria-hidden': 'true' }), s: Surface = { el, g: el.getContext('2d')!, w: 1, h: 1 }; box.append(el);
  const fit = () => { const d = Math.min(3, window.devicePixelRatio || 1); s.w = Math.max(1, box.clientWidth); s.h = Math.max(1, box.clientHeight); el.width = Math.round(s.w * d); el.height = Math.round(s.h * d); s.g.setTransform(d, 0, 0, d, 0, 0); };
  const ro = new ResizeObserver(fit); ro.observe(box); life.add(() => ro.disconnect()); fit(); return s;
}

export interface Spot { x: number; y: number }
/** Press and drag with a mouse, a pen or one finger. Positions are inside `el`. */
export function drag(life: Life, el: HTMLElement, on: { start?(p: Spot, e: PointerEvent): void; move?(p: Spot, e: PointerEvent): void; end?(): void }) {
  let id: number | undefined; const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  life.on<PointerEvent>(el, 'pointerdown', (e) => { if (life.over || id !== undefined || e.button > 0) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { /* a pointer that is already gone */ } on.start?.(at(e), e); });
  life.on<PointerEvent>(el, 'pointermove', (e) => { if (e.pointerId === id && !life.over) on.move?.(at(e), e); });
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = undefined; on.end?.(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) life.on(el, t, up);
}

/** Keys that are down right now while `el` has the focus. */
export function holdKeys(life: Life, el: HTMLElement, names: string[], hit?: (k: string) => void): Set<string> {
  const down = new Set<string>(), name = (e: KeyboardEvent) => (e.key === ' ' ? 'Space' : e.key);
  life.on<KeyboardEvent>(el, 'keydown', (e) => { const k = name(e); if (e.target !== el || !names.includes(k)) return; e.preventDefault(); e.stopPropagation(); if (!down.has(k)) { down.add(k); if (!life.over) hit?.(k); } });
  life.on<KeyboardEvent>(el, 'keyup', (e) => { if (down.delete(name(e))) { e.preventDefault(); e.stopPropagation(); } }); life.on(el, 'blur', () => down.clear()); return down;
}

/** A button that works for as long as it is held. */
export function holdButton(life: Life, label: string, change: (down: boolean) => void) {
  const el = h('button', { class: 'k-key r-hold', type: 'button' }, label); let on = false; const set = (v: boolean) => { if (v === on || (v && (life.over || el.disabled))) return; on = v; el.toggleAttribute('data-down', v); change(v); };
  drag(life, el, { start: () => set(true), end: () => set(false) }); life.on(el, 'blur', () => set(false));
  life.on<KeyboardEvent>(el, 'keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set(true); } }); life.on<KeyboardEvent>(el, 'keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(false); } });
  return el;
}

export function svg(tag: string, props: Record<string, string | number | undefined> = {}, ...kids: (Node | string)[]): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) if (v !== undefined) el.setAttribute(k, String(v)); el.append(...kids); return el;
}

/** A small portrait. `doubt` raises the eyebrow, `look` moves the eyes. */
export const face = () => {
  const brows = [svg('path', { d: 'M12 17q4-3 8-1' }), svg('path', { d: 'M28 16q4-2 8 1' })], mouth = svg('path', { d: 'M18 34q6 3 12 0' }), eyes = svg('g', { fill: '#2a2117', stroke: 'none' }, svg('circle', { cx: 16, cy: 23, r: 2.3 }), svg('circle', { cx: 32, cy: 23, r: 2.3 }));
  const el = svg('svg', { viewBox: '0 0 48 48', class: 'r-face', 'aria-hidden': 'true' }, svg('circle', { cx: 24, cy: 24, r: 21, fill: '#e2bf96' }), svg('path', { d: 'M3 21C3-1 45-1 45 21 40 11 33 10 24 9 15 10 8 11 3 21z', fill: '#4a3626' }), svg('g', { fill: 'none', stroke: '#2a2117', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, ...brows, mouth), eyes);
  return { el, mood(doubt: number, look: number) { const d = clamp(doubt) * 6; brows[1].setAttribute('transform', `translate(0 ${-d}) rotate(${d * 2} 32 16)`); brows[0].setAttribute('transform', `translate(0 ${d * 0.35})`); mouth.setAttribute('d', `M18 34q6 ${3 - d * 1.1} 12 ${d * 0.3}`); eyes.setAttribute('transform', `translate(0 ${look})`); } };
};

export const robotFace = () => {
  const lids = [svg('rect', { x: 12, y: 18, width: 9, height: 9, rx: 2, fill: '#b9e0d2' }), svg('rect', { x: 27, y: 18, width: 9, height: 9, rx: 2, fill: '#b9e0d2' })], mouth = svg('path', { d: 'M17 34h14', stroke: '#b9e0d2', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
  const el = svg('svg', { viewBox: '0 0 48 48', class: 'r-face', 'aria-hidden': 'true' }, svg('path', { d: 'M24 8V3', stroke: '#7d5a24', 'stroke-width': 2.5 }), svg('circle', { cx: 24, cy: 3.5, r: 2.8, fill: '#d3a452' }), svg('rect', { x: 5, y: 8, width: 38, height: 34, rx: 8, fill: '#24424c' }), ...lids, mouth);
  return { el, mood(doubt: number, look: number) { lids.forEach((l) => { l.setAttribute('height', String(9 - clamp(doubt) * 6)); l.setAttribute('y', String(18 + clamp(doubt) * 3 + look)); l.setAttribute('fill', doubt > 0.5 ? '#ff6f4d' : '#b9e0d2'); }); } };
};

export const INK = { glass: '#07141a', grid: '#1d3b45', phosphor: '#b9e0d2', dim: '#5f8c86', brass: '#d3a452', brassDark: '#7d5a24', paper: '#f1e6cf', ink: '#2a2117', red: '#ff6f4d', amber: '#f0b45c', text: '#efe8d9', soft: '#a3b2bb', plate: '#172a39' };
export const MONO = "'Overpass Mono Variable', ui-monospace, monospace";
