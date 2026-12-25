import type { DefenseId } from '../sim/types';
import { makeAlert, deliver } from './alerts';
import { blocked, dayHeat, doubt, emptyHanded, gain, infect, noticed, worked, wrong } from './attack-run';
import type { Step, StepAct, Story } from './story';
import { foeOf } from './setup';
import { classic, storyOf } from './stories';
import { addHeat, rise, cap, clock, convinced, emit, held, moment, the, They, them, their, they, type Act, type State } from './state';
import { cutOff } from './rules';

/** Plays the stories that are told in steps. One set of rules for every one of them. */

const say = (s: State, t: string) => t.replace(/\{(They|they|them|their|Their)\}/g, (_, w: string) => ({ They: They(s), they: they(s), them: them(s), their: their(s), Their: cap(their(s)) })[w]!);
const triedOut = (s: State, x: Step) => (s.tries.get(x.id) ?? 0) >= (x.tries ?? 1);
const base = (s: State, x: Step) => (x.at ? x.at.find((h) => held(s).includes(h)) : x.from);

/** What a step still needs. Some assignments skip a part of the story. */
const needsOf = (s: State, x: Step) => (x.needs ?? []).filter(([f]) => !s.aim.waive?.includes(f));

/** Whether a step can still go on, or something it needs was taken away. */
export function stepHolds(s: State, a: Act): boolean {
  const x = (a as StepAct).step!;
  if (x.closed?.(s)) return false;
  if (x.at && !held(s).includes(a.from ?? '')) return false;
  if ((x.after ?? []).concat(needsOf(s, x).map(([f]) => f)).some((f) => !s.facts.has(f))) return false;
  const from = a.from ?? '', to = a.to ?? '';
  // The machine a step takes over is not always the one it points at: a call to Sofia opens the gateway.
  if ([to, x.host?.[0] ?? ''].some((h) => h && s.status[h] === 'isolated')) return false;
  return !(from && to && from !== to && cutOff(s, from, to));
}

export function stepMoves(s: State): Act[] {
  const story = storyOf(s);
  if (!story || s.phase !== 'live') return [];
  const out: Act[] = [];
  for (const x of story.steps) {
    if (x.shown?.(s) === false || s.facts.has(x.gives[0]) || triedOut(s, x) || x.until?.some((f) => s.facts.has(f)) || x.after?.some((f) => !s.facts.has(f))) continue;
    const from = base(s, x);
    if (x.at && !from) continue;
    const wall = x.walls?.find((w) => s.knownDefenses.has(w.by) && (!w.when || w.when(s))), need = needsOf(s, x).find(([f]) => !s.facts.has(f));
    const act: StepAct = { id: x.id, side: 'attacker', kind: 'step', step: x, group: x.group, label: x.label, why: x.why, lesson: x.lesson, minutes: x.minutes, noise: x.noise, family: x.family, from: from ?? x.from, to: x.to ?? from };
    if (need) act.locked = need[1];
    else if (wall) act.locked = wall.known;
    else if (x.closed?.(s)) act.locked = x.closed(s);
    else if (!stepHolds(s, act)) act.locked = 'That way is closed right now.';
    out.push(act);
  }
  return out;
}

export function beginStep(s: State, a: Act): void {
  const b = (a as StepAct).step!.begin;
  if (!b) return;
  emit(s, 'attacker', 'info', { title: say(s, b.title), detail: say(s, b.detail), from: b.from ?? a.from, to: b.to ?? a.to, show: b.show });
  if (b.alert && s.side === 'defender' && s.roll() < { guided: 1, standard: 0.75, expert: 0.55 }[s.difficulty]) deliver(s, makeAlert(s, b.alert[0], b.alert[1], true));
}

export function finishStep(s: State, a: Act): void {
  const x = (a as StepAct).step!;
  s.tries.set(x.id, (s.tries.get(x.id) ?? 0) + 1);
  if (x.entry) s.entriesUsed++;
  const wall = x.walls?.find((w) => s.defenses.has(w.by) && (!w.when || w.when(s)));
  if (wall) return blocked(s, a, wall.by as DefenseId, say(s, wall.title), say(s, wall.detail), { at: wall.at, kind: wall.alert });
  if (emptyHanded(s, a)) { s.tries.set(x.id, s.tries.get(x.id)! - 1); return; }
  // Careful preparation tilts the odds, and it never decides them alone.
  const base = (x.odds?.(s) ?? 1) + (s.side === 'defender' ? foeOf(s).charm ?? 0 : 0), odds = (skill: number) => Math.min(0.97, base + (s.side === 'attacker' ? (skill - 0.5) * (skill < 0.5 ? 0.6 : 0.5) : 0));
  if (x.odds && !convinced(s, odds)) {
    const m = x.miss!;
    emit(s, 'attacker', 'info', { title: say(s, m.title), detail: say(s, m.detail), from: a.from, to: a.to, lesson: x.lesson, failed: true });
    wrong(s, a, 9);
    if (m.alert) deliver(s, makeAlert(s, m.alert, m.at ?? a.to!, true, a.from, true));
    return;
  }
  // Somebody who was thrown out and got in again is the turn of the day, and the report has to tell it.
  if (s.side === 'defender' && x.host && s.everInfected.has(x.host[0]) && !s.infected.has(x.host[0])) moment(s, { title: `They came back to ${the(x.host[0])}`, learn: 'incident-response', good: false, weight: 12, tag: `back:${x.host[0]}`, lesson: `At ${clock(s.minute)} they got in again. ${say(s, x.title)}. Cleaning a machine throws them out, and the way they came in needs closing too.` });
  const effects = [...(x.host ? infect(s, x.host[0], x.host[1], a.from && a.from !== 'internet' ? a.from : undefined) : []), ...(x.effects?.(s) ?? [])];
  const first = !['admin', 'clerk'].some((f) => s.ever.has(f));
  x.gives.forEach((f) => { s.facts.add(f); s.ever.add(f); });
  storyOf(s)?.update?.(s);
  if (x.keys) gain(s, x.keys);
  x.maps?.forEach((h) => s.known.add(h));
  s.waits = 0;
  emit(s, 'attacker', x.outcome ?? 'success', { title: say(s, x.title), detail: doubt(s, a) + say(s, x.detail), from: a.from, to: a.to, lesson: x.lesson, show: x.show, effects, ...(effects.some((e) => e.status !== 'compromised') ? { seen: true } : {}) });
  if (x.missing) worked(s, x.missing.by, x.missing.title, say(s, x.missing.what), x.missing.weight);
  if (x.heat) addHeat(s, x.heat);
  // Beginners get a sign of every step that counts. What they make of it is up to them. On the next level the first stolen name gives a sign a little more often, because nothing else shows it. After a stranger was thrown out once, everybody looks twice.
  if (x.alert) noticed(s, a, x.alert.kind, x.alert.at, s.side === 'defender' && (s.difficulty === 'guided' && x.noise > 0 || !!x.entry && (s.facts.has('thrown-out') || s.difficulty === 'standard' && s.scenario.id === 'help-desk-call' && first && s.roll() < 0.15))); else if (s.side === 'attacker') rise(s, x.noise, dayHeat(s, a), a.label, a.from === 'internet'); else addHeat(s, [0.5, 3, 7, 14][x.noise] * s.tuning.heat * dayHeat(s, a));
}

/** Clean work makes less noise, clumsy work makes a lot more. At 0.5 nothing changes. */
export const loudness = (s: State) => (s.side === 'attacker' ? 1 + (0.5 - s.skill) * (s.skill < 0.5 ? (classic(s) ? 1.2 : 1) : 0.9) : 1);

/** Facts that die with a password or a machine. */
export function untie(s: State, story: Story | undefined, how: 'reset' | 'rebuilt', what: string): string[] {
  const gone = (story?.tied?.[how]?.[what] ?? []).filter((f) => s.facts.delete(f));
  // What was lost can be tried again, by someone patient.
  for (const x of story?.steps ?? []) if (gone.includes(x.gives[0]) && (s.tries.get(x.id) ?? 0) > 0 && !x.entry) s.tries.set(x.id, s.tries.get(x.id)! - 1);
  return gone;
}
