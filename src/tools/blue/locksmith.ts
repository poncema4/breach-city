import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, shake } from './parts';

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
export const lockSkill = (found: number, opens: number, misses: number) => clamp(found / opens - misses * 0.15, 0.08);
/** The outline of a key blade. The same shape is the hole in the lock. */
export const blade = (cut: Cut, w = 60) => { const s = w / cut.length; return `M0 34V14${cut.map((d, i) => `H${(i * s + s * 0.18).toFixed(1)}L${(i * s + s * 0.34).toFixed(1)} ${2 + d * 6.5}H${((i + 1) * s - s * 0.16).toFixed(1)}L${((i + 1) * s).toFixed(1)} 14`).join('')}H${w}V34z`; };

export const locksmith: Tool = {
  id: 'locksmith', name: 'Locksmith', what: 'Finds every door an old key still opens, and cuts a new one.', side: 'defender', icon: 'M7 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 3.3-2.5H17v3M14 11v2.5',
  fits: covers(['reset-passwords', 'close-account'], /^(reset|disable|close|signout):/),
  open(job, stage, done) {
    const closing = job.move.family === 'close-account' || /^(disable|close)/.test(job.move.id), kind = closing ? 'other' : (job.move.id.split(':')[1] ?? 'staff'), p = cabinet(job.seed, LEVELS[job.level], kind);
    const b = bench(job, stage, done, 'lock', `This old key still opens ${p.opens} of these doors. Try it where the shape is the same.`), found = new Set<number>(); let misses = 0;
    const locks = p.locks.map((l, i) => h('button', { class: 'l-lock', 'aria-label': `${l.name}. Cuts ${l.cut.map((x) => x + 1).join(' ')}.`, onclick: () => attempt(i) }, draw('-6 -3 72 42', `<path d="${blade(l.cut)}"/>`), h('span', {}, l.name)));
    const key = h('div', { class: 'l-key' }, draw('-52 -10 118 58', `<path fill-rule="evenodd" d="M-46 24a20 20 0 1 1 40 0 20 20 0 0 1-40 0zm9 0a8 8 0 1 0 16 0 8 8 0 0 0-16 0z"/><path d="M-10 14H0v20h-10z"/><path d="${blade(p.old)}"/>`)), hooks = h('div', { class: 'l-hooks', 'aria-hidden': 'true' }, ...Array.from({ length: p.opens }, () => h('i')));
    const bar = h('div', { class: 'l-bar' }, key, h('p', { class: 'sr' }, `The old key has the cuts ${p.old.map((x) => x + 1).join(' ')}.`), hooks), wall = h('div', { class: 'l-wall' }, ...locks); b.root.append(bar, wall);
    const attempt = (i: number) => {
      if (b.over || found.has(i)) return;
      if (!same(p.locks[i].cut, p.old)) { misses++; shake(b, locks[i]); job.sound.bad(); b.say(`${p.locks[i].name} does not open. One of the cuts is different.`); if (misses > 5) cutNew(); return; }
      found.add(i); locks[i].classList.add('hit'); hooks.children[found.size - 1]?.classList.add('on'); job.sound.tap(); b.say(`${p.locks[i].name} opens. ${p.opens - found.size ? `${p.opens - found.size} more to find.` : 'That was the last one.'}`); if (found.size === p.opens) b.after(450, cutNew);
    };
    let start = { x: 0, y: 0 };
    drag(b, key, { down(q) { start = { x: q.x, y: q.y }; key.classList.add('held'); }, move(q) { key.style.transform = `translate(${q.dx}px, ${q.dy}px)`; locks.forEach((l) => { const x = l.getBoundingClientRect(); l.classList.toggle('near', q.x > x.left && q.x < x.right && q.y > x.top && q.y < x.bottom); }); }, up(q) { key.classList.remove('held'); key.style.transform = ''; const i = locks.findIndex((l) => l.classList.contains('near')); locks.forEach((l) => l.classList.remove('near')); if (i >= 0) attempt(i); else if (!q.moved && start.x) b.say('Drag the key onto a door, or press the door.'); } });
    b.on(wall, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key], at = locks.indexOf(document.activeElement as HTMLButtonElement); if (!d || at < 0) return; e.preventDefault(); locks[clamp(at + d, 0, locks.length - 1)].focus(); });

    let begun = false;
    const cutNew = () => {
      if (b.over || begun) return; begun = true; const r = dice(job.seed ^ 991), teeth = Array.from({ length: 12 }, () => Math.floor(r() * 4)); let at = 0, base = 0;
      b.say(closing ? 'Now pull the old key through the wheel, so its teeth are gone for good.' : 'Now pull a blank key through the wheel. The machine picks the cuts, and longer is stronger.');
      const slide = h('button', { class: 'l-blank', role: 'slider', 'aria-label': closing ? 'Old key' : 'New key', 'aria-valuemin': 0, 'aria-valuemax': 12, 'aria-valuenow': 0 }), strength = h('p', { class: 'l-long' }), wheel = h('i', { class: 'l-wheel' }), track = h('div', { class: 'l-track' }, slide, wheel);
      const put = () => {
        const n = Math.floor(at + 0.01), cut = closing ? [...Array.from({ length: n }, () => 1.6), ...teeth.slice(n)] : [...teeth.slice(0, n)], w = 264, s = w / 12;
        const shape = closing ? blade(cut, w) : n ? `${blade(cut, n * s)}M${n * s} 34V2H${w}V34z` : `M0 34V2H${w}V34z`;
        slide.replaceChildren(draw('-52 -10 320 58', `<path fill-rule="evenodd" d="M-46 24a20 20 0 1 1 40 0 20 20 0 0 1-40 0zm9 0a8 8 0 1 0 16 0 8 8 0 0 0-16 0z"/><path d="M-10 14H0v20h-10z"/><path d="${shape}"/>`)); slide.style.transform = `translateX(${(0.5 - at / 12) * (track.clientWidth * 0.62)}px)`; slide.setAttribute('aria-valuenow', String(n)); wheel.style.transform = `rotate(${at * 70}deg)`;
        strength.textContent = closing ? (n < 12 ? `${12 - n} teeth left` : 'This key opens nothing now') : n < 5 ? 'Too short. Guessed in an hour' : n < 9 ? 'Better. Guessed in a year' : n < 12 ? 'Strong. Guessed in a lifetime' : 'Long and random. Nobody guesses this';
      };
      const move = (v: number) => { const old = Math.floor(at); at = clamp(v, at, 12); if (Math.floor(at) > old) job.sound.tap(); put(); if (at >= 12) finish(); };
      const finish = () => { const s = lockSkill(found.size, p.opens, misses); b.end(s, found.size < p.opens ? `You found ${found.size} of ${p.opens} doors. One reused password that nobody remembers is enough to let a thief back in.` : misses > 1 ? 'Every door has a new lock, after a few tries on the wrong ones. A list of where a password is used would have saved that time.' : closing ? 'Every door that knew this key is closed. An account that belongs to nobody should open nothing.' : 'You found every door that shared the old key. Using one password in many places means one theft opens them all.', 900); };
      drag(b, slide, { down() { base = at; }, move(q) { move(base - q.dx / (track.clientWidth * 0.62) * 12); } });
      b.on(slide, 'keydown', (e: KeyboardEvent) => { if (['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) { e.preventDefault(); move(Math.floor(at) + 1); } });
      wall.replaceWith(track); hooks.replaceWith(strength); key.remove(); put(); slide.focus({ preventScroll: true });
    };
    guide(b, b.root, [18, 24], [50, 62]); locks[0].focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
