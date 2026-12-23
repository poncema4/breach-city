import { attackScore, best, defendScore, FIRST_BUY } from './bots';
import { careFor, stepFor } from './stories';
import { START } from './defend-moves';
import { choicesFor, questionFor } from './choices';
import type { GameEvent, GameView, Move } from './types';

/** One short nudge for guided play, built from what the player can already see. */

const ATTACK: Record<string, string> = {
  mail: 'You need a first machine, and people open email all day.', research: 'Find out who works there before you write to them.', thread: 'Strange attachments get caught here, so hide in a conversation they already trust.',
  note: 'The assistant reads this without asking who wrote it.', probe: 'Find out what the assistant reads before you write to it.', prep: 'A perfect copy starts with watching how the real thing is made.', listen: 'Find out where your sleeping copies landed.', 'ask-where': 'The assistant knows where everything is kept, so ask.', remember: 'It forgets you after every chat, so give it a note to keep.', 'ask-wide': 'Asking like one person got you three files, so ask like an auditor.', door: 'The bundle is ready, so prepare a way out for it.', poison: 'They trust this supplier completely, so let the supplier carry you in.', support: 'The supplier has its own login, and you can use it.',
  look: 'You cannot use a door you have not seen, so look around first.', study: 'Find out what protects them before you walk into it.', memory: 'Check who has logged in here, because their password may still be in memory.',
  search: 'Somebody may have written a password into a file here.', 'ask-secrets': 'The assistant can read everything, so let it look for keys.', 'ask-data': 'The assistant can open cloud storage, so ask it to.',
  flaw: 'Old holes that nobody fixed need no password at all.', bait: 'Walls stop computers, but people carry files across for you.', desk: 'You have the password, so talk someone into registering a new key for you.', wake: 'Your sleeping copy sits on a machine worth having.',
  copy: 'This is what you came for, so pack it up.', send: 'You are not under much suspicion, so get the data out quickly.', drip: 'They are watching closely, so let the data leave slowly.', forge: 'This server can print a pass that mail and storage will believe.',
  wreck: 'As long as a clean copy exists, they can recover.', rig: 'Prepare the final order now, and give it when everything else is done.', encrypt: 'Everything is ready.', clean: 'Suspicion is rising, so remove what they could find here.',
  spare: 'Make a second way in before you need it.', 'lay-low': 'They are close, so stop moving and let it cool down.', settle: 'There is no way forward left.',
};
const LOGIN: Record<string, string> = {
  jump: 'You hold a login that opens the admin door to the servers.', dc: 'You hold the strongest login there is, so use it on the server that matters most.', vpn: 'You have a password that works, so walk in through the front gate.',
  'erp-db': 'The orders database is in reach.', storage: 'The customer documents are in reach.', data: 'The data warehouse is in reach.', build: 'The build server is trusted with powerful cloud keys.', files: 'Shared folders are allowed for this login, so it looks normal.',
};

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
    return { text: kind === 'go' ? (v.hosts[move.to!].access === 'user' ? 'You are only a guest on this machine, and you hold a login that changes that.' : LOGIN[move.to!]) ?? 'One of your stolen logins opens this machine, and it may hold a better one.' : ATTACK[kind] ?? move.why, move: move.id };
  }
  if (v.phase === 'prepare') {
    const need = FIRST_BUY[v.scenario.id].find((d) => moves.some((m) => m.id === `buy:${d.id}` && !m.locked));
    return need ? { text: need.text, move: `buy:${need.id}` } : { text: 'You are as ready as your budget allows.', move: START };
  }
  const { move, score } = best(moves, (m) => (tired(m.id) ? -1 : defendScore(m, v)));
  if (!move || score < 100) return { text: 'Nothing urgent right now, so let time run and watch for alerts.', wait: true };
  if (move.id.startsWith('isolate:') && v.hosts[move.to!].status !== 'compromised') return { text: 'This alarm leaves no time for checking, so cut the machine off first.', move: move.id };
  const care = careFor(v.scenario.id, move.id);
  if (care) return { text: care.words.hint, move: move.id };
  return { text: DEFEND[move.id.split(':')[0]] ?? 'This would help right now.', move: move.id };
}

const DEFEND: Record<string, string> = {
  call: 'The person at that desk can explain this in one phone call.',
  isolate: 'You know an intruder is in this machine, so cut it off now.', check: 'This alert deserves a look before the others.', look: 'The trail leads to this machine, so search it.', disable: 'Nobody needs this account, so close it.',
  reset: 'Powerful passwords were stolen, so make them worthless.', restore: 'This machine is cut off, so clean it and give people their work back.', 'lock-backups': 'Someone is inside, so put one backup out of reach.', 'stop-updates': 'This came in with an update, so switch that program off before more copies wake.',
  hunt: 'One intruder was found here, so look for others.', 'lower-bridge': 'The danger has passed, so let people work.', 'open-outside': 'The danger has passed, so let people work.', 'start-cables': 'The danger has passed, so let people work.',
};
