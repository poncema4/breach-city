import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Evidence, Tool } from '../types';
import { habit, SURE, told } from './evidence';
import { bench, draw, guide, covers, LEVELS, paint, pick, shake } from './parts';
import { isMail } from './reader';
import { turn } from './variety';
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
  const m = ev.letter;
  if (!m) { const some = [...ev.lines.filter((l) => l.odd), ...ev.lines.filter((l) => !l.odd)].slice(0, 3), lines = ev.lines.filter((l) => some.includes(l)); return { sender: ev.who ?? ev.where, subject: ev.where, card: lines.map((l, i) => [`Part ${i + 1}`, habit(l, i)]), parts: lines.map((l, i): Part => ({ name: `Part ${i + 1}`, top: l.at ? `Noted at ${l.at}` : 'Look underneath', under: l.what, fits: !l.odd })) }; }
  // What the card says comes from the company's own list. A sender who is honest is on it, and a fake is not.
  const honest = ev.leads === 'harmless', name = m.from.split(',')[0], host = (x: string) => x.split('@').at(-1)!.split('/')[0], inside = STAFF.some((x) => name.includes(x.full)) || /help desk|manager|colleague/i.test(name), site = honest ? host(m.reallyFrom) : inside ? 'orlofreight.example' : KNOWN[name] ?? 'nobody by this name';
  const parts: Part[] = [{ name: 'From', top: name, under: m.reallyFrom, fits: honest }]; if (m.link) parts.push({ name: 'Button', top: m.link, under: m.leadsTo ?? site, fits: honest || host(m.leadsTo ?? site) === site });
  if (m.file) parts.push({ name: 'File', top: m.file, under: m.fileIs ?? 'an ordinary page', fits: honest || !/program|script|locked|starts/i.test(m.fileIs ?? '') });
  // How a letter asks gives it away as often as where it comes from.
  const trick = honest ? undefined : TRICKS.find(([x]) => x.test(m.asks))?.[1]; if (honest || trick) parts.push({ name: 'Asks', top: m.asks, under: trick ?? 'a normal question', fits: !trick });
  return { sender: name, subject: m.asks, card: [['Site', site], ...(m.file ? [['Files', 'ordinary pages'] as [string, string]] : []), ['Asks', 'calmly, no secrets']], parts };
}
/** What a letter wants under its polite words. */
const TRICKS: [RegExp, string][] = [[/secret|tell no|nobody/i, 'to hide it from others'], [/sign in|password/i, 'for your login, in a hurry'], [/within|today|noon|hour|now|at once/i, 'to act before you think'], [/^open/i, 'to open it without a question'], [/link/i, 'for a new way in']];
export const mailWrong = (l: Letter, pins: boolean[]) => l.parts.filter((x, i) => x.fits === pins[i]).length;
export const mailSkill = (misses: number) => [1, 0.7, 0.45, 0.25][Math.min(3, misses)];
/** The three faces of the bench: a lens over the letter, stickers to peel, and strings that lead to where each part goes. */
export const FACES = ['lens', 'peel', 'strings'] as const;
/** Order of the places at the far end of the strings. Never straight down, so the eye has to follow. */
export function tangle(seed: number, n: number): number[] { const r = dice(seed ^ 616); let ends = shuffle([...Array(n).keys()], r); for (let i = 0; i < 40 && ends.every((x, k) => x === k); i++) ends = shuffle(ends, r); return ends; }

export const mail: Tool = {
  id: 'mail-bench', name: 'Mail bench', what: 'Puts a letter on a light table, where a lens shows what is really under each part.', side: 'defender', icon: 'M3 5h14v10H3zM3 5l7 6 7-6',
  fits: (m) => (covers(['check-alert'], /^check:/)(m) && isMail(m.why)) || covers(['warn-people'], /^warn/)(m),
  open(job, stage, done) {
    const warn = !/^check/.test(job.move.id), ev = warn ? undefined : job.evidence, l = ev ? realLetter(ev) : letter(job.seed, LEVELS[job.level]), seen = new Set<number>(), pins = l.parts.map(() => false), face = FACES[turn('mail', job.seed, 3)], small = innerHeight < 640; let misses = 0;
    const how = { lens: 'Look under every part with the lens.', peel: 'Peel every sticker.', strings: 'Follow every string to where it leads.' }[face], b = bench(job, stage, done, `mail b-${face}`, `${warn ? 'A sample for the notice board. ' : ''}${how} ${small ? 'Pin what differs from the card, then file it.' : 'Pin each part that says something else than the card, then file the letter.'}`);
    const ends = face === 'strings' ? tangle(job.seed, l.parts.length) : [], spoken = (i: number) => `${l.parts[i].name}: ${l.parts[i].top}. ${seen.has(i) || face === 'lens' ? `Underneath: ${l.parts[i].under}.` : ''}`;
    const pinned = l.parts.map((x, i) => h('button', { class: 'm-pin', 'aria-pressed': 'false', 'aria-label': `Pin ${x.name}`, onclick: () => pin(i) })), rows = l.parts.map((x, i) => h('button', { class: 'm-part', 'aria-label': spoken(i), onclick: () => touch(i) }, h('span', {}, x.name), h('b', {}, x.top)));
    const file = h('button', { class: 'k-key b-main', onclick: () => finish() }), sheet = h('div', { class: 'm-sheet b-drag', ...(face === 'lens' ? { 'data-hover': true } : {}) }, ...rows.map((r, i) => h('div', { class: 'm-line' }, r, pinned[i])));
    b.root.append(h('dl', { class: 'm-card' }, h('dt', { class: 'm-firm' }, l.sender), ...l.card.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), h('div', { class: 'm-table' }, sheet), h('div', { class: 'k-row b-foot' }, h('p', { class: 'm-subject' }, 'No difference is an answer too.'), file));
    const label = () => { const n = pins.filter(Boolean).length; file.disabled = seen.size < rows.length; file.textContent = seen.size < rows.length ? `Looked at ${seen.size} of ${rows.length}` : n ? `File it with ${n} ${n === 1 ? 'pin' : 'pins'}` : 'All fits, file it'; };
    const saw = (i: number) => { if (seen.has(i)) return; seen.add(i); rows[i].setAttribute('aria-label', spoken(i)); b.progress(); label(); };
    const pin = (i: number) => { if (b.over) return; pins[i] = !pins[i]; pinned[i].setAttribute('aria-pressed', String(pins[i])); rows[i].toggleAttribute('data-pin', pins[i]); job.sound.tap(); label(); };
    let touch = (i: number) => pin(i);
    const finish = () => {
      if (b.over || seen.size < rows.length) return; const bad = l.parts.filter((x, i) => x.fits === pins[i]);
      if (bad.length) { misses++; job.sound.bad(); shake(b, sheet); b.say(bad[0].fits ? 'One pinned part is the same as on the card. Compare them letter by letter.' : 'One part still differs from the card and has no pin. Compare them letter by letter.'); if (misses >= 3) b.after(1200, () => b.stuck()); return; }
      l.parts.forEach((x, i) => { if (!x.fits) rows[i].classList.add('hit'); rows[i].querySelector('b')!.textContent = x.under; }); sheet.classList.add('open'); const k = b.grade(mailSkill(misses));
      b.end(k, ev ? told(ev, k >= SURE) : warn ? 'You pinned exactly what gives it away. People who have seen the trick once tend to spot it the next time.' : 'You pinned every part that does not match. A clumsy but honest sender can look like this too, so the next step is to find out who it was.', 1500);
    };
    b.help(() => ({ say: 'Read the card first. Then compare each hidden text with the line of the same name on the card.', ring: b.root.querySelector('.m-card') }), () => { const i = l.parts.findIndex((x, k) => x.fits === pins[k]), x = l.parts[i]; return seen.size < rows.length ? { say: 'Some parts are still unread. Look at all of them first.', ring: rows.filter((_, k) => !seen.has(k)) } : i < 0 ? { say: 'Your pins are right. File it now.', ring: file } : { say: x.fits ? `${x.name} is the same as on the card, so take that pin out.` : `${x.name} says "${x.under}". That is not on the card, so pin it.`, ring: rows[i] }; });

    if (face === 'lens') {
      const under = h('div', { class: 'm-under', 'aria-hidden': 'true' }, ...l.parts.map((x) => h('p', {}, h('span', {}, x.name), h('b', {}, x.under)))); sheet.append(under, h('i', { class: 'm-lens', 'aria-hidden': 'true' }));
      let spot = [0, 0]; const look = (x: number, y: number) => { spot = [x, y]; sheet.style.setProperty('--x', `${x}px`); sheet.style.setProperty('--y', `${y}px`); if (!b.begun) return; const i = rows.findIndex((r) => { const q = r.parentElement!; return y >= q.offsetTop && y < q.offsetTop + q.offsetHeight; }); if (i >= 0) saw(i); };
      // The lens follows the mouse. A finger holds it a little higher, so the hand does not cover the glass.
      const follow = (e: PointerEvent) => { if (b.over) return; const box = sheet.getBoundingClientRect(); look(e.clientX - box.left, e.clientY - box.top - (e.pointerType === 'touch' ? 34 : 0)); };
      b.on(sheet, 'pointermove', follow); b.on(sheet, 'pointerdown', follow);
      [rows, pinned].forEach((g) => g.forEach((x, i) => b.on(x, 'focus', () => { const q = rows[i].parentElement!; if (x.matches(':focus-visible')) look(Math.min(sheet.clientWidth * 0.55, 190), q.offsetTop + q.offsetHeight / 2); })));
      touch = () => {}; look(150, 26); guide(b, sheet, [45, 20], [45, 80]); b.first(() => look(spot[0], spot[1]));
    } else if (face === 'peel') {
      touch = (i) => { if (b.over || seen.has(i)) return; job.sound.tap(); rows[i].classList.add('peeled'); rows[i].querySelector('b')!.textContent = l.parts[i].under; saw(i); }; guide(b, sheet, [70, 16], 'press');
    } else {
      // Every part hangs on a string, and the strings cross on the way to the places they lead to.
      const n = rows.length, wires = draw('0 0 100 100', '', 'm-wires'), goals = h('div', { class: 'm-goals' }, ...ends.map((_, k) => { const i = ends.indexOf(k); return h('button', { class: 'm-goal', 'aria-label': `The string from ${l.parts[i].name} ends here: ${l.parts[i].under}`, onclick: () => touch(i) }, l.parts[i].under); })); wires.setAttribute('preserveAspectRatio', 'none');
      const strings = l.parts.map((_, i) => { const one = paint(wires, 'g', { class: `w${i}` }); const a = ((i + 0.5) / n) * 100, z = ((ends[i] + 0.5) / n) * 100, d = `M0 ${a}C45 ${a} 55 ${z} 100 ${z}`; for (const part of ['back', 'side', 'body', 'twist', 'shine']) paint(one, 'path', { d, class: part }); return one; });
      sheet.append(wires, goals); touch = (i) => { if (b.over) return; job.sound.tap(); strings.forEach((s, k) => s.classList.toggle('on', k === i)); rows.forEach((r, k) => r.classList.toggle('near', k === i)); [...goals.children].forEach((g, k) => g.classList.toggle('near', k === ends[i])); saw(i); }; guide(b, sheet, [16, 100 / n / 2], [80, ((ends[0] + 0.5) / n) * 100]);
    }
    b.on(sheet, 'keydown', (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], x = { ArrowRight: pinned, ArrowLeft: rows }[e.key], at = Math.max(rows.indexOf(document.activeElement as HTMLButtonElement), pinned.indexOf(document.activeElement as HTMLButtonElement)); if (d) { e.preventDefault(); (pinned.includes(document.activeElement as HTMLButtonElement) ? pinned : rows)[(at + d + rows.length) % rows.length].focus(); } else if (x && at >= 0) { e.preventDefault(); x[at].focus(); } });
    label(); rows[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
