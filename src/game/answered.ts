import { personAt } from '../content/inside';
import { clock, listed, the, type State, type TrueAlert } from './state';

/** How somebody on the phone names the thing an alert is about. */
const THING: Record<string, string> = { desk: 'the call to the help desk', push: 'the sign-in requests to {p}', 'new-phone': 'the new sign-in phone for {p}', role: 'the higher role', account: 'the new account', login: 'the login of {p}', 'odd-request': 'the odd message to {p}', 'new-number': 'the new number that {p} got', 'new-payee': 'the new bank account that {p} added', 'big-pay': 'the large payment by {p}', 'split-pay': 'the small payments by {p}' };
/** Settles every open question about somebody's name in one call. Each record gets its own answer, and what is said aloud covers all of them. */
export function answered(s: State, kinds: string[], text: { mine: (a: TrueAlert) => string; tried: (a: TrueAlert) => string; over: (a: TrueAlert) => string }): { honest: string; false: string; over: boolean; count: number } {
  const open = s.alerts.filter((a) => a.state === 'new' && kinds.includes(a.kind));
  for (const a of open) { a.state = a.real ? 'closed' : 'false-alarm'; a.handled = s.minute; a.finding = (a.real ? (a.stopped ? text.tried(a) : text.over(a)) : text.mine(a)).replace('{t}', clock(a.minute)); }
  const said = (xs: TrueAlert[]) => listed(xs.map((a) => `${(a.kind === 'desk' && a.host === 'partner' ? 'the call to the night desk' : THING[a.kind] ?? 'that').replace('{p}', personAt(a.host) ?? the(a.host))} at ${clock(a.minute)}`));
  return { honest: said(open.filter((a) => !a.real)), false: said(open.filter((a) => a.real)), over: open.some((a) => a.real && !a.stopped), count: open.length };
}
