import { h } from '../../ui/dom';
import { HOSTS } from '../../sim/world';
import { dice, shuffle } from '../kit';
import type { Tool, ToolJob } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, paint, shake } from './parts';
import { turn } from './variety';

/** The breaker: one heavy switch cuts a machine off. Quick on purpose, because every minute counts. */

export interface Board { ids: string[]; right: number; /** Which lever the cable of each machine ends at. */ ends: number[] }
/** The machine and its neighbors with the most similar names. */
export function board(seed: number, level: 0 | 1 | 2, id: string): Board {
  const r = dice(seed), me = HOSTS.find((x) => x.id === id) ?? HOSTS[0], near = shuffle(HOSTS.filter((x) => x.id !== me.id && x.segment === me.segment), r).sort((a, b) => Number(b.dept === me.dept) - Number(a.dept === me.dept)), ids = shuffle([me.id, ...near.slice(0, 2).map((x) => x.id)], r);
  const right = ids.indexOf(me.id); let ends = shuffle([0, 1, 2], r); if (level > 0) while (ends[right] === right) ends = shuffle([0, 1, 2], r);
  return { ids, right, ends };
}
export const breakerSkill = (wrong: number, slips: number) => clamp(1 - wrong * 0.4 - Math.max(0, slips - 1) * 0.05, 0.1);
export const rejoinSkill = (rushed: number) => [1, 0.6, 0.35][Math.min(2, rushed)];
/** Cutting off: hanging cables, a wall with pipes, or levers without a sign that blink when you test them. Coming back: a lever, a plug or a dial. */
export const FACES = ['cables', 'pipes', 'test'] as const, BACK = ['lever', 'plug', 'dial'] as const;
/** The pipes turn on heights of their own, and leave a little to the right of where others arrive, so no two ever lie on each other. */
export const pipes = (ends: number[]): string[] => ends.map((z, i) => `M${36 + i * 100} 0V${22 + ((i * 2 + ends[0]) % 3) * 28}H${64 + z * 100}V100`);
/** "FIN-03", "the file server", "the HR system". */
const the = (n: string) => (/^[A-Z]{3}-\d/.test(n) ? n : `the ${/^[A-Z]{2}/.test(n) ? n : n[0].toLowerCase() + n.slice(1)}`);

export const breaker: Tool = {
  id: 'breaker', name: 'Breaker', what: 'A heavy switch that takes one machine off the network, or lets it back on.', side: 'defender', icon: 'M6 17h8M10 17v-5M10 12l5-8M7 12h6M4 4h4v4H4z',
  fits: covers(['cut-off', 'reconnect'], /^(isolate|reconnect):/),
  open(job, stage, done) { return job.move.family === 'reconnect' || /^reconnect/.test(job.move.id) ? rejoin(job, stage, done) : cutOff(job, stage, done); },
};
const hostOf = (x: string) => HOSTS.find((q) => q.id === x) ?? HOSTS[0];

function cutOff(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const id = job.to?.id ?? job.move.to ?? HOSTS[0].id, p = board(job.seed, LEVELS[job.level], id), face = FACES[turn('breaker', job.seed, 3)], me = the(hostOf(id).name), goal = p.ends[p.right];
  const b = bench(job, stage, done, `breaker b-${face}`, { cables: `Follow the cable from ${me} down to its lever. Pull that lever all the way to cut it off.`, pipes: `Follow the pipe from ${me} down to its lever. Pull that lever all the way to cut it off.`, test: `Press the test buttons and see which one makes ${me} blink. Then pull the lever above that button.` }[face]);
  let wrong = 0, slips = 0; const ids = p.ends.map((_, spot) => p.ids[p.ends.indexOf(spot)]), lamps = p.ids.map(() => h('span', { class: 'w-lamps', 'aria-hidden': 'true' }, ...Array.from({ length: clamp(job.move.disruption ?? 1, 1, 3) * 2 - 1 }, () => h('i'))));
  const tops = p.ids.map((x, i) => h('div', { class: 'w-top', 'data-me': x === id }, h('b', {}, hostOf(x).name), h('small', {}, hostOf(x).about), lamps[i])), known = new Set<number>(), said = h('p', { class: 'sr', role: 'status' });
  const units = ids.map((x, spot) => {
    const lever = h('button', { class: 'w-lever', 'aria-label': `Lever ${spot + 1}. ${face === 'test' ? 'Not tested yet' : `Its ${face === 'pipes' ? 'pipe' : 'cable'} leads to ${hostOf(x).name}`}. Down arrow pulls it.` }, h('i'));
    const test = h('button', { class: 'k-key w-try', 'aria-label': `Test lever ${spot + 1}`, onclick: () => blink(spot) }, 'Test'); return { el: h('div', { class: 'w-unit' }, h('div', { class: 'w-slot' }, h('u'), h('u'), lever), face === 'test' && test), lever, test, x: 0, id: x };
  });
  const blink = (spot: number) => { if (b.over) return; const i = p.ids.indexOf(ids[spot]); tops.forEach((x, k) => x.classList.toggle('blink', k === i)); job.sound.tap(); if (!known.has(spot)) { known.add(spot); b.progress(); } units[spot].lever.setAttribute('aria-label', `Lever ${spot + 1}. It makes ${hostOf(ids[spot]).name} blink. Down arrow pulls it.`); said.textContent = `${hostOf(ids[spot]).name} blinks.`; };
  const travel = () => Math.max(60, (units[0].lever.parentElement?.clientHeight ?? 146) - 60), show = (k: typeof units[number]) => { k.lever.style.transform = `translateY(${k.x * travel()}px)`; k.el.classList.toggle('off', k.x > 0.55); tops[p.ids.indexOf(k.id)].classList.toggle('off', k.x > 0.55); };
  const cable = draw('0 0 300 100', '', 'w-cables'), hang = (from: number, to: number, i: number) => { const x = 50 + from * 100, z = 50 + to * 100, bow = [34, -30, 26][i]; return `M${x} 0C${x} 34 ${x + bow} 30 ${(x + z) / 2} 50S${z} 66 ${z} 100`; }, paths = face === 'pipes' ? pipes(p.ends) : p.ids.map((_, i) => hang(i, p.ends[i], i));
  cable.setAttribute('preserveAspectRatio', 'none'); const wires = face === 'test' ? [] : paths.map((d, i) => { const one = paint(cable, 'g', { class: `c${job.level === 'expert' ? 0 : i}` }); for (const part of ['back', 'side', 'body', 'weave', 'shine']) paint(one, 'path', { d, class: part }); return one; }); // round, with a dark side and a shine
  b.root.append(h('div', { class: 'w-tops' }, ...tops), ...(face === 'test' ? [] : [cable as unknown as HTMLElement]), h('div', { class: 'w-board', 'data-n': 3 }, ...units.map((k) => k.el)), said);
  if (face === 'test') guide(b, units[0].el, [50, 88], 'press'); else guide(b, b.root.children[1] as HTMLElement, [(p.right + 0.5) * 33.3, 30], [(p.right + 0.5) * 33.3, 125]);
  const cut = (k: typeof units[number]) => {
    if (b.over) return;
    if (k.id !== id) { wrong++; k.x = 0; show(k); k.el.classList.add('spark'); b.after(500, () => k.el.classList.remove('spark')); shake(b, k.el); job.sound.bad(); b.say(`That was ${the(hostOf(k.id).name)}, so people there just lost their work. You need ${me}.`); if (wrong >= 2) b.after(700, () => b.stuck()); return; }
    k.x = 1; show(k); k.el.classList.add('hit'); b.end(b.grade(breakerSkill(wrong, slips)), wrong ? 'You cut the wrong machine before the right one. The switch is quick, so take the one second to check the line.' : 'One clean pull. The machine keeps running, so its traces stay safe, but nobody can steer it from outside any more.', 550);
  };
  units.forEach((k, spot) => {
    let base = 0, spent = false;
    drag(b, k.lever, { down() { base = k.x; spent = false; k.lever.classList.add('held'); }, move(q) { if (spent) return; k.x = clamp(base + q.dy / travel()); show(k); if (k.x > 0.9) { k.lever.classList.remove('held'); spent = true; cut(k); } }, // one press, one pull
      up(q) { k.lever.classList.remove('held'); if (b.over || spent) return; if (k.x > 0.12 && q.moved) { slips++; b.say('It sprang back. Pull it all the way down in one go.'); } k.x = 0; show(k); } });
    b.on(k.lever, 'keydown', (e: KeyboardEvent) => {
      const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (side) { e.preventDefault(); units[(spot + side + units.length) % units.length].lever.focus(); return; }
      if (face === 'test' && e.key.toLowerCase() === 't') { blink(spot); return; }
      if (e.key === 'ArrowDown' || ((e.key === 'Enter' || e.key === ' ') && !e.repeat)) { e.preventDefault(); if (b.over) return; k.x += 0.34; if (k.x < 0.99) { show(k); job.sound.tap(); } else cut(k); }
    });
    show(k);
  });
  b.help(() => (face === 'test' ? { say: `One of the three buttons makes ${me} blink above.`, ring: units.map((k) => k.test) } : { say: `Start at the yellow plate and go down slowly. Where two cross, keep going the same way.`, ring: tops[p.right] }), () => { wires.forEach((w, i) => w.classList.toggle('dim', i !== p.right)); if (face === 'test') blink(goal); return { say: 'This is the lever. Pull it all the way down.', ring: units[goal].lever }; });
  (face === 'test' ? units[0].test : units[0].lever).focus({ preventScroll: true }); return { stop: b.stop };
}

/** Back on the network in two steps: first a line of its own for a test, and then the others. */
function rejoin(job: ToolJob, stage: HTMLElement, done: Parameters<Tool['open']>[2]) {
  const id = job.to?.id ?? job.move.to ?? HOSTS[0].id, face = BACK[turn('rejoin', job.seed, 3)], q0 = hostOf(id), b = bench(job, stage, done, `breaker b-re${face}`, { lever: `Push the lever of ${the(q0.name)} up to the middle and let the test run. Then push it to the top.`, plug: `Put the plug of ${the(q0.name)} in the test socket and let the test run. Then put it in the network socket.`, dial: `Turn the dial of ${the(q0.name)} to Test and wait for the lamp. Then turn it to On.` }[face]);
  let at = 0, testing = 0, tested = false; // 0 off, 1 test, 2 on
  const lamp = h('p', { class: 'w-test k-screen', role: 'status' }, 'Off. Test comes first'), NAME = ['Off', 'Test', 'On'];
  const say = () => { lamp.textContent = tested ? 'Test done. Now connect it' : at === 1 ? `Testing on a line of its own${'.'.repeat(1 + (Math.floor(testing * 3) % 3))}` : 'Off. Test comes first'; };
  let show = () => {};
  const move = (to: number): boolean => {
    if (b.over || to === at) return true;
    if (to === 2) { if (!tested) { if (at !== 1) { at = 1; show(); } job.sound.bad(); shake(b, lamp); b.say('The test has to finish first. Wait for the lamp.'); rushed++; return false; } at = 2; show(); b.end(b.grade(rejoinSkill(rushed)), rushed ? 'You wanted to skip the test, and the safety catch held. If anything still hides in there, it would be on your network again.' : 'You let it run on the test line first. A machine that comes back should prove itself before the others can reach it.', 700); return true; }
    at = to; job.sound.tap(); b.progress(); show(); return true;
  };
  let rushed = 0; const plate = h('b', { class: 'w-plate' }, q0.name), body = h('div', { class: `w-back ${face}` });
  if (face === 'lever') {
    const lever = h('button', { class: 'w-lever', 'data-raw': true, 'aria-label': `Lever of ${q0.name}. Up arrow pushes it.` }, h('i')), slot = h('div', { class: 'w-slot' }, h('u'), h('u'), h('u', { class: 'mid' }), lever), travel = () => Math.max(60, (slot.clientHeight || 146) - 60), put = (x: number) => { lever.style.transform = `translateY(${x * travel()}px)`; }; let base = 1;
    show = () => put(1 - at / 2); body.append(h('div', { class: 'w-unit' }, plate, slot), h('p', { class: 'w-steps' }, h('span', {}, 'On'), h('span', {}, 'Test'), h('span', {}, 'Off')));
    drag(b, lever, { down() { base = 1 - at / 2; lever.classList.add('held'); }, move(q) { put(clamp(base + q.dy / travel(), tested ? 0 : 0.42, 1)); }, up(q) { lever.classList.remove('held'); if (!q.moved) { move(Math.min(2, at + 1)); show(); return; } const x = clamp(base + q.dy / travel()); move(x < 0.25 ? 2 : x < 0.78 ? 1 : 0); show(); } });
    b.on(lever, 'keydown', (e: KeyboardEvent) => { if (['ArrowUp', 'Enter', ' '].includes(e.key) && !e.repeat) { e.preventDefault(); move(Math.min(2, at + 1)); } else if (e.key === 'ArrowDown') { e.preventDefault(); move(Math.max(0, at - 1)); } }); guide(b, slot, [50, 82], [50, 50]);
  } else if (face === 'plug') {
    const sockets = [1, 2].map((n) => h('button', { class: 'w-socket', 'aria-label': n === 1 ? 'Test socket' : 'Network socket', onclick: () => move(n) }, h('i'), h('span', {}, n === 1 ? 'Test' : 'Network'))), plug = h('div', { class: 'w-plug', 'aria-hidden': 'true' }, h('i')); body.append(plate, h('div', { class: 'w-sockets' }, h('div', { class: 'w-dock' }, plug, h('span', {}, 'Plug')), ...sockets));
    show = () => { plug.style.transform = ''; (at === 0 ? body.querySelector('.w-dock') : sockets[at - 1])!.prepend(plug); }; const over = (x: number, y: number) => sockets.findIndex((el) => { const q = el.getBoundingClientRect(); return x > q.left - 8 && x < q.right + 8 && y > q.top - 8 && y < q.bottom + 8; });
    drag(b, plug, { move(q) { plug.style.transform = `translate(${q.dx}px, ${q.dy}px)`; const i = over(q.x, q.y); sockets.forEach((x, k) => x.classList.toggle('near', k === i)); }, up(q) { sockets.forEach((x) => x.classList.remove('near')); const i = q.moved ? over(q.x, q.y) : -1; plug.style.transform = ''; if (i >= 0) move(i + 1); } }); guide(b, body, [18, 62], [50, 62]);
  } else {
    const knob = h('button', { class: 'w-dial', role: 'slider', 'data-raw': true, 'aria-label': `Dial of ${q0.name}`, 'aria-valuemin': 0, 'aria-valuemax': 2, 'aria-valuenow': 0 }, h('i')), marks = NAME.map((n, i) => h('button', { class: `w-mark m${i}`, onclick: () => move(i) }, n)); body.append(plate, h('div', { class: 'w-face' }, ...marks, knob));
    show = () => { knob.style.transform = `rotate(${(at - 1) * 62}deg)`; knob.setAttribute('aria-valuenow', String(at)); knob.setAttribute('aria-valuetext', NAME[at]); marks.forEach((m, i) => m.classList.toggle('on', i === at)); };
    drag(b, knob, { up(q) { if (!q.moved) { move(Math.min(2, at + 1)); return; } const x = knob.getBoundingClientRect(), a = Math.atan2(q.x - x.left - x.width / 2, x.top + x.height / 2 - q.y); move(a < -0.5 ? 0 : a > 0.5 ? 2 : 1); } });
    b.on(knob, 'keydown', (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowUp: 1, Enter: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d && !e.repeat) { e.preventDefault(); move(clamp(at + d, 0, 2)); } }); guide(b, body, [34, 40], [50, 30]);
  }
  b.root.append(body, lamp); show(); say();
  b.frames((dt) => { if (b.over || tested || at !== 1) return; testing += dt; if (testing > 1.3) { tested = true; b.root.classList.add('tested'); job.sound.tap(); b.progress(); } say(); });
  b.help(() => ({ say: tested ? 'The test is done. The last step connects it.' : at === 1 ? 'Leave it there. The test takes a moment.' : 'Test comes before On.', ring: lamp }), () => ({ say: at === 0 ? 'Move it one step, to Test.' : tested ? 'Move it one step more.' : 'Wait for the lamp.', ring: body }));
  body.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); return { stop: b.stop };
}
