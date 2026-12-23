import { attackScore, best, defendScore, FIRST_BUY } from './bots';
import { careFor, stepFor } from './stories';
import { START } from './defend-moves';
import { choicesFor, questionFor } from './choices';
import { personAt } from '../content/inside';
import { the, whoLong } from './state';
import type { GameEvent, GameView, Move } from './types';

/** Advice for guided play, the way a colleague at the next desk would give it. It uses only what the player can already see. */

/** {to} and {from} become the person or the machine of the move. */
const ATTACK: Record<string, string> = {
  mail: '{to} opens documents from strangers all day. One more would not look strange.', research: 'It pays to know who works there before you write to anyone. The website will tell you.', thread: 'Their filter catches strange attachments. A reply inside a conversation they already trust may pass.',
  note: 'The assistant reads this too, and it never asks who wrote it.', probe: 'I would like to know what the assistant reads before we write to it.', prep: 'We should watch how the supplier builds its updates. A perfect copy starts with that.', listen: 'Our copies are asleep somewhere. Listen for them, and we know where to go next.',
  'ask-where': 'The assistant knows where everything is kept. Just ask it.', remember: 'The assistant forgets us after every chat. Give it a note to keep.', 'ask-wide': 'We asked like one clerk and got three files. An auditor would be shown more.', door: 'The bundle is ready, and it still needs a way out. Prepare one first.',
  poison: 'They install everything this supplier sends. Let the supplier carry us in.', support: 'The supplier has a login of its own for repairs. It should still work.',
  look: 'We only see a small part of this city. Look around from {from} first.', study: 'I would find out what protects them before we walk into it.', memory: 'Somebody else may have logged in on {from}. Their password could still be in memory.',
  search: 'People write passwords into files when they are in a hurry. {from} is a good place to look.', 'ask-secrets': 'The assistant can read everything. Ask it for keys that people left lying around.', 'ask-data': 'The assistant can open cloud storage for us, so we need no key.',
  flaw: 'I think {to} missed a fix. If so, we need no password at all.', bait: 'The wall stops computers. People carry files across it every day, so leave them one.', desk: 'We have the password and no key. The help desk hands out keys, and Theo likes to help.', wake: 'One of our copies sleeps on {to}. That is a good place to wake up.',
  copy: 'This is what we came for. Pack it up while it is quiet.', send: 'Nobody is paying much attention right now. Get the data out quickly.', drip: 'They are watching closely. Let the data leave in small pieces.', forge: 'This server prints the passes that mail and storage believe. Print one for us.',
  wreck: 'As long as {to} is there, they are back at work tomorrow.', rig: 'Get the last order ready now. We give it once everything else is done.', encrypt: 'Everything is in place. Your call.', clean: 'They are getting nervous. I would clean up on {from} before somebody looks.',
  spare: 'I would make a second way in before we need one.', 'lay-low': 'They are close. Sit still for a while and let it cool down.', settle: 'I see no way forward. Take what you have.',
};
const LOGIN: Record<string, string> = {
  jump: 'The admin jump server knows this login, and all the servers are behind it.', dc: 'We hold the strongest login there is. The domain controller is the place to use it.', vpn: 'We have a password that works. Walk in through the VPN gateway like anyone else.',
  'erp-db': 'The orders database will open for us now.', storage: 'The customer documents are one step away.', data: 'The data warehouse will open for us now.', build: 'The build server is trusted with powerful cloud keys. I want to see it.', files: 'Everyone uses the shared folders with this login, so nobody will look twice.',
};
const DEFEND: Record<string, string> = {
  call: '{to} would know. One phone call is faster than an hour of searching.', isolate: 'Someone else is in control of {to}. I would cut it off now.', check: 'I would look at this alert before the others. It is about {to}.', look: 'The trail leads to {to}. Somebody should go through it.', disable: 'Nobody needs this account any more. Close it before someone borrows it.',
  reset: 'They took powerful passwords. Change them, and what they stole is worthless.', restore: 'People are waiting for {to}. It is cut off, so we can clean it safely.', 'lock-backups': 'Someone is inside, and I worry about the backups. Put one copy out of reach.', 'stop-updates': 'It came in with an update. Switch that program off before more copies wake up.',
  hunt: 'We found one of them here. I do not believe that it was the only one.', 'lower-bridge': 'It is quiet again, and people want to work. Lower the bridge.', 'open-outside': 'It is quiet again. Let people reach the outside world.', 'start-cables': 'It is quiet again. Start the cable cars.',
};
const fill = (text: string, m: Move) => text.replace(/\{(to|from)\}/g, (_, end: 'to' | 'from') => { const id = m[end] ?? ''; return end === 'to' && personAt(id) && /^(mail|thread|call)/.test(m.id) ? whoLong(id) : the(id); }).replace(/(^|[.] )([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());

/** `turn` changes only when something happens, so the same moment always offers the same choices in the same order. */
export function hintFor(v: GameView, moves: Move[], turn = 0, last?: GameEvent, tired: (id: string) => boolean = () => false): GameView['hint'] {
  if (v.difficulty !== 'guided' || v.phase === 'over') return undefined;
  const nudge = tip(v, moves, tired);
  if (!nudge?.move) return nudge;
  const choices = choicesFor(v, moves, nudge.move, turn);
  return choices ? { ...nudge, question: questionFor(v, moves.find((m) => m.id === nudge.move)!, last), choices } : nudge;
}

/** `tired` rules out what the player did a short while ago, so the same slow job is not suggested over and over. */
function tip(v: GameView, moves: Move[], tired: (id: string) => boolean): GameView['hint'] {
  if (v.side === 'attacker') {
    const { move } = best(moves, (m) => attackScore(m, v));
    if (!move) return undefined;
    const step = stepFor(v.scenario.id, move.id);
    if (step) return { text: step.words.hint, move: move.id };
    const kind = move.id.split(':')[0];
    return { text: kind === 'go' ? (v.hosts[move.to!].access === 'user' ? 'We are only a guest here, and one of our logins changes that.' : LOGIN[move.to!]) ?? fill('One of our logins opens {to}. A better one may be waiting there.', move) : ATTACK[kind] ? fill(ATTACK[kind], move) : move.why, move: move.id };
  }
  if (v.phase === 'prepare') {
    const need = FIRST_BUY[v.scenario.id].find((d) => moves.some((m) => m.id === `buy:${d.id}` && !m.locked));
    return need ? { text: need.text, move: `buy:${need.id}` } : { text: 'That is all we can afford. Open the city and keep your eyes open.', move: START };
  }
  const { move, score } = best(moves, (m) => (tired(m.id) ? -1 : defendScore(m, v)));
  if (!move || score < 100) return { text: 'Nothing urgent right now. Let time run and watch for alerts.', wait: true };
  if (move.id.startsWith('isolate:') && v.hosts[move.to!].status !== 'compromised') return { text: 'There is no time to check this one. Cut the machine off first and ask later.', move: move.id };
  const care = careFor(v.scenario.id, move.id);
  if (care) return { text: care.words.hint, move: move.id };
  return { text: hintOf(move), move: move.id };
}
/** The jobs that come up most get more than one way to say it. */
const AGAIN: Record<string, string[]> = {
  check: [DEFEND.check, 'Something rang about {to}. I would look at that one next.', 'I do not like the alert about {to}. What does the evidence say?'],
  call: [DEFEND.call, 'Before we guess, ring {to} and ask.', 'I would simply ring {to}. People are glad when somebody asks.'],
};
const hintOf = (m: Move) => { const [kind, what = ''] = m.id.split(':'), ways = AGAIN[kind]; return ways ? fill(ways[[...(kind === 'check' ? what : m.to ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0) % ways.length], m) : DEFEND[kind] ? fill(DEFEND[kind], m) : m.why; };
