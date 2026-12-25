import { h, icon } from './dom';
import { legend } from './guide';
import { modal } from './modal';

type Page = { id: string; name: string; make: () => Node[] };
const pic = (name: string, alt: string) => h('img', { class: 'shot', src: `/pics/how-${name}.webp`, alt, width: 760, height: 380, loading: 'lazy' });
const steps = (list: [string, string][]) => h('ol', { class: 'steps' }, ...list.map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b))));
const pairs = (list: [string, string][]) => h('dl', { class: 'pairs' }, ...list.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));

const touch = () => matchMedia('(pointer: coarse)').matches, small = () => innerWidth < 900;

const PAGES: Page[] = [
  { id: 'idea', name: 'The idea', make: () => [
    pic('city', 'The harbor city at dusk'),
    h('p', { class: 'lead' }, 'You are looking at the computer network of a company. Every building is one computer. Someone wants to break in, and someone has to stop them. You choose which one you are.'),
    pairs([['Building', 'One computer or server'], ['Street and cars', 'The network and the everyday traffic on it'], ['Island', 'A part of the network that is kept apart from the rest'], ['Drawbridge', 'A firewall. It goes up when traffic is refused'], ['Cable cars', 'The connection to rented computers in the cloud']]),
    h('p', {}, 'The company, Orlo Freight, is made up. The ways in are not. Every story is modelled on a real breach, and you can read about it when you finish.'),
  ] },
  { id: 'attacker', name: 'Break in', make: () => [
    pic('attack', 'A castle with red windows: the attacker is inside the admin jump server'),
    h('p', { class: 'lead' }, 'You are the red team. Reach the goal before the security team finds you.'),
    steps([
      ['Read what just happened', `${small() ? 'The Story tab' : 'The panel on the left'} tells the story and shows what is left to do.`],
      ['Take the next step', 'On the Guided level the panel with the button always shows what to do next. You can also pick a tool from the belt yourself, and the buildings where it works start to glow.'],
      ['Do the job by hand', 'The line at the top of a tool says what to do and when you are finished. Clean work is quiet and quick. Clumsy work gets noticed.'],
      ['Watch the meter', 'Loud moves fill the bar at the top. When it is full, they have caught you. The clock beside it shows how long you have.'],
      ['Go deeper', 'One computer is never enough. Take its passwords, find the next door, and move on.'],
    ]),
    h('p', {}, 'After each job you see how it went and why. A wrong turn costs time, but it is also how you learn. In a hurry? The quick way gives an ordinary result.'),
  ] },
  { id: 'defender', name: 'Hold the city', make: () => [
    pic('defend', 'A yellow light over the mail gateway: an alert that nobody has checked yet'),
    h('p', { class: 'lead' }, 'You are the blue team. Find the intruder and push them out while the company keeps working.'),
    steps([
      ['Spend your points', 'Before anything happens you buy a few defenses. You cannot afford them all, so think about where this attack would go.'],
      ['Let time run', 'Use the buttons at the top to run, speed up or pause. On Guided the game pauses at every alert, and on the other levels at the serious ones.'],
      ['Work the alerts', 'Some are real and some are false alarms. Read the records, search with the torch, or call the person. Cut a machine off at once when it is urgent.'],
      ['Clean up', 'Rebuild what was taken, change the stolen passwords, and make sure nobody is left inside.'],
      ['Hold out', 'You win when the attackers give up, or when outside experts arrive at the hour beside the clock. You lose when the attackers reach their goal, or when too much work is lost. The game warns you twice before that.'],
    ]),
    h('p', {}, 'Cutting off machines stops the intruder and also stops the people who work there. A good defender does no more than is needed.'),
  ] },
  { id: 'windows', name: 'Window colors', make: () => [h('p', { class: 'lead' }, 'The windows tell you how each computer is doing.'), legend()] },
  { id: 'controls', name: 'Controls', make: () => [
    h('p', { class: 'lead' }, touch() ? 'Everything works with one or two fingers.' : 'Everything works with the mouse, and with the keyboard alone.'),
    touch() ? pairs([['Drag with one finger', 'Turn the city'], ['Pinch', 'Zoom in and out'], ['Drag with two fingers', 'Move along'], ['Tap a building', 'Fly to it. Tap it again to step inside'], ['Tap a thing in a room', 'See what it is and what you can do with it']])
      : pairs([['Drag', 'Turn the city'], ['Scroll', 'Zoom to where you point'], ['Right button and drag', 'Move along'], ['Click a building', 'Fly to it. Click it again to step inside'], ['Click a thing in a room', 'See what it is and what you can do with it'], ['Escape', 'Go back one step'], ['Space', 'Pause and run time, or play and pause the replay'], ['Tab and Enter', 'Reach and press every button'], ['M', 'Sound on and off'], ['?', 'Open this page']]),
    h('p', {}, 'The round buttons in the corner take you home, show the whole city, find a building by name, and open help, the field guide and the settings.'),
    h('p', {}, 'Words with a dotted line explain themselves when you ' + (touch() ? 'tap' : 'click') + ' them.'),
  ] },
];

/** How to play, in five short pages. Opens on the page that fits what the player is doing. */
export function openHowTo(first = 'idea', tour?: () => void, learn?: () => void) {
  const page = h('div', { class: 'page', tabindex: '-1' }), tabs = h('nav', { class: 'pages', 'aria-label': 'How to play' });
  const show = (id: string, move = true) => {
    const at = PAGES.findIndex((p) => p.id === id), p = PAGES[at], next = PAGES[at + 1];
    page.replaceChildren(h('h3', {}, p.name), ...p.make(), h('div', { class: 'go' }, next ? h('button', { class: 'primary', onclick: () => show(next.id) }, `Next: ${next.name}`) : h('button', { class: 'primary', onclick: () => dialog.close() }, 'Got it'), learn && h('button', { class: 'second', onclick: () => { dialog.close(); learn(); } }, icon('play'), 'Play the tutorial'), tour && h('button', { class: 'second', onclick: () => { dialog.close(); tour(); } }, icon('flag'), 'Show me on the screen')));
    page.scrollTop = 0; tabs.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.id === id)); if (move) page.focus({ preventScroll: true });
  };
  tabs.append(...PAGES.map((p) => h('button', { 'data-id': p.id, onclick: () => show(p.id) }, p.name)));
  const dialog = modal('howto', 'How to play', [tabs, page]); show(first, false);
}
