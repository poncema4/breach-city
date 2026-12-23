import { CASES, caseById, LESSONS, lessonById } from '../content';
import type { Question } from '../content/quiz';
import { currentId, plainName } from '../content/names';
import type { Lesson, RealCase, Source } from '../content/types';
import { h, icon } from './dom';
import { store } from './prefs';

/** Recent breaches and questions are only loaded when someone opens the guide. */
export type Recent = RealCase & { when: string; sector: string; place: string; matters: string; lessons: string[] };
const MORE = import.meta.glob<{ RECENT_CASES: Recent[] }>('../content/cases-recent.ts');
let recent: Recent[] = [], waiting: Promise<Recent[]> | undefined;
export const loadRecent = () => (waiting ??= (async () => { const run = MORE['../content/cases-recent.ts']; if (run) recent = [...(await run()).RECENT_CASES].sort((a, b) => b.when.localeCompare(a.when)); return recent; })().catch(() => { waiting = undefined; return []; }));
let quiz: Promise<ReadonlyMap<string, Question>> | undefined;
const loadQuiz = () => (quiz ??= import('../content/quiz').then((m) => m.questionFor).catch((e: unknown) => { quiz = undefined; throw e; }));

/** One situation to think through, under a lesson. */
function check(q: Question): HTMLElement {
  const say = h('p', { class: 'because', 'aria-live': 'polite' }), list = h('div', { class: 'options' });
  list.append(...q.options.map((o) => h('button', { onclick: (e: Event) => { const b = e.currentTarget as HTMLElement; b.dataset.tried = o.right ? 'right' : 'wrong'; say.textContent = o.because; if (o.right) { store.add('quiz', q.id); list.querySelectorAll('button').forEach((x) => { if (x !== b) x.setAttribute('disabled', ''); }); } } }, o.text)));
  return h('section', { class: 'check-yourself' }, h('h3', {}, 'What would you do?'), h('p', {}, q.ask), list, say);
}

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
    h('h2', {}, c.name), h('p', { class: 'ref' }, 'place' in c ? c.who : `${c.who.replace(/\.$/, '')}, ${c.year}`),
    'place' in c && h('p', { class: 'ref' }, (c as Recent).place),
    'matters' in c && h('p', { class: 'simple' }, (c as Recent).matters),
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
  h('h3', {}, 'The five districts'), h('p', {}, 'Office island holds the laptops of the staff. Server island holds the machines everyone depends on. The harbor gate faces the internet, so everything from outside lands there first. The port is where the cranes and pumps are run by computers. The platform in the sky is the cloud: computers the company rents, reached by cable car.'),
  h('h3', {}, 'The bridges'), h('p', {}, 'Traffic between islands has to cross a bridge or ride a cable car. That is where a firewall stands. When a defense says no, the bridge goes up.'));

/** The field guide: every lesson and every real breach, one click away from anywhere. */
export function openGuide(id?: string) {
  const back = document.activeElement as HTMLElement | null;
  const groups: [string, { id: string; name: string }[]][] = [
    ['Start here', [{ id: 'read', name: 'How to read the city' }]],
    ['How attackers work', LESSONS.filter((l) => l.kind === 'technique').map((l) => ({ id: l.id, name: plainName(l.id) }))], ['What stops them', LESSONS.filter((l) => l.kind === 'defense')],
    ['Ideas worth knowing', LESSONS.filter((l) => l.kind === 'concept')], ['Breaches behind the stories', [...CASES].sort((a, b) => b.year - a.year).map((c) => ({ id: c.id, name: `${c.name}, ${c.year}` }))],
  ];
  const page = h('div', { class: 'page', tabindex: '-1' });
  let at = '';
  const show = (key: string, move = true) => {
    const l = lessonById.get(key), c = caseById.get(key) ?? recent.find((x) => x.id === key); if (!l && !c && key !== 'read') return; at = key;
    if (l || c) { store.add('read', key); nav.querySelector(`[data-id="${CSS.escape(key)}"]`)?.setAttribute('data-read', ''); void loadQuiz().then((m) => { const q = m.get(key); if (q && at === key && page.isConnected) page.querySelector('.sources')?.before(check(q)); }).catch(() => {}); }
    page.replaceChildren(l ? lessonBody(l) : c ? caseBody(c) : readCity()); page.scrollTop = 0; dialog.classList.add('reading'); if (move) page.focus({ preventScroll: true });
    nav.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.id === key));
  };
  const seen = new Set(store.list('read')), part = ([title, list]: [string, { id: string; name: string }[]]) => [h('h3', {}, title), h('ul', {}, ...list.map((x) => h('li', {}, h('button', { 'data-id': x.id, 'data-read': seen.has(x.id), onclick: () => show(x.id) }, x.name))))];
  const nav = h('nav', { 'aria-label': 'Field guide' }, ...groups.flatMap(part));
  void loadRecent().then((list) => { if (!list.length || !nav.isConnected) return; nav.querySelectorAll('ul')[0].after(...part(['Breaches in the news', list.map((c) => ({ id: c.id, name: `${c.name}, ${c.year}` }))])); if (id && list.some((c) => c.id === id)) show(id); });
  const close = () => dialog.close();
  const dialog = h('dialog', { id: 'guide', 'aria-label': 'Field guide' },
    h('header', {}, h('button', { class: 'plain index', onclick: () => dialog.classList.remove('reading') }, icon('back'), 'All topics'), h('h2', {}, 'Field guide'), h('button', { class: 'plain', onclick: close, 'aria-label': 'Close the field guide' }, icon('close'))),
    h('div', { class: 'split' }, nav, page));
  dialog.addEventListener('close', () => { dialog.remove(); back?.focus(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  document.querySelector('#app')!.append(dialog); dialog.showModal();
  show(id && (lessonById.has(id) || caseById.has(id)) ? id : 'read', !!id); if (!id) dialog.classList.remove('reading');
}
