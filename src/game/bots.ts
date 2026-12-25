import type { DefenseId } from '../sim/types';
import { HOSTS } from '../sim/world';
import { leanOf } from './day';
import { disruptionOf } from './rules';
import { taskLean } from './tasks';
import { leanNow } from './surprises';
import { the } from './state';
import { careFor, stepFor, STORIES } from './stories';
import { START } from './defend-moves';
import type { Alert, Game, GameView, HostView, Move, ScenarioId } from './types';

/**
 * The computer players. They decide from a view and a list of moves, exactly what a person gets.
 * The game uses them for the other side, the hints lean on them, and the tests use them as players.
 */

export type Avoid = (moveId: string) => boolean;
/** Another assignment or a special day. The classic game on an ordinary day keeps its own pace. */
const varied = (v: GameView) => v.task.id !== 'classic' || v.today.id !== 'ordinary';
const kindOf = (id: string) => { const i = id.indexOf(':'); return i < 0 ? id : id.slice(0, i); };

/** How much the attacker wants a move. Below 60 means there is nothing useful left to do. */
export function attackScore(m: Move, v: GameView, foe = false): number {
  const base = plainScore(m, v, foe);
  const aim = taskLean(v.scenario.id, v.task.id, m.id), start = aim >= 200 && base > 0 ? Math.max(base, 500) : base;
  // The day and the moment only weigh moves that make sense at all.
  if (start < 60 && m.id !== 'lay-low') return base;
  const more = aim + leanOf(v.today.id, m.id) + leanNow(v.now && { ...v.now, since: 0 }, m, v.heat);
  return m.id === 'lay-low' ? base + more : more ? Math.max(aim <= -500 ? 6 : 61, start + more) : base;
}
/** When to lie low: well before the point where machines get locked. The computer attacker has a scale of its own. */
function plainScore(m: Move, v: GameView, foe: boolean): number {
  const [story, stop, soon, tidy] = foe ? [56, 77, 68, 66] : [50, 60, 52, 48];
  if (m.locked) return -1;
  const kind = kindOf(m.id), at = m.to ?? '', key = m.id.split(':')[1], has = (k: string) => v.keys.some((x) => x.id === k), mine = (h: string) => v.hosts[h].access !== 'none';
  const sc: ScenarioId = v.scenario.id, heat = v.heat, left = v.timeLeft ?? 999, todo = (v.goals ?? []).filter((g) => !g.done).map((g) => g.id);
  const known = (h: string) => v.hosts[h].known, wantsData = sc === 'helpful-assistant', goal = (id: string) => (v.goals ?? []).some((g) => g.id === id), ransom = goal('encrypt');
  const own = stepFor(sc, m.id);
  if (own) return typeof own.want === 'number' ? own.want : own.want(v);
  const port = sc === 'cold-port';
  const stealing = todo.includes('steal') || todo.includes('leverage');
  switch (kind) {
    case 'encrypt': return todo.every((g) => g === 'encrypt') ? 1000 : 2;
    case 'send': return !stealing ? 5 : !ransom || heat < 45 || left < 170 ? 950 : 800;
    case 'drip': return !stealing ? 5 : !ransom || heat >= 45 && left > 170 ? 955 : 810;
    case 'copy': return stealing ? 930 : 5;
    case 'ask-data': return stealing ? 926 : 5;
    case 'rig': return !ransom ? 5 : key === 'patch' && mine('dc') ? 5 : 860;
    case 'wreck': return todo.includes('leverage') ? 850 : todo.includes('backups') ? 890 : 5;
    case 'forge': return stealing ? (sc === 'trusted-update' ? 890 : 700) : 5;
    // One more ordinary step would end it now, so even a packed bundle can wait a little.
    case 'lay-low': return !foe && heat >= 80 && left > 100 ? 942 : !STORIES[sc]?.classic && STORIES[sc] && heat > story && left > 150 ? 915 : left < 150 ? 58 : heat > stop ? 915 : heat > soon ? 660 : 59;
    case 'clean': return heat > tidy ? 905 : 20;
    case 'spare': return heat < 55 ? 610 : 300;
    case 'settle': return 1;
    case 'study': return v.defenses.length ? 100 : v.difficulty === 'expert' ? 695 : 400;
    case 'look': {
      const zone = ZONE.get(at)!;
      const want = zone === 'core' ? ({ invoice: ['backup', 'dc'], 'forgotten-login': ['erp-db', 'dc'], 'trusted-update': ['dc', 'itd-02'], 'helpful-assistant': ['assistant'], 'cold-port': ['tos', 'wms'] } as Partial<Record<ScenarioId, string[]>>)[sc] ?? []
        : zone === 'cloud' ? ['build', 'storage'] : zone === 'edge' ? ['wms', 'intranet'] : port ? ['tos', 'wms'] : ['itd-01', 'files', 'dc'];
      return want.every(known) && (known('jump') || zone === 'cloud' || zone === 'port') ? 30 : 690;
    }
    case 'mail': case 'thread': return Object.values(v.hosts).some((h) => h.access !== 'none') ? 110 : at === 'itd-01' ? 430 : 500;
    case 'poison': return 600;
    case 'research': return 440;
    case 'slip': return 772;
    case 'note': return key === (heat > 25 ? 'document' : 'mail') ? 610 : 590;
    case 'prep': case 'probe': return 620;
    case 'listen': return 760;
    case 'ask-where': return 760;
    case 'remember': return stealing ? 924 : 5;
    case 'ask-wide': return stealing ? 925 : 5;
    case 'door': return v.hosts[m.from!].access === 'none' ? 3 : key === 'quiet' ? 940 : heat < 25 ? 945 : 935;
    case 'support': return 400;
    case 'flaw': return at === 'cloud-app' ? 540 : at === 'website' ? 380 : at === 'patch' ? (ransom && !mine('dc') ? 530 : 40) : has('service') || has('domain-admin') || (port && has('port-login')) ? 30 : 520;
    case 'bait': return has('domain-admin') || has('helpdesk') ? 30 : 450;
    case 'desk': return has('domain-admin') && !ransom ? 30 : 570;
    case 'ask-secrets': return has('build-key') || has('cloud-key') ? 20 : 730;
    case 'wake':
      if (at === 'itd-02') return has('domain-admin') ? 20 : 750;
      if (at === 'itd-01') return has('domain-admin') || has('helpdesk') ? 20 : 600;
      return stealing ? (mine('dc') ? 720 : at === 'exe-01' ? 560 : 550) : 20;
    case 'memory':
      if (port && v.defenses.includes('ot-segmentation') && !has('helpdesk') && at === 'itd-01') return 780;
      if (port) return has('port-login') ? 20 : at.startsWith('dsp') ? 720 : at === 'jump' ? 500 : at === 'wms' ? 300 : 330;
      if (has('domain-admin')) return 20;
      return at === 'jump' ? 870 : at === 'itd-02' ? 790 : at === 'itd-01' ? (has('helpdesk') ? 30 : 780) : at === 'erp-app' ? 700 : at === 'wms' ? (has('service') ? 20 : 400) : has('helpdesk') && has('local-admin') ? 30 : 640;
    case 'search': {
      const service = port ? has('port-login') || (at !== 'wms' && has('service')) : has('service') || has('domain-admin');
      if (at === 'build' || at === 'vault') return has('cloud-key') ? 20 : 800;
      if (at === 'cloud-app') return has('build-key') || has('cloud-key') ? 20 : 720;
      if (at === 'files') return wantsData ? (has('build-key') || has('cloud-key') ? 20 : 700) : service ? 20 : 620;
      if (at === 'itd-03') return wantsData && !has('build-key') && !has('cloud-key') ? 690 : 20;
      return service ? 20 : 660;
    }
    case 'go': {
      if (at === 'vpn') return key === 'spare' ? 620 : 600;
      if (at === 'tos') return 893;
      if (at === 'historian') return v.goals?.[0].done || v.defenses.includes('immutable-backups') ? 20 : 870;
      if (port) return at === 'jump' ? (v.defenses.includes('ot-segmentation') ? 770 : 120) : at === 'wms' ? (has('port-login') ? 200 : 700) : at === 'itd-01' ? (has('helpdesk') ? 20 : v.defenses.includes('ot-segmentation') ? 735 : 90) : v.hosts[at].facts.some((f) => f.label === 'Repair sticker') ? 100 : 25;
      if (at === 'dc') return ransom || todo.includes('domain') || wantsData || (sc === 'trusted-update' && stealing) ? 880 : 20;
      if (at === 'erp-db') return stealing && sc === 'forgotten-login' ? 900 : 15;
      if (at === 'storage' || at === 'data') return wantsData ? 900 : 15;
      if (at === 'build') return wantsData && !has('cloud-key') ? 740 : 15;
      if (at === 'assistant') return wantsData ? 650 : 15;
      if (at === 'vault') return 20;
      if (at === 'files') return stealing && sc !== 'forgotten-login' && !wantsData ? (mine('dc') || sc === 'trusted-update' ? 870 : 610) : has('service') || has('domain-admin') ? 20 : 580;
      if (at === 'jump') return has('domain-admin') ? (mine('dc') ? 20 : 300) : 760;
      if (has('domain-admin')) return 20;
      if (at === 'itd-02') return 745;
      if (at === 'itd-01') return has('helpdesk') ? 30 : 735;
      if (at === 'erp-app') return 692;
      if (at === 'wms') return has('service') ? 25 : 500;
      if (at === 'itd-03') return wantsData && !has('build-key') ? 685 : 25;
      return v.hosts[at].facts.some((f) => f.label === 'Repair sticker') && !has('helpdesk') ? 650 : 25;
    }
    default: return 0;
  }
}

type Own = 'cold-port' | 'help-desk-call' | 'familiar-face' | 'unlocked-window';
/** The newer cases bring their own shop. */
function fromStories<T>(get: (s: NonNullable<(typeof STORIES)[Own]>) => T): Record<Own, T> {
  return Object.fromEntries(Object.entries(STORIES).map(([id, s]) => [id, get(s!)])) as Record<Own, T>;
}

/** What the hints buy first in each story, with the reason. */
export const FIRST_BUY: Record<ScenarioId, { id: DefenseId; text: string; because: string }[]> = {
  invoice: [
    { id: 'edr', text: 'Start with something that tells you when passwords are being stolen.', because: 'stolen passwords carry this attack from one machine to the next' },
    { id: 'least-privilege', text: 'Make sure one lost laptop does not open all the others.', because: 'it keeps powerful logins off the laptop they get into first' },
    { id: 'email-filtering', text: 'This story arrives by email, so check attachments before people do.', because: 'this attack begins with an email' },
    { id: 'immutable-backups', text: 'Whatever happens, keep a copy nobody can delete.', because: 'they want your backups gone before they lock anything' }],
  'forgotten-login': [
    { id: 'mfa', text: 'A second check at the gate makes a leaked password useless.', because: 'this attack begins with a password that leaked' },
    { id: 'edr', text: 'Something should watch the machines behind the gate too.', because: 'it notices them once they are inside' },
    { id: 'immutable-backups', text: 'Whatever happens, keep a copy nobody can delete.', because: 'locked machines can be rebuilt only from a copy' }],
  'trusted-update': [
    { id: 'vendor-risk', text: 'You trust your suppliers, so test what they send.', because: 'this attack hides in something a supplier sends' },
    { id: 'edr', text: 'A quiet intruder needs a watchful guard on every machine.', because: 'this intruder is quiet, and somebody has to watch the machines' },
    { id: 'logging', text: 'Good records make quiet steps visible.', because: 'quiet steps show up only in good records' }],
  'helpful-assistant': [
    { id: 'ai-guardrails', text: 'Assume the assistant can be fooled, and limit what it can do when it is.', because: 'this attack talks to the assistant first' },
    { id: 'cloud-permissions', text: 'Limit what one stolen cloud key can open.', because: 'one key or one question should not open all customer data' },
    { id: 'logging', text: 'Good records make quiet steps visible.', because: 'the assistant leaves few other traces' }],
  ...fromStories((x) => x.buys),
};
/** Defenses that stand in the way of something each story is known to try. */
export const FITS: Record<ScenarioId, DefenseId[]> = {
  invoice: ['edr', 'least-privilege', 'immutable-backups', 'email-filtering', 'mfa', 'segmentation', 'app-allowlisting', 'patching', 'incident-response', 'logging'],
  'forgotten-login': ['mfa', 'edr', 'immutable-backups', 'segmentation', 'least-privilege', 'patching', 'logging', 'incident-response'],
  'trusted-update': ['vendor-risk', 'edr', 'logging', 'least-privilege', 'segmentation', 'incident-response', 'mfa'],
  'helpful-assistant': ['ai-guardrails', 'cloud-permissions', 'logging', 'patching', 'incident-response'],
  ...fromStories((x) => x.fits),
};

export const BUY_ORDER: Record<ScenarioId, DefenseId[]> = {
  invoice: ['edr', 'least-privilege', 'immutable-backups', 'email-filtering', 'mfa', 'incident-response', 'logging'],
  'forgotten-login': ['mfa', 'edr', 'incident-response', 'logging', 'least-privilege'],
  'trusted-update': ['vendor-risk', 'edr', 'logging', 'incident-response', 'least-privilege'],
  'helpful-assistant': ['ai-guardrails', 'cloud-permissions', 'logging', 'incident-response', 'patching'],
  ...fromStories((x) => x.shop),
};

const ZONE = new Map(HOSTS.map((h) => [h.id, h.segment as string]));
/** The words a finding uses for each machine. */
const CALLED = new Map(HOSTS.map((h) => [h.id, the(h.id)]));

const alertScore = (a: Alert, v: GameView) => ({ high: 900, medium: 820, low: 700 })[a.severity] + Math.min(50, (v.minute - a.minute) / 2);

interface Room { open: Alert[]; proven: Alert[]; hot: HostView[]; cut: HostView[]; findings: string; latest: number }
const rooms = new WeakMap<GameView, Room>();
/** What the whole picture says. Worked out once for each view, because every move asks. */
function readRoom(v: GameView): Room {
  let r = rooms.get(v);
  if (!r) {
    const proven = v.alerts.filter((a) => a.finding?.includes('Someone else controls')), hosts = Object.values(v.hosts);
    r = { open: v.alerts.filter((a) => a.state === 'new'), proven, hot: hosts.filter((h) => h.status === 'compromised'), cut: hosts.filter((h) => h.status === 'isolated'), findings: proven.map((a) => a.finding ?? '').join(' '), latest: Math.max(-1, ...proven.map((a) => a.minute)) };
    rooms.set(v, r);
  }
  return r;
}

/** How much a careful defender wants a move. Below 100 means it is better to watch and wait. */
export function defendScore(m: Move, v: GameView): number {
  if (m.locked) return -1;
  const kind = kindOf(m.id);
  const care = careFor(v.scenario.id, m.id);
  if (care) return care.want(v);
  const { open } = readRoom(v), waiting = open.filter((a) => a.host === m.to);
  // The person at the desk can explain an odd login faster than any search.
  if (kind === 'call') { const a = waiting.find((x) => x.ask); return a ? alertScore(a, v) + 30 : 1; }
  if (kind === 'isolate') return v.hosts[m.to!].status === 'compromised' ? 1000 - (m.disruption ?? 0) : waiting.some((a) => a.urgent) ? 995 : -1;
  const arg = m.id.split(':')[1] ?? '', at = m.to ?? '', { proven, hot, cut, findings } = readRoom(v);
  const trouble = proven.length > 0 || hot.length > 0;
  const named = (id: string) => findings.includes(CALLED.get(id)!);
  switch (kind) {
    case 'disable': return 980;
    case 'check': {
      const a = v.alerts.find((x) => x.id === arg)!;
      // What you promised to protect comes a little earlier, and never before a cut that cannot wait.
      const plain = alertScore(a, v) + (named(a.host) ? 60 : 0);
      return a.host === v.want && v.task.id !== 'classic' ? Math.max(plain, Math.min(plain + 45, 960)) : plain;
    }
    // Only what happened there after the last cleaning or search is a reason to go back.
    case 'look': return trouble && v.hosts[at].facts.some((f) => f.label === 'Evidence') && v.hosts[at].status !== 'compromised' ? 910 : v.hosts[at].status === 'suspicious' ? 80 : 5;
    case 'reset': {
      if (hot.length) return 10;
      if (arg === 'admins') return /Administrator passwords|records were erased/.test(findings) ? 760 : 10;
      return arg === 'programs' ? (/Keys that programs/.test(findings) ? 750 : 10) : 10;
    }
    case 'restore': return v.hosts[at].status === 'isolated' ? 600 + (varied(v) ? [0, 0, 150, 260] : [0, 0, 100, 200])[disruptionOf(at)] : 5;
    case 'lock-backups': return trouble && v.scenario.id !== 'helpful-assistant' && v.scenario.id !== 'trusted-update' ? 680 : 20;
    case 'stop-updates': return v.scenario.id === 'trusted-update' && trouble && !v.defenses.includes('vendor-risk') && !/first got in/.test(findings) ? 690 : 1; // who has tested the updates, or has found another door, looks elsewhere
    case 'hunt': return trouble ? (cut.concat(hot).some((h) => ZONE.get(h.id) === arg) ? 640 : 400) : v.scenario.id === 'cold-port' && (arg === 'port' || arg === 'edge') ? 92 : 90;
    case 'lower-bridge': case 'start-cables': case 'open-outside': return hot.length ? 5 : 650;
    default: return 1;
  }
}

export const best = (moves: Move[], score: (m: Move) => number): { move?: Move; score: number } => {
  let move: Move | undefined, top = -Infinity;
  for (const m of moves) { const x = score(m); if (x > top) { top = x; move = m; } }
  return { move, score: top };
};

/** Plays a whole attack through the public interface. `avoid` rules out moves, to prove other routes work. */
export function playAttack(g: Game, avoid: Avoid = () => false): number {
  let n = 0;
  for (; n < 200 && g.view().phase !== 'over'; n++) {
    const v = g.view(), pick = best(g.moves(), (m) => (avoid(m.id) ? 0 : attackScore(m, v)));
    g.play(pick.move!.id);
  }
  return n;
}

/** A careful defender: buys what fits the danger, checks alerts, cuts off only what is proven, then cleans up. */
export function playDefense(g: Game): number {
  for (const d of BUY_ORDER[g.view().scenario.id]) { const m = g.moves().find((x) => x.id === `buy:${d}`); if (m && !m.locked) g.play(m.id); }
  g.play(START);
  let n = 0;
  const last = new Map<string, number>();
  for (; n < 600 && g.view().phase !== 'over'; n++) {
    const v = g.view(), pick = best(g.moves(), (m) => (resting(v, m.id, last.get(m.id)) ? -1 : defendScore(m, v)));
    if (pick.score < 85) { g.advance(5); continue; }
    if (!stillOpen(g.play(pick.move!.id))) last.set(pick.move!.id, v.minute);
  }
  return n;
}
/** The work left the question open, so a sensible person does it again. */
export const unclear = (e: { title: string }) => /^(You are not sure|That did not work)/.test(e.title);
/** Unless a colleague has settled it in the meantime. */
export const stillOpen = (events: { title: string }[]) => events.some(unclear) && !events.some((e) => e.title === 'A colleague looks with you');
/** Whether a job was done so recently that doing it again needs a new reason. A new alert is one for a call, and a new proof is one for a hunt. */
export function resting(v: GameView, id: string, last: number | undefined): boolean {
  if (last === undefined) return false;
  const gone = v.minute - last;
  if (/^(ring|recall):/.test(id) && v.alerts.some((a) => a.state === 'new' && a.minute > last)) return false;
  if (id.startsWith('hunt') && readRoom(v).latest <= last) return gone < 200;
  return gone < REPEAT(id);
}
/** Minutes before doing the same slow thing again is worth it. */
export const REPEAT = (id: string) => (/^(ring|recall|warn|hold|release|signout):/.test(id) ? 45 : id.startsWith('hunt') ? 80 : id.startsWith('reset') ? 240 : id.startsWith('look') ? 60 : 0);
