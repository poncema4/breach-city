import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool } from '../types';
import { SURE, told } from './evidence';
import { bench, guide, clamp, covers, LEVELS, pick } from './parts';
import { isMail } from './reader';
import { STAFF } from './who';

/** The mail bench: a lens shows what is under each part of a letter. Parts that do not match the card get a pin. */

export interface Part { name: string; top: string; under: string; fits: boolean }
export interface Letter { sender: string; subject: string; card: [string, string][]; parts: Part[] }
const FIRMS: [string, string][] = [['Harbor Supply', 'harborsupply'], ['Blue Anchor', 'blueanchor'], ['Northway Tires', 'northwaytires'], ['Millbrook Paper', 'millbrook'], ['Cormorant Lines', 'cormorant'], ['Fairlead Tools', 'fairlead']];
const SUBJECTS = ['Invoice for this month', 'New delivery dates', 'Your order is ready', 'Changed opening hours', 'A document for you', 'Please confirm today'];
/** Small changes that eyes slide over. */
const twist = (d: string, r: () => number) => { const k = 2 + Math.floor(r() * (d.length - 4)); return pick([`${d.slice(0, k)}${d[k]}${d.slice(k)}`, `${d.slice(0, k)}${d.slice(k + 1)}`, `${d.slice(0, k)}-${d.slice(k)}`], r); };
export function letter(seed: number, level: 0 | 1 | 2): Letter {
  const r = dice(seed), [sender, d] = pick(FIRMS, r), site = `${d}.example`, bad = new Set(shuffle([0, 1, 2, 3], r).slice(0, [2, 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 3)][level]));
  const wrong = (i: number) => bad.has(i), fake = () => (level === 0 ? pick(['quick-mailbox.example', 'free-files.example', 'web-forms.example'], r) : level === 1 && r() < 0.4 ? `${d}-service.example` : `${twist(d, r)}.example`);
  const phone = `555 ${100 + Math.floor(r() * 800)}`, other = `555 ${900 + Math.floor(r() * 99)}`, doc = pick(['Invoice', 'Dates', 'Order'], r);
  return { sender, subject: pick(SUBJECTS, r), card: [['Site', site], ['Files', 'plain documents'], ['Phone', phone]], parts: [
    { name: 'From', top: `${sender}, office`, under: wrong(0) ? fake() : site, fits: !wrong(0) },
    { name: 'Button', top: 'Open your page', under: wrong(1) ? fake() : site, fits: !wrong(1) },
    { name: 'File', top: `${doc} ${10 + Math.floor(r() * 80)}`, under: wrong(2) ? pick(['a program', 'a locked folder', 'a document that starts a program'], r) : 'a plain document', fits: !wrong(2) },
    { name: 'Call us', top: 'Office, all day', under: wrong(3) ? other : phone, fits: !wrong(3) }] };
}
const KNOWN: Record<string, string> = { 'Halden Foods': 'haldenfoods.example', 'Brightwater Pallets': 'brightwater-pallets.example', 'Harbor Savings Bank': 'harborsavings.example', 'Customs office': 'portellery-customs.example' };
/** The letter the rules describe. Without one, each line of the records becomes a part with something under it. */
export function realLetter(ev: Evidence): Letter {
  const m = ev.letter, extra = (list: Evidence['lines']) => list.map((l, i): Part => ({ name: l.who && l.who.length < 9 ? l.who : `Part ${i + 1}`, top: l.at ? `Noted at ${l.at}` : 'Look underneath', under: l.what, fits: !l.odd }));
  if (!m) return { sender: ev.who ?? ev.where, subject: ev.where, card: ev.lines.filter((l) => l.usual).slice(0, 3).map((l) => ['Usual', l.usual!]), parts: extra(ev.lines.slice(0, 4)) };
  // What the card says comes from the company's own list. A sender who is honest is on it, and a fake is not.
  const honest = ev.leads === 'harmless', name = m.from.split(',')[0], host = (x: string) => x.split('@').at(-1)!.split('/')[0], inside = STAFF.some((x) => name.includes(x.full)) || /help desk|manager|colleague/i.test(name), site = honest ? host(m.reallyFrom) : inside ? 'orlofreight.example' : KNOWN[name] ?? 'not on the list';
  const parts: Part[] = [{ name: 'From', top: name, under: m.reallyFrom, fits: honest }]; if (m.link) parts.push({ name: 'Button', top: m.link, under: m.leadsTo ?? site, fits: honest || host(m.leadsTo ?? site) === site });
  if (m.file) parts.push({ name: 'File', top: m.file, under: m.fileIs ?? 'an ordinary page', fits: honest || !/program|script|locked|starts/i.test(m.fileIs ?? '') });
  parts.push({ name: 'Asks', top: m.asks, under: /secret|tell no|nobody/i.test(m.asks) && !honest ? 'a wish that nobody may check' : 'only what it says', fits: honest || !/secret|tell no|nobody/i.test(m.asks) });
  return { sender: name, subject: m.asks, card: [['Site', site], ['Files', 'ordinary pages']], parts };
}
export const mailSkill = (l: Letter, pins: boolean[]) => { const n = l.parts.filter((x, i) => x.fits === pins[i]).length; return pins.some(Boolean) || l.parts.every((x) => x.fits) ? clamp(1 - n * 0.34, 0.05) : 0.1; };

export const mail: Tool = {
  id: 'mail-bench', name: 'Mail bench', what: 'Puts a letter on a light table, where a lens shows what is really under each part.', side: 'defender', icon: 'M3 5h14v10H3zM3 5l7 6 7-6',
  fits: (m) => (covers(['check-alert'], /^check:/)(m) && isMail(m.why)) || covers(['warn-people'], /^warn/)(m),
  open(job, stage, done) {
    const warn = !/^check/.test(job.move.id), ev = warn ? undefined : job.evidence, l = ev ? realLetter(ev) : letter(job.seed, LEVELS[job.level]), seen = new Set<number>(), pins = l.parts.map(() => false);
    const b = bench(job, stage, done, 'mail', warn && innerHeight >= 640 ? 'This sample goes on the notice board. Pin every part that does not match the card.' : innerHeight < 640 ? 'Pin the parts that do not match the card.' : 'Move the lens over the letter. Pin every part that does not match the card.');
    const rows = l.parts.map((x, i) => h('button', { class: 'm-part', 'aria-pressed': 'false', 'aria-label': `${x.name}: ${x.top}. Under the lens: ${x.under}.`, onclick: () => toggle(i) }, h('span', {}, x.name), h('b', {}, x.top)));
    const under = h('div', { class: 'm-under', 'aria-hidden': 'true' }, ...l.parts.map((x) => h('p', {}, h('span', {}, x.name), h('b', {}, x.under)))), ring = h('i', { class: 'm-lens', 'aria-hidden': 'true' });
    const sheet = h('div', { class: 'm-sheet b-drag', 'data-hover': true }, ...rows, under, ring), file = h('button', { class: 'k-key b-main', onclick: () => finish() });
    b.root.append(h('dl', { class: 'm-card' }, h('dt', { class: 'm-firm' }, l.sender), ...l.card.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), h('div', { class: 'm-table' }, sheet), h('div', { class: 'k-row b-foot' }, h('p', { class: 'm-subject' }, h('span', {}, 'Subject '), l.subject), file));
    const label = () => { const n = pins.filter(Boolean).length; if (seen.size < rows.length) { file.textContent = `Looked under ${seen.size} of ${rows.length}`; file.disabled = true; return; } file.disabled = false; file.textContent = n ? `File it with ${n} ${n === 1 ? 'pin' : 'pins'}` : 'Nothing to pin, file it'; };
    const toggle = (i: number) => { if (b.over) return; seen.add(i); pins[i] = !pins[i]; rows[i].setAttribute('aria-pressed', String(pins[i])); job.sound.tap(); label(); };
    let spot = [0, 0]; const look = (x: number, y: number) => { spot = [x, y]; sheet.style.setProperty('--x', `${x}px`); sheet.style.setProperty('--y', `${y}px`); if (!b.begun) return; const i = rows.findIndex((r) => y >= r.offsetTop && y < r.offsetTop + r.offsetHeight); if (i >= 0 && !seen.has(i)) { seen.add(i); label(); } };
    const finish = () => {
      if (b.over) return; const missed = l.parts.filter((x, i) => !x.fits && !pins[i]), extra = l.parts.filter((x, i) => x.fits && pins[i]), s = mailSkill(l, pins);
      l.parts.forEach((x, i) => { if (!x.fits) rows[i].classList.add('hit'); else if (pins[i]) rows[i].classList.add('fine'); rows[i].querySelector('b')!.textContent = x.under; }); sheet.classList.add('open'); // now everything lies open
      const good = warn ? 'You pinned exactly what gives it away. People who have seen the trick once tend to spot it the next time.' : 'You pinned every part that does not match. A clumsy but honest sender can look like this too, so the next step is to find out who it was.';
      if (ev) return b.end(s, told(ev, s >= SURE), 1500);
      b.end(s, !missed.length && !extra.length ? good : missed.length ? `You missed the ${missed[0].name === 'From' ? 'sender' : missed[0].name === 'Call us' ? 'phone number' : missed[0].name.toLowerCase()}. What a letter shows and where it leads are two different things.` : 'You pinned a part that matches the card. Too many false marks, and people stop listening to warnings.', 1500);
    };
    // The lens follows the mouse. A finger holds it a little higher, so the hand does not cover the glass.
    const follow = (e: PointerEvent) => { if (b.over) return; const box = sheet.getBoundingClientRect(); look(e.clientX - box.left, e.clientY - box.top - (e.pointerType === 'touch' ? 34 : 0)); };
    b.on(sheet, 'pointermove', follow); b.on(sheet, 'pointerdown', follow);
    rows.forEach((row) => b.on(row, 'focus', () => { if (row.matches(':focus-visible')) look(Math.min(sheet.clientWidth * 0.55, 190), row.offsetTop + row.offsetHeight / 2); }));
    b.on(sheet, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], at = rows.indexOf(document.activeElement as HTMLButtonElement); if (d) { e.preventDefault(); rows[(at + d + rows.length) % rows.length].focus(); } });
    label(); look(150, 26); guide(b, sheet, [45, 20], [45, 80]); b.first(() => look(spot[0], spot[1])); rows[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
