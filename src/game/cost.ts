import { heatToday } from './day';
import { LOOK, RISE } from './setup';
import { heatNow } from './surprises';
import { clamp, host, type Act, type State } from './state';

/** What a step does to the bar, said before and after it. Everything in here is for the guided level. */

/** From this many points on, a step gets a word about its price. */
export const PRICEY = 9;

/** What a step with ordinary hands will add, as far as the attacker can know. */
export function expected(s: State, a: Act | undefined): number {
  const n = a?.noise ?? 0;
  if (!a || !n || a.group === 'wait' || a.kind === 'encrypt') return 0;
  const at = host(a.to && a.to !== 'internet' && a.to !== 'mail' ? a.to : a.from && a.from !== 'internet' ? a.from : 'mail'), near = at.segment === 'core', guard = s.knownDefenses.has('edr') && (near || at.kind === 'workstation');
  // What counts is the moment when the step is finished, and a surprise may be over by then.
  const then = s.now && s.now.until > s.minute + a.minutes ? s.now : undefined, more = heatToday(s.day, a.id, n) * heatNow(then, a, n) * (near ? 1.1 : 1) * (guard ? 1.15 : 1) * (s.knownDefenses.has('logging') ? 1.1 : 1);
  return Math.round(clamp(RISE[n] * s.tuning.heat * clamp(more, 0.65, 1.35) * (a.family === 'send-out' && n === 1 ? 0.6 : 1), 1, 26));
}

/** Why the bar went up a lot in this turn, in one sentence. Undefined when it did not. */
export function costOf(s: State, a: Act, was: number): string | undefined {
  const by = Math.round(s.heat) - was;
  if (s.side !== 'attacker' || s.phase !== 'live' || by < PRICEY) return undefined;
  const own = s.rose.filter((x) => x.own).reduce((n, x) => n + x.n, 0), other = s.rose.filter((x) => !x.own).sort((x, y) => y.n - x.n)[0];
  if (other && other.n >= own) return `The bar rose by ${by}, because ${other.why}.`;
  const at = host(a.to && a.to !== 'internet' ? a.to : a.from && a.from !== 'internet' ? a.from : 'mail');
  const why = s.skill < 0.45 ? 'hasty work is loud' : s.now?.id === 'sweep' ? 'somebody reads all the records today' : (a.noise ?? 0) >= 3 ? 'this is one of the loudest things you can do' : (a.noise ?? 0) === 2 ? 'this is a loud step' : at.segment === 'core' ? 'servers are watched more closely than laptops' : was >= LOOK ? 'they read every new line by now' : 'it left lines in the records';
  return `It cost ${by} on the bar, because ${why}.`;
}
