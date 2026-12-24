import { h } from '../../ui/dom';
import type { Difficulty, Move } from '../../game/types';
import { brief, dice, loop } from '../kit';
import type { Tool, ToolJob, ToolResult } from '../types';
import './red.css';

/** What all attacker tools share: one ending, one way to clean up, and the parts that several of them use. */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "Grace's laptop (FIN-01)" becomes "Grace's laptop", "The orders app" becomes "Orders app". */
export const short = (t: string) => cap(t.replace(/\s*\(.*\)/, '').replace(/^(the|an?)\s+/i, '').trim());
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
  finish(skill: number, note: string, hold = 1100, took?: string[]) {
    if (this.over) return; this.over = true;
    this.later(hold, () => { this.stop(); this.done({ skill: clamp(Number.isFinite(skill) ? skill : 0), note, ...(took ? { took } : {}) }); });
  }
  stop() { this.over = true; for (const f of this.bin.splice(0)) f(); }
}

/** Which variant a job gets. The seed decides among those that were not used yet, so all of them come once before one returns, and never twice in a row. */
const used = new Map<string, unknown[]>();
export const roll = (seed: number, n: number) => Math.floor(dice((seed ^ 0x5bd1e995) >>> 0)() * n);
export function variant<T>(tool: string, seed: number, list: readonly T[]): T {
  let past = used.get(tool) ?? []; const last = past.at(-1); if (list.every((v) => past.includes(v))) past = []; let open = list.filter((v) => !past.includes(v)); if (open.length > 1 || list.length === 1) open = open.filter((v) => v !== last || list.length === 1); else if (open[0] === last) open = list.filter((v) => v !== last);
  const v = open[roll(seed, open.length)]; used.set(tool, [...past, v]); return v;
}
/** Seconds without progress before the first and the second help, by level. */
export const PATIENCE = [[15, 30], [25, 50], [45, 90]] as const;

export interface Bench {
  life: Life; root: HTMLElement; level: 0 | 1 | 2; guided: boolean;
  /** A clock may end the job. Never on guided, and never for somebody who asked for calm. */
  timed: boolean;
  /** False until the first press or key. No clock may run before that. */
  readonly live: boolean; wake(): void; say(t: string): void;
  /** Two kinds of help for somebody who is stuck: a nudge, then something close to the answer. */
  assist(nudge: () => void, show: () => void): void;
  /** Something went forward, so the player is not stuck. Takes the help away again. */
  progress(): void;
  end(skill: number, note: string, hold?: number, took?: string[]): void;
}
/** Builds the frame of a tool: one line of instruction, then whatever the tool puts under it. `start` is shown until the first touch, on tools where time matters. */
export function bench(id: string, job: ToolJob, stage: HTMLElement, done: (r: ToolResult) => void, first: string, start = ''): Bench {
  const b = brief(first), level = rank(job.level), root = h('div', { class: `r r-${id}`, 'data-calm': job.calm, 'data-start': job.calm || !start ? undefined : start, tabindex: -1 }, b.el); let live = false, idle = 0, step = 0, helped = 0, help: [() => void, () => void] | undefined;
  // The picture of the finished work stays where it is, at the same size, and nothing in it reacts any more.
  const life = new Life((r) => { root.dataset.done = ''; done(r); }), wake = () => { live = true; delete root.dataset.start; };
  stage.append(root); life.on(root, 'contextmenu', (e) => e.preventDefault()); life.on(root, 'pointerdown', wake, { capture: true }); life.on<KeyboardEvent>(root, 'keydown', (e) => { if (!['Tab', 'Shift', 'Escape', 'Control', 'Alt', 'Meta'].includes(e.key)) wake(); }, { capture: true });
  /** The same words a second time still have to be noticed, so the line blinks. */
  const say = (t: string) => { if (b.el.textContent === t) { b.el.classList.remove('again'); void b.el.offsetWidth; b.el.classList.add('again'); } b.say(t); };
  const clear = () => { delete root.dataset.help; root.querySelectorAll('.r-hint').forEach((e) => e.classList.remove('r-hint')); };
  life.tick((dt) => { if (!help || life.over) return; idle += dt; if (step < 2 && idle >= PATIENCE[level][step]) { clear(); root.dataset.help = String(step + 1); helped++; help[step++](); } });
  return {
    life, root, level, guided: level === 0, timed: level > 0 && !job.calm, get live() { return live; }, wake, say, assist(nudge, show) { help = [nudge, show]; },
    progress() { idle = 0; if (step) { step = 0; clear(); } },
    end(raw, note, hold, took) { if (life.over) return; const skill = raw - Math.min(0.1, helped * 0.03); clear(); root.dataset.over = skill >= 0.45 ? 'good' : 'bad'; root.style.height = `${root.offsetHeight}px`; root.inert = true; if (skill >= 0.45) job.sound.good(); else job.sound.bad(); life.finish(skill, note, hold, took); },
  };
}
/** Makes something glow softly until the player gets on. */
export const hint = (...els: (Element | null | undefined)[]) => { for (const e of els) e?.classList.add('r-hint'); };
/** Leaving early clears the bench. After the work is done the last picture stays, because the player is still looking at it. */
export const stopper = (b: Bench) => ({ stop() { b.life.stop(); if (b.root.dataset.done === undefined) b.root.remove(); } });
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

export const INK = { glass: '#07141a', grid: '#1d3b45', phosphor: '#b9e0d2', dim: '#5f8c86', brass: '#d3a452', brassDark: '#7d5a24', paper: '#f1e6cf', ink: '#2a2117', red: '#ff6f4d', amber: '#f0b45c', text: '#efe8d9', soft: '#a3b2bb', plate: '#172a39' };
export const MONO = "'Overpass Mono Variable', ui-monospace, monospace";
