import { CASES, LESSONS } from '../content';
import { plainName } from '../content/names';
import { h } from './dom';
import { modal } from './modal';
import { loadTags } from './tags';

/** A helper that answers from the field guide. It looks things up, it does not make things up. */
interface Page { id: string; name: string; head: string; text: string; answer: string; learn?: string }
const COMMON = new Set('a an and are as at be but by can do does for from has have how i if in into is it its me my not of on or so that the their them then there they this to up was we what when where which who why will with you your explain mean means tell about work works happen happens'.split(' '));
/** Words people use, and the words the guide uses. */
const SAME: Record<string, string> = { ransomware: 'ransom locking files encrypted', ransom: 'ransomware', spread: 'moving laptop machine', hacker: 'attacker', hackers: 'attacker', virus: 'malware ransomware', '2fa': 'multi-factor login', mfa: 'multi-factor login', antivirus: 'endpoint detection', firewall: 'segmentation bridge', scam: 'phishing', scams: 'phishing', chatgpt: 'assistant', chatbot: 'assistant', ai: 'assistant ai', backup: 'backups', encrypt: 'encrypted ransomware', encryption: 'encrypted ransomware', deepfake: 'voice video fake', scada: 'control port', vpn: 'remote vpn', password: 'passwords login', updates: 'update', patch: 'patching update' };
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').split(/\s+/).flatMap((w) => [w, ...(SAME[w]?.split(' ') ?? [])]).filter((w) => w.length > 1 && !COMMON.has(w)).map((w) => w.replace(/(ing|ers|er|ed|es|s)$/, ''));

let book: Promise<{ page: Page; bag: Map<string, number>; size: number }[]> | undefined;
const load = () => (book ??= (async () => {
  const tags = await loadTags().catch(() => new Map<string, { id: string; name: string; what: string; why?: string; lesson?: string }>());
  const pages: Page[] = [
    ...LESSONS.map((l) => ({ id: l.id, name: plainName(l.id), head: `${plainName(l.id)} ${l.name} ${l.id}`, text: `${l.simple} ${l.how} ${l.signs} ${l.stops.join(' ')}`, answer: `${l.simple} ${l.kind === 'technique' && l.stops.length ? `What helps: ${l.stops[0].replace(/\.$/, '')}.` : l.kind === 'defense' && l.stops.length ? `It helps against: ${l.stops.slice(0, 2).map((s) => s.toLowerCase().replace(/\.$/, '')).join(', ')}.` : ''}`.trim(), learn: l.id })),
    ...CASES.map((c) => ({ id: c.id, name: `${c.name}, ${c.year}`, head: `${c.name} ${c.who} ${c.year} breach`, text: `${c.story.map((s) => s.what).join(' ')} ${c.damage} ${c.lesson}`, answer: `${c.damage} ${c.lesson}`, learn: c.id })),
    ...[...tags.values()].map((t) => ({ id: t.id, name: t.name, head: t.name, text: `${t.what} ${t.why ?? ''}`, answer: `${t.what} ${t.why ?? ''}`.trim(), learn: t.lesson })),
  ];
  return pages.map((page) => { const bag = new Map<string, number>(), body = words(page.text); for (const w of body) bag.set(w, (bag.get(w) ?? 0) + 1); for (const w of new Set(words(page.head))) bag.set(w, (bag.get(w) ?? 0) + 6); return { page, bag, size: 40 + body.length }; });
})());

export async function lookUp(question: string): Promise<Page[]> {
  const all = await load(), ask = [...new Set(words(question))]; if (!ask.length) return [];
  const rare = new Map(ask.map((w) => { const n = all.filter((d) => d.bag.has(w)).length; return [w, n ? Math.log(1 + (all.length - n + 0.5) / (n + 0.5)) : 0]; }));
  const scored = all.map((d) => ({ d, s: ask.reduce((sum, w) => { const f = d.bag.get(w) ?? 0; return sum + (rare.get(w) ?? 0) * (f * 2.2) / (f + 1.2 * (0.4 + 0.6 * d.size / 140)); }, 0) })).filter((q) => q.s > 2.4).sort((a, b) => b.s - a.s);
  return scored.filter((q) => q.s > scored[0].s * 0.55).slice(0, 3).map((q) => q.d.page);
}

export interface Now { /** What the game would advise at this moment, if hints are allowed. */ advice?: string; /** Questions that fit what is on screen. */ ideas: string[] }
export function openAsk(now: Now, learn: (id: string) => void) {
  const out = h('div', { class: 'answers', 'aria-live': 'polite' }), input = h('input', { type: 'text', maxlength: 160, placeholder: 'For example: how does ransomware spread?', 'aria-label': 'Your question', autocomplete: 'off' });
  const answer = async (q: string) => {
    const text = q.trim(); if (!text) return; input.value = text;
    const lost = /what (should|do|can) i do|what now|help me|stuck|next move|hint/i.test(text), hits = lost && now.advice ? [] : await lookUp(text);
    out.replaceChildren(h('p', { class: 'q' }, text), ...(lost && now.advice ? [h('div', { class: 'k' }, h('p', {}, now.advice))] : hits.length ? hits.map((p, i) => h('div', { class: 'k' }, h('b', {}, p.name), i === 0 && h('p', {}, p.answer), p.learn && h('button', { class: 'link', onclick: () => learn(p.learn!) }, i === 0 ? 'Read the whole page' : 'Read this too')))
      : [h('div', { class: 'k' }, h('p', {}, 'The field guide has nothing on that. Try one plain word, such as backups, password or phishing.'))]));
  };
  const form = h('form', { onsubmit: (e: Event) => { e.preventDefault(); void answer(input.value); } }, input, h('button', { class: 'primary' }, 'Ask'));
  modal('ask', 'Ask the night desk', [h('p', {}, 'Ask anything about the city, an attack or a defense. The answers are looked up in the field guide on your own device, so nothing you type is sent anywhere.'), form, h('div', { class: 'ideas' }, ...now.ideas.map((q) => h('button', { class: 'k-idea', onclick: () => void answer(q) }, q))), out]);
  input.focus();
}
