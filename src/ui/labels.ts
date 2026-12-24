import { hostIndex, type CityView } from '../city/playback';
import type { City } from '../city/scene';
import { whoShort } from '../game';
import { HOSTS } from '../sim/world';

const NAMED = ['dc', 'files', 'erp-app', 'erp-db', 'backup', 'jump', 'soc', 'mail', 'vpn', 'website', 'proxy', 'assistant', 'storage', 'data', 'vault', 'cloud-app', 'build', 'partner'].map(hostIndex);

/** Name plates over buildings. A plate that would touch a panel or another plate stays hidden. */
export function createLabels(root: HTMLElement, panels: () => Iterable<Element>) {
  const tags = HOSTS.map((x) => { const el = document.createElement('div'); el.className = 'label'; el.textContent = x.kind === 'workstation' ? whoShort(x.id) : x.name; root.append(el); return { el, w: 0, h: 0 }; });
  const itemTag = document.createElement('div'); itemTag.className = 'label item'; root.append(itemTag);
  let tick = 0, boxes: number[][] = [];
  const hide = () => tags.forEach((t) => t.el.classList.remove('on'));
  return {
    hide() { hide(); itemTag.classList.remove('on'); },
    item(city: City, text: string | null, at: { x: number; y: number } | null) {
      if (!text || !at) { itemTag.classList.remove('on'); return; }
      if (itemTag.textContent !== text) itemTag.textContent = text;
      const w = itemTag.offsetWidth, x = Math.min(innerWidth - w - 8, Math.max(8, at.x - w / 2)), y = Math.max(8, at.y - 44);
      itemTag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; itemTag.classList.add('on'); void city;
    },
    /** The building whose plate lies under this point, or -1. A thumb gets a little more room than a mouse. */
    at(x: number, y: number): number { const m = matchMedia('(pointer: coarse)').matches ? 9 : 2; return tags.findIndex((t) => { if (!t.el.classList.contains('on')) return false; const r = t.el.getBoundingClientRect(); return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m; }); },
    draw(city: City, view: CityView, first: number[], few: boolean, always: readonly number[] = []) {
      if (tick++ % 20 === 0) boxes = [...panels()].map((p) => p.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left - 8, r.top - 8, r.right + 8, r.bottom + 8]);
      const taken = [...boxes], on = new Set<number>(), small = innerWidth < 900, hot = view.hosts.map((l, i) => ({ i, hot: l.beacon * 3 + l.infected * 2 + l.suspicious * 2 + l.isolated })).filter((q) => q.hot > 0.6).sort((a, b) => b.hot - a.hot).slice(0, 8).map((q) => q.i);
      const order = [...new Set([...first.filter((i) => i >= 0), ...hot, ...(few ? [] : NAMED)])].filter((i) => view.hosts[i].fog < 0.5 || always.includes(i));
      for (const i of small ? order.slice(0, 6) : order) {
        const look = view.hosts[i];
        const p = city.project(i), g = tags[i]; if (!p) continue;
        if (!g.w) { g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; }
        const x = Math.round(p.x - g.w / 2), y = Math.round(p.y - g.h - 14), box = [x - 5, y - 5, x + g.w + 5, y + g.h + 17];
        if (x < 4 || y < 4 || x + g.w > innerWidth - 4 || taken.some((r) => box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1])) continue;
        taken.push(box); on.add(i); g.el.style.transform = `translate(${x}px, ${y}px)`;
        g.el.dataset.s = look.shield > 0.3 ? 'safe' : look.dark > 0.5 ? 'encrypted' : look.isolated > 0.5 ? 'isolated' : look.infected > 0.5 || look.damaged > 0.5 ? 'compromised' : look.suspicious > 0.5 || look.beacon ? 'suspicious' : 'healthy';
      }
      tags.forEach((g, i) => g.el.classList.toggle('on', on.has(i)));
    },
  };
}
