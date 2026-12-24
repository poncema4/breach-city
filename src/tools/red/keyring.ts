import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, holdButton, INK, hint, rank, stopper, svg, variant, type Open, type Tool } from './shared';

/**
 * Compare stolen keys with a lock, push the right one in, and turn it while the guard looks away.
 * Four locks: teeth against pins, a round key with notches, a hotel card with holes, and a badge with stripes.
 */
export const KINDS = ['teeth', 'round', 'card', 'badge'] as const;
export type Kind = (typeof KINDS)[number];

export interface Ring { kind: Kind; keys: number[][]; doors: number[]; door: number; inside: number; turned: number; noise: number; time: number; period: number; offset: number; wrong: number }
export const PINS = 5, TURN = 1.3, WATCHED = 0.36, GRACE = 0.45;

const LONG: Record<Kind, number> = { teeth: PINS, round: 8, card: 12, badge: 6 };
export function makeRing(seed: number, level: 0 | 1 | 2, kind: Kind = 'teeth'): Ring {
  const r = dice(seed), n = [4, 5, 6][level], keys: number[][] = [], differ = (a: number[], b: number[]) => a.filter((x, i) => x !== b[i]).length;
  // Two keys never look nearly the same: they differ in several places, more of them on the easier levels.
  while (keys.length < n) { const some = kind === 'round' ? 4 : 6, k = kind === 'teeth' || kind === 'badge' ? Array.from({ length: LONG[kind] }, () => 1 + Math.floor(r() * (kind === 'badge' ? 3 : 4))) : shuffle(Array.from({ length: LONG[kind] }, (_, i) => (i < some ? 1 : 0)), r); if (keys.every((o) => differ(o, k) >= (kind === 'badge' ? [4, 3, 3] : kind === 'teeth' ? [3, 2, 2] : kind === 'round' ? [4, 4, 2] : [6, 4, 4])[level]) && new Set(k).size > 1) keys.push(k); }
  // The next door never has the same lock. With three doors the first key fits again later, because people reuse passwords.
  const [a, b, c] = shuffle(keys.map((_, i) => i), r); return { kind, keys, doors: level === 0 ? [a, b] : level === 1 || r() < 0.5 ? [a, b, a] : [a, b, c], door: 0, inside: -1, turned: 0, noise: 0, time: 0, period: [5.6, 5, 4.4][level], offset: r() * 2, wrong: 0 };
}
/** 0 while the guard looks away, 1 while the light is on the door. */
export const guard = (s: Ring) => ((s.time + s.offset) / s.period) % 1 > 1 - WATCHED ? 1 : 0;
/** True once the light has been on for longer than anybody needs to let go. */
export const caught = (s: Ring) => ((s.time + s.offset) / s.period) % 1 > 1 - WATCHED + GRACE / s.period;
export const fits = (s: Ring, key: number) => key === s.doors[s.door];
export function insert(s: Ring, key: number): boolean { s.inside = key; s.turned = 0; if (fits(s, key)) return true; s.wrong++; s.noise = clamp(s.noise + 0.13); return false; }
export function turnKey(s: Ring, dt: number, holding: boolean, calm = false): 'seen' | 'open' | undefined {
  s.time += dt; if (!holding || s.inside < 0 || !fits(s, s.inside)) return; if (!calm && caught(s)) { s.noise = clamp(s.noise + dt * 0.42); s.turned += dt * 0.5; } else s.turned += dt;
  if (s.turned < TURN) return !calm && caught(s) ? 'seen' : undefined; s.door++; s.inside = -1; s.turned = 0; return 'open';
}
export const ringSkill = (s: Ring) => clamp((s.door / s.doors.length) * (1 - 0.85 * s.noise));

const U = 13, X0 = 28, TOP = 14, width = (d: number) => 7 + d * 5;
const at8 = (i: number, d: number): [number, number] => [46 + Math.sin((i / 8) * 6.283) * d, 48 - Math.cos((i / 8) * 6.283) * d];
/** Thin, middle and thick stripes, each in its own row. */
const stripes = (cut: number[]): [number, number][] => cut.map((c, i) => [21 + i * 13 - [0, 1.5, 3.5, 5.5][c], [0, 3, 7, 11][c]]);
/** Key and lock are always drawn in the same direction, so they can be compared by eye. */
const keyArt = (kind: Kind, cut: number[]) => {
  if (kind === 'teeth') { let d = `M${X0 - 8} ${TOP - 6}L${X0 + 2} ${TOP - 12}`; cut.forEach((c, i) => { d += `L${X0 + width(c) - 8} ${TOP + i * U}V${TOP + i * U + U - 3}`; }); d += `L${X0 + 4} ${TOP + PINS * U + 5}H${X0 - 8}z`; return svg('g', { class: 'r-keyart' }, svg('path', { d, fill: INK.brass, stroke: INK.brassDark, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }), svg('circle', { cx: X0 - 2, cy: TOP + PINS * U + 17, r: 13, fill: INK.brass, stroke: INK.brassDark, 'stroke-width': 1.5 }), svg('circle', { cx: X0 - 2, cy: TOP + PINS * U + 20, r: 5, fill: '#172a39' })); }
  if (kind === 'round') return svg('g', { class: 'r-keyart' }, svg('path', { d: 'M46 74v28M37 95h18', stroke: INK.brass, 'stroke-width': 9 }), svg('circle', { cx: 46, cy: 48, r: 34, fill: INK.brass, stroke: INK.brassDark, 'stroke-width': 2 }), ...cut.flatMap((c, i) => { const [x, y] = at8(i, 27); return c ? [svg('circle', { cx: x, cy: y, r: 6, fill: '#172a39' })] : []; }), svg('circle', { cx: 46, cy: 48, r: 5, fill: INK.brassDark }));
  if (kind === 'badge') return svg('g', { class: 'r-keyart' }, svg('rect', { x: 18, y: 2, width: 56, height: 98, rx: 7, fill: '#e8dabb', stroke: INK.brassDark, 'stroke-width': 1.5 }), svg('rect', { x: 38, y: 5, width: 16, height: 4, rx: 2, fill: '#172a39' }), ...stripes(cut).map(([y, tall]) => svg('rect', { x: 25, y, width: 42, height: tall, fill: '#172a39' })));
  return svg('g', { class: 'r-keyart' }, svg('rect', { x: 16, y: 6, width: 60, height: 92, rx: 6, fill: '#e8dabb', stroke: INK.brassDark, 'stroke-width': 1.5 }), svg('path', { d: 'M22 86h48', stroke: '#a3301a', 'stroke-width': 5 }), ...cut.flatMap((c, i) => (c ? [svg('circle', { cx: 28 + (i % 3) * 18, cy: 18 + Math.floor(i / 3) * 18, r: 6, fill: '#172a39' })] : [])));
};
/** The open side of the lock, and its pins in the same order as the cuts. */
const lockArt = (kind: Kind, cut: number[]): SVGElement[] => cut.flatMap((c, i) => { if (kind === 'teeth') { const x = X0 + width(c) - 7; return [svg('rect', { x, y: TOP + i * U + 0.5, width: X0 + 50 - x, height: U - 4, rx: 2, fill: '#c9d3d6', class: 'r-pin', 'data-i': i })]; } if (kind === 'badge') { const [y, tall] = stripes(cut)[i]; return [svg('rect', { x: 24, y, width: 44, height: tall, rx: 1, fill: '#c9d3d6', class: 'r-pin', 'data-i': i })]; } if (!c) return []; const [x, y] = kind === 'round' ? at8(i, 27) : [28 + (i % 3) * 18, 18 + Math.floor(i / 3) * 18]; return [svg('circle', { cx: x, cy: y, r: kind === 'round' ? 6 : 5.5, fill: '#c9d3d6', class: 'r-pin', 'data-i': i })]; });
const WORDS: Record<Kind, { find: string; parts: string }> = { teeth: { find: 'whose teeth fill the gaps', parts: 'teeth' }, round: { find: 'with a notch for every pin', parts: 'notches' }, card: { find: 'with a hole for every pin', parts: 'holes' }, badge: { find: 'with the same thin and thick stripes', parts: 'stripes' } };

const open: Open = (job, stage, done) => {
  const kind = variant('keyring', job.seed, KINDS), s = makeRing(job.seed, rank(job.level), kind), word = WORDS[kind], admin = family(job.move) === 'become-admin', b = bench('keyring', job, stage, done, `${job.evidence?.kind === 'login' && job.evidence.lines[0]?.who ? `You hold ${job.evidence.lines[0].who.replace(/^(The|An?) /, (t) => t.toLowerCase())}. ` : ''}Open ${s.doors.length} doors: pick the key ${word.find}, then hold to turn it.`), { life } = b;
  const names = admin ? ['Guest desk', 'Tool room', 'Control desk'] : ['Front gate', 'Hall', 'Inner door'], title = h('b', { class: 'r-door' }), eye = h('span', { class: 'r-eye' }, 'Pick a key'), slot = svg('g', {}), pins = svg('g', {}), art = svg('svg', { viewBox: '0 0 92 118', 'aria-hidden': 'true' }, svg('rect', { x: 3, y: 1, width: 86, height: 100, rx: 8, fill: '#31485a', stroke: INK.brassDark, 'stroke-width': 2 }), kind === 'teeth' ? svg('path', { d: `M${X0 - 12} 101V${TOP - 8}q0-6 6-6H${X0 + 22}V101z`, fill: INK.glass }) : kind === 'round' ? svg('circle', { cx: 46, cy: 48, r: 35, fill: INK.glass }) : svg('rect', { x: 13, y: 4, width: 66, height: 95, rx: 6, fill: INK.glass }), pins, slot), lock = h('div', { class: 'r-lock' }, title, art as unknown as Node, eye), noise = gauge('Noise', 0.5), lamps = h('div', { class: 'r-lamps', role: 'img' }, ...s.doors.map(() => h('i')));
  let holding = false, moving = false, last = -1, had = -1, seen = false; const turn = holdButton(life, 'Hold to turn', (v) => { holding = v; }); turn.disabled = true;
  const keys = s.keys.map((cut, i) => { const el = h('button', { class: 'r-key', type: 'button', 'aria-label': `Key ${i + 1}, ${word.parts} ${cut.join(' ')}` }), a = svg('svg', { viewBox: kind === 'teeth' ? '10 -2 46 116' : '10 -2 72 108', 'aria-hidden': 'true' }, keyArt(kind, cut)); el.append(a); let x0 = 0, y0 = 0, far = 0;
    drag(life, el, { start(_, e) { x0 = e.clientX; y0 = e.clientY; far = 0; }, move(_, e) { if (moving) return; far = Math.hypot(e.clientX - x0, e.clientY - y0); el.style.transform = `translate(${e.clientX - x0}px, ${e.clientY - y0}px)`; el.setAttribute('data-drag', ''); }, end() { const k = el.getBoundingClientRect(), L = lock.getBoundingClientRect(), hit = k.left < L.right && k.right > L.left && k.top < L.bottom && k.bottom > L.top; el.style.transform = ''; el.removeAttribute('data-drag'); if (far > 10 && hit) push(i); } });
    life.on<MouseEvent>(el, 'click', () => { if (far <= 10) push(i); far = 0; }); return el; });
  b.root.append(h('div', { class: 'r-work' }, lock, h('div', { class: 'r-keys', role: 'group', 'aria-label': 'Stolen keys' }, ...keys)), h('div', { class: 'r-foot' }, noise.el, lamps, turn));
  const show = () => { const cut = s.keys[s.doors[Math.min(s.door, s.doors.length - 1)]]; title.textContent = s.door < s.doors.length ? names[s.door] : 'Open'; lock.setAttribute('aria-label', `Lock that needs ${word.parts} ${cut.join(' ')}`); pins.replaceChildren(...lockArt(kind, cut)); slot.replaceChildren(); [...lamps.children].forEach((l, i) => l.toggleAttribute('data-on', i < s.door)); lamps.setAttribute('aria-label', `${s.door} of ${s.doors.length} doors open`); };
  show(); keys[0].focus({ preventScroll: true });
  function push(i: number) {
    if (life.over || moving || s.door >= s.doors.length || s.inside === i) return; if (s.inside >= 0) keys[s.inside].removeAttribute('data-in'); moving = true; const good = insert(s, i), cut = s.keys[s.doors[s.door]], g = keyArt(kind, s.keys[i]); slot.replaceChildren(g); slot.classList.remove('in', 'jam'); void (slot as unknown as SVGGraphicsElement).getBoundingClientRect(); slot.classList.add(good ? 'in' : 'jam'); keys[i].setAttribute('data-in', '');
    life.later(420, () => { moving = false; noise.set(s.noise); if (good) { b.progress(); turn.disabled = false; turn.focus({ preventScroll: true }); job.sound.tap(); b.say(job.calm ? 'It fits. Hold to turn it.' : 'It fits. Turn it while the guard looks away.'); } else { [...pins.children].forEach((p) => { const k = Number(p.getAttribute('data-i')); p.setAttribute('fill', s.keys[i][k] === cut[k] ? '#74e2bd' : INK.red); }); b.say('It sticks where the pins are red. Compare again, another key fits.'); life.later(1000, () => { if (s.inside === i) { s.inside = -1; keys[i].removeAttribute('data-in'); show(); } }); } });
  }
  const end = () => { const k = ringSkill(s); b.say(s.door < s.doors.length ? 'Time is up.' : 'Every door is open.'); b.end(k, s.door < s.doors.length ? 'The guard came before the last door, and every failed try is written down in the real world too.' : s.wrong > 1 ? 'You got in, but each wrong key rattled, and a row of failed logins is one of the first things a security team looks for.' : s.noise > 0.3 ? 'You turned the key in full view, and a login at the wrong moment or place is how many break-ins are noticed.' : new Set(s.doors).size < s.doors.length ? 'One stolen key opened more than one door, and that is what happens when people use the same password twice.' : 'Every key was real, so no alarm rang, and that is why a stolen login is harder to spot than a broken lock.'); };
  const wanted = () => s.doors[Math.min(s.door, s.doors.length - 1)];
  b.assist(() => { if (s.inside >= 0 && fits(s, s.inside)) { b.say('The right key is in. Hold the button while the guard is away.'); hint(turn); return; } b.say('The dimmed keys cannot be it. Compare the others with the pins.'); keys.filter((_, i) => i !== wanted()).slice(0, Math.max(2, keys.length - 2)).forEach((k) => k.setAttribute('data-out', '')); }, () => { if (s.inside >= 0 && fits(s, s.inside)) { b.say('Press and hold the button that glows.'); hint(turn); return; } b.say('The glowing key fits.'); hint(keys[wanted()]); });
  life.tick((dt) => {
    if (life.over || !b.live) return; if (!b.root.dataset.help) keys.forEach((k) => k.removeAttribute('data-out')); const e = turnKey(s, dt, holding && !moving, job.calm), g = job.calm ? 0 : guard(s); noise.set(s.noise); if (s.inside >= 0) slot.style.setProperty('--turn', String(1 - 0.75 * clamp(s.turned / TURN))); turn.style.setProperty('--p', String(clamp(s.turned / TURN)));
    if (g !== last || s.inside !== had) { last = g; had = s.inside; lock.toggleAttribute('data-lit', !!g && s.inside >= 0); }
    const word = s.inside < 0 || moving || !fits(s, s.inside) ? 'Pick a key' : job.calm ? 'Turn it' : g ? 'Guard looks. Wait!' : 'Guard is away. Turn!'; if (eye.textContent !== word) { eye.textContent = word; eye.toggleAttribute('data-now', word.includes('Turn')); } if (e === 'seen' && !seen) { seen = true; b.say('He is looking. Let go!'); } if (!g) { if (seen && !e) b.say('He looks away. Turn it now.'); seen = false; }
    if (e === 'open') { b.progress(); const again = s.door < s.doors.length && s.doors[s.door] === s.doors[s.door - 1]; job.sound.good(); holding = false; turn.removeAttribute('data-down'); turn.disabled = true; keys.forEach((k) => k.removeAttribute('data-in')); show(); if (s.door >= s.doors.length) end(); else { b.say(again ? 'Next door. Does the same key fit here too?' : 'Next door. Find its key.'); keys[0].focus({ preventScroll: true }); } }
    else if (b.timed && s.time > [0, 75, 65][b.level]) end();
  });
  return stopper(b);
};
export const keyring: Tool = { id: 'keyring', name: 'Key ring', what: 'Tries stolen logins on doors, like keys on a lock.', side: 'attacker', icon: 'M8 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM11 10.5l5.5 5.5M14 13.5l-1.8 1.8M16.5 16l-1.5 1.5', fits: (m) => redTool(m) === 'keyring', open };
