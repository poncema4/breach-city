import { h } from './dom';

/** What the tutorial can see of the running game. Read again on every frame. */
export interface Probe {
  /** How far the visitor has turned and zoomed the city since the tutorial began. */ turned: number; zoomed: number;
  phase: string; busy: boolean; bench: boolean; /** How many things have happened so far. */ told: number;
  room: boolean; item: boolean; defenses: number; alerts: number; settled: number;
}
export interface TutorialStage {
  probe(): Probe;
  overview(): void;
  /** Flies to the building the attacker wants, or to the one where it begins. */
  look(what: 'want' | 'start'): void;
  /** Selects the building where it begins, with its panel. */
  open(): void;
  begin(side: 'attacker' | 'defender'): void;
  tab(t: 'story' | 'moves'): void;
  end(next: 'attack' | 'defend' | 'look' | 'stop'): void;
}
interface Step {
  title: string; text: string; /** The part of the screen it is about. */ at?: string; tab?: 'story' | 'moves';
  /** Waits until the visitor has really done it. Without it there is a button. */ until?(now: Probe, then: Probe): boolean;
  /** Takes the visitor back when they left without doing it. */ back?(now: Probe, then: Probe): boolean;
  /** Can be left out by somebody who cannot do it, for example without a mouse. */ free?: boolean;
  /** Only the city, without the panels. */ bare?: boolean;
  enter?(s: TutorialStage): void; next?: string; /** Shown inside an open tool. */ bench?: boolean;
}

const touch = () => matchMedia('(pointer: coarse)').matches;
const press = () => (touch() ? 'Tap' : 'Click');

/** Two halves of one short lesson. Everything is done by hand in the real game, and nothing goes on before it was done. */
export const STEPS = (): Step[] => [
  { title: 'Welcome to Breach City', text: 'This city is a company. Every building is one of its computers, and every street is a connection between them. In a few minutes you will know how to play.', enter: (s) => s.overview(), next: 'Show me', bare: true },
  { title: 'Turn the city', text: touch() ? 'Put one finger on the city and drag.' : 'Hold the mouse button on the city and drag.', until: (n) => n.turned > 90, free: true, bare: true },
  { title: 'Get closer', text: touch() ? 'Put two fingers on the city and pull them apart.' : 'Turn the mouse wheel over the city.', until: (n) => n.zoomed > 0, free: true, bare: true },
  { title: 'You are the attacker', text: 'This building decides who may log in to what. Whoever holds it can lock every computer in the company. It is well guarded, so nobody walks in through the front door.', enter: (s) => s.look('want'), next: 'And how?', bare: true },
  { title: 'You start small', text: 'Somebody in here opens mail from strangers all day. One small computer is enough to get inside, and from there you move on from building to building.', enter: (s) => s.look('start'), next: 'Got it', bare: true },
  { title: 'Your next step is always here', text: `Read why it makes sense. Then ${press().toLowerCase()} the red button.`, at: '#ui .right', tab: 'moves', enter: (s) => s.overview(), until: (n) => n.bench },
  { title: 'This is a tool', text: 'Every step is a small job for your hands. The line below says what to do and when you are finished. Take your time. If you do not feel like it, do it the quick way.', bench: true, until: (n, t) => n.told > t.told, back: (n) => !n.bench && !n.busy },
  { title: 'Watch the city', text: 'Your move is on its way. You can see where it goes.', until: (n) => !n.busy },
  { title: 'What just happened', text: 'After every step you read here what it did, and whether it was a good idea.', at: '#ui .left', tab: 'story', next: 'Next' },
  { title: 'The bar you must not fill', text: 'Clumsy or loud work makes people suspicious, and this bar grows. When it is full, you are caught. When you lay low for a while, it shrinks again.', at: '#ui .meter', next: 'Next' },
  { title: 'Your plan', text: 'Four steps to the goal. The red number shows where you are now.', at: '#ui .left .plan', tab: 'story', next: 'Next' },
  { title: 'Look inside', text: `You hold this computer now. ${press()} Step inside.`, at: '#ui .right [data-key=enter]', tab: 'moves', enter: (s) => s.open(), until: (n) => n.room },
  { title: 'Rooms full of things', text: `${press()} one of the names in the panel, or a thing in a room, to see what it is.`, at: '#ui .right', until: (n) => n.item, back: (n) => !n.room },
  { title: 'Out again', text: `${press()} the arrow at the top of the panel until you see the city.`, at: '#ui .right .backlink', until: (n) => !n.room },
  { title: 'Never stuck', text: 'Ask a question at any time, for example how to play or what a word means. The round ? button at the top explains everything once more.', at: '#ui .right .asklink', tab: 'moves', enter: (s) => s.overview(), next: 'Next' },
  { title: 'Now the other side', text: 'That was a break-in. Now sit at the desk of the people who protect the city. An attacker is coming, and you do not know where.', next: 'Defend', enter: (s) => s.overview(), bare: true },
  { title: 'Get ready first', text: `You have points to spend on protection, but not enough for everything. ${press()} one of the cards to buy it. The marked one is a good start.`, at: '#ui .right', tab: 'moves', enter: (s) => s.begin('defender'), until: (n, t) => n.defenses > t.defenses },
  { title: 'Open the city', text: 'When you are ready, this button starts the day.', at: '#ui .stick', tab: 'moves', until: (n) => n.phase !== 'prepare' },
  { title: 'Time is running', text: 'People work, and somewhere an attack begins. Wait for the first alert. With these buttons you can stop time or make it faster.', at: '#ui .speeds', until: (n) => n.alerts > 0 && !n.busy },
  { title: 'An alert', text: `A tool noticed something odd here. It can be an attack or a false alarm. Do not guess: ${press().toLowerCase()} Check it.`, at: '#ui .left .alert', tab: 'story', until: (n) => n.bench },
  { title: 'Look for what does not fit', text: 'One line may break the habit of the others, or there may be nothing at all. Take your time.', bench: true, until: (n, t) => n.told > t.told, back: (n) => !n.bench && !n.busy },
  { title: 'Watch the city', text: 'One moment, the answer is coming.', until: (n) => !n.busy },
  { title: 'Real or false alarm?', text: 'Now you know. When an alert is real, cut that computer off, clean it, and change the stolen passwords. Every computer you cut off also stops the people who work there, so do no more than you need.', at: '#ui .left', tab: 'story', next: 'Next' },
  { title: 'You know how to play', text: 'Red team or blue team, there is always one next step in the panel. Every new game deals you another task and other surprises.', enter: (s) => s.overview(), bare: true },
];

export function createTutorial(root: HTMLElement) {
  let list: Step[] = [], at = -1, stage: TutorialStage | undefined, then: Probe | undefined, since = 0, host: Element | null = null, back: HTMLElement | null = null;
  const ring = h('div', { class: 'ring', 'aria-hidden': 'true' }), title = h('b', { id: 'tutorial-title' }), text = h('p', {}), count = h('span', { class: 'num' }), wait = h('span', { class: 'todo' }, 'Your turn');
  const next = h('button', { class: 'primary', onclick: () => go(at + 1) }), skip = h('button', { class: 'plain', onclick: () => finish('stop') }, 'Leave the tutorial');
  const ends = h('div', { class: 'ends' }, h('button', { class: 'primary', onclick: () => finish('attack') }, 'Play your first break-in'), h('button', { class: 'second', onclick: () => finish('defend') }, 'Hold the city'), h('button', { class: 'plain', onclick: () => finish('look') }, 'Walk around first'));
  const card = h('div', { class: 'card', role: 'region', 'aria-labelledby': 'tutorial-title', 'aria-live': 'polite' }, title, text, ends, h('div', { class: 'row' }, next, wait, skip, count)), el = h('div', { id: 'tutorial' }, ring, card);

  function finish(how: 'attack' | 'defend' | 'look' | 'stop') { if (at < 0) return; const s = stage; close(); s?.end(how); }
  function close() { at = -1; stage = undefined; host = null; el.remove(); card.remove(); el.append(card); root.removeAttribute('data-tutorial'); root.removeAttribute('data-bare'); back?.focus({ preventScroll: true }); }
  function go(n: number) {
    if (!stage) return; if (n >= list.length) { finish('stop'); return; }
    at = n; const s = list[n], last = n === list.length - 1; since = performance.now(); s.enter?.(stage); if (at !== n) return; then = stage.probe(); if (s.tab) stage.tab(s.tab); root.toggleAttribute('data-bare', !!s.bare);
    title.textContent = s.title; text.textContent = s.text; next.textContent = s.next ?? 'Next'; next.hidden = !!s.until || last; wait.hidden = !s.until; ends.hidden = !last; skip.hidden = last; count.textContent = `${n + 1} of ${list.length}`; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    if (!s.until && !last) next.focus({ preventScroll: true });
  }
  /** Inside an open tool the words stand above the work, because nothing may lie on top of it. */
  function settle(s: Step) {
    const bench = document.querySelector('#bench .stage'), want = s.bench && bench ? bench.parentElement! : el; if (host === want && card.parentElement === want) return; host = want; card.toggleAttribute('data-inline', want !== el);
    if (want === el) el.append(card); else want.insertBefore(card, bench);
  }
  return {
    get on() { return at >= 0; },
    start(s: TutorialStage) { if (at >= 0) return; list = STEPS(); stage = s; back = document.activeElement as HTMLElement | null; root.append(el); root.toggleAttribute('data-tutorial', true); go(0); this.place(); },
    stop() { if (at >= 0) close(); },
    /** Called on every frame: goes on when the visitor has done it, and keeps the card next to what it is about. */
    place() {
      if (at < 0 || !stage || !then) return; const s = list[at], now = stage.probe();
      if (performance.now() - since > 350) { if (s.until?.(now, then)) { go(at + 1); return; } if (s.back?.(now, then)) { go(at - 1); return; } }
      if (s.free && next.hidden && performance.now() - since > 9000) { next.hidden = false; next.textContent = 'Go on without'; }
      settle(s); if (card.hasAttribute('data-inline')) { ring.style.cssText = 'display:none'; card.style.transform = ''; return; }
      el.hidden = !!document.querySelector('dialog[open]'); if (el.hidden) return;
      const target = s.at ? [...root.querySelectorAll(s.at)].find((e) => e.getBoundingClientRect().width > 2) : undefined, r = target?.getBoundingClientRect(), W = innerWidth, H = innerHeight, w = card.offsetWidth, tall = card.offsetHeight, gap = 16;
      if (!r) { ring.style.cssText = 'display:none'; const low = s.bare ? H - tall - (W < 900 ? 16 : 40) : W < 900 ? Math.max(70, H * 0.12) : H - tall - 40; card.style.transform = `translate(${Math.round((W - w) / 2)}px,${Math.round(low)}px)`; return; }
      const pane = target!.closest('.left, .right'), view = pane && pane !== target ? pane.getBoundingClientRect() : undefined; // what it is about must be in sight, also in a panel that scrolls
      if (view && (r.top < view.top || r.bottom > view.bottom - 4) && r.height < view.height) pane!.scrollTop += r.top - view.top - (view.height - r.height) / 2;
      const p = 5, x0 = Math.max(4, r.left - p), y0 = Math.max(4, r.top - p), x1 = Math.min(W - 4, r.right + p), y1 = Math.min(H - 4, r.bottom + p); ring.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
      const spots: [number, number, number][] = [[x0 - gap - w, y0, x0 - gap - w], [x1 + gap, y0, W - x1 - gap - w], [(x0 + x1 - w) / 2, y0 - gap - tall, y0 - gap - tall], [(x0 + x1 - w) / 2, y1 + gap, H - y1 - gap - tall]], best = spots.find((q) => q[2] > 8) ?? [(W - w) / 2, y0 > H / 2 ? 8 : H - tall - 8, 0];
      card.style.transform = `translate(${Math.round(Math.max(8, Math.min(W - w - 8, best[0])))}px,${Math.round(Math.max(8, Math.min(H - tall - 8, best[1])))}px)`;
    },
  };
}
