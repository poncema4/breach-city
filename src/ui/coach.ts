import { h } from './dom';

export interface Tip { /** Element to point at. Left out: the city itself. */ at?: string; title: string; text: string; /** On phones: the tab that shows it. */ tab?: 'story' | 'moves' }

export const TIPS: Record<'attacker' | 'prepare' | 'alert', Tip[]> = {
  attacker: [
    { at: '#ui .right', tab: 'moves', title: 'Your next step is here', text: 'A colleague always tells you what to do next. Press the button and do the job by hand.' },
    { at: '#ui .meter', title: 'Do not fill this bar', text: 'Clumsy, noisy work brings the security team closer. When the bar is full, you are caught.' },
  ],
  prepare: [
    { at: '#ui .right', tab: 'moves', title: 'Get ready first', text: 'Spend your points on protection. The marked one is a good start. Then press the button at the bottom, and the day begins.' },
  ],
  alert: [
    { at: '#ui .left .alert', tab: 'story', title: 'Your first alert', text: 'A tool noticed something. It may be real or a false alarm. You can look into it or cut the machine off right here, and sometimes you can call the person.' },
    { at: '#ui .speeds', title: 'You control time', text: 'The game paused for you. Decide first, then let time run again. The last button skips ahead until something happens.' },
  ],
};

/** On Standard and Expert nobody tells the player what to do next. */
export const TIPS_FREE: Record<'attacker' | 'prepare', Tip[]> = {
  attacker: [
    { at: '#ui .right', tab: 'moves', title: 'You decide', text: 'On this level nobody tells you the next step. Pick a tool, then a building that glows. Your goal stands in the other panel.' },
    { at: '#ui .meter', title: 'Do not fill this bar', text: 'Every step leaves a trace, and clumsy or loud work leaves the most. When the bar is full, you are caught.' },
  ],
  prepare: [
    { at: '#ui .right', tab: 'moves', title: 'Get ready first', text: 'Spend your points on protection. You cannot afford everything, so think about how this attack would travel. Then press the button at the bottom.' },
  ],
};

/** Points at the real screen, one thing at a time. Measures again on every frame, so it stays right when the page moves. */
export function createCoach(root: HTMLElement, tab: (t: 'story' | 'moves') => void) {
  let list: Tip[] = [], at = -1, back: HTMLElement | null = null, done: (() => void) | undefined;
  const hole = h('div', { class: 'hole' }), title = h('b', { id: 'coach-title' }), text = h('p', { id: 'coach-text' }), count = h('span', { class: 'num' });
  const next = h('button', { class: 'primary', onclick: () => go(at + 1) }), skip = h('button', { class: 'plain', onclick: () => end() }, 'Skip');
  const card = h('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'coach-title', 'aria-describedby': 'coach-text' }, title, text, h('div', { class: 'row' }, next, skip, count)), el = h('div', { id: 'coach' }, hole, card);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? skip : next).focus(); } e.stopPropagation(); });

  // Whoever presses what the card talks about has understood it, so the card steps aside and the press counts.
  el.addEventListener('click', (e) => {
    if (at < 0 || card.contains(e.target as Node)) return; el.style.display = 'none'; const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('button, a, summary'); el.style.display = '';
    if (under) { end(); under.click(); }
  });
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
