import { h, icon } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool, ToolJob } from '../types';
import { SURE, told } from './evidence';
import { bench, guide, clamp, covers, drag, firstName, LEVELS, PEOPLE, pick, shake } from './parts';
import { turn } from './variety';

/** The phone: ring the number from your own list, then let people talk and write down what matters. */

export interface Said { text: string; fact?: number }
export interface Call { list: { name: string; number: string }[]; right: number; note?: string; said: Said[]; heads: string[]; bank: boolean }
const FACTS: [string, string[]][] = [
  ['Where', ['I am at my own desk right now.', 'I am in the meeting room upstairs.', 'I am working from home today.']],
  ['Who else', ['Nobody else uses my computer.', 'A colleague borrows it on Fridays.', 'The trainee sat here last week.']],
  ['Restarted', ['I last restarted it on Monday.', 'It has been on since last week.', 'I turned it off last night.']],
];
const BANK: [string, string[]][] = [
  ['Case', ['Your case number is 7204.', 'I opened case 3318 for you.', 'This is case number 5096.']],
  ['Who decides', ['The payments desk decides that.', 'My team leader has to sign it.', 'The night team takes these.']],
  ['Until when', ['We can act until five today.', 'The next cut-off is at noon.', 'After six it gets much harder.']],
];
/** Small talk is only ever about the call itself, so nobody can take it for an answer. */
const TALK = ['One second, the kettle is on.', 'Sorry, the other line rang.', 'You sound far away.', 'Hold on, I need my glasses.', 'Let me close the window first.', 'Can you speak up a little?', 'Let me put my coffee down.', 'Let me find a chair.', 'Say that again, please?', 'There, now I can hear you.', 'Sorry, my mouth was full.', 'Who is this? Ah, security.', 'Let me step out of the meeting.', 'The lift is noisy, one moment.', 'I will put you on speaker.', 'Wait, I am at the wrong desk.', 'The line crackled just now.', 'Good that you ring me yourself.', 'I have two minutes for you.'];
const BUSY = ['Please hold for a moment.', 'I am looking for the right screen.', 'Let me turn the music down.', 'You are the ninth caller today.', 'Let me fetch a pen.', 'Is it raining there too?', 'Thank you for waiting.', 'I have to spell that slowly.', 'My colleague waves hello.', 'One more second, please.'];
/** A number belongs to a person, so the list says the same one all day. */
const numberOf = (name: string) => String(200 + ([...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 7919, 11) * 37) % 800);
export function call(seed: number, level: 0 | 1 | 2, name: string, bank = false, ev?: Evidence): Call {
  const r = dice(seed), number = () => String(200 + Math.floor(r() * 800)), used = new Set<string>(), fresh = (like?: string) => { for (;;) { const n = like ? shuffle([...like], r).join('') : number(), m = used.has(n) || new Set(n).size < 2 ? number() : n; if (!used.has(m)) { used.add(m); return m; } } };
  const own = (n: string) => { const x = numberOf(n), m = used.has(x) ? fresh() : x; used.add(m); return m; };
  const target = own(name), others = shuffle(PEOPLE.filter((x) => x !== name), r).slice(0, 2).map((n) => { const who = bank ? pick(['Port office', 'Insurance', 'Tax office', 'Fuel company'], r) : n; return { name: who, number: own(who) }; });
  if (bank && others[0].name === others[1].name) others[1].name = 'Print shop';
  const list = shuffle([{ name, number: target }, ...others], r), real = !bank && ev ? spokenBy(ev) : undefined, facts = real ? real.map((text, i) => ({ text, fact: i })) : (bank ? BANK : FACTS).map(([, t], i) => ({ text: pick(t, r), fact: i })), talk = shuffle(bank ? BUSY : TALK, r).slice(0, [3, 4, 6][level]).map((text) => ({ text }));
  // Something small comes first, so nobody has to catch a fact in the first second.
  if (real && !real.length) return { list, right: list.findIndex((x) => x.name === name), said: [], heads: [], bank };
  const said: Said[] = [talk[0], ...(real ? weave(facts, talk.slice(1), r) : shuffle([...facts, ...talk.slice(1)], r))];
  return { list, right: list.findIndex((x) => x.name === name), ...(level > 0 ? { note: fresh(level === 2 ? target : undefined) } : {}), said, heads: real ? real.map((_, i) => `Answer ${i + 1}`) : (bank ? BANK : FACTS).map(([k]) => k), bank };
}
/** The words of the person, sentence by sentence. A question belongs to what was said before it. Nothing when nobody picks up. */
export const spokenBy = (ev: Evidence): string[] => (ev.says && !ev.says.includes('"') ? [] : (ev.lines.at(-1)?.what ?? '').match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()).filter((x) => x && !/^"?Thank you for asking/.test(x)).reduce<string[]>((all, x) => { if (all.length && (x.endsWith('?') || /^[^.!]*\?$/.test(all[all.length - 1]))) all[all.length - 1] += ` ${x}`; else all.push(x); return all; }, []).slice(0, 4) ?? []);
/** What the person really says keeps its order. Small talk falls between. */
function weave(facts: Said[], talk: Said[], r: () => number): Said[] { const out = [...facts]; for (const t of talk) out.splice(Math.floor(r() * (out.length + 1)), 0, t); return out; }
export const phoneSkill = (wrong: number, misdialed: number, trap: boolean, again: number) => clamp(1 - wrong * 0.12 - misdialed * 0.06 - (trap ? 0.25 : 0) - Math.min(0.2, Math.max(0, again - 1) * 0.04), 0.2);
/** Three ways to reach somebody, each with its own way to listen. */
export const FACES = ['keypad', 'switchboard', 'cards'] as const;

const nameOf = (job: ToolJob, bank: boolean) => { if (bank) return 'The bank'; const team = /the (night shift|sales team)/i.exec(job.move.label)?.[1]; if (team) return team[0].toUpperCase() + team.slice(1); const m = /(?:ring|call) (?:the (?:real )?)?([A-Z][a-z]+)/i.exec(job.move.label)?.[1], first = firstName(job); return /laptop|system|server|[a-z]-\u2060?\d|^the /i.test(first) || !first ? (m && /^[A-Z]/.test(m) ? m : 'Night shift') : m && /^[A-Z]/.test(m) && m !== first ? m : first; };
export const phone: Tool = {
  id: 'phone', name: 'Phone', what: 'Calls a real person on the number you already have, and listens.', side: 'defender', icon: 'M5 3h3l1.5 4-2 1.5a10 10 0 0 0 4 4l1.5-2 4 1.5v3c0 1-1 2-2 2C8.5 17 3 11.5 3 5c0-1 1-2 2-2z',
  fits: covers(['call-person', 'recall-money'], /^(call|ring|recall):/),
  open(job, stage, done) {
    const bank = job.move.family === 'recall-money' || /^recall/.test(job.move.id), name = nameOf(job, bank), ev = bank ? undefined : job.evidence, letters = !ev || /^ring/.test(job.move.id), p = call(job.seed, LEVELS[job.level], name, bank, ev), all = p.heads.length, target = p.list[p.right], face = FACES[turn('phone', job.seed, 3)], who = bank ? 'the bank' : name;
    const b = bench(job, stage, done, `phone b-${face}`, { keypad: `Call ${who}. Dial the number from your own phone list.`, switchboard: `Call ${who}. Plug the cord into the socket with the number from your own list.`, cards: `Call ${who}. Turn the wheel to the right card, then press Call.` }[face]); let misdialed = 0, trap = false, wrong = 0, again = 0;
    const note = letters && p.note ? h('p', { class: 'p-note' }, 'From the message: ', h('strong', {}, p.note)) : null, rows = p.list.map((x) => h('p', {}, h('span', {}, x.name), h('strong', {}, x.number))), list = h('div', { class: 'p-list k-paper' }, h('b', {}, 'Your phone list'), ...rows);
    let desk: HTMLElement, answered = false;
    const reach = (number: string, at: Element, again: () => void) => {
      if (answered || b.over) return; if (number === target.number) { answered = true; b.progress(); b.say(`Ringing. ${bank ? 'The bank' : name} picks up.`); b.after(job.calm ? 200 : 700, talk); return; }
      shake(b, at); job.sound.bad(); if (letters && number === p.note) { trap = true; b.say('That number came with the message, so it may lead to whoever wrote it. Use your own list.'); } else { misdialed++; b.say(`That is not ${who}. Read the list once more.`); } b.after(500, again);
    };
    if (face === 'keypad') {
      let dialed = ''; const screen = h('output', { class: 'p-screen k-screen', 'aria-label': 'Number' }), typed = () => { screen.textContent = dialed.padEnd(3, '\u2013').split('').join(' '); };
      const press = (d: string) => { if (b.over || answered || (dialed.length > 2 && d !== '<')) return; job.sound.tap(); dialed = d === '<' ? dialed.slice(0, -1) : dialed + d; typed(); if (dialed.length === 3) reach(dialed, desk, () => { dialed = ''; typed(); }); };
      desk = h('div', { class: 'p-dial' }, h('div', { class: 'p-side' }, list, note), h('div', { class: 'p-pad' }, screen, h('div', { class: 'p-keys' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '<', '0'].map((d) => h('button', { class: 'k-key', 'aria-label': d === '<' ? 'Delete' : d, onclick: () => press(d) }, d === '<' ? icon('back') : d)))));
      b.on(b.root, 'keydown', (e: KeyboardEvent) => { if (!desk.isConnected) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') { e.preventDefault(); press('<'); } }); typed();
    } else if (face === 'switchboard') {
      const r = dice(job.seed ^ 55), numbers = [...p.list.map((x) => x.number), ...(letters && p.note ? [p.note] : [])]; while (numbers.length < 9) { const n = String(200 + Math.floor(r() * 800)); if (!numbers.includes(n)) numbers.push(n); }
      const order = shuffle(numbers, r), jacks = order.map((n) => h('button', { class: 'p-jack', 'aria-label': `Socket ${n}`, onclick: () => plug(n) }, h('i'), n)), cord = h('div', { class: 'p-cord', 'aria-hidden': 'true' }, h('i')), board = h('div', { class: 'p-jacks' }, ...jacks);
      const plug = (n: string) => { if (answered || b.over) return; const i = order.indexOf(n); job.sound.tap(); jacks[i].classList.add('in'); reach(n, jacks[i], () => jacks[i].classList.remove('in')); };
      desk = h('div', { class: 'p-dial' }, h('div', { class: 'p-side' }, list, note, cord), board);
      const over = (x: number, y: number) => jacks.findIndex((el) => { const q = el.getBoundingClientRect(); return x > q.left - 4 && x < q.right + 4 && y > q.top - 4 && y < q.bottom + 4; });
      drag(b, cord, { move(q) { cord.style.transform = `translate(${q.dx}px, ${q.dy}px)`; const i = over(q.x, q.y); jacks.forEach((x, k) => x.classList.toggle('near', k === i)); }, up(q) { cord.style.transform = ''; jacks.forEach((x) => x.classList.remove('near')); const i = q.moved ? over(q.x, q.y) : -1; if (i >= 0) plug(order[i]); } });
      b.on(board, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key], i = jacks.indexOf(document.activeElement as HTMLButtonElement); if (d && i >= 0) { e.preventDefault(); jacks[clamp(i + d, 0, jacks.length - 1)].focus(); } });
    } else {
      // A wheel of cards. One of them may be the note that came with the message, and it looks like a note.
      const r = dice(job.seed ^ 56), more = shuffle(PEOPLE.filter((x) => !p.list.some((y) => y.name === x)), r).slice(0, 3).map((n) => { let num = ''; do num = String(200 + Math.floor(r() * 800)); while (p.list.some((x) => x.number === num) || num === p.note); return { name: n, number: num, own: true }; });
      const cards = shuffle([...p.list.map((x) => ({ ...x, own: true })), ...more], r); if (letters && p.note) cards.splice(1 + Math.floor(r() * (cards.length - 1)), 0, { name: `${bank ? 'The bank' : name}?`, number: p.note, own: false });
      let on = (cards.findIndex((x) => x.number === target.number) + 2 + (job.seed % 3)) % cards.length, base = 0; const top = h('div', { class: 'p-roll', tabindex: '0', role: 'slider', 'aria-label': 'Card wheel', 'aria-valuemin': 1, 'aria-valuemax': cards.length });
      const face1 = (x: typeof cards[number], cls: string) => h('div', { class: `p-card k-paper ${cls}`, 'data-own': x.own }, h('b', {}, x.name), h('strong', {}, x.number), h('span', {}, x.own ? 'Your own list' : 'Came with the message')), show = () => { const n = cards.length; top.replaceChildren(face1(cards[(on + n - 1) % n], 'up'), face1(cards[on], 'mid'), face1(cards[(on + 1) % n], 'down')); top.setAttribute('aria-valuenow', String(on + 1)); top.setAttribute('aria-valuetext', `${cards[on].name}, ${cards[on].number}. ${cards[on].own ? 'Your own list' : 'Came with the message'}`); };
      const roll = (d: number) => { if (b.over || answered) return; on = (on + d + cards.length) % cards.length; job.sound.tap(); show(); }, ring = h('button', { class: 'k-key b-main', onclick: () => reach(cards[on].number, top, () => {}) }, 'Call');
      desk = h('div', { class: 'p-wheel' }, top, h('div', { class: 'k-row b-pair' }, h('button', { class: 'k-key', 'aria-label': 'Card before', onclick: () => roll(-1) }, 'Back'), h('button', { class: 'k-key', 'aria-label': 'Next card', onclick: () => roll(1) }, 'Next'), ring));
      drag(b, top, { down() { base = 0; }, move(q) { const n = Math.round(-q.dy / 46); if (n !== base) { roll(Math.sign(n - base)); base += Math.sign(n - base); } } }); b.on(top, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (Math.abs(e.deltaY) > 20) roll(Math.sign(e.deltaY)); });
      b.on(top, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); roll(d); } else if (e.key === 'Enter') { e.preventDefault(); reach(cards[on].number, top, () => {}); } }); show();
    }
    b.root.append(desk); if (face === 'cards') guide(b, desk, [50, 66], [50, 24]); else if (face === 'keypad') guide(b, list, [52, 20 + (p.right + 1) * 22], 'press'); else guide(b, desk, [18, 88], [72, 50]);
    b.help(() => (face === 'cards' ? { say: `Turn on until the card says ${bank ? 'The bank' : name} and "Your own list".`, ring: desk.querySelector('.p-roll') } : { say: `Find ${who} on your phone list. The number stands beside the name.`, ring: rows[p.right] }), () => ({ say: `The number of ${who} is ${target.number}.`, ring: face === 'switchboard' ? desk.querySelector(`[aria-label="Socket ${target.number}"]`) : face === 'keypad' ? rows[p.right] : desk.querySelector('.p-roll') }));
    desk.querySelector<HTMLElement>('button, [tabindex]')?.focus({ preventScroll: true });

    const talk = () => {
      if (ev && !p.said.length) { b.say('It rings and rings. Nobody picks up.'); b.end(b.grade(phoneSkill(0, misdialed, trap, 0)), told(ev, true), 1200); return; }
      const got = new Set<number>(), blanks = p.heads.map((k) => h('p', {}, h('span', {}, k), h('strong', {}, ''))), pad = h('div', { class: 'p-notes k-paper' }, ...blanks), ask = ev ? 'We saw something odd. What do you know about it?' : bank ? 'Can you still stop a payment?' : 'What do you know about your computer?';
      const start = `You ask: "${ask}" ${face === 'keypad' ? 'Catch' : 'Mark'} all that ${bank ? 'the bank' : name} knows. Talk about the call itself does not count.`; b.now(start);
      const hello = h('button', { class: 'k-key b-main p-hello', onclick: () => { hello.remove(); begin(); } }, 'Say hello'), air = h('div', { class: 'p-air', tabindex: '-1' }, hello);
      desk.replaceWith(air, pad); hello.focus({ preventScroll: true });
      const finish = () => { const k = b.grade(phoneSkill(wrong, misdialed, trap, again)); b.end(k, ev ? told(ev, k >= SURE) : trap ? 'You first dialed the number from the message. A call only proves something when you choose the number yourself.' : wrong ? 'You have the facts, and you broke in a few times. People who are interrupted tend to leave things out.' : bank ? 'You wrote down who decides and until when. With money on its way, the right desk and a case number save precious minutes.' : 'You let them talk and wrote down the facts. People at ease remember more than people who feel blamed.', 1000); };
      const note1 = (x: Said, el: HTMLButtonElement): boolean => {
        if (b.over || el.disabled) return false; if (x.fact === undefined) { wrong++; shake(b, el); job.sound.bad(); el.classList.add('fine'); el.disabled = true; b.say(`That was about the call itself. You asked: "${ask}"`); if (wrong >= 3) b.after(900, () => b.stuck()); return false; }
        got.add(x.fact); blanks[x.fact].querySelector('strong')!.textContent = x.text; blanks[x.fact].classList.add('on'); job.sound.tap(); b.progress(); if (got.size === all) finish(); return true;
      };
      const open = () => p.said.filter((x) => x.fact !== undefined && !got.has(x.fact)); let rings: (x: Said) => Element | null | undefined = () => hello;
      b.help(() => ({ say: `"Hold on" and "I can hear you" are about the call. Everything else counts. ${all - got.size} to go.`, ring: hello.isConnected ? hello : blanks.filter((_, i) => !got.has(i)) }), () => (hello.isConnected ? { say: 'Say hello, and they start to talk.', ring: hello } : { say: `Mark this one: "${open()[0].text}"`, ring: rings(open()[0]) }));
      const make = (x: Said, act: (el: HTMLButtonElement) => void) => { const el: HTMLButtonElement = h('button', { class: 'p-slip', onclick: () => act(el) }, x.text); return el; };
      let begin = () => {};
      if (face === 'keypad' && !job.calm) {
        // Words fall from the receiver, and whatever was missed is said again.
        interface Slip { el: HTMLButtonElement; y: number; said: Said } const slips: Slip[] = [], queue = [...p.said], speed = [28, 32, 36][LEVELS[job.level]]; let wait = 0, on = false, side = 0;
        const drop = (x: Slip) => { slips.splice(slips.indexOf(x), 1); const held = document.activeElement === x.el; x.el.remove(); if (held) (slips[0]?.el ?? air).focus({ preventScroll: true }); };
        const add = (s: Said) => { const x: Slip = { y: -50, said: s, el: make(s, (el) => { if (note1(s, el)) drop(x); }) }; if (side++ % 2) x.el.classList.add('p-right'); slips.push(x); air.append(x.el); if (!air.contains(document.activeElement) || document.activeElement === air) x.el.focus({ preventScroll: true }); };
        begin = () => { on = true; air.focus({ preventScroll: true }); }; rings = (x) => slips.find((s) => s.said === x)?.el;
        b.on(air, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: -1, ArrowUp: 1 }[e.key]; if (!d || !slips.length) return; e.preventDefault(); const at = slips.findIndex((x) => x.el === document.activeElement); slips[clamp(at + d, 0, slips.length - 1)].el.focus({ preventScroll: true }); });
        b.frames((dt) => {
          if (b.over || !on) return; const floor = air.clientHeight || 200; wait -= dt * speed; if (wait <= 0 && queue.length) { add(queue.shift()!); wait = 58; }
          for (const x of [...slips]) { x.y += dt * speed; x.el.style.transform = `translateY(${x.y}px)`; x.el.style.opacity = String(clamp((floor - x.y) / 40)); if (x.y > floor) { drop(x); if (x.said.fact !== undefined && !got.has(x.said.fact)) { again++; queue.push(x.said); } } }
        });
      } else if (face === 'cards') {
        // The call is on tape. One sentence at a time, back and forth as often as needed.
        let at = 0; const slips = p.said.map((x) => make(x, () => {})), reel = h('div', { class: 'p-reel', 'aria-live': 'polite' }), dots = h('p', { class: 'p-dots', 'aria-hidden': 'true' }, ...p.said.map(() => h('i')));
        const show = () => { reel.replaceChildren(slips[at]); [...dots.children].forEach((x, i) => { x.classList.toggle('on', i === at); x.classList.toggle('used', slips[i].disabled); }); }, go = (d: number) => { at = (at + d + slips.length) % slips.length; job.sound.tap(); show(); }, back = h('button', { class: 'k-key', onclick: () => go(-1) }, 'Back'), next = h('button', { class: 'k-key', onclick: () => go(1) }, 'Next'), write = h('button', { class: 'k-key b-main', onclick: () => { if (note1(p.said[at], slips[at])) { slips[at].disabled = true; if (got.size < all) b.after(250, () => go(1)); else show(); } } }, 'Write it down');
        slips.forEach((x) => { x.setAttribute('tabindex', '-1'); }); begin = () => { air.classList.add('tape'); air.append(reel, dots, h('div', { class: 'k-row b-pair' }, back, next, write)); show(); next.focus({ preventScroll: true }); }; rings = (x) => (p.said[at] === x ? write : p.said.indexOf(x) > at ? next : back);
        b.on(air, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && reel.isConnected) { e.preventDefault(); go(d); } });
      } else {
        // The whole talk is written out, line by line. The hand marks what counts.
        const slips = p.said.map((x) => make(x, (el) => { if (note1(x, el)) { el.disabled = true; el.classList.add('hit'); } })); begin = () => { air.classList.add('still'); air.focus({ preventScroll: true }); slips.forEach((x, i) => { b.after(job.calm ? 0 : i * 420, () => { air.append(x); if (i === 0) x.focus({ preventScroll: true }); }); }); }; rings = (x) => slips[p.said.indexOf(x)];
        b.on(air, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], live = slips.filter((x) => x.isConnected && !x.disabled), i = live.indexOf(document.activeElement as HTMLButtonElement); if (d && live.length) { e.preventDefault(); live[clamp(i + d, 0, live.length - 1)].focus(); } });
      }
    };
    return { stop: b.stop };
  },
};
