import type { Tag } from '../content/tags';
import { h } from './dom';

/** Small words with a meaning, such as "Noticeable" or "Locked backups". Click one and it explains itself. */
let shown: { el: HTMLElement; by: HTMLElement } | undefined;
const hide = () => { if (!shown) return; const { el, by } = shown; shown = undefined; el.remove(); by.removeAttribute('aria-expanded'); };
addEventListener('pointerdown', (e) => { if (shown && !shown.el.contains(e.target as Node) && !shown.by.contains(e.target as Node)) hide(); }, true);
addEventListener('keydown', (e) => { if (shown && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); const { by } = shown; hide(); by.focus(); } }, true);
addEventListener('resize', hide);
/** Whoever goes on with the keyboard leaves the box behind as well. */
addEventListener('focusin', (e) => { if (shown && !shown.el.contains(e.target as Node) && !shown.by.contains(e.target as Node) && shown.by.isConnected) hide(); }, true);
/** Another screen, another day: an explanation never outlives what it stood beside. */
export const closeTag = () => { call++; hide(); };

let all: Promise<ReadonlyMap<string, Tag>> | undefined;
export const loadTags = () => (all ??= import('../content/tags').then((m) => m.tagById).catch((e: unknown) => { all = undefined; throw e; }));

/** Counts the taps. The words load once, and somebody who taps twice while they do must not get two boxes, because only the last one could be closed again. */
let call = 0;
async function show(id: string, by: HTMLElement, learn: (id: string) => void) {
  const again = shown?.by === by, mine = ++call; hide(); if (again) return;
  const tag = (await loadTags().catch(() => undefined))?.get(id); if (!tag || !by.isConnected || mine !== call) return;
  const el = h('div', { id: 'explain', role: 'status' }, h('b', {}, tag.name), h('p', {}, tag.what), tag.why && h('p', { class: 'more' }, tag.why), tag.lesson && h('button', { class: 'link', onclick: () => { hide(); learn(tag.lesson!); } }, 'Learn more'));
  (by.closest('dialog') ?? document.querySelector('#app')!).append(el); shown = { el, by }; by.setAttribute('aria-expanded', 'true');
  const r = by.getBoundingClientRect(), base = el.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 }, w = el.offsetWidth, tall = el.offsetHeight, below = r.bottom + 8 + tall < innerHeight - 8;
  el.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) - base.left}px`; el.style.top = `${(below ? r.bottom + 8 : Math.max(8, r.top - tall - 8)) - base.top}px`;
}

let open: (id: string) => void = () => {};
export const tagsLearn = (run: (id: string) => void) => { open = run; };
export const tag = (id: string, text: string, cls = ''): HTMLButtonElement => h('button', { class: `tag ${cls}`.trim(), 'data-key': `tag:${id}`, title: 'What does this mean?', onclick: (e: Event) => { e.stopPropagation(); void show(id, e.currentTarget as HTMLElement, open); } }, text);
