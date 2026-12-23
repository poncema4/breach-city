import { h } from './dom';
import { rng } from '../city/rng';

/** The loading screen: a sleeping skyline whose windows switch on as the city arrives. */
export function createLoader(): { set(f: number): void; done(): Promise<void>; fail(title: string, text: string): void } {
  const r = rng(12), windows: SVGRectElement[] = [], NS = 'http://www.w3.org/2000/svg', W = 720, H = 230;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-hidden', 'true');
  const add = (tag: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); svg.append(e); return e as SVGRectElement; };
  for (let x = 6; x < W - 40;) {
    const w = 34 + Math.floor(r() * 4) * 11, tall = 52 + r() * 112 * (0.45 + 0.55 * Math.sin((x / W) * Math.PI)), y = H - 22 - tall;
    add('rect', { x, y, width: w, height: tall, class: 'b' });
    if (r() < 0.3) add('path', { d: `M${x + w * 0.2} ${y}L${x + w / 2} ${y - 22}L${x + w * 0.8} ${y}z`, class: 'b' }); else if (r() < 0.5) add('rect', { x: x + w * 0.4, y: y - 12, width: 9, height: 12, class: 'b' });
    for (let wy = y + 9; wy < H - 34; wy += 13) for (let wx = x + 6; wx < x + w - 8; wx += 11) if (r() < 0.72) windows.push(add('rect', { x: wx, y: wy, width: 5, height: 7, class: 'w' }));
    x += w + 5 + Math.floor(r() * 2) * 7;
  }
  add('rect', { x: 0, y: H - 22, width: W, height: 3, class: 'b' });
  windows.sort(() => r() - 0.5);
  const text = h('p', { class: 'num' }, '0%'), root = h('div', { id: 'loader', role: 'status', 'aria-label': 'Loading the city' }, h('div', { class: 'inner' }, h('h1', {}, 'Breach City'), svg, text));
  document.querySelector('#app')!.append(root);
  let lit = 0;
  return {
    set(f) { const n = Math.round(f * windows.length); for (; lit < n; lit++) windows[lit].classList.add('on'); text.textContent = `${Math.round(f * 100)}%`; },
    async done() { await new Promise((q) => setTimeout(q, 350)); root.classList.add('gone'); await new Promise((q) => setTimeout(q, 900)); root.remove(); },
    fail(title, body) { root.querySelector('.inner')!.replaceChildren(h('h1', {}, title), h('p', { class: 'fail' }, body)); },
  };
}
