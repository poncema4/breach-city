import { hostIndex } from '../city/playback';
import { ISLANDS } from '../city/layout';
import { whoShort } from '../game';
import { HOSTS } from '../sim/world';
import { h, icon } from './dom';

/** A list of every building the player knows, for finding one by name and for playing without a mouse. */
export function openFinder(known: (i: number) => boolean, note: (i: number) => string, go: (i: number) => void) {
  const back = document.activeElement as HTMLElement | null, list = h('div', { class: 'found' });
  const paint = (q: string) => {
    const hit = (i: number) => known(i) && `${HOSTS[i].name} ${whoShort(HOSTS[i].id)} ${HOSTS[i].dept} ${HOSTS[i].about}`.toLowerCase().includes(q.trim().toLowerCase());
    const groups = ISLANDS.map((z) => ({ z, hosts: HOSTS.map((x) => hostIndex(x.id)).filter((i) => HOSTS[i].segment === z.id && hit(i)) })).filter((g) => g.hosts.length);
    list.replaceChildren(...(groups.length ? groups.flatMap((g) => [h('h3', {}, g.z.label), h('ul', {}, ...g.hosts.map((i) => h('li', {}, h('button', { onclick: () => { dialog.close(); go(i); } }, h('b', {}, HOSTS[i].kind === 'workstation' ? whoShort(HOSTS[i].id) : HOSTS[i].name), h('span', {}, note(i) || HOSTS[i].about)))))]) : [h('p', {}, 'No building with that name. As an attacker you only see the ones you have found.')]));
  };
  const input = h('input', { type: 'search', placeholder: 'Name, team or job', 'aria-label': 'Find a building', oninput: () => paint(input.value), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); list.querySelector('button')?.click(); } } });
  const dialog = h('dialog', { id: 'finder', 'aria-label': 'Find a building' }, h('header', {}, input, h('button', { class: 'plain', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'))), list);
  dialog.addEventListener('close', () => { dialog.remove(); back?.focus(); }); dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.querySelector('#app')!.append(dialog); paint(''); dialog.showModal();
}
