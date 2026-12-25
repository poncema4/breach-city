import { classic, storyOf } from './stories';
import { READY } from './ready';
import { deliver, falseAlarm, makeAlert } from './alerts';
import { attackMoves } from './attack-moves';
import { beginAttack, finishAttack } from './attack-run';
import { attackScore, best, defendScore, FITS, REPEAT, resting, unclear } from './bots';
import { spokenName } from './defenses';
import { defendMoves, START } from './defend-moves';
import { buy, colleagueLooks, finishDefend, finishUnsure, HELP_AFTER, sell } from './defend-run';
import { finishGame } from './ending';
import { newsFor, remember, takenAway } from './news';
import { feedbackFor, Voice } from './verdicts';
import { hintFor } from './hints';
import { Words } from './words';
import { noteProgress } from './tasks';
import { surprise, plan, settleNow, tipFor } from './surprises';
import { evidenceFor } from './evidence';
import { habitsOf } from './people';
import { attackHolds, goals, outage, disruptionOf } from './rules';
import { costOf, expected } from './cost';
import { foeOf, LOCK, LOOK, paceOf, SHUT, WARN } from './setup';
import { addHeat, alarm, alive, createState, emit, held, listed, mentionsIn, span, varied, type Act, type Overrides, type State } from './state';
import type { CreateGame, Game, GameEvent, GameView, Move } from './types';
import type { DefenseId } from '../sim/types';
import { canContinue, viewFor } from './view';

/** The clock, and the promise in types.ts. One minute at a time, both sides under the same rules. */

/** Below this much finished work, the company has stopped itself. */
const WORK_FLOOR = 40;

function judge(s: State): void {
  if (s.phase !== 'live') return;
  noteProgress(s);
  if (goals(s).every((g) => g.done)) return finishGame(s, 'attacker', 'goal');
  if (s.done.has('encrypted')) { if (s.side === 'attacker') addHeat(s, 100); return finishGame(s, 'defender', 'lights-out'); }
  if (s.done.has('settled')) return finishGame(s, 'defender', 'settled');
  if (s.side === 'attacker') {
    if (s.heat >= 100) return finishGame(s, 'defender', 'caught');
    // Whoever has been thrown out for good has been caught, and the bar says the same.
    const dead = storyOf(s)?.dead?.(s);
    if (dead) { s.deadEnd = dead; return finishGame(s, 'defender', 'no-way'); }
    if (!alive(s).length && !canContinue(s)) { addHeat(s, 100); return finishGame(s, 'defender', 'locked-out'); }
  } else if (100 - s.lostWork <= WORK_FLOOR && s.workTold >= WORRIES.length) return finishGame(s, 'attacker', 'stopped-work');
  if (s.minute >= s.deadline) finishGame(s, 'defender', 'time');
}

function computerAttacks(s: State): void {
  const job = s.attackJob, think = () => Math.round(s.tuning.think * (foeOf(s).think ?? 1) * (0.6 + s.roll() * 0.8));
  if (job) {
    if (s.minute < job.doneAt && attackHolds(s, job.act)) return;
    s.attackJob = undefined;
    finishAttack(s, job.act);
    s.attackIdleUntil = s.minute + think() + (alive(s).length ? 0 : 12);
    return;
  }
  if (s.minute < s.attackIdleUntil) return;
  const v = viewFor(s, 'attacker');
  v.heat = Math.round(v.heat * s.tuning.nerves);
  const emergency = storyOf(s)?.held?.(s) || s.portUp || s.paymentsHeld || s.bridgeUp || s.cablesStopped || s.outsideBlocked;
  const story = storyOf(s), waiting = !!story && (story.held?.(s) || s.portUp || s.paymentsHeld || s.phonesFrozen);
  if (!held(s).length && !story?.foothold?.(s) && !s.outsideBlocked && !waiting && s.entriesUsed >= foeOf(s).entries) return finishGame(s, 'defender', 'gave-up');
  const pick = best(attackMoves(s), (m) => { const x = attackScore(m, v, true); return x > 60 ? x + s.roll() * 70 : x; });
  const act = pick.move as Act;
  if (act.kind === 'wait' && pick.score < 60 && !emergency && ++s.waits > 2) {
    const settle = attackMoves(s).find((m) => m.kind === 'settle');
    if (!settle) return finishGame(s, 'defender', 'gave-up');
    s.attackJob = { act: settle, doneAt: s.minute + settle.minutes };
    return;
  }
  beginAttack(s, act);
  s.attackJob = { act, doneAt: s.minute + Math.max(2, Math.round(act.minutes * (foeOf(s).haste ?? 1))) };
}

function computerDefends(s: State): void {
  // A beginner who gives the last order gets to see it work. Nothing is raised or cut in those few minutes.
  if (s.lastOrder) return;
  // While the team sits in its meeting or stands outside for the drill, nobody follows up on anything.
  // What they had begun is left on the desk, and afterwards they decide anew.
  if (s.now?.id === 'meeting' || s.now?.id === 'drill') { if (s.defendJob) { s.defendLast.delete(s.defendJob.act.id); s.defendJob = undefined; } return; }
  const job = s.defendJob;
  if (job) {
    if (s.minute < job.doneAt) return;
    s.defendJob = undefined;
    finishDefend(s, job.act);
    s.defendIdleUntil = s.minute + Math.round(s.tuning.respond * paceOf(s) * (0.6 + s.roll() * 0.8));
    return;
  }
  // A port that stands still costs too much, so its bridge comes down again after a few hours, ready or not.
  if (!s.portUp) s.portUntil = undefined; else s.portUntil ??= s.minute + 150;
  const lower = s.portUntil !== undefined && s.minute >= s.portUntil && defendMoves(s).find((m) => m.id === 'lower-port');
  if (lower) { s.defendJob = { act: lower, doneAt: s.minute + lower.minutes }; return; }
  // Customs waits at the partner door as well. Once the hole is closed there is no reason left to keep it shut.
  const open = s.facts.has('shielded') && s.facts.has('fixed') && defendMoves(s).find((m) => m.id === 'unshield:partner');
  if (open && !open.locked && s.minute >= s.defendIdleUntil) { s.defendJob = { act: open, doneAt: s.minute + open.minutes }; return; }
  // The same goes for a server that everybody needs. After two hours somebody sets it up again.
  if (varied(s) && s.minute >= s.defendIdleUntil) {
    const needed = Object.keys(s.status).find((h) => s.status[h] === 'isolated' && disruptionOf(h) >= 2 && s.minute - (s.cutAt.get(h) ?? s.minute) > 120), rebuild = needed && defendMoves(s).find((m) => m.id === `restore:${needed}`);
    if (rebuild && !rebuild.locked) { s.defendJob = { act: rebuild, doneAt: s.minute + rebuild.minutes }; return; }
  }
  // When suspicion is very high someone pulls the big lever, and lets go again when things calm down.
  const lever = classic(s) && s.heat > 78 && !s.bridgeUp && s.scenario.id !== 'helpful-assistant' && !s.done.has('lever');
  if (lever || (s.bridgeUp && (s.heat < 55 || s.minute >= (s.leverUntil ?? 0)))) {
    if (lever) { s.done.add('lever'); s.leverUntil = s.minute + 75; }
    const act = defendMoves(s).find((m) => m.kind === 'bridge')!;
    s.defendJob = { act, doneAt: s.minute + act.minutes };
    return;
  }
  if (s.minute < s.defendIdleUntil) return;
  // Whoever was sent to delete the backups can never win once a copy is out of reach, so nobody takes one offline in that game.
  // The bar says what they do. Nobody searches while nobody worries, and nobody locks anything before they are sure that somebody is here.
  const may = (m: Act) => !(m.id === 'lock-backups' && s.aim.not?.includes('immutable-backups')) && !(m.id === 'freeze:phones' && s.aim.id === 'lights' && !s.facts.has('device')) && (m.group === 'recover' || (m.group === 'investigate' ? s.heat >= LOOK || s.facts.has('public') : s.heat >= LOCK || s.facts.has('public') && m.id === 'shield:partner' || s.alerts.some((a) => a.urgent && a.state === 'new' && a.host === m.to)));
  const calm = !s.confirmed.size && !s.alerts.some((a) => a.state === 'new' || a.finding?.includes('Someone else controls')) && !Object.values(s.status).includes('isolated')
    && !s.facts.has('shielded') && !s.paymentsHeld && !s.portUp && !s.onPaper && !(s.facts.has('fix-out') && !s.facts.has('fixed'));
  if (calm) return;
  const v = viewFor(s, 'defender');
  const pick = best(defendMoves(s, true).filter(may), (m) => (s.minute - (s.defendLast.get(m.id) ?? -999) < REPEAT(m.id) * 1.5 ? -1 : defendScore(m, v)));
  if (pick.score < 100) { s.defendIdleUntil = s.minute + 5; return; }
  const act = pick.move as Act;
  s.defendLast.set(act.id, s.minute);
  s.defendJob = { act, doneAt: s.minute + act.minutes };
}

/** The bar crosses a line, and the other side does something about it. The player hears what that means. */
const LINES: [at: number, title: string, detail: string][] = [
  [LOOK, 'Somebody looks into it', 'A few odd lines were read twice. From now on they check every alarm that comes in.'],
  [LOCK, 'They are searching for you', 'They know that somebody is here. From now on they lock machines and logins. Lie low or wipe tracks, and they lose the trail.'],
  [WARN, 'This is the last warning', 'They are one step behind you. The next loud thing ends it, so sit still or clean up.']];
/** The order that ends the plan of a story. */
const FINAL = /^(encrypt|stop:|lock:)/;
const lineIn = (s: State) => s.events.slice(s.turnFrom).find((e) => LINES.some(([, title]) => title === e.title));
/** The bar can come down again within the same turn. Then the announcement says so, because the bar on the screen does. */
function settleBar(s: State): void {
  const e = lineIn(s);
  if (e && s.phase === 'live' && Math.round(s.heat) < LINES.find(([, title]) => title === e.title)![0]) e.detail += ' It has cooled down a little since then.';
}

/** Clean work still moves the bar, and a new player wonders why. Said the first two times, and never when something else moved it. */
function tellClean(s: State, was: number): void {
  if (s.side !== 'attacker' || s.difficulty === 'expert' || s.phase !== 'live' || s.cleanTold >= 2 || s.skill < 0.8 || s.miss || Math.round(s.heat) <= was) return;
  const turn = s.events.slice(s.turnFrom), mine = turn.filter((e) => e.side === 'attacker').at(-1);
  if (!mine || mine.outcome === 'blocked' || mine.title === 'The connection drops' || turn.some((e) => e.side === 'defender' && e.seen && e.outcome !== 'info')) return;
  s.cleanTold++;
  mine.detail += ' Every move leaves a trace, and your clean work kept this one smaller.';
}

function tellBar(s: State): void {
  if (s.side !== 'attacker' || s.phase !== 'live') return;
  while (s.told && s.heat < LINES[s.told - 1][0] - 10) s.told--;
  // The screen shows whole numbers, so the lines are crossed by whole numbers too.
  const now = LINES.filter(([at]) => Math.round(s.heat) >= at).length;
  if (now <= s.told || s.heat >= 100 || goals(s).every((g) => g.done)) return;
  // Nobody starts to search in the middle of a meeting or a drill. The last warning is about the player and cannot wait.
  if (now < LINES.length && (s.now?.id === 'meeting' || s.now?.id === 'drill')) return;
  s.told = now;
  // One turn, one announcement: the highest line it reached. A lower one that was said on the way there is taken back.
  const old = lineIn(s);
  if (old) {
    if (LINES.findIndex(([, title]) => title === old.title) + 1 > now) return;
    s.events.splice(s.events.indexOf(old), 1);
    s.events.forEach((e, i) => { e.index = i; });
  }
  // Lying low is good advice, except when time itself is what gives the player away.
  const risk = storyOf(s)?.waiting?.(s), detail = risk ? LINES[now - 1][2].replace(/ (Lie low|The next loud).*$/, ` ${risk}`) : LINES[now - 1][2];
  emit(s, 'defender', 'info', { title: LINES[now - 1][1], detail, from: 'soc', to: 'soc', seen: true });
}

/** Some stories have news of their own. */
function tellTime(s: State): void {
  const story = storyOf(s);
  if (!story?.tick) return;
  const before = new Set(s.facts);
  story.tick(s);
  if (s.facts.has('public') && !before.has('public')) {
    emit(s, 'defender', 'info', { title: 'A new hole is in the news', detail: `The maker of the file transfer program warns everyone. Strangers can get in without a login, and there is no fix yet.${s.side === 'defender' && s.defenses.has('emergency-patching') ? ' Your emergency patching puts a shield in front of the hole, so nobody new climbs in there.' : ''}`, from: 'internet', to: 'partner', show: 'message', seen: true });
    if (s.side === 'attacker') alarm(s, SHUT, 'the hole that you use is in the news');
    deliver(s, makeAlert(s, 'notice', 'partner', true));
  }
  if (s.facts.has('fix-out') && !before.has('fix-out')) emit(s, 'defender', 'info', { title: 'The supplier publishes a fix', detail: 'It closes the hole for everyone who installs it. It does not throw anyone out.', from: 'internet', to: 'partner', show: 'fix-arrives', seen: true });
}

/** Nobody loses a day because too much was switched off without hearing about it twice first. */
const WORRIES: [lost: number, title: string, detail: string][] = [
  [36, 'Too much work stands still', 'More than a third of the day\'s work is already lost. If this goes on, the company sends everybody home, and then you have lost the day. Look at what is switched off, clean it, and switch it on again.'],
  [50, 'The company is about to close for today', 'Half of the day\'s work is lost, and this is the last warning. If a little more gets lost, everybody goes home and the day is over for you. Bring back whatever you can.']];
function tellWork(s: State): void {
  const next = WORRIES[s.workTold];
  if (!next || s.lostWork < next[0]) return;
  s.workTold++;
  emit(s, 'defender', 'info', { title: next[1], detail: next[2], from: 'soc', to: 'soc', seen: true });
}

/** A city that is shut is quiet, and a player who waits for the end has to hear that it will not come by itself. */
function tellShut(s: State): void {
  s.shutAll++;
  if (++s.shutFor % 180 !== 60) return;
  const what = [s.outsideBlocked && 'the outside connection', s.bridgeUp && 'the server bridge', s.portUp && 'the port bridge', s.paymentsHeld && 'every payment'].filter((x): x is string => !!x);
  emit(s, 'defender', 'info', { title: 'You keep the city shut, and the day stands still', detail: `${what.length ? `You have held ${listed(what)} for ${span(s.shutFor)}.` : `You have kept that door shut for ${span(s.shutFor)}.`} Attackers do not go home because of that. They wait until you open again, and so do the outside experts. Clean up what you know about, change stolen passwords, and then open.`, from: 'soc', to: 'soc', seen: true });
}

/** Runs the city for a number of minutes. Stops early when `stop` says so or the game ends. */
function run(s: State, minutes: number, stop: () => boolean = () => false): void {
  for (let i = 0; i < minutes && s.phase === 'live' && !stop(); i++) {
    s.minute++;
    s.lostWork += outage(s) / 240;
    // Holding everything shut does not make an attacker go home, it only makes them wait.
    if (s.side === 'defender') {
      tellWork(s);
      const big = s.bridgeUp || s.outsideBlocked || s.portUp || s.paymentsHeld, own = !!storyOf(s)?.held?.(s);
      s.shutNow = big || own;
      if (s.shutNow) s.deadline++;
      // A door that has to stay shut until a fix is out is good work, and nobody is told off for it.
      if ((big || own) && !storyOf(s)?.advised?.(s)) tellShut(s); else s.shutFor = 0;
    }
    tellTime(s);
    surprise(s);
    // Cold goods forgive an hour without orders, and not much more.
    if (s.portUp || s.status.tos === 'isolated') { if (++s.coldMinutes === 90 && !s.onPaper) { s.lostWork += 4; emit(s, 'defender', 'info', { title: 'The first containers get warm', detail: 'Food and medicine wait for a truck that nobody can call. The paper plan or the bridge would help.', from: 'reefer', to: 'reefer', show: 'cold-alarm', seen: true }); } } else s.coldMinutes = 0;
    if (s.minute % (s.side === 'attacker' ? s.tuning.fade : 12) === 0) addHeat(s, -1);
    for (const left of s.side === 'attacker' ? [180, 60] : []) if (s.deadline - s.minute === left) emit(s, 'defender', 'info', { title: `${left / 60 === 1 ? 'One hour' : `${['', '', 'Two', 'Three'][left / 60]} hours`} left`, detail: 'After that, a full check of every machine begins, and it will find what you left behind.', from: 'soc', to: 'soc', seen: true });
    // Alarms like company, so a real one sometimes arrives beside one that means nothing.
    for (const a of s.arriving.filter((x) => x.minute <= s.minute)) { deliver(s, a); if (s.side === 'defender' && s.roll() < 0.3) falseAlarm(s); }
    s.arriving = s.arriving.filter((x) => x.minute > s.minute);
    // Fewer people are at work behind shut doors, so fewer harmless things happen.
    const quiet = (s.defenses.has('logging') ? 0.45 : 1) * (s.side === 'defender' && s.shutNow ? 0.45 : 1);
    if (s.roll() < (s.tuning.noise * quiet) / 60) { falseAlarm(s); if (s.side === 'defender' && s.roll() < 0.15) falseAlarm(s); }
    if (s.side === 'defender') computerAttacks(s); else { computerDefends(s); tellBar(s); }
    if (s.side === 'defender') storyOf(s)?.settle?.(s);
    judge(s);
  }
}

export function newGame(options: Parameters<CreateGame>[0], over: Overrides = {}): Game {
  const s = createState(options, over);
  if (s.side === 'attacker' && (over.ready ?? READY[options.scenario][options.side][options.difficulty]).surprises) s.ahead = plan(options.scenario, options.seed);
  // The list stays good until something happens, and screens ask for it often.
  let ready: Act[] | undefined;
  const list = (): Act[] => (ready ??= s.side === 'attacker' ? withGhosts(attackMoves(s)) : defendMoves(s));
  /** Moves the defenders took away stay on the list for a while with the reason, so nothing vanishes without a word. */
  const ghosts = new Map<string, { act: Act; until: number }>();
  const withGhosts = (now: Act[]): Act[] => {
    const there = new Set(now.map((m) => m.id)), labels = new Set(now.map((m) => m.label));
    for (const [id, g] of ghosts) if (there.has(id) || s.minute > g.until || !takenAway(s, g.act)) ghosts.delete(id);
    return s.phase === 'live' ? [...now, ...[...ghosts.values()].filter((g) => !labels.has(g.act.label)).slice(-5).map((g) => ({ ...g.act, locked: takenAway(s, g.act)! }))] : now;
  };
  let before = remember(s, []);
  const haunt = () => {
    if (s.side !== 'attacker' || s.phase !== 'live') return;
    const there = new Set(attackMoves(s).map((m) => m.id));
    for (const act of before.moves) if (!there.has(act.id) && takenAway(s, act)) ghosts.set(act.id, { act, until: s.minute + 60 });
  };
  /** Whether a choice was close to the best one, for the grade. Any look around is fine while nothing is urgent. */
  const choose = (act: Act, v: GameView, all: Act[], advised?: string) => {
    if (['start', 'sell'].includes(act.kind)) return;
    s.picks++;
    if (act.kind === 'buy') { if (FITS[s.scenario.id].includes(act.id.slice(4) as DefenseId)) s.wise++; return; }
    // Whoever follows the advice has chosen well, and what was done a moment ago is no better choice.
    if (act.id === advised) { s.wise++; return; }
    if (s.side === 'defender') all = all.filter((m) => m.id === act.id || !resting(v, m.id, lastDone.get(m.id)));
    const score = (m: Move) => (s.side === 'attacker' ? attackScore(m, v) : defendScore(m, v)), top = best(all, score).score, own = score(act);
    if (own >= top * 0.86 || (s.side === 'defender' && top < 100 && act.group === 'investigate')) s.wise++;
  };
  const voice = new Voice();
  const words = new Words(), plain = s.difficulty === 'guided';
  const since = (n: number): GameEvent[] => s.events.slice(n).filter((e) => e.seen).map(asSeen).map((e) => (plain ? { ...e, detail: words.explain(e.detail, true) } : e));
  /** A defender who plugs a machine back in sees it come back, not that someone is still inside. History keeps the truth. */
  const asSeen = (e: GameEvent): GameEvent => { const c = copy(e); if (s.side === 'defender') for (const f of c.effects) if (f.status === 'compromised') f.status = 'healthy'; return c; };

  /** Where the last turn began, so a question talks about what just happened and nothing older. */
  let turnStart = 0;
  /** When the player last finished each move. */
  const lastDone = new Map<string, number>();
  /** Counts everything that can change the choices, so they hold still while the player thinks. */
  const turn = () => s.seed * 31 + s.events.length * 7 + s.minute + s.alerts.length * 3 + s.budget * 5;
  const nudge = (v: GameView) => (s.difficulty === 'guided' ? hintFor(v, list().map(publicMove), turn(), s.events.slice(turnStart).filter((e) => e.seen && e.outcome !== 'info').at(-1), (id) => lastDone.get(id), s.side === 'attacker' ? Math.max(s.reached, Math.min(3, s.task.far(s))) : s.reached, (id) => expected(s, list().find((m) => m.id === id))) : undefined);
  /** After a guided choice, the first thing the player sees also says how good the choice was. */
  const judged = (events: GameEvent[], act: Act, was: GameView, hint: GameView['hint'], options: Move[]): GameEvent[] => {
    if (events.length && hint?.choices) events[0].feedback = feedbackFor(voice, was, options, act.id, hint.move!, events, s.miss, viewFor(s, s.side), costOf(s, act, was.heat));
    return events;
  };

  return {
    view(): GameView {
      const v = viewFor(s, s.side, true), hint = nudge(v);
      // The card about a surprise and the marked step stand side by side, so its advice has to fit that step.
      const step = hint?.move && v.now ? list().find((m) => m.id === hint.move) : undefined;
      if (step) v.now = { ...v.now!, tip: tipFor(v.now!, step, v.now!.until - v.minute) };
      return { ...v, news: s.phase === 'prepare' ? [] : newsFor(s, before, list()), ...(hint ? { hint: { ...hint, text: words.explain(hint.text, false) } } : {}) };
    },
    moves: () => list().map(publicMove),
    evidence(id) {
      const act = list().find((m) => m.id === id), ev = act && evidenceFor(s, act);
      // The tool and the story use the same words, explained ones included.
      return ev?.says && plain ? { ...ev, says: words.explain(ev.says, false, nudge(viewFor(s, s.side))?.text) } : ev;
    },
    habits: habitsOf,
    play(id, work) {
      const act = list().find((m) => m.id === id), n = s.events.length;
      // A double click on a shop button is not a mistake worth crashing for.
      if ((!act || act.locked) && /^(buy|sell):/.test(id)) return [];
      if (!act) throw new Error(`No such move right now: ${id}`);
      if (act.locked) throw new Error(`That move is locked: ${act.locked}`);
      const was = viewFor(s, s.side), options = s.difficulty === 'guided' ? list().map(publicMove) : [], hint = nudge(was);
      if (hint) words.explain(hint.text, true);
      choose(act, was, list(), hint?.move);
      s.miss = undefined;
      before = remember(s, list());
      ready = undefined;
      turnStart = s.turnFrom = n;
      s.turnAt = s.minute;
      if (s.now) s.now = { ...s.now, heard: true };
      const skill = Number.isFinite(work?.skill) ? Math.max(0, Math.min(1, work!.skill)) : 0.5;
      s.skill = skill;
      s.took = Array.isArray(work?.took) ? work!.took!.filter((x) => typeof x === 'string') : undefined;
      s.found = Number.isFinite(work?.found) ? Math.max(0, Math.min(1, work!.found!)) : undefined;
      // Clean work saves a few minutes and clumsy work costs some. Waiting is waiting, however well it is done.
      const minutes = act.minutes < 5 || act.kind === 'wait' ? act.minutes : Math.max(1, Math.round(act.minutes * (1 + (0.5 - skill) * (s.side === 'defender' ? (skill < 0.5 ? 0.6 : 0.4) : classic(s) === skill < 0.5 ? 0.6 : 0.3))));
      if (act.minutes && act.kind !== 'wait') { s.workSum += skill; s.workCount++; }
      if (act.kind === 'buy') {
        buy(s, id.slice(4) as DefenseId);
        // Guided play talks about every choice, and this one would otherwise pass in silence.
        if (s.difficulty === 'guided') emit(s, 'defender', 'info', { title: `You add ${spokenName(id.slice(4) as DefenseId)}`, detail: act.why });
        return judged(since(n), act, was, hint, options);
      }
      if (act.kind === 'sell') { sell(s, id.slice(5) as DefenseId); return []; }
      if (act.kind === 'start') {
        s.phase = 'live';
        noteProgress(s);
        // The replay opens with the finished plan and not with the shopping.
        s.events.length = 0;
        const owned = [...s.defenses].map(spokenName);
        emit(s, 'defender', 'info', { title: 'You open the city for business', detail: owned.length ? `You start the day with ${listed(owned)}.` : 'You start the day without a single defense.' });
        before = remember(s, []);
        return [];
      }
      if (s.side === 'attacker') {
        s.rose = [];
        s.lastOrder = s.difficulty === 'guided' && FINAL.test(act.id) && goals(s).filter((g) => !g.done).length === 1;
        s.still = act.kind === 'wait';
        s.trickle = act.family === 'send-out' && (act.noise ?? 0) <= 1;
        beginAttack(s, act);
        run(s, minutes, () => !attackHolds(s, act));
        if (s.phase === 'live') { finishAttack(s, act); settleNow(s); tellClean(s, was.heat); tellBar(s); }
        s.lastOrder = s.trickle = s.still = false;
        // Outside, with every door shut: after two hours nothing opens again, and they have the traces.
        s.outside = alive(s).length || attackMoves(s).some((m) => !m.locked && m.kind !== 'wait' && m.kind !== 'settle') ? 0 : s.outside + minutes;
        if (s.phase === 'live' && s.outside >= 120) { s.blame = 'the last way in was closed, and your traces were still there'; addHeat(s, 100); finishGame(s, 'defender', 'locked-out'); }
      } else {
        // Looking tells how things are at the moment you look, which is also what the tool has just shown. The minutes pass while you write it down.
        const open = act.group === 'investigate' && skill < 0.5 ? evidenceFor(s, act) : undefined;
        if (open) {
          finishUnsure(s, act, open);
          // The colleague reads what the records say now, like any other look, and it takes the two of them longer.
          const helped = s.glimpses.get(act.id)!.times >= HELP_AFTER(s);
          if (helped) { colleagueLooks(s, act, open.where); lastDone.set(id, s.minute); }
          run(s, minutes + (helped ? 10 : 0));
        } else if (act.group === 'investigate') {
          // The answer is read when the job is done, so what the player knows counts from that minute.
          const known = new Set(s.knewAt.keys());
          s.glimpses.delete(act.id); finishDefend(s, act); run(s, minutes);
          for (const h of s.knewAt.keys()) if (!known.has(h)) s.knewAt.set(h, s.minute);
          for (const a of s.alerts) if (a.state === 'confirmed' && a.handled === s.turnAt) a.handled = s.minute; // proof counts from the minute in which it is read
        }
        else { s.atWork = act; run(s, minutes); s.atWork = undefined; if (s.phase === 'live') { finishDefend(s, act); if (s.side === 'defender') storyOf(s)?.settle?.(s); } }
      }
      s.skill = 0.5;
      // A job with an unclear result is not done, so nothing speaks against doing it again.
      if (!s.events.slice(n).some(unclear)) lastDone.set(id, s.minute);
      judge(s);
      haunt();
      settleBar(s);
      return judged(since(n), act, was, hint, options);
    },
    advance(minutes) {
      const n = s.turnFrom = s.events.length;
      if (s.phase !== 'live' || !(minutes > 0) || !Number.isFinite(minutes)) return [];
      s.fraction += minutes;
      const whole = Math.floor(s.fraction + 1e-9);
      s.fraction -= whole;
      if (whole) { ready = undefined; run(s, whole); haunt(); settleBar(s); ready = undefined; }
      return since(n);
    },
    history: () => s.events.map(copy),
  };
}

const copy = (e: GameEvent): GameEvent => ({ ...e, mentions: mentionsIn(e.title, e.detail), ...(e.technique ? { technique: { ...e.technique } } : {}), effects: e.effects.map((f) => ({ ...f })) });
/** Internal fields stay inside. */
function publicMove(a: Act): Move {
  const m: Move = { id: a.id, side: a.side, group: a.group, label: a.label, why: a.why, minutes: a.minutes };
  if (a.lesson) m.lesson = a.lesson;
  if (a.from) m.from = a.from;
  if (a.to) m.to = a.to;
  if (a.noise !== undefined) m.noise = a.noise;
  if (a.disruption !== undefined) m.disruption = a.disruption;
  if (a.cost !== undefined) m.cost = a.cost;
  if (a.item) m.item = { ...a.item };
  if (a.family) m.family = a.family;
  if (a.clues?.length) m.clues = a.clues.map((c) => ({ ...c }));
  if (a.locked) m.locked = a.locked;
  return m;
}

export const createGame: CreateGame = (options) => newGame(options);
export { START };
