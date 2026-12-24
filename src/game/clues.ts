import type { Act, State } from './state';
import type { Clue } from './types';

/**
 * What the player already knows that helps with a job. Discovery pays off here: a fake email gets better
 * with every fact, and an alert gets easier to judge with every line. All people are invented.
 */

const PEOPLE: Record<string, Clue[]> = {
  'fin-03': [{ label: 'Job', text: 'Nadia pays the suppliers' }, { label: 'Routine', text: 'Invoices are paid every Thursday' }, { label: 'Supplier', text: 'Brightwater Pallets sends a bill every month' }],
  'hrs-01': [{ label: 'Job', text: 'Tamsin reads job applications' }, { label: 'Opening', text: 'The company is looking for a night dispatcher' }, { label: 'Habit', text: 'She answers every applicant within a day' }],
  'itd-01': [{ label: 'Job', text: 'Theo answers the help desk phone' }, { label: 'Word', text: 'The team calls its tickets "the queue"' }, { label: 'Habit', text: 'He asks for the ticket number first' }],
  'itd-02': [{ label: 'Job', text: 'Ruben runs the servers' }, { label: 'Dog', text: 'His dog is called Pickle' }, { label: 'Year', text: 'He was born in 1986' }],
  'dsp-04': [{ label: 'Job', text: 'The night shift plans late trucks' }, { label: 'Routine', text: 'The first list arrives at ten in the evening' }, { label: 'Carrier', text: 'Norrland Trucking runs the night route' }],
  'dsp-05': [{ label: 'Job', text: 'Sam deals with late deliveries' }, { label: 'Customer', text: 'Halden Foods complains almost every week' }, { label: 'Routine', text: 'He looks up containers in the terminal system' }],
  'sal-02': [{ label: 'Job', text: 'Ingrid renews contracts' }, { label: 'Customer', text: 'The Halden Foods contract ends this month' }, { label: 'Habit', text: 'She opens contracts on the train' }],
  'leg-02': [{ label: 'Job', text: 'Sofia sends customs papers' }, { label: 'Partner', text: 'The customs office in Port Ellery writes daily' }, { label: 'Form', text: 'Every shipment needs form 14' }],
  'fin-01': [{ label: 'Job', text: 'Grace sends the payments' }, { label: 'Boss', text: 'She takes orders from Margot, head of finance' }, { label: 'Limit', text: 'Payments above a set sum need a second signature' }],
  'fin-04': [{ label: 'Job', text: 'Yusuf runs payroll' }, { label: 'Date', text: 'Payday is on the 25th' }, { label: 'Habit', text: 'He signs what Grace has already checked' }],
  'exe-01': [{ label: 'Job', text: 'Helena is the chief executive' }, { label: 'Assistant', text: 'The front desk plans her trips' }],
};
const MARGOT: Clue[] = [{ label: 'Name', text: 'Margot Lindgren is head of finance' }, { label: 'Way of speaking', text: 'She writes short and signs with "M"' }];

/** Log lines behind an alert. The odd one is marked only after somebody has read them properly. */
const LINES: Record<string, [normal: string, normal2: string, odd: string]> = {
  script: ['09:02 document opened from the mail program', '09:02 spelling check started', '09:03 document started a scripting tool'],
  memory: ['10:11 screen unlocked by the owner', '10:12 antivirus updated', '10:14 unknown program read the login memory'],
  remote: ['11:20 session opened from another laptop', '11:20 no ticket number was entered', '11:31 session closed'],
  login: ['Password correct on the first try', 'Place: never seen before for this account', 'Time: outside usual hours'],
  scan: ['37 machines contacted in two minutes', 'Printer list refreshed', 'Same question sent to every address'],
  web: ['One small request every 60 seconds', 'Address registered nine days ago', 'Normal news pages in between'],
  bulk: ['Usual daily upload: 200 megabytes', 'Today: 41 gigabytes', 'Target: a file sharing site'],
  copy: ['4,000 files asked for by one account', 'Asked for in alphabetical order', 'No file was changed'],
  report: ['From: billing@brightwater-paIIets.example', 'Reply goes to a different address', 'Subject: overdue, please act today'],
  desk: ['Caller knew the full name', 'Caller could not give the badge number', 'New proof registered to a new phone'],
  'odd-request': ['Sender name: Margot Lindgren', 'Sender address: a free mail service', 'Asks to keep it between us'],
  'new-number': ['New number, no company contact card', 'Message: my old phone broke', 'Asks not to call, only to write'],
  'big-pay': ['Account added today', 'Country: never used before', 'Approved by one person'],
  'split-pay': ['Fifteen payments within an hour', 'Each just under the limit', 'All to accounts added today'],
  push: ['19 requests in 40 minutes', 'Place of the request: another country', 'The last one was approved'],
  'new-phone': ['Added at 02:14', 'Old phone is still in use', 'Requested through the help desk'],
  weblog: ['One very long address was requested', 'Ten errors, then one normal answer', 'Same visitor for all of them'],
  webpage: ['File created at 03:07', 'No release was planned', 'The name looks like a picture'],
  'vendor-login': ['Service login of the crane maker', 'No repair is booked', 'Signed in from a new place'],
  'port-order': ['Sender is not the control room', 'Order arrived at an odd hour', 'The safety system said no'],
};
const HARMLESS: Record<string, [string, string, string]> = {
  script: ['09:02 document opened from the shared folder', '09:02 macro signed by the finance team', '09:03 table refreshed'],
  memory: ['10:11 screen unlocked by the owner', '10:12 antivirus update began', '10:14 antivirus read the login memory'],
  login: ['Password correct on the first try', 'Place: a hotel, booked by the company', 'Second proof accepted'],
  remote: ['11:20 session opened from the help desk', '11:20 ticket number entered', '11:31 session closed'],
  web: ['One small request every 60 seconds', 'Address belongs to a weather service', 'Started after an update'],
  scan: ['37 machines contacted in two minutes', 'Program: the yearly inventory', 'Started by IT'],
  copy: ['4,000 files asked for by one account', 'Account: the search index', 'Runs every night'],
  bulk: ['Upload to the storage the company pays for', 'Started by the backup job', 'Same size as last month'],
  weblog: ['One very long address was requested', 'Only errors, no normal answer', 'The same robot visited last week'],
};

export function cluesFor(s: State, m: Act): Clue[] | undefined {
  const at = m.to ?? m.from ?? '', out: Clue[] = [];
  if (m.side === 'attacker') {
    const studied = ['research', 'people', 'chain', 'target', 'maker'].some((f) => s.facts.has(f) || s.done.has(f));
    if (['send-document', 'write-message', 'phone-call', 'fake-page', 'push-sign-in', 'fake-face'].includes(m.family ?? '')) {
      // Everyone knows the job from the staff page. The rest is only known to somebody who looked.
      const about = PEOPLE[at] ?? [];
      out.push(...about.slice(0, studied || s.everInfected.size ? 3 : 1));
      if (s.scenario.id === 'familiar-face' && studied) out.push(...MARGOT);
      if (s.facts.has('away')) out.push({ label: 'Calendar', text: 'Margot flies on Thursday until evening' });
      if (s.facts.has('insider')) out.push({ label: 'Script', text: 'The desk asks for name, team and last holiday' });
      if (s.facts.has('password')) out.push({ label: 'Old password', text: 'Pickle1985, leaked years ago' });
    } else if (m.family === 'log-in' || m.family === 'take-over-laptop' || m.family === 'become-admin') {
      if (m.key) out.push({ label: 'Login', text: s.keys.has(m.key) ? 'You hold a login that fits here' : 'You have no login for this' });
      if (s.facts.has('maker')) out.push({ label: 'Service team', text: 'Kestrel Cranes looks after the machines from afar' });
      if (at === 'itd-02') out.push(...PEOPLE['itd-02'].slice(1));
    } else if (m.family === 'pack-data' && s.facts.has('list')) out.push({ label: 'Worth taking', text: 'Payslips, customs papers and price offers' });
    if (s.done.has('study') && s.knownDefenses.size) out.push({ label: 'Defenses', text: 'You know what protects this company' });
    return out.length ? out : undefined;
  }
  const alerts = m.kind === 'check' ? s.alerts.filter((a) => `check:${a.id}` === m.id) : ['search-machine', 'call-person'].includes(m.family ?? '') ? s.alerts.filter((a) => a.host === at && a.state === 'new').slice(0, 1) : [];
  for (const a of alerts) {
    // The lines are what the log says. Which one matters is for the player to work out.
    const lines = (a.real ? LINES[a.kind] : HARMLESS[a.kind]) ?? LINES[a.kind];
    if (lines) out.push(...lines.map((text, i) => ({ label: `Line ${i + 1}`, text })));
  }
  for (const text of s.glimpses.get(m.id)?.seen ?? []) out.push({ label: 'You saw', text });
  const c = s.checked.get(at);
  if (c) out.push({ label: 'Last check', text: c.note });
  return out.length ? out : undefined;
}
