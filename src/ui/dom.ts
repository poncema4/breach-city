type Child = Node | string | number | false | null | undefined;
type Props = Record<string, unknown>;

/** Makes an element. Text is always set as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'style') el.setAttribute('style', String(v));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter((c): c is Node | string | number => c !== false && c !== null && c !== undefined).map((c) => (typeof c === 'number' ? String(c) : typeof c === 'string' ? c.replace(/([A-Z]{3})-(\d\d)/g, '$1-\u2060$2') : c))); // machine codes never break across lines
  return el;
}

const ICONS = {
  play: 'M6 3.5v13l10.5-6.5z', pause: 'M5 3.5h3.8v13H5zM11.2 3.5H15v13h-3.8z', back: 'M12.5 4 6.5 10l6 6', close: 'M5 5l10 10M15 5 5 15',
  sound: 'M3 8v4h3l4 3.5v-11L6 8zM13 7.5a3.5 3.5 0 0 1 0 5M15.3 5.2a7 7 0 0 1 0 9.6', mute: 'M3 8v4h3l4 3.5v-11L6 8zM13.5 8l4 4M17.5 8l-4 4',
  book: 'M10 5.5C8 4 5.5 3.7 3 4v11.5c2.5-.3 5 0 7 1.5 2-1.5 4.5-1.8 7-1.5V4c-2.5-.3-5 0-7 1.5zM10 5.5V17', home: 'M3.5 9.5 10 4l6.5 5.5V16h-4.5v-4h-4v4H3.5z',
  find: 'M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM13 13l4 4', next: 'M5 4l7 6-7 6M15 4v12', prev: 'M15 4l-7 6 7 6M5 4v12',
  map: 'M3 5.2 7.5 3v11.8L3 17zM7.5 3l5 2.2V17l-5-2.2zM12.5 5.2 17 3v11.8L12.5 17z', help: 'M7.4 7.6a2.6 2.6 0 1 1 3.9 2.3c-.9.5-1.3 1-1.3 1.9M10 14.6v.01', gear: 'M3 5.5h7M14 5.5h3M3 10h2.5M9.5 10H17M3 14.5h8M15 14.5h2M12 3.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM7.5 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM13 12.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z', flag: 'M5 17V3.5M5 4.5h9.5L12.5 8l2 3.5H5', share: 'M10 12.5V3M6.5 6 10 2.8 13.5 6M4.5 10v6.5h11V10', ask: 'M3.5 4h13v9.5H9L5.5 17v-3.5h-2z',
  key: 'M12.5 8.5a3.5 3.5 0 1 0-2.6 3.4L11.5 13.5H13V15h1.5v1.5H17V14l-4.7-4.2z', door: 'M5 17V3h10v14M3 17h14M12 10v.01',
};
export type IconName = keyof typeof ICONS;
export function icon(name: IconName): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.classList.add('icon', name === 'play' || name === 'pause' ? 'solid' : 'line');
  p.setAttribute('d', ICONS[name]); s.append(p); return s;
}

export const clock = (minutes: number) => { const m = Math.max(0, Math.round(minutes)); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Rebuilds a region only when its content would differ, so focus and scroll survive. */
export class Region {
  private key = '\0';
  constructor(readonly el: HTMLElement) {}
  draw(key: string, make: () => Child[]) {
    if (key === this.key) return; this.key = key;
    const focused = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key ?? '' : undefined;
    this.el.replaceChildren(...make().filter((c): c is Node => c instanceof Node));
    if (focused === undefined) return; const same = this.el.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`) ?? this.el.querySelector<HTMLElement>('.choice button, .hint button, .move button, .primary, button'); same?.focus({ preventScroll: true });
  }
  clear() { this.key = '\0'; this.el.replaceChildren(); }
}

/** Arrow keys move through a group of radio buttons, as people expect. */
export function arrows(group: HTMLElement) {
  group.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return; e.preventDefault();
    const all = [...group.querySelectorAll<HTMLElement>('[role=radio]')], at = all.indexOf(document.activeElement as HTMLElement); all[(at + step + all.length) % all.length]?.click();
  });
}
