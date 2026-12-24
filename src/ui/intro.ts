import type { GameView, ScenarioId, Side } from '../game/types';
import { h } from './dom';

/** Before a story starts, the city itself shows what it is about: what this is, what somebody wants, where it begins, and the plan. */
interface Opening { /** The building it is all about. */ want: string; wantTitle: string; wantText: string; /** Where the attacker starts. */ start: string; startText: string }

export const OPENINGS: Record<ScenarioId, Opening> = {
  invoice: { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. Whoever holds it can lock every computer in the company at once, and ask for money to unlock them.', start: 'fin-03', startText: 'Nadia pays the bills. She opens invoices from strangers all day, so one more will not look strange.' },
  'forgotten-login': { want: 'erp-db', wantTitle: 'the orders database', wantText: 'Every order, customer and price is in here. A copy of it is worth a lot of money.', start: 'vpn', startText: 'This is the door for people who work from home. A contractor left two years ago, and his password still opens it.' },
  'trusted-update': { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. A spy who holds it can read everything and stay for months.', start: 'partner', startText: 'Suppliers connect here and send their updates. The next one comes from a supplier everybody trusts, and something is hidden inside.' },
  'helpful-assistant': { want: 'data', wantTitle: 'the customer data', wantText: 'Years of customer data sit up here, in rented computers in the cloud.', start: 'assistant', startText: 'The AI assistant reads every email. It cannot always tell a letter from an order.' },
  'cold-port': { want: 'tos', wantTitle: 'the terminal system', wantText: 'It knows where every container goes. When it stops, the cranes stand still and ships wait outside.', start: 'vpn', startText: 'This is the door for people who work from home. It faces the whole internet, and doors like this often miss a repair.' },
  'help-desk-call': { want: 'dc', wantTitle: 'the domain controller', wantText: 'It decides who may log in to what. Whoever holds it holds the company.', start: 'itd-01', startText: 'The help desk resets passwords for people who are locked out. All it takes is a friendly voice and a good story.' },
  'familiar-face': { want: 'fin-01', wantTitle: 'one large payment', wantText: 'Grace works here, and she sends the money. She follows orders from Margot, the head of finance.', start: 'fin-05', startText: 'This is Margot\'s desk. Her talks are online for everybody, and software can copy a face and a voice from them. Nobody has to break a lock today.' },
  'unlocked-window': { want: 'partner', wantTitle: 'the partner gateway', wantText: 'Partners send and fetch their files here all day. Pay lists and customs papers lie in it, and nobody would want to see them online.', start: 'partner', startText: 'The program in this building has a hole that its maker does not know about yet. Once the repair arrives, the way in is closed.' },
};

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
    /** `whole`: also what the city is and where it begins. Somebody who knows the story only hears what is different today. */
    start(v: GameView, side: Side, whole: { city: boolean; story: boolean }, s: Stage) {
      const id = v.scenario.id, o = OPENINGS[id], attack = side === 'attacker', from = v.start === o.start ? o.startText : v.hosts[v.start] ? v.scenario.hook : o.startText; stage = s;
      cards = [
        ...(whole.city ? [{ title: 'This city is a company', text: 'Orlo Freight moves goods by ship and truck. Every building is one of its computers, and every street is a connection between them.', go: () => s.overview() }] : []),
        { title: v.task.title, text: v.task.text, go: () => s.look(v.want) },
        ...(whole.story && !whole.city && v.want === o.want ? [{ title: `This is ${o.wantTitle}`, text: o.wantText, go: () => s.look(o.want) }] : []),
        ...(whole.story ? [{ title: attack ? 'You start small' : 'They will start small', text: from, go: () => s.look(v.start) }] : []),
        ...(v.today.id !== 'ordinary' && v.today.text ? [{ title: v.today.title, text: v.today.text, go: () => s.overview() }] : []),
        { title: 'Your plan', text: attack ? 'Work your way through, and do not get noticed.' : 'You cannot watch every building, so tools raise an alert when something looks odd.', list: v.plan.steps, go: () => s.overview() },
      ];
      root.toggleAttribute('data-intro', true); root.append(el); show(0);
    },
    stop() { if (at < 0) return; stage = undefined; at = -1; el.remove(); root.removeAttribute('data-intro'); },
  };
}
