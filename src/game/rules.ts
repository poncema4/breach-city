import type { Goal } from './tasks';
import { networkAllows } from '../sim/engine';
import type { DefenseId } from '../sim/types';
import { HOSTS } from '../sim/world';
import { storyOf } from './stories';
import { stepHolds } from './steps';
import { held, host, listed, plural, the, type Act, type Dataset, type KeyId, type State } from './state';

/**
 * The laws of the city. Each question is asked with a set of defenses: the real ones when a move is carried out,
 * and only the ones the attacker has found out about when their options are listed.
 */

export type Protocol = 'admin-share' | 'rdp' | 'file-share' | 'web';
type Defenses = ReadonlySet<DefenseId>;
/** Yes, no because of a defense, or not what this key is for. */
export type Answer = { ok: true; level: 'user' | 'admin' } | { ok: false; by: DefenseId } | undefined;

export function opens(s: State, key: KeyId, to: string, d: Defenses): Answer {
  const h = host(to), yes = (level: 'user' | 'admin' = 'admin'): Answer => ({ ok: true, level }), no = (by: DefenseId): Answer => ({ ok: false, by });
  switch (key) {
    case 'staff': return to === 'files' || to === 'assistant' ? yes('user') : undefined;
    case 'local-admin': return h.kind !== 'workstation' ? undefined : d.has('least-privilege') ? no('least-privilege') : yes();
    case 'helpdesk':
      if (to === 'jump') return d.has('mfa') && !s.deskFooled ? no('mfa') : yes();
      return h.kind === 'workstation' ? yes() : undefined;
    case 'domain-admin':
      if (to === 'jump') return d.has('mfa') && !s.deskFooled ? no('mfa') : yes();
      return h.domainJoined && to !== 'backup' ? yes() : undefined;
    case 'contractor':
      if (to === 'vpn') return d.has('mfa') ? no('mfa') : yes('user');
      return to === 'wms' ? yes('user') : undefined;
    case 'spare': return to !== 'vpn' ? undefined : d.has('mfa') ? no('mfa') : yes('user');
    case 'service': return to === 'wms' || to === 'erp-app' || to === 'erp-db' ? yes() : undefined;
    case 'build-key': return to === 'build' ? yes() : undefined;
    case 'cloud-key': return to !== 'storage' && to !== 'data' && to !== 'vault' ? undefined : d.has('cloud-permissions') ? no('cloud-permissions') : yes();
    case 'port-login': return to === 'tos' || to === 'historian' ? yes() : undefined;
    case 'token': return to === 'storage' ? yes('user') : undefined;
  }
}

export function protocolFor(key: KeyId, to: string): Protocol {
  if (to === 'jump') return 'rdp';
  if (host(to).segment === 'cloud' || to === 'vpn' || key === 'contractor') return 'web';
  if (key === 'staff') return 'file-share';
  return 'admin-share';
}

const island = (id: string) => host(id).segment;
/** The port has a wall of its own, and with it only the watched jump server may cross. */
export const portWall = (from: string, to: string, d: Defenses) => d.has('ot-segmentation') && island(to) === 'port' && island(from) !== 'port' && from !== 'jump';

/** Is an emergency measure cutting this path? The attacker notices these at once, so they are never a surprise. */
export function cutOff(s: State, from: string, to: string): 'bridge' | 'cables' | 'outside' | 'port' | undefined {
  if (from === 'internet') return s.outsideBlocked && island(to) !== 'cloud' ? 'outside' : undefined;
  const a = island(from), b = island(to);
  if (a === b) return undefined;
  if (a === 'cloud' || b === 'cloud') return s.cablesStopped ? 'cables' : undefined;
  // The only road to the port starts on the server island.
  if (a === 'port' || b === 'port') return s.portUp ? 'port' : s.bridgeUp && a !== 'core' && b !== 'core' ? 'bridge' : undefined;
  return s.bridgeUp && (a === 'core' || b === 'core') ? 'bridge' : undefined;
}

export const pathAllowed = (from: string, to: string, p: Protocol, d: Defenses) =>
  from === 'internet' || from === to || (!portWall(from, to, d) && (island(from) === 'cloud' || island(to) === 'cloud' || (island(from) === 'port' && island(to) === 'port') || (island(from) === 'core' && island(to) === 'port') || networkAllows(from, to, p, d)));

/** Public parts of the cloud answer to anyone on the internet who has the right key. */
const PUBLIC_CLOUD = new Set(['storage', 'data', 'cloud-app']);

/** Places that hold data but cannot be steered like a computer. */
const STORES = new Set(['storage', 'data', 'erp-db', 'vault']);

/** The best machine to try from, using only what the attacker knows. */
export function stage(s: State, to: string, p: Protocol): { from?: string; why?: string } {
  const rank = (id: string) => (island(id) === island(to) ? 0 : island(id) === 'core' ? 1 : host(id).dept === 'IT' ? 2 : island(id) === 'office' ? 3 : 4);
  const bases = held(s).filter((id) => id !== to && !STORES.has(id)).sort((a, b) => rank(a) - rank(b));
  const open = bases.filter((id) => !cutOff(s, id, to));
  const good = open.find((id) => pathAllowed(id, to, p, s.knownDefenses));
  if (good) return { from: good };
  if (PUBLIC_CLOUD.has(to)) return { from: 'internet' };
  if (!bases.length) return { why: held(s).includes(to) ? 'You need a second machine to do this from.' : held(s).length ? 'You need a computer to work from. A database or a cloud shelf cannot do this.' : 'You need a machine inside first.' };
  if (!open.length) return { why: cutOff(s, bases[0], to) === 'cables' ? 'The cable cars are stopped. Nothing gets up to the cloud.' : cutOff(s, bases[0], to) === 'port' ? 'The port bridge is up. Nothing crosses until they lower it.' : 'The server bridge is up. Nothing crosses until they lower it.' };
  if (open.every((id) => portWall(id, to, s.knownDefenses))) return { why: 'The port bridge has a guard. Only the admin jump server may cross.' };
  return { why: to === 'jump' ? 'Only IT laptops may use this door. You need one of those first.' : 'Network segmentation stops this kind of traffic from where you are.' };
}

/** Logins sitting in a machine's memory because somebody used them there. */
export function memoryOf(s: State, id: string): KeyId[] {
  const lp = s.defenses.has('least-privilege');
  // Dispatchers work in the terminal system all day, so their laptops remember its login.
  if (s.scenario.id === 'cold-port' && host(id).dept === 'Dispatch') return lp ? ['staff', 'port-login'] : ['staff', 'port-login', 'local-admin'];
  if (host(id).kind === 'workstation') {
    const found: KeyId[] = ['staff'];
    if (!lp) found.push('local-admin');
    if (id === 'itd-01' || (!lp && (id === s.repaired || (s.difficulty === 'guided' && (id === 'fin-03' || id === s.lead))))) found.push('helpdesk');
    if (id === 'itd-02' && !lp) found.push('domain-admin');
    return found;
  }
  if (id === 'jump') return ['helpdesk', 'domain-admin'];
  if (id === 'dc') return ['domain-admin'];
  if (id === 'erp-app') return lp ? ['service'] : ['service', 'domain-admin'];
  if (id === 'wms') return ['service'];
  return [];
}

/** Passwords somebody wrote down in a file, a script or a setting. */
export function writtenOn(s: State, id: string): { keys: KeyId[]; by?: DefenseId } {
  if (id === 'files') return s.defenses.has('least-privilege') && s.infected.get(id) !== 'admin' ? { keys: [], by: 'least-privilege' } : { keys: ['service', 'build-key'] };
  if (id === 'wms' && s.scenario.id === 'cold-port') return { keys: ['service', 'port-login'] };
  if (id === 'intranet' || id === 'wms' || id === 'erp-app') return { keys: ['service'] };
  if (id === 'itd-03' || id === 'cloud-app') return { keys: ['build-key'] };
  if (id === 'build' || id === 'vault') return { keys: ['cloud-key'] };
  return { keys: [] };
}

/** What you find when you look around from here. */
export function neighbours(s: State, id: string): string[] {
  const zone = island(id);
  if (zone === 'cloud') return HOSTS.filter((h) => h.segment === 'cloud').map((h) => h.id);
  if (zone === 'core') return [...HOSTS.filter((h) => h.segment === 'core').map((h) => h.id), 'itd-02', 'assistant', 'tos', ...(id === 'dc' || id === 'jump' ? ['scada', 'historian', 'eng'] : [])];
  if (zone === 'port') return HOSTS.filter((h) => h.segment === 'port').map((h) => h.id);
  if (zone === 'edge') return ['wms', 'intranet', 'files', 'jump', 'patch', 'erp-app', 'itd-01'];
  return [...HOSTS.filter((h) => h.dept === host(id).dept).map((h) => h.id), s.repaired, 'itd-01', 'itd-02', 'itd-03', 'exe-01', 'files', 'intranet', 'jump', 'patch', 'dc', 'assistant', 'erp-app', ...(s.scenario.id === 'cold-port' ? ['tos', 'wms'] : [])];
}

export const DATASETS: Record<Dataset, string> = {
  files: 'company files', 'erp-db': 'the orders database', storage: 'customer documents', data: 'years of customer data', mail: 'company mail',
};

/** What the attackers of this game want. */
export const goals = (s: State): Goal[] => s.aim.goals!(s);

/** In these stories getting data out takes a prepared way out, and choosing it is part of the play. */
export const needsDoor = (s: State) => s.scenario.id === 'trusted-update' || s.scenario.id === 'helpful-assistant';

/** Datasets that count toward this scenario's goal. */
export const wanted = (s: State): Dataset[] => s.aim.data ?? [];

/** Twenty dark machines is a company that has stopped. */
export const wideDark = (s: State) => Object.values(s.status).filter((x) => x === 'encrypted').length >= 20;

/** Share of normal work, in percent, that stops when this machine is off. */
export function importance(id: string): number {
  const h = host(id);
  if (h.kind === 'workstation') return h.dept === 'Leadership' ? 1.2 : 0.9;
  const w: Record<string, number> = { dc: 22, 'erp-app': 14, 'erp-db': 14, wms: 13, files: 9, mail: 9, proxy: 7, vpn: 4, partner: 5, website: 4, 'cloud-app': 6, storage: 5, data: 3, vault: 6, print: 3, tos: 15, scada: 9, historian: 1, eng: 1, gate: 6, crane: 12, reefer: 7, safety: 10 };
  return w[id] ?? 2;
}
export const disruptionOf = (id: string): 0 | 1 | 2 | 3 => { const w = importance(id); return w >= 12 ? 3 : w >= 5 ? 2 : 1; };

/** Work that is stopped because machines are locked or broken. */
function broken(s: State): number {
  let sum = 0;
  for (const id in s.status) sum += s.status[id] === 'encrypted' ? importance(id) : s.status[id] === 'damaged' ? importance(id) / 2 : 0;
  return sum;
}
/** Work that is stopped because somebody switched things off on purpose. A practiced team works around a third of it. */
function switchedOff(s: State): number {
  const by = (k: string) => s.weight.get(k) ?? 1;
  let sum = (s.bridgeUp ? 28 * by('bridge') : 0) + (s.cablesStopped ? 12 * by('cables') : 0) + (s.outsideBlocked ? 38 * by('outside') : 0) + (s.updatesOff ? 1 : 0);
  for (const id in s.status) if (s.status[id] === 'isolated') sum += importance(id) * by(id) * (s.onPaper && host(id).segment === 'port' ? 0.45 : 1);
  sum += (storyOf(s)?.outage?.(s) ?? 0) * by('story');
  return sum * (s.defenses.has('incident-response') ? 0.7 : 1);
}
/** Why work stands still, in one or two sentences. Only what the defender has done or can see. */
export function tollOf(s: State): string | undefined {
  const off = Object.keys(s.status).filter((h) => s.status[h] === 'isolated'), dead = Object.keys(s.status).filter((h) => s.status[h] === 'encrypted' || s.status[h] === 'damaged');
  const why = [s.facts.has('shielded') && 'you shut the partner door, and partners cannot send or fetch files', s.portUp && 'the port bridge is up, and the port waits for its orders', s.paymentsHeld && 'you paused every payment, and suppliers wait for their money', s.bridgeUp && 'the server bridge is up, and most people cannot reach their programs', s.outsideBlocked && 'the outside connection is blocked, and customers cannot get in', s.cablesStopped && 'the cable cars stand still, and nobody reaches the cloud',
    off.length > 0 && `${off.length < 3 ? listed(off.map(the)) : plural(off.length, 'machine')} ${off.length === 1 ? 'is' : 'are'} cut off from the network`, dead.length > 0 && `${plural(dead.length, 'machine')} ${dead.length === 1 ? 'does' : 'do'} not work any more`].filter(Boolean) as string[];
  if (!why.length) return undefined;
  const also = why.length > 1 ? ` Also, ${listed(why.slice(1))}.` : '';
  // The bar still says 100, so nothing has gone down yet.
  if (uptime(s) >= 100) return `Work will go down if this lasts, because ${why[0]}.${also}`;
  return `Work goes down because ${why[0]}.${also} The longer it lasts, the more gets lost.`;
}
/** Percent of normal work that is stopped at this moment. */
export const outage = (s: State) => Math.min(100, broken(s) + switchedOff(s));
/** Work already lost, plus what locked machines will cost from here, plus a first bite for what is switched off right now. */
export const uptime = (s: State) => Math.max(0, Math.round(100 - s.lostWork - broken(s) - switchedOff(s) * 0.25));

/** Can the move still finish, or did the defenders cut something while it was under way? */
export function attackHolds(s: State, a: Act): boolean {
  if (a.kind === 'step') return stepHolds(s, a);
  if (a.kind === 'wait' || a.kind === 'desk') return true;
  if (a.key && !s.keys.has(a.key)) return false;
  if (a.from === 'internet') return !(a.to && (s.status[a.to] === 'isolated' || cutOff(s, 'internet', a.to)));
  if (a.from && !held(s).includes(a.from)) return false;
  if (a.kind === 'wake' && s.updatesOff) return false;
  if (a.kind === 'encrypt' && s.bridgeUp) return false;
  return !(a.from && a.to && a.to !== a.from && (s.status[a.to] === 'isolated' || cutOff(s, a.from, a.to)));
}
