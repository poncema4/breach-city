import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, face, pick, rank, stopper, type Open, type Tool } from './shared';

/** Pull four paper strips through a letter until it reads true, try it on a copy, then send it. No real wording, only what each part is about. */

export interface Slip { text: string; fit: number; remark: string }
export interface Row { name: string; clue: string; known: boolean; slips: Slip[]; at: number }
type Fact = [clue: string, right: string];
interface Theme { rows: [string, string, string, string]; from: Fact[]; odd: string[]; about: Fact[]; silly: string[]; push: string[]; says: [string, string, string] }

const PUSH = ['No hurry at all', 'Some time this week', 'By the end of today', 'Within the hour', 'Now, or there will be trouble'];
const LETTER = (from: Fact[], about: Fact[], odd: string[], silly: string[]): Theme => ({ rows: ['From', 'About', 'Hurry', 'Sent at'], from, about, odd, silly, push: PUSH, says: ['I know them.', 'Do we work with them?', 'Who is this?'] });
const THEMES: Record<string, Theme> = {
  Finance: LETTER([['{w} pays the crate maker every month.', 'The crate maker'], ['{w} pays the fuel firm every Monday.', 'The fuel firm'], ['{w} pays the tire shop twice a year.', 'The tire shop'], ['{w} pays the cleaners every week.', 'The office cleaners']],
    [['{w} is waiting for a corrected bill.', 'A corrected bill'], ['{w} asked for a new price list.', 'The new price list'], ['{w} is missing one delivery slip.', 'A missing delivery slip']], ['A bank nobody here uses', 'A stranger at a free address'], ['A surprise prize', 'A secret inheritance']),
  People: LETTER([['{w} is hiring drivers this month.', 'A driver looking for work'], ['{w} is hiring a planner this month.', 'A planner looking for work'], ['{w} works with one job agency.', 'The usual job agency']],
    [['{w} opens every job application.', 'A job application'], ['{w} asked for training papers.', 'Training papers'], ['{w} is waiting for a reference letter.', 'A reference letter']], ['A prince with a fortune', 'A stranger without a name'], ['A surprise prize', 'A free phone']),
  Dispatch: LETTER([['{w} talks to the night drivers.', 'A driver on the road'], ['{w} calls the ferry office daily.', 'The ferry office'], ['{w} handles complaints from shops.', 'A shop that is waiting']],
    [['{w} is looking for a late truck.', 'News of the late truck'], ['{w} needs a changed route.', 'A changed route'], ['{w} asked for a delivery photo.', 'A delivery photo']], ['A lawyer in another country', 'A stranger at a free address'], ['A surprise prize', 'A tax refund']),
  Office: LETTER([['{w} works with the customs office.', 'The customs office'], ['{w} talks to one big customer.', 'A big customer'], ['{w} trusts the law firm next door.', 'The law firm next door']],
    [['{w} is waiting for a signed contract.', 'A signed contract'], ['{w} asked for a customs form.', 'A customs form'], ['{w} needs one more signature.', 'One missing signature']], ['A prince with a fortune', 'A stranger at a free address'], ['A surprise prize', 'A secret investment']),
  IT: LETTER([['{w} deals with the printer firm.', 'The printer firm'], ['{w} buys laptops from one shop.', 'The laptop shop'], ['{w} gets help from the phone company.', 'The phone company']],
    [['{w} is waiting for a repair report.', 'A repair report'], ['{w} asked for a parts list.', 'A parts list'], ['{w} has an open repair ticket.', 'News on the repair ticket']], ['A security firm nobody knows', 'A stranger at a free address'], ['Your computer is broken', 'A free phone']),
  'set-trap': { rows: ['File name', 'Left in', 'Tempting', 'Placed at'], from: [['{w} fixes printers all day.', 'Printer repair notes'], ['{w} hands out new laptops.', 'New laptop checklist'], ['{w} keeps the phone list.', 'Phone list, updated']], about: [['{w} works from the tools folder.', 'The tools folder'], ['{w} shares files with the night shift.', 'The night shift folder'], ['{w} cleans up the scans folder.', 'The scans folder']], odd: ['Do not open', 'Free films'], silly: ['The holiday photos', 'An empty folder'],
    push: ['Easy to miss', 'Quietly useful', 'Clearly needed', 'Hard to resist', 'Screaming for attention'], says: ['I need this one.', 'Not my kind of file.', 'Who put this here?'] },
  'hidden-orders': { rows: ['Looks like', 'Orders in', 'Sounds like', 'Sent at'], from: [['The assistant reads shipping questions.', 'A shipping question'], ['The assistant reads customs forms.', 'A customs form'], ['The assistant reads feedback from shops.', 'Feedback from a shop']], about: [['People stop after the first lines.', 'The small print at the end'], ['People never read picture captions.', 'A picture caption'], ['People skip long tables.', 'A long table']], odd: ['A blank page', 'A love letter'], silly: ['The title', 'The first line'],
    push: ['A vague hint', 'A side note', 'An office rule', 'A loud command', 'A threat'], says: ['Ordinary mail.', 'A little unusual.', 'This looks strange.'] },
  'write-message': { rows: ['From', 'Asks for', 'Hurry', 'Sent at'], from: [['{w} chats with a new coworker.', 'The new coworker'], ['{w} is helping the sales lead.', 'The sales lead'], ['{w} shares a project with accounts.', 'Someone from accounts']], about: [['{w} says yes to small favors.', 'A small favor'], ['{w} likes to explain how things work.', 'A bit of advice'], ['{w} is filling in a shared list.', 'Help with the shared list']], odd: ['The chief, from a new address', 'A stranger with no photo'], silly: ['All the passwords', 'A pile of gift cards'], push: PUSH, says: ['Oh, hello again.', 'We hardly ever talk.', 'Is this really you?'] },
};
const TIMES = ['07:00', '09:30', '11:45', '15:00', '18:30'];
const HOURS = ['{w} starts at seven, half awake.', '{w} clears the inbox at half past nine.', '{w} rushes before lunch at noon.', '{w} is alone at the desk around three.', '{w} works late, when nobody else is here.'];
const AI_HOURS = ['Staff look over its mail at noon.', 'Staff look over its mail at three.', 'Staff look over its mail all morning.'], AI_BEST = [4, 0, 4];
const TEMPER: [string, number][] = [['Loud requests get checked here.', 1], ['Things due today get done. Threats get reported.', 2], ['Everyone hurries here, so hurry looks normal.', 3]];
const TRAP_TEMPER: [string, number][] = [['Loud file names make {w} suspicious.', 1], ['{w} opens what is clearly needed.', 2]], AI_TEMPER: [string, number][] = [['It follows what sounds like an office rule.', 2], ['It listens to friendly side notes.', 1]];

export function makeLetter(seed: number, level: 0 | 1 | 2, theme: string, who: string, clued: boolean): Row[] {
  const r = dice(seed), T = THEMES[theme] ?? THEMES.Office, more = level > 0, fill = (t: string) => t.replaceAll('{w}', who), ai = theme === 'hidden-orders';
  const words = (facts: Fact[], silly: string[], says: [string, string, string]): [string, Slip[]] => { const [clue, right] = pick(facts, r), near = shuffle(facts.filter((f) => f[1] !== right), r).slice(0, more ? 2 : 1); return [clue, shuffle([{ text: right, fit: 1, remark: says[0] }, ...near.map((f) => ({ text: f[1], fit: 0.45, remark: says[1] })), ...silly.map((text) => ({ text, fit: 0.05, remark: says[2] }))], r)]; };
  const scale = (list: string[], best: number, low: string, high: string, ok: string): Slip[] => list.map((text, i) => ({ text, fit: [1, 0.55, 0.2, 0.05, 0][Math.abs(i - best)], remark: i === best ? ok : i < best ? low : high }));
  const from = words(T.from, T.odd, T.says), about = words(T.about, T.silly, ai ? ['I never saw that.', 'Hm, what is that line?', 'Orders for the assistant?'] : ['I was waiting for this.', 'Odd, but fine.', 'That makes no sense.']);
  const [temper, loud] = pick(ai ? AI_TEMPER : theme === 'set-trap' ? TRAP_TEMPER : TEMPER, r), h0 = Math.floor(r() * (ai ? 3 : 5)), hour = ai ? AI_BEST[h0] : h0;
  const rows: Omit<Row, 'known' | 'at'>[] = [{ name: T.rows[0], clue: from[0], slips: from[1] }, { name: T.rows[1], clue: about[0], slips: about[1] }, { name: T.rows[2], clue: temper, slips: scale(T.push, loud, 'This can wait.', 'Why so loud?', 'Sounds normal.') }, { name: T.rows[3], clue: (ai ? AI_HOURS : HOURS)[h0], slips: scale(TIMES, hour, 'I have time to look closely.', 'I have time to look closely.', 'Quick look, all fine.') }];
  const dark = new Set(clued ? [] : shuffle([0, 1, 2, 3], r).slice(0, level));
  // A letter never starts out finished: no strip begins on its best place.
  return rows.map((q, i) => { let at = Math.floor(r() * q.slips.length); if (q.slips[at].fit === 1) at = (at + 1) % q.slips.length; return { ...q, clue: fill(q.clue), known: !dark.has(i), at }; });
}
export const letterSkill = (rows: Row[]) => { const f = rows.map((q) => q.slips[q.at].fit); return clamp(f.reduce((a, x) => a + x, 0) / f.length * 0.6 + Math.min(...f) * 0.4); };

const open: Open = (job, stage, done) => {
  const f = family(job.move) ?? 'send-document', level = rank(job.level), who = job.toName.split(/[,(]/)[0].replace(/'s .*/, '').trim() || 'The reader', dept = job.to?.dept ?? '', theme = f in THEMES ? f : dept in THEMES ? dept : 'Office', ai = theme === 'hidden-orders', person = ai ? 'Staff' : who;
  const rows = makeLetter(job.seed, level, theme, who, !!job.move.clues?.length), b = bench('letterbox', job, stage, done, ''), { life } = b; let copies = [3, 2, 2][level], busy = false;
  const clue = (q: Row) => (q.known ? q.clue : `You do not know this about ${ai ? 'it' : who}. Test it.`), look = face(), notes = h('ul', { class: 'r-notes' }, ...rows.map((q) => h('li', { 'data-dark': !q.known }, clue(q))));
  b.say(`Pull the strips until ${person} would believe it.`);
  const views = rows.map((q, i) => {
    const track = h('div', { class: 'r-track' }, ...q.slips.map((s) => h('span', {}, s.text))), win = h('div', { class: 'r-window', role: 'slider', tabindex: 0, 'aria-label': q.name, 'aria-valuemin': 1, 'aria-valuemax': q.slips.length }, track), mark = h('em', { 'aria-hidden': 'true' }), el = h('div', { class: 'r-line' }, h('b', {}, q.name), win, mark);
    const show = (off = 0) => { track.style.transform = `translateX(calc(${-q.at * 100}% + ${off}px))`; win.setAttribute('aria-valuenow', String(q.at + 1)); win.setAttribute('aria-valuetext', q.slips[q.at].text); win.toggleAttribute('data-first', q.at === 0); win.toggleAttribute('data-last', q.at === q.slips.length - 1); };
    const active = () => { if (busy || life.over) return; views.forEach((v) => v.el.removeAttribute('data-on')); el.setAttribute('data-on', ''); [...notes.children].forEach((n, k) => n.toggleAttribute('data-on', k === i)); b.say(clue(q)); };
    const go = (to: number) => { const n = clamp(to, 0, q.slips.length - 1); if (n !== q.at && !busy && !life.over) { q.at = n; mark.textContent = ''; delete el.dataset.fit; job.sound.tap(); } show(); };
    let x0 = 0, x1 = 0, on = false; drag(life, win, { start(p) { if (busy) return; on = true; x0 = x1 = p.x; track.style.transition = 'none'; active(); }, move(p) { if (on) { x1 = p.x; show(x1 - x0); } }, end() { if (!on) return; on = false; track.style.transition = ''; const d = x1 - x0, w = win.clientWidth; go(Math.abs(d) < 8 ? q.at + (x0 > w * 0.6 ? 1 : x0 < w * 0.4 ? -1 : 0) : q.at + Math.sign(-d) * Math.max(Math.abs(d) > w * 0.14 ? 1 : 0, Math.round(Math.abs(d) / w))); } });
    life.on<KeyboardEvent>(win, 'keydown', (e) => { const n = { ArrowRight: q.at + 1, ArrowLeft: q.at - 1, Home: 0, End: 99 }[e.key]; if (n === undefined) return; e.preventDefault(); e.stopPropagation(); go(n); }); life.on(win, 'focus', active);
    show(); return { el, mark, win, q };
  });
  /** The reader goes through the letter line by line, and the eyebrow tells the truth. */
  const read = (then: () => void) => { busy = true; test.disabled = send.disabled = true; let doubt = 0; views.forEach((v, i) => life.later(150 + i * (job.calm ? 450 : 620), () => { views.forEach((x) => x.el.removeAttribute('data-on')); const s = v.q.slips[v.q.at]; doubt = Math.max(doubt * 0.7, 1 - s.fit); look.mood(doubt, i * 1.2); v.el.setAttribute('data-on', ''); v.el.dataset.fit = s.fit > 0.9 ? 'yes' : s.fit > 0.3 ? 'hm' : 'no'; v.mark.textContent = s.fit > 0.9 ? '\u2713' : s.fit > 0.3 ? '?' : '\u2715'; b.say(`${v.q.name}: "${s.remark}"`); job.sound.tap(); })); life.later(150 + 4 * (job.calm ? 450 : 620) + 250, () => { busy = false; then(); }); };
  const label = () => `Try a copy (${copies})`, test = h('button', { class: 'k-key', type: 'button', onclick: () => { if (busy || copies < 1) return; copies--; read(() => { test.disabled = copies < 1; send.disabled = false; test.textContent = label(); const bad = views.find((v) => v.q.slips[v.q.at].fit < 0.9); b.say(bad ? `${person} frowned. Fix it, then send.` : `${person} believed every line. Send it.`); (bad ?? views[0]).win.focus({ preventScroll: true }); if (!bad) b.say(`${person} believed every line. Send it.`); }); } }, label());
  const send = h('button', { class: 'k-key r-go', type: 'button', onclick: () => { if (!busy) read(() => { const s = letterSkill(rows), bad = rows.reduce((a, q) => (q.slips[q.at].fit < a.slips[a.at].fit ? q : a)), worst = bad.slips[bad.at].fit; b.end(s, worst > 0.9 ? (ai ? 'People saw plain paperwork while the assistant saw orders, because it cannot always tell the two apart.' : theme === 'set-trap' ? 'The file sits exactly where it is needed, and people open what helps them work, not what looks dangerous.' : 'Nothing in it felt wrong, and that is why good people fall for these: it looks like an ordinary working day.') : `The part "${bad.name.toLowerCase()}" felt wrong, and one odd detail is often all a careful reader needs to stop and report it.`); }); } }, f === 'set-trap' ? 'Leave it' : 'Send');
  b.root.append(h('div', { class: 'r-work' }, h('div', { class: 'r-letter' }, ...views.map((v) => v.el)), notes), h('div', { class: 'r-foot' }, look.el, test, send)); look.mood(0.15, 0);
  return stopper(b);
};
export const letterbox: Tool = { id: 'letterbox', name: 'Letterbox', what: 'Builds a message or a file that one certain reader will believe.', side: 'attacker', icon: 'M3 5h14v10H3zM3.5 5.5 10 11l6.5-5.5', fits: (m) => redTool(m) === 'letterbox', open };
