import { attackScore, FIRST_BUY, FITS } from './bots';
import { careFor, stepFor } from './stories';
import type { Alert, GameEvent, GameView, Move } from './types';

/**
 * What a guided choice was worth. Every sentence is picked from what the player could see at that moment,
 * a weak verdict always names the stronger move, and no line is used twice in a row or more than twice.
 */

const kindOf = (id: string) => { const i = id.indexOf(':'); return i < 0 ? id : id.slice(0, i); };
const small = (t: string) => (/^(AI|VPN)\b/.test(t) ? t : t[0].toLowerCase() + t.slice(1));
const PROOF = 'Someone else controls';

export class Voice {
  private used = new Map<string, number>();
  private last = '';
  /** The freshest line. A crossing of two short lists gives far more variety than one long one. */
  pick(first: string[], second: string[] = ['']): string {
    let best = '', low = Infinity;
    const turn = this.used.size;
    for (let i = 0; i < first.length * second.length; i++) {
      const k = i + turn, a = first[k % first.length], b = second[(k % first.length + Math.floor(k / first.length)) % second.length], line = b ? `${a} ${b}` : a, n = (this.used.get(line) ?? 0) + (line === this.last ? 50 : 0);
      if (n < low) { low = n; best = line; }
    }
    this.used.set(best, (this.used.get(best) ?? 0) + 1);
    this.last = best;
    return best;
  }
}

const YES = ['Good move.', 'Right.', 'Sound choice.', 'Well played.', 'Yes.'];

const GOOD_ATTACK: Record<string, string[]> = {
  mail: ['This person opens files from strangers as part of the job.', 'One more document looks like any other here.', 'People open what their work expects them to open.', 'It only has to look like an ordinary day.'],
  thread: ['People trust a conversation they are already in.', 'A real thread hides a fake reply well.', 'The filter looks at strangers, and you no longer look like one.', 'It takes longer, and it reads as real.'],
  research: ['A believable email starts with knowing whom you write to.', 'It costs little and makes the next step stronger.'],
  probe: ['Now you know what it reads.', 'You learn how it thinks before you write to it.'], prep: ['A fake works only when it matches the real thing.', 'Watching first makes the copy better.'],
  poison: ['A box from a trusted supplier raises no questions.', 'Trust carries you further than any trick.'], support: ['A real login opens the door without breaking anything.', 'It is a door they opened themselves.'],
  note: ['The assistant reads text that people would skip.', 'It reads every word, and it may obey some of them.'], listen: ['Choosing one machine is safer than waking them all.', 'Now you can pick the one that is worth it.'],
  look: ['You cannot use a door you have not seen.', 'Every new machine on the map is a new option.', 'Knowing the streets comes before choosing a road.', 'It is a small noise for a lot of map.'],
  study: ['Knowing the walls saves you from running into them.', 'It is slow, and it replaces guessing.'],
  memory: ['Logins often stay behind where people have worked.', 'One forgotten login is worth more than ten machines.', 'People leave keys behind without knowing it.', 'This is where a small foothold turns into a big one.'],
  search: ['Reading files looks like ordinary work.', 'Programs need passwords, so somebody writes them down.', 'It is quiet, and quiet is worth the time.', 'Old notes give away more than their owners think.'],
  wake: ['This machine is worth the risk of waking up.', 'You picked it for what is on it.'],
  go: ['The right login beats any trick.', 'It looks like a normal login, because it is one.', 'Each door should bring you closer, and this one does.', 'You used the key where it counts.'],
  flaw: ['A hole that was left open needs no password.', 'It is loud, and it asks for no help.', 'Old holes stay open longer than people think.', 'It does not depend on anyone making a mistake.'],
  bait: ['People carry things past walls that stop computers.', 'It is slow, and it lets them open the door for you.'], desk: ['The lock is strong, so you go for the person.', 'A voice can open what a password cannot.'],
  'ask-where': ['First learn where things are, then ask for them.', 'A map comes before a plan.'], 'ask-secrets': ['A key opens more than any single file.', 'It searches faster than you could.'],
  'ask-data': ['Even a small answer shows how it thinks.', 'The simple question comes first.'], 'ask-wide': ['You changed the story, and the story is all it checks.', 'It guards against people, and less against reasons.'], remember: ['A helper that remembers you keeps helping.', 'Now your orders outlive the chat.'],
  copy: ['This is what you came for.', 'Packed goods can leave at a moment\'s notice.'], door: ['A bundle needs a way out before it can leave.', 'Choosing the exit early leaves you fewer surprises.'], send: ['Speed matters more than silence at this point.', 'The less time it takes, the less can go wrong.'], drip: ['Slow and small is hard to spot.', 'It blends in with everyone else\'s traffic.'],
  forge: ['A forged pass opens doors that no password would.', 'You hold the server that everyone else believes.'], wreck: ['As long as they can recover, they have no reason to pay.', 'Without copies there is no easy way back.'], rig: ['Prepare first and strike once.', 'Now one word is enough.'], encrypt: ['This is the moment you built up to.'],
  clean: ['They are looking, and there is less to find now.', 'A story with missing pages is harder to follow.', 'It buys you time while they search.', 'Fewer traces mean fewer questions.'], spare: ['Plan for the day they find you.', 'A second way in keeps you in the game.'], 'become-admin': ['A guest cannot reach the good shelves.', 'Full control opens what an ordinary login cannot.'],
  'lay-low': ['They are close, and an attack that stands still is hard to see.', 'Sometimes the best move is none at all.', 'Let the alerts grow old.', 'It costs time, and it cools them down.'],
};
const GOOD_DEFEND: Record<string, string[]> = {
  check: ['Find out first, then act.', 'A few minutes of looking save hours of guessing.', 'Now you know instead of hoping.', 'Facts first keeps people working.'],
  isolate: ['You had proof, and every minute counted.', 'The intruder lost this machine the moment you acted.', 'Proof first, then a clean cut, is the right order.', 'You stopped one machine from becoming five.'],
  urgent: ['Checking would have taken longer than the damage.', 'With files about to be locked, you cut first and ask later.', 'Some alarms leave no time for questions.', 'A wrong cut costs an hour, and waiting here could cost the company.'],
  call: ['The person at the desk knows what they did.', 'Asking is faster than digging.', 'People are the quickest tool you have.'],
  look: ['You followed the trail instead of waiting for the next alarm.', 'The evidence pointed here, and you went.', 'One infected machine often leads to the next.', 'A trail is worth a look, whatever lies at the end of it.'],
  restore: ['Clean it first, then give it back.', 'People get their work back, and nothing hides in it.', 'A fresh start is the only sure one.', 'Every machine you return safely keeps the company moving.'],
  hunt: ['One intruder on one machine is rare.', 'You did not wait for an alarm to tell you.', 'Quiet intruders are found by people who go looking.'],
  reset: ['The stolen passwords are worthless now.', 'You changed the locks after they were out of the house.', 'Old keys no longer open anything.', 'That closes the doors they had copied keys for.'],
  disable: ['An account without an owner helps only an intruder.', 'It costs nobody anything.'], 'lock-backups': ['Whatever happens next, you can rebuild.', 'One copy out of reach changes the whole story.'], 'stop-updates': ['If something sleeps in there, it stays asleep.', 'Whatever may hide in that update cannot wake up now.'],
  open: ['The danger there has passed, and people need to work.', 'Safety that lasts longer than the danger is only damage.'],
  buy: ['It answers the way this attack is known to work.', 'It covers a step this story depends on.', 'An attacker here will have to go around it.', 'It is money spent where the danger is.'],
};

/** Praise that is only true for one result. It joins the lines that fit every result. */
type Found = 'intruder' | 'attempt' | 'real' | 'harmless';
const FITTING: Record<string, Partial<Record<Found | 'nothing', string[]>>> = {
  check: {
    intruder: ['Somebody really is in there, and now you can throw them out.', 'You found a real intruder, and that is what checking is for.'], attempt: ['It was a real try, and now you know that it failed.', 'They knocked, and now you know where.'],
    real: ['The alert was real, and now you know what it was about.'], harmless: ['That is how false alarms stay harmless.', 'It was nothing, and now you know that for sure.'] },
  call: { intruder: ['One question told you that somebody else is at work there.'], attempt: ['One question told you that it was a real try.'], real: ['One question told you that the alert was real.'], harmless: ['One question settled what a search would have taken much longer to answer.'] },
  look: { intruder: ['That is how you find the rest of them.', 'They were hiding here, and now you know.'] },
  hunt: { intruder: ['Nobody had called you there, and you found somebody.'], nothing: ['Better to search and find nothing than to assume.'] },
};
/** What a job of the defender brought to light. */
function foundBy(m: Move, v: GameView, after: GameView | undefined, events: GameEvent[]): Found | 'nothing' {
  if (events.some((e) => /hunt finds an? ?intruder|hunt finds intruders/.test(e.title)) || m.to && after?.hosts[m.to].status === 'compromised' && v.hosts[m.to].status !== 'compromised') return 'intruder';
  // Only the alerts that this job has answered.
  const done = v.alerts.filter((a) => a.state === 'new' && (kindOf(m.id) === 'check' ? `check:${a.id}` === m.id : a.host === m.to)).map((a) => after?.alerts.find((x) => x.id === a.id)).filter((a) => !!a && a.state !== 'new');
  // A person can prove an intruder who sits somewhere else, and then nobody is "in there".
  return done.some((a) => a!.finding?.includes(PROOF)) && after?.hosts[m.to!].status === 'compromised' ? 'intruder' : done.some((a) => a!.state === 'closed' && /[Nn]obody got in/.test(a!.finding ?? '')) ? 'attempt' : done.some((a) => a!.state !== 'false-alarm') ? 'real' : done.length ? 'harmless' : 'nothing';
}

/** Why the stronger move is stronger. Fits after "because". */
function because(m: Move, v: GameView): string {
  const own = stepFor(v.scenario.id, m.id) ?? careFor(v.scenario.id, m.id);
  if (own) return own.words.because;
  const kind = kindOf(m.id), at = m.to ?? '';
  if (v.side === 'attacker') {
    if (kind === 'go') return at === 'dc' ? 'that server decides who can log in to what' : at === 'jump' ? 'administrators log in there every day' : ['erp-db', 'storage', 'data'].includes(at) ? 'what you came for is in there' : at === 'files' ? 'the company files are in there'
      : at === 'build' ? 'it holds a key to the rest of the cloud' : at === 'vpn' ? 'you already have a password that fits' : at === 'assistant' ? 'it can read more than you can' : 'a better login may be waiting there';
    return ({ mail: 'that person opens files from strangers all day', thread: 'people trust a conversation they are already in', research: 'a believable email starts there', probe: 'you need to know what it reads first', prep: 'your copy must look like the real thing', poison: 'they install this supplier\'s updates without a second look', support: 'it is a real login that works today',
      note: 'the assistant reads it without asking who wrote it', listen: 'you do not know yet where your copies landed', look: 'you cannot use a door you have not seen', study: 'you are guessing about their defenses', memory: 'powerful logins are often left in memory there', search: 'people and programs leave passwords in files there', wake: 'that machine holds something you need',
      flaw: 'an unfixed hole needs no password', bait: 'people carry files past walls', desk: 'a new key is the only thing missing', 'ask-where': 'you need the map first', 'ask-secrets': 'one key opens more than many files', 'ask-data': 'a simple answer shows how it thinks', 'ask-wide': 'a better reason gets a bigger answer', remember: 'it forgets you when the chat ends',
      copy: 'that is what you came for', door: 'the bundle needs a way out', send: 'the bundle is ready and speed counts', drip: 'small pieces are harder to spot', forge: 'mail and storage believe what that server says', wreck: 'they can recover as long as copies exist', rig: 'the last step hangs on it', encrypt: 'everything else is done', clean: 'they are searching for traces now', spare: 'you need a way back if they find you', 'lay-low': v.heat >= 60 ? 'they are very close to you' : 'letting suspicion fade is worth more than another step' } as Record<string, string>)[kind] ?? 'it brings you closer to your goal';
  }
  const alert = v.alerts.find((a) => m.id === `check:${a.id}`);
  switch (kind) {
    case 'check': return alert?.severity === 'high' ? 'that is the most serious alert you have open' : 'it tells you for certain if the danger is real';
    case 'isolate': return v.hosts[at].status === 'compromised' ? 'you have proof of an intruder there' : 'that alert leaves no time for checking';
    case 'look': return 'the evidence points there'; case 'call': return 'one question to the person there would settle it'; case 'restore': return 'people are waiting to work on it again';
    case 'reset': return 'stolen passwords keep working until you change them'; case 'hunt': return 'one intruder is rarely alone'; case 'lock-backups': return 'a copy out of reach survives whatever comes next';
    case 'disable': return 'nobody needs that account except the intruder'; case 'stop-updates': return 'whatever hides in that update could wake up while the program runs';
    default: return 'the danger there has passed and people need to work';
  }
}

/** What was not ideal about the choice, true to the moment. */
function weakness(m: Move, v: GameView): string[] {
  const own = stepFor(v.scenario.id, m.id) ?? careFor(v.scenario.id, m.id);
  if (own) return own.words.weak;
  const kind = kindOf(m.id), at = m.to ?? '';
  if (v.side === 'attacker') {
    const calm = v.heat < 25, hot = v.heat >= 45;
    switch (kind) {
      case 'mail': case 'thread': return at === 'itd-01' ? ['The help desk sees fake emails every week.', 'A big prize, and a hard person to fool.', 'IT people read an email twice.', 'This is the desk most likely to report you.'] : ['It can work, and it depends on someone else.', 'Another email is another chance to be reported.', 'It takes a while before anyone opens it.', 'It gets you one more laptop at best.'];
      case 'flaw': return ['It is a loud way in.', 'It works only if they missed a fix.', 'Machines like this are watched.', 'It can work, and it draws attention.'];
      case 'look': return ['A wider map helps, and it can wait.', 'You learned a little and made a little noise.', 'You already knew enough to take the next step.', 'More doors do not help while one stands open.'];
      case 'study': return ['It is quiet and slow.', 'Useful to know, and it took half an hour.', 'It teaches you a lot and moves you nowhere.', 'Careful, and it spends time you may need.'];
      case 'memory': return ['It is loud for what this machine can offer.', 'Few people with strong logins work here.', 'It may find a login, and it wakes the guards.', 'It is a gamble on this machine.'];
      case 'search': return ['It is quiet and slow.', 'Files take a while to read.', 'It can pay off, and it costs half an hour.', 'You may find something, with patience.'];
      case 'go': return ['One more machine is not always one more step.', 'It works, and it leads sideways.', 'Another foothold, and not the one you need most.', 'It adds a machine without adding a new key.'];
      case 'lay-low': return calm ? ['They have little to go on yet, so waiting mostly costs time.', 'The clock is your problem right now, more than the alarms.', 'It is calm already.', 'Standing still helps most when they are close.'] : hot ? ['It cools things down, and they may find your machines meanwhile.', 'Waiting helps with the alarms and not with the clock.', 'A pause is reasonable here.', 'It lowers suspicion and spends your time.'] : ['It cools things down a little.', 'A pause is safe, and the clock keeps running.', 'You can afford a step before you hide.', 'It helps, and something else helps more.'];
      case 'clean': return calm ? ['There is little to clean up yet.', 'Tidy, and early.', 'They have little to go on so far.', 'It fixes a problem you do not have yet.'] : ['Fewer traces help while they search.', 'It slows them down a little.', 'It is sensible, and it does not move you forward.', 'It helps you stay, and not to get further.'];
      case 'spare': return ['A second way in is a good safety net.', 'It helps on the day they find you.', 'Useful later, and it is one more thing to notice.', 'A good habit that could wait one step.'];
      case 'send': return hot ? ['It is very loud while they are already looking.', 'With suspicion this high, a big transfer stands out.', 'Fast, and hard to miss right now.', 'They are watching, and this is the loudest move you have.'] : ['It is over quickly and it is very loud.', 'Fast, and hard to miss.', 'Speed has a price.', 'It gets the job done with a lot of noise.'];
      case 'drip': return calm ? ['It is safe, and two hours is a long time.', 'You could have afforded to be faster.', 'Slow is safest when they are close, and it is calm now.', 'It gives them two hours to notice.'] : ['Quiet, and they have two hours to find the machine it runs on.', 'It is hard to spot, and it is slow.', 'It hides the data and not the machine.', 'Slow means more time for things to go wrong.'];
      case 'door': return ['It works, and the other way out suits this moment better.', 'A way out, though not the best one for now.']; case 'wreck': return ['It is very loud.', 'It tells everyone that you are here.']; case 'bait': return ['Clever, and slow.', 'It waits for someone else to act.', 'It takes over an hour.', 'It works on patience.'];
      default: return ['It can work.', 'Not a bad idea.', 'It gets you something.', 'It is a fair try.'];
    }
  }
  const h = v.hosts[at], alerts = v.alerts.filter((a) => a.host === at), fresh = alerts.filter((a) => a.state === 'new');
  switch (kind) {
    case 'isolate':
      if (h.facts.some((f) => f.label === 'Evidence')) return ['The evidence points there, and it was not confirmed yet.', 'Likely, and still a guess.'];
      if (alerts.some((a) => a.cure && a.state === 'confirmed')) return ['The alert was real, and the trouble is a stolen name and not this machine.', 'They use a name here, so cutting off the machine does not stop them.'];
      return fresh.length ? ['You cut it off before anyone had looked at the alert.', 'One alert is a question, not an answer.', 'People there lost their tools on a guess.', 'It may have been the right machine, and you do not know that yet.'] : ['No alert pointed at this machine.', 'You cut off a machine that nothing had pointed at.'];
    case 'check': return fresh.some((a) => a.urgent) ? ['Checking takes longer than the damage on this one.', 'This was the kind of alarm where you cut first.'] : ['That alert needed a look too.', 'It had to be checked sooner or later.', 'Looking is never wrong, and the order matters.', 'You will want to know that one as well.'];
    case 'call': return fresh.length ? ['A person sees only part of what a computer does.', 'They may not have noticed anything.', 'Quick and friendly, and this alert needs the records.', 'The records know more than the person here.'] : ['Nobody had a reason to notice anything.', 'A friendly call, and no question to ask.'];
    case 'look': return ['A search by hand is thorough and slow.', 'You get a clear answer, late.', 'It takes longer than reading the alert.', 'It works, at the price of time.'];
    case 'hunt': return ['Hunting finds quiet intruders, and it is slow.', 'A wide search while something certain was waiting.', 'Good habit, wrong minute.', 'It covers a lot of ground slowly.'];
    case 'raise-bridge': return ['It stops everyone, and not only the intruder.', 'Most of the company waits behind that bridge.']; case 'block-outside': return ['It shuts out customers and partners too.', 'It is the biggest switch you have.'];
    case 'reset': return Object.values(v.hosts).some((x) => x.status === 'compromised') ? ['While they are still inside a machine, they can steal the new passwords too.', 'New locks do not help while the thief is in the house.'] : ['It interrupts people for a while.', 'Nothing you know points at stolen passwords of this kind.'];
    case 'reconnect': return alerts.some((a) => a.finding?.includes(PROOF)) ? ['An intruder was in this machine, and it has not been cleaned.', 'You opened the door without looking behind it.'] : ['You cannot be sure that this machine is clean.', 'It goes back to work with a question mark.'];
    case 'check-backups': case 'review-accounts': return ['Good to know on a quiet day.', 'A good habit that could wait.', 'Useful, and not what was burning.', 'It answers a question you could ask later.'];
    default: return ['It does no harm.', 'It helps in general.', 'It is safe.', 'It has its uses.'];
  }
}

const severity = (a?: Alert) => (a ? { low: 0, medium: 1, high: 2 }[a.severity] + (a.urgent ? 3 : 0) : 0);

/** Words that would make a liar of the bar when it has just jumped. */
const UNSEEN = /hard to (spot|see|tell|miss)|blends? in|silen|quiet|nobody|no one|no noise|small noise|do not wake|like any other|ordinary|normal login|little to go on|looked like work|before anyone|no questions|surprises|reads as real|costs little|calm|loud/i;
/** Praise and the bar agree. When a move was expensive, the feedback says why, and nothing in it claims that nobody noticed. */
export function feedbackFor(voice: Voice, v: GameView, moves: Move[], id: string, bestId: string, events: GameEvent[], miss?: 'hands' | 'luck', after?: GameView, cost?: string): { good: boolean; text: string; held?: boolean } {
  const f = judge(voice, v, moves, id, bestId, events, miss, after);
  // Nothing is called quiet in the same minute in which security finds the player.
  if (!cost && f.good && v.side === 'attacker' && events.some((e) => e.side === 'defender' && e.seen && /^Security (finds you|cuts off)/.test(e.title))) { const kept = f.text.split(/(?<=\.) /).filter((t) => !UNSEEN.test(t)); return { ...f, text: kept.length ? kept.join(' ') : 'It worked, and they are close behind you now.' }; }
  if (!cost) return f;
  const said = f.text.split(/(?<=\.) /);
  // A weak choice keeps the sentence that names the stronger move.
  if (!f.good && !f.held) return { ...f, text: `${cost} ${said.at(-1)}` };
  const kept = said.filter((t, i) => (i === 0 && YES.includes(t) ? false : !UNSEEN.test(t)));
  // Two sentences are enough: what it was good for, and what it cost.
  const first = kept.at(-1) ?? (f.good && !miss && !events.some((e) => e.failed) ? voice.pick(['It worked, and it had a price.', 'A useful step, and not a free one.', 'It was worth doing, and it was noticed.', 'That got you further, and they felt it.']) : 'It was worth a try.');
  return { ...f, text: `${first} ${cost}` };
}
function judge(voice: Voice, v: GameView, moves: Move[], id: string, bestId: string, events: GameEvent[], miss?: 'hands' | 'luck', after?: GameView): { good: boolean; text: string; held?: boolean } {
  const m = moves.find((x) => x.id === id)!, top = moves.find((x) => x.id === bestId)!, kind = kindOf(id);

  if (v.phase === 'prepare') {
    const fits = FITS[v.scenario.id].includes(id.slice(4) as never);
    if (fits) return { good: true, text: voice.pick(YES, GOOD_DEFEND.buy) };
    const why = FIRST_BUY[v.scenario.id].find((b) => `buy:${b.id}` === bestId)?.because ?? 'it meets this attack earlier';
    return { good: false, text: voice.pick(['It helps any company.', 'A sensible thing to own.', 'It may well help later on.', 'It is never wasted.'], [`${top.label} comes closer to how this attack starts, because ${why}.`]) };
  }

  const host = m.to ? v.hosts[m.to] : undefined, fresh = v.alerts.filter((a) => a.host === m.to && a.state === 'new'), alertOf = (x: Move) => v.alerts.find((a) => `check:${a.id}` === x.id);
  let good = id === bestId, book = kind;
  if (v.side === 'attacker') {
    good ||= !(kind === 'mail' && m.to === 'itd-01') && attackScore(m, v) >= 0.86 * attackScore(top, v);
    if (kind === 'go' && host?.access === 'user') book = 'become-admin';
  } else {
    if (kind === 'isolate') { const urgent = fresh.some((a) => a.urgent); good ||= host?.status === 'compromised' || urgent; if (host?.status !== 'compromised' && urgent) book = 'urgent'; }
    if (kind === 'check') good ||= kindOf(bestId) === 'check' ? severity(alertOf(m)) >= severity(alertOf(top)) : kindOf(bestId) === 'call' && m.to === top.to;
    if (kind === 'call') good ||= fresh.some((a) => a.ask);
    if (kind === 'look') good ||= !!host?.facts.some((f) => f.label === 'Evidence') && kindOf(bestId) !== 'isolate';
    if (['lower-bridge', 'open-outside', 'start-cables'].includes(kind)) book = 'open';
  }
  // A defense that nobody could see is not a mistake, and it is not a success. The verdict says both.
  if (!miss && v.side === 'attacker') { const e = events.find((x) => x.outcome === 'blocked' && x.side === 'attacker'); if (e) return { good: false, held: true, text: voice.pick(['This was not your mistake.', 'You could not know that.', 'A fair try, and it did not work.', 'It was worth trying, and the way is shut.'], ['A defense stood in the way, and now it is on your map.', 'Now you know what protects them here, so take another way.', 'You learned where their wall stands.', 'They were prepared for this, so look for a door they forgot.']) }; }
  // What was on offer and worked is never scolded. There may still have been a quicker way.
  const proved = events.some((e) => /^(A stranger is using|It was not Ruben|The real Margot has no idea)/.test(e.title)) || !!after && !!m.to && (after.hosts[m.to].status === 'compromised' && host?.status !== 'compromised' || fresh.length > 0 && fresh.every((a) => after.alerts.find((x) => x.id === a.id)?.state !== 'new')), took = events.some((e) => e.side === 'attacker' && e.outcome === 'success');
  // A job that settled the very alert the advice points at was no weaker way to do it.
  if (!good && v.side === 'defender' && ['call', 'look', 'ring'].includes(kind) && proved && kindOf(bestId) === 'check' && top.to === m.to) good = true;
  if (!good && (v.side === 'attacker' ? took : ['check', 'call', 'look', 'hunt', 'ring'].includes(kind) && (proved || events.some((e) => /hunt finds an? ?intruder|hunt finds intruders/.test(e.title))))) return { good: true, text: voice.pick(['That worked.', 'It worked out.', 'That brought you something.', 'It did the job.'], ['Even stronger was', 'The strongest move was', 'Better still was'].map((t) => `${t} to ${small(top.label)}, because ${because(top, v)}.`)) };
  if (!good && events.some((e) => /does not pick up$/.test(e.title))) return { good, text: voice.pick(['She is on her plane, so nobody picks up.', 'Nobody answers a phone in the air.'], ['Until she lands, there are other ways to find out.', `Until then, the stronger move is to ${small(top.label)}.`]) };
  if (!good && v.side === 'attacker' && events.some((e) => e.side === 'attacker' && e.failed)) return { good, text: voice.pick(['It did not work this time.', 'That attempt got you nowhere.'], [`The stronger move was to ${small(top.label)}, because ${because(top, v)}.`]) };
  if (good) {
    // Nobody is praised for something that did not work. The choice and the result are two things.
    if (miss) return { good, text: voice.pick(['The choice was sound.', 'The idea was right.', 'It was worth a try.'], miss === 'hands' ? ['Your hands let you down, and steadier work would have passed.', 'It failed because the work was hasty.', 'The rushed work gave you away.'] : ['It did not work this time, because people are not machines.', 'This person was careful today, and that can happen.', 'Even good work fails now and then.']) };
    if (events.some((e) => /You were hasty|slipped through your fingers|still unread/.test(e.detail))) return { good, text: voice.pick(['The choice was sound.', 'The right thing to do.', 'The idea was right.'], ['Your hands got only a part of it, and the rest is still there for a second try.', 'You rushed it, so some of it stayed behind.', 'Steadier work would have found all of it.']) };
    if (events.some((e) => /does not pick up$/.test(e.title))) return { good, text: voice.pick(['The right person to ask.', 'The idea was right.'], ['She is in the air, and now you know when she lands.', 'Nobody could know that she is on a plane, and now you do.']) };
    if (events.some((e) => /come away with nothing/i.test(e.title))) return { good, text: voice.pick(['The choice was sound.', 'The right thing to take.'], ['Your hands let you down, so try it once more and take your time.', 'The work was hasty, and the bundle is empty.']) };
    if (events.some((e) => /^That did not work/.test(e.title))) return { good, text: voice.pick(['The choice was sound.', 'The right thing to try.'], ['Your hands let you down, so do it once more and take your time.', 'One step was skipped, and a second try can fix that.', 'The work was hasty, and nothing has changed yet.']) };
    if (events.some((e) => /^You are not sure/.test(e.title))) return { good, text: voice.pick(['The right place to look.', 'The choice was sound.'], ['You read too quickly, and the question is still open.', 'The work was hasty, so look again before you decide.', 'Take your time, because the answer is still in there.']) };
    if (v.side === 'attacker' && events.some((e) => / had doubts and /.test(e.detail))) return { good, text: voice.pick(['The choice was sound.', 'The right person to try.', 'The idea was right.'], ['It worked in spite of the doubts, and cleaner work raises fewer questions.', 'They nearly caught the mistake, so take your time with the next one.', 'It was close, because the rushed work made them wonder.']) };
    if (v.side === 'attacker' && events.some((e) => e.title === 'The connection drops') && (v.now?.id === 'restart' || after?.now?.id === 'restart')) return { good, text: voice.pick(['A sensible choice, and a restart came in between.', 'The plan was fine, and the machine went down for its update.']) };
    if (v.side === 'attacker' && events.some((e) => e.title === 'The connection drops')) return { good, text: voice.pick(['A sensible choice, and they were faster.', 'The plan was fine, and they cut you off before it was done.', 'Right idea, bad luck with the clock.', 'It was worth trying, and they got there first.']) };
    return { good, text: voice.pick(YES, (stepFor(v.scenario.id, id) ?? careFor(v.scenario.id, id))?.words.good ?? (v.side === 'attacker' ? GOOD_ATTACK[book] : GOOD_DEFEND[book] && [...FITTING[book]?.[foundBy(m, v, after, events)] ?? [], ...GOOD_DEFEND[book]]) ?? ['It moves you forward.', 'It fits the moment.']) };
  }
  const label = small(top.label), why = because(top, v);
  return { good, text: voice.pick(weakness(m, v), [`The stronger move was to ${label}, because ${why}.`, `It would have been better to ${label}, because ${why}.`, `First choice here was to ${label}, because ${why}.`]) };
}
