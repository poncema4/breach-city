import { CASES, LESSONS } from '../content';
import { plainName } from '../content/names';
import { h } from './dom';
import { modal } from './modal';
import type { Tag } from '../content/tags';
import { loadRecent } from './guide';
import { loadTags } from './tags';
import { gameAnswer, type Door } from './ask-game';
import { termFor } from './ask-words';

interface Tool { id: string; name: string; what: string }

/** A helper that answers from the field guide. It looks things up, it does not make things up, and it says so when it is not sure. */
export interface Page { id: string; name: string; /** Other words people use for it. */ also?: string; text: string; /** Shown when no single sentence fits better. */ answer: string; learn?: string; /** Takes the reader somewhere in the game. */ go?: [Door, string]; what: 'tool' | 'button' | 'lesson' | 'breach' | 'word' }
export interface Found { page: Page; answer: string; sure: boolean }

const COMMON = new Set('a an and are as at be been but by can could did do does for from get give had has have he help how i if in into is it its just know like make me mean means more much my need no not of on one or our out please say she should show so some tell than that the their them then there they thing things this to too up us use used using was way we were what when where which who why will with work works would you your explain happen happened happens really about still safe good bad important matter'.split(' '));
/** Words people use, and the words the guide uses. */
const SAME: Record<string, string> = { hacker: 'attacker', hackers: 'attacker', hack: 'attacker', virus: 'malware ransomware', '2fa': 'multi-factor proof', mfa: 'multi-factor proof', sms: 'phishing-resistant code phone', text: 'code phone', antivirus: 'endpoint', firewall: 'segmentation bridge', scam: 'phishing', scams: 'phishing', chatgpt: 'assistant', chatbot: 'assistant', ai: 'assistant', backup: 'backups', encrypt: 'ransom locking', encrypted: 'ransom locking', ransomware: 'ransom locking', deepfake: 'deepfakes voice', scada: 'control port', card: 'payment', cards: 'payment', credit: 'payment', updates: 'update', patch: 'patching', spread: 'moving', music: 'sound', volume: 'sound', mute: 'sound', graphics: 'detail', slow: 'detail', save: 'continue', score: 'grade', points: 'points' };
const stem = (w: string) => w.replace(/(ings?|ers?|ed|es|s)$/, '') || w;
const words = (s: string, wide = false) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !COMMON.has(w)).flatMap((w) => (wide && SAME[w] ? [w, ...SAME[w].split(' ')] : [w])).map(stem);

/** The buttons of the game itself, which no lesson explains. */
const BUTTONS: Page[] = ([
  ['Map', 'overview whole city zoom out', 'The Map button at the top hides all panels and shows the whole city. Press a building to go there, or press the button again to come back.'],
  ['Lay low', 'wait waiting do nothing hide', 'Lay low lets time pass while you do nothing. Suspicion slowly fades, but the clock keeps running and the attack must be done before it is found.'],
  ['Do it the quick way', 'skip tool ordinary result', 'It does the job for you with an ordinary result. Doing it by hand can be cleaner and quieter, or clumsier.'],
  ['Let time run', 'pause speed play fast 1x 3x', 'Time stands still while you think as the defender. Let it run with the play button, 3x is faster, and the last button skips ahead until something happens.'],
  ['Points and defenses', 'budget buy shop spend', 'Before the day starts you spend points on defenses. You can give one back until you open the city.'],
  ['Continue your game', 'save saved resume later progress', 'Your game is saved in this browser after every move. The Continue button on the first screen takes you back to it.'],
  ['Your record', 'grades scores progress wins', 'Your record on the first screen shows your best grade for every story and side, and what you have read.'],
  ['Grades', 'grade best s a b c d win', 'Every finished game gets a grade from D to S. It counts how much was lost, how wisely you chose and how cleanly you worked with your tools. For an S you need clean hands and good choices from start to end.'],
  ['Settings', 'sound music volume mute detail slow lag graphics motion', 'The settings button at the top right holds the music and effects volume, the picture detail for slower devices, and calmer motion.'],
  ['Step inside', 'enter building rooms look', 'Press a building, then Step inside. The front opens and you can press the things in the rooms to see what they are.'],
  ['Quiet, Noticeable and Loud', 'noise noticed suspicion meter caught bar', 'Every move of an attacker says how easily it is noticed. Loud moves fill the bar at the top, and when it is full you are caught. Clean work with a tool is quieter.'],
  ['The amber dot on a tool', 'dot belt recommended glow glowing', 'On the guided level the amber dot marks the tool a colleague would pick up now. Buildings where the tool in your hand works start to glow.'],
  ['Sign-in codes by text message', 'sms mfa 2fa two factor proof code phone safe', 'A code by text message is much better than a password alone. It can still be tricked out of you on a fake page, or caught by somebody who takes over your phone number. A physical key or a passkey does not have that weakness.', 'phishing-resistant'],
] as [string, string, string, string?][]).map(([name, also, answer, learn]) => ({ id: `button:${name}`, name, also, text: answer, answer, learn, what: 'button' as const }));

interface Entry { page: Page; name: Set<string>; bag: Map<string, number>; size: number }
let book: Promise<Entry[]> | undefined;
const TOOLS = import.meta.glob<{ RED_TOOLS?: { id: string; name: string; what: string }[]; BLUE_TOOLS?: { id: string; name: string; what: string }[] }>('../tools/{red,blue}/index.ts');
const load = () => (book ??= (async () => {
  const [tags, recent, ...sets] = await Promise.all([loadTags().catch(() => new Map<string, Tag>()), loadRecent(), ...Object.values(TOOLS).map((t) => t().catch(() => ({})))]);
  const breach = (c: { id: string; name: string; who: string; year: number; story: { what: string }[]; damage: string; lesson: string }): Page => ({ id: c.id, name: `${c.name}, ${c.year}`, also: c.who, text: `${c.damage} ${c.story.map((s) => s.what).join(' ')} ${c.lesson}`, answer: `${c.damage} ${c.lesson}`, learn: c.id, what: 'breach' });
  const pages: Page[] = [
    ...BUTTONS,
    ...(sets as { RED_TOOLS?: Tool[]; BLUE_TOOLS?: Tool[] }[]).flatMap((m) => [...(m.RED_TOOLS ?? []).map((t) => [t, 'attacker'] as const), ...(m.BLUE_TOOLS ?? []).map((t) => [t, 'defender'] as const)]).map(([t, side]): Page => ({ id: `tool:${t.id}`, name: t.name, also: `tool ${side}`, text: t.what, answer: `${t.what} It is one of the ${side}'s tools. Pick it up from the belt, point it at a glowing building, and do the job by hand. The line at the top of the workbench tells you what to do.`, what: 'tool' })),
    ...LESSONS.map((l): Page => ({ id: l.id, name: plainName(l.id), also: `${l.name} ${l.id}`, text: `${l.simple} ${l.how} ${l.signs} ${l.stops.join('. ')}`, answer: `${l.simple} ${(l.how.match(/[^.!?]+[.!?]+/g) ?? [l.how]).slice(0, 2).join('').trim()} ${l.kind === 'technique' && l.stops.length ? `What helps: ${l.stops[0].replace(/\.$/, '')}.` : ''}`.trim(), learn: l.id, what: 'lesson' })),
    ...CASES.map(breach), ...recent.map(breach),
    ...[...tags.values()].map((t): Page => ({ id: t.id, name: t.name, text: `${t.what} ${t.why ?? ''}`, answer: `${t.what} ${t.why ?? ''}`.trim(), learn: t.lesson, what: 'word' })),
  ];
  return pages.map((page) => { const bag = new Map<string, number>(), body = words(page.text); for (const w of body) bag.set(w, (bag.get(w) ?? 0) + 1); for (const w of words(page.also ?? '')) bag.set(w, (bag.get(w) ?? 0) + 2); const name = new Set(words(page.name)); for (const w of name) bag.set(w, (bag.get(w) ?? 0) + 3); return { page, name, bag, size: 30 + body.length }; });
})());

/** The one or two sentences of a page that fit the question best. */
function fitting(page: Page, ask: Map<string, number>): string | undefined {
  const parts = page.text.match(/[^.!?]+[.!?]+/g) ?? []; if (parts.length < 4) return;
  const whole = [...ask.values()].reduce((a, b) => a + b, 0), rated = parts.map((p, k) => { const w = new Set(words(p)); let s = 0; for (const [q, v] of ask) if (w.has(q)) s += v; return { p: p.trim(), k, met: s, s: s / Math.sqrt(6 + w.size) }; }).filter((x) => x.met >= whole * 0.6).sort((a, b) => b.s - a.s).slice(0, 2);
  return rated.length ? rated.sort((a, b) => a.k - b.k).map((x) => x.p).join(' ') : undefined;
}

/** A page's own answer, or what it says about the part of the question that is not already in its title. */
const answerOf = (page: Page, rest: Map<string, number>): string => { const fit = (page.what === 'breach' || page.what === 'lesson') && rest.size ? fitting(page, rest) : undefined; return !fit ? page.answer : page.what === 'lesson' ? (page.answer.includes(fit) ? page.answer : `${page.answer.split(/(?<=[.!?])\s/)[0]} ${fit}`) : fit; };

/** A word nobody wrote in the guide is often a typing mistake: take the nearest one that exists. */
const near = (a: string, b: string, most: number): boolean => { if (Math.abs(a.length - b.length) > most) return false; let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length] <= most; };
const COMMONLY: Record<string, string> = { fishing: 'phishing', ransomwear: 'ransomware', ransonware: 'ransomware', pishing: 'phishing', malwear: 'malware', passwort: 'password', pasword: 'password' };

export async function lookUp(typed: string): Promise<Found[]> {
  const term = termFor(typed.replace(/[A-Za-z]+/g, (w) => COMMONLY[w.toLowerCase()] ?? w)) ?? termFor(typed);
  if (term) { const more = (await search(`what is ${term.names[0]}`)).find((f) => f.page.learn && f.page.what !== 'breach'), name = term.names[0].replace(/^./, (c) => c.toUpperCase()).replace(/^(Vpn|Soc|Ddos|Ip)\b/, (c) => c.toUpperCase().replace('DDOS', 'DDoS')); return [{ page: { id: `term:${term.names[0]}`, name, text: term.answer, answer: term.answer, learn: more?.page.learn, what: 'word' }, answer: term.answer, sure: true }]; }
  const game = gameAnswer(typed); if (game) return [{ page: { id: `game:${game.id}`, name: game.name, text: game.answer, answer: game.answer, go: game.go, what: 'button' }, answer: game.answer, sure: true }];
  return search(typed);
}

async function search(typed: string): Promise<Found[]> {
  const book0 = await load(), known = new Set(book0.flatMap((d) => [...d.bag.keys()])), asked = typed.replace(/[A-Za-z0-9-]+/g, (w) => { const l = w.toLowerCase(); if (COMMONLY[l]) return COMMONLY[l]; const s = stem(l); if (l.length < 5 || COMMON.has(l) || SAME[l] || known.has(s) || known.has(l)) return w; return [...known].find((k) => k[0] === s[0] && k.length > 3 && near(s, k, s.length > 7 ? 2 : 1)) ?? w; });
  const question = asked.replace(/\b(get|earn|reach|win) an? [sabcd]\b/i, 'grade best'), named = new Set(words((question.match(/(?<=\s)[A-Z][a-z]{3,}/g) ?? []).join(' '))); // a name in the question says most about what it is about
  const all = await load(), own = [...new Set(words(question))], wide = [...new Set(words(question, true))]; if (!own.length) return [];
  const rare = new Map(wide.map((w) => { const n = all.filter((d) => d.bag.has(w)).length; return [w, n ? Math.log(1 + all.length / n) : Math.log(1 + all.length)]; })), value = (w: string) => (rare.get(w) ?? 0) * (own.includes(w) ? 1 : 0.6) * (named.has(w) ? 2.5 : 1);
  const whole = own.reduce((s, w) => s + value(w), 0), scored = all.map((d) => {
    let s = 0, met = 0; for (const w of wide) { const f = d.bag.get(w) ?? 0; if (!f) continue; s += value(w) * (f * 2) / (f + 1 + d.size / 160); met += own.includes(w) ? value(w) : value(w) * 0.8; }
    const hits = [...d.name].filter((w) => wide.includes(w)), full = d.name.size ? hits.length / d.name.size : 0; s += hits.reduce((x, w) => x + value(w), 0) * (0.6 + full * 1.6);
    if (d.page.what === 'tool' && !/tool|how|use/i.test(question)) s *= 0.8; if (d.page.what === 'word') s *= 0.85; return { d, s, met: Math.min(1, met / whole) };
  }).filter((q) => q.s > 0).sort((a, b) => b.s - a.s); if (!scored.length || scored[0].met < 0.34) return [];
  const best = scored[0], same = new Set<string>(); return scored.filter((q) => q.s > best.s * 0.5 && !same.has(q.d.page.learn ?? q.d.page.id) && same.add(q.d.page.learn ?? q.d.page.id)).slice(0, 3)
    .map((q) => ({ page: q.d.page, sure: q.met >= 0.6, answer: answerOf(q.d.page, new Map(wide.filter((w) => !q.d.name.has(w) && !named.has(w)).map((w) => [w, value(w)]))) }));
}

/** The moves a question is about: those that share its words, or the first few. */
export function closest(list: { name: string; why: string }[], q: string): { name: string; why: string }[] {
  const ask = new Set(words(q, true)), rated = list.map((m) => ({ m, s: words(m.name).filter((w) => ask.has(w)).length })).sort((a, b) => b.s - a.s); return rated[0]?.s ? rated.filter((x) => x.s === rated[0].s).slice(0, 2).map((x) => x.m) : list.slice(0, 3);
}

export interface Now { /** What the game would advise at this moment, if hints are allowed. */ advice?: string; /** What cannot be done yet, and the reason. */ locked?: { name: string; why: string }[]; /** Questions that fit what is on screen. */ ideas: string[] }
export function openAsk(now: Now, learn: (id: string) => void, enter: (door: Door, about?: string) => void) {
  const out = h('div', { class: 'answers', 'aria-live': 'polite' }), input = h('input', { type: 'text', maxlength: 160, placeholder: 'For example: how do I play?', 'aria-label': 'Your question', autocomplete: 'off' });
  const answer = async (q: string) => {
    const text = q.trim(); if (!text) return; input.value = text;
    const barred = /\b(why )?(can.?t|cannot|can not|couldn.?t|unable|not able|won.?t|locked|greyed|not possible|not allowed)\b/i.test(text) && /\b(i|me|my|we|move|button|it)\b/i.test(text) ? closest(now.locked ?? [], text) : [];
    if (barred.length) { out.replaceChildren(h('p', { class: 'q' }, text), h('div', { class: 'k' }, h('p', {}, barred.length > 1 ? 'These things are not possible yet, and this is why.' : 'Not yet, and this is why.')), ...barred.map((m) => h('div', { class: 'k' }, h('b', {}, m.name), h('p', {}, m.why)))); return; }
    const lost = /what (should|do|can) i do( now| next)?\W*$|what now|help me|stuck|next move|hint/i.test(text), slow = window.setTimeout(() => out.replaceChildren(h('p', { class: 'q' }, text), h('div', { class: 'k' }, h('p', {}, 'Looking it up...'))), 200), hits = await (lost && now.advice ? Promise.resolve([]) : lookUp(text)).finally(() => clearTimeout(slow)), top = hits[0];
    out.replaceChildren(h('p', { class: 'q' }, text), ...(lost && now.advice ? [h('div', { class: 'k' }, h('p', {}, now.advice))] : !top ? [h('div', { class: 'k' }, h('p', {}, 'I have nothing on that. I know this game, computer attacks, defenses and real breaches. Try one plain word, such as backups, password or phishing.'), h('button', { class: 'link', onclick: () => enter('howto') }, 'Show me how to play'))]
      : ([!top.sure && h('div', { class: 'k' }, h('p', {}, 'I am not sure I have an answer to that. These pages come closest.')), ...hits.map((f, i) => h('div', { class: 'k' }, h('b', {}, f.page.name), (i === 0 && top.sure) && h('p', {}, f.answer), f.page.go && h('button', { class: 'link', onclick: () => enter(f.page.go![0], f.page.id) }, f.page.go[1]), f.page.learn && h('button', { class: 'link', onclick: () => learn(f.page.learn!) }, i === 0 && top.sure ? 'Read the whole page' : 'Read this')))] as (HTMLElement | false)[]).filter((x) => x !== false)));
  };
  /** The answer, not the question, is what has to be in sight. */
  const reveal = (q: string) => answer(q).then(() => { if (document.activeElement === input && matchMedia('(pointer: coarse)').matches) input.blur(); out.scrollIntoView({ block: 'start' }); });
  const form = h('form', { onsubmit: (e: Event) => { e.preventDefault(); void reveal(input.value); } }, input, h('button', { class: 'primary' }, 'Ask'));
  modal('ask', 'Ask the night desk', [h('p', {}, 'Ask how to play, what a word means, or what happened in a real breach. The answers are looked up on your own device, so nothing you type is sent anywhere.'), form, h('div', { class: 'ideas' }, ...now.ideas.map((q) => h('button', { class: 'k-idea', onclick: () => void reveal(q) }, q))), out]);
  input.focus();
}
