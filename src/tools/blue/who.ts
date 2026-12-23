import { insideOf, personAt } from '../../content/inside';
import { HOSTS } from '../../sim/world';

/** The real people and machines of Orlo Freight, so a puzzle talks about the city outside the panel. */
export interface Staff { id: string; first: string; full: string; host: string; dept: string }
export const STAFF: Staff[] = HOSTS.filter((x) => x.kind === 'workstation').flatMap((x) => {
  const first = personAt(x.id); if (!first) return [];
  const full = insideOf(x.id).floors.flatMap((f) => f.items).find((i) => i.kind === 'person' && i.name.startsWith(first))?.name.split(',')[0] ?? first;
  return [{ id: x.id, first, full, host: x.name, dept: x.dept }];
});
export const PEOPLE = STAFF.map((x) => x.first);
export const byName = new Map(STAFF.map((x) => [x.first, x]));
export const machines = (...zones: string[]) => HOSTS.filter((x) => zones.includes(x.segment)).map((x) => x.name);
/** "Nadia's laptop", "FIN-03", "the file server", "the HR system". */
export const the = (id?: string) => { const x = HOSTS.find((q) => q.id === id), p = STAFF.find((q) => q.id === id); return p ? `${p.first}'s laptop` : !x ? 'the network' : x.kind === 'workstation' ? x.name : `the ${/^[A-Z]{2}/.test(x.name) ? x.name : x.name[0].toLowerCase() + x.name.slice(1)}`; };
