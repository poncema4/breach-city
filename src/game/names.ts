import { personAt } from '../content/inside';
import { HOST_BY_ID } from '../sim/world';

/** What machines and people are called. On its own, because the stories need names before the rules are ready. */
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const host = (id: string) => HOST_BY_ID.get(id)!;
export const name = (id: string) => host(id).name;
/** Where each person works, ready to follow their name. */
const PLACE: Record<string, string> = {
  'dsp-01': 'in route planning', 'dsp-02': 'in truck tracking', 'dsp-03': 'in driver booking', 'dsp-05': 'in late deliveries',
  'sal-01': 'in new customers', 'sal-02': 'in contract renewals', 'sal-03': 'in sales', 'sal-04': 'in regional sales',
  'fin-01': 'in supplier payments', 'fin-02': 'in invoicing', 'fin-03': 'in accounts payable', 'fin-04': 'in payroll', 'fin-05': 'in the head of finance\'s office',
  'hrs-01': 'in hiring', 'hrs-02': 'in benefits', 'hrs-03': 'in training', 'leg-01': 'in contracts', 'leg-02': 'in customs paperwork',
  'itd-01': 'on the help desk', 'itd-02': 'in server administration', 'itd-03': 'in network administration', 'exe-01': 'in the chief executive\'s office', 'exe-02': 'in the operations chief\'s office',
};
const SHARED: Record<string, string> = { 'dsp-04': 'night shift', 'sal-05': 'demo' };
/** A person in full, for the first mention: "Nadia in accounts payable (FIN-03)". Other machines get their name. */
export function whoLong(id: string): string {
  const p = personAt(id);
  return p ? `${p} ${PLACE[id]} (${name(id)})` : the(id);
}
/** Who works at a machine, for a sentence: a first name, a team, or whoever looks after a server. */
export const actor = (id: string): string => personAt(id) ?? (id === 'dsp-04' ? 'the night shift' : id === 'sal-05' ? 'the sales team' : 'an administrator');
/** For tight places: "Nadia, FIN-03". */
export function whoShort(id: string): string {
  const p = personAt(id);
  return p ? `${p}, ${name(id)}` : SHARED[id] ? `${cap(SHARED[id])}, ${name(id)}` : name(id);
}
const CALLED = new Map<string, string>();
/** A machine in the middle of a sentence: "Nadia's laptop (FIN-03)" or "the file server". */
export function the(id: string): string {
  let text = CALLED.get(id);
  if (!text) {
    const h = host(id), p = personAt(id);
    text = h.kind === 'workstation' ? `${p ? `${p}'s` : `the ${SHARED[id]}`} laptop (${h.name})`
      : id === 'storage' ? 'cloud storage' : `the ${/^(VPN|HR|AI) /.test(h.name) ? h.name : h.name[0].toLowerCase() + h.name.slice(1)}`;
    CALLED.set(id, text);
  }
  return text;
}
