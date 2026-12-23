import { deliver, falseAlarm } from './alerts';
import { attackMoves } from './attack-moves';
import { beginAttack, finishAttack } from './attack-run';
import { attackScore, best, defendScore, REPEAT } from './bots';
import { defendMoves, START } from './defend-moves';
import { buy, finishDefend } from './defend-run';
import { finishGame } from './ending';
import { feedbackFor } from './choices';
import { hintFor } from './hints';
import { attackHolds, goals, outage } from './rules';
import { FOE, PACE } from './setup';
import { addHeat, alive, createState, emit, held, mentionsIn, type Act, type Overrides, type State } from './state';
import type { CreateGame, Game, GameEvent, GameView, Move } from './types';
import type { DefenseId } from '../sim/types';
import { canContinue, viewFor } from './view';

/** The clock, and the promise in types.ts. One minute at a time, both sides under the same rules. */

/** Below this much finished work, the company has stopped itself. */
const WORK_FLOOR = 40;

function judge(s: State): void {
  if (s.phase !== 'live') return;
  if (goals(s).every((g) => g.done)) return finishGame(s, 'attacker', 'goal');
  if (s.done.has('encrypted')) return finishGame(s, 'defender', 'lights-out');
  if (s.done.has('settled')) return finishGame(s, 'defender', 'settled');
  if (s.side === 'attacker') {
    if (s.heat >= 100) return finishGame(s, 'defender', 'caught');
    if (!alive(s).length && !canContinue(s)) return finishGame(s, 'defender', 'locked-out');
  } else if (100 - s.lostWork <= WORK_FLOOR) return finishGame(s, 'attacker', 'stopped-work');
  if (s.minute >= s.deadline) finishGame(s, 'defender', 'time');
}

function computerAttacks(s: State): void {
  const job = s.attackJob, think = () => Math.round(s.tuning.think * (0.6 + s.roll() * 0.8));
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
  const emergency = s.bridgeUp || s.cablesStopped || s.outsideBlocked;
  if (!held(s).length && !s.outsideBlocked && s.entriesUsed >= FOE[s.scenario.id][s.difficulty].entries) return finishGame(s, 'defender', 'gave-up');
  const pick = best(attackMoves(s), (m) => { const x = attackScore(m, v); return x > 60 ? x + s.roll() * 70 : x; });
  const act = pick.move as Act;
  if (act.kind === 'wait' && pick.score < 60 && !emergency && ++s.waits > 2) {
    const settle = attackMoves(s).find((m) => m.kind === 'settle');
    if (!settle) return finishGame(s, 'defender', 'gave-up');
    s.attackJob = { act: settle, doneAt: s.minute + settle.minutes };
    return;
  }
  beginAttack(s, act);
  s.attackJob = { act, doneAt: s.minute + act.minutes };
}

function computerDefends(s: State): void {
  const job = s.defendJob;
  if (job) {
    if (s.minute < job.doneAt) return;
    s.defendJob = undefined;
    finishDefend(s, job.act);
    s.defendIdleUntil = s.minute + Math.round(s.tuning.respond * PACE[s.scenario.id][s.difficulty] * (0.6 + s.roll() * 0.8));
    return;
  }
  // When suspicion is very high someone pulls the big lever, and lets go again when things calm down.
  const lever = s.heat > 78 && !s.bridgeUp && s.scenario.id !== 'helpful-assistant' && !s.done.has('lever');
  if (lever || (s.bridgeUp && (s.heat < 55 || s.minute >= (s.leverUntil ?? 0)))) {
    if (lever) { s.done.add('lever'); s.leverUntil = s.minute + 75; }
    const act = defendMoves(s).find((m) => m.kind === 'bridge')!;
    s.defendJob = { act, doneAt: s.minute + act.minutes };
    return;
  }
  if (s.minute < s.defendIdleUntil) return;
  const calm = !s.confirmed.size && !s.alerts.some((a) => a.state === 'new' || a.finding?.includes('Someone else controls')) && !Object.values(s.status).includes('isolated');
  if (calm) return;
  const v = viewFor(s, 'defender');
  const pick = best(defendMoves(s, true), (m) => (s.minute - (s.defendLast.get(m.id) ?? -999) < REPEAT(m.id) * 1.5 ? -1 : defendScore(m, v)));
  if (pick.score < 100) { s.defendIdleUntil = s.minute + 5; return; }
  const act = pick.move as Act;
  s.defendLast.set(act.id, s.minute);
  s.defendJob = { act, doneAt: s.minute + act.minutes };
}

/** Runs the city for a number of minutes. Stops early when `stop` says so or the game ends. */
function run(s: State, minutes: number, stop: () => boolean = () => false): void {
  for (let i = 0; i < minutes && s.phase === 'live' && !stop(); i++) {
    s.minute++;
    s.lostWork += outage(s) / 240;
    // Holding everything shut does not make an attacker go home, it only makes them wait.
    if (s.side === 'defender' && (s.bridgeUp || s.outsideBlocked)) s.deadline++;
    if (s.minute % 12 === 0) addHeat(s, -1);
    for (const a of s.arriving.filter((x) => x.minute <= s.minute)) deliver(s, a);
    s.arriving = s.arriving.filter((x) => x.minute > s.minute);
    const quiet = s.defenses.has('logging') ? 0.45 : 1;
    if (s.roll() < (s.tuning.noise * quiet) / 60) falseAlarm(s);
    if (s.side === 'defender') computerAttacks(s); else computerDefends(s);
    judge(s);
  }
}

export function newGame(options: Parameters<CreateGame>[0], over: Overrides = {}): Game {
  const s = createState(options, over);
  // The list stays good until something happens, and screens ask for it often.
  let ready: Act[] | undefined;
  const list = (): Act[] => (ready ??= s.side === 'attacker' ? attackMoves(s) : defendMoves(s));
  const since = (n: number): GameEvent[] => s.events.slice(n).filter((e) => e.seen).map(asSeen);
  /** A defender who plugs a machine back in sees it come back, not that someone is still inside. History keeps the truth. */
  const asSeen = (e: GameEvent): GameEvent => { const c = copy(e); if (s.side === 'defender') for (const f of c.effects) if (f.status === 'compromised') f.status = 'healthy'; return c; };

  /** Where the last turn began, so a question talks about what just happened and nothing older. */
  let turnStart = 0;
  /** When the player last finished each move. */
  const lastDone = new Map<string, number>();
  const tired = (id: string) => s.minute - (lastDone.get(id) ?? -999) < REPEAT(id);
  /** Counts everything that can change the choices, so they hold still while the player thinks. */
  const turn = () => s.seed * 31 + s.events.length * 7 + s.minute + s.alerts.length * 3 + s.budget * 5;
  const nudge = (v: GameView) => (s.difficulty === 'guided' ? hintFor(v, list().map(publicMove), turn(), s.events.slice(turnStart).filter((e) => e.seen && e.outcome !== 'info').at(-1), tired) : undefined);
  /** After a guided choice, the first thing the player sees also says how good the choice was. */
  const judged = (events: GameEvent[], act: Act, before: GameView, hint: GameView['hint'], options: Move[]): GameEvent[] => {
    if (events.length && hint?.choices) events[0].feedback = feedbackFor(before, options, act.id, hint.move!, events);
    return events;
  };

  return {
    view(): GameView {
      const v = viewFor(s, s.side, true), hint = nudge(v);
      return hint ? { ...v, hint } : v;
    },
    moves: () => list().map(publicMove),
    play(id) {
      const act = list().find((m) => m.id === id), n = s.events.length;
      if (!act) throw new Error(`No such move right now: ${id}`);
      if (act.locked) throw new Error(`That move is locked: ${act.locked}`);
      const before = viewFor(s, s.side), options = s.difficulty === 'guided' ? list().map(publicMove) : [], hint = nudge(before);
      ready = undefined;
      turnStart = n;
      if (act.kind === 'buy') {
        buy(s, id.slice(4) as DefenseId);
        // Guided play talks about every choice, and this one would otherwise pass in silence.
        if (s.difficulty === 'guided') emit(s, 'defender', 'info', { title: `You add ${act.label[0].toLowerCase()}${act.label.slice(1)}`.replace('add aI', 'add AI'), detail: act.why });
        return judged(since(n), act, before, hint, options);
      }
      if (act.kind === 'start') { s.phase = 'live'; return []; }
      if (s.side === 'attacker') {
        beginAttack(s, act);
        run(s, act.minutes, () => !attackHolds(s, act));
        if (s.phase === 'live') finishAttack(s, act);
      } else {
        run(s, act.minutes);
        if (s.phase === 'live') finishDefend(s, act);
      }
      lastDone.set(id, s.minute);
      judge(s);
      return judged(since(n), act, before, hint, options);
    },
    advance(minutes) {
      const n = s.events.length;
      if (s.phase !== 'live' || !(minutes > 0) || !Number.isFinite(minutes)) return [];
      s.fraction += minutes;
      const whole = Math.floor(s.fraction + 1e-9);
      s.fraction -= whole;
      if (whole) { ready = undefined; run(s, whole); }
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
  if (a.locked) m.locked = a.locked;
  return m;
}

export const createGame: CreateGame = (options) => newGame(options);
export { START };
