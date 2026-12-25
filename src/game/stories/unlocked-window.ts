import { span, type State } from '../state';
import type { Story, Wall } from '../story';

/**
 * The unpatched window. The hole is new, so nobody has a fix, and that makes time the real opponent.
 * The attacker races toward the data. The defender decides what is worth switching off before a fix exists.
 */

/** Days on which the borrowed login belongs to a bigger partner, who may see two folders. */
const BIG = new Set(['leak', 'visit', 'customer', 'audit']);
const KINDS = ['pay', 'customs', 'quotes'];
const sentKinds = (s: State) => KINDS.filter((k) => s.done.has(`sent-${k}`)).length;
const taken = (s: State) => KINDS.filter((k) => s.facts.has(`got-${k}`)).length;
const shut = (s: State) => (s.facts.has('shielded') ? 'They shut the partner door. Nothing goes in or out until they open it.' : undefined);
/** New logins for every partner, handed out by somebody who rings them first. */
const guests = (s: State) => (s.facts.has('guests-new') ? 'Every partner has a new login, and the old ones open nothing.' : shut(s));
const GUEST = 'Someone else controls a guest login on the partner gateway.';
const EMPTY: Wall = { by: 'data-cleanup', when: (s) => !s.facts.has('fresh'), title: 'The shelves are almost empty', detail: 'Files are deleted as soon as partners have picked them up. There is hardly anything here to steal.', known: 'They delete files once they are picked up. You would have to wait for new ones.', alert: 'copy', at: 'partner' };
const fixed = (s: State) => s.facts.has('fixed') || (s.fixAt > 0 && s.minute >= s.fixAt + 60 && s.defenses.has('patching'));
/** What stands in the window, for a gentle push and for a climb alike. */
const WALLS: Wall[] = [
  { by: 'emergency-patching', when: (s) => s.facts.has('public'), title: 'The window is boarded up', detail: 'They read the warning and acted within the hour. The program is behind a shield until the real fix arrives.', known: 'They react to warnings within the hour. This window is boarded up.', alert: 'weblog', at: 'partner' },
  { by: 'patching', when: fixed, title: 'The fix is in', detail: 'The supplier published a fix, and they installed it. The window is a wall now.', known: 'The fix is installed. The window is a wall now.', alert: 'weblog', at: 'partner' }];
const walled = (s: State) => (s.facts.has('fixed') ? 'They installed the fix. The window is a wall now.' : shut(s));

/** What the warning about the hole means right now, and what can be done about it today. */
function noticed(s: State): { cure: string; finding: string } {
  const own = 'It is true, and it is your program.';
  if (s.facts.has('fix-out')) return { cure: 'fix:partner', finding: `${own} The supplier has a fix, so install it now.` };
  if (s.facts.has('shielded')) return { cure: 'fix:partner', finding: `${own} You shut the partner door, so nobody climbs in there now. Install the fix as soon as it is out, and then open the door again.` };
  if (s.defenses.has('emergency-patching')) return { cure: 'fix:partner', finding: `${own} Your emergency patching holds a shield in front of the hole. Install the fix as soon as it is out. Until then, you can clear old files away.` };
  return { cure: 'shield:partner', finding: `${own} There is no fix yet. You can shut the partner door, and you can clear old files away.` };
}

export const unlockedWindow: Story = {
  id: 'unlocked-window', classic: false, cast: ['partner', 'files', 'leg-02', 'exe-01', 'proxy', 'website', 'erp-db', 'intranet'],
  tools: ['check', 'look', 'call', 'isolate', 'reconnect', 'restore', 'hunt', 'outside'],
  update: (s) => {
    if (taken(s) >= 2) s.facts.add('two');
    if (s.facts.has('out') && !s.done.has('sent')) { s.done.add('sent'); for (const k of KINDS) if (s.facts.has(`got-${k}`)) s.done.add(`sent-${k}`); }
  },
  dead: (s) => {
    const f = s.facts, gone = f.has('fixed') || fixed(s) || s.defenses.has('emergency-patching') && f.has('public'), full = f.has('inside') || f.has('page') || !gone && (s.tries.get('climb:partner') ?? 0) < 4;
    if (full || s.minute < 5) return undefined;
    // A partner's login still opens one folder, or two on some days.
    const guest = f.has('guest') || !f.has('guests-new') && ((s.tries.get('pass:partner') ?? 0) < 2 || (s.tries.get('link:leg-02') ?? 0) < 1), two = f.has('two') || guest && BIG.has(s.day.id) || guest && KINDS.filter((k) => f.has(`got-${k}`) || k === 'customs').length >= 2;
    if (s.aim.id === 'guest') return 'The hole is closed for good, and your hidden page is not in there. Nobody can leave a page behind now.';
    if (f.has('out')) return undefined;
    if (s.aim.id === 'payslips' && !f.has('got-pay')) return 'The hole is closed for good, and a partner\'s login never shows the payslips.';
    return two ? undefined : 'The hole is closed for good, and a partner\'s login shows only one folder. One kind of file is not enough.';
  },
  tick: (s) => {
    if (s.minute === s.noticeAt) s.facts.add('public');
    if (s.minute === s.fixAt) s.facts.add('fix-out');
  },
  steps: [
    { id: 'who:website', family: 'research', group: 'look-around', from: 'internet', to: 'website', label: 'Find out who uses this file program', why: 'You know a hole that nobody has fixed. Now you need a company that has the window.', lesson: 'T1591', minutes: 15, noise: 0,
      title: '{They} find the right window', detail: 'Orlo Freight sends customs papers and payslips to partners through this program. Its sign-in page is open to the internet.', gives: ['target'], outcome: 'info', spot: ['website', 'door'], want: 700,
      words: { ask: 'You know a hole nobody has fixed. Who has it?', hint: 'Look for the sign-in page of the file program. Many companies leave it open to the world.', good: ['A hole is worth nothing without a door around it.', 'You looked before you ran.'], weak: ['Useful, and time is short.', 'It is quiet, and the fix is coming.'], because: 'you should know what stands behind the window first' } },
    { id: 'test:partner', family: 'look-around', group: 'look-around', from: 'internet', to: 'partner', label: 'Try the window without climbing in', why: 'One gentle push shows if it opens. It leaves a small mark in the records.', lesson: 'T1190', minutes: 10, noise: 1, after: ['target'], closed: walled, walls: WALLS,
      title: 'The window gives way', detail: 'It moves. Now {they} know that it will open, and the records of the gateway have one strange line.', gives: ['tested'], outcome: 'info', alert: { kind: 'weblog', at: 'partner' }, spot: ['partner', 'door'], want: 560,
      words: { ask: 'You found the window. Do you know that it opens?', hint: 'A gentle test tells you if it works, and it costs a few minutes.', good: ['Knowing beats hoping.', 'A small push is quieter than a failed jump.'], weak: ['Careful, and it leaves a mark without getting you in.', 'The fix will not wait for a second test.'], because: 'you would find out if the window opens at all' } },
    { id: 'climb:partner', family: 'use-hole', group: 'get-in', from: 'internet', to: 'partner', label: 'Climb in through the unpatched window', why: 'There is no fix yet, so no lock can be missing. After the fix comes out, this door closes.', lesson: 'T1190', minutes: 15, noise: 2, after: ['target'], tries: 4, entry: true,
      walls: WALLS, closed: walled,
      odds: (s) => (s.facts.has('tested') ? 0.97 : 0.8), miss: { title: 'The window sticks', detail: 'Something was different from what {they} expected. The gateway wrote down the noise.', alert: 'weblog' },
      title: '{They} stand inside the partner gateway', detail: 'No password, no trick and no mistake by anyone. The hole was simply new.', gives: ['inside'], host: ['partner', 'user'], alert: { kind: 'weblog', at: 'partner' }, spot: ['partner', 'door'], want: 720,
      missing: { by: 'emergency-patching', title: 'The window stayed open', what: 'a hole that was only hours old let a stranger in.', weight: 8 },
      words: { ask: 'The window opens. When do you go in?', hint: 'There is no fix today. There may be one tonight, so go while the window is open.', good: ['The best time to use a new hole is before anyone reads about it.', 'You were faster than the fix.'], weak: ['Bold, and you did not test it first.', 'It is loud when it goes wrong.'], because: 'the window will be closed soon' } },
    { id: 'pass:partner', family: 'log-in', group: 'get-in', from: 'internet', to: 'partner', label: 'Borrow the login of a small partner', why: 'A tiny customs office reuses its password. It looks normal and shows you one folder only.', lesson: 'T1078', minutes: 35, noise: 0, after: ['target'], tries: 2, entry: true, closed: guests,
      walls: [{ by: 'mfa', title: 'The gateway wants a second proof', detail: 'The password is right. The little key fob it asks for is on a desk in another country.', known: 'Partners need a second proof to sign in here.', alert: 'login', at: 'partner' }],
      title: '{They} sign in as a small partner', detail: 'It looks like a normal morning at a customs office. Only that office\'s folder opens.', gives: ['guest'], host: ['partner', 'user'], alert: { kind: 'login', at: 'partner' }, spot: ['partner', 'support'], want: 520,
      words: { ask: 'There is more than one way through a door. Which one do you take?', hint: 'A partner\'s login is slow to find and very quiet to use.', good: ['A normal login makes no noise at all.', 'Quiet, and it works even after the fix.'], weak: ['Quiet, and it shows you very little.', 'It takes a while, and the window is open right now.'], because: 'a login still works after the fix' } },
    { id: 'link:leg-02', family: 'phone-call', group: 'get-in', from: 'internet', to: 'leg-02', label: 'Ring Sofia and ask her to resend a file link', why: 'Pretend to be a partner who lost the link. She sends dozens of them every week.', lesson: 'T1566.004', minutes: 20, noise: 1, after: ['target'], tries: 1, entry: true, show: 'call', closed: shut,
      odds: () => 0.7, miss: { title: 'Sofia offers to call the partner back', detail: 'She has the number of the real office on her wall. {They} hang up.', alert: 'odd-request' },
      title: 'Sofia sends a fresh link', detail: 'She wanted to help, and the voice knew the right words. The link opens a door into the gateway.', gives: ['guest'], host: ['partner', 'user'], alert: { kind: 'odd-request', at: 'leg-02' }, spot: ['leg-02', 'person'], want: 480,
      words: { ask: 'A person can open the gateway too. Do you ask one?', hint: 'Sofia in customs papers sends file links all day. One more would not surprise her.', good: ['Helpful people open doors all day.', 'You used the oldest door in the building.'], weak: ['It rests on one friendly voice.', 'She may ring the real office.'], because: 'she sends links like that every day' } },
    { id: 'page:partner', family: 'add-access', group: 'hide', to: 'partner', at: ['partner'], label: 'Leave a small hidden page behind', why: 'The fix closes the window and does not remove what is already inside. A hidden page lets you return.', lesson: 'T1505.003', minutes: 15, noise: 2, after: ['inside'],
      walls: [{ by: 'app-allowlisting', title: 'The page will not run', detail: 'Only approved programs run on this gateway. The new page is just a file.', known: 'Only approved programs run on the gateway.', alert: 'webpage', at: 'partner' }],
      title: '{They} hide a page in the gateway', detail: 'It has a boring name and sits among a hundred others. It answers only to {them}.', gives: ['page'], alert: { kind: 'webpage', at: 'partner' }, spot: ['partner', 'files'], want: (v) => ((v.meters?.[0]?.value ?? 0) > 55 ? 780 : 420),
      words: { ask: 'You are in. What if they close the window behind you?', hint: 'The fix will close the window. It will not remove a page that you leave now.', good: ['A fix locks the window and leaves the guest inside.', 'You planned for the day after the fix.'], weak: ['It is one more thing they can find.', 'Useful if you must come back, and you may not have to.'], because: 'the fix would lock you out' } },
    { id: 'back:partner', family: 'log-in', group: 'get-in', from: 'internet', to: 'partner', label: 'Come back through your hidden page', why: 'They closed the window. Your page is still there, unless they went looking for it.', lesson: 'T1505.003', minutes: 8, noise: 1, after: ['page'], tries: 3, closed: (s) => (s.infected.has('partner') && s.status.partner === 'compromised' ? 'You are already inside.' : shut(s)),
      title: '{They} are back inside', detail: 'The window is shut, and the guest never left.', gives: ['returned'], host: ['partner', 'user'], alert: { kind: 'webpage', at: 'partner' }, spot: ['partner', 'door'], want: 760,
      words: { ask: 'They threw you out. Is there another way back?', hint: 'Your hidden page may still be there.', good: ['You left yourself a way back, and it paid off.', 'They closed the hole and forgot the guest.'], weak: ['It works, and it shows them where to look.', 'They may be watching that page now.'], because: 'your page is still in there' } },
    { id: 'list:partner', family: 'search-notes', group: 'look-around', to: 'partner', at: ['partner'], label: 'Read the names of the folders', why: 'Hundreds of folders, and most are boring. Knowing which ones hurt saves you time.', lesson: 'T1530', minutes: 15, noise: 1,
      title: '{They} find the folders that hurt', detail: 'Payslips, customs papers and price offers. The rest is labels and lunch menus.', gives: ['list'], outcome: 'info', alert: { kind: 'copy', at: 'partner' }, spot: ['partner', 'files'], want: 790,
      words: { ask: 'You are surrounded by folders. What do you take?', hint: 'Look at the names first. Two or three folders are worth more than all the others.', good: ['You looked for value and not for volume.', 'Ten minutes of reading saved an hour of copying.'], weak: ['Careful, and the clock is running.', 'You could have grabbed something already.'], because: 'you do not know which folders matter' } },
    ...([['pay', 'the payslips', 'Names, pay and bank details of 640 people. People care deeply about these.', 'Payslips of 640 people are in the bundle. Each one is a real person.'], ['customs', 'the customs papers', 'They show who ships what to whom. Partners will be furious.', 'The customs papers are in the bundle. Forty partner companies are in there by name.'], ['quotes', 'the price offers', 'Rivals would pay for these. The company would hate to see them online.', 'The price offers are in the bundle. They show what every customer really pays.']] as const).map(([k, what, why, detail], i) => ({
      id: `take-${k}:partner`, family: 'pack-data', group: 'steal' as const, to: 'partner', at: ['partner'], label: `Copy ${what}`, why, lesson: 'T1530' as const, minutes: 20, noise: 1 as const, needs: [['list', 'You do not know where they are yet. Read the folder names first.']] as [string, string][], until: ['out'], walls: [EMPTY],
      closed: (s: State) => (s.facts.has('guest') && !s.facts.has('inside') && k !== 'customs' && !(k === 'quotes' && BIG.has(s.day.id)) ? (BIG.has(s.day.id) ? 'This login shows customs papers and price offers, and nothing else.' : 'This login shows only the customs folder.') : undefined),
      title: `{They} copy ${what}`, detail, gives: [`got-${k}`], alert: { kind: 'copy' as const, at: 'partner' }, spot: ['partner', 'files'] as [string, string], want: (v: import('../types').GameView) => ((v.meters?.[1]?.value ?? 0) >= 100 ? 40 : 850 - i * 10),
      missing: { by: 'data-cleanup' as const, title: 'Old files were still there', what: 'files that partners had picked up long ago were still on the gateway.', weight: 8 },
      words: { ask: 'You know what is worth taking. What do you copy?', hint: 'Two kinds of files are enough to hurt. Copy the ones that people would miss.', good: ['Small, valuable and quick to copy.', 'You took what people would pay to keep quiet.'], weak: ['More is not always better, and copying takes time.', 'You may have enough already.'], because: 'those files are what gives you power over them' } })),
    { id: 'take-all:partner', family: 'pack-data', group: 'steal', to: 'partner', at: ['partner'], label: 'Grab everything on the gateway', why: 'No choosing and no reading. It is fast for its size, and it sets off every meter.', lesson: 'T1530', minutes: 35, noise: 3, after: ['inside'], until: ['out', 'got-pay', 'got-customs', 'got-quotes'], walls: [EMPTY],
      title: '{They} take everything', detail: 'Three years of files leave the shelves at once. Somewhere a graph jumps through the roof.', gives: ['got-pay', 'got-customs', 'got-quotes'], alert: { kind: 'copy', at: 'partner' }, spot: ['partner', 'files'], want: (v) => ((v.meters?.[0]?.value ?? 0) > 70 ? 860 : 300),
      words: { ask: 'The fix may come at any minute. How do you take the files?', hint: 'If the fix is close, grab everything. If there is time, choose well.', good: ['With so little time left, choosing was a luxury.', 'You raced the fix, and you won.'], weak: ['Loud, when a quieter way still had time.', 'It takes everything, including their attention.'], because: 'there is no time left to choose' } },
    { id: 'fresh:partner', family: 'lay-low', group: 'wait', to: 'partner', at: ['partner'], label: 'Wait for tonight\'s deliveries', why: 'New files arrive every evening. They are only here until a partner picks them up.', lesson: 'data-cleanup', minutes: 60, noise: 0, after: ['list'], closed: () => undefined,
      title: 'The evening deliveries arrive', detail: 'New payslips and customs papers land on the shelves. For a few hours there is something to take.', gives: ['fresh'], outcome: 'info', spot: ['partner', 'pipe'], want: (v) => (v.defenses.includes('data-cleanup') ? 870 : 30),
      words: { ask: 'The shelves are nearly empty. What now?', hint: 'They delete old files. Tonight\'s files will be here for a few hours.', good: ['Patience filled the empty shelves.', 'You adapted to a company that keeps very little.'], weak: ['The shelves are full already.', 'You waited for files you already have.'], because: 'there is nothing to take until new files arrive' } },
    { id: 'deeper:files', family: 'log-in', group: 'spread', to: 'files', at: ['partner'], label: 'Go deeper into the company', why: 'The gateway touches the file server. It is tempting, and it is a different and louder kind of job.', lesson: 'lateral-movement', minutes: 30, noise: 3, after: ['inside'], until: ['out'],
      walls: [{ by: 'segmentation', title: 'The gateway leads nowhere', detail: 'A wall separates the gateway from everything behind it. That is the whole idea of a gateway.', known: 'The gateway is walled off from the rest of the company.', alert: 'blocked', at: 'partner' }],
      title: '{They} reach the file server', detail: 'It worked. It also woke up every alarm between the harbor gate and the server island.', gives: ['deep'], host: ['files', 'user'], maps: ['files'], alert: { kind: 'login', at: 'files' }, spot: ['files', 'door'], want: 30,
      words: { ask: 'You could stay with the gateway or go deeper. Which one?', hint: 'What you need is already on the gateway.', good: ['It opened a new shelf.', 'A bold step.'], weak: ['Everything you needed was on the gateway already.', 'Greed is how quiet jobs get loud.'], because: 'what you came for is already within reach' } },
    { id: 'send-fast:proxy', family: 'send-out', group: 'finish', to: 'proxy', at: ['partner'], label: 'Send the bundle out at once', why: 'It is over in minutes. The gateway sends files all day, and never this many.', lesson: 'T1567', minutes: 20, noise: 3, needs: [['two', 'One kind of file is not enough. Copy at least two.']], until: ['out'], closed: (s) => (s.aim.id === 'payslips' && !s.facts.has('got-pay') ? 'Your client wants the payslips. Copy those before anything leaves.' : shut(s)),
      title: 'The files leave the city', detail: 'A stolen copy cannot be called back.', gives: ['out'], alert: { kind: 'bulk', at: 'partner' }, spot: ['partner', 'pipe'], want: (v) => (v.heat < 45 || (v.meters?.[0]?.value ?? 0) > 60 ? 950 : 800),
      words: { ask: 'The bundle is ready. How does it leave?', hint: 'The fix could come at any time, and a fast transfer is over in minutes.', good: ['Gone before anyone looked up.', 'Speed was the point of this whole job.'], weak: ['Loud, with people already watching.', 'It is quick, and it is easy to see.'], because: 'every minute brings the fix closer' } },
    { id: 'send-slow:proxy', family: 'send-out', group: 'finish', to: 'proxy', at: ['partner'], label: 'Mix the bundle into the normal deliveries', why: 'The gateway sends files to partners all day. A few more each hour look normal.', lesson: 'T1567', minutes: 75, noise: 1, needs: [['two', 'One kind of file is not enough. Copy at least two.']], until: ['out'], closed: (s) => (s.aim.id === 'payslips' && !s.facts.has('got-pay') ? 'Your client wants the payslips. Copy those before anything leaves.' : shut(s)),
      title: 'The files slip out with the evening post', detail: 'They left between hundreds of honest parcels. A stolen copy cannot be called back.', gives: ['out'], alert: { kind: 'bulk', at: 'partner' }, spot: ['partner', 'pipe'], want: (v) => (v.heat >= 45 ? 940 : 805),
      words: { ask: 'The bundle is ready. How does it leave?', hint: 'A trickle among normal deliveries is hard to see, even when people are looking.', good: ['It looked like work.', 'Quiet was worth the extra hour.'], weak: ['More than an hour is a long time when a fix is coming.', 'Safe from eyes, and not from the clock.'], because: 'a trickle hides among normal deliveries' } },
    { id: 'demand:exe-01', family: 'write-message', group: 'finish', from: 'internet', to: 'exe-01', label: 'Write to the chief executive', why: 'Nothing is locked and nothing is broken. The threat is that everyone will read it.', lesson: 'T1657', minutes: 10, noise: 2, after: ['out'], show: 'message',
      title: 'Helena opens a very polite email', detail: 'It lists two folders, a price and a date. Every machine still works, and that is what makes it so strange.', gives: ['demand'], spot: ['exe-01', 'mail'], want: 1000,
      words: { ask: 'You have the files, and they do not know. What now?', hint: 'Stolen files earn nothing until the owner knows.', good: ['The files were the lever, and this is the hand on it.', 'Nothing was broken, and everything changed.'], weak: ['Early, and it ends the quiet.', 'It tells them everything at once.'], because: 'they do not know yet that you have their files' } },
  ],
  cares: [
    { id: 'fix:partner', family: 'patch-hole', group: 'recover', to: 'partner', label: 'Install the supplier\'s fix', why: 'It closes the window for good. It does not remove somebody who is already inside.', lesson: 'patching', minutes: 25, disruption: 1, spot: ['partner', 'door'], shown: (s) => s.facts.has('public') && !s.facts.has('fixed'),
      locked: (s) => (s.facts.has('fix-out') ? undefined : 'The supplier has not published a fix yet. You can only shut the window yourself.'),
      run: (s, say) => { s.facts.add('fixed'); say('You install the fix', 'The window is a wall now. If somebody climbed in earlier, they are still in there.'); },
      want: () => 940, words: { ask: 'The fix is out. What do you do first?', hint: 'The supplier published the fix. Install it before anything else, then look for guests.', good: ['The window is closed for good.', 'You did not let the fix sit in a mailbox.'], weak: ['Right thing, and something was burning.', 'It closes the hole and finds nobody.'], because: 'the window stays open until you do' } },
    { id: 'shield:partner', family: 'patch-hole', group: 'contain', to: 'partner', label: 'Shut the partner door until the hole is fixed', why: 'Nobody can climb in through a closed door. Partners will ring and complain.', lesson: 'zero-day', minutes: 8, disruption: 2, spot: ['partner', 'door'], shown: (s) => s.facts.has('public') && !s.facts.has('fixed') && !s.facts.has('shielded'),
      run: (s, say) => { s.facts.add('shielded'); say('You shut the partner door', 'Nobody from outside gets in, friend or stranger. Customs calls after four minutes.'); },
      want: (v) => (!v.defenses.includes('emergency-patching') && v.alerts.some((a) => a.title.includes('made public') && a.state !== 'new') ? 930 : 20), words: { ask: 'Strangers can get in, and there is no fix. What do you do?', hint: 'You cannot fix it yet. You can close the door and tell partners why.', good: ['No fix is not the same as no choice.', 'An angry partner is better than a stolen one.'], weak: ['It stops partners, and nothing pointed at this door.', 'A closed door costs money every hour.'], because: 'anyone can climb in until the fix comes' } },
    { id: 'unshield:partner', family: 'patch-hole', group: 'recover', to: 'partner', label: 'Open the partner door again', why: 'Trucks and customs need it. Make sure that the hole is fixed first.', lesson: 'zero-day', minutes: 2, disruption: 0, spot: ['partner', 'door'], shown: (s) => s.facts.has('shielded'),
      run: (s, say) => { s.facts.delete('shielded'); say('The partner door opens', s.facts.has('fixed') ? 'The queue of customs papers starts to move, and the window is a wall.' : 'The queue moves again. The hole is still there.'); },
      want: (v) => (v.meters?.some((m) => m.id === 'fix' && m.value === 100) ? 650 : 5), words: { ask: 'The hole is fixed, and partners are waiting. What now?', hint: 'The fix is in, so let partners back in.', good: ['A closed door should open when the danger ends.', 'Customs is speaking to you again.'], weak: ['The hole is still open, and now the door is too.', 'You opened the door before you fixed the lock.'], because: 'partners are waiting and the hole is fixed' } },
    { id: 'close:guests', family: 'close-account', group: 'contain', to: 'partner', label: 'Give every partner a new login', why: 'Borrowed logins and links stop working. Somebody inside stays inside, and a new trick can still work.', lesson: 'password-reset', minutes: 20, disruption: 1, spot: ['partner', 'support'],
      shown: (s) => s.side === 'defender' && !s.facts.has('guests-new') && (s.knewAt.has('partner') || s.alerts.some((a) => a.about === 'partner')),
      run: (s, say) => { s.facts.add('guests-new'); if (s.status.partner !== 'compromised') for (const a of s.alerts) if (a.state === 'confirmed' && a.about === 'partner' && a.finding?.includes(GUEST)) { a.state = 'closed'; a.finding += ' That login opens nothing any more.'; } say('Every partner gets a new login', 'You ring each office on the number you know. The old logins and links open nothing now.'); },
      want: (v) => (v.hosts.partner.status === 'compromised' ? 60 : 720), words: { ask: 'You threw them out of the gateway. How could they come back?', hint: 'They may still have the login or the link of a real partner. New logins make both useless.', good: ['You took away the key and not only the guest.', 'A borrowed login is worth nothing now.'], weak: ['Good, and somebody is still inside right now.', 'It helps later, and something was more urgent.'], because: 'a borrowed login still opens that gateway' } },
    { id: 'clear:partner', family: 'clear-files', group: 'contain', to: 'partner', label: 'Move old files off the gateway', why: 'Most files were picked up long ago. What is not there cannot be stolen.', lesson: 'data-cleanup', minutes: 25, disruption: 0, spot: ['partner', 'files'], shown: (s) => !s.facts.has('cleared') && !s.defenses.has('data-cleanup'),
      run: (s, say) => { s.facts.add('cleared'); s.defenses.add('data-cleanup'); const n = taken(s); say('The shelves are almost empty', n ? 'Three years of old files are gone from the gateway. If somebody copied them earlier, this came too late for those.' : 'Three years of old files are gone from the gateway. A thief would find dust.'); },
      want: (v) => (v.alerts.some((a) => a.title.includes('made public') && a.state !== 'new') ? 860 : v.minute < 40 ? 95 : 60), words: { ask: 'You cannot be sure that nobody gets in. How do you lower the damage?', hint: 'Three years of old files sit on that gateway. Move them away, and there is less to steal.', good: ['You cannot lose what you do not keep.', 'You made the prize smaller.'], weak: ['Always wise, and something more urgent was open.', 'Good housekeeping on a busy day.'], because: 'old files are still sitting there for the taking' } },
  ],
  tied: { rebuilt: { partner: ['inside', 'guest', 'returned', 'page', 'list', 'got-pay', 'got-customs', 'got-quotes', 'two', 'fresh'] } },
  losses: { page: { title: 'They found your hidden page', text: 'The gateway was wiped and rebuilt. You need a new way in, and the window may be closed.' } },
  verdict: (s, a) => (a.kind === 'notice' ? noticed(s) : a.kind === 'odd-request' && a.real && !a.stopped && s.facts.has('guest') ? { finding: 'Somebody pretended to be a partner and got a link. ' + GUEST, about: 'partner', said: 'A man from the customs office lost his link, so I sent a new one. He was very polite.', then: () => s.suspected.add('partner') } : undefined),
  falseAlarms: [['weblog', ['partner', 'website', 'intranet']], ['copy', ['files', 'partner']], ['login', ['partner', 'leg-02']], ['webpage', ['website', 'intranet']], ['bulk', ['proxy', 'partner']], ['odd-request', ['leg-02']], ['report', ['leg-02', 'exe-01']], ['blocked', ['partner', 'website']]],
  settle: (s) => {
    for (const a of s.alerts) if (a.kind === 'notice' && (a.state === 'confirmed' || a.state === 'closed' && !s.facts.has('fixed') && s.status.partner !== 'isolated')) {
      a.state = 'confirmed'; // the hole is still there when the gateway comes back
      if (s.facts.has('fixed')) { a.state = 'closed'; a.finding = 'It was true, and it was your program. The fix is in, and the hole is closed.'; }
      else Object.assign(a, noticed(s));
    }
  },
  advised: (s) => s.facts.has('shielded') && !s.facts.has('fix-out'),
  held: (s) => s.facts.has('shielded') || s.status.partner === 'isolated',
  // Customs can wait an hour or two. After that, trucks stand at the border, whichever way the gateway was closed.
  outage: (s) => (s.facts.has('shielded') ? 14 : s.status.partner === 'isolated' && s.minute - (s.cutAt.get('partner') ?? s.minute) > 90 ? 9 : 0),
  harm: (s) => (s.facts.has('out') ? 45 : taken(s) * 4),
  report: (s, work, lost) => [
    { value: `${s.facts.has('out') ? sentKinds(s) : 0} of 3`, label: s.facts.has('out') || !taken(s) ? 'kinds of private files stolen' : `kinds of private files stolen. ${taken(s)} copied, and never sent` },
    { value: s.defenses.has('data-cleanup') ? 'Cleared' : 'Still there', label: 'old files on the gateway' },
    { value: String(lost), label: lost === 1 ? 'machine in their hands' : 'machines in their hands' }, { value: `${work}%`, label: 'work kept running' }],
  ending: (s, won, reason) => {
    if (reason === 'goal') return { title: 'Everything works, and everything is out', summary: `${s.side === 'attacker' ? `It took ${span(s.minute)}.` : `It was over in ${span(s.minute)}.`} No machine was locked and nothing is broken. The files are simply no longer secret, and nobody can change that. ${s.defenses.has('data-cleanup') ? '' : 'Most of them should have been deleted long ago.'}`.trim() };
    const end = s.facts.has('out') ? `${sentKinds(s) > 2 ? 'Three' : 'Two'} kinds of files are out, though, and nothing brings them back.` : '';
    if (won && s.side === 'defender') return s.facts.has('fixed') ? { title: 'The window is closed', summary: `You could not know about the hole before anyone else did. You could decide what stood behind it and how fast you moved${end ? '.' : ', and that was enough.'} ${end}`.trim() } : { title: 'You got through the day', summary: `${s.facts.has('fix-out') ? 'The fix for the hole in your program is out, so install it first thing tomorrow.' : s.facts.has('public') ? 'The hole in your program is still open, so install the fix on the day it comes out.' : 'What the strangers used was a hole that nobody has written about yet.'} ${end}`.trim() };
    if (reason === 'locked-out') return { title: 'Every door is closed', summary: `You lost the gateway, and the way in is shut. ${end ? 'The files you sent are yours, and the rest of the job was not done.' : 'The files you wanted are still theirs.'}` };
    return undefined;
  },
  meters: (s, attacker) => {
    const known = s.facts.has('public') || attacker, until = Math.max(0, s.fixAt - s.minute), done = s.facts.has('fix-out');
    return [
      ...(known ? [{ id: 'fix', label: done ? 'The fix' : 'Until a fix exists', value: s.facts.has('fixed') && !attacker ? 100 : done ? 99 : Math.round(Math.min(98, (s.minute / s.fixAt) * 98)), text: s.facts.has('fixed') && !attacker ? 'It is installed, and the hole is closed' : done ? 'The supplier has published it' : attacker ? `The fix may come in about ${span(Math.max(10, Math.round(until / 30) * 30))}` : 'The supplier is still working on it', good: !attacker }] : []),
      ...(attacker ? [{ id: 'loot', label: 'Kinds of files', value: Math.min(100, taken(s) * 50), text: `${taken(s)} of 2 packed`, good: true }] : []),
    ];
  },
  shop: ['emergency-patching', 'data-cleanup', 'segmentation', 'logging', 'patching', 'mfa', 'app-allowlisting', 'incident-response', 'immutable-backups', 'edr', 'email-filtering'],
  buys: [
    { id: 'data-cleanup', text: 'Nobody can steal a file that was deleted last month.', because: 'this attack is about files that should no longer be there' },
    { id: 'emergency-patching', text: 'When a hole becomes public, the first hours decide.', because: 'the attackers use the hole on the day it becomes known' },
    { id: 'logging', text: 'You will want to know who was in the gateway and what they touched.', because: 'only good records tell you what was taken' }],
  fits: ['emergency-patching', 'data-cleanup', 'segmentation', 'logging', 'patching', 'mfa', 'app-allowlisting', 'incident-response'],
};
