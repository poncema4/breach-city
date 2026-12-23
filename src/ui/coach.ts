import { h } from './dom';

export interface Tip { /** Element to point at. Left out: the city itself. */ at?: string; title: string; text: string; /** On phones: the tab that shows it. */ tab?: 'story' | 'moves' }

export const TIPS: Record<'attacker' | 'prepare' | 'alert', Tip[]> = {
  attacker: [
    { at: '#ui .left', tab: 'story', title: 'What just happened', text: 'This side tells the story. It also shows what is left to do and which logins you have stolen.' },
    { at: '#ui .right', tab: 'moves', title: 'A colleague helps', text: 'On the guided level you get advice here. Show me takes you to the right place. You can also ask a question at any time.' },
    { at: '#ui .belt', tab: 'moves', title: 'Your tools', text: 'Pick up a tool, then point it at a glowing building and do the job by hand. Neat work is quiet work.' },
    { at: '#ui .meter', title: 'Do not fill this bar', text: 'Every noisy move brings the security team closer. When the bar is full, you are caught.' },
    { title: 'The city is yours to explore', text: 'Drag to turn it and scroll or pinch to zoom. Click a building you have found to fly there, and click again to step inside.' },
  ],
  prepare: [
    { at: '#ui .right', tab: 'moves', title: 'Spend your points', text: 'Buy the defenses you think matter most in this story. You can give one back until you open the city.' },
    { at: '#ui .stick', tab: 'moves', title: 'Then open the city', text: 'This starts the day. From now on time runs, and somewhere an attack begins.' },
  ],
  alert: [
    { at: '#ui .left .alert', tab: 'story', title: 'Your first alert', text: 'A tool noticed something. It may be real or a false alarm. You can check it, call the person, or cut the machine off right here.' },
    { at: '#ui .belt', tab: 'moves', title: 'Your tools', text: 'Read the records, search a machine with the torch, call people, or pull a cable. Pick a tool and point it at a building.' },
    { at: '#ui .speeds', title: 'You control time', text: 'The game paused for you. Decide first, then let time run again. The last button skips ahead until something happens.' },
    { at: '#ui .meter', title: 'Keep the company working', text: 'Every machine that is down costs work. Stop the intruder without stopping everyone else.' },
  ],
};

/** Points at the real screen, one thing at a time. Measures again on every frame, so it stays right when the page moves. */
export function createCoach(root: HTMLElement, tab: (t: 'story' | 'moves') => void) {
  let list: Tip[] = [], at = -1, back: HTMLElement | null = null, done: (() => void) | undefined;
  const hole = h('div', { class: 'hole' }), title = h('b', { id: 'coach-title' }), text = h('p', { id: 'coach-text' }), count = h('span', { class: 'num' });
  const next = h('button', { class: 'primary', onclick: () => go(at + 1) }), skip = h('button', { class: 'plain', onclick: () => end() }, 'Skip');
  const card = h('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'coach-title', 'aria-describedby': 'coach-text' }, title, text, h('div', { class: 'row' }, next, skip, count)), el = h('div', { id: 'coach' }, hole, card);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? skip : next).focus(); } e.stopPropagation(); });

  function end() { if (at < 0) return; at = -1; el.remove(); back?.focus(); done?.(); }
  function go(n: number) {
    while (n < list.length && list[n].at && !list[n].tab && !root.querySelector(list[n].at!)) n++;
    if (n >= list.length) { end(); return; } at = n; const t = list[n]; if (t.tab) tab(t.tab);
    title.textContent = t.title; text.textContent = t.text; next.textContent = n === list.length - 1 ? 'Start playing' : 'Next'; skip.hidden = n === list.length - 1; count.textContent = `${n + 1} of ${list.length}`; next.focus({ preventScroll: true });
  }
  return {
    get on() { return at >= 0; },
    start(tips: Tip[], then?: () => void) { if (at >= 0) return; list = tips; done = then; back = document.activeElement as HTMLElement | null; root.append(el); go(0); this.place(); },
    stop() { end(); },
    place() {
      if (at < 0) return; const t = list[at], target = t.at ? root.querySelector(t.at) : null, r = target?.getBoundingClientRect(), W = innerWidth, H = innerHeight, w = card.offsetWidth, tall = card.offsetHeight, gap = 16;
      if (!r || r.width < 2) { hole.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; card.style.transform = `translate(${Math.round((W - w) / 2)}px,${Math.round((H - tall) / 2)}px)`; return; }
      const p = 6, x0 = Math.max(4, r.left - p), y0 = Math.max(4, r.top - p), x1 = Math.min(W - 4, r.right + p), y1 = Math.min(H - 4, r.bottom + p);
      hole.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
      const spots: [number, number, number][] = [[x1 + gap, y0, W - x1 - gap - w], [x0 - gap - w, y0, x0 - gap - w], [(x0 + x1 - w) / 2, y1 + gap, H - y1 - gap - tall], [(x0 + x1 - w) / 2, y0 - gap - tall, y0 - gap - tall]];
      const best = spots.find((s) => s[2] > 8) ?? [(W - w) / 2, y0 > H / 2 ? 12 : H - tall - 12, 0];
      card.style.transform = `translate(${Math.round(Math.max(12, Math.min(W - w - 12, best[0])))}px,${Math.round(Math.max(12, Math.min(H - tall - 12, best[1])))}px)`;
    },
  };
}
