import type { Move } from '../../game/types';
import { brief, loop } from '../kit';
import type { ToolJob, ToolResult } from '../types';
import { h } from '../../ui/dom';
import './blue.css';

/** What every defender tool shares: one place that ends the job once and cleans up behind it. */

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const LEVELS = { guided: 0, standard: 1, expert: 2 } as const;
export const pick = <T,>(xs: readonly T[], r: () => number): T => xs[Math.floor(r() * xs.length)];
export const between = (r: () => number, lo: number, hi: number) => lo + r() * (hi - lo);
/** Fits by family. The id is only asked while a move has no family yet. */
export const covers = (families: string[], ids: RegExp) => (m: Move) => m.side === 'defender' && (m.family ? families.includes(m.family) : ids.test(m.id));

export interface Bench {
  root: HTMLElement; say(text: string): void; readonly over: boolean;
  on(target: EventTarget, type: string, fn: (e: never) => void): void;
  after(ms: number, fn: () => void): void;
  /** Calls `tick` every frame until the job ends. The result stops it earlier. */
  frames(tick: (dt: number) => void): () => void;
  /** Ends the job. The finished work stays in view for a moment first. */
  end(skill: number, note: string, wait?: number): void;
  stop(): void;
}
export function bench(job: ToolJob, stage: HTMLElement, done: (r: ToolResult) => void, name: string, first: string): Bench {
  const line = brief(first), root = h('div', { class: `b b-${name}`, 'data-calm': job.calm }, line.el), offs = new Set<() => void>(); let over = false, dead = false;
  const clean = () => { offs.forEach((f) => f()); offs.clear(); };
  const after = (ms: number, fn: () => void) => { const id = setTimeout(() => { offs.delete(off); if (!dead) fn(); }, ms), off = () => clearTimeout(id); offs.add(off); };
  stage.append(root);
  const made: Bench = {
    root, say: line.say, get over() { return over || dead; }, after,
    on(target, type, fn) { target.addEventListener(type, fn as EventListener); offs.add(() => target.removeEventListener(type, fn as EventListener)); },
    frames(tick) { const off = loop(tick), end = () => { off(); offs.delete(end); }; offs.add(end); return end; },
    end(skill, note, wait = 800) {
      if (over || dead) return; over = true; root.setAttribute('inert', ''); slip(job, root); if (skill >= 0.45) job.sound.good(); else job.sound.bad();
      after(job.calm ? Math.min(wait, 500) : wait, () => { clean(); dead = true; done({ skill: clamp(Number.isFinite(skill) ? skill : 0.5), note }); });
    },
    stop() { dead = true; clean(); },
  };
  taps(made); return made;
}

/**
 * Browsers drop the click of a tap that comes right after a drag or another tap, because it might be a double tap.
 * The press and the release always arrive, so on touch a tap counts at the release and the late click is ignored.
 */
function taps(b: Bench) {
  let from: HTMLElement | null = null, id = -1, x = 0, y = 0, last = -1e9; const button = (e: Event) => { const t = e.target as Element | null; return t?.closest?.<HTMLElement>('button:not([data-raw])') ?? null; };
  b.on(b.root, 'pointerdown', (e: PointerEvent) => { if (e.pointerType !== 'touch') return; from = button(e); id = e.pointerId; x = e.clientX; y = e.clientY; });
  b.on(b.root, 'pointercancel', () => { from = null; });
  b.on(b.root, 'pointerup', (e: PointerEvent) => { if (e.pointerType !== 'touch' || e.pointerId !== id) return; const el = from; from = null; if (!el || button(e) !== el || Math.hypot(e.clientX - x, e.clientY - y) > 7) return; last = performance.now(); el.click(); });
  const ghost = (e: MouseEvent) => { if (e.isTrusted && e.detail > 0 && performance.now() - last < 700) { e.stopPropagation(); e.preventDefault(); } };
  b.root.addEventListener('click', ghost, true); // stays with the panel: the late click may come after the job has ended
}

/** Good work or not, the lines behind an alert come out at the end. What they mean is for the player to decide. */
function slip(job: ToolJob, root: HTMLElement) {
  const lines = job.move.clues ?? []; if (!lines.length || !covers(['check-alert', 'search-machine', 'call-person'], /^(check|look|call):/)(job.move)) return;
  root.append(h('div', { class: 'b-slip k-paper' }, h('b', {}, job.move.family === 'check-alert' ? 'What the records say' : 'What you know so far'), ...lines.slice(0, 4).map((c) => h('p', c.odd ? { 'data-odd': true } : {}, /^Line \d/.test(c.label) ? c.text : `${c.label}: ${c.text}`))));
}

export interface Pull { x: number; y: number; dx: number; dy: number; moved: boolean }
/** Follows one finger or the mouse from press to release. A press that hardly moves counts as a tap. */
export function drag(b: Bench, el: HTMLElement, on: { down?(p: Pull): void; move?(p: Pull): void; up?(p: Pull): void }) {
  let id = -1, x0 = 0, y0 = 0, moved = false; el.classList.add('b-drag');
  const at = (e: PointerEvent): Pull => { const dx = e.clientX - x0, dy = e.clientY - y0; moved ||= Math.hypot(dx, dy) > 7; return { x: e.clientX, y: e.clientY, dx, dy, moved }; };
  b.on(el, 'pointerdown', (e: PointerEvent) => { if (id >= 0 || b.over || e.button > 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; moved = false; try { el.setPointerCapture(id); } catch { /* a finger that already left */ } on.down?.(at(e)); });
  b.on(el, 'pointermove', (e: PointerEvent) => { if (e.pointerId === id && !b.over) on.move?.(at(e)); });
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; const p = at(e); id = -1; if (!b.over) on.up?.(p); };
  b.on(el, 'pointerup', up); b.on(el, 'pointercancel', up); b.on(el, 'lostpointercapture', up);
}

/** Makes a drawing. Only fixed text from these files goes in, never words from the game. */
export function draw(box: string, inner: string, cls = ''): SVGSVGElement { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); s.innerHTML = inner; return s; }
export const paint = (el: SVGElement, tag: string, attrs: Record<string, string | number>) => { const x = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, String(v)); el.append(x); return x as SVGElement; };
/** A short shake for "that is not it". Restarts when it is already running. */
export function shake(b: Bench, el: Element) { el.classList.remove('b-no'); void (el as HTMLElement).offsetWidth; el.classList.add('b-no'); b.after(450, () => el.classList.remove('b-no')); }
export const firstName = (job: ToolJob) => job.toName.split(',')[0];
export { PEOPLE } from './who';
