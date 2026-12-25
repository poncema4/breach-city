import { attackScore, best, defendScore, FIRST_BUY, resting } from './bots';
import { DAY_BY_ID } from './day';
import { careFor, stepFor } from './stories';
import { START } from './defend-moves';
import { choicesFor, questionFor } from './choices';
import { personAt } from '../content/inside';
import { HOSTS } from '../sim/world';
import { PRICEY } from './cost';
import { LOOK } from './setup';
import { the, whoLong } from './state';
import { tipFor } from './surprises';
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
  slip: 'The owner is away, and the screen is on. We need no password there.', forge: 'This server prints the passes that mail and storage believe. Print one for us.',
  wreck: 'As long as {to} is there, they are back at work tomorrow.', rig: 'Get the last order ready now. We give it once everything else is done.', encrypt: 'Everything is in place. Your call.',
  spare: 'I would make a second way in before we need one.', settle: 'I see no way forward. Take what you have.',
};
/**
 * Some reasons say how closely the other side is watching. They have to fit the bar and what is going on:
 * "calm" when nobody can look right now, "watched" when the bar is up or somebody reads the records, and "unseen" for everything else.
 */
type Mood = 'calm' | 'watched' | 'unseen';
export const moodOf = (v: GameView): Mood => (v.now?.id === 'drill' || v.now?.id === 'meeting' ? 'calm' : v.now?.id === 'sweep' || v.heat >= LOOK ? 'watched' : 'unseen');
const PACK: Record<Mood, string> = { calm: 'while it is quiet', watched: 'before somebody closes the door', unseen: 'while it is quiet' };
const MOODY: Record<string, Record<Mood, string>> = {
  copy: { calm: 'This is what we came for. Pack it up while it is quiet.', watched: 'This is what we came for. Pack it up before somebody closes the door.', unseen: 'This is what we came for. Pack it up while it is quiet.' },
  send: { calm: 'Nobody looks at the alarms right now. Get the data out quickly.', watched: 'It is loud, and it is over in minutes. Get the data out before they find it.', unseen: 'Nobody is paying much attention right now. Get the data out quickly.' },
  drip: { calm: 'Let the data leave in small pieces. That stays hard to see when everyone is back at work.', watched: 'They are watching closely. Let the data leave in small pieces.', unseen: 'Let the data leave in small pieces. That looks like people who browse the web.' },
  clean: { calm: 'I would clean up on {from} now, while nobody looks.', watched: 'They are getting nervous. I would clean up on {from} before somebody looks.', unseen: 'Fewer traces are better. I would clean up on {from}.' },
  'lay-low': { calm: 'Sit still for a while, and people forget what they saw.', watched: 'They are close. Sit still for a while and let it cool down.', unseen: 'No good way is open right now. Wait a while and look again.' },
};
const LOOT: Record<string, string> = { files: 'The company files are', 'erp-db': 'The orders are', mail: 'The letters of the chiefs are', storage: 'The customer documents are', data: 'The old customer records are' };
const LOGIN: Record<string, string> = {
  jump: 'The admin jump server knows this login, and all the servers are behind it.', dc: 'We hold the strongest login there is. The domain controller is the place to use it.', vpn: 'We have a password that works. Walk in through the VPN gateway like anyone else.',
  'erp-db': 'The orders database will open for us now.', storage: 'The customer documents are one step away.', data: 'The data warehouse will open for us now.', build: 'The build server is trusted with powerful cloud keys. I want to see it.', files: 'This login opens the file server too, and the company files are in there.',
};
const DEFEND: Record<string, string> = {
  call: '{to} would know. One phone call is faster than an hour of searching.', isolate: 'Someone else is in control of {to}. I would cut it off now.', check: 'I would look at this alert before the others. It is about {to}.', look: 'The trail leads to {to}. Somebody should go through it.', disable: 'Nobody needs this account any more. Close it before someone borrows it.',
  reset: 'They took powerful passwords. Change them, and what they stole is worthless.', restore: 'People are waiting for {to}. It is cut off, so we can clean it safely.', 'lock-backups': 'Somebody is after this company, and I worry about the backups. Put one copy out of reach.', 'stop-updates': 'They may have come in with the supplier\'s update. Switch that program off, so that nothing in it can wake up.',
  hunt: 'We found one of them here. I do not believe that it was the only one.', 'lower-bridge': 'It is quiet again, and people want to work. Lower the bridge.', 'open-outside': 'It is quiet again. Let people reach the outside world.', 'start-cables': 'It is quiet again. Start the cable cars.',
};
const fill = (text: string, m: Move) => text.replace(/\{(to|from)\}/g, (_, end: 'to' | 'from') => { const id = m[end] ?? ''; return end === 'to' && personAt(id) && /^(mail|thread|call)/.test(m.id) ? whoLong(id) : the(id); }).replace(/(^|[.] )([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());

/** `turn` changes only when something happens, so the same moment always offers the same choices in the same order. */
export function hintFor(v: GameView, moves: Move[], turn = 0, last?: GameEvent, when: (id: string) => number | undefined = () => undefined, reached = v.plan.done, cost: (id: string) => number = () => 0): GameView['hint'] {
  if (v.difficulty !== 'guided' || v.phase === 'over') return undefined;
  const plain = priced(v, moves, tied(v, moves, tip(v, moves, when), turn, reached), cost), nudge = told(v, plain, moves.find((m) => m.id === plain?.move));
  if (!nudge?.move) return nudge;
  const choices = choicesFor(v, moves, nudge.move, turn);
  return choices ? { ...nudge, question: questionFor(v, moves.find((m) => m.id === nudge.move)!, last), choices } : nudge;
}

/** The first advice of a game says what is special about today. Later on, a surprise gets a word as long as it is new. */
function told(v: GameView, nudge: GameView['hint'], step?: Move): GameView['hint'] {
  const day = DAY_BY_ID.get(v.today.id), first = v.side === 'attacker' ? v.minute === 0 : v.phase === 'prepare' && !v.defenses.length;
  const word = first ? day?.tip[v.side === 'attacker' ? 0 : 1] : v.now?.fresh ? (step ? tipFor(v.now, step, v.now.until - v.minute) : v.now.tip) : v.side === 'defender' && v.task.id !== 'classic' && nudge?.move?.startsWith('check:') && v.alerts.find((a) => `check:${a.id}` === nudge.move)?.host === v.want ? 'This is about the one place you promised to protect.' : undefined;
  return nudge && word ? { ...nudge, text: `${word} ${nudge.text}` } : nudge;
}

/** A step that moves the bar a lot is still the right one now and then. The advice says so before, and says what it is good for. */
function priced(v: GameView, moves: Move[], nudge: GameView['hint'], cost: (id: string) => number): GameView['hint'] {
  const m = nudge?.move && moves.find((x) => x.id === nudge.move), n = m && v.side === 'attacker' ? cost(m.id) : 0;
  if (!nudge || !m || n < PRICEY) return nudge;
  const worth = ({ 'get-in': 'without a way in there is no plan', 'look-around': 'we see more of the city afterwards', spread: 'it brings us closer to the goal', finish: 'it is what we came for', hide: 'it keeps the plan alive' } as Record<string, string>)[m.group] ?? (m.family === 'pack-data' ? 'it is what we came for' : 'a better login saves us many other steps');
  return { ...nudge, text: `${nudge.text} It is a risk of about ${n} on the bar, and it is worth it, because ${worth}.` };
}

const low = (t: string) => t[0].toLowerCase() + t.slice(1).replace(/\byour\b/g, 'our');
const EXIT = new Set(['copy', 'door', 'send', 'drip', 'forge']), LAST = new Set(['rig', 'encrypt']);
/** Which step of the plan a move works for. Most of them serve the step that is open now. */
export function serves(v: GameView, m: Move, now: number): number | 'safe' {
  const kind = m.id.split(':')[0], steps = v.plan.steps, find = (r: RegExp) => { const i = steps.findIndex((t, k) => k >= now && r.test(t)); return i < 0 ? now : i; };
  if (LAST.has(kind)) return 3;
  if (kind === 'copy') return find(/steal|take|pack|copy|send out|get .*\bout\b/i);
  if (EXIT.has(kind)) return find(/steal|take|send out|get .*\bout\b|way to the mail/i);
  if (m.group === 'hide' || m.group === 'wait' || kind === 'study' || kind === 'listen' && m.to === 'soc') return kind === 'own-phone' && /phone/i.test(steps[now]) || kind === 'page' && /page/i.test(steps[now]) || kind === 'spare' && /account/i.test(steps[now]) || /^(remember|door)$/.test(kind) ? now : 'safe';
  return now;
}
const SAFE: Record<string, string[]> = {
  study: ['Then we know which way our plan can take.', 'It spares us a step into a wall.'], spare: ['If they throw us out, we can still finish the plan.', 'Our plan should not hang on one machine.'],
  '': ['The plan can wait a little, and being caught would end it.', 'Nothing of our plan works once they have found us.', 'It moves nothing forward, and it keeps the plan alive.'],
};
/** Why a job matters for the defenders, in a few words. */
const FOR: Record<string, string[]> = {
  check: ['Until we know, a false alarm and an intruder look the same.', 'We cannot throw anybody out before we know who is real.', 'If it is nothing, it is off your desk.'], isolate: ['As long as it is connected, they can walk on to the next machine.', 'Every minute online is a minute they can use.'],
  look: ['If they are in there too, cutting off the first machine changes nothing.', 'They need only one machine that nobody searched.'], restore: ['Afterwards it is clean, and the work goes on.', 'Nothing can hide on a machine that was set up fresh.'],
  hunt: ['One that we miss can bring all the others back.', 'We are done only when nobody is left.'], call: ['If it was them, the question is closed.', 'If it was not them, we know at once that somebody else is at work.'],
};
/** Every advice ends with the reason, and the reason is the plan that stands on the screen. */
function tied(v: GameView, moves: Move[], nudge: GameView['hint'], turn: number, reached: number): GameView['hint'] {
  const m = nudge?.move && moves.find((x) => x.id === nudge.move);
  if (!nudge || !m || v.phase === 'prepare') return nudge;
  const pick = (xs: string[]) => xs[Math.abs(turn) % xs.length], kind = m.id.split(':')[0];
  if (v.side === 'defender') { const own = careFor(v.scenario.id, m.id) ? undefined : FOR[kind]; return own ? { ...nudge, text: `${nudge.text} ${pick(own)}` } : nudge; }
  if (m.group === 'get-in' && reached > 0 && v.plan.done > 0 && !stepFor(v.scenario.id, m.id) && !Object.values(v.hosts).some((h) => h.access !== 'none')) return { ...nudge, text: `${nudge.text} ${pick(['They threw us out, and without a machine the plan stands still.', 'We have to be inside again before the plan can go on.'])}` };
  const step = serves(v, m, reached);
  if (step === 'safe') return { ...nudge, text: `${nudge.text} ${pick(SAFE[kind] ?? SAFE[''])}` };
  const what = low(v.plan.steps[step]);
  const why = step > v.plan.done ? (reached > v.plan.done && step === reached ? `The step before is done for us today, so we go on and ${what}.` : `It prepares step ${step + 1}, to ${what}.`) : pick([`We need it to ${what}.`, `That is how we ${what}.`, `It helps us to ${what}.`]);
  return { ...nudge, text: `${nudge.text} ${why}` };
}

const WHERE: Record<string, string> = { office: 'the office island', core: 'the server island', edge: 'the harbor gate', cloud: 'the cloud platform', port: 'the port' };
/** `when` tells when the player last did a job, so the same slow job is not suggested again without a new reason. */
function tip(v: GameView, moves: Move[], when: (id: string) => number | undefined): GameView['hint'] {
  if (v.side === 'attacker') {
    const { move } = best(moves, (m) => attackScore(m, v));
    if (!move) return undefined;
    if (move.id === 'lay-low' && v.links?.bridge === false) return { text: 'The server bridge is up, and nothing crosses it. They lower it again soon, so wait for that.', move: move.id };
    const step = stepFor(v.scenario.id, move.id);
    if (step) return { text: step.words.hint, move: move.id };
    const kind = move.id.split(':')[0], mood = moodOf(v);
    return { text: kind === 'go' ? (v.hosts[move.to!].access === 'user' ? 'We are only a guest here, and one of our logins changes that.' : move.id === 'go:staff:files' ? 'Everyone uses the shared folders with this login, so it looks like ordinary work.' : LOGIN[move.to!]) ?? fill('One of our logins opens {to}. A better one may be waiting there.', move) : kind === 'copy' && LOOT[move.id.split(':')[1]] ? `${v.task.id === 'payroll' ? 'The payroll files are' : LOOT[move.id.split(':')[1]]} what we came for. Pack them up ${PACK[mood]}.` : MOODY[kind] ? fill(MOODY[kind][mood], move) : ATTACK[kind] ? fill(ATTACK[kind], move) : move.why, move: move.id };
  }
  if (v.phase === 'prepare') {
    // The best things to own stay the same, and the day decides which of them comes first.
    const day = DAY_BY_ID.get(v.today.id)?.first ?? [];
    const need = [...FIRST_BUY[v.scenario.id]].sort((a, b) => Number(day.includes(b.id)) - Number(day.includes(a.id))).find((d) => moves.some((m) => m.id === `buy:${d.id}` && !m.locked));
    return need ? { text: need.text, move: `buy:${need.id}` } : { text: moves.some((m) => m.id.startsWith('buy:') && !m.locked) ? 'The most important things are in place. Spend the rest on anything you like, or open the city and keep your eyes open.' : 'That is all we can afford. Open the city and keep your eyes open.', move: START };
  }
  const { move, score } = best(moves, (m) => (resting(v, m.id, when(m.id)) ? -1 : defendScore(m, v)));
  if (!move || score < 100) return { text: v.alerts.some((a) => a.finding?.includes('Someone else controls')) ? 'Everything we found is cut off or clean, and there is nothing left to do right now. Let time run and watch for alerts.' : 'Nothing urgent right now. Let time run and watch for alerts.', wait: true };
  if (move.id.startsWith('isolate:') && v.hosts[move.to!].status !== 'compromised') return { text: 'There is no time to check this one. Cut the machine off first and ask later.', move: move.id };
  const care = careFor(v.scenario.id, move.id);
  if (care) return { text: care.words.hint, move: move.id };
  if (move.clues?.some((c) => c.label === 'You saw')) return { text: fill('We are not sure about {to} yet. Look once more and take your time, because the first look makes the second one quicker.', move), move: move.id };
  if (move.id.startsWith('call:') && when(move.id) !== undefined) return { text: fill('Something new came in about {to} since we last called. Ring once more.', move), move: move.id };
  if (move.id.startsWith('look:') && v.hosts[move.to!].facts.some((f) => f.label.startsWith('Checked at'))) return { text: fill('We were at {to} before, and new records say that somebody went there afterwards. Go through it once more.', move), move: move.id };
  if (move.id.startsWith('hunt:')) {
    const zone = move.id.slice(5), found = Object.values(v.hosts).filter((h) => (h.status === 'compromised' || h.status === 'isolated') && ZONES.get(h.id) === zone).at(-1), before = when(move.id);
    return { text: before !== undefined && !found ? `The last search of ${WHERE[zone]} was a while ago, and quiet intruders move on.` : found ? `We found one of them on ${the(found.id)}. I do not believe that it was the only one on ${WHERE[zone]}.`.replace('on the harbor gate', 'at the harbor gate').replace('on the port', 'in the port') : `Somebody has been in the company today, and nobody has searched ${WHERE[zone]} yet.`, move: move.id };
  }
  return { text: hintOf(move), move: move.id };
}
const ZONES = new Map(HOSTS.map((h) => [h.id, h.segment as string]));
/** The jobs that come up most get more than one way to say it. */
const AGAIN: Record<string, string[]> = {
  check: [DEFEND.check, 'Something rang about {to}. I would look at that one next.', 'I do not like the alert about {to}. What does the evidence say?'],
  call: [DEFEND.call, 'Before we guess, ring {to} and ask.', 'I would simply ring {to}. People are glad when somebody asks.'],
};
const hintOf = (m: Move) => { const [kind, what = ''] = m.id.split(':'), ways = AGAIN[kind]; return ways ? fill(ways[[...(kind === 'check' ? what : m.to ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0) % ways.length], m) : DEFEND[kind] ? fill(DEFEND[kind], m) : m.why; };
