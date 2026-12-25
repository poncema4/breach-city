import { attackScore } from './bots';
import { careFor, stepFor, STORIES } from './stories';
import { plural, the } from './state';
import type { GameEvent, GameView, Move } from './types';

/** Guided play asks before it tells: a question and three different things to do. */

const kindOf = (id: string) => { const i = id.indexOf(':'); return i < 0 ? id : id.slice(0, i); };

/** A small mix of numbers, so the same turn always shuffles the same way. */
const mix = (a: number, b: number) => { let x = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 1597334677); x ^= x >>> 15; x = Math.imul(x, 2246822519); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

/** Kinds of work where another target is the same plan again. */
const SAME = new Set(['send-document', 'take-over-laptop', 'take-passwords', 'search-notes', 'look-around', 'wake-copy', 'wipe-tracks', 'hidden-orders', 'check-alert', 'call-person', 'search-machine', 'cut-off', 'reconnect', 'rebuild', 'hunt', 'reset-passwords']);
/** What makes a choice different from another one. Steps of a story are always their own idea. */
export const ideaOf = (scenario: GameView['scenario']['id'], m: Move) => (SAME.has(m.family ?? '') && !stepFor(scenario, m.id) && !careFor(scenario, m.id) ? m.family! : m.id);
/** One move for each idea, the best target of each. Three doors to the same plan are not three choices. */
function ideas(idea: (m: Move) => string, moves: Move[], taken: string[], score: (m: Move) => number): Move[] {
  const byIdea = new Map<string, Move>();
  for (const m of moves) { const old = byIdea.get(idea(m)); if (!taken.includes(idea(m)) && (!old || score(m) > score(old))) byIdea.set(idea(m), m); }
  return [...byIdea.values()].sort((a, b) => score(b) - score(a));
}

/** Slower, riskier or mistimed moves that somebody might honestly pick. Never one that throws the game away. */
function others(v: GameView, moves: Move[], best: Move): Move[] {
  const idea = (m: Move) => ideaOf(v.scenario.id, m), open = moves.filter((m) => !m.locked && m.id !== best.id && !['settle', 'encrypt', 'open-doors'].includes(m.id) && m.family !== 'sell-defense');
  if (v.phase === 'prepare') return open;
  if (v.side === 'attacker') {
    // Someone who already stands on a server does not need another first step.
    const deep = Object.values(v.hosts).some((h) => h.access !== 'none' && !/^[a-z]{3}-\d\d$/.test(h.id));
    const calm = open.filter((m) => !(v.heat > 65 && (m.noise ?? 0) >= 2) && !(deep && m.group === 'get-in' && !stepFor(v.scenario.id, m.id)));
    return ideas(idea, calm, [idea(best)], (m) => attackScore(m, v)).slice(0, 4);
  }
  const at = best.to, want: string[] = [], alerts = v.alerts.filter((a) => a.state === 'new' && a.host !== at);
  const own = v.alerts.find((a) => a.state === 'new' && a.host === at);
  switch (kindOf(best.id)) {
    case 'check': want.push(`isolate:${at}`, `call:${at}`, `look:${at}`); break;
    case 'call': want.push(...(own ? [`check:${own.id}`] : []), `isolate:${at}`, `look:${at}`); break;
    case 'isolate': want.push(...(own ? [`check:${own.id}`] : []), `call:${at}`, 'reset:admins', 'raise-bridge', 'block-outside'); break;
    case 'restore': want.push(`reconnect:${at}`, 'check-backups'); break;
    case 'look': want.push(`isolate:${at}`, `call:${at}`); break;
    case 'reset': want.push('block-outside', 'lock-backups', 'raise-bridge'); break;
    case 'disable': want.push('reset:staff', 'review-accounts', 'block-outside'); break;
    default: want.push('raise-bridge', 'check-backups', 'reset:staff');
  }
  // What only this story offers is usually the more interesting alternative.
  want.unshift(...(STORIES[v.scenario.id]?.cares ?? []).filter((c) => c.id !== best.id && c.id !== 'raise-port').map((c) => c.id));
  // Which of two alarms comes first is a real question, so a second alert goes to the front.
  want.unshift(...alerts.slice(-1).map((a) => `check:${a.id}`));
  want.push('hunt:office', 'hunt:core', 'check-backups', 'review-accounts');
  const seen = new Set([kindOf(best.id) === 'check' ? '' : idea(best)]), out: Move[] = [];
  for (const id of want) { const m = open.find((x) => x.id === id); if (m && !seen.has(idea(m)) && !out.includes(m)) { out.push(m); seen.add(idea(m)); } }
  return out.slice(0, 4);
}

export function choicesFor(v: GameView, moves: Move[], bestId: string, turn: number): string[] | undefined {
  const best = moves.find((m) => m.id === bestId);
  if (!best || best.id === 'open-doors') return undefined;
  const all = others(v, moves, best), twin = v.side === 'defender' && all[0]?.id.startsWith('check:') && kindOf(bestId) === 'check' ? all[0].id : undefined;
  const pool = all.filter((m) => m.id !== twin).map((m, i) => ({ id: m.id, r: mix(turn, i) })).sort((a, b) => a.r - b.r).map((x) => x.id);
  const pair = (twin ? [twin, ...pool] : pool).slice(0, 2);
  if (pair.length < 2) return undefined;
  return [bestId, ...pair].map((id, i) => ({ id, r: mix(turn + 77, i) })).sort((a, b) => a.r - b.r).map((x) => x.id);
}

// ---------------------------------------------------------------- questions

const AFTER_BLOCK: Record<string, string> = {
  'email-filtering': 'The filter caught your document. How do you get in now?', mfa: 'The door wants a physical key. What now?', segmentation: 'A wall inside the network stopped you. How do you get around it?',
  'least-privilege': 'That password opens nothing else. Where do you look for a better one?', patching: 'They fixed that hole. What else could work?', 'app-allowlisting': 'Your program was not on their list. What now?',
  'vendor-risk': 'They tested your update and threw it away. What now?', 'ai-guardrails': 'The assistant did not fall for it. How else can you reach the data?', 'cloud-permissions': 'The assistant may not open that. Where else could a key be?',
  'ot-segmentation': 'The port bridge has a guard. How else can you get there?', 'emergency-patching': 'They boarded up the window. What now?', 'data-cleanup': 'The shelves are almost empty. What now?', 'desk-checks': 'The help desk asked for proof. How else do you get a login?',
  'phishing-resistant': 'There is no code to steal here. Who could still let you in?', 'call-back': 'They want to call back before they pay. What now?', 'two-approvers': 'A second person has to agree. What now?',
  'immutable-backups': 'The backups will not go away. What else gives you power over them?', logging: 'Your tracks were copied before you wiped them. What now?', 'incident-response': 'The help desk called the real person. What now?',
};
const ASK: Record<string, string> = {
  mail: 'You are outside, and they are at work. How do you get in?', thread: 'Strange attachments get caught here. How do you get in?', probe: 'The assistant answers everyone. Where do you start?', prep: 'You are inside the supplier. What comes first?',
  poison: 'You know how their updates are built. What now?', support: 'The update did not get through. How else can you get in?', note: 'You know what the assistant reads. How do you reach it?', listen: 'Your copy is asleep on many machines. What now?',
  look: 'You hold a machine, but you see very little. What now?', study: 'You are in. What next?', memory: 'You are inside a machine that people use every day. What now?', search: 'People write things down. What do you try here?',
  wake: 'Your sleeping copies are waiting. Which step next?', go: 'You hold a login that opens more doors. Where do you go?', flaw: 'You need a new way forward. What do you try?', bait: 'The direct way is shut. How do you reach IT?', desk: 'You have the password but not the key. What now?',
  'ask-where': 'The assistant listens to you now. What do you ask first?', 'ask-secrets': 'The assistant can read almost everything. What do you ask for?', 'ask-data': 'You know where the data is. What do you ask for?', 'ask-wide': 'You need every document, not three. How?', remember: 'It gave you very little, and soon it forgets you. What now?',
  copy: 'What you came for is right in front of you. What now?', door: 'The bundle is packed. How does it leave?', send: 'The bundle is ready to go. How do you play it?', drip: 'The bundle is ready to go. How do you play it?', forge: 'You hold the server that vouches for people. What now?',
  wreck: 'You hold the biggest key in the city. What comes first?', rig: 'Every machine would obey you now. What comes first?', encrypt: 'Everything is in place. What now?', clean: 'People are getting suspicious. What do you do?', spare: 'You could be thrown out at any moment. How do you prepare?', 'lay-low': 'Is this the moment for another step?',
};

export function questionFor(v: GameView, best: Move, last?: GameEvent): string {
  const own = stepFor(v.scenario.id, best.id) ?? careFor(v.scenario.id, best.id);
  const kind = kindOf(best.id), at = best.to;
  if (v.side === 'attacker') {
    if (kind === 'go' && v.hosts[at!].access === 'user') return `You are only a guest on ${the(at!)}. What now?`;
    if (last?.outcome === 'blocked' && last.side === 'attacker' && last.by && AFTER_BLOCK[last.by]) return AFTER_BLOCK[last.by];
    if (last?.side === 'defender' && last.effects.some((e) => e.status === 'isolated')) return `They cut off ${the(last.effects[0].host)}. What now?`;
    return own?.words.ask ?? ASK[kind] ?? 'What do you do next?';
  }
  if (v.phase === 'prepare') return v.defenses.length ? `You have ${plural(v.budget, 'point')} left. What else matters most?` : 'You cannot afford everything. What comes first?';
  if (own) return own.words.ask;
  const mine = v.alerts.find((a) => a.state === 'new' && a.host === at), rest = v.alerts.filter((a) => a.state === 'new' && a.host !== at), other = rest.at(-1);
  if (mine?.urgent) return `${mine.title}. What do you do?`;
  if (['check', 'call'].includes(kind) && other && at) return `${rest.length > 1 ? 'Several alerts are waiting. They include' : 'Two alerts are waiting, about'} ${the(at)} and ${the(other.host)}. What comes first?`;
  switch (kind) {
    case 'call': return `Something odd came in about ${the(at!)}. What do you do?`;
    case 'check': return `An alert came in about ${the(at!)}. What do you do?`;
    case 'isolate': return `You have proof of an intruder on ${the(at!)}. What now?`;
    case 'look': return `The evidence points at ${the(at!)}. What do you do?`;
    case 'restore': return `${the(at!)[0].toUpperCase()}${the(at!).slice(1)} is cut off, and people are waiting. What now?`;
    case 'reset': return 'They stole passwords, and those still work. What do you do?';
    case 'disable': return 'They came in with an account nobody needs. What now?';
    case 'hunt': return 'You found one intruder. Are there more?';
    case 'lock-backups': return 'Somebody is after this company. What do you protect next?';
    case 'stop-updates': return 'The danger may have come in with an update. What now?';
    default: return 'It looks calmer now. What do you do?';
  }
}
