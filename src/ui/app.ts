import type { City, Item } from '../city/scene';
import { blankLook, hostIndex, LiveCity, Playback, type CityView, type LiveStatus } from '../city/playback';
import { caseById, insideOf, lessonById } from '../content';
import { plainName } from '../content/names';
import type { RoomItem } from '../content/inside';
import type { Inside } from '../content/types';
import { createGame, whoShort } from '../game';
import { DEFENSE_BY_ID } from '../game/defenses';
import { START as START_ID } from '../game/defend-moves';
import { SCENARIO_BY_ID, SCENARIOS } from '../game/scenarios';
import type { Alert, Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../game/types';
import type { SimEvent } from '../sim/types';
import { COMPANY, HOST_BY_ID, HOSTS } from '../sim/world';
import type { Tool, ToolJob, ToolResult } from '../tools/types';
import { openAsk } from './ask';
import { glyph, openBench } from './bench';
import { createIntro } from './intro';
import { createTutorial } from './tutorial';
import { createCoach, TIPS, TIPS_FREE } from './coach';
import { arrows, clock, h, icon, plural, Region } from './dom';
import { openFinder } from './finder';
import { caseBody, legend, openGuide } from './guide';
import { openHowTo } from './howto';
import { createLabels } from './labels';
import { store } from './prefs';
import { openRecord } from './record';
import { openSettings } from './settings';
import { sound } from './sound';
import { closeTag, tag, tagsLearn } from './tags';

type Screen = 'title' | 'cases' | 'play' | 'debrief' | 'replay' | 'explore';
const GROUPS: Record<Move['group'], string> = {
  'get-in': 'Get in', 'look-around': 'Look around', steal: 'Steal', spread: 'Move to another machine', hide: 'Stay hidden', finish: 'Finish the job',
  investigate: 'Investigate', contain: 'Contain', recover: 'Recover', prepare: 'Prepare', wait: 'Wait',
};
/** Headings for moves that differ only in their target. */
const FAMILY: Record<string, string> = {
  'send-document': 'Send a fake document', 'take-over-laptop': 'Take over another laptop', 'look-around': 'Look around from a machine', 'take-passwords': 'Take passwords from memory', 'search-notes': 'Search files for passwords', 'wake-copy': 'Wake a sleeping copy', 'wipe-tracks': 'Erase your tracks', 'hidden-orders': 'Hide orders for the assistant',
  'check-alert': 'Check an alert', 'search-machine': 'Search a machine', 'call-person': 'Call someone', 'cut-off': 'Cut off a machine', reconnect: 'Reconnect a machine', rebuild: 'Rebuild a machine', hunt: 'Hunt across a district', 'reset-passwords': 'Reset passwords',
};
const NOISE = ['Silent', 'Quiet', 'Noticeable', 'Loud'], BREAKS = ['', 'Slows some work', 'Stops a team', 'Stops a lot of work'];
const LEVELS: [Difficulty, string, string][] = [['guided', 'Guided', 'Hints at every step'], ['standard', 'Standard', 'No hints'], ['expert', 'Expert', 'A sharper opponent']];
const STATUS: Record<LiveStatus, string> = { healthy: 'Working normally', compromised: 'The attacker is inside', encrypted: 'Encrypted and not working', damaged: 'Some of its files are locked', isolated: 'Cut off from the network', suspicious: 'Something looks wrong here' };

/** What the other side does about it. The player reads the result of the own move first, and this below it. */
const ALARMS = new Set(['Somebody looks into it', 'They are searching for you', 'This is the last warning', 'Three hours left', 'One hour left']);
const scoreKey = (s: ScenarioId, side: Side) => `best:${s}:${side}`;
const best = (s: ScenarioId, side: Side) => store.get(scoreKey(s, side));
const TOOLSETS = import.meta.glob<{ RED_TOOLS?: Tool[]; BLUE_TOOLS?: Tool[] }>('../tools/{red,blue}/index.ts');
const loadTools = async (side: Side): Promise<Tool[]> => { const run = TOOLSETS[`../tools/${side === 'attacker' ? 'red' : 'blue'}/index.ts`]; const m = run ? await run() : {}; return (side === 'attacker' ? m.RED_TOOLS : m.BLUE_TOOLS) ?? []; };

export function createApp(city: City, reduced: boolean) {
  const root = document.querySelector<HTMLElement>('#app')!, ui = h('div', { id: 'ui' }), labelRoot = h('div', { id: 'labels', 'aria-hidden': 'true' });
  const corner = h('div', { id: 'corner' }), live = h('div', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  root.append(labelRoot, ui, corner, live);
  const labels = createLabels(labelRoot, () => root.querySelectorAll('.panel, #corner, .brand, #mapbar'));
  tagsLearn((id) => openGuide(id));

  let screen: Screen = 'title', side: Side = 'attacker', scenario: ScenarioId = 'invoice', level: Difficulty = 'guided';
  let game: Game | undefined, view: GameView | undefined, moves: Move[] = [], world = new LiveCity(), film: Playback | undefined, filmTime = 0, filmOn = false;
  let selected = -1, hovered = -1, room: Inside | undefined, item: Item | null = null, hoverItem: Item | null = null;
  let tools: Tool[] = [], tool: Tool | undefined, bench = false, mapOn = false, workNote = '', /** On phones: how much of the story the player has already gone past. */ readTo = 0, /** Where to go once the building we are in has closed again. */ errand = -1, beltAt = '', inUse: string[] = [], /** What the last move did to the bar at the top, shown for a moment. */ bump: { text: string; bad: boolean } | undefined, bumpOff = 0, /** The idea may be right and the hands clumsy: then the card is not green. */ slipped = false, /** The tools of this side while they are still loading. */ arriving: Promise<void> | undefined;
  let speed = 1, paused = true, owed = 0, skipping = false, stale: { view: GameView; moves: Move[] } | undefined, verdict: { good: boolean; text: string; held?: boolean } | undefined, flash = 0, story: SimEvent | undefined, alarms: SimEvent[] = [], log: SimEvent[] = [], follow = false, tab: 'story' | 'moves' = 'moves', endAt = 0;
  const calm: CityView = { hosts: HOSTS.map(blankLook), trails: [], lift: {}, beat: -1, minutes: 0 };
  let shown: CityView = calm;

  /** A short message in the city itself, for things that need no panel. */
  const notice = h('div', { id: 'notice', role: 'status' }); root.append(notice); let noticeOff = 0;
  function say(text: string, action?: { label: string; run: () => void }) { const born = performance.now(); notice.replaceChildren(text, ...(action ? [h('button', { onclick: () => { if (performance.now() - born < 500) return; /* it slid under a finger that meant something else */ notice.classList.remove('on'); action.run(); } }, action.label)] : [])); notice.classList.add('on'); clearTimeout(noticeOff); noticeOff = window.setTimeout(() => notice.classList.remove('on'), action ? 7000 : 2600); }

  /** Text with the names of buildings turned into links that fly there. */
  const NAMES = HOSTS.map((x, i) => ({ i, name: x.name })).sort((a, b) => b.name.length - a.name.length), NAME = new RegExp(`(${NAMES.map((n) => n.name).join('|')})`, 'gi');
  function rich(text: string): (Node | string)[] {
    const out: (Node | string)[] = [], parts = text.split(NAME);
    for (let k = 0; k < parts.length; k++) {
      const n = NAMES.find((q) => q.name.toLowerCase() === parts[k].toLowerCase()); if (!n || !statusOf(n.i).known) { out.push(parts[k]); continue; }
      const link = h('button', { class: 'place', onclick: (e: Event) => { e.stopPropagation(); choose(n.i); } }, parts[k]), before = out.at(-1), open = typeof before === 'string' && before.endsWith('('), tail = /^[.,;:!?)’']+/.exec(parts[k + 1] ?? '')?.[0] ?? '';
      if (open) out[out.length - 1] = (before as string).slice(0, -1); if (tail) parts[k + 1] = parts[k + 1].slice(tail.length);
      out.push(open || tail ? h('span', { class: 'nb' }, open ? '(' : '', link, tail) : link); // a bracket or a full stop stays with its word
    }
    return out;
  }

  /** The bar at the top answers at once: by how much it moved, and a warning when a line was crossed. */
  function react(before: GameView, now: GameView) {
    const attack = side === 'attacker', by = Math.round(attack ? now.heat - before.heat : now.uptime - before.uptime); if (!by || now.phase !== 'live' || before.phase !== 'live') return;
    const bad = attack ? by > 0 : by < 0; bump = { text: `${by > 0 ? '+' : ''}${by}`, bad }; clearTimeout(bumpOff); bumpOff = window.setTimeout(() => { bump = undefined; }, 2600);
    const line = attack ? [12, 35, 60, 85].filter((x) => before.heat < x && now.heat >= x).at(-1) : [85, 70, 50].filter((x) => before.uptime >= x && now.uptime < x).at(-1); if (line === undefined) return;
    if (attack) { say(line === 12 ? 'Somebody saw something odd. Work quietly for a while.' : line === 35 ? 'Somebody looks into it. Quiet moves now, or lie low.' : line === 60 ? 'They are searching for you, and they lock what they find.' : 'One more loud move and they have you.'); if (line >= 35) sound.alert(); else sound.tap(); }
    else say(line === 85 ? 'Parts of the company have stopped working.' : line === 70 ? 'A third of the work stands still. Bring something back if you can.' : 'Half of the company stands still.');
  }

  const round = (name: string, id: Parameters<typeof icon>[0], run: () => void) => h('button', { class: 'round', 'aria-label': name, title: name, onclick: run }, icon(id));
  function paintCorner() {
    const inCity = screen === 'play' || screen === 'explore';
    corner.replaceChildren(...[
      screen !== 'title' && round('Back to the start', 'home', () => { setMap(false); go('title'); }),
      screen !== 'title' && h('button', { class: 'round wide', 'aria-pressed': String(mapOn), title: 'Hide the panels and see the whole city', 'data-key': 'map', onclick: () => setMap(!mapOn) }, icon('map'), 'Map'),
      inCity && round('Find a building', 'find', () => openFinder((i) => statusOf(i).known, (i) => (statusOf(i).status === 'healthy' ? '' : side === 'attacker' && screen === 'play' && statusOf(i).status === 'compromised' ? 'You hold this machine' : STATUS[statusOf(i).status]), (i) => { setMap(false); if (city.inside) { leave(); errand = i; return; } selected = -1; choose(i); })),
      round('How to play', 'help', () => help()), screen !== 'title' && round('Field guide', 'book', () => openGuide()), round(sound.on ? 'Turn the sound off' : 'Turn the sound on', sound.on ? 'sound' : 'mute', () => { sound.toggle(); paintCorner(); }), round('Settings', 'gear', () => openSettings(paintCorner)),
    ].filter((x): x is HTMLButtonElement => !!x));
  }

  // ------------------------------------------------------------ the map: the whole city with nothing in front of it
  const mapbar = h('div', { id: 'mapbar' }, h('span', {}), h('button', { class: 'primary', onclick: () => setMap(false) }, 'Back')); root.append(mapbar);
  function setMap(on: boolean) {
    if (on === mapOn) return; mapOn = on; root.toggleAttribute('data-map', on); paintCorner();
    if (on) {
      if (city.inside) leave(); follow = false; mapbar.querySelector('span')!.textContent = screen === 'play' || screen === 'explore' ? `${touch() ? 'Tap' : 'Click'} a building to go there.` : 'Drag to look around.'; mapbar.querySelector('button')!.textContent = screen === 'play' ? 'Back to the game' : 'Back';
      city.inset(0, 0, 60, 90); city.overview(); (mapbar.querySelector('button') as HTMLElement).focus({ preventScroll: true });
    } else { insets(); if (screen === 'title' || screen === 'cases' || screen === 'debrief') city.mode = screen === 'debrief' ? 'free' : 'orbit'; else if (screen === 'replay') city.mode = 'follow'; else if (selected >= 0) city.visit(selected); else city.overview(); }
  }
  const touch = () => matchMedia('(pointer: coarse)').matches;

  // ------------------------------------------------------------ help
  const coach = createCoach(root, (t) => { tab = t; });
  const guided = !new URLSearchParams(location.search).has('capture') || new URLSearchParams(location.search).has('coach');
  function tour(kind: keyof typeof TIPS, again = false) { if (teaching || tutorial.on) return; if (!again && (!guided || store.list('toured').includes(kind))) return; store.add('toured', kind); setMap(false); if (city.inside) leave(); if (kind !== 'alert' && selected >= 0) choose(-1); if (kind === 'alert' && !again) { paused = true; skipping = false; } /* the tip says that the game paused, so it does */ coach.start(level === 'guided' || kind === 'alert' ? TIPS[kind] : TIPS_FREE[kind]); }
  /** Shows in the city what the story is about, once per story and side. Then two short tips about the screen. */
  const intro = createIntro(root);
  function opening() {
    const key = `intro:${scenario}:${side}`, seen = store.list('toured'), whole = { city: !seen.some((x) => x.startsWith('intro:')), story: !seen.includes(key) }, tips = () => tour(side === 'attacker' ? 'attacker' : 'prepare'); if (!guided) return;
    store.add('toured', key); intro.start(view!, side, whole, { overview: () => { city.setTargets([]); city.inset(0, 0, 0, 240); city.overview(2.2); }, look: (id) => { const i = hostIndex(id); city.inset(0, 0, 0, 240); city.setTargets([i]); city.visit(i); }, done: () => { city.setTargets([]); aimed = ''; if (screen === 'play') { insets(); city.overview(1.4); tips(); } } });
  }
  // ------------------------------------------------------------ the tutorial: the real game, one step at a time
  const tutorial = createTutorial(root); let teaching = false, turned = 0, zoomed = 0;
  { const down = new Map<number, [number, number]>(); city.canvas.addEventListener('pointerdown', (e) => { down.set(e.pointerId, [e.clientX, e.clientY]); });
    addEventListener('pointermove', (e) => { const p = down.get(e.pointerId); if (!p) return; const d = Math.hypot(e.clientX - p[0], e.clientY - p[1]); if (down.size > 1) zoomed += d > 1 ? 0.2 : 0; else turned += d; down.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, (e) => { down.delete(e.pointerId); }); city.canvas.addEventListener('wheel', () => { zoomed++; }, { passive: true }); }
  function teach(which: 'attacker' | 'defender') { teaching = true; scenario = 'invoice'; level = 'guided'; side = which; try { lesson = { which, did: [], at: lesson?.at ?? 0 }; begin(which === 'attacker' ? 85 : 11, 'classic'); } finally { teaching = false; } }
  function learnToPlay() {
    sound.open(); const was = openLesson(); lesson = undefined; teach(was?.which ?? 'attacker'); if (was) { try { replay(was.did); caughtUp(); lesson = was; } catch { lesson = undefined; teach('attacker'); } } const from = lesson === was && was ? was.at : 0; turned = zoomed = 0; const glow = (i: number) => { city.setTargets(i < 0 ? [] : [i]); aimed = ''; };
    tutorial.start({
      probe: () => ({ turned, zoomed, phase: view?.phase ?? 'over', busy: world.busy, bench: !!document.querySelector('#bench'), told: log.length, room: !!room, item: !!item, defenses: view?.defenses.length ?? 0, alerts: view?.alerts.length ?? 0, settled: view?.alerts.filter((a) => a.state !== 'new').length ?? 0, plan: view?.plan.steps ?? [], done: view?.plan.done ?? 0, over: screen === 'debrief', won: view?.ending?.winner === side, buying: view?.phase === 'prepare' && !!view.hint?.move?.startsWith('buy:') }),
      overview: () => { glow(-1); if (city.inside) { leave(); errand = -2; return; } if (selected >= 0) choose(-1, false); if (root.hasAttribute('data-bare') || !log.length) city.inset(0, 0, 0, 230); else insets(); city.overview(1.6); }, look: (what) => { const i = hostIndex(what === 'want' ? view!.want : view!.start); glow(i); city.inset(0, 0, 30, innerWidth < 900 ? 270 : 200); city.visit(i); },
      open: () => { const held = Object.entries(view!.hosts).find(([, x]) => x.access !== 'none')?.[0] ?? view!.start; choose(hostIndex(held)); }, begin: (which) => teach(which), step: (n) => { if (lesson) { lesson.at = n; storeLesson(); } }, tab: (t) => { tab = t; if (t === 'moves') readTo = log.length; },
      end: (next) => { lesson = undefined; storeLesson(); for (const x of ['tutorial', ...(next === 'stop' ? [] : ['attacker', 'prepare', 'alert', 'intro:learned'])]) store.add('toured', x); // nobody hears the basics twice
        if (next === 'attack' || next === 'defend') { side = next === 'attack' ? 'attacker' : 'defender'; scenario = 'invoice'; level = 'guided'; begin(); } else go(next === 'look' ? 'explore' : 'title'); },
    }, from);
  }
  function help() { openHowTo(screen === 'play' || screen === 'cases' ? side : 'idea', screen === 'play' && view?.phase !== 'over' ? () => tour(side === 'attacker' ? 'attacker' : view!.phase === 'prepare' ? 'prepare' : 'alert', true) : undefined, learnToPlay); }
  function ask() {
    const terms = ['How do I play?', story?.technique ? `What is ${plainName(story.technique.id).toLowerCase()}?` : '', screen === 'play' && level === 'guided' ? 'What should I do now?' : '', side === 'attacker' ? 'How do attackers move between machines?' : 'How do I know if an alert is real?', 'What is ransomware?', 'Why are backups so important?'].filter(Boolean).slice(0, 5);
    openAsk({ locked: screen === 'play' ? moves.filter((m) => m.locked).map((m) => ({ name: m.label, why: m.locked! })) : [], advice: screen === 'play' && level === 'guided' ? view?.hint?.text : undefined, ideas: terms }, (id) => openGuide(id), (door, about) => { document.querySelector<HTMLDialogElement>('#ask')?.close(); if (door === 'howto') openHowTo(about === 'game:controls' ? 'controls' : about === 'game:colors' ? 'windows' : about === 'game:play' && screen === 'play' ? side : 'idea', undefined, learnToPlay); else if (door === 'tutorial') learnToPlay(); else if (door === 'tour') { if (screen === 'play' && view?.phase !== 'over') tour(side === 'attacker' ? 'attacker' : view!.phase === 'prepare' ? 'prepare' : 'alert', true); else help(); } else if (door === 'settings') openSettings(paintCorner); else if (door === 'guide') openGuide(); else if (door === 'lab') void openLab(); else openRecord((s, d) => { scenario = s; side = d; go('cases'); }); });
  }

  function home() { setMap(false); follow = false; tool = undefined; room = undefined; item = null; hoverItem = null; selected = -1; city.setSelected(-1); root.removeAttribute('data-picked'); insets(); city.overview(); }

  // ------------------------------------------------------------ helpers
  const learn = (id: string | undefined, text = 'Learn more') => id && lessonById.has(id) ? h('button', { class: 'link', onclick: (e: Event) => { e.stopPropagation(); openGuide(id); } }, text) : null;
  const statusOf = (i: number): { status: LiveStatus; known: boolean } => { const v = view?.hosts[HOSTS[i].id]; return v ? { status: v.status, known: v.known } : { status: 'healthy', known: true }; };
  const hostName = (id?: string) => (!id || id === 'internet' ? 'outside' : HOST_BY_ID.get(id)?.kind === 'workstation' ? whoShort(id) : HOST_BY_ID.get(id)?.name ?? id);
  /** How much of a phone's screen the open sheet covers right now. */
  const covered = () => { const top = [...ui.querySelectorAll<HTMLElement>('.left, .right')].filter((e) => e.offsetHeight > 1).map((e) => innerHeight - (parseFloat(getComputedStyle(e).bottom) || 0) - e.offsetHeight).filter((t) => t > innerHeight * 0.2)[0]; /* where it will rest, also while it still slides in */ return top === undefined ? Math.min(innerHeight * 0.56, 480) : Math.min(innerHeight * 0.68, innerHeight - top); };
  const insets = () => {
    if (innerWidth < 960 && innerHeight < 500 && innerWidth > innerHeight && (screen === 'play' || screen === 'explore')) { city.inset(0, screen === 'play' || selected >= 0 ? innerWidth * 0.46 : 0, 60, 0); return; }
    if (mapOn) { city.inset(0, 0, 60, 90); return; }
    if (innerWidth < 900) { city.inset(0, 0, screen === 'play' ? Math.max(60, (ui.querySelector('.top')?.getBoundingClientRect().bottom ?? 60) + 6) : 60, screen === 'title' ? 330 : screen === 'explore' && selected < 0 ? 60 : covered()); return; }
    const z = innerWidth >= 2400 && innerHeight >= 1200 ? 1.35 : innerWidth >= 1800 && innerHeight >= 900 ? 1.12 : 1; // the panels are larger on large screens, see the end of style.css
    if (screen === 'title') city.inset(0, 0, 60, 290 * z); else if (screen === 'cases') city.inset(Math.min(900, innerWidth * 0.62), 0, 0, 0); else if (screen === 'debrief') city.inset(620 * z, 0, 0, 0);
    else if (screen === 'replay') city.inset(0, 0, 0, 90 * z); else if (screen === 'explore') city.inset(0, selected >= 0 ? 380 * z : 0, 0, 0); else city.inset(360 * z, 380 * z, 40, view?.phase === 'live' ? 120 * z : 0);
  };

  function go(next: Screen) {
    closeTag();
    setMap(false); if (!teaching && !(tutorial.on && next === 'debrief')) tutorial.stop(); intro.stop(); coach.stop(); tool = undefined; city.setTargets([]);
    if (city.inside) city.leave(); if (screen === 'play') notice.classList.remove('on'); // what was said in one game is not true in the next
    screen = next; delete root.dataset.phase; delete root.dataset.tab; delete root.dataset.busy; root.removeAttribute('data-belt'); selected = -1; root.removeAttribute('data-picked'); city.setSelected(-1); room = undefined; item = null; regions.clear(); root.dataset.screen = next; root.dataset.side = next === 'play' || next === 'cases' || next === 'debrief' ? side : '';
    if (next === 'title' || next === 'explore') { game = undefined; view = undefined; world = new LiveCity(); film = undefined; }
    city.load(film && next === 'replay' ? film : world.timeline);
    city.mode = next === 'title' || next === 'cases' ? 'orbit' : next === 'replay' ? 'follow' : 'free';
    if (next === 'explore') city.overview();
    insets(); paintCorner(); ui.replaceChildren(...screens[next]()); ui.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ title
  const LAB = import.meta.glob<{ openLab(o?: { learn(id: string): void }): void }>('./lab.ts')['./lab.ts'] as (() => Promise<{ openLab(o?: { learn(id: string): void }): void }>) | undefined;
  async function openLab() { say('One moment, the assistant is waking up.'); try { (await LAB!()).openLab({ learn: (id) => openGuide(id) }); } catch (e) { console.error(e); say('The assistant did not load. Check your connection and try again.'); } }
  const regions = new Map<string, Region>();
  const region = (name: string, el: HTMLElement) => { regions.set(name, new Region(el)); return el; };

  const screens: Record<Screen, () => Node[]> = {
    title: () => [
      h('header', { class: 'brand big' }, h('h1', {}, 'Breach City'), h('p', {}, 'Play a real hack, or stop one. This city is a company, and every building is one of its computers.'), !SCENARIOS.some((x) => best(x.id, 'attacker') || best(x.id, 'defender')) && h('div', { class: 'start' }, !store.list('toured').includes('tutorial') ? h('button', { class: 'primary first', 'data-first': true, onclick: learnToPlay }, icon('play'), openLesson() ? 'Go on with the tutorial' : 'Start here: learn to play') : null,
        !unfinished() && h('button', { class: store.list('toured').includes('tutorial') ? 'primary first' : 'link', onclick: () => { side = 'attacker'; scenario = 'invoice'; level = 'guided'; sound.open(); begin(); } }, store.list('toured').includes('tutorial') ? 'Play your first break-in' : 'Skip it and break in right away'))),
      h('div', { class: 'sides' },
        h('button', { class: 'side attack', onclick: () => { side = 'attacker'; sound.open(); go('cases'); } }, h('span', { class: 'pic boat' }), h('b', {}, 'Break in'), h('span', {}, 'Play the red team. Pick up the tools, find a way in, and stay unnoticed.')),
        h('button', { class: 'side defend', onclick: () => { side = 'defender'; sound.open(); go('cases'); } }, h('span', { class: 'pic tower' }), h('b', {}, 'Hold the city'), h('span', {}, 'Play the blue team. Spend wisely, chase the alerts, and stop the attack.'))),
      h('nav', { class: 'extras' }, unfinished() && h('button', { class: 'now', onclick: () => { sound.open(); resume(unfinished()!); } }, `Continue "${SCENARIO_BY_ID[unfinished()!.scenario].title}"`), h('button', { class: 'how', onclick: () => help() }, icon('help'), 'How to play'), h('button', { onclick: () => { sound.tap(); go('explore'); } }, 'Walk around the city'), h('button', { onclick: () => openGuide() }, 'Field guide'), LAB && h('button', { onclick: () => void openLab() }, 'Test the AI assistant'), h('button', { onclick: () => openRecord((s, d) => { scenario = s; side = d; go('cases'); }) }, 'Your record')),
    ],

    cases: () => {
      const list = h('div', { class: 'case-list', role: 'radiogroup', 'aria-label': 'Choose a case' }), detail = h('div', { class: 'case-detail' });
      const paint = () => {
        const s = SCENARIO_BY_ID[scenario], real = caseById.get(s.realCase), open = shelf().find((q) => same(q, { scenario, side }));
        list.replaceChildren(...SCENARIOS.map((x) => h('button', { role: 'radio', 'aria-checked': String(x.id === scenario), onclick: () => { scenario = x.id; sound.tap(); paint(); list.querySelector<HTMLElement>('[aria-checked=true]')?.focus(); } }, h('b', {}, x.title), h('span', {}, x.hook), best(x.id, side) && h('i', {}, `Best grade ${best(x.id, side)}`))));
        detail.replaceChildren(
          h('p', { class: 'brief' }, s.briefing[side]), h('p', { class: 'goal' }, h('b', {}, best(scenario, side) || level !== 'guided' ? 'Your task' : 'What it is about'), best(scenario, side) || level !== 'guided' ? 'Every new game deals you another task, another day and other surprises.' : s.goal[side]),
          h('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Difficulty' }, ...LEVELS.map(([id, name, what]) => h('button', { role: 'radio', 'aria-checked': String(id === level), onclick: () => { level = id; sound.tap(); paint(); detail.querySelector<HTMLElement>('.levels [aria-checked=true]')?.focus(); } }, h('b', {}, name), h('span', {}, what)))), h('p', { class: 'level-what' }, `${LEVELS.find(([id]) => id === level)![2]}.`),
          h('div', { class: 'go' }, open && h('button', { class: 'primary', onclick: () => { sound.open(); resume(open); } }, `Continue your game (${LEVELS.find(([id]) => id === open.level)![1]})`), h('button', { class: open ? 'second' : 'primary', onclick: begin }, open ? 'Start a new one' : side === 'attacker' ? 'Start the attack' : 'Start the shift'), real && h('button', { class: 'link', onclick: () => openGuide(real.id) }, `Based on a real breach: ${real.name}, ${real.year}`)));
      };
      paint(); arrows(list); arrows(detail);
      return [h('section', { class: 'panel cases' }, h('button', { class: 'plain backlink', onclick: () => go('title') }, icon('back'), side === 'attacker' ? 'Break in' : 'Hold the city'), h('h2', { tabindex: '-1', 'data-first': true }, side === 'attacker' ? 'Choose your way in' : 'Choose what you are up against'), h('div', { class: 'case-split' }, list, detail))];
    },

    play: () => [
      region('top', h('section', { class: 'panel top' })), region('story', h('section', { class: 'panel left', 'aria-label': 'What is happening' })), region('moves', h('section', { class: 'panel right', 'aria-label': 'What you can do' })),
      region('belt', h('nav', { class: 'belt panel', 'aria-label': 'Your tools' })), region('tabs', h('nav', { class: 'tabs panel' })),
    ],

    debrief: () => {
      const e = view!.ending!, real = caseById.get(view!.scenario.realCase), won = e.winner === side;
      return [h('section', { class: `panel debrief ${won ? 'won' : 'lost'}` },
        h('div', { class: 'verdict' }, h('div', {}, h('h2', { tabindex: '-1', 'data-first': true }, e.title), h('p', {}, e.summary), e.missed && h('p', { class: 'missed' }, e.missed)), tag('grade', e.grade, 'grade')),
        h('dl', { class: 'facts' }, ...((e as typeof e & { facts?: { value: string; label: string }[] }).facts?.map((q): [string, string] => [q.value, q.label]) ?? [[String(e.machinesLost), e.machinesLost === 1 ? 'machine lost' : 'machines lost'], [e.dataStolen ? 'Yes' : 'No', 'data stolen'], [e.recoverable ? 'Safe' : 'Gone', 'backups'], [`${Math.round(e.uptime)}%`, 'of work kept running']]).map(([a, b]) => h('div', {}, h('dd', { class: 'num' }, a), h('dt', {}, b)))),
        h('div', { class: 'go' }, h('button', { class: 'primary', onclick: watchTruth }, side === 'defender' ? 'See what really happened' : 'Watch it all again'), h('button', { class: 'second', onclick: () => { side = side === 'attacker' ? 'defender' : 'attacker'; go('cases'); } }, side === 'attacker' ? 'Now defend against it' : 'Now try the attack'), h('button', { class: 'second', onclick: begin }, 'Play again'), h('button', { class: 'second', onclick: () => void share() }, icon('share'), 'Share')), nextCase(),
        h('h3', {}, 'The moments that decided it'),
        h('ol', { class: 'turns' }, ...e.turningPoints.map((t) => h('li', { class: t.good ? 'good' : 'bad' }, h('span', { class: 'num when' }, clock(t.minute)), h('div', {}, h('b', {}, t.title), h('p', {}, t.lesson), learn(t.learn, `Learn: ${plainName(t.learn)}`))))),
        real && h('h3', {}, 'This really happened'), real && caseBody(real, true))];
    },

    replay: () => [
      region('caption', h('section', { class: 'panel caption', 'aria-live': 'polite' })),
      h('footer', { class: 'panel transport' },
        h('button', { class: 'playbtn', 'aria-label': 'Pause', onclick: () => { if (filmTime >= film!.length) filmTime = 0; filmOn = !filmOn; } }, icon('pause')), h('button', { class: 'step', 'aria-label': 'Previous moment', onclick: () => turn(-1) }, icon('prev')), h('button', { class: 'step', 'aria-label': 'Next moment', onclick: () => turn(1) }, icon('next')), h('div', { class: 'num time' }, clock(0)),
        h('div', { class: 'rail' }, h('div', { class: 'bar' }, h('i')), ...film!.beats.map((b) => h('i', { class: b.path || b.event.effects.length ? 'tick' : 'tick minor', 'data-o': b.event.outcome, 'data-hidden': (b.event as GameEvent).seen === false, style: `left:${((b.start / film!.length) * 100).toFixed(2)}%` })), h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Move through the attack', oninput: (e: Event) => { filmTime = (Number((e.target as HTMLInputElement).value) / 1000) * film!.length; filmOn = false; } })),
        h('button', { class: 'second', onclick: () => go('debrief') }, 'Back to the report')),
    ],

    explore: () => [h('header', { class: 'brand' }, h('h1', {}, 'Breach City'), h('p', {}, `The network of ${COMPANY}, a made-up company. ${touch() ? 'Tap' : 'Click'} any building to fly to it.`)), region('moves', h('section', { class: 'panel right explore', 'aria-label': 'This building' }))],
  };

  /** The first story on this side that has not been won yet. */
  function nextCase(): Node | null {
    const left = SCENARIOS.filter((s) => s.id !== scenario && !best(s.id, side)), next = left[0]; if (!next) return null;
    return h('div', { class: 'upnext' }, h('div', {}, h('b', {}, `Next story: ${next.title}`), h('p', {}, next.hook)), h('button', { class: 'second', onclick: () => { scenario = next.id; go('cases'); } }, 'Look at it'));
  }
  async function share() {
    const e = view!.ending!, text = side === 'attacker' ? `I ${e.winner === 'attacker' ? 'broke into' : 'got caught breaking into'} Breach City in "${view!.scenario.title}". Grade ${e.grade}.` : `I ${e.winner === 'defender' ? 'held' : 'lost'} Breach City in "${view!.scenario.title}". Grade ${e.grade}, ${Math.round(e.uptime)}% of work kept running.`, url = 'https://breach-city.vercel.app';
    try { if (navigator.share && touch()) await navigator.share({ title: 'Breach City', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); say('Copied. Paste it anywhere.'); } } catch (err) { if ((err as Error).name !== 'AbortError') { say(`Copy this link: ${url.replace(/^https?:\/\//, '').replace(/\/$/, '')}`); } }
  }

  // ------------------------------------------------------------ saved game: closing the page should not cost anyone their city
  interface Saved { /** Which assignment was dealt. */ task?: string; scenario: ScenarioId; side: Side; level: Difficulty; seed: number; did: (string | number)[] }
  let saved: Saved | undefined; const SAVE = 'breach:game2';
  const jot = (did: (string | number)[], what: string | number) => { const last = did.at(-1); if (typeof what === 'number' && typeof last === 'number') did[did.length - 1] = last + what; else did.push(what); };
  const keep = (what: string | number) => { if (tutorial.on && lesson) { jot(lesson.did, what); storeLesson(); } if (!saved) return; jot(saved.did, what); try { localStorage.setItem(SAVE, JSON.stringify(saved)); localStorage.setItem(SHELF, JSON.stringify([...shelf().filter((q) => !same(q, saved!)), saved])); } catch { /* private mode */ } };
  /** The tutorial on its way: which half, every move in it, and the step. Loading the page again goes on from there. */
  interface Lesson { which: Side; did: (string | number)[]; at: number }
  let lesson: Lesson | undefined; const LESSON = 'breach:lesson';
  const storeLesson = () => { try { if (lesson) localStorage.setItem(LESSON, JSON.stringify(lesson)); else localStorage.removeItem(LESSON); } catch { /* storage is blocked */ } };
  const openLesson = (): Lesson | undefined => { try { const q = JSON.parse(localStorage.getItem(LESSON) ?? 'null') as Lesson | null; return q && (q.which === 'attacker' || q.which === 'defender') && Number.isInteger(q.at) && q.at > 0 && Array.isArray(q.did) && q.did.every((d) => (typeof d === 'number' ? Number.isFinite(d) && d >= 0 : typeof d === 'string')) ? q : undefined; } catch { return undefined; } };
  /** Plays the same moves again on a fresh game of the same number, and shows how things stand. */
  function replay(did: (string | number)[]) {
    for (const d of did) { if (view!.phase === 'over') break; if (typeof d === 'number') game!.advance(d); else { const [id, skill, took] = d.split('|'); if (game!.moves().some((m) => m.id === id && !m.locked)) game!.play(id, skill ? { skill: Number(skill), ...(took === undefined ? {} : { took: took.split(';').filter(Boolean) }) } : undefined); } }
  }
  function caughtUp() { view = game!.view(); moves = game!.moves(); world.reset(statusOf); syncLinks(); log = game!.history().filter((e) => e.seen); story = log.at(-1); readTo = log.length; if (view.phase === 'over') endAt = 0.5; }
  /** One unfinished game for every story and side, the last one played at the end. */
  const SHELF = 'breach:games', same = (a: Saved, b: Pick<Saved, 'scenario' | 'side'>) => a.scenario === b.scenario && a.side === b.side;
  const shelf = (): Saved[] => { try { const all = JSON.parse(localStorage.getItem(SHELF) ?? '[]') as unknown; return Array.isArray(all) ? (all as (Saved | null)[]).filter((q): q is Saved => valid(q) && q.did.length > 0) : []; } catch { return []; } };
  /** Only a game this version knows. A tab may stay open across an update, and storage can hold anything. */
  const valid = (q: Saved | null): q is Saved => !!q && SCENARIOS.some((x) => x.id === q.scenario) && (q.side === 'attacker' || q.side === 'defender') && LEVELS.some(([id]) => id === q.level) && Number.isFinite(q.seed) && Array.isArray(q.did) && q.did.every((d) => (typeof d === 'number' ? Number.isFinite(d) && d >= 0 : typeof d === 'string'));
  /** `fresh`: also a game without a single move yet, for carrying on after an update. */
  const unfinished = (fresh = false): Saved | undefined => { try { const q = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Saved | null; return valid(q) && (fresh || q.did.length) ? q : shelf().at(-1); } catch { return shelf().at(-1); } };
  const forget = (q: Pick<Saved, 'scenario' | 'side'> = { scenario, side }) => { saved = undefined; try { localStorage.removeItem(SAVE); localStorage.setItem(SHELF, JSON.stringify(shelf().filter((x) => !same(x, q)))); } catch { /* storage is blocked, so there is nothing to forget */ } };
  function resume(q: Saved) {
    const before = { scenario, side, level };
    try { ({ scenario, side, level } = q); begin(q.seed, typeof q.task === 'string' ? q.task : undefined); replay(q.did); } catch (e) { console.warn('That game could not be opened again.', e); forget(q); ({ scenario, side, level } = before); go('cases'); return; }
    saved = q; try { localStorage.setItem(SAVE, JSON.stringify(q)); } catch { /* storage is blocked */ } caughtUp();
  }

  // ------------------------------------------------------------ play
  function begin(given?: unknown, dealt?: string) {
    const seed = typeof given === 'number' ? given : Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9);
    const last = `task:${scenario}:${side}`, first = level === 'guided' && !best(scenario, side) && !store.get(last), fresh = createGame({ scenario, side, difficulty: level, seed, task: dealt ?? (first ? 'classic' : undefined), avoid: dealt ? undefined : store.get(last) ?? undefined }); if (typeof given !== 'number') store.set(last, fresh.view().task.id); game = fresh; view = fresh.view(); moves = fresh.moves(); world = new LiveCity(); world.reset(statusOf);
    story = undefined; alarms = []; stale = undefined; verdict = undefined; bump = undefined; justDid = false; skipping = false; log = []; owed = 0; paused = true; speed = 1; endAt = 0; tab = 'moves'; go('play'); city.overview(1.6); syncLinks(); saved = teaching ? undefined : { task: view.task.id, scenario, side, level, seed, did: [] }; if (saved) try { localStorage.setItem(SAVE, JSON.stringify(saved)); } catch { /* storage is blocked */ } workNote = ''; readTo = 0; tools = []; const mine = side; arriving = loadTools(mine).then((t) => { if (side === mine && game === fresh) tools = t; }).catch((e: unknown) => { console.error(e); }).finally(() => { if (game === fresh) arriving = undefined; }); if (history.state !== 'play') history.pushState('play', ''); if (typeof given !== 'number') opening();
  }

  function syncLinks() {
    const l = view?.links; world.held.clear(); if (!l) return;
    if (!l.bridge) world.held.add('office-core'); if (!l.cables) { world.held.add('office-cloud'); world.held.add('core-cloud'); }
  }

  /** What security did during your own job, the worst first: a machine lost, then you were seen, then the bar. */
  const gravity = (e: SimEvent) => (/^Security cuts off|is dead$|cut off/.test(e.title) ? 3 : /^Security finds you|onto your story/.test(e.title) ? 2 : ALARMS.has(e.title) ? 1 : 0);
  function receive(events: GameEvent[], own = false) {
    const before = view!; if (!world.busy) stale = { view: before, moves }; view = game!.view(); moves = game!.moves(); syncLinks();
    const seen = events.filter((e) => e.seen); if (seen.length) skipping = false;
    // News that comes by itself never stands above the words of the last job.
    if (!own && seen.length) { workNote = ''; slipped = false; }
    const mine = side === 'attacker' && seen.some((e) => e.side === 'attacker'), last = seen.at(-1); let begun = false;
    const told = seen.find((e) => e.feedback)?.feedback; if (told) verdict = told; else if (seen.length) verdict = undefined; if (events.some((e) => e.failed)) workNote = ''; // the hands were done, the job was not
    if (before.phase === 'prepare') { for (const e of seen) { story = e; log.push(e); live.textContent = `${e.title}. ${e.detail}`; } stale = undefined; if (view.phase === 'prepare') return; } // shopping happens at once
    else world.push(seen, statusOf, side === 'attacker' ? 0.72 : 0.6, (e) => {
      if (!begun) { begun = true; alarms = []; }
      // The result of your own job keeps the headline, and what security did meanwhile stands right below it.
      if (mine ? seen.some((x) => x.index === e.index && x.side === 'defender') && !(e.index === last?.index && game!.view().phase === 'over') : ALARMS.has(e.title) && story && seen.length > 1) alarms = [...alarms, e].sort((a, b) => gravity(b) - gravity(a)).slice(0, 2); else story = e; log.push(e); if (e.by) flash = world.time; live.textContent = `${e.title}. ${e.detail}`;
      if (e.effects.some((f) => f.status === 'encrypted')) sound.dark(); else if (e.outcome === 'blocked') sound.blocked(); else if (e.outcome === 'success' && e.effects.length) sound.spread(); else sound.tap();
    });
    const fresh = view.alerts.filter((a) => !before.alerts.some((b) => b.id === a.id));
    if (fresh.length && view.phase !== 'over') {
      if (side === 'defender' && !seen.length) { verdict = undefined; workNote = ''; slipped = false; justDid = false; readTo = log.length; } // the alert is the news now, not the last job
      sound.alert(); skipping = false; setMap(false); const aim = moves.find((m) => m.id === view!.hint?.move)?.to, a = fresh.find((q) => q.host === aim) ?? fresh[0], at = hostIndex(view.alerts.some((q) => q.host === aim && q.state === 'new') ? aim! : a.host); live.textContent = `New alert. ${a.title}`;
      if (side === 'defender') {
        if (level === 'guided' || fresh.some((q) => q.severity === 'high')) paused = true;
        later(() => tour('alert'));
        if (!city.inside && selected !== at) { if (level === 'guided' && !reduced) choose(at); else say(`New alert at ${hostName(HOSTS[at].id)}`, { label: 'Go there', run: () => choose(at) }); }
      }
    }
    if (seen.some((e) => e.from !== e.to || e.effects.length) && !room && side === 'attacker' && !reduced) { follow = true; city.mode = 'follow'; }
    if (view.now && view.now.id !== before.now?.id) { const n = view.now; later(() => { if (screen === 'play') { say(n.title); sound.tap(); } }); }
    if (view.phase === 'over') { notice.classList.remove('on'); if (!endAt) endAt = world.timeline.end + 1.2; }
    if (city.inside && selected >= 0) { const fresh = roomFor(selected); if (JSON.stringify(fresh) !== JSON.stringify(room)) { const i = selected; later(() => { if (city.inside && selected === i) { room = fresh; const did = city.refresh(fresh); if (did.includes('taken')) sound.taken(); else if (did.includes('locked')) sound.dark(); else if (did.length) sound.open(); } }); } city.setInsideStatus(insideStatus(selected)); }
  }

  /** Runs once whatever is on its way has arrived. */
  let waiting: (() => void)[] = [];
  const later = (run: () => void) => { waiting.push(run); };

  const toolOf = (m: Move) => tools.find((t) => t.fits(m));
  const spotOf = (m: Move) => [m.to, m.from].find((id): id is string => !!id && HOST_BY_ID.has(id)); // the list names it anyway, so it may glow before it was explored
  /** Does a move by hand: opens the right tool, and plays the move with how well it went. */
  function work(m: Move, sure = false) {
    if (m.id === 'settle' && !m.locked && !sure && !world.busy && view?.phase === 'live') { sound.tap(); say('This ends your attack before you reach the goal.', { label: 'End it anyway', run: () => work(m, true) }); return; } // giving up is never one slip of the finger
    if (!m.locked && game && !bench && world.busy) say('One moment. Your last step is still on its way.'); if (m.locked || !game || world.busy || bench) return; if (arriving) { const g = game; void arriving.then(() => { if (game === g) work(m); }); return; } const t = toolOf(m); if (!t) { act(m); return; }
    bench = true; closeTag(); sound.open(); let evidence: ToolJob['evidence'], habits: ToolJob['habits']; try { evidence = game.evidence(m.id); habits = [m.to, m.from].map((id) => (id && id !== 'internet' ? game!.habits(id) : undefined)).find(Boolean); } catch (e) { console.error(e); } const host = (id?: string) => (id ? HOST_BY_ID.get(id) : undefined);
    let seed = (saved?.seed ?? 1) + (saved?.did.length ?? 0) * 7919; for (const c of m.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    openBench(t, { move: m, side, level, view: view!, to: host(m.to), from: host(m.from), toName: hostName(m.to), fromName: hostName(m.from), seed, calm: reduced, evidence, habits, learn: (id) => openGuide(id), sound: { tap: () => sound.tap(), good: () => sound.blocked(), bad: () => sound.spread() } }, (r) => { bench = false; if (r) act(m, r); });
  }
  function pickTool(t: Tool | undefined) {
    const next = t && t === tool ? undefined : t; if (city.inside) leave(); if (selected >= 0) choose(-1, false); tool = next; sound.tap(); if (!tool) return;
    const can = moves.filter((m) => !m.locked && tool!.fits(m)); if (innerWidth < 900) tab = 'moves';
    if (can.length === 1 && level === 'guided') work(can[0]); /* without help, the price is shown before the work begins */ else if (can.length) { follow = false; city.gather([...new Set(can.map(spotOf).filter((x): x is string => !!x).map(hostIndex))]); }
  }
  /** The tool in hand meets a building. */
  function useOn(i: number): boolean {
    if (!tool || i < 0) return false; const id = HOSTS[i].id, can = moves.filter((m) => !m.locked && tool!.fits(m) && spotOf(m) === id); if (!can.length) return false;
    if (can.length === 1) work(can[0]); else { const t = tool; choose(i); tool = t; } return true;
  }

  /** The newest thing on the desk is what the player just did, and not an alert that came in. */
  let justDid = false;
  function act(m: Move, r?: ToolResult) {
    if (m.locked || !game || world.busy || !moves.some((x) => x.id === m.id && !x.locked)) return; tool = undefined; workNote = r?.note ?? ''; justDid = true; slipped = !!r && r.skill < 0.45;
    if (room && m.to && m.to !== 'internet' && m.to !== HOSTS[selected]?.id) { leave(); selected = -1; city.setSelected(-1); root.removeAttribute('data-picked'); insets(); } // walk along to where it happens
    sound.tap(); if (innerWidth < 900 && view?.phase !== 'prepare') tab = 'story';
    if (m.item && room && m.item.room === HOSTS[selected]?.id && room.floors[m.item.floor]?.items[m.item.item]) { item = { floor: m.item.floor, item: m.item.item }; city.showItem(item, true); }
    const skill = r ? Math.round(r.skill * 100) / 100 : undefined; const took = r?.took; keep(skill === undefined ? m.id : `${m.id}|${skill}${took ? `|${took.join(';')}` : ''}`); receive(game.play(m.id, skill === undefined ? undefined : { skill, ...(took ? { took } : {}) }), true);
    if (m.id === START_ID) { paused = false; skipping = true; story = undefined; verdict = undefined; }
  }

  const insideStatus = (i: number) => { const s = statusOf(i).status; return s === 'suspicious' ? 'healthy' : s; };
  const roomFor = (i: number): Inside => insideOf(HOSTS[i].id, view?.rooms?.[HOSTS[i].id]);

  function choose(i: number, fly = true) {
    if (i >= 0 && !statusOf(i).known) { sound.tap(); say('You have not found this building yet. Look around from a machine you hold.'); return; }
    if (mapOn && i >= 0) setMap(false); if (i !== selected) tool = undefined;
    if (i === selected && fly && !city.inside) { if (i >= 0 && statusOf(i).known) enter(i); return; }
    if (city.inside) return;
    selected = i; item = null; city.setSelected(i); root.toggleAttribute('data-picked', i >= 0); if (innerWidth < 900) tab = 'moves';
    insets(); if (i >= 0 && fly) { follow = false; sound.tap(); city.visit(i); } else if (i < 0 && fly) city.overview();
  }
  function enter(i: number) { follow = false; selected = i; root.toggleAttribute('data-picked', true); room = roomFor(i); item = null; sound.open(); insets(); city.enter(i, room, insideStatus(i)); }
  function leave() { room = undefined; item = null; hoverItem = null; city.leave(); }

  function watchTruth() { film = new Playback({ events: game!.history() }); filmTime = 0; filmOn = true; go('replay'); }

  // ------------------------------------------------------------ panels
  const marks = (m: Move, where: boolean): (Node | null)[] => [
    where && m.from && m.from !== 'internet' && m.from !== m.to ? h('span', { class: 'from' }, `from ${hostName(m.from)}`) : null,
    m.cost !== undefined ? tag('points', m.cost < 0 ? `gives back ${plural(-m.cost, 'point')}` : plural(m.cost, 'point')) : m.minutes ? tag('minutes', `${m.minutes} min`) : null,
    m.noise !== undefined && !m.locked ? tag(`noise:${m.noise}`, NOISE[m.noise], `noise${m.noise}`) : null, m.disruption ? tag(`disruption:${m.disruption}`, BREAKS[m.disruption]) : null,
  ];
  const point = (m: Move) => { if (m.to && m.to !== 'internet' && statusOf(hostIndex(m.to)).known) city.setHover(hostIndex(m.to)); };
  const moveRow = (m: Move, mark: '' | 'hint' | 'choice', where: boolean) => { const t = toolOf(m), notes = marks(m, where).filter((n): n is Node => !!n), why = learn(m.lesson, 'Why'); return h('div', { class: `move ${mark}${m.locked ? ' locked' : ''}` },
    h('button', { 'data-key': m.id, 'aria-disabled': m.locked ? 'true' : undefined, onclick: () => work(m), onpointerenter: () => point(m), onfocus: () => point(m) }, t && h('span', { class: 'with' }, glyph(t.icon)), h('b', {}, m.label), h('span', { class: 'why' }, m.locked ?? m.why)),
    (notes.length || why) && h('div', { class: 'marks' }, ...notes, why)); };

  function moveList(list: Move[], where: boolean, v: GameView): Node[] {
    const open = list.filter((m) => !m.locked), shut = list.filter((m) => m.locked), out: Node[] = [], inside = side === 'attacker' && Object.values(v.hosts).some((x) => x.access !== 'none');
    // In the overview, routine work on machines nobody suspects stays out of the way. It is one click on the building away.
    const watched = new Set(v.alerts.filter((a) => a.state !== 'false-alarm' && a.state !== 'closed').map((a) => a.host));
    const routine = (m: Move) => where && side === 'defender' && v.phase === 'live' && !!m.to && HOST_BY_ID.has(m.to) && (v.hosts[m.to].status === 'healthy' || watched.has(m.to));
    const list2 = open.filter((m) => !routine(m)), order = (Object.keys(GROUPS) as Move['group'][]).filter((g) => g !== 'get-in' || !inside); if (inside) order.push('get-in');
    for (const g of order) {
      const here = list2.filter((m) => m.group === g); if (!here.length) continue; out.push(h('h3', {}, GROUPS[g]));
      const families = new Map<string, Move[]>(), rows: (Move | Move[])[] = [];
      for (const m of here) { if (!m.family || !where) { rows.push(m); continue; } const f = families.get(m.family); if (f) f.push(m); else { const fresh = [m]; families.set(m.family, fresh); rows.push(fresh); } }
      const draw = (q: Move | Move[]) => !Array.isArray(q) ? moveRow(q, '', where) : q.length < 3 ? q.map((m) => moveRow(m, '', where)) : h('details', { class: 'family', open: q[0].family === 'wake-copy' }, h('summary', {}, h('b', {}, `${FAMILY[q[0].family!] ?? q[0].label} (${q.length})`), h('span', {}, 'Pick from the list, or click a building in the city.')), ...q.map((m) => moveRow(m, '', where)));
      const few = where && v.phase === 'live' && rows.length > 4 ? 3 : rows.length; out.push(...rows.slice(0, few).flatMap(draw));
      if (few < rows.length) out.push(h('details', {}, h('summary', {}, `${rows.length - few} more`), ...rows.slice(few).flatMap(draw)));
    }
    if (list2.length < open.length) out.push(h('p', { class: 'quiet' }, 'Click any building to search it, call the person who works there, or cut it off.'));
    if (shut.length) out.push(where ? h('details', {}, h('summary', {}, `${plural(shut.length, 'move')} you cannot make yet`), ...shut.map((m) => moveRow(m, '', where))) : h('h3', {}, 'Not possible yet'), ...(where ? [] : shut.map((m) => moveRow(m, '', where))));
    return out;
  }

  /** Whoever has lost a machine to security was noticed, however quiet it is by now. */
  const heatWord = (x: number, risk = false) => (x < 12 && log.some((e) => e.title.startsWith('Security cuts off')) ? 'They have lost your trail' : x < 12 && !risk ? 'Nobody has noticed you' : x < 35 ? 'Someone saw something odd' : x < 60 ? 'Somebody looks into it' : x < 85 ? 'They are searching for you' : 'They are about to catch you');

  const CURES: Record<string, string> = { 'signout:admins': 'Sign everyone out', 'recall:bank': 'Ask the bank', 'warn:finance': 'Warn finance', 'shield:partner': 'Shut the door', 'fix:partner': 'Install the fix' };
  /** One alert, with everything you can do about it right on the card. */
  function alertCard(a: Alert, busy: boolean): Node {
    const i = hostIndex(a.about ?? a.host), acts = moves.filter((m) => (m.to === a.host || m.to === a.about) && !m.locked && ['investigate', 'contain'].includes(m.group)), check = acts.find((m) => m.id === `check:${a.id}`), call = a.state === 'new' && a.ask ? acts.find((m) => m.id.startsWith('call:')) : undefined, target = a.about ?? a.host, cure = a.state === 'confirmed' ? moves.find((m) => m.id === a.cure && !m.locked) : undefined, ring = moves.find((m) => m.id === a.ring && !m.locked);
    // A stolen name is not a machine, so nothing offers to unplug one for it.
    const cut = a.state === 'confirmed' && a.cure && view?.hosts[target].status !== 'compromised' ? undefined : acts.find((m) => m.id === `isolate:${target}`);
    const button = (m: Move | undefined, text: string) => m && h('button', { 'data-key': `a:${m.id}`, disabled: busy, title: m.why, onclick: () => work(m) }, h('b', {}, text), h('small', {}, `${m.minutes} min`));
    const open = a.state === 'new' || a.state === 'confirmed';
    return h('div', { class: 'alert', 'data-sev': a.severity, 'data-state': a.state, 'data-urgent': a.urgent && a.state === 'new', 'data-on': selected === i },
      h('button', { class: 'where', 'data-key': `w:${a.id}`, onclick: () => choose(i) }, h('span', { class: 'num' }, clock(a.minute)), h('b', {}, a.title)),
      a.state === 'new' && h('code', {}, a.raw), h('p', {}, ...rich(a.finding ?? a.plain)),
      h('small', { class: 'mark' }, a.state === 'new' && a.urgent ? 'Happening right now' : a.state === 'new' ? `Not checked yet, ${a.severity} priority` : a.state === 'confirmed' ? (a.beside ? 'Harmless alert, real intruder' : 'This is real') : a.state === 'false-alarm' ? 'False alarm' : 'Dealt with'),
      open && (check || call || cut || cure || ring) && h('div', { class: 'acts' }, button(check, 'Check it'), button(ring, ring ? `Ring ${ring.to === 'itd-02' ? 'Ruben' : 'Margot'}` : ''), !ring && button(call, 'Call them'), button(cure, CURES[a.cure ?? ''] ?? 'Deal with it'), button(cut, 'Cut it off')));
  }

  const floorList = (): Node | null => !room ? null : h('div', { class: 'floors' }, h('h3', {}, 'What is in here'), ...[...room.floors].reverse().map((f) => { const fi = room!.floors.indexOf(f); return h('div', {}, h('b', {}, f.name), h('p', {}, f.about), h('div', { class: 'things' }, ...f.items.map((q, qi) => h('button', { 'data-key': `i${fi}-${qi}`, 'aria-pressed': String(item?.floor === fi && item.item === qi), class: [q.prize ? 'prize' : '', (q as RoomItem).state ?? ''].join(' ').trim(), onclick: () => showItem({ floor: fi, item: qi }) }, q.name)))); }));

  /** On phones the details come after the jobs, so nobody has to scroll past them to play. */
  function hostHead(i: number, part: 'all' | 'head' | 'rest' = 'all'): Node[] {
    const x = HOSTS[i], v = view?.hosts[x.id], s = statusOf(i), mine = side === 'attacker' && !!view && s.status === 'compromised';
    const about = h('p', {}, `${x.about}.${x.segment === 'office' ? ` ${x.dept} department.` : ''}`), facts = (v?.facts ?? []).filter((f) => f.value !== x.about), it = room && item ? room.floors[item.floor].items[item.item] : undefined;
    const head = [
      h('button', { class: 'plain backlink', 'data-key': 'back', onclick: () => { if (item && room) { item = null; city.showItem(null, true); } else if (room) leave(); else choose(-1); } }, icon('back'), item ? 'The whole building' : room ? 'Step outside' : 'The whole city'),
      h('h2', {}, it ? it.name : hostName(x.id)), it ? h('p', {}, it.about) : part === 'all' ? about : null,
      it?.prize && !(it as RoomItem).state ? h('p', { class: 'prize' }, side === 'attacker' && view ? 'This is worth taking.' : 'An attacker would want this.') : null, !it && h('p', { class: 'state', 'data-s': s.status }, tag(mine ? 'held' : `status:${s.status}`, mine ? 'You hold this machine' : s.status === 'healthy' && facts.some((f) => f.label === 'Closed for now') ? 'Closed for now' : STATUS[s.status])),
    ], rest = [
      part === 'rest' && !it && about, !it && !room && facts.length > 0 && h('dl', { class: 'hostfacts' }, ...facts.map((f) => h('div', { class: f.good === undefined ? '' : f.good ? 'yes' : 'no' }, h('dt', {}, f.label), h('dd', {}, f.value)))),
      !it && !room && x.segment !== 'office' && h('p', {}, tag(`host:${x.id}`, 'What is this in a real company?')),
      !it && x.id === 'assistant' && screen === 'explore' && LAB && h('button', { class: 'primary wide', 'data-key': 'lab', onclick: () => void openLab() }, icon('ask'), 'Talk to the assistant'),
      !room && h('button', { class: 'second wide', 'data-key': 'enter', onclick: () => enter(i) }, icon('door'), 'Step inside'),
    ]; return [...(part === 'rest' ? [] : head), ...(part === 'head' ? [] : rest)].filter((n) => !!n) as Node[];
  }
  function showItem(i: { floor: number; item: number }) { item = i; sound.tap(); city.showItem(i, true); }

  /** What your last move did, whether it was wise, and what the other side did meanwhile. Always right above the next decision. */
  const result = (v: GameView): Node | null => !story || (!verdict && !v.news?.length && !workNote) ? null : h('div', { class: `result ${verdict ? (verdict.held ? 'held' : verdict.good ? (slipped || (side === 'attacker' && story.outcome === 'blocked') ? 'slip' : 'good') : slipped ? 'bad' : 'slip') : slipped ? 'slip' : ''}` },
    h('b', { class: 'what' }, story.title), workNote && h('p', {}, workNote), verdict && h('p', {}, ...rich(verdict.text)),
    ...(v.news ?? []).map((n) => h('div', { class: 'news' }, h('b', {}, n.title), h('p', {}, ...rich(n.text)))));

  /** Trust, money on its way, time until a fix: whatever this story turns on. */
  const meters = (v: GameView): Node | null => v.meters?.length ? h('div', { class: 'more-meters' }, ...v.meters.map((q) => h('div', { class: `meter${q.good ? ' good' : ''}` }, h('span', { title: q.text }, h('b', {}, q.label), ` ${q.text}`), h('div', { class: 'track2', role: 'meter', 'aria-label': q.label, 'aria-valuenow': Math.round(q.value), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `transform:scaleX(${Math.max(0, Math.min(1, q.value / 100))})` }))))) : null;
  let aimed = '', aims: number[] = [];
  /** The tool a colleague would pick up now. */
  const best0 = (v: GameView, list: Move[]) => { const m = list.find((x) => x.id === v.hint?.move && !x.locked); return m ? toolOf(m)?.id : undefined; };

  let drawn = 0;
  function drawPlay() {
    const attack = side === 'attacker', busy = world.busy, small = innerWidth < 900;
    if (!busy) { if (waiting.length) { const w = waiting; waiting = []; w.forEach((run) => run()); } if (stale) { react(stale.view, view!); stale = undefined; if (small && !attack && view!.phase === 'live' && view!.alerts.some((a) => a.state === 'new')) tab = 'story'; } }
    // While something is still on its way, the desk keeps showing what was true before. No spoilers.
    const v = busy && stale ? { ...stale.view, minute: attack ? stale.view.minute : view!.minute } : view!, list = busy && stale ? stale.moves : moves, prep = v.phase === 'prepare';
    root.dataset.tab = small ? tab : ''; root.dataset.busy = String(busy); root.dataset.phase = view!.phase;
    regions.get('top')!.draw(JSON.stringify([v.heat, attack && heatWord(v.heat, !!v.risk), Math.round(v.uptime), Math.round(v.minute), paused, speed, skipping, prep, v.goals, v.timeLeft, v.meters, bump]), () => [
      h('div', { class: 'mission' }, h('b', {}, v.scenario.title, h('small', {}, LEVELS.find(([id]) => id === level)?.[1] ?? '')), h('span', {}, v.task.text)),
      attack ? h('div', { class: 'meter', 'data-hot': v.heat >= 60, 'data-bump': !!bump?.bad }, tag('heat', heatWord(v.heat, !!v.risk)), bump && h('b', { class: 'bump', 'data-bad': bump.bad }, bump.text), h('div', { class: 'track2', role: 'meter', 'aria-label': 'How close security is to catching you', 'aria-valuenow': Math.round(v.heat), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `transform:scaleX(${v.heat / 100})` })))
        : h('div', { class: 'meter good', 'data-hot': v.uptime < 70, 'data-bump': !!bump?.bad }, tag('uptime', `${Math.round(v.uptime)}% of work running`), bump && h('b', { class: 'bump', 'data-bad': bump.bad }, bump.text), h('div', { class: 'track2', role: 'meter', 'aria-label': 'Work still running', 'aria-valuenow': Math.round(v.uptime), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `transform:scaleX(${v.uptime / 100})` }))),
      h('div', { class: 'num when' }, clock(v.minute), v.timeLeft === undefined || v.phase !== 'live' ? null : attack && v.timeLeft <= 180 ? h('small', { 'data-last': v.timeLeft <= 60 }, `${clock(v.timeLeft)} left`) : tag(`ends:${side}`, `of ${clock(v.minute + v.timeLeft).replace(' 00m', '')}`, 'ends')),
      null,
      !attack && !prep ? h('div', { class: 'speeds', role: 'group', 'aria-label': 'Time' }, h('button', { 'data-key': 'pause', 'aria-pressed': String(paused), 'aria-label': paused ? 'Let time run' : 'Pause', onclick: () => { paused = !paused; skipping = false; } }, icon(paused ? 'play' : 'pause')), ...[1, 3].map((n) => h('button', { 'data-key': `x${n}`, 'aria-pressed': String(!paused && !skipping && speed === n), onclick: () => { speed = n; paused = false; skipping = false; } }, `${n}x`)), h('button', { class: 'skip', 'data-key': 'skip', 'aria-pressed': String(skipping && !paused), title: 'Skip ahead until something happens', 'aria-label': 'Skip ahead until something happens', onclick: () => { skipping = true; paused = false; } }, icon('next'))) : null,
    ]);

    const lit = world.time - flash < 3.5 ? story?.by : undefined;
    regions.get('story')!.draw(JSON.stringify([story?.index, story?.title, alarms.map((e) => e.index), log.length, v.alerts, v.keys, v.goals, prep, selected, busy, verdict, lit, v.defenses, v.meters, small, readTo, workNote, v.news, v.toll, justDid]), () => {
      const now = story, plan = h('ol', { class: 'plan', 'aria-label': 'Your plan' }, ...v.plan.steps.map((t, k) => h('li', { 'data-now': k === v.plan.done, 'data-done': k < v.plan.done }, t))), unread = small && !busy && !prep && v.phase === 'live' && log.length > readTo, told = unread ? result(v) : null, out: (Node | null)[] = [level !== 'guided' || small && unread && !tutorial.on ? null : plan, meters(v), v.toll && !v.news?.some((n) => n.text.includes(v.toll!)) ? h('p', { class: 'toll' }, v.toll) : null], open = v.alerts.filter((a) => a.state === 'new' || a.state === 'confirmed').reverse().sort((a, b) => Number(b.state === 'confirmed') - Number(a.state === 'confirmed')), done = v.alerts.filter((a) => a.state === 'closed' || a.state === 'false-alarm').reverse();
      const latest = now && h('div', { class: 'now', 'data-o': now.outcome }, h('h2', {}, now.title), h('p', {}, ...rich(now.detail)), now.by && DEFENSE_BY_ID[now.by] ? h('p', { class: 'by' }, DEFENSE_BY_ID[now.by].name) : null, now.technique ? learn(now.technique.id, `Learn: ${plainName(now.technique.id)}`) : now.by ? learn(now.by, 'Learn how this works') : null, ...alarms.filter((e) => !v.news?.some((n) => n.title === e.title.replace(' cuts off ', ' cut off '))).map((e) => h('div', { class: 'alarm' }, h('b', {}, e.title), h('p', {}, ...rich(e.detail)))));
      if (!attack && !prep) {
        const onTop = !told && justDid && latest; if (told && latest) out.push(latest, told); else if (onTop) out.push(latest); out.push(h('h2', {}, open.length ? plural(open.length, 'open alert') : 'No open alerts'), open.length ? null : h('p', { class: 'quiet' }, v.alerts.length ? 'Everything here has been checked. Quiet does not always mean safe.' : 'Nothing yet. Quiet does not always mean safe.'), ...open.map((a) => alertCard(a, busy)));
        if (latest && !told && !onTop) out.push(latest); if (done.length) out.push(h('details', {}, h('summary', {}, `${done.length} already checked`), ...done.map((a) => alertCard(a, busy))));
        if (v.defenses.length) out.push(h('h3', {}, 'What you paid for'), h('ul', { class: 'owned' }, ...v.defenses.map((d) => h('li', { class: d === lit ? 'lit' : '' }, tag(`defense:${d}`, DEFENSE_BY_ID[d].name)))));
      } else if (latest) out.push(latest, told);
      else out.push(h('div', { class: 'now' }, h('h2', {}, v.task.title), h('p', {}, v.scenario.briefing[side]), v.today.id !== 'ordinary' && v.today.text ? h('p', { class: 'daynote' }, h('b', {}, `${v.today.title}. `), v.today.text) : null, attack ? null : h('p', {}, 'You cannot afford everything. Real companies cannot either. Think about how this attack would travel, and spend where it hurts.')), h('details', {}, h('summary', {}, 'What the colors mean'), legend()));
      if (attack && v.goals && level !== 'guided') out.push(h('h3', {}, 'What is left to do'), h('ul', { class: 'goals' }, ...v.goals.map((g) => h('li', { class: g.done ? 'done' : '' }, g.text))));
      if (attack && v.keys.length) out.push(h('h3', {}, 'Logins you have stolen'), h('ul', { class: 'keys' }, ...v.keys.map((k) => h('li', {}, icon('key'), h('div', {}, h('b', {}, k.name), h('span', {}, k.opens))))));
      if (log.length > 1) out.push(h('details', {}, h('summary', {}, 'Everything so far'), h('ol', { class: 'log' }, ...[...log].reverse().slice(1).map((e) => h('li', { 'data-o': e.outcome }, h('span', { class: 'num' }, clock(e.at)), e.title)))));
      if (unread && latest) out.push(h('div', { class: 'stick' }, h('button', { class: 'primary', 'data-key': 'on', onclick: () => { readTo = log.length; tab = 'moves'; const next = moves.find((m) => m.id === view?.hint?.move)?.to; if (next && selected >= 0 && !room && HOSTS[selected].id !== next) choose(-1, false); } }, 'Go on')));
      return out;
    });

    const left = regions.get('story')!; if (!busy && left.el.dataset.at !== String(log.length)) { left.el.dataset.at = String(log.length); left.el.scrollTop = 0; } // what just happened is read from its headline
    const right = regions.get('moves')!, place = `${selected}${room ? 'in' : ''}${item ? 'item' : ''}${busy ? '' : v.hint?.question ?? ''}${log.length}${innerWidth < 900 ? tab : ''}`, arrived = !busy && right.el.dataset.place !== place; if (arrived) right.el.dataset.place = place;
    right.draw(JSON.stringify([list, busy, selected, room, item, v.hint, tool?.id, prep ? 0 : tools.length, workNote, v.budget, v.hosts[HOSTS[selected]?.id], v.defenses, verdict, v.news, v.now, paused, story?.title, small, readTo, v.risk]), () => {
      const id = HOSTS[selected]?.id, out: (Node | null)[] = [], hint = v.hint, best = hint?.move ? list.find((m) => m.id === hint.move && !m.locked) : undefined;
      /** Advice from a colleague, on the guided level. It points, it does not play. */
      const advice = (): Node | null => busy && !prep ? h('div', { class: 'advice watching' }, h('p', {}, attack ? 'Watch the city. Your move is on its way.' : 'Watch the city. Something is happening.')) : !hint ? null : h('div', { class: 'advice' }, h('p', {}, ...rich(hint.text)), best && !prep && h('div', { class: 'next' }, h('button', { class: 'primary', 'data-key': `do:${best.id}`, disabled: busy, onclick: () => work(best) }, toolOf(best) ? `Use the ${toolOf(best)!.name.toLowerCase()}` : 'Do it'), h('button', { class: 'link', 'data-key': 'show', onclick: () => { const t = toolOf(best), at = spotOf(best); if (room) leave(); selected = -1; if (at) choose(hostIndex(at)); else home(); tool = t; if (innerWidth < 900) tab = 'moves'; } }, 'Show me where')));
      /** On the guided level everything else waits behind one line, so the next step stands alone. */
      const rest1 = (nodes: Node[], what: string): Node[] => (level === 'guided' && best && nodes.length > 1 ? [h('details', { class: 'others' }, h('summary', {}, what), ...nodes)] : nodes);
      const split = small && !prep && !item; if (selected >= 0) out.push(...hostHead(selected, split ? 'head' : 'all'));
      if (item) { const touch = list.filter((m) => m.item && m.item.room === id && m.item.floor === item!.floor && m.item.item === item!.item); return [...out, ...touch.map((m) => moveRow(m, 'choice', false)), floorList()]; }
      if (prep) {
        const start = list.find((m) => m.id === START_ID), sell = (d: string) => list.find((m) => m.id === `sell:${d}`), buy = list.filter((m) => m !== start && !m.id.startsWith('sell:'));
        out.push(h('p', { class: 'purse' }, h('b', {}, String(v.budget)), ` ${v.budget === 1 ? 'point' : 'points'} left to spend`), v.defenses.length ? h('ul', { class: 'owned' }, ...v.defenses.map((d) => { const m = sell(d); return h('li', {}, tag(`defense:${d}`, DEFENSE_BY_ID[d].name), m && h('button', { 'aria-label': `Give back ${DEFENSE_BY_ID[d].name}`, title: 'Give it back', onclick: () => act(m) }, icon('close'))); })) : null, result(v));
        out.push(advice(), ...[...buy].sort((a, b) => Number(b === best) - Number(a === best)).map((m) => moveRow(m, m === best ? 'hint' : 'choice', false)));
        if (start) out.push(h('div', { class: 'stick' }, h('button', { class: 'primary', 'data-key': start.id, onclick: () => act(start) }, start.label)));
        return out;
      }
      const mine = selected >= 0 ? list.filter((m) => m.to === id || m.from === id) : list, idle = !attack && paused && !busy && (hint ? hint.wait || !best : v.alerts.every((a) => a.state !== 'new' && a.state !== 'confirmed'));
      if (v.now) out.push(h('div', { class: 'today', 'data-fresh': !!v.now.fresh }, h('b', {}, v.now.title), h('p', {}, ...rich(v.now.text)), v.now.tip && !v.hint?.text.includes(v.now.tip) && h('p', { class: 'tip' }, ...rich(v.now.tip)))); if (!busy && !(small && log.length <= readTo)) out.push(result(v));
      if (idle) out.push(h('button', { class: 'primary wide run', 'data-key': 'run', onclick: () => { paused = false; skipping = true; } }, icon('next'), 'Let time run'));
      if (tool && !busy) { // a tool in hand: where can it be used?
        const t = tool, fits = list.filter((m) => t.fits(m) && (selected < 0 || spotOf(m) === id || !spotOf(m))), known = (m: Move) => !attack && !!m.to && v.hosts[m.to]?.status === 'compromised', can = fits.filter((m) => !m.locked).sort((a, b) => Number(b === best) - Number(a === best) || Number(known(b)) - Number(known(a))), shut = fits.filter((m) => m.locked), glow = can.some(spotOf);
        out.push(h('div', { class: 'inhand' }, h('span', { class: 'badge' }, glyph(t.icon)), h('div', {}, h('h2', {}, t.name), h('p', {}, t.what))), can.length > 0 && selected < 0 && glow ? h('p', { class: 'hinttext' }, `${touch() ? 'Tap' : 'Click'} a glowing building, or pick from the list.`) : null,
          ...can.slice(0, 8).map((m) => moveRow(m, m === best ? 'hint' : '', selected < 0)), can.length > 8 ? h('details', {}, h('summary', {}, `${can.length - 8} more`), ...can.slice(8).map((m) => moveRow(m, '', true))) : null,
          can.length ? null : h('p', { class: 'quiet' }, 'There is nothing to use this on right now.'), shut.length ? h('details', {}, h('summary', {}, `${plural(shut.length, 'job')} you cannot do yet`), ...shut.map((m) => moveRow(m, '', selected < 0))) : null, h('button', { class: 'second wide', 'data-key': 'away', onclick: () => { tool = undefined; } }, 'Put it away')); if (split && selected >= 0) out.push(...hostHead(selected, 'rest'));
        return out;
      }
      if (selected < 0) {
        const rest = tools.length ? list.filter((m) => !toolOf(m)) : list; out.push(advice() ?? h('div', {}, h('h2', {}, attack ? 'Your move' : 'Your watch'), h('p', { class: 'quiet' }, `Pick a tool from the belt and point it at a building. You can also ${touch() ? 'tap' : 'click'} a building first to see what you can do there.`)));
        out.push(h('button', { class: 'plain asklink', 'data-key': 'ask', onclick: ask }, icon('ask'), 'Ask a question')); if (rest.length) out.push(...rest1(moveList(rest, true, v), 'Other things you could do')); return out;
      }
      const top = best && mine.includes(best) && !busy ? best : undefined; if (!top && (busy || best)) out.push(advice()); /* a step that is on its way is not offered again */ if (top) out.push(moveRow(top, 'hint', false));
      const others = mine.filter((m) => m !== top && !(busy && m === best)); out.push(...(room && others.length > 3 ? [h('details', { class: 'others' }, h('summary', {}, `${others.length} more things you could do here`), ...moveList(others, false, v))] : rest1(moveList(others, false, v), 'Other things you could do here')));
      if (!mine.length) out.push(h('p', { class: 'quiet' }, attack ? 'Nothing you can do here right now.' : 'Nothing to do here right now.'));
      if (split) out.push(...hostHead(selected, 'rest')); out.push(floorList()); return out;
    });
    // A new place is read from its top, but the marked step is always in sight.
    if (arrived) { const pane = right.el; pane.scrollTop = 0; const go = pane.querySelector('.next .primary, .move.hint button'); if (go && innerWidth < 900) { const foot = pane.querySelector('.stick')?.getBoundingClientRect().height ?? 0, low = go.getBoundingClientRect().bottom - (pane.getBoundingClientRect().bottom - foot - 12); if (low > 0) pane.scrollTop = low; } }
    const belt = regions.get('belt')!, live = view!.phase === 'live'; belt.el.hidden = !live || !tools.length || (level === 'guided' && !inUse.length); root.toggleAttribute('data-belt', !belt.el.hidden);
    const ready = busy ? [] : tools.map((t) => list.filter((m) => !m.locked && t.fits(m)).length); if (!busy) inUse = tools.filter((_, k) => ready[k]).map((t) => t.id);
    const onBelt = level === 'guided' ? tools.filter((t) => inUse.includes(t.id)) : tools; // a beginner sees only what works right now
    belt.draw(JSON.stringify([ready, inUse, tool?.id, side, busy, best0(v, list)]), () => onBelt.map((t) => h('button', { 'data-key': `tool:${t.id}`, 'aria-pressed': String(tool === t), 'aria-disabled': busy || !ready[tools.indexOf(t)] ? 'true' : undefined, 'data-hint': !busy && best0(v, list) === t.id, title: t.what, onclick: () => { if (world.busy) return; if (!moves.some((m) => !m.locked && t.fits(m))) { sound.tap(); say(`${t.name}: nothing to use it on right now.`); return; } pickTool(t); } }, glyph(t.icon), h('span', {}, t.name))));
    const lead = busy || !small || tab !== 'moves' ? '' : tool?.id ?? best0(v, list) ?? ''; if (small && !busy && tab === 'moves' && lead !== beltAt) { beltAt = lead; const b = belt.el.querySelector<HTMLElement>(`[data-key="tool:${lead}"]`); if (b) belt.el.scrollTo({ left: b.offsetLeft - (belt.el.clientWidth - b.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' }); } // the tool that matters is never off screen
    if (!intro.on && !tutorial.on) aims = tool && !busy ? moves.filter((m) => !m.locked && tool!.fits(m)).map(spotOf).filter((x): x is string => !!x).map(hostIndex) : []; const key = aims.join(); if (!intro.on && !tutorial.on && key !== aimed) { aimed = key; city.setTargets(aims); }
    if (small) regions.get('tabs')!.draw(`${tab}${v.alerts.map((a) => a.state)}`, () => [h('button', { 'data-key': 't1', 'aria-pressed': String(tab === 'story'), onclick: () => { tab = 'story'; } }, attack ? 'Story' : 'Alerts', !attack && v.alerts.some((a) => a.state === 'new' || a.state === 'confirmed') ? h('span', { class: 'count num' }, String(v.alerts.filter((a) => a.state === 'new' || a.state === 'confirmed').length)) : null), h('button', { 'data-key': 't2', 'aria-pressed': String(tab === 'moves'), onclick: () => { tab = 'moves'; readTo = log.length; } }, 'Tools')]);
  }

  /** Jumps to the start of a moment in the replay. */
  function turn(by: number) { if (!film) return; const at = film.beatAt(filmTime + 0.01), to = Math.max(0, Math.min(film.beats.length - 1, by < 0 && at >= 0 && filmTime - film.beats[at].start > 1.2 ? at : at + by)); filmTime = film.beats[to].start + 0.001; city.mode = 'follow'; }

  function drawReplay() {
    const b = film!.beats[shown.beat], e = b?.event as GameEvent | undefined;
    regions.get('caption')!.draw(`${shown.beat}`, () => e ? [h('div', { class: 'now', 'data-o': e.outcome }, h('h2', {}, e.title), h('p', {}, e.detail), e.seen === false && h('p', { class: 'unseen' }, side === 'defender' ? 'You could not see this at the time.' : 'This happened out of your sight.'), e.technique ? learn(e.technique.id, `Learn: ${plainName(e.technique.id)}`) : e.by ? learn(e.by, 'Learn how this works') : null)] : [h('div', { class: 'now' }, h('h2', {}, 'From the beginning'), h('p', {}, 'Nothing is hidden this time.'))]);
    const btn = ui.querySelector<HTMLElement>('.playbtn')!, name = filmOn ? 'Pause' : 'Play'; if (btn.getAttribute('aria-label') !== name) { btn.setAttribute('aria-label', name); btn.replaceChildren(icon(filmOn ? 'pause' : 'play')); }
    ui.querySelector<HTMLElement>('.time')!.textContent = clock(shown.minutes); ui.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${filmTime / film!.length})`;
    const s = ui.querySelector<HTMLInputElement>('.rail input')!; if (filmOn) s.value = String(Math.round((filmTime / film!.length) * 1000));
  }

  addEventListener('popstate', () => { if (screen === 'play' || screen === 'debrief' || screen === 'replay') go('cases'); });

  // ------------------------------------------------------------ everyday traffic, in words
  const DOES: Record<string, string> = { 'erp-app': 'is working in the orders app', files: 'is opening a file on the file server', mail: 'is checking new mail', proxy: 'is reading a web page', intranet: 'is reading the company news', dc: 'is logging in', wms: 'is looking up a pallet', website: 'is updating the public website', tos: 'is checking which container goes where', partner: 'is trading papers with a partner' };
  const GETS: Record<string, string> = { 'erp-app': 'an order', files: 'a file', mail: 'a new email', proxy: 'a web page', intranet: 'the company news', dc: 'a login answer', wms: 'a pallet number', website: 'a copy of the website', tos: 'a loading list', partner: 'customs papers' };
  function traffic(from: string, to: string): string {
    const known = (id: string) => statusOf(hostIndex(id)).known; if (!known(from) || !known(to)) return 'Someone is at work. You do not know these machines yet.';
    if (HOST_BY_ID.get(from)!.kind === 'workstation') return `${hostName(from)} ${DOES[to] ?? `is talking to the ${hostName(to).toLowerCase()}`}. Everyday traffic.`;
    if (HOST_BY_ID.get(to)!.kind === 'workstation') return `The ${hostName(from).toLowerCase()} is sending ${GETS[from] ?? 'an answer'} to ${hostName(to)}. Everyday traffic.`;
    return `The ${hostName(from).toLowerCase()} is sending ${GETS[from] ?? 'readings'} to the ${hostName(to).toLowerCase()}. Machines talk to each other all day.`;
  }

  // ------------------------------------------------------------ input
  let down = [0, 0];
  const canvas = city.canvas;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  let lastPick = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'touch' || performance.now() - lastPick < 40) return; lastPick = performance.now();
    if (city.inside) { hoverItem = city.pickItem(e.clientX, e.clientY); city.showItem(hoverItem ?? item); hovered = -1; }
    else hovered = screen === 'play' || screen === 'explore' ? city.pick(e.clientX, e.clientY) : -1;
    city.setHover(hovered); canvas.classList.toggle('pointing', hovered >= 0 || !!hoverItem);
  });
  canvas.addEventListener('pointerleave', () => { hovered = -1; city.setHover(-1); });
  canvas.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || (screen !== 'play' && screen !== 'explore')) return;
    if (city.inside) { const i = city.pickItem(e.clientX, e.clientY); if (i) showItem(i); return; }
    const car = city.pickCar(e.clientX, e.clientY); if (car && !tool) { sound.tap(); say(traffic(car.from, car.to)); return; }
    const tagged = city.inside ? -1 : labels.at(e.clientX, e.clientY), i = tagged >= 0 ? tagged : city.pick(e.clientX, e.clientY); if (i < 0) return; if (tool && !aims.includes(i) && screen === 'play' && !mapOn) { say(`The ${tool.name.toLowerCase()} is no use there. Aim at a glowing building.`); return; } if (!mapOn && screen === 'play' && useOn(i)) return; if (mapOn && i === selected) { setMap(false); return; } choose(i);
  });
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || coach.on || intro.on || e.ctrlKey || e.metaKey || e.altKey) return; const typing = e.target instanceof HTMLInputElement;
    if (!typing && e.key === '?') { e.preventDefault(); help(); } if (!typing && e.key.toLowerCase() === 'm') { sound.toggle(); paintCorner(); }
    if (screen === 'replay' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Escape') { if (mapOn) setMap(false); else if (tool) tool = undefined; else if (item) { item = null; city.showItem(null, true); } else if (room) leave(); else if (selected >= 0) choose(-1); }
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); if (screen === 'replay') filmOn = !filmOn; else if (screen === 'play' && side === 'defender' && view?.phase === 'live') paused = !paused; }
  });
  addEventListener('resize', () => { city.resize(); insets(); });
  let told = false; addEventListener('breach:simpler', () => { if (told || tutorial.on || screen !== 'play') return; told = true; say('Your device is busy, so the picture was made simpler.', { label: 'Settings', run: () => openSettings(paintCorner) }); });
  city.onManual(() => { if (follow && world.busy) say('You have the camera now.', { label: 'Follow the attack', run: () => { if (world.busy) { follow = true; city.mode = 'follow'; } } }); follow = false; });

  // ------------------------------------------------------------ every frame
  function step(dt: number, draw = true) {
    if (errand !== -1 && !city.inside) { const i = errand; errand = -1; if (i === -2) home(); else if (screen === 'play' || screen === 'explore') { selected = -1; choose(i); } }
    if (screen === 'replay' && film) { if (filmOn) { filmTime = Math.min(film.length, filmTime + dt); if (filmTime >= film.length) filmOn = false; } shown = film.at(filmTime); if (city.mode === 'free' && filmOn && !follow) { /* the visitor is steering */ } }
    else {
      if (screen === 'play' && game && view && view.phase === 'live' && side === 'defender' && !paused && !coach.on && !document.querySelector('dialog[open]')) { owed += dt * (skipping ? 45 : speed); const n = Math.floor(owed); if (n >= 1) { owed -= n; keep(n); receive(game.advance(n)); } }
      shown = world.step(document.querySelector('dialog[open]') ? 0 : dt);
      if (screen === 'play' && view && side === 'defender') { const v = world.busy && stale ? stale.view : view; for (const a of v.alerts) { const i = hostIndex(a.host); if (a.state === 'new') shown.hosts[i].beacon = Math.max(shown.hosts[i].beacon, 1); else if (a.state === 'confirmed' && shown.hosts[i].isolated < 0.5) shown.hosts[i].beacon = 2; } }
      if (follow && !world.busy && world.time > world.timeline.end + 0.3) { follow = false; city.mode = 'free'; }
      if (screen === 'play' && endAt && world.time > endAt) {
        const e = view!.ending!; endAt = 0; const order = 'DCBAS', old = best(scenario, side); if (e.winner === side && (!old || order.indexOf(e.grade) > order.indexOf(old))) store.set(scoreKey(scenario, side), e.grade);
        if (e.winner === side) sound.win(); if (saved) forget(); /* the tutorial never touches a saved game */ go('debrief'); city.overview(2.4); if (e.winner === 'defender' && side === 'defender') city.celebrate(14);
      }
    }
    if (!intro.on && !root.hasAttribute('data-bare') && innerWidth < 900 && (screen === 'play' || screen === 'explore') && ++drawn % 12 === 0 && !mapOn) insets(); // the sheet grows and shrinks with what it says
    if (draw) city.frame(shown, dt); root.toggleAttribute('data-inside', !!room);
    sound.music(screen === 'debrief' ? (view?.ending?.winner === 'defender' ? 'saved' : 'dark') : screen !== 'play' || !view ? 'title' : side === 'attacker' ? (view.heat >= 60 ? 'danger' : 'red') : view.alerts.some((a) => a.state === 'confirmed') ? 'danger' : 'blue'); coach.place(); tutorial.place();
    if (screen === 'play') drawPlay(); else if (screen === 'replay') drawReplay();
    else if (screen === 'explore') { const r = regions.get('moves')!; r.el.hidden = selected < 0; r.draw(JSON.stringify([selected, room?.host, item]), () => (selected >= 0 ? [...hostHead(selected), floorList()] : [])); }
    const beat = screen === 'replay' ? film?.beats[shown.beat]?.event : world.busy ? story : undefined, ends = [beat?.to, beat?.from].map((id) => (id && id !== 'internet' ? hostIndex(id) : -1));
    if (city.inside) { labels.hide(); const q = hoverItem ?? item; if (q && room) labels.item(city, room.floors[q.floor].items[q.item].name, city.projectItem(q)); }
    else { labels.item(city, null, null); if (screen === 'title' || screen === 'cases') labels.hide(); else labels.draw(city, shown, [hovered, selected, ...aims, ...ends], false, aims); }
  }

  go('title');
  return { step, go, choose, enter, leave, begin, act, work, pickTool, setMap, carryOn: () => { const q = unfinished(true); if (q) { resume(q); say('The game was updated. You are right where you left off.'); } }, set: (o: { side?: Side; scenario?: ScenarioId; level?: Difficulty }) => { side = o.side ?? side; scenario = o.scenario ?? scenario; level = o.level ?? level; }, state: () => ({ screen, view, moves, busy: world.busy, paused, room: room?.host, filmLength: film?.length }), showItem, resume: () => { paused = false; }, settle: () => { while (world.busy) step(1 / 30, false); } };
}
