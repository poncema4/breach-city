import { attackScore, defendScore } from './bots';
import { the } from './state';
import type { GameEvent, GameView, Move } from './types';

/** Guided play asks before it tells: a question, three things to do, and a word about the one that was picked. */

const kindOf = (id: string) => { const i = id.indexOf(':'); return i < 0 ? id : id.slice(0, i); };
const scoreOf = (m: Move, v: GameView) => (v.side === 'attacker' ? attackScore(m, v) : defendScore(m, v));

/** A small mix of numbers, so the same turn always shuffles the same way. */
const mix = (a: number, b: number) => { let x = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 1597334677); x ^= x >>> 15; x = Math.imul(x, 2246822519); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

/** Slower, riskier or mistimed moves that somebody might honestly pick. Never one that throws the game away. */
function others(v: GameView, moves: Move[], best: Move): Move[] {
  const open = moves.filter((m) => !m.locked && m.id !== best.id && m.id !== 'settle' && m.id !== 'encrypt' && m.id !== 'open-doors');
  if (v.phase === 'prepare') return open;
  if (v.side === 'attacker') {
    const calm = open.filter((m) => !(v.heat > 65 && (m.noise ?? 0) >= 2));
    const useful = calm.map((m) => ({ m, x: attackScore(m, v) })).sort((a, b) => b.x - a.x);
    const spread: Move[] = [], families = new Set([best.family ?? best.id]);
    for (const { m, x } of useful) if (x >= 30 && !families.has(m.family ?? m.id)) { spread.push(m); families.add(m.family ?? m.id); }
    for (const { m, x } of useful) if (x >= 30 && !spread.includes(m)) spread.push(m);
    for (const { m } of useful) if (!spread.includes(m)) spread.push(m);
    return spread.slice(0, 4);
  }
  const at = best.to, want: string[] = [], alerts = v.alerts.filter((a) => a.state === 'new' && `check:${a.id}` !== best.id);
  const zone = open.find((m) => m.id.startsWith('hunt:'))?.id;
  switch (kindOf(best.id)) {
    case 'check': want.push(`isolate:${at}`, `call:${at}`, `look:${at}`); break;
    case 'isolate': want.push(`call:${at}`, 'reset:admins', 'raise-bridge', 'block-outside'); break;
    case 'restore': want.push(`reconnect:${at}`, 'check-backups'); break;
    case 'look': want.push(`isolate:${at}`, `call:${at}`); break;
    case 'reset': want.push('reset:staff', 'block-outside', 'lock-backups'); break;
    case 'disable': want.push('reset:staff', 'review-accounts', 'block-outside'); break;
    default: want.push('raise-bridge', 'check-backups', 'reset:staff');
  }
  want.push(...alerts.slice(-2).map((a) => `check:${a.id}`), ...(zone ? [zone] : []), 'hunt:office', 'hunt:core', 'check-backups', 'review-accounts');
  return [...new Set(want)].map((id) => open.find((m) => m.id === id)).filter((m): m is Move => !!m).slice(0, 4);
}

export function choicesFor(v: GameView, moves: Move[], bestId: string, turn: number): string[] | undefined {
  const best = moves.find((m) => m.id === bestId);
  if (!best || best.id === 'open-doors') return undefined;
  const pool = others(v, moves, best).map((m, i) => ({ id: m.id, r: mix(turn, i) })).sort((a, b) => a.r - b.r).slice(0, 2).map((x) => x.id);
  if (pool.length < 2) return undefined;
  return [bestId, ...pool].map((id, i) => ({ id, r: mix(turn + 77, i) })).sort((a, b) => a.r - b.r).map((x) => x.id);
}

// ---------------------------------------------------------------- questions

const AFTER_BLOCK: Record<string, string> = {
  'email-filtering': 'The filter caught your document. How do you get in now?', mfa: 'The door wants a physical key. What now?', segmentation: 'A wall inside the network stopped you. How do you get around it?',
  'least-privilege': 'That password opens nothing else. Where do you look for a better one?', patching: 'They fixed that hole. What else could work?', 'app-allowlisting': 'Your program was not on their list. What now?',
  'vendor-risk': 'They tested your update and threw it away. What now?', 'ai-guardrails': 'The assistant did not fall for it. How else can you reach the data?', 'cloud-permissions': 'The assistant may not open that. Where else could a key be?',
  'immutable-backups': 'The backups will not go away. What else gives you power over them?', logging: 'Your tracks were copied before you wiped them. What now?', 'incident-response': 'The help desk called the real person. What now?',
};
const ASK: Record<string, string> = {
  mail: 'You are outside, and they are at work. How do you get in?', thread: 'Strange attachments get caught here. How do you get in?', probe: 'The assistant answers everyone. Where do you start?', prep: 'You are inside the supplier. What comes first?',
  poison: 'You know how their updates are built. What now?', support: 'The update did not get through. How else can you get in?', note: 'You know what the assistant reads. How do you reach it?', listen: 'Your copy is asleep on many machines. What now?',
  look: 'You hold a machine, but you see very little. What now?', study: 'You are in, and it is quiet. What next?', memory: 'You are inside a machine that people use every day. What now?', search: 'People write things down. What do you try here?',
  wake: 'Your sleeping copies are waiting. Which step next?', go: 'You hold a login that opens more doors. Where do you go?', flaw: 'You need a new way forward. What do you try?', bait: 'The direct way is shut. How do you reach IT?', desk: 'You have the password but not the key. What now?',
  'ask-where': 'The assistant listens to you now. What do you ask first?', 'ask-secrets': 'The assistant can read almost everything. What do you ask for?', 'ask-data': 'You know where the data is. What do you ask for?', 'ask-wide': 'You need every document, not three. How?', remember: 'It gave you very little, and soon it forgets you. What now?',
  copy: 'What you came for is right in front of you. What now?', door: 'The bundle is packed. How does it leave?', send: 'The bundle is ready to go. How do you play it?', drip: 'The bundle is ready to go. How do you play it?', forge: 'You hold the server that vouches for people. What now?',
  wreck: 'You hold the biggest key in the city. What comes first?', rig: 'Every machine would obey you now. What comes first?', encrypt: 'Everything is in place. What now?', clean: 'People are getting suspicious. What do you do?', spare: 'You could be thrown out at any moment. How do you prepare?', 'lay-low': 'They are close behind you. What do you do?',
};

export function questionFor(v: GameView, best: Move, last?: GameEvent): string {
  const kind = kindOf(best.id), at = best.to;
  if (v.side === 'attacker') {
    if (last?.outcome === 'blocked' && last.side === 'attacker' && last.by && AFTER_BLOCK[last.by]) return AFTER_BLOCK[last.by];
    if (last?.side === 'defender' && last.effects.some((e) => e.status === 'isolated')) return `They cut off ${the(last.effects[0].host)}. What now?`;
    return ASK[kind] ?? 'What do you do next?';
  }
  if (v.phase === 'prepare') return v.defenses.length ? `You have ${v.budget} points left. What else matters most?` : 'You cannot afford everything. What comes first?';
  switch (kind) {
    case 'check': return `An alert came in about ${the(at!)}. What do you do?`;
    case 'isolate': return `You have proof of an intruder on ${the(at!)}. What now?`;
    case 'look': return `The evidence points at ${the(at!)}. What do you do?`;
    case 'restore': return `${the(at!)[0].toUpperCase()}${the(at!).slice(1)} is cut off, and people are waiting. What now?`;
    case 'reset': return 'They stole passwords, and those still work. What do you do?';
    case 'disable': return 'They came in with an account nobody needs. What now?';
    case 'hunt': return 'You found one intruder. Are there more?';
    case 'lock-backups': return 'Someone has been inside. What do you protect next?';
    case 'stop-updates': return 'The danger may have come in with an update. What now?';
    default: return 'It looks calmer now. What do you do?';
  }
}

// ---------------------------------------------------------------- what the choice was worth

const GOOD: Record<string, string> = {
  mail: 'Good target. This person opens files from strangers as part of the job.', thread: 'Good thinking. People trust a conversation they are already in.', probe: 'Smart start. Now you know what it reads.', prep: 'Patient, and worth it. A fake only works when it matches the real thing.',
  poison: 'Strong move. Nobody questions a box from someone they trust.', support: 'Reasonable. A real login opens the door without breaking anything.', note: 'Good idea. The assistant reads text that people would skip.', listen: 'Good. Choosing one machine is safer than waking them all.',
  look: 'Right. You cannot use a door you have not seen.', study: 'Careful play. Knowing the walls saves you from running into them.', memory: 'Good instinct. People leave their logins behind without knowing it.', search: 'Good choice. Reading files looks like ordinary work.',
  wake: 'Good pick. This machine is worth the risk of waking up.', go: 'Good step. The right login beats any trick.', flaw: 'Good try. A hole nobody fixed needs no password.', bait: 'Clever. People carry things past walls that stop computers.', desk: 'Bold and sensible. The lock is strong, so you go for the person.',
  'ask-where': 'Right order. First learn where things are, then ask for them.', 'ask-secrets': 'Strong move. A key opens more than any single file.', 'ask-data': 'Worth asking. Even a small answer shows how it thinks.', 'ask-wide': 'Good. You changed the story, and the story is all it checks.', remember: 'Good. A helper that remembers you keeps helping.',
  copy: 'Right. Pack it while nobody is looking.', door: 'Good order. A bundle needs a way out before it can leave.', send: 'Good timing. Being fast matters more than being quiet now.', drip: 'Good call. Slow and small is hard to spot.', forge: 'Strong move. A forged pass opens doors no password would.',
  wreck: 'Right. As long as they can recover, they have no reason to pay.', rig: 'Right order. Prepare first and strike once.', encrypt: 'This is the moment you built up to.', clean: 'Good. Fewer traces mean fewer questions.', spare: 'Good habit. Plan for the day they find you.', 'lay-low': 'Wise. Sometimes the best move is none at all.',
  buy: 'Good choice for this story. It answers the way this attack usually begins or spreads.', check: 'Right. Find out first, then act.', isolate: 'Right. You had proof, and every minute counted.', disable: 'Right. An account nobody uses is only useful to an intruder.', reset: 'Good timing. The stolen passwords are worthless now.',
  restore: 'Right. Clean it first, then give it back.', hunt: 'Good instinct. One intruder on one machine is rare.', 'lock-backups': 'Good thinking. Whatever happens next, you can rebuild.', 'stop-updates': 'Good. That keeps sleeping copies asleep.', 'lower-bridge': 'Right. The danger passed, and people need to work.', 'open-outside': 'Right. The danger passed, and people need to work.', 'start-cables': 'Right. The danger passed, and people need to work.',
};
const WEAK: Record<string, string> = {
  mail: 'It can work, but another step would have brought you further right now.', thread: 'It can work, but it takes long, and you had something better at hand.', flaw: 'It can work, but it is loud. There was a quieter way.', look: 'You learned a little. A stronger move was waiting.', study: 'Useful, but slow. You had a clear next step already.',
  memory: 'Loud for what it brings. Take passwords where strong logins are likely.', search: 'Quiet and slow. The better find was somewhere else.', go: 'You can go there, but it brings you no closer to your goal.', bait: 'Clever but slow. You had a faster way.', spare: 'A good safety net. It could have waited one step.',
  clean: 'Tidy, but nobody was looking yet.', 'lay-low': 'Safe, but the clock keeps running. Save it for when they are close.', door: 'It works, but the other way out suits this moment better.', wreck: 'Very loud, and too early. It tells everyone that you are here.', support: 'It works, but it leaves a record of a visit nobody asked for.',
  send: 'Fast and loud. With people already looking, the slow way would have been safer.', drip: 'Quiet, but two hours is a long time. Nobody was close yet, so speed was safer.',
  note: 'It works, but the other way was a better fit right now.', buy: 'Useful in general. In this story something else protects you more.', call: 'Quick and friendly, but a person sees only part of the story. The records say more.', look2: 'Thorough, but slow while something more urgent was waiting.', hunt: 'Hunting is good. But something certain was waiting, and that comes first.',
  'raise-bridge': 'It stops everyone, not only the intruder. Use it when you cannot find the one machine.', 'block-outside': 'It works, and it shuts out your customers too. A smaller cut would have done.', reset: 'Too early. While they are still inside a machine, they can steal the new passwords too.', reconnect: 'Risky. Nobody has cleaned this machine, so whatever was in it may still be there.',
  'check-backups': 'Good to know, but something more urgent was waiting.', 'review-accounts': 'A good habit for a quiet day. Right now something was more urgent.', 'lock-backups': 'Never wrong, but something more urgent was waiting.', check: 'Checking is good. Another alert or machine was more urgent.', isolate: 'You cut first and asked later. If this machine is healthy, people lost their tools for nothing.', 'stop-updates': 'Safe, but it does not touch the problem in front of you.',
};

export function feedbackFor(v: GameView, moves: Move[], id: string, bestId: string, events: GameEvent[]): { good: boolean; text: string } {
  const m = moves.find((x) => x.id === id)!, top = moves.find((x) => x.id === bestId)!, kind = kindOf(id);
  const good = id === bestId || (v.phase !== 'prepare' && v.side === 'attacker' && scoreOf(m, v) >= 0.86 * scoreOf(top, v));
  const wall = events.find((e) => e.outcome === 'blocked' && e.side === 'attacker');
  if (kind === 'mail' && m.to === 'itd-01' && id !== bestId) return { good: false, text: 'A big prize and a hard target. The help desk sees fake emails every week.' };
  if (v.side === 'attacker' && good && wall) return { good, text: 'A sensible choice. It met a defense you could not see, and now you know that it is there.' };
  if (v.side === 'attacker' && good && events.some((e) => e.title === 'The connection drops')) return { good, text: 'A sensible choice, but they were faster this time.' };
  if (good) return { good, text: GOOD[kind] ?? 'Good choice.' };
  return { good, text: WEAK[kind === 'look' && v.side === 'defender' ? 'look2' : kind] ?? 'It can work, but there was a stronger move.' };
}
