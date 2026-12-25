import { h } from '../../ui/dom';

/** The pictures inside the attacker's tools: photos of Blender models, made by art/tools/red_*.py. */
const PICS = import.meta.glob<string>('../art/{board,eraser,face,headset,hiding,keyring,letterbox,lockbench,pen,red,routes,scanner,seal,sieve,tap,tracing}-*.webp', { eager: true, query: '?url', import: 'default' });
export const url = (name: string) => PICS[`../art/${name}.webp`] ?? '';
/** A photo in the page. It is decoration, so nobody can grab it and no screen reader names it. */
export const photo = (name: string, cls = '') => h('img', { class: cls, src: url(name), alt: '', draggable: 'false', 'aria-hidden': 'true' });
/** The same inside a drawing. x, y, w and z are the places in the drawing that it was photographed for. */
export function plate(name: string, x: number, y: number, w: number, z: number, props: Record<string, string> = {}): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'image'); for (const [k, v] of Object.entries({ href: url(name), x, y, width: w, height: z, preserveAspectRatio: 'none', ...props })) el.setAttribute(k, String(v)); return el;
}

const films = new Map<string, HTMLImageElement>();
/** A picture for a canvas. It is fetched once. Until it is there `undefined` comes back, and the tool draws the old way. */
export function film(name: string): HTMLImageElement | undefined {
  let im = films.get(name); if (!im) { im = new Image(); im.src = url(name); films.set(name, im); } return im.complete && im.naturalWidth > 0 ? im : undefined;
}
/** Fills a box with a picture and keeps its shape: what does not fit is cut at the sides. */
export function cover(g: CanvasRenderingContext2D, im: HTMLImageElement, w: number, H: number, down = 0.5) { const k = Math.max(w / im.naturalWidth, H / im.naturalHeight), sw = w / k, sh = H / k; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * down, sw, sh, 0, 0, w, H); }
/** A plate of any width: the two ends keep their shape and only the middle is stretched. `cap` is the part of the picture's height that one end takes. */
export function strip(g: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, z: number, cap = 0.4) { const W = im.naturalWidth, H = im.naturalHeight, c = H * cap, d = z * cap; g.drawImage(im, 0, 0, c, H, x, y, d, z); g.drawImage(im, c, 0, W - 2 * c, H, x + d, y, w - 2 * d, z); g.drawImage(im, W - c, 0, c, H, x + w - d, y, d, z); }
