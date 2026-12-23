import { personAt } from '../content/inside';
import type { Habits } from '../tools/types';

/**
 * What is true about the people of Orlo Freight, in every story and in every tool. All of them are invented.
 * The facts agree with clues.ts, so what a player reads in one place also holds in the next.
 */

type Row = [starts: string, alone: string, busy: string, hurry: Habits['hurry'], trusts: string, waitsFor: string, warm: number, quick: number];

const ROWS: Record<string, Row> = {
  'dsp-01': ['5:30 in the morning', 'before six', 'until nine', 'hour', 'the drivers she has known for years', 'the list of late trucks', 0.5, 0.9],
  'dsp-02': ['7 in the morning', 'after four', 'around noon', 'today', 'the tracking company', 'a call about truck 41', 0.6, 0.6],
  'dsp-03': ['8 in the morning', 'over lunch', 'all morning', 'today', 'small trucking firms', 'copies of driving licenses', 0.8, 0.7],
  'dsp-04': ['10 in the evening', 'after midnight', 'until eleven', 'hour', 'Norrland Trucking', 'the first list of the night', 0.4, 0.5],
  'dsp-05': ['8 in the morning', 'after five', 'all day', 'hour', 'Halden Foods', 'an answer about a lost container', 0.7, 0.8],
  'sal-01': ['9 in the morning', 'on Friday afternoons', 'before lunch', 'today', 'anyone who asks for a quote', 'a first order from a new customer', 0.9, 0.7],
  'sal-02': ['8:30 in the morning', 'on the evening train', 'at the end of the month', 'today', 'Halden Foods', 'a signed contract', 0.7, 0.5],
  'sal-03': ['9:30 in the morning', 'late in the evening', 'after lunch', 'hour', 'his regular customers', 'news about the big deal', 0.8, 0.9],
  'sal-04': ['7:30 in the morning', 'in hotels', 'on Mondays', 'today', 'the travel desk', 'a boarding pass', 0.6, 0.8],
  'sal-05': ['when there is a visitor', 'most of the day', 'during demos', 'none', 'whoever sits down', 'the next visitor', 0.5, 0.5],
  'fin-01': ['8 in the morning', 'over lunch', 'on Fridays', 'today', 'Margot, the head of finance', 'the Friday payment list', 0.6, 0.5],
  'fin-02': ['8 in the morning', 'after three', 'at the end of the month', 'today', 'customers who write to him by name', 'an answer about bill 5,300', 0.5, 0.6],
  'fin-03': ['8 in the morning', 'after five', 'on Thursdays', 'today', 'Brightwater Pallets', 'the monthly pallet bill', 0.7, 0.6],
  'fin-04': ['7 in the morning', 'before eight', 'before the 25th', 'today', 'Grace, whose lists he signs', 'the hours of the drivers', 0.4, 0.4],
  'fin-05': ['9 in the morning', 'on flights', 'before noon', 'hour', 'the bank', 'the year-end numbers', 0.3, 0.8],
  'hrs-01': ['8:30 in the morning', 'on Friday afternoons', 'on Mondays', 'today', 'people who apply for a job', 'an application for the night dispatcher', 0.9, 0.6],
  'hrs-02': ['9 in the morning', 'after four', 'in January', 'none', 'the insurance company', 'a form about a pension', 0.8, 0.3],
  'hrs-03': ['8 in the morning', 'between courses', 'on course days', 'none', 'people who report a mistake', 'the last names for the course', 0.8, 0.4],
  'leg-01': ['9 in the morning', 'late in the evening', 'before a deadline', 'none', 'the law firm across the street', 'the next version of a contract', 0.3, 0.2],
  'leg-02': ['7:30 in the morning', 'after four', 'before ten', 'hour', 'the customs office in Port Ellery', 'form 14 for the next shipment', 0.6, 0.7],
  'itd-01': ['8 in the morning', 'over lunch', 'until ten', 'none', 'anyone with a ticket number', 'the next ticket in the queue', 0.8, 0.6],
  'itd-02': ['10 in the morning', 'late at night', 'on update days', 'none', 'his monitoring screen', 'a quiet evening for the updates', 0.4, 0.4],
  'itd-03': ['8:30 in the morning', 'before nine', 'when a bridge is changed', 'none', 'her own drawings', 'permission for a new cable', 0.5, 0.5],
  'exe-01': ['7 in the morning', 'on Sunday evenings', 'all day', 'today', 'the front desk', 'the board papers', 0.5, 0.9],
  'exe-02': ['6:30 in the morning', 'in the car', 'until noon', 'hour', 'the shift leaders', 'the plan for the new port', 0.3, 0.9],
};
/** Other names a move can be about. */
const ALIAS: Record<string, string> = { nadia: 'fin-03', margot: 'fin-05', ruben: 'itd-02', grace: 'fin-01', theo: 'itd-01', yusuf: 'fin-04', sofia: 'leg-02' };

/** The habits of a person, by the machine they work at or by their first name. */
export function habitsOf(id: string | undefined): Habits | undefined {
  if (typeof id !== 'string') return undefined;
  const low = id.toLowerCase(), at = Object.hasOwn(ALIAS, low) ? ALIAS[low] : id, r = Object.hasOwn(ROWS, at) ? ROWS[at] : undefined;
  if (!r) return undefined;
  return { name: personAt(at) ?? (at === 'dsp-04' ? 'The night shift' : 'The demo desk'), starts: r[0], alone: r[1], busy: r[2], hurry: r[3], trusts: r[4], waitsFor: r[5], mood: { warm: r[6], quick: r[7] } };
}
