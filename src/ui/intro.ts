import type { GameView, ScenarioId, Side } from '../game/types';
import { h } from './dom';

/** Before a story starts, the city itself shows what it is about: what this is, what somebody wants, where it begins, and the plan. */
interface Opening { /** The building it is all about. */ want: string; wantTitle: string; wantText: string; /** Where the attacker starts. */ start: string; startText: string; plan: [string, string, string, string] }

export const OPENINGS: Record<ScenarioId, Opening> = {
  invoice: { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. Whoever holds it can lock every computer in the company at once, and ask for money to unlock them.', start: 'fin-03', startText: 'Nadia pays the bills. She opens invoices from strangers all day, so one more will not look strange.', plan: ['Get into one laptop', 'Steal a better login', 'Reach the domain controller', 'Lock the company'] },
  'forgotten-login': { want: 'erp-db', wantTitle: 'the orders database', wantText: 'Every order, customer and price is in here. A copy of it is worth a lot of money.', start: 'vpn', startText: 'This is the door for people who work from home. A contractor left two years ago, and his password still opens it.', plan: ['Use the old password', 'Look around quietly', 'Reach the database', 'Steal it, then lock the company'] },
  'trusted-update': { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. A spy who holds it can read everything and stay for months.', start: 'partner', startText: 'Suppliers connect here and send their updates. The next one comes from a supplier everybody trusts, and something is hidden inside.', plan: ['Ride in with the update', 'Stay unseen', 'Reach the domain controller', 'Take the mail or the files'] },
  'helpful-assistant': { want: 'data', wantTitle: 'the customer data', wantText: 'Years of customer data sit up here, in rented computers in the cloud.', start: 'assistant', startText: 'The AI assistant reads every email. It cannot always tell a letter from an order.', plan: ['Trick the assistant', 'Find what it can open', 'Reach the customer data', 'Get it out'] },
  'cold-port': { want: 'tos', wantTitle: 'the terminal system', wantText: 'It knows where every container goes. When it stops, the cranes stand still and ships wait outside.', start: 'vpn', startText: 'This is the door for people who work from home. It faces the whole internet, and doors like this often miss a repair.', plan: ['Get in from outside', 'Find the way to the port', 'Delete the spare copy', 'Stop the harbor'] },
  'help-desk-call': { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. Whoever holds it holds the company.', start: 'itd-01', startText: 'The help desk resets passwords for people who are locked out. All it takes is a friendly voice and a good story.', plan: ['Learn who works here', 'Talk the help desk into it', 'Get a stronger login', 'Finish the job'] },
  'familiar-face': { want: 'fin-01', wantTitle: 'one large payment', wantText: 'Grace works here, and she sends the money. She follows orders from Margot, the head of finance.', start: 'fin-05', startText: 'This is Margot\'s desk. Her talks are online for everybody, and software can copy a face and a voice from them. Nobody has to break a lock today.', plan: ['Learn how payments work', 'Build a face they trust', 'Make the call', 'Get the money away'] },
  'unlocked-window': { want: 'partner', wantTitle: 'the partner gateway', wantText: 'Partners send and fetch their files here all day. Pay lists and customs papers lie in it, and nobody would want to see them online.', start: 'partner', startText: 'The program in this building has a hole that its maker does not know about yet. Once the repair arrives, the way in is closed.', plan: ['Get in before the repair', 'See what lies there', 'Carry two kinds of files out', 'Tell the company'] },
};

/** How far the player is along the plan, from 0 to 4 (all done). Read from what the game shows, never from secrets. */
export function progress(v: GameView, side: Side, wins: number): number {
  if (side === 'defender') return v.phase === 'prepare' ? 0 : v.alerts.some((a) => a.state === 'confirmed') || Object.values(v.hosts).some((x) => x.status === 'compromised') ? 3 : v.alerts.some((a) => a.state === 'new') ? 2 : 1;
  const goals = v.goals ?? []; if (goals.length && goals.every((g) => g.done)) return 4;
  const o = OPENINGS[v.scenario.id], held = Object.values(v.hosts).filter((x) => x.access !== 'none').length, want = v.hosts[o.want];
  const id = v.scenario.id, there = o.want !== o.start && !!want && want.access !== 'none'; // the third step is done when what it names is done, not when something else is
  if (id === 'cold-port' ? goals[0]?.done : id === 'invoice' || id === 'trusted-update' ? there : there || goals.some((g) => g.done)) return 3;
  if (v.scenario.id === 'familiar-face' || o.want === o.start) return Math.min(2, wins); // no buildings to conquer here, so count what worked
  return !held ? 0 : v.keys.length || held > 1 ? 2 : 1;
}
export const DEFENDER_PLAN = ['Spend your points', 'Watch the city', 'Check what looks odd', 'Throw the intruder out'] as const;
export const planOf = (id: ScenarioId, side: Side): readonly string[] => (side === 'attacker' ? OPENINGS[id].plan : DEFENDER_PLAN);

export interface Stage { overview(): void; look(host: string): void; done(): void }

export function createIntro(root: HTMLElement) {
  let at = -1, cards: { title: string; text: string; list?: readonly string[]; go: () => void }[] = [], stage: Stage | undefined;
  const title = h('h2', { id: 'intro-title' }), text = h('p', {}), extra = h('div', {}), dots = h('span', { class: 'dots', 'aria-hidden': 'true' });
  const next = h('button', { class: 'primary', onclick: () => show(at + 1) }), skip = h('button', { class: 'plain', onclick: () => end() }, 'Skip');
  const el = h('div', { id: 'intro', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'intro-title' }, title, text, extra, h('div', { class: 'row' }, next, skip, dots));
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); end(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next && !skip.hidden ? skip : next).focus(); } e.stopPropagation(); });
  function end() { if (at < 0) return; at = -1; el.remove(); root.removeAttribute('data-intro'); const s = stage; stage = undefined; s?.done(); }
  function show(n: number) {
    if (n >= cards.length) { end(); return; } at = n; const c = cards[n], last = n === cards.length - 1;
    title.textContent = c.title; text.textContent = c.text; extra.replaceChildren(...(c.list ? [h('ol', { class: 'plan' }, ...c.list.map((x) => h('li', {}, x)))] : [])); next.textContent = last ? 'Begin' : 'Next'; skip.hidden = last;
    dots.replaceChildren(...cards.map((_, k) => h('i', { 'data-on': k === n }))); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); c.go(); next.focus({ preventScroll: true });
  }
  return {
    get on() { return at >= 0; },
    start(id: ScenarioId, side: Side, s: Stage) {
      const o = OPENINGS[id], attack = side === 'attacker'; stage = s;
      cards = [
        { title: 'This city is a company', text: 'Orlo Freight moves goods by ship and truck. Every building is one of its computers, and every street is a connection between them.', go: () => s.overview() },
        { title: attack ? `You want ${o.wantTitle}` : `Somebody wants ${o.wantTitle}`, text: o.wantText, go: () => s.look(o.want) },
        { title: attack ? 'You start small' : 'They will start small', text: o.startText, go: () => s.look(o.start) },
        { title: 'Your plan', text: attack ? 'Work your way through, and do not get noticed. A colleague tells you what to do next.' : 'You cannot watch every building, so tools raise an alert when something looks odd. A colleague tells you what to do next.', list: planOf(id, side), go: () => s.overview() },
      ];
      root.toggleAttribute('data-intro', true); root.append(el); show(0);
    },
    stop() { if (at < 0) return; stage = undefined; at = -1; el.remove(); root.removeAttribute('data-intro'); },
  };
}
