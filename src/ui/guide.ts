import { CASES, caseById, LESSONS, lessonById } from '../content';
import type { Lesson, RealCase, Source } from '../content/types';
import { h, icon } from './dom';

const sources = (list: Source[]) => h('div', { class: 'sources' }, h('h4', {}, 'Where this comes from'), h('ul', {}, ...list.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title), ` ${s.publisher}`))));

export function lessonBody(l: Lesson): HTMLElement {
  return h('article', { class: 'lesson' },
    h('h2', {}, l.name), /^T\d/.test(l.id) && h('p', { class: 'ref' }, `MITRE ATT&CK technique ${l.id}`),
    h('p', { class: 'simple' }, l.simple),
    h('h3', {}, l.kind === 'defense' ? 'How it works' : 'How it happens'), h('p', {}, l.how),
    h('h3', {}, l.kind === 'defense' ? 'How you know it is working' : 'What a defender can see'), h('p', {}, l.signs),
    l.stops.length > 0 && h('h3', {}, l.kind === 'defense' ? 'What it needs from you' : 'What stops it'), l.stops.length > 0 && h('ul', { class: 'stops' }, ...l.stops.map((s) => h('li', {}, s))),
    sources(l.sources));
}

export function caseBody(c: RealCase, compact = false): HTMLElement {
  return h('article', { class: 'lesson case' },
    h('h2', {}, c.name), h('p', { class: 'ref' }, `${c.who}, ${c.year}`),
    h('ol', { class: 'story' }, ...c.story.map((s) => h('li', {}, h('b', {}, s.when), h('span', {}, s.what)))),
    h('h3', {}, 'The damage'), h('p', {}, c.damage), h('h3', {}, 'What it teaches'), h('p', {}, c.lesson), !compact && sources(c.sources), compact && sources(c.sources));
}

/** The field guide: every lesson and every real breach, one click away from anywhere. */
export function openGuide(id?: string) {
  const back = document.activeElement as HTMLElement | null;
  const groups: [string, { id: string; name: string }[]][] = [
    ['How attackers work', LESSONS.filter((l) => l.kind === 'technique')], ['What stops them', LESSONS.filter((l) => l.kind === 'defense')],
    ['Ideas worth knowing', LESSONS.filter((l) => l.kind === 'concept')], ['Real breaches', CASES.map((c) => ({ id: c.id, name: `${c.name}, ${c.year}` }))],
  ];
  const page = h('div', { class: 'page', tabindex: '-1' });
  const show = (key: string, move = true) => {
    const l = lessonById.get(key), c = caseById.get(key); if (!l && !c) return;
    page.replaceChildren(l ? lessonBody(l) : caseBody(c!)); page.scrollTop = 0; dialog.classList.add('reading'); if (move) page.focus({ preventScroll: true });
    nav.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.id === key));
  };
  const nav = h('nav', { 'aria-label': 'Field guide' }, ...groups.flatMap(([title, list]) => [h('h3', {}, title), h('ul', {}, ...list.map((x) => h('li', {}, h('button', { 'data-id': x.id, onclick: () => show(x.id) }, x.name))))]));
  const close = () => dialog.close();
  const dialog = h('dialog', { id: 'guide', 'aria-label': 'Field guide' },
    h('header', {}, h('button', { class: 'plain index', onclick: () => dialog.classList.remove('reading') }, icon('back'), 'All topics'), h('h2', {}, 'Field guide'), h('button', { class: 'plain', onclick: close, 'aria-label': 'Close the field guide' }, icon('close'))),
    h('div', { class: 'split' }, nav, page));
  dialog.addEventListener('close', () => { dialog.remove(); back?.focus(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  document.querySelector('#app')!.append(dialog); dialog.showModal();
  show(id && (lessonById.has(id) || caseById.has(id)) ? id : 'phishing', !!id); if (!id) dialog.classList.remove('reading');
}
