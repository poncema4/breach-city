import { h } from '../ui/dom';
import './kit.css';

/** Shared parts of the workbench, so every tool feels like it came out of the same case. */

/** A line of plain instruction above the work. Changing it is read out to screen readers. */
export function brief(text: string) { const el = h('p', { class: 'k-brief', role: 'status', 'aria-live': 'polite' }, text); return { el, say(t: string) { if (el.textContent !== t) el.textContent = t; } }; }

/** A gauge with an optional line that must not be crossed. */
export function gauge(name: string, limit?: number) {
  const bar = h('i'), el = h('div', { class: 'k-gauge', role: 'meter', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, h('span', {}, name), h('div', {}, bar, limit !== undefined && h('u', { style: `left:${limit * 100}%` })));
  return { el, set(v: number) { const x = Math.max(0, Math.min(1, v)); bar.style.transform = `scaleX(${x})`; el.setAttribute('aria-valuenow', String(Math.round(x * 100))); el.toggleAttribute('data-over', limit !== undefined && x > limit); } };
}

/** Calls `tick` every frame with the seconds since the last one, never more than a tenth. Pauses with the tab. */
export function loop(tick: (dt: number) => void): () => void {
  let last = performance.now(), id = 0; const run = (now: number) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; id = requestAnimationFrame(run); tick(dt); };
  id = requestAnimationFrame(run); return () => cancelAnimationFrame(id);
}

/** The same numbers for the same seed. */
export function dice(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const shuffle = <T,>(list: readonly T[], r: () => number): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
