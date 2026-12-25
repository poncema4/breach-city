import { answered } from '../answered';
import { clock as at, moment, span as clock, type State } from '../state';
import { whoLong } from '../names';
import type { Story } from '../story';
import type { GameView } from '../types';

/**
 * The familiar face. Nobody breaks into a computer here. A stranger wears the finance chief's voice and face,
 * and the only locks that count are habits: calling back, asking a second person, taking a minute.
 */

const GRACE = whoLong('fin-01'), WARY = (s: State) => (s.facts.has('warned') ? 0.95 : 0) + (s.tries.get('exposed') ?? 0) * 0.08;
/** The stranger may have picked the day of Margot's flight. She lands at one certain minute, and until then nobody reaches her. */
const lands = (s: State) => (s.events.find((e) => e.side === 'attacker' && e.title === 'The front desk is helpful')?.at ?? 0) + (s.side === 'attacker' ? 330 : 270);
const flies = (s: State) => s.facts.has('away') && s.minute < lands(s);
const inTouch = (s: State) => s.facts.has('contact') || s.facts.has('paid');
const FAKE = 'Someone is pretending to be Margot.';

/** The company saw through the act. Trust that was built is gone, and money that already left is not. */
function expose(s: State): void {
  s.tries.set('exposed', (s.tries.get('exposed') ?? 0) + 1);
  s.facts.add('known-fake');
  if (s.side === 'attacker' && inTouch(s)) moment(s, { title: 'Grace found out', learn: 'call-back', good: false, weight: 10, tag: 'exposed', lesson: `At ${at(s.minute)} security looked into an odd message, and the real Margot knew nothing about it. All of Grace\'s trust was gone. An open question on their desk does not go away while you wait.` });
  for (const f of ['contact', 'favor', 'believes', 'number', 'second']) s.facts.delete(f);
  for (const id of ['write:grace', 'text:grace', 'favor:grace', 'hurry:grace', 'face:grace', 'voicenote:grace', 'number:grace', 'second:yusuf']) if ((s.tries.get(id) ?? 0) > 0) s.tries.set(id, s.tries.get(id)! - 1);
}

/** Security holds an open question about the player's own messages. While it does, somebody may ring the real Margot. */
const watched = (s: State) => inTouch(s) && s.alerts.some((a) => a.real && a.state === 'new' && ['odd-request', 'new-number', 'big-pay', 'split-pay'].includes(a.kind));
/** What to do about a fake Margot: get the money back while there is any, and otherwise warn the people she would try next. */
const cureFor = (s: State) => (s.facts.has('paid') && !s.facts.has('gone') ? 'recall:bank' : 'warn:finance');
const ASKED = ['odd-request', 'new-number'], PAID = ['new-payee', 'big-pay', 'split-pay'];
/** The real Margot knows which orders are hers, so one call answers every open question about her. */
const margotExplains = (s: State) => answered(s, [...ASKED, ...PAID], { mine: (a) => (PAID.includes(a.kind) ? 'Margot knows this payment from {t}, and she approved it herself.' : 'Margot confirmed the message from {t} herself. Everything was as it should be.'), tried: (a) => (PAID.includes(a.kind) ? 'Margot never ordered that. Nothing was lost.' : 'Margot never wrote that. Your people did not fall for it.'), over: () => 'This was the stranger. Nobody here trusts that voice any more.' });
const MONEY = /large payment|below the limit/;
/** A trick that came to light within the last three quarters of an hour. */
const fresh = (v: GameView) => v.alerts.some((a) => a.state === 'confirmed' && v.minute - a.minute < 45 && a.finding?.includes(FAKE));

export const familiarFace: Story = {
  id: 'familiar-face', classic: false, cast: ['fin-01', 'fin-02', 'fin-04', 'fin-05', 'exe-01', 'itd-01'],
  tools: ['check', 'call', 'review'],
  foothold: inTouch,
  waiting: (s) => (watched(s) ? 'Waiting is risky now. Security has an odd message on its desk and may soon ring the real Margot.' : undefined),
  steps: [
    { id: 'chain:website', family: 'research', group: 'look-around', from: 'internet', to: 'website', label: 'Find out who pays the bills', why: 'You need one name: the person who presses the button. Job pages and company news give it away.', lesson: 'T1591', minutes: 20, noise: 0,
      title: '{They} find the person who pays', detail: 'Grace handles supplier payments, and Margot runs finance. Grace follows Margot\'s orders, and both names are public.', gives: ['chain'], outcome: 'info', maps: ['fin-01', 'fin-05', 'fin-04', 'exe-01'], spot: ['website', 'door'], want: 700,
      words: { ask: 'You want money, and you know nobody here. Where do you start?', hint: 'Learn who pays and who gives the orders. The company website tells you more than it should.', good: ['One name is worth more than a hundred guesses.', 'People before computers, because this story is about people.'], weak: ['Names are useful.', 'It is free and quiet.'], because: 'you do not know yet who can send money' } },
    { id: 'voice:website', family: 'fake-face', group: 'look-around', from: 'internet', to: 'website', label: 'Copy Margot\'s voice and face from her talks', why: 'She speaks at events, and the films are online. Software can learn a voice and a face from them.', lesson: 'T1588.007', minutes: 40, noise: 0, after: ['chain'],
      title: '{They} build a copy of Margot', detail: 'A few public films were enough. The copy blinks, nods and sounds tired on a Monday.', gives: ['voice'], outcome: 'info', spot: ['website', 'door'], want: 690,
      words: { ask: 'You know who gives the orders. How do you become her?', hint: 'Margot speaks at events, and the films are public. That is enough to copy a voice.', good: ['A face people know lowers their guard.', 'It takes time, and it makes everything after it easier.'], weak: ['It is impressive work that is not needed yet.', 'It takes a while.'], because: 'a message is easy to doubt and a familiar face is not' } },
    { id: 'away:exe-01', family: 'phone-call', group: 'look-around', from: 'internet', to: 'exe-01', label: 'Ring the front desk and ask when Margot travels', why: 'Pretend to be her hotel. If she is on a plane, nobody can quickly ask her.', lesson: 'T1656', minutes: 15, noise: 1, after: ['chain'], show: 'call',
      odds: () => 0.85, miss: { title: 'The front desk asks for a number to call back', detail: 'That is good manners and good security. {They} hang up.', alert: 'odd-request', at: 'exe-01' },
      title: 'The front desk is helpful', detail: 'Margot flies on Thursday and is hard to reach until evening. That is when nobody can check a story with her.', gives: ['away'], outcome: 'info', alert: { kind: 'odd-request', at: 'exe-01' }, spot: ['exe-01', 'person'], want: 745,
      words: { ask: 'Your story falls apart if somebody can ask the real Margot. What do you do?', hint: 'A quick call to the front desk can tell you when Margot is hard to reach.', good: ['Timing is half of a lie.', 'If she is on a plane, checking takes hours.'], weak: ['It helps, and it is one more person who heard your voice.', 'Good to know, and not urgent.'], because: 'the story holds best when the real person cannot be asked' } },
    { id: 'write:grace', family: 'write-message', group: 'get-in', from: 'internet', to: 'fin-01', label: `Email ${GRACE} as Margot`, why: 'A secret deal, a friendly tone and no request yet. Email leaves room for a good story.', lesson: 'T1656', minutes: 20, noise: 1, after: ['chain'], tries: 4, entry: true, show: 'message',
      walls: [{ by: 'email-filtering', title: 'The email gets a warning label', detail: 'It says that this sender is outside the company. Grace sees the label and deletes it.', known: 'Their mail gateway marks outside senders. Your email would carry a warning.', alert: 'odd-request', at: 'fin-01' }],
      odds: (s) => 0.95 - WARY(s), miss: { title: 'Grace does not answer', detail: 'Something about the email feels wrong. She shows it to a colleague.', alert: 'odd-request' },
      title: 'Grace answers the email', detail: 'She believes that Margot is working on a secret deal. She is a little proud to be asked.', gives: ['contact'], alert: { kind: 'odd-request', at: 'fin-01' }, spot: ['fin-01', 'mail'], want: 680,
      missing: { by: 'email-filtering', title: 'A stranger wrote as the boss', what: 'an email from outside reached Grace without any warning on it.', weight: 6 },
      words: { ask: 'You know who pays and who gives the orders. How do you reach her?', hint: 'Grace follows Margot\'s orders. A calm first email about a quiet deal would not surprise her.', good: ['The first message only has to be believable.', 'You asked for nothing yet, and that is why it works.'], weak: ['It makes contact, and little more.', 'It can work, and a label on the email can ruin it.'], because: 'nothing happens until she is talking to you' } },
    { id: 'text:grace', family: 'write-message', group: 'get-in', from: 'internet', to: 'fin-01', label: 'Text Grace from "Margot\'s new number"', why: 'A phone message skips every email filter. A new number is also the oldest trick in the book.', lesson: 'T1656', minutes: 10, noise: 1, after: ['chain'], tries: 4, entry: true, show: 'message',
      odds: (s) => 0.85 - WARY(s), miss: { title: 'Grace asks why the number is new', detail: 'She has heard about this trick. She leaves the message unanswered and mentions it at lunch.', alert: 'new-number' },
      title: 'Grace saves the new number', detail: 'From now on the fake Margot is one tap away, right between her sister and her dentist.', gives: ['contact'], alert: { kind: 'new-number', at: 'fin-01' }, spot: ['fin-01', 'person'], want: 640,
      words: { ask: 'Email is not the only way to a person. How do you reach Grace?', hint: 'A text message goes around the email filter, but a new number can make people careful.', good: ['No filter reads her private phone.', 'Quick, and close to her.'], weak: ['Many people know the trick with the new number.', 'It is fast and a little clumsy.'], because: 'a message to her phone meets no filter' } },
    { id: 'favor:grace', family: 'write-message', group: 'spread', from: 'internet', to: 'fin-01', label: 'Ask Grace for a small, harmless favor', why: 'Ask for a date or a form first. Someone who helped once will help again.', lesson: 'T1656', minutes: 40, noise: 0, after: ['contact'], until: ['favor', 'paid'], tries: 3, show: 'message',
      title: 'Grace is happy to help', detail: 'It was only a small question. Now saying no to the next one would feel strange.', gives: ['favor'], outcome: 'info', spot: ['fin-01', 'mail'], want: 740,
      words: { ask: 'Grace is talking to you. Do you ask for the money now?', hint: 'Let Grace get used to you. A small favor first makes the big one feel normal.', good: ['Trust grows in small steps.', 'You spent time to buy something money cannot.'], weak: ['Patient, and the clock keeps running.', 'It builds trust, and it does not build a face.'], because: 'someone who has helped once says yes more easily' } },
    { id: 'hurry:grace', family: 'write-message', group: 'spread', from: 'internet', to: 'fin-01', label: 'Tell Grace that the deal dies today', why: 'Pressure stops people from thinking. It also makes careful people suspicious.', lesson: 'T1656', minutes: 10, noise: 3, after: ['contact'], until: ['favor', 'paid'], tries: 2, show: 'message',
      odds: (s) => 0.55 - WARY(s), miss: { title: 'Grace stops and thinks', detail: 'Why would Margot shout about this? She writes down the time and asks a colleague.', alert: 'odd-request' },
      title: 'Grace feels the pressure', detail: 'She cancels lunch. When people rush, they skip the checks that slow them down.', gives: ['favor'], alert: { kind: 'odd-request', at: 'fin-01' }, spot: ['fin-01', 'mail'], want: 300,
      words: { ask: 'Grace hesitates. How do you move her?', hint: 'Pressure is quick, and it is the one sign that careful people know.', good: ['It was a gamble that fits a short clock.', 'Rushed people skip checks.'], weak: ['Pressure is the sign most people are warned about.', 'It is fast, and it makes her think twice.'], because: 'time is running out' } },
    { id: 'face:grace', family: 'fake-face', group: 'spread', from: 'internet', to: 'fin-01', label: 'Invite Grace to a video call with Margot and her team', why: 'Everyone on the call is fake except Grace. Seeing several familiar faces ends most doubts.', lesson: 'T1656', minutes: 25, noise: 2, after: ['contact'], needs: [['voice', 'You have no face to show. Copy Margot\'s voice and face first.']], tries: 4, show: 'call',
      odds: (s) => 0.66 + (s.facts.has('favor') ? 0.2 : 0) + (s.facts.has('away') ? 0.15 : 0) - WARY(s), miss: { title: 'Grace asks "Margot" to turn her head', detail: 'The picture tears for a second. Grace says that her line is bad, hangs up and goes to find someone.', alert: 'odd-request' },
      title: 'Grace sees the faces she knows', detail: 'Margot is there, and two managers nod along. Grace is the only real person on the call.', gives: ['believes'], alert: { kind: 'odd-request', at: 'fin-01' }, spot: ['fin-01', 'person'], want: 800,
      words: { ask: 'Grace has doubts about a written order. What ends them?', hint: 'Grace trusts what she sees. You have Margot\'s face now, so show it to her.', good: ['People doubt words and believe faces.', 'A room full of nodding heads is hard to question.'], weak: ['It is the strongest card you have, and it was played early.', 'If the picture slips once, it is over.'], because: 'a face she knows ends her doubts' } },
    { id: 'voicenote:grace', family: 'fake-face', group: 'spread', from: 'internet', to: 'fin-01', label: 'Leave a voice message as Margot', why: 'Only sound, so less can go wrong. It also convinces less.', lesson: 'T1656', minutes: 10, noise: 1, after: ['contact'], needs: [['voice', 'You have no voice to use. Copy Margot\'s voice first.']], until: ['believes'], tries: 3, show: 'call',
      odds: (s) => 0.4 + (s.facts.has('favor') ? 0.2 : 0) + (s.facts.has('away') ? 0.1 : 0) - WARY(s), miss: { title: 'The voice sounds flat', detail: 'Grace plays the message twice. It is Margot, and somehow it is not.', alert: 'odd-request' },
      title: 'Grace knows that voice', detail: 'It is short, warm and a bit out of breath. She does not play it a second time.', gives: ['believes'], alert: { kind: 'odd-request', at: 'fin-01' }, spot: ['fin-01', 'person'], want: 520,
      words: { ask: 'You need Grace to believe. How much do you risk?', hint: 'A voice message is safer than a video call, and it convinces less.', good: ['Less to see means less to doubt.', 'A cheap test of how much she believes.'], weak: ['A voice alone leaves room for doubt.', 'It is safe, and it is only half as convincing.'], because: 'a voice she knows may be enough' } },
    { id: 'number:grace', family: 'write-message', group: 'hide', from: 'internet', to: 'fin-01', label: 'Get your number into the company phone list', why: 'If they call back to check, they should reach you. It takes a form and some patience.', lesson: 'T1656', minutes: 35, noise: 1, after: ['contact'], tries: 3, show: 'message',
      walls: [{ by: 'desk-checks', title: 'The help desk wants proof', detail: 'Changing a manager\'s number takes a visit in person. The form goes nowhere.', known: 'The help desk checks who asks before it changes a number.', alert: 'odd-request', at: 'itd-01' }],
      odds: (s) => 0.9 - WARY(s) / 2, miss: { title: 'The form comes back', detail: 'Somebody asks why Margot needs a new number twice in one year.', alert: 'new-number', at: 'itd-01' },
      title: 'The phone list has a new entry', detail: 'Whoever looks up Margot\'s number now finds a stranger. A call-back will land in the wrong hands.', gives: ['number'], alert: { kind: 'new-number', at: 'itd-01' }, spot: ['itd-01', 'person'],
      want: (v) => (v.defenses.includes('call-back') ? 830 : 90),
      words: { ask: 'They call back before they pay. How do you live with that?', hint: 'They ring Margot before paying. If the number on file is yours, the check helps you.', good: ['You turned their own check around.', 'A rule is only as good as the list behind it.'], weak: ['Clever, and nobody has asked for a number yet.', 'It is slow work against a check you have not met.'], because: 'their call-back would reach the real Margot' } },
    { id: 'second:yusuf', family: 'fake-face', group: 'spread', from: 'internet', to: 'fin-04', label: 'Convince the second approver as well', why: 'One more person has to say yes. Two believers also make each other surer.', lesson: 'T1656', minutes: 35, noise: 2, after: ['contact'], needs: [['voice', 'You have no voice to use. Copy Margot\'s voice first.']], tries: 2, show: 'call',
      odds: (s) => 0.65 - WARY(s), miss: { title: 'Yusuf walks over to Grace', detail: 'Two people comparing notes is the worst thing that can happen to a lie.', alert: 'odd-request', at: 'fin-04' },
      title: 'Yusuf says yes as well', detail: 'He trusts Margot, and he trusts Grace. He checked neither.', gives: ['second'], alert: { kind: 'odd-request', at: 'fin-04' }, spot: ['fin-04', 'person'],
      want: (v) => (v.defenses.includes('two-approvers') ? 560 : 60),
      words: { ask: 'A second person has to approve. How do you deal with that?', hint: 'Large payments need two people here. Smaller ones may not.', good: ['Two locks, and you turned both.', 'The second check was a person too.'], weak: ['More people means more questions.', 'Nobody asked for a second yes.'], because: 'large payments need two people here' } },
    { id: 'pay-big:grace', family: 'write-message', group: 'finish', from: 'internet', to: 'fin-01', label: 'Ask for the whole amount at once', why: 'One payment and one chance. If big sums need a second signature here, it stops there.', lesson: 'T1657', minutes: 15, noise: 3, after: ['contact'], needs: [['believes', 'Grace would not send this on a message alone. She has to believe it is Margot.']], until: ['paid'], tries: 2, show: 'money', closed: (s) => (s.aim.id === 'small' ? 'One large payment draws eyes, and your job today is many small ones.' : s.paymentsHeld ? 'They paused every payment. Nothing leaves until they open it again.' : undefined),
      walls: [
        { by: 'call-back', when: (s) => !s.facts.has('number'), title: 'Grace calls Margot back', detail: 'The rule is simple: ring the number already on file. The real Margot answers and has never heard of any deal.', known: 'They call back on a known number before paying. The real Margot would answer.', alert: 'big-pay', at: 'fin-01' },
        { by: 'two-approvers', when: (s) => !s.facts.has('second'), title: 'A second person has to say yes', detail: 'Yusuf wants to see a contract before he signs. There is no contract.', known: 'A payment this large needs a second approver.', alert: 'big-pay', at: 'fin-04' }],
      title: 'The money leaves the company', detail: 'Grace presses the button and feels that she did a good job. The bank needs a little while to pass it on.', gives: ['paid', 'big'], alert: { kind: 'big-pay', at: 'fin-01' }, spot: ['fin-01', 'person'],
      want: (v) => (v.defenses.includes('two-approvers') ? 780 : 850),
      missing: { by: 'call-back', title: 'Grace never called Margot back', what: 'a payment was made on the word of a face on a screen.', weight: 10 },
      words: { ask: 'Grace believes you. How do you ask for the money?', hint: 'She believes you now. One large payment is quick, and a large sum also draws eyes.', good: ['You asked at the moment she believed most.', 'One yes, and it was done.'], weak: ['A big number wakes people up.', 'It is one shot, and everyone sees it.'], because: 'she believes you now, and that will not last' } },
    { id: 'pay-parts:grace', family: 'write-message', group: 'finish', from: 'internet', to: 'fin-01', label: 'Ask for fifteen smaller payments', why: 'Each one stays below the limit where a second person looks. It takes longer to send.', lesson: 'T1657', minutes: 45, noise: 2, after: ['contact'], needs: [['believes', 'Grace would not send this on a message alone. She has to believe it is Margot.']], until: ['paid'], tries: 2, show: 'money', closed: (s) => (s.paymentsHeld ? 'They paused every payment. Nothing leaves until they open it again.' : undefined),
      walls: [{ by: 'call-back', when: (s) => !s.facts.has('number'), title: 'Grace calls Margot back', detail: 'New bank details mean one phone call, however small the sum. The real Margot answers.', known: 'They call back on a known number before paying. The real Margot would answer.', alert: 'split-pay', at: 'fin-01' }],
      title: 'Fifteen payments go out', detail: 'None of them is large enough to ring a bell. Together they are a fortune.', gives: ['paid', 'parts'], alert: { kind: 'split-pay', at: 'fin-01' }, spot: ['fin-01', 'person'],
      want: (v) => (v.defenses.includes('two-approvers') ? 860 : 845),
      missing: { by: 'call-back', title: 'Grace never called Margot back', what: 'fifteen payments were made on the word of a face on a screen.', weight: 10 },
      words: { ask: 'Grace believes you. How do you ask for the money?', hint: 'Payments below the limit need only one signature. Fifteen of them add up.', good: ['You stayed under the line where people start to ask.', 'Small sums do not wake anyone.'], weak: ['It keeps Grace busy for a long time, and each payment is one more chance to doubt.', 'Slow, when one payment would have done it.'], because: 'small payments do not need a second signature' } },
    { id: 'calm:grace', family: 'write-message', group: 'hide', from: 'internet', to: 'fin-01', label: 'Thank Grace and ask her to keep it quiet', why: 'A happy person does not ring the bank. Every quiet hour is worth money to you.', lesson: 'T1656', minutes: 15, noise: 0, after: ['paid'], until: ['gone'], heat: -14, show: 'message',
      title: 'Grace keeps the secret', detail: 'She is proud and says nothing. The silence is worth more than the lie.', gives: ['calm'], outcome: 'info', spot: ['fin-01', 'mail'], want: (v) => (v.heat > 40 ? 935 : 500),
      words: { ask: 'The money is on its way, and the bank can still stop it. What now?', hint: 'If Grace starts to doubt now, the bank can still call the money back.', good: ['A calm Grace makes no phone calls.', 'You bought an hour with one kind sentence.'], weak: ['Kind words do not move money.', 'It keeps her calm, and the money is still within reach of the bank.'], because: 'one worried phone call to the bank would undo everything' } },
    { id: 'move:proxy', family: 'move-money', group: 'finish', from: 'internet', to: 'proxy', label: 'Pass the money through other accounts', why: 'A bank can call back a fresh payment. After a few more hops, nobody can.', lesson: 'T1657', minutes: 40, noise: 2, after: ['paid'], show: 'money',
      title: 'The money is out of reach', detail: 'It hopped through five accounts in three countries. What is left is a number in a police report.', gives: ['gone'], alert: { kind: 'big-pay', at: 'fin-01' }, spot: ['proxy', 'pipe'], want: 930,
      words: { ask: 'The money left the company, and it is not safe yet. What now?', hint: 'Fresh payments can be called back. Move it on before anyone asks the bank.', good: ['Speed decides who keeps it.', 'You used the one hour that mattered.'], weak: ['Necessary, and there was a calmer moment for it.', 'It is the last step, and it is easy to see.'], because: 'the bank can still call it back' } },
  ],
  cares: [
    { id: 'ring:margot', family: 'call-person', group: 'investigate', to: 'fin-05', label: 'Ring the real Margot on the number you know', why: 'One call to a trusted number settles it. Never use the number in the message.', lesson: 'call-back', minutes: 10, disruption: 0, spot: ['fin-05', 'person'],
      shown: (s) => s.alerts.some((a) => ['odd-request', 'new-number', 'new-payee', 'big-pay', 'split-pay'].includes(a.kind)),
      run: (s, say) => {
        // Whoever found out when Margot travels has bought a few hours in which nobody can ask her.
        const flying = flies(s); if (flying) s.facts.add('heard-flying');
        if (inTouch(s) && !flying) { expose(s); for (const a of s.alerts) if (a.real && a.state === 'new') { a.state = 'confirmed'; a.handled = s.minute; a.finding = `${FAKE} The real Margot has never heard of any secret deal.`; a.cure = cureFor(s); } const more = margotExplains(s).honest; say('The real Margot has no idea', `"What secret deal? That is not me." ${FAKE}${more ? ` About ${more}, she says: "Those were really mine."` : ''}`, 'call'); }
        else if (flying) say('Margot does not pick up', `She is on a plane and lands at about ${at(Math.ceil(lands(s) / 10) * 10)}. Until then, check each alert yourself or call the person it is about. You can also pause the payments until she lands.`, 'call');
        else {
          const r = margotExplains(s), end = r.over ? 'It was a stranger, and nobody here trusts that voice any more.' : 'Somebody tried to use her name, and it did not work.';
          if (r.false && r.honest) say('One part is real, and one is not', `"I know about ${r.honest}. I never asked for ${r.false}." ${end}`, 'call');
          else if (r.false) say('Margot never asked for that', `"I never asked for ${r.false}." ${end}`, 'call');
          else say('Margot is busy, and all is well', r.count ? `"Yes, I know about ${r.honest}. Thank you for asking." She means it.` : '"No, nothing unusual from my side. Thank you for asking." She means it.', 'call');
        }
      },
      want: (v) => { const odd = v.alerts.filter((a) => a.state === 'new' && /request|new number|payment|bank account/i.test(a.title)); return odd.some((a) => a.ring) ? 930 : odd.length ? 5 : 20; }, // nobody rings a plane twice
      words: { ask: 'Somebody is writing in Margot\'s name. How do you find out if it is her?', hint: 'Only one person knows if Margot really asked for this. Ring her on the number you already have.', good: ['You asked the only person who could know.', 'One call beat a whole afternoon of guessing.'], weak: ['Margot is busy, and nothing pointed at her.', 'A good habit without a reason today.'], because: 'she can settle it in one minute' } },
    { id: 'hold:payments', family: 'hold-payments', group: 'contain', to: 'fin-01', label: 'Pause all outgoing payments', why: 'Nothing leaves until you say so. Suppliers and drivers wait for their money too.', lesson: 'two-approvers', minutes: 3, disruption: 2, spot: ['fin-01', 'person'], shown: (s) => !s.paymentsHeld,
      run: (s, say) => { s.paymentsHeld = true; say('You pause every payment', 'Money stays in the company for now. Finance starts to get phone calls.'); },
      want: (v) => (v.alerts.some((a) => a.state === 'new' && MONEY.test(a.title)) ? 950 : fresh(v) ? 700 : 5),
      words: { ask: 'Money may be leaving right now. What comes first?', hint: 'Stop the money first and ask questions second. A pause can be undone, and a payment may not.', good: ['A pause can be undone, and a payment often cannot.', 'You stopped the clock.'], weak: ['Everyone who is owed money now waits.', 'A big switch for a small doubt.'], because: 'money that has left is hard to get back' } },
    { id: 'release:payments', family: 'hold-payments', group: 'recover', to: 'fin-01', label: 'Let payments go out again', why: 'Suppliers need their money. Make sure that you know what was fake.', lesson: 'two-approvers', minutes: 2, disruption: 0, spot: ['fin-01', 'person'], shown: (s) => s.paymentsHeld,
      run: (s, say) => { s.paymentsHeld = false; say('Payments go out again', 'Finance breathes out.'); },
      want: (v) => (v.alerts.some((a) => a.state === 'new' && MONEY.test(a.title)) || fresh(v) ? 5 : 640),
      words: { ask: 'Payments are paused, and people are waiting. What now?', hint: 'The danger is dealt with, so let honest payments go out.', good: ['A pause should end when its reason ends.', 'People get paid again.'], weak: ['Too early, because you do not know yet what is fake.', 'The question that made you pause is still open.'], because: 'suppliers are waiting and nothing is open any more' } },
    { id: 'recall:bank', family: 'recall-money', group: 'recover', to: 'fin-01', label: 'Ask the bank to call the money back', why: 'Banks can often stop a fresh payment. Every minute lowers the chance.', lesson: 'T1657', minutes: 12, disruption: 0, spot: ['fin-01', 'person'], shown: (s) => s.alerts.some((a) => a.kind === 'big-pay' || a.kind === 'split-pay' || a.state === 'confirmed' && a.cure === 'recall:bank'),
      run: (s, say) => {
        if (s.facts.has('paid') && !s.facts.has('gone')) { for (const f of ['paid', 'big', 'parts', 'calm']) s.facts.delete(f); for (const id of ['pay-parts:grace', 'pay-big:grace']) s.tries.set(id, Math.max(0, (s.tries.get(id) ?? 0) - 1)); /* money that came home can be asked for again */ expose(s); s.facts.add('saved'); for (const a of s.alerts) if (a.real && a.state === 'new') { a.state = 'confirmed'; a.handled = s.minute; a.finding = `${FAKE} The bank stopped the payment in time.`; a.cure = 'warn:finance'; } say('The bank stops the payment', `The money was still on its way, and it is coming home. ${FAKE}`, 'money-back'); }
        else {
          const gone = s.facts.has('gone'), r = answered(s, PAID, { mine: () => 'The bank checked the payment from {t}, and it belongs to somebody real.', tried: () => 'The payment never left. Somebody said no in time.', over: () => (gone ? 'The money went through other accounts, and no bank can call it back.' : 'That was the stranger, and no money is on its way any more.') });
          say(gone && r.over ? 'The bank is too late' : 'The bank finds nothing to stop', [r.honest && `The bank checked ${r.honest}, and that belongs to somebody real.`, r.false && (r.over ? `As for ${r.false}, ${gone ? 'the money is gone for good' : 'no money is on its way any more'}.` : `As for ${r.false}, nothing ever left.`)].filter(Boolean).join(' ') || (s.facts.has('saved') ? 'The false payment is on its way home already, and the rest belongs to somebody real.' : 'Every payment of the last hours belongs to somebody real.'));
        }
      },
      want: (v) => { const pay = v.alerts.find((a) => a.state === 'new' && MONEY.test(a.title)); return pay ? 960 : 5; },
      words: { ask: 'A payment looks wrong, and it already left. What do you do?', hint: 'The bank can still stop a fresh payment. Ring them before you do anything else.', good: ['The first hour is when banks can still help.', 'You went for the money and not for the blame.'], weak: ['The bank needs a payment to stop, and you do not know of one.', 'It costs goodwill when nothing is wrong.'], because: 'a fresh payment can still be stopped' } },
    { id: 'warn:finance', family: 'warn-people', group: 'contain', to: 'fin-05', label: 'Tell finance about fake voices and faces', why: 'People who know the trick ask one more question. It takes a short meeting.', lesson: 'deepfakes', minutes: 20, disruption: 1, spot: ['fin-05', 'person'], shown: (s) => !s.facts.has('warned'),
      run: (s, say) => { s.facts.add('warned'); say('Finance knows the trick now', 'You show them a fake video of yourself. The room goes very quiet, and everyone writes down the call-back number.'); },
      want: (v) => (v.alerts.some((a) => a.finding?.includes(FAKE)) ? 760 : v.minute < 60 ? 110 : 60),
      words: { ask: 'Voices and faces can be faked, and that can come at any time. How do you prepare people?', hint: 'Tell finance about fake voices and faces. People who know the trick ask one more question.', good: ['A fake Margot meets people who know.', 'Ten minutes of talking protects better than a new program.'], weak: ['Always useful, and something was more urgent.', 'Good advice at a busy moment.'], because: 'that trick can come at any time' } },
  ],
  verdict: (s, a) => {
    if (!['odd-request', 'new-number', 'new-payee', 'big-pay', 'split-pay'].includes(a.kind) || !a.real || a.stopped || !inTouch(s) && !['exe-01', 'itd-01'].includes(a.host)) return undefined;
    if (a.kind === 'big-pay' || a.kind === 'split-pay') return { finding: `${FAKE} Money was sent on a false order${s.facts.has('gone') ? ', and it is gone' : '. The bank may still be able to stop it'}.`, name: 'a fake Margot', cure: cureFor(s), said: 'Margot asked me to, on a video call. She said to keep it between us.' };
    return { finding: `${FAKE} ${s.facts.has('paid') ? 'A payment has already been made.' : 'No money has left yet.'}`, name: 'a fake Margot', cure: cureFor(s), said: 'Margot wrote to me about a quiet deal. She said not to tell anyone. Is that a problem?', then: () => expose(s) };
  },
  settle: (s) => {
    for (const a of s.alerts) if (a.state === 'confirmed' && a.cure) {
      a.cure = cureFor(s);
      // What the card says about the money keeps up with the money.
      const money = s.facts.has('gone') ? 'The money is gone.' : s.facts.has('paid') ? 'A payment has already been made.' : s.facts.has('saved') ? 'The bank sent the money back.' : 'No money has left yet.';
      a.finding = a.finding?.replace(/No money has left yet\.|A payment has already been made\.|The bank sent the money back\.|The money is gone\./, money);
      if (a.cure === 'warn:finance' && s.facts.has('warned')) { a.state = 'closed'; a.finding += ' Everyone in finance knows the trick now, so there is nothing left to do here.'; }
    }
  },
  absent: (s, h) => (h === 'fin-05' && flies(s) ? { title: 'Margot does not pick up', detail: `She is on a plane and lands at about ${at(Math.ceil(lands(s) / 10) * 10)}. Until then, check the alert itself.`, fact: 'heard-flying' } : undefined),
  // Paused payments are the right answer while nobody can ask her.
  advised: (s) => s.paymentsHeld && s.facts.has('heard-flying') && flies(s),
  ring: { off: (s) => s.facts.has('heard-flying') && flies(s), move: 'ring:margot', kinds: ['odd-request', 'new-number', 'new-payee', 'big-pay', 'split-pay'] },
  falseAlarms: [['odd-request', ['fin-01', 'fin-02', 'exe-01', 'fin-05']], ['new-number', ['fin-02', 'fin-04']], ['new-payee', ['fin-01', 'fin-02']], ['split-pay', ['fin-02', 'fin-04']], ['big-pay', ['fin-02']], ['login', ['fin-01', 'fin-04']], ['report', ['fin-02', 'exe-01']]],
  outage: (s) => (s.paymentsHeld ? 18 : 0),
  harm: (s) => (s.facts.has('gone') ? 60 : s.facts.has('paid') ? 30 : (s.tries.get('exposed') ?? 0) * 6 + (s.facts.has('saved') ? 6 : 0) + (s.facts.has('contact') ? 6 : 0)),
  tied: {},
  losses: {
    contact: { title: 'Grace knows', text: 'They found out that Margot is not Margot, so Grace no longer trusts you. That happens when security looks into a message of yours that seemed odd. Clean work leaves fewer of those, and Margot is hard to ask while she travels.' },
    number: { title: 'The phone list is correct again', text: 'They found your number in it and took it out. A call-back reaches the real Margot now, until you get a number in there again.' },
    paid: { title: 'The money went home', text: 'The bank called the payment back before you could move it. You have to begin again with someone who believes you.' },
  },
  report: (s, work) => [
    { value: s.facts.has('gone') ? 'Gone' : s.facts.has('paid') ? 'Stopped at the bank' : s.facts.has('saved') ? 'Returned' : 'Safe', label: 'the money' },
    { value: !s.facts.has('gone') ? '0' : s.facts.has('parts') ? '15' : '1', label: s.facts.has('gone') && !s.facts.has('parts') ? 'false payment that went through' : 'false payments that went through' },
    { value: '0', label: 'computers broken into' }, { value: `${work}%`, label: 'work kept running' }],
  ending: (s, won, reason) => {
    if (reason === 'goal') return s.side === 'attacker'
      ? { title: 'The money is gone', summary: `It took ${clock(s.minute)} and not one broken lock. ${s.facts.has('parts') ? 'Fifteen small payments' : 'One large payment'} left on the word of a face that was never there. If Grace had rung the real Margot before she paid, it would have ended there.` }
      : { title: 'The money is gone', summary: 'No computer was broken into. Someone wore a familiar face, asked nicely, and money left the company. One call to a known number before the payment would have stopped it.' };
    if (won && s.side === 'defender') return { title: s.facts.has('saved') || s.facts.has('paid') ? 'The money stays home' : (s.tries.get('exposed') ?? 0) > 0 || inTouch(s) ? 'You saw through it in time' : 'Nobody fell for it', summary: s.facts.has('paid') ? 'Money had already left. The experts who arrived in the morning had the bank stop it on its way.' : s.facts.has('saved') ? 'Money had already left, and you got it back in time. The strangers went looking for an easier company.' : (s.tries.get('exposed') ?? 0) > 0 || inTouch(s) ? 'Grace believed the strangers for a while, and that can happen to anybody. No money left the company, and that is what counts.' : 'The strangers had a voice, a face and a good story. Your people had a habit of checking, and that was enough.' };
    if (reason === 'locked-out' || reason === 'gave-up') return { title: 'Nobody believes you any more', summary: 'Finance knows the trick, and everyone asks one more question. You leave with nothing.' };
    if (reason === 'time' && s.side === 'attacker') return { title: 'The night is over', summary: `The real Margot is back at her desk, and she has never heard of a quiet deal. ${s.facts.has('paid') ? 'The bank stops the money on its way.' : 'No money is on its way to you.'}` };
    if (reason === 'caught') return { title: 'They found you', summary: 'Too many people compared notes. Every number and every address you used is blocked, and finance has your story on a poster.' };
    return undefined;
  },
  meters: (s, attacker) => attacker
    ? [{ id: 'trust', label: 'How much Grace trusts you', value: Math.min(100, (s.facts.has('contact') ? 30 : 0) + (s.facts.has('favor') ? 25 : 0) + (s.facts.has('believes') ? 45 : 0)), text: (s.facts.has('believes') ? 'She is sure that you are Margot' : s.facts.has('favor') ? 'She likes to help you' : s.facts.has('contact') ? 'She answers you' : 'You are a stranger') + (watched(s) ? '. Security has an odd message on its desk and may ask Margot' : ''), good: true },
      ...(s.facts.has('paid') ? [{ id: 'money', label: 'Money', value: s.facts.has('gone') ? 100 : 55, text: s.facts.has('gone') ? 'Out of reach' : 'On its way, and the bank can still stop it', good: true }] : [])]
    : [{ id: 'payments', label: 'Outgoing payments', value: s.paymentsHeld ? 0 : 100, text: s.paymentsHeld ? 'Paused by you' : 'Running normally', good: !s.paymentsHeld }],
  shop: ['call-back', 'two-approvers', 'email-filtering', 'desk-checks', 'incident-response', 'mfa', 'edr', 'segmentation', 'immutable-backups', 'logging'],
  buys: [
    { id: 'call-back', text: 'A face can be copied. A phone call to a known number cannot.', because: 'this attack lives on the word of someone who seems familiar' },
    { id: 'two-approvers', text: 'One person can be fooled. Fooling two is much harder.', because: 'one convinced person should not be able to send a fortune' },
    { id: 'email-filtering', text: 'The first contact often comes by email, so mark what comes from outside.', because: 'the first message often comes by email' },
    { id: 'desk-checks', text: 'A call-back is only as good as the phone list, so guard changes to it.', because: 'they may try to change the number you would call' }],
  fits: ['call-back', 'two-approvers', 'email-filtering', 'desk-checks', 'incident-response'],
};
