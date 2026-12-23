import { CASES, caseById, LESSONS, lessonById } from '../content';
import { currentId, plainName } from '../content/names';
import type { Lesson, RealCase, Source } from '../content/types';
import { h, icon } from './dom';

const sources = (list: Source[]) => h('div', { class: 'sources' }, h('h4', {}, 'Where this comes from'), h('ul', {}, ...list.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title), ` ${s.publisher}`))));

/** The heading over each part of a lesson, chosen so that the words under it make sense. */
export function headings(l: Pick<Lesson, 'id' | 'kind'>): { how: string; signs: string; stops: string } {
  const good = l.kind === 'defense' || l.id === 'zero-trust';
  if (l.id === 'domain-controller') return { how: 'How it works', signs: 'What to watch for', stops: 'How to protect it' };
  return good ? { how: 'How it works', signs: 'What to watch for', stops: 'What it helps stop' } : { how: 'How it happens', signs: 'What a defender can see', stops: 'What stops it' };
}

export function lessonBody(l: Lesson): HTMLElement {
  const head = headings(l);
  return h('article', { class: 'lesson' },
    h('h2', {}, plainName(l.id)), /^T\d/.test(l.id) && h('p', { class: 'ref' }, `Security teams call this ${l.name}. MITRE ATT&CK ${currentId(l.id)}`),
    h('p', { class: 'simple' }, l.simple),
    h('h3', {}, head.how), h('p', {}, l.how),
    h('h3', {}, head.signs), h('p', {}, l.signs),
    l.stops.length > 0 && h('h3', {}, head.stops), l.stops.length > 0 && h('ul', { class: 'stops' }, ...l.stops.map((s) => h('li', {}, s))),
    sources(l.sources));
}

export function caseBody(c: RealCase, compact = false): HTMLElement {
  return h('article', { class: 'lesson case' },
    h('h2', {}, c.name), h('p', { class: 'ref' }, `${c.who.replace(/\.$/, '')}, ${c.year}`),
    h('ol', { class: 'story' }, ...c.story.map((s) => h('li', {}, h('b', {}, s.when), h('span', {}, s.what)))),
    h('h3', {}, 'The damage'), h('p', {}, c.damage), h('h3', {}, 'What it teaches'), h('p', {}, c.lesson), !compact && sources(c.sources), compact && sources(c.sources));
}

const SIGNS: [string, string, string][] = [
  ['lit', 'Warm windows', 'The computer is working normally.'], ['doubt', 'Yellow, blinking', 'Something looks wrong here. Nobody has checked yet.'],
  ['red', 'Red windows', 'An attacker is inside.'], ['cold', 'Cold blue', 'Taken off the network on purpose, so nothing can spread from it.'],
  ['dark', 'No light', 'Encrypted. The files are locked and the computer is useless.'], ['fog', 'Grey', 'Not discovered yet. Only attackers see this, because they start with no map.'],
];
export const legend = () => h('ul', { class: 'legend' }, ...SIGNS.map(([k, name, what]) => h('li', {}, h('i', { class: `sign ${k}` }, h('u'), h('u'), h('u'), h('u')), h('div', {}, h('b', {}, name), h('span', {}, what)))));
const readCity = () => h('article', { class: 'lesson' }, h('h2', {}, 'How to read the city'), h('p', { class: 'simple' }, 'A network is a lot of computers that can talk to each other. Here each one is a building, and the streets are the wires.'),
  h('h3', {}, 'What the windows say'), legend(),
  h('h3', {}, 'What moves'), h('p', {}, 'Cars are everyday traffic: people reading mail, opening files and using the orders app. A burning red line is an attack on its way. A green ring means a defense just stopped one.'),
  h('h3', {}, 'The four districts'), h('p', {}, 'Office island holds the laptops of the staff. Server island holds the machines everyone depends on. The harbor gate faces the internet, so everything from outside lands there first. The platform in the sky is the cloud: computers the company rents, reached by cable car.'),
  h('h3', {}, 'The bridges'), h('p', {}, 'Traffic between islands has to cross a bridge or ride a cable car. That is where a firewall stands. When a defense says no, the bridge goes up.'));

/** The field guide: every lesson and every real breach, one click away from anywhere. */
export function openGuide(id?: string) {
  const back = document.activeElement as HTMLElement | null;
  const groups: [string, { id: string; name: string }[]][] = [
    ['Start here', [{ id: 'read', name: 'How to read the city' }]],
    ['How attackers work', LESSONS.filter((l) => l.kind === 'technique').map((l) => ({ id: l.id, name: plainName(l.id) }))], ['What stops them', LESSONS.filter((l) => l.kind === 'defense')],
    ['Ideas worth knowing', LESSONS.filter((l) => l.kind === 'concept')], ['Real breaches', CASES.map((c) => ({ id: c.id, name: `${c.name}, ${c.year}` }))],
  ];
  const page = h('div', { class: 'page', tabindex: '-1' });
  const show = (key: string, move = true) => {
    const l = lessonById.get(key), c = caseById.get(key); if (!l && !c && key !== 'read') return;
    page.replaceChildren(l ? lessonBody(l) : c ? caseBody(c) : readCity()); page.scrollTop = 0; dialog.classList.add('reading'); if (move) page.focus({ preventScroll: true });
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
  show(id && (lessonById.has(id) || caseById.has(id)) ? id : 'read', !!id); if (!id) dialog.classList.remove('reading');
}
