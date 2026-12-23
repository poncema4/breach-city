import type { City, Item } from '../city/scene';
import { blankLook, hostIndex, LiveCity, Playback, type CityView, type LiveStatus } from '../city/playback';
import { caseById, insideOf, lessonById } from '../content';
import { plainName } from '../content/names';
import type { Inside } from '../content/types';
import { createGame } from '../game';
import { DEFENSE_BY_ID } from '../game/defenses';
import { START as START_ID } from '../game/defend-moves';
import { SCENARIO_BY_ID, SCENARIOS } from '../game/scenarios';
import type { Alert, Difficulty, Game, GameEvent, GameView, Move, ScenarioId, Side } from '../game/types';
import type { SimEvent } from '../sim/types';
import { COMPANY, HOST_BY_ID, HOSTS } from '../sim/world';
import { clock, h, icon, plural, Region } from './dom';
import { caseBody, legend, openGuide } from './guide';
import { createLabels } from './labels';
import { sound } from './sound';

type Screen = 'title' | 'cases' | 'play' | 'debrief' | 'replay' | 'explore';
const GROUPS: Record<Move['group'], string> = {
  'get-in': 'Get in', 'look-around': 'Look around', steal: 'Steal', spread: 'Move to another machine', hide: 'Stay hidden', finish: 'Finish the job',
  investigate: 'Investigate', contain: 'Contain', recover: 'Recover', prepare: 'Prepare', wait: 'Wait',
};
const NOISE = ['Silent', 'Quiet', 'Noticeable', 'Loud'], BREAKS = ['', 'Slows some work', 'Stops a team', 'Stops a lot of work'];
const LEVELS: [Difficulty, string, string][] = [['guided', 'Guided', 'Hints at every step'], ['standard', 'Standard', 'No hints'], ['expert', 'Expert', 'A sharper opponent']];
const STATUS: Record<LiveStatus, string> = { healthy: 'Working normally', compromised: 'The attacker is inside', encrypted: 'Encrypted and not working', damaged: 'Some of its files are locked', isolated: 'Cut off from the network', suspicious: 'Something looks wrong here' };

const scoreKey = (s: ScenarioId, side: Side) => `breach:best:${s}:${side}`;
const best = (s: ScenarioId, side: Side) => localStorage.getItem(scoreKey(s, side));

export function createApp(city: City, reduced: boolean) {
  const root = document.querySelector<HTMLElement>('#app')!, ui = h('div', { id: 'ui' }), labelRoot = h('div', { id: 'labels', 'aria-hidden': 'true' });
  const corner = h('div', { id: 'corner' }), live = h('div', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  root.append(labelRoot, ui, corner, live);
  const labels = createLabels(labelRoot, () => root.querySelectorAll('.panel, #corner, .brand'));

  let screen: Screen = 'title', side: Side = 'attacker', scenario: ScenarioId = 'invoice', level: Difficulty = 'guided';
  let game: Game | undefined, view: GameView | undefined, moves: Move[] = [], world = new LiveCity(), film: Playback | undefined, filmTime = 0, filmOn = false;
  let selected = -1, hovered = -1, room: Inside | undefined, item: Item | null = null, hoverItem: Item | null = null;
  let speed = 1, paused = true, owed = 0, story: SimEvent | undefined, log: SimEvent[] = [], follow = false, tab: 'story' | 'moves' = 'moves', endAt = 0;
  const calm: CityView = { hosts: HOSTS.map(blankLook), trails: [], lift: {}, beat: -1, minutes: 0 };
  let shown: CityView = calm;

  const soundButton = h('button', { class: 'round', onclick: () => { sound.toggle(); paintCorner(); } });
  function paintCorner() {
    soundButton.replaceChildren(icon(sound.on ? 'sound' : 'mute')); soundButton.setAttribute('aria-label', sound.on ? 'Turn sound off' : 'Turn sound on');
    corner.replaceChildren(...[screen !== 'title' && h('button', { class: 'round', 'aria-label': 'Back to the start', onclick: () => go('title') }, icon('home')), (screen === 'play' || screen === 'explore') && h('button', { class: 'round', 'aria-label': 'See the whole city', title: 'See the whole city', onclick: () => { follow = false; if (city.inside) leave(); if (selected >= 0) choose(-1); else city.overview(); } }, icon('map')), h('button', { class: 'round', 'aria-label': 'Open the field guide', onclick: () => openGuide() }, icon('book')), soundButton].filter((x): x is HTMLButtonElement => !!x));
  }

  // ------------------------------------------------------------ helpers
  const learn = (id: string | undefined, text = 'Learn more') => id && lessonById.has(id) ? h('button', { class: 'link', onclick: (e: Event) => { e.stopPropagation(); openGuide(id); } }, text) : null;
  const statusOf = (i: number): { status: LiveStatus; known: boolean } => { const v = view?.hosts[HOSTS[i].id]; return v ? { status: v.status, known: v.known } : { status: 'healthy', known: true }; };
  const hostName = (id?: string) => (!id || id === 'internet' ? 'outside' : HOST_BY_ID.get(id)?.name ?? id);
  const insets = () => {
    if (innerWidth < 900) { city.inset(0, 0, 60, screen === 'title' ? 330 : Math.min(innerHeight * 0.5, 400)); return; }
    if (screen === 'title') city.inset(0, 0, 90, 170); else if (screen === 'cases' || screen === 'debrief') city.inset(620, 0, 0, 0);
    else if (screen === 'replay') city.inset(0, 0, 0, 90); else if (screen === 'explore') city.inset(0, selected >= 0 ? 380 : 0, 0, 0); else city.inset(360, 380, 40, 0);
  };

  function go(next: Screen) {
    if (city.inside) city.leave();
    screen = next; delete root.dataset.phase; selected = -1; root.removeAttribute('data-picked'); city.setSelected(-1); room = undefined; item = null; regions.clear(); root.dataset.screen = next; root.dataset.side = next === 'play' || next === 'cases' || next === 'debrief' ? side : '';
    if (next === 'title' || next === 'explore') { game = undefined; view = undefined; world = new LiveCity(); film = undefined; }
    city.load(film && next === 'replay' ? film : world.timeline);
    city.mode = next === 'title' || next === 'cases' ? 'orbit' : next === 'replay' ? 'follow' : 'free';
    if (next === 'explore') city.overview();
    insets(); paintCorner(); ui.replaceChildren(...screens[next]()); ui.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ title
  const regions = new Map<string, Region>();
  const region = (name: string, el: HTMLElement) => { regions.set(name, new Region(el)); return el; };

  const screens: Record<Screen, () => Node[]> = {
    title: () => [
      h('header', { class: 'brand big' }, h('h1', {}, 'Breach City'), h('p', {}, 'A company network you can walk through. Every building is a computer. Pick a side.')),
      h('div', { class: 'sides' },
        h('button', { class: 'side attack', onclick: () => { side = 'attacker'; sound.open(); go('cases'); } }, h('span', { class: 'pic boat' }), h('b', {}, 'Break in'), h('span', {}, 'Play the red team. Find a way in, stay unnoticed, and learn why it works.')),
        h('button', { class: 'side defend', onclick: () => { side = 'defender'; sound.open(); go('cases'); } }, h('span', { class: 'pic tower' }), h('b', {}, 'Hold the city'), h('span', {}, 'Play the blue team. Spend wisely, chase the alerts, and stop the attack.'))),
      h('nav', { class: 'extras' }, h('button', { onclick: () => { sound.tap(); go('explore'); } }, 'Walk around the city'), h('button', { onclick: () => openGuide() }, 'Read the field guide')),
    ],

    cases: () => {
      const list = h('div', { class: 'case-list', role: 'radiogroup', 'aria-label': 'Choose a case' }), detail = h('div', { class: 'case-detail' });
      const paint = () => {
        const s = SCENARIO_BY_ID[scenario], real = caseById.get(s.realCase);
        list.replaceChildren(...SCENARIOS.map((x) => h('button', { role: 'radio', 'aria-checked': String(x.id === scenario), onclick: () => { scenario = x.id; sound.tap(); paint(); list.querySelector<HTMLElement>('[aria-checked=true]')?.focus(); } }, h('b', {}, x.title), h('span', {}, x.hook), best(x.id, side) && h('i', {}, `Best grade ${best(x.id, side)}`))));
        detail.replaceChildren(
          h('p', { class: 'brief' }, s.briefing[side]), h('p', { class: 'goal' }, h('b', {}, 'Your goal'), s.goal[side]),
          h('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Difficulty' }, ...LEVELS.map(([id, name, what]) => h('button', { role: 'radio', 'aria-checked': String(id === level), onclick: () => { level = id; sound.tap(); paint(); } }, h('b', {}, name), h('span', {}, what)))),
          h('div', { class: 'go' }, h('button', { class: 'primary', onclick: begin }, side === 'attacker' ? 'Start the attack' : 'Start the shift'), real && h('button', { class: 'link', onclick: () => openGuide(real.id) }, `Based on a real breach: ${real.name}, ${real.year}`)));
      };
      paint();
      return [h('section', { class: 'panel cases' }, h('button', { class: 'plain backlink', onclick: () => go('title') }, icon('back'), side === 'attacker' ? 'Break in' : 'Hold the city'), h('h2', { tabindex: '-1', 'data-first': true }, side === 'attacker' ? 'Choose your way in' : 'Choose what you are up against'), list, detail)];
    },

    play: () => [
      region('top', h('section', { class: 'panel top' })), region('story', h('section', { class: 'panel left', 'aria-label': 'What is happening' })), region('moves', h('section', { class: 'panel right', 'aria-label': 'What you can do' })),
      region('tabs', h('nav', { class: 'tabs panel' })),
    ],

    debrief: () => {
      const e = view!.ending!, real = caseById.get(view!.scenario.realCase), won = e.winner === side;
      return [h('section', { class: `panel debrief ${won ? 'won' : 'lost'}` },
        h('div', { class: 'verdict' }, h('div', {}, h('h2', { tabindex: '-1', 'data-first': true }, e.title), h('p', {}, e.summary)), h('div', { class: 'grade', 'aria-label': `Grade ${e.grade}` }, e.grade)),
        h('dl', { class: 'facts' }, ...([[String(e.machinesLost), 'machines lost'], [e.dataStolen ? 'Yes' : 'No', 'data stolen'], [e.recoverable ? 'Safe' : 'Gone', 'backups'], [`${Math.round(e.uptime)}%`, 'of work kept running']] as const).map(([a, b]) => h('div', {}, h('dd', { class: 'num' }, a), h('dt', {}, b)))),
        h('div', { class: 'go' }, h('button', { class: 'primary', onclick: watchTruth }, side === 'defender' ? 'See what really happened' : 'Watch it all again'), h('button', { class: 'second', onclick: () => { side = side === 'attacker' ? 'defender' : 'attacker'; go('cases'); } }, side === 'attacker' ? 'Now defend against it' : 'Now try the attack'), h('button', { class: 'second', onclick: begin }, 'Play again')),
        h('h3', {}, 'The moments that decided it'),
        h('ol', { class: 'turns' }, ...e.turningPoints.map((t) => h('li', { class: t.good ? 'good' : 'bad' }, h('span', { class: 'num when' }, clock(t.minute)), h('div', {}, h('b', {}, t.title), h('p', {}, t.lesson), learn(t.learn, `Learn: ${plainName(t.learn)}`))))),
        real && h('h3', {}, 'This really happened'), real && caseBody(real, true))];
    },

    replay: () => [
      region('caption', h('section', { class: 'panel caption', 'aria-live': 'polite' })),
      h('footer', { class: 'panel transport' },
        h('button', { class: 'playbtn', 'aria-label': 'Pause', onclick: () => { if (filmTime >= film!.length) filmTime = 0; filmOn = !filmOn; } }, icon('pause')), h('div', { class: 'num time' }, clock(0)),
        h('div', { class: 'rail' }, h('div', { class: 'bar' }, h('i')), ...film!.beats.map((b) => h('i', { class: 'tick', 'data-o': b.event.outcome, 'data-hidden': (b.event as GameEvent).seen === false, style: `left:${((b.start / film!.length) * 100).toFixed(2)}%` })), h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Move through the attack', oninput: (e: Event) => { filmTime = (Number((e.target as HTMLInputElement).value) / 1000) * film!.length; filmOn = false; } })),
        h('button', { class: 'second', onclick: () => go('debrief') }, 'Back to the report')),
    ],

    explore: () => [h('header', { class: 'brand' }, h('h1', {}, COMPANY), h('p', {}, `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} any building to fly to it, then step inside.`)), region('moves', h('section', { class: 'panel right explore', 'aria-label': 'This building' }))],
  };

  // ------------------------------------------------------------ play
  function begin() {
    const seed = Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9);
    const fresh = createGame({ scenario, side, difficulty: level, seed }); game = fresh; view = fresh.view(); moves = fresh.moves(); world = new LiveCity(); world.reset(statusOf);
    story = undefined; log = []; owed = 0; paused = true; speed = 1; endAt = 0; tab = 'moves'; go('play'); city.overview(1.6); syncLinks();
  }

  function syncLinks() {
    const l = view?.links; world.held.clear(); if (!l) return;
    if (!l.bridge) world.held.add('office-core'); if (!l.cables) { world.held.add('office-cloud'); world.held.add('core-cloud'); }
  }

  function receive(events: GameEvent[]) {
    const before = view!; view = game!.view(); moves = game!.moves(); syncLinks();
    const seen = events.filter((e) => e.seen);
    world.push(seen, statusOf, side === 'attacker' ? 0.72 : 0.6, (e) => {
      story = e; log.push(e); live.textContent = `${e.title}. ${e.detail}`;
      if (e.effects.some((f) => f.status === 'encrypted')) sound.dark(); else if (e.outcome === 'blocked') sound.blocked(); else if (e.outcome === 'success' && e.effects.length) sound.spread(); else sound.tap();
    });
    const fresh = view.alerts.filter((a) => !before.alerts.some((b) => b.id === a.id));
    if (fresh.length) { sound.alert(); live.textContent = `New alert. ${fresh[0].title}`; if (side === 'defender' && (level === 'guided' || fresh.some((a) => a.severity === 'high'))) paused = true; }
    if (seen.some((e) => e.from !== e.to || e.effects.length) && !city.inside && side === 'attacker' && !reduced) { follow = true; city.mode = 'follow'; }
    if (view.phase === 'over' && !endAt) endAt = world.timeline.end + 1.2;
    if (city.inside && selected >= 0) city.setInsideStatus(insideStatus(selected));
  }

  function act(m: Move) {
    if (m.locked || !game || world.busy) return;
    sound.tap(); if (innerWidth < 900) tab = 'story';
    receive(game.play(m.id));
    if (side === 'defender' && view!.phase === 'live' && (m.id === START_ID || level !== 'guided')) paused = false;
  }

  const insideStatus = (i: number) => { const s = statusOf(i).status; return s === 'suspicious' ? 'healthy' : s; };
  const roomFor = (i: number): Inside => insideOf(HOSTS[i].id);

  function choose(i: number, fly = true) {
    if (i === selected && fly && !city.inside) { if (i >= 0 && statusOf(i).known) enter(i); return; }
    if (city.inside) return;
    selected = i; item = null; city.setSelected(i); root.toggleAttribute('data-picked', i >= 0); if (innerWidth < 900) tab = 'moves';
    insets(); if (i >= 0 && fly) { follow = false; sound.tap(); city.visit(i); } else if (i < 0 && fly) city.overview();
  }
  function enter(i: number) { follow = false; selected = i; root.toggleAttribute('data-picked', true); room = roomFor(i); item = null; sound.open(); insets(); city.enter(i, room, insideStatus(i)); }
  function leave() { room = undefined; item = null; hoverItem = null; city.leave(); }

  function watchTruth() { film = new Playback({ events: game!.history() }); filmTime = 0; filmOn = true; go('replay'); }

  // ------------------------------------------------------------ panels
  const moveRow = (m: Move, hint: boolean, where: boolean) => h('div', { class: `move${hint ? ' hint' : ''}${m.locked ? ' locked' : ''}` },
    h('button', { 'data-key': m.id, 'aria-disabled': m.locked ? 'true' : undefined, onclick: () => act(m), onpointerenter: () => { if (m.to && m.to !== 'internet') city.setHover(hostIndex(m.to)); } },
      h('b', {}, m.label), h('span', {}, m.locked ?? m.why),
      h('small', {}, [where && m.from && m.from !== 'internet' && m.from !== m.to ? `from ${hostName(m.from)}` : '', m.cost !== undefined ? plural(m.cost, 'point') : m.minutes ? `${m.minutes} min` : '', m.noise !== undefined && !m.locked ? NOISE[m.noise] : '', m.disruption ? BREAKS[m.disruption] : ''].filter(Boolean).join(', '))),
    learn(m.lesson, 'Why'));

  function moveList(list: Move[], where: boolean): Node[] {
    const best = list.find((m) => m.id === view?.hint?.move && !m.locked), open = list.filter((m) => !m.locked && m !== best), shut = list.filter((m) => m.locked), out: Node[] = [];
    if (best) out.push(h('h3', {}, 'Suggested'), moveRow(best, true, where));
    // In the overview, routine work on machines nobody suspects stays out of the way. It is one click on the building away.
    const watched = new Set(view?.alerts.filter((a) => a.state !== 'false-alarm' && a.state !== 'closed').map((a) => a.host));
    const routine = (m: Move) => where && side === 'defender' && view?.phase === 'live' && !!m.to && HOST_BY_ID.has(m.to) && !watched.has(m.to) && ['healthy'].includes(view.hosts[m.to].status);
    const shown = open.filter((m) => !routine(m));
    for (const g of Object.keys(GROUPS) as Move['group'][]) {
      const here = shown.filter((m) => m.group === g), few = where && here.length > 5 && view?.phase === 'live' ? here.slice(0, 4) : here; if (!here.length) continue;
      out.push(h('h3', {}, GROUPS[g]), ...few.map((m) => moveRow(m, false, where)));
      if (few.length < here.length) out.push(h('details', {}, h('summary', {}, `${here.length - few.length} more`), ...here.slice(few.length).map((m) => moveRow(m, false, where))));
    }
    if (shown.length < open.length) out.push(h('p', { class: 'quiet' }, 'Click any building in the city to search it, call the person who uses it, or cut it off.'));
    if (shut.length) out.push(where && shut.length > 2 ? h('details', {}, h('summary', {}, `${shut.length} moves you cannot make yet`), ...shut.map((m) => moveRow(m, false, where))) : h('h3', {}, 'Not possible yet'), ...(where && shut.length > 2 ? [] : shut.map((m) => moveRow(m, false, where))));
    return out;
  }

  function hostHead(i: number): Node[] {
    const x = HOSTS[i], v = view?.hosts[x.id], s = statusOf(i);
    if (!s.known) return [h('h2', {}, 'Unknown building'), h('p', {}, 'You have not found this machine yet. Look around from a machine you hold.')];
    const facts = v?.facts ?? [], it = room && item ? room.floors[item.floor].items[item.item] : undefined;
    return [
      h('button', { class: 'plain backlink', 'data-key': 'back', onclick: () => { if (item && room) { item = null; city.showItem(null, true); } else if (room) leave(); else choose(-1); } }, icon('back'), item ? 'The whole building' : room ? 'Step outside' : 'The whole city'),
      h('h2', {}, it ? it.name : x.name), it ? h('p', {}, it.about) : h('p', {}, `${x.about}.${x.segment === 'office' ? ` ${x.dept} department.` : ''}`),
      it?.prize ? h('p', { class: 'prize' }, 'An attacker would want this.') : null, !it && h('p', { class: 'state', 'data-s': s.status }, STATUS[s.status]),
      !it && !room && facts.length > 0 && h('dl', { class: 'hostfacts' }, ...facts.map((f) => h('div', { class: f.good === undefined ? '' : f.good ? 'yes' : 'no' }, h('dt', {}, f.label), h('dd', {}, f.value)))),
      !room && h('button', { class: 'second wide', 'data-key': 'enter', onclick: () => enter(i) }, icon('door'), 'Step inside'),
      room && h('div', { class: 'floors' }, ...[...room.floors].reverse().map((f) => { const fi = room!.floors.indexOf(f); return h('div', {}, h('b', {}, f.name), h('p', {}, f.about), h('div', { class: 'things' }, ...f.items.map((q, qi) => h('button', { 'data-key': `i${fi}-${qi}`, 'aria-pressed': String(item?.floor === fi && item.item === qi), class: q.prize ? 'prize' : '', onclick: () => showItem({ floor: fi, item: qi }) }, q.name)))); })),
    ].filter((n) => !!n) as Node[];
  }
  function showItem(i: { floor: number; item: number }) { item = i; sound.tap(); city.showItem(i, true); }

  const heatWord = (x: number) => (x < 12 ? 'Nobody has noticed you' : x < 35 ? 'Someone saw something odd' : x < 60 ? 'They are looking into it' : x < 85 ? 'They know someone is here' : 'They are about to catch you');

  function drawPlay() {
    const v = view!, attack = side === 'attacker', busy = world.busy, prep = v.phase === 'prepare', small = innerWidth < 900;
    root.dataset.tab = small ? tab : ''; root.dataset.busy = String(busy); root.dataset.phase = v.phase;
    regions.get('top')!.draw(JSON.stringify([v.heat, Math.round(v.uptime), Math.round(v.minute), paused, speed, prep, v.goals, v.timeLeft]), () => [
      h('div', { class: 'mission' }, h('b', {}, v.scenario.title), h('span', {}, v.scenario.goal[side])),
      attack ? h('div', { class: 'meter', 'data-hot': v.heat >= 60 }, h('span', {}, heatWord(v.heat)), h('div', { class: 'track2', role: 'meter', 'aria-label': 'How close security is to catching you', 'aria-valuenow': Math.round(v.heat), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `transform:scaleX(${v.heat / 100})` })))
        : h('div', { class: 'meter good', 'data-hot': v.uptime < 70 }, h('span', {}, `${Math.round(v.uptime)}% of work is running`), h('div', { class: 'track2', role: 'meter', 'aria-label': 'Work still running', 'aria-valuenow': Math.round(v.uptime), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `transform:scaleX(${v.uptime / 100})` }))),
      h('div', { class: 'num when' }, clock(v.minute)),
      !attack && !prep ? h('div', { class: 'speeds', role: 'group', 'aria-label': 'Time' }, h('button', { 'data-key': 'pause', 'aria-pressed': String(paused), 'aria-label': paused ? 'Resume' : 'Pause', onclick: () => { paused = !paused; } }, icon(paused ? 'play' : 'pause')), ...[1, 3, 8].map((n) => h('button', { 'data-key': `x${n}`, 'aria-pressed': String(!paused && speed === n), onclick: () => { speed = n; paused = false; } }, `${n}x`))) : null,
    ]);

    regions.get('story')!.draw(JSON.stringify([story?.index, story?.title, log.length, v.alerts, v.keys, v.goals, prep, selected]), () => {
      const now = story, out: (Node | null)[] = [];
      if (!attack && !prep) {
        const alerts = [...v.alerts].reverse(), open = alerts.filter((a) => a.state === 'new' || a.state === 'confirmed'), done = alerts.filter((a) => !open.includes(a));
        const row = (a: Alert) => h('button', { class: 'alert', 'data-key': a.id, 'data-sev': a.severity, 'data-state': a.state, 'aria-pressed': String(selected === hostIndex(a.host)), onclick: () => choose(hostIndex(a.host)) }, h('span', { class: 'num' }, clock(a.minute)), h('b', {}, a.title), h('code', {}, a.raw), h('span', { class: 'say' }, a.finding ?? a.plain), h('small', {}, a.state === 'new' ? `Not checked yet, ${a.severity} priority` : a.state === 'confirmed' ? 'This is real' : a.state === 'false-alarm' ? 'False alarm' : 'Dealt with'));
        out.push(h('h2', {}, 'Alerts'), open.length ? null : h('p', { class: 'quiet' }, v.alerts.length ? 'Everything here has been checked.' : 'Nothing yet. Quiet does not always mean safe.'), ...open.map(row), done.length ? h('details', {}, h('summary', {}, `${done.length} already checked`), ...done.map(row)) : null);
      }
      if (now) out.push(h('div', { class: 'now', 'data-o': now.outcome }, h('h2', {}, now.title), h('p', {}, now.detail), now.by && DEFENSE_BY_ID[now.by] ? h('p', { class: 'by' }, DEFENSE_BY_ID[now.by].name) : null, now.technique ? learn(now.technique.id, `Learn: ${plainName(now.technique.id)}`) : now.by ? learn(now.by, 'Learn how this works') : null));
      else if (attack) out.push(h('div', { class: 'now' }, h('h2', {}, 'Your move'), h('p', {}, v.scenario.briefing.attacker)), h('details', {}, h('summary', {}, 'What the colors mean'), legend()));
      else if (prep) out.push(h('div', { class: 'now' }, h('h2', {}, 'Before anything happens'), h('p', {}, v.scenario.briefing.defender), h('p', {}, 'You cannot afford everything. Real companies cannot either. Think about how this attack would travel, and spend where it hurts.')), h('details', {}, h('summary', {}, 'What the colors mean'), legend()));
      if (attack && v.goals) out.push(h('h3', {}, 'What is left to do'), h('ul', { class: 'goals' }, ...v.goals.map((g) => h('li', { class: g.done ? 'done' : '' }, g.text))));
      if (attack && v.keys.length) out.push(h('h3', {}, 'Logins you have stolen'), h('ul', { class: 'keys' }, ...v.keys.map((k) => h('li', {}, icon('key'), h('div', {}, h('b', {}, k.name), h('span', {}, k.opens))))));
      if (log.length > 1) out.push(h('details', {}, h('summary', {}, 'Everything so far'), h('ol', { class: 'log' }, ...[...log].reverse().slice(1).map((e) => h('li', { 'data-o': e.outcome }, h('span', { class: 'num' }, clock(e.at)), e.title)))));
      return out;
    });

    regions.get('moves')!.draw(JSON.stringify([moves, busy, selected, room?.host, item, v.hint, v.budget, v.hosts[HOSTS[selected]?.id], v.defenses]), () => {
      const id = HOSTS[selected]?.id, out: (Node | null)[] = [];
      if (selected >= 0) out.push(...hostHead(selected));
      if (item) return out;
      const mine = selected >= 0 ? moves.filter((m) => m.to === id || m.from === id) : moves;
      if (prep) out.push(h('h2', {}, `${plural(v.budget, 'point')} to spend`));
      else if (selected < 0) out.push(h('h2', {}, attack ? 'What you can do' : 'Your team'));
      if (v.hint && selected < 0) out.push(h('p', { class: 'hinttext' }, v.hint.text));
      const start = prep ? moves.find((m) => m.id === START_ID) : undefined;
      if (v.defenses.length && prep) out.push(h('ul', { class: 'owned' }, ...v.defenses.map((d) => h('li', {}, DEFENSE_BY_ID[d].name))));
      out.push(...moveList(prep ? mine.filter((m) => m !== start) : mine, selected < 0));
      if (selected >= 0 && !mine.length && statusOf(selected).known) out.push(h('p', { class: 'quiet' }, attack ? 'Nothing you can do here right now.' : 'Nothing to do here right now.'));
      if (start) out.push(h('div', { class: 'stick' }, h('button', { class: 'primary', 'data-key': 'start', onclick: () => act(start) }, start.label)));
      return out;
    });
    if (small) regions.get('tabs')!.draw(`${tab}${v.alerts.length}`, () => [h('button', { 'data-key': 't1', 'aria-pressed': String(tab === 'story'), onclick: () => { tab = 'story'; } }, attack ? 'Story' : 'Alerts'), h('button', { 'data-key': 't2', 'aria-pressed': String(tab === 'moves'), onclick: () => { tab = 'moves'; } }, 'Actions')]);
  }

  function drawReplay() {
    const b = film!.beats[shown.beat], e = b?.event as GameEvent | undefined;
    regions.get('caption')!.draw(`${shown.beat}`, () => e ? [h('div', { class: 'now', 'data-o': e.outcome }, h('h2', {}, e.title), h('p', {}, e.detail), e.seen === false && h('p', { class: 'unseen' }, side === 'defender' ? 'You could not see this at the time.' : 'This happened out of your sight.'), e.technique ? learn(e.technique.id, `Learn: ${plainName(e.technique.id)}`) : e.by ? learn(e.by, 'Learn how this works') : null)] : [h('div', { class: 'now' }, h('h2', {}, 'From the beginning'), h('p', {}, 'Nothing is hidden this time.'))]);
    const btn = ui.querySelector<HTMLElement>('.playbtn')!, name = filmOn ? 'Pause' : 'Play'; if (btn.getAttribute('aria-label') !== name) { btn.setAttribute('aria-label', name); btn.replaceChildren(icon(filmOn ? 'pause' : 'play')); }
    ui.querySelector<HTMLElement>('.time')!.textContent = clock(shown.minutes); ui.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${filmTime / film!.length})`;
    const s = ui.querySelector<HTMLInputElement>('.rail input')!; if (filmOn) s.value = String(Math.round((filmTime / film!.length) * 1000));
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
    const i = city.pick(e.clientX, e.clientY); if (i >= 0) choose(i);
  });
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { if (item) { item = null; city.showItem(null, true); } else if (room) leave(); else if (selected >= 0) choose(-1); }
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); if (screen === 'replay') filmOn = !filmOn; else if (screen === 'play' && side === 'defender' && view?.phase === 'live') paused = !paused; }
  });
  addEventListener('resize', () => { city.resize(); insets(); });
  city.onManual(() => { follow = false; });

  // ------------------------------------------------------------ every frame
  function step(dt: number, draw = true) {
    if (screen === 'replay' && film) { if (filmOn) { filmTime = Math.min(film.length, filmTime + dt); if (filmTime >= film.length) filmOn = false; } shown = film.at(filmTime); if (city.mode === 'free' && filmOn && !follow) { /* the visitor is steering */ } }
    else {
      if (screen === 'play' && game && view && view.phase === 'live' && side === 'defender' && !paused && !document.querySelector('dialog[open]')) { owed += dt * speed; const n = Math.floor(owed); if (n >= 1) { owed -= n; receive(game.advance(n)); } }
      shown = world.step(dt);
      if (follow && !world.busy && world.time > world.timeline.end + 0.3) { follow = false; city.mode = 'free'; }
      if (screen === 'play' && endAt && world.time > endAt) {
        const e = view!.ending!; endAt = 0; const order = 'DCBAS', old = best(scenario, side); if (e.winner === side && (!old || order.indexOf(e.grade) > order.indexOf(old))) localStorage.setItem(scoreKey(scenario, side), e.grade);
        if (e.winner === side) sound.win(); go('debrief'); city.overview(2.4);
      }
    }
    if (draw) city.frame(shown, dt);
    if (screen === 'play') drawPlay(); else if (screen === 'replay') drawReplay();
    else if (screen === 'explore') { const r = regions.get('moves')!; r.el.hidden = selected < 0; r.draw(JSON.stringify([selected, room?.host, item]), () => (selected >= 0 ? hostHead(selected) : [])); }
    const beat = screen === 'replay' ? film?.beats[shown.beat]?.event : world.busy ? story : undefined, ends = [beat?.to, beat?.from].map((id) => (id && id !== 'internet' ? hostIndex(id) : -1));
    if (city.inside) { labels.hide(); const q = hoverItem ?? item; if (q && room) labels.item(city, room.floors[q.floor].items[q.item].name, city.projectItem(q)); }
    else { labels.item(city, null, null); if (screen === 'title' || screen === 'cases') labels.hide(); else labels.draw(city, shown, [hovered, selected, ...ends], false); }
  }

  go('title');
  return { step, go, choose, enter, leave, begin, act, set: (o: { side?: Side; scenario?: ScenarioId; level?: Difficulty }) => { side = o.side ?? side; scenario = o.scenario ?? scenario; level = o.level ?? level; }, state: () => ({ screen, view, moves, busy: world.busy, paused, room: room?.host, filmLength: film?.length }), showItem, resume: () => { paused = false; }, settle: () => { while (world.busy) step(1 / 30, false); } };
}
