import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, shake } from './parts';
import { photo } from './pics';
import { turn } from './variety';

/** The locksmith: find every door the old key still opens, then cut a long new one. */

export type Cut = number[];
export interface Cabinet { old: Cut; locks: { name: string; cut: Cut }[]; opens: number }
const DOORS: Record<string, string[]> = {
  staff: ['Mail', 'Orders', 'Files', 'Timesheet', 'Intranet', 'Maps', 'Travel', 'Printer', 'Chat'], admins: ['Jump server', 'File server', 'Logins', 'Backups', 'Mail gate', 'Updates', 'Laptops', 'Intranet', 'Printer'],
  programs: ['Orders app', 'Portal', 'Storage', 'Reports', 'Build job', 'Copy job', 'Labels', 'Maps', 'Assistant'], other: ['VPN', 'Warehouse', 'Mail', 'Files', 'Orders', 'Intranet', 'Printer', 'Timesheet', 'Chat'],
};
export const same = (a: Cut, b: Cut) => a.every((v, i) => v === b[i]);
export function cabinet(seed: number, level: 0 | 1 | 2, kind: string): Cabinet {
  const r = dice(seed), depth = () => Math.floor(r() * 4), fresh = (): Cut => { for (;;) { const c = Array.from({ length: 5 }, depth); if (new Set(c).size >= 3) return c; } }, old = fresh(), count = [6, 9, 9][level], opens = [2, 3, 3 + Math.floor(r() * 2)][level], hit = new Set(shuffle([...Array(count).keys()], r).slice(0, opens));
  const near = (): Cut => { for (;;) { const c = [...old], n = [3, 2, 1][level]; shuffle([0, 1, 2, 3, 4], r).slice(0, n).forEach((i) => { c[i] = (c[i] + 1 + Math.floor(r() * 3)) % 4; }); if (!same(c, old)) return c; } };
  return { old, opens, locks: shuffle(DOORS[kind] ?? DOORS.other, r).slice(0, count).map((name, i) => ({ name, cut: hit.has(i) ? [...old] : near() })) };
}
export const lockSkill = (misses: number) => clamp(1 - misses * 0.12, 0.15);
/** The three faces: key blades, strings of beads, and doors with a cover over the lock. Each one ends with another way to make a strong new key. */
export const FACES = ['blades', 'beads', 'covers'] as const;
/** Beads differ in form as well as color, so nobody has to tell colors apart. */
export const beads = (cut: Cut) => cut.map((d, i) => { const x = 6 + i * 12; return photo(`lock-bead-${d}`, x - 6.6, 10.4, 13.2, 13.2); }).join('');
const WORDS = ['anchor', 'teapot', 'violin', 'walnut', 'pepper', 'lantern', 'biscuit', 'meadow', 'button', 'glacier', 'saddle', 'ribbon', 'turnip', 'compass', 'feather', 'pickle'], POOR = ['Orlo', '1234', 'summer', 'password'];
/** Four words from the bag make a key that is long and still easy to keep in mind. Two poor ones lie among them. */
export function bag(seed: number): { words: { text: string; poor: boolean }[] } { const r = dice(seed ^ 4242); return { words: shuffle([...shuffle(WORDS, r).slice(0, 5).map((text) => ({ text, poor: false })), ...shuffle(POOR, r).slice(0, 3).map((text) => ({ text, poor: true }))], r) }; }
/** A key of brass: a photographed bow, and a photographed bar that is cut to the outline. */
let keys = 0;
const metal = (outline: string, w: number) => { const id = `l-cut-${++keys}`; return `${photo('lock-bow', -48, 2, 50, 44)}<clipPath id="${id}"><path class="cut" d="${outline}"/></clipPath><g clip-path="url(#${id})">${photo('lock-blade', 0, 0, Math.max(w, 264), 34)}</g><path class="cut edge" d="${outline}"/>`; };
/** The outline of a key blade. The same shape is the hole in the lock. */
export const blade = (cut: Cut, w = 60) => { const s = w / cut.length; return `M0 34V14${cut.map((d, i) => `H${(i * s + s * 0.18).toFixed(1)}L${(i * s + s * 0.34).toFixed(1)} ${2 + d * 6.5}H${((i + 1) * s - s * 0.16).toFixed(1)}L${((i + 1) * s).toFixed(1)} 14`).join('')}H${w}V34z`; };

export const locksmith: Tool = {
  id: 'locksmith', name: 'Locksmith', what: 'Finds every door an old key still opens, and cuts a new one.', side: 'defender', icon: 'M7 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 3.3-2.5H17v3M14 11v2.5',
  fits: covers(['reset-passwords', 'close-account'], /^(reset|disable|close|signout):/),
  open(job, stage, done) {
    const closing = job.move.family === 'close-account' || /^(disable|close)/.test(job.move.id), kind = closing ? 'other' : (job.move.id.split(':')[1] ?? 'staff'), p = cabinet(job.seed, LEVELS[job.level], kind), face = FACES[turn('lock', job.seed, 3)], string = (c: Cut) => `<path class="wire" d="M-5 17h70"/><path class="wire light" d="M-5 16.4h70"/>${beads(c)}`, hole = (c: Cut) => (face === 'beads' ? string(c) : `${photo('lock-plate', -6, -3, 72, 42)}<path class="lip" d="${blade(c)}"/><path class="hole" d="${blade(c)}"/>`), sign = (c: Cut) => c.map((x) => (face === 'beads' ? ['ball', 'square', 'cone', 'two rings'][x] : String(x + 1))).join(', ');
    const b = bench(job, stage, done, `lock b-${face}`, `The old key still opens ${p.opens} of these doors. ${{ blades: 'Find every lock with exactly the same shape', beads: 'Find every door with exactly the same beads', covers: 'Press a cover to take it off, find every lock with the same shape' }[face]}, and press ${face === 'covers' ? 'that lock' : 'it'}.`), found = new Set<number>(); let misses = 0;
    const locks = p.locks.map((l, i) => h('button', { class: `l-lock${face === 'covers' ? ' shut' : ''}`, 'aria-label': face === 'covers' ? `${l.name}, covered` : `${l.name}. ${sign(l.cut)}.`, onclick: () => attempt(i) }, draw('-6 -3 72 42', hole(l.cut)), h('span', {}, l.name)));
    const key = h('div', { class: 'l-key' }, draw('-52 -10 118 58', face === 'beads' ? `${photo('lock-bow', -48, -5, 48, 42)}${string(p.old)}` : metal(blade(p.old), 60))), hooks = h('div', { class: 'l-hooks', 'aria-hidden': 'true' }, ...Array.from({ length: p.opens }, () => h('i')));
    const bar = h('div', { class: 'l-bar' }, key, h('p', { class: 'sr' }, `The old key: ${sign(p.old)}.`), hooks), wall = h('div', { class: 'l-wall' }, ...locks); b.root.append(bar, wall);
    const attempt = (i: number) => {
      if (b.over || found.has(i)) return; if (locks[i].classList.contains('shut')) { locks[i].classList.remove('shut'); locks[i].setAttribute('aria-label', `${p.locks[i].name}. ${sign(p.locks[i].cut)}.`); job.sound.tap(); b.progress(); return; }
      if (!same(p.locks[i].cut, p.old)) { misses++; shake(b, locks[i]); job.sound.bad(); const at = p.locks[i].cut.findIndex((x, k) => x !== p.old[k]); b.say(`${p.locks[i].name} does not open. The ${['first', 'second', 'third', 'fourth', 'last'][at]} ${face === 'beads' ? 'bead' : 'tooth'} is different.`); if (misses % 3 === 0) b.after(900, () => b.stuck()); return; }
      found.add(i); locks[i].classList.add('hit'); hooks.children[found.size - 1]?.classList.add('on'); job.sound.tap(); b.progress(); b.say(`${p.locks[i].name} opens. ${p.opens - found.size ? `${p.opens - found.size} more to find.` : 'That was the last one.'}`); if (found.size === p.opens) b.after(450, fresh);
    };
    drag(b, key, { down() { key.classList.add('held'); }, move(q) { key.style.transform = `translate(${q.dx}px, ${q.dy}px)`; locks.forEach((l) => { const x = l.getBoundingClientRect(); l.classList.toggle('near', q.x > x.left && q.x < x.right && q.y > x.top && q.y < x.bottom); }); }, up(q) { key.classList.remove('held'); key.style.transform = ''; const i = locks.findIndex((l) => l.classList.contains('near')); locks.forEach((l) => l.classList.remove('near')); if (i >= 0) { if (locks[i].classList.contains('shut')) attempt(i); attempt(i); } else if (!q.moved) b.say('Press a door, or drag the key onto it.'); } });
    b.on(wall, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key], at = locks.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); locks[clamp(at + d, 0, locks.length - 1)].focus(); });
    const next = () => p.locks.findIndex((l, i) => !found.has(i) && same(l.cut, p.old));
    b.help(() => ({ say: `Compare one ${face === 'beads' ? 'bead' : 'tooth'} at a time, from left to right.`, ring: key }), () => { const i = next(); locks[i]?.classList.remove('shut'); return { say: `${p.locks[i]?.name} has the same ${face === 'beads' ? 'beads' : 'shape'}.`, ring: locks[i] }; });

    const finish = () => b.end(b.grade(lockSkill(misses)), misses > 1 ? 'Every door has a new lock, after a few tries on the wrong ones. A list of where a password is used would have saved that time.' : closing ? 'Every door that knew this key is closed. An account that belongs to nobody should open nothing.' : 'You found every door that shared the old key. Using one password in many places means one theft opens them all.', 900);
    const fresh = () => { if (b.over) return; b.root.classList.add('l-fresh'); if (closing || face === 'blades') wheelCut(); else if (face === 'beads') words(); else stamp(); };
    /** Pull a key through the wheel. The further, the longer. */
    const wheelCut = () => {
      const r = dice(job.seed ^ 991), teeth = Array.from({ length: 12 }, () => Math.floor(r() * 4)); let at = 0, base = 0;
      b.say(closing ? 'Now pull the old key to the left through the wheel, until every tooth is gone.' : 'Now pull a blank key to the left through the wheel, until it is long enough. The machine picks the cuts.');
      const slide = h('button', { class: 'l-blank', role: 'slider', 'data-raw': true, 'aria-label': closing ? 'Old key' : 'New key', 'aria-valuemin': 0, 'aria-valuemax': 12, 'aria-valuenow': 0 }), strength = h('p', { class: 'l-long', role: 'status' }), wheel = h('i', { class: 'l-wheel' }), track = h('div', { class: 'l-track' }, slide, wheel);
      const put = () => {
        const n = Math.floor(at + 0.01), cut = closing ? [...Array.from({ length: n }, () => 1.6), ...teeth.slice(n)] : [...teeth.slice(0, n)], w = 264, s = w / 12;
        const shape = closing ? blade(cut, w) : n ? `${blade(cut, n * s)}M${n * s} 34V2H${w}V34z` : `M0 34V2H${w}V34z`;
        if (!slide.firstElementChild) slide.append(draw('-52 -10 320 58', metal(shape, w))); slide.querySelectorAll('.cut').forEach((x) => x.setAttribute('d', shape)); slide.style.transform = `translateX(${(0.5 - at / 12) * (track.clientWidth * 0.62)}px)`; slide.setAttribute('aria-valuenow', String(n)); wheel.style.transform = `rotate(${at * 70}deg)`;
        strength.textContent = closing ? (n < 12 ? 'Teeth are left' : 'This key opens nothing now') : n < 5 ? 'Too short. Guessed in an hour' : n < 9 ? 'Better. Guessed in a year' : n < 12 ? 'Strong. Nearly there' : 'Long and random. Nobody guesses this';
      };
      const move = (v: number) => { const old = Math.floor(at); at = clamp(v, at, 12); if (at > 11.4) at = 12; if (Math.floor(at) > old) { job.sound.tap(); b.progress(); } put(); if (at >= 12) finish(); };
      // The whole track can be pulled, because the key itself slides out from under the finger.
      drag(b, track, { down() { base = at; }, move(q) { move(base - q.dx / (track.clientWidth * 0.62) * 12); } });
      b.on(slide, 'keydown', (e: KeyboardEvent) => { if (['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) { e.preventDefault(); move(Math.floor(at) + 1); } });
      wall.replaceWith(track); hooks.replaceWith(strength); key.remove(); put(); slide.focus({ preventScroll: true }); b.help(() => ({ say: 'Hold the key and pull it to the left.', ring: slide }), () => ({ say: 'Pull again. Every pull goes on from where you stopped. The left arrow key works as well.', ring: slide }));
    };
    /** Four words that have nothing to do with each other. */
    const words = () => {
      const { words: list } = bag(job.seed), on: number[] = []; b.say('Now make the new key from four words that nobody would guess about Orlo.'); const line = h('p', { class: 'l-long', role: 'status' }, 'Pick four words');
      const chips = list.map((w, i) => h('button', { class: 'k-key l-word', 'aria-pressed': 'false', onclick: () => take(i) }, w.text)), take = (i: number) => { if (b.over) return; if (list[i].poor) { misses += 0.5; shake(b, chips[i]); job.sound.bad(); b.say(`"${list[i].text}" is one of the first things a thief tries. Take another.`); chips[i].disabled = true; return; } const k = on.indexOf(i); if (k >= 0) on.splice(k, 1); else on.push(i); chips[i].setAttribute('aria-pressed', String(k < 0)); job.sound.tap(); b.progress(); line.textContent = on.length ? on.map((x) => list[x].text).join(' ') : 'Pick four words'; if (on.length === 4) finish(); };
      wall.replaceWith(h('div', { class: 'l-words' }, ...chips)); hooks.replaceWith(line); key.remove(); chips[0].focus({ preventScroll: true }); b.help(() => ({ say: 'Leave out the company, a season, numbers in a row and the word password.', ring: chips.filter((_, i) => !list[i].poor) }), () => ({ say: 'Take the marked words.', ring: chips.filter((_, i) => !list[i].poor && !on.includes(i)) }));
    };
    /** A punch that cuts where it lands. The player gives the strength, the machine the chance. */
    const stamp = () => {
      const r = dice(job.seed ^ 771), teeth: number[] = [], many = 6; b.say(`Now punch ${many} teeth into the new key. The machine moves the punch, so not even you can guess the cuts.`); const line = h('p', { class: 'l-long', role: 'status' }), view = h('div', { class: 'l-press' }), hit = h('button', { class: 'k-key b-main l-punch', onclick: () => punch() }, 'Punch');
      const put = () => { const n = teeth.length, w = 264, s = w / many; const shape = n ? `${blade(teeth, n * s)}M${n * s} 34V2H${w}V34z` : `M0 34V2H${w}V34z`; if (!view.firstElementChild) view.append(draw('-52 -44 320 92', `${metal(shape, w)}<g class="punch">${photo('lock-punch', -14, -44, 28, 42)}</g>`)); view.querySelectorAll('.cut').forEach((x) => x.setAttribute('d', shape)); view.querySelector('.punch')?.setAttribute('transform', `translate(${Math.min(n + 0.5, many - 0.5) * s} ${n < many ? 0 : -14})`); line.textContent = n < many ? `${many - n} ${many - n === 1 ? 'tooth' : 'teeth'} to go` : 'Long and random. Nobody guesses this'; };
      const punch = () => { if (b.over || teeth.length >= many) return; teeth.push(Math.floor(r() * 4)); job.sound.tap(); b.progress(); view.classList.remove('bang'); void view.offsetWidth; view.classList.add('bang'); put(); if (teeth.length === many) finish(); };
      wall.replaceWith(h('div', { class: 'l-stamp' }, view, hit)); hooks.replaceWith(line); key.remove(); put(); hit.focus({ preventScroll: true }); b.help(() => ({ say: 'Press the button once for each tooth.', ring: hit }), () => ({ say: 'Keep pressing until no tooth is left to cut.', ring: hit }));
    };
    { // The hand shows how the key is used, and it never points at a wrong door. Experts only see where to take hold.
      const box = b.root.getBoundingClientRect(), door = locks[next()]?.getBoundingClientRect(); guide(b, b.root, [18, 24], job.level === 'expert' || !door?.width ? 'press' : [((door.left + door.width / 2 - box.left) / box.width) * 100, ((door.top + door.height / 2 - box.top) / box.height) * 100]); }
    locks[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
