import { h } from '../../ui/dom';
import { dice, gauge, shuffle } from '../kit';
import { family, redTool } from './match';
import { bench, clamp, drag, holdButton, INK, rank, stopper, svg, type Open, type Tool } from './shared';

/** Compare the cut of a stolen key with the open side of a lock, push it in, and turn it while the guard looks away. */

export interface Ring { keys: number[][]; doors: number[]; door: number; inside: number; turned: number; noise: number; time: number; period: number; offset: number; wrong: number }
export const PINS = 5, TURN = 1.3, WATCHED = 0.36;

export function makeRing(seed: number, level: 0 | 1 | 2): Ring {
  const r = dice(seed), n = [4, 5, 6][level], keys: number[][] = [], differ = (a: number[], b: number[]) => a.filter((x, i) => x !== b[i]).length;
  while (keys.length < n) { const k = Array.from({ length: PINS }, () => 1 + Math.floor(r() * 4)); if (keys.every((o) => differ(o, k) >= [3, 2, 1][level]) && new Set(k).size > 1) keys.push(k); }
  // One password that opens two doors is the whole point, so one key always fits twice.
  const [a, b] = shuffle(keys.map((_, i) => i), r); return { keys, doors: level === 0 ? [a, a] : level === 1 ? [a, b, a] : shuffle([a, a, b], r), door: 0, inside: -1, turned: 0, noise: 0, time: 0, period: [5.6, 5, 4.4][level], offset: r() * 2, wrong: 0 };
}
/** 0 while the guard looks away, 1 while the light is on the door. */
export const guard = (s: Ring) => ((s.time + s.offset) / s.period) % 1 > 1 - WATCHED ? 1 : 0;
export const fits = (s: Ring, key: number) => key === s.doors[s.door];
export function insert(s: Ring, key: number): boolean { s.inside = key; s.turned = 0; if (fits(s, key)) return true; s.wrong++; s.noise = clamp(s.noise + 0.16); return false; }
export function turnKey(s: Ring, dt: number, holding: boolean, calm = false): 'seen' | 'open' | undefined {
  s.time += dt; if (!holding || s.inside < 0 || !fits(s, s.inside)) return; if (!calm && guard(s)) { s.noise = clamp(s.noise + dt * 0.42); s.turned += dt * 0.5; } else s.turned += dt;
  if (s.turned < TURN) return !calm && guard(s) ? 'seen' : undefined; s.door++; s.inside = -1; s.turned = 0; return 'open';
}
export const ringSkill = (s: Ring) => clamp((s.door / s.doors.length) * (1 - 0.85 * s.noise));

const U = 13, X0 = 28, TOP = 14; const width = (d: number) => 7 + d * 5;
/** The blade points up and the cuts are on its right side, in the same direction as the lock. */
const keyArt = (cut: number[]) => { let d = `M${X0 - 8} ${TOP - 6}L${X0 + 2} ${TOP - 12}`; cut.forEach((c, i) => { d += `L${X0 + width(c) - 8} ${TOP + i * U}V${TOP + i * U + U - 3}`; }); d += `L${X0 + 4} ${TOP + PINS * U + 5}H${X0 - 8}z`; return svg('g', { class: 'r-keyart' }, svg('path', { d, fill: INK.brass, stroke: INK.brassDark, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }), svg('circle', { cx: X0 - 2, cy: TOP + PINS * U + 17, r: 13, fill: INK.brass, stroke: INK.brassDark, 'stroke-width': 1.5 }), svg('circle', { cx: X0 - 2, cy: TOP + PINS * U + 20, r: 5, fill: '#172a39' })); };

const open: Open = (job, stage, done) => {
  const s = makeRing(job.seed, rank(job.level)), admin = family(job.move) === 'become-admin', b = bench('keyring', job, stage, done, job.evidence?.kind === 'login' && job.evidence.lines[0]?.who ? `You hold ${job.evidence.lines[0].who.replace(/^(The|An?) /, (t) => t.toLowerCase())}. Pick the key whose teeth fill the gaps.` : 'Pick the key whose teeth fill the gaps in the lock.'), { life } = b;
  const names = admin ? ['Guest desk', 'Tool room', 'Control desk'] : ['Front gate', 'Hall', 'Inner door'], title = h('b', { class: 'r-door' }), eye = h('span', { class: 'r-eye' }, 'Pick a key'), slot = svg('g', {}), pins = svg('g', {}), art = svg('svg', { viewBox: '0 0 92 118', 'aria-hidden': 'true' }, svg('rect', { x: 3, y: 1, width: 86, height: 100, rx: 8, fill: '#31485a', stroke: INK.brassDark, 'stroke-width': 2 }), svg('path', { d: `M${X0 - 12} 101V${TOP - 8}q0-6 6-6H${X0 + 22}V101z`, fill: INK.glass }), pins, slot), lock = h('div', { class: 'r-lock' }, title, art as unknown as Node, eye), noise = gauge('Noise', 0.5), lamps = h('div', { class: 'r-lamps', role: 'img' }, ...s.doors.map(() => h('i')));
  let holding = false, moving = false, last = -1, had = -1, seen = false; const turn = holdButton(life, 'Hold to turn', (v) => { holding = v; }); turn.disabled = true;
  const keys = s.keys.map((cut, i) => { const el = h('button', { class: 'r-key', type: 'button', 'aria-label': `Key ${i + 1}, cuts ${cut.join(' ')}` }), a = svg('svg', { viewBox: '10 -2 46 116', 'aria-hidden': 'true' }, keyArt(cut)); el.append(a); let x0 = 0, y0 = 0, far = 0;
    drag(life, el, { start(_, e) { x0 = e.clientX; y0 = e.clientY; far = 0; }, move(_, e) { if (moving) return; far = Math.hypot(e.clientX - x0, e.clientY - y0); el.style.transform = `translate(${e.clientX - x0}px, ${e.clientY - y0}px)`; el.setAttribute('data-drag', ''); }, end() { const k = el.getBoundingClientRect(), L = lock.getBoundingClientRect(), hit = k.left < L.right && k.right > L.left && k.top < L.bottom && k.bottom > L.top; el.style.transform = ''; el.removeAttribute('data-drag'); if (far > 10 && hit) push(i); } });
    life.on<MouseEvent>(el, 'click', () => { if (far <= 10) push(i); far = 0; }); return el; });
  b.root.append(h('div', { class: 'r-work' }, lock, h('div', { class: 'r-keys', role: 'group', 'aria-label': 'Stolen keys' }, ...keys)), h('div', { class: 'r-foot' }, noise.el, lamps, turn));
  const show = () => { const cut = s.keys[s.doors[Math.min(s.door, s.doors.length - 1)]]; title.textContent = s.door < s.doors.length ? names[s.door] : 'Open'; lock.setAttribute('aria-label', `Lock with gaps ${cut.join(' ')}`); pins.replaceChildren(...cut.map((c, i) => { const x = X0 + width(c) - 7; return svg('rect', { x, y: TOP + i * U + 0.5, width: X0 + 36 + 14 - x, height: U - 4, rx: 2, fill: '#c9d3d6', class: 'r-pin' }); })); slot.replaceChildren(); [...lamps.children].forEach((l, i) => l.toggleAttribute('data-on', i < s.door)); lamps.setAttribute('aria-label', `${s.door} of ${s.doors.length} doors open`); };
  show(); keys[0].focus({ preventScroll: true });
  function push(i: number) {
    if (life.over || moving || s.door >= s.doors.length || s.inside === i) return; if (s.inside >= 0) keys[s.inside].removeAttribute('data-in'); moving = true; const good = insert(s, i), cut = s.keys[s.doors[s.door]], g = keyArt(s.keys[i]); slot.replaceChildren(g); slot.classList.remove('in', 'jam'); void (slot as unknown as SVGGraphicsElement).getBoundingClientRect(); slot.classList.add(good ? 'in' : 'jam'); keys[i].setAttribute('data-in', '');
    life.later(420, () => { moving = false; noise.set(s.noise); if (good) { turn.disabled = false; turn.focus({ preventScroll: true }); job.sound.tap(); b.say(job.calm ? 'It fits. Hold to turn it.' : 'It fits. Turn it while the guard looks away.'); } else { [...pins.children].forEach((p, k) => p.setAttribute('fill', s.keys[i][k] === cut[k] ? '#74e2bd' : INK.red)); b.say('It sticks. Red pins do not match.'); life.later(1000, () => { if (s.inside === i) { s.inside = -1; keys[i].removeAttribute('data-in'); show(); } }); } });
  }
  const end = () => { const k = ringSkill(s); b.end(k, s.door < s.doors.length ? 'The guard came before the last door, and every failed try is written down in the real world too.' : s.wrong > 1 ? 'You got in, but each wrong key rattled, and a row of failed logins is one of the first things a security team looks for.' : s.noise > 0.3 ? 'You turned the key in full view, and a login at the wrong moment or place is how many break-ins are noticed.' : 'One stolen key opened more than one door, and that is what happens when people use the same password twice.'); };
  life.tick((dt) => {
    if (life.over || !b.live) return; const e = turnKey(s, dt, holding && !moving, job.calm), g = job.calm ? 0 : guard(s); noise.set(s.noise); if (s.inside >= 0) slot.style.setProperty('--turn', String(1 - 0.75 * clamp(s.turned / TURN))); turn.style.setProperty('--p', String(clamp(s.turned / TURN)));
    if (g !== last || s.inside !== had) { last = g; had = s.inside; lock.toggleAttribute('data-lit', !!g && s.inside >= 0); }
    const word = s.inside < 0 || moving || !fits(s, s.inside) ? 'Pick a key' : job.calm ? 'Turn it' : g ? 'Guard looks. Wait!' : 'Guard is away. Turn!'; if (eye.textContent !== word) { eye.textContent = word; eye.toggleAttribute('data-now', word.includes('Turn')); } if (e === 'seen' && !seen) { seen = true; b.say('He is looking. Let go!'); } if (!g) seen = false;
    if (e === 'open') { const again = s.door < s.doors.length && s.doors[s.door] === s.doors[s.door - 1]; job.sound.good(); holding = false; turn.removeAttribute('data-down'); turn.disabled = true; keys.forEach((k) => k.removeAttribute('data-in')); show(); if (s.door >= s.doors.length) end(); else { b.say(again ? 'Next door. Does the same key fit here too?' : 'Next door. Find its key.'); keys[0].focus({ preventScroll: true }); } }
    else if (!job.calm && s.time > 45) end();
  });
  return stopper(b);
};
export const keyring: Tool = { id: 'keyring', name: 'Key ring', what: 'Tries stolen logins on doors, like keys on a lock.', side: 'attacker', icon: 'M8 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM11 10.5l5.5 5.5M14 13.5l-1.8 1.8M16.5 16l-1.5 1.5', fits: (m) => redTool(m) === 'keyring', open };
