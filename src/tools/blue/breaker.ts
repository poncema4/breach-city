import { h } from '../../ui/dom';
import { HOSTS } from '../../sim/world';
import { dice, shuffle } from '../kit';
import type { Tool } from '../types';
import { bench, clamp, covers, drag, draw, guide, LEVELS, paint, shake } from './parts';

/** The breaker: one heavy switch cuts a machine off. Quick on purpose, because every minute counts. */

export interface Board { ids: string[]; right: number; /** Which lever the cable of each machine ends at. */ ends: number[] }
/** The machine and its neighbors with the most similar names. */
export function board(seed: number, level: 0 | 1 | 2, id: string): Board {
  const r = dice(seed), me = HOSTS.find((x) => x.id === id) ?? HOSTS[0], near = shuffle(HOSTS.filter((x) => x.id !== me.id && x.segment === me.segment), r).sort((a, b) => Number(b.dept === me.dept) - Number(a.dept === me.dept)), ids = shuffle([me.id, ...near.slice(0, 2).map((x) => x.id)], r);
  const right = ids.indexOf(me.id); let ends = shuffle([0, 1, 2], r); if (level > 0) while (ends[right] === right) ends = shuffle([0, 1, 2], r);
  return { ids, right, ends };
}
export const breakerSkill = (wrong: number, slips: number, late: number) => clamp(1 - wrong * 0.45 - slips * 0.12 - late * 0.1, 0.1);
export const rejoinSkill = (rushed: boolean) => (rushed ? 0.3 : 1);
/** "FIN-03", "the file server", "the HR system". */
const the = (n: string) => (/^[A-Z]{3}-\d/.test(n) ? n : `the ${/^[A-Z]{2}/.test(n) ? n : n[0].toLowerCase() + n.slice(1)}`);

export const breaker: Tool = {
  id: 'breaker', name: 'Breaker', what: 'A heavy switch that takes one machine off the network, or lets it back on.', side: 'defender', icon: 'M6 17h8M10 17v-5M10 12l5-8M7 12h6M4 4h4v4H4z',
  fits: covers(['cut-off', 'reconnect'], /^(isolate|reconnect):/),
  open(job, stage, done) {
    const back = job.move.family === 'reconnect' || /^reconnect/.test(job.move.id), id = job.to?.id ?? job.move.to ?? HOSTS[0].id, p = back ? { ids: [id], right: 0, ends: [0] } : board(job.seed, LEVELS[job.level], id), host = (x: string) => HOSTS.find((q) => q.id === x) ?? HOSTS[0];
    const b = bench(job, stage, done, 'breaker', back ? 'Push the lever up. Stop at the middle notch until the test lamp has checked it, then push on.' : `Follow the cable from ${the(host(id).name)} to its lever, and pull that one down.`);
    let wrong = 0, slips = 0, seconds = 0; b.frames((dt) => { if (b.begun) seconds += dt; });
    const units = p.ends.map((_, spot) => p.ids[p.ends.indexOf(spot)]).map((x, spot) => {
      const q = host(x), lever = h('button', { class: 'w-lever', 'aria-label': `${back ? '' : `Lever ${spot + 1}. Its cable leads to `}${q.name}. ${q.about}. ${back ? 'Off' : 'On'}. ${back ? 'Up arrow pushes the lever.' : 'Down arrow pulls the lever.'}` }, h('i')), lamps = h('span', { class: 'w-lamps', 'aria-hidden': 'true' }, ...Array.from({ length: back ? 1 : clamp(job.move.disruption ?? 1, 1, 3) * 2 - 1 }, () => h('i')));
      const el = h('div', { class: 'w-unit' }, back && h('b', {}, q.name), h('div', { class: 'w-slot' }, h('u'), h('u'), back && h('u', { class: 'mid' }), lever), back && lamps, back && h('small', {}, q.about)); return { el, lever, lamps, x: back ? 1 : 0, id: x };
    });
    const travel = () => Math.max(60, (units[0].lever.parentElement?.clientHeight ?? 146) - 60);
    const show = (k: typeof units[number]) => { k.lever.style.transform = `translateY(${k.x * travel()}px)`; k.el.classList.toggle('off', k.x > 0.55); k.lamps.parentElement?.classList.toggle('off', k.x > 0.55); };
    if (!back) {
      // Three cables cross on their way down, so the eye has to follow the right one.
      const cable = draw('0 0 300 100', '', 'w-cables'), way = (from: number, to: number, i: number) => { const a = 50 + from * 100, z = 50 + to * 100, bow = [34, -30, 26][i]; return `M${a} 0C${a} 34 ${a + bow} 30 ${(a + z) / 2} 50S${z} 66 ${z} 100`; }; cable.setAttribute('preserveAspectRatio', 'none');
      p.ids.forEach((_, i) => { paint(cable, 'path', { d: way(i, p.ends[i], i), class: 'back' }); paint(cable, 'path', { d: way(i, p.ends[i], i), class: `c${job.level === 'expert' ? 0 : i}` }); });
      b.root.append(h('div', { class: 'w-tops' }, ...p.ids.map((x) => { const k = units.find((q) => q.id === x)!; return h('div', { class: 'w-top', 'data-me': x === id }, h('b', {}, host(x).name), h('small', {}, host(x).about), k.lamps); })), cable);
    }
    b.root.append(h('div', { class: 'w-board', 'data-n': units.length }, ...units.map((k) => k.el)));
    if (back) guide(b, b.root.lastElementChild as HTMLElement, [50, 74], [50, 44]); else guide(b, b.root.children[1] as HTMLElement, [(p.right + 0.5) * 33.3, 30], [(p.right + 0.5) * 33.3, 125]);
    const cut = (k: typeof units[number]) => {
      if (b.over) return;
      if (k.id !== id) { wrong++; k.x = 0; show(k); k.el.classList.add('spark'); b.after(500, () => k.el.classList.remove('spark')); shake(b, k.el); job.sound.bad(); b.say(`That was ${the(host(k.id).name)}, so people there just lost their work. Follow the cable from ${the(host(id).name)}.`); if (wrong > 2) b.end(breakerSkill(wrong, slips, 0), 'You pulled the wrong levers first, and honest people lost their work. In a hurry, following the cable once more is the fastest way.'); return; }
      k.x = 1; show(k); k.el.classList.add('hit'); const late = seconds > 9 && !job.calm ? 1 : 0;
      b.end(breakerSkill(wrong, slips, late), wrong ? 'You cut the wrong machine before the right one. The switch is quick, so take the one second to follow the cable.' : 'One clean pull. The machine keeps running, so its traces stay safe, but nobody can steer it from outside any more.', 550);
    };
    let testing = 0, tested = false, rushed = false; const lamp = back ? h('p', { class: 'w-test k-screen', role: 'status' }, 'Test lamp is off') : null; if (lamp) b.root.append(lamp);
    const rejoin = (k: typeof units[number]) => { if (b.over) return; k.x = 0; show(k); k.el.classList.add('hit'); rushed = !tested; b.end(rejoinSkill(rushed), rushed ? 'You pushed it straight back in without a test. If anything is still hiding there, it is on your network again.' : 'You let it run on the test line first. A machine that comes back should prove itself before the others can reach it.', 700); };
    if (back) b.frames((dt) => { const k = units[0], near = Math.abs(k.x - 0.5) < 0.13; if (b.over || tested) return; testing = near ? testing + dt : 0; lamp!.textContent = near ? `Testing on a separate line. ${'.'.repeat(1 + Math.floor(testing * 3) % 3)}` : 'Test lamp is off'; k.el.classList.toggle('testing', near); if (testing > 1.3) { tested = true; k.el.classList.add('tested'); lamp!.textContent = 'Test done. Push it all the way up.'; job.sound.tap(); } });
    units.forEach((k) => {
      let base = 0, spent = false;
      drag(b, k.lever, { down() { base = k.x; spent = false; k.lever.classList.add('held'); }, move(q) {
        if (spent) return; // one press, one pull
        let x = clamp(base + q.dy / travel()); if (back && !tested && testing < 1.3 && x < 0.5 && base >= 0.5 && q.dy > -travel() * 0.88) x = 0.5; // the notch holds a gentle hand
        k.x = x; show(k); if (!back && x > 0.94) { k.lever.classList.remove('held'); spent = true; cut(k); } else if (back && x < 0.05) rejoin(k);
      }, up(q) { k.lever.classList.remove('held'); if (b.over || spent) return; if (back) { k.x = Math.abs(k.x - 0.5) < 0.2 ? 0.5 : k.x < 0.3 ? 0 : 1; show(k); if (k.x === 0) rejoin(k); return; } if (k.x > 0.12 && q.moved) { slips++; b.say('It sprang back. Pull it all the way down in one go.'); } k.x = 0; show(k); } });
      b.on(k.lever, 'keydown', (e: KeyboardEvent) => {
        const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (side) { e.preventDefault(); units[(units.indexOf(k) + side + units.length) % units.length].lever.focus(); return; }
        if (e.key === (back ? 'ArrowUp' : 'ArrowDown') || ((e.key === 'Enter' || e.key === ' ') && !e.repeat)) { e.preventDefault(); if (b.over) return; const step = back ? 0.5 : 0.34; if (back && e.repeat) return; k.x = back ? k.x - step : k.x + step; if (back && k.x > 0.1 || !back && k.x < 0.99) { show(k); job.sound.tap(); } else if (back) rejoin(k); else cut(k); }
      });
      show(k);
    });
    units[0].lever.focus({ preventScroll: true });
    return { stop: b.stop };
  },
};
