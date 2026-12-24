import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Habits } from '../types';
import { family, kindOf } from './match';
import { habitsOf, personOf, portrait } from './people';
import { bench, cap, clamp, hint, holdButton, rank, stopper, svg, type Open } from './shared';

/** Copy somebody's hand: a real earlier letter lies in a drawer. Lift it, remember how it looks, and repaint your own until nothing differs. */

export interface Trait { id: 'seal' | 'name' | 'date' | 'hello' | 'ask' | 'bye'; label: string; ways: string[]; real: number; mine: number }
const NEAR = (name: string) => { const i = Math.max(1, name.length - 4), a = name.slice(0, i) + name[i] + name.slice(i), b = name.length > 6 ? name.slice(0, i) + name.slice(i + 1) : `${name}s`; return [name, a, b]; };
const ASK: Record<string, string> = { none: 'No hurry at all.', today: 'Today, please.', hour: 'Within the hour, please.' };

/** People whose hand is known from the case file. Margot writes short and signs with one letter. */
const HANDS: Record<string, Partial<Record<Trait['id'], number>>> = { Margot: { seal: 0, date: 2, hello: 2, bye: 0 } };
/** Teams have no first name: a letter to the night shift says so. */
export const callName = (name: string) => (/^The person/.test(name) ? 'colleague' : name.startsWith('The ') ? name.slice(4) : name.split(' ')[0]);
export type Style = 'letter' | 'chat';
export function makeCopy(seed: number, level: 0 | 1 | 2, q: Habits, sender: string, style: Style = 'letter'): Trait[] {
  const r = dice(seed), first = callName(q.name), team = /^The /.test(sender), us = sender.replace(/^The /, 'the '), short = sender.split(' ')[0], raw: [Trait['id'], string, string[]][] = [
    ['seal', style === 'chat' ? 'Picture' : 'Seal', ['wave', 'ring', 'star']], ['name', 'Name on top', NEAR(sender)], style === 'chat' ? ['date', 'Time', ['14:05', '2:05 pm', '14.05 h']] : ['date', 'Date', ['3 May', 'May 3rd', '03/05']], ['hello', 'Greeting', [`Hi ${first},`, `Dear ${first},`, `${cap(first)},`]],
    ['ask', 'Request', [ASK[q.hurry] ?? ASK.today, ...Object.values(ASK).filter((t) => t !== ASK[q.hurry]).slice(0, 1), 'NOW, or else!']], ['bye', 'Goodbye', team ? [sender, `Best, ${us}`, `Yours, ${us}`] : style === 'chat' ? [short.length < 4 ? 'Thx' : `${short[0]}.`, 'Thanks!', `Thank you, ${short}`] : [short.length < 4 ? sender : `${short[0]}.`, `Best, ${short}`, `Yours, ${sender}`]]];
  // How this sender writes belongs to the sender, so it is the same in every letter.
  const known = HANDS[short] ?? {}, own = [...sender].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0, traits = raw.map(([id, label, ways], i): Trait => ({ id, label, ways, real: known[id] ?? (id === 'name' || id === 'ask' ? 0 : Math.floor(own / 3 ** i) % 3), mine: 0 })), wrong = new Set(shuffle(traits.map((_, i) => i), r).slice(0, [3, 4, 5][level]));
  traits.forEach((t, i) => { t.mine = wrong.has(i) ? (t.real + 1 + Math.floor(r() * 2)) % 3 : t.real; }); return traits;
}
export const same = (t: Trait) => t.mine === t.real;
export const copySkill = (t: Trait[]) => { const n = t.filter((x) => !same(x)).length; return clamp([1, 0.7, 0.42, 0.22, 0.12, 0.06, 0.03][n] ?? 0); };

const seal = (kind: string) => svg('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true', class: 'r-seal' }, svg('circle', { cx: 20, cy: 20, r: 18, fill: '#a3301a' }), svg('path', { fill: 'none', stroke: '#f1e6cf', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', d: kind === 'wave' ? 'M9 17q5.500-6 11 0t11 0M9 25q5.500-6 11 0t11 0' : kind === 'ring' ? 'M20 10a10 10 0 1 0 .1 0M20 17v6M17 20h6' : 'M20 9l3.300 7 7.700 1-5.600 5.300 1.400 7.700-6.800-3.700-6.800 3.700 1.400-7.700L9 17l7.700-1z' }));
const face = (t: Trait, way: number) => (t.id === 'seal' ? seal(t.ways[way]) : t.ways[way]);

/** Only a name can sign a letter. People who trust "anyone with a ticket number" get one from the front desk. */
export const senderOf = (t: string) => { const n = t.split(/,| in | who | whose | she | across /)[0]; return /^(the |[A-Z])/.test(n) ? cap(n) : 'The front desk'; };
export const openCopy = (style: Style): Open => (job, stage, done) => {
  const demand = kindOf(job.move) === 'demand', message = family(job.move) === 'write-message', q = habitsOf(job), who = personOf(job), sender = demand ? 'The law firm' : message && job.view.scenario?.id === 'familiar-face' ? 'Margot Lindgren'   : senderOf(q.trusts), level = rank(job.level), t = makeCopy(job.seed, level, q, sender, style), side = level === 0;
  const b = bench('copy', job, stage, done, `${side ? 'Compare your copy with the real one.' : `Hold the button to see the real ${style === 'chat' ? 'message' : 'letter'}.`} Press each part that differs until all 6 match. Then send.`), { life } = b; let copies = [99, 3, 2][level], busy = false;
  const real = h('div', { class: `r-sheet2 real ${style}`, 'aria-label': `Real letter: ${t.map((x) => `${x.label} ${x.ways[x.real]}`).join(', ')}` }, ...t.map((x) => h('div', { class: `t-${x.id}` }, face(x, x.real))), h('i', { class: 'ink' })), portraitOf = portrait(who), bubble = h('p', { class: 'r-bubble' });
  const parts = t.map((x) => { const el = h('button', { class: `t-${x.id}`, type: 'button', onclick: () => { if (busy || life.over) return; x.mine = (x.mine + 1) % 3; delete el.dataset.fit; job.sound.tap(); paint(); if (same(x)) b.progress(); } }), paint = () => { el.replaceChildren(face(x, x.mine)); el.setAttribute('aria-label', `${x.label}: ${x.ways[x.mine]}. Press to change.`); }; paint(); return { x, el }; }), mine = h('div', { class: `r-sheet2 mine ${style}` }, ...parts.map((p) => p.el), h('i', { class: 'ink' }));
  const tries = () => (b.guided ? 'Try it' : `Try (${copies})`), lift = holdButton(life, 'Hold to lift', (v) => { b.root.toggleAttribute('data-lift', v); }), test = h('button', { class: 'k-key', type: 'button', onclick: () => { if (copies < 1) return; copies--; test.textContent = tries(); read(() => { busy = false; test.disabled = copies < 1; send.disabled = lift.disabled = false; (parts.find((p) => p.el.dataset.fit === 'no')?.el ?? send).focus({ preventScroll: true }); }); } }, tries()), send = h('button', { class: 'k-key r-go', type: 'button', onclick: () => read((bad) => { const s = copySkill(t); b.end(s, bad ? `${bad.x.label === 'Name on top' ? 'One letter in the name' : bad.x.label === 'Request' ? 'The way of asking' : `The ${bad.x.label.toLowerCase()}`} was wrong, and small breaks in how somebody always writes are what give a fake away.` : demand ? 'It reads like a serious letter, but paying it never proves that the stolen files were really deleted.' : 'It looks just like the real thing, and that is why an unusual request needs a call to a number you already know.', 1500); }) }, 'Send');
  /** Readers do not list every mistake. They stop at the first thing that feels wrong. */
  const read = (then: (bad?: (typeof parts)[number]) => void) => { if (busy) return; busy = true; test.disabled = send.disabled = lift.disabled = true; const at = parts.findIndex((p) => !same(p.x)), stop = at < 0 ? parts.length : at + 1, beat = job.calm ? 300 : 430; for (let i = 0; i < stop; i++) life.later(120 + i * beat, () => { const p = parts[i]; parts.forEach((o) => o.el.removeAttribute('data-read')); p.el.setAttribute('data-read', ''); portraitOf.mood(same(p.x) ? 0.1 : 0.9, 1 + i * 0.4); p.el.dataset.fit = same(p.x) ? 'yes' : 'no'; job.sound.tap(); }); life.later(120 + stop * beat, () => { parts.forEach((o) => o.el.removeAttribute('data-read')); const bad = at < 0 ? undefined : parts[at]; bubble.textContent = bad ? 'They never write it like that.' : 'Yes, that is them.'; b.say(bad ? `${who} stops at the ${bad.x.label.toLowerCase()}. They would call and check.` : `${who} would act on this without a second look.`); if (bad) job.sound.bad(); else job.sound.good(); then(bad); }); };
  const off = () => parts.filter((p) => !same(p.x)); b.assist(() => { if (!off().length) { b.say('Everything matches. Send it.'); hint(send); return; } b.say(`${off().length === 1 ? 'One part differs' : `${off().length} parts differ`}. One of the two that glow is wrong.`); hint(off()[0].el, parts.find((p) => same(p.x))?.el); }, () => { const p = off()[0]; if (!p) { hint(send); return; } b.say(`The ${p.x.label.toLowerCase()} ${p.x.id === 'seal' ? 'does not match. Press it until it does' : `should read: ${p.x.ways[p.x.real]}`}.`); hint(p.el); });
  b.root.toggleAttribute('data-side', side); b.root.append(h('div', { class: 'r-work' }, h('figure', {}, h('figcaption', {}, side ? 'The real one' : demand ? 'A serious letter' : `Really from ${sender}`), real), h('figure', {}, h('figcaption', {}, 'Your copy'), mine)), h('div', { class: 'r-foot' }, portraitOf.el, bubble, !side && lift, test, send)); portraitOf.mood(0.1); (side ? parts[0].el : lift).focus({ preventScroll: true });
  return stopper(b);
};
