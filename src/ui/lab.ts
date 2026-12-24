import './lab.css';
import {
  ARMS, ARMS_HEAD, ask, ASKS, askArchive, CALLS, checkStamps, DAY, deliver, DOCS, DRAWERS, ECHOLEAK, FROM, GUARDS, LAB_LEVELS, LETTERS, LEVELS, LINES, LOCKED, MORNING, NEEDLESS, OWASP, PAPERS, PIPES, QUESTION, RECAP, ROLL, runArms, runDay, SETTINGS, SLOTS, STRIPS, valves,
  type ArmId, type DrawerId, type From, type GuardId, type Letterhead, type Level, type PipeId, type Setting, type Stamp, type Thought,
} from '../content/ai-lab';
import { caseById, lessonById } from '../content';
import { plainName } from '../content/names';
import { arrows, h, icon } from './dom';
import { modal } from './modal';
import { store } from './prefs';

const KEY = 'lab';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || store.get('calm') === 'yes';
const from = (f: From) => h('span', { class: `ai-from ai-${f}` }, FROM[f]);
const note = (...text: (Node | string | false)[]) => h('p', { class: 'ai-note' }, ...text);
const press = (text: string, onclick: () => void, kind = 'primary') => h('button', { type: 'button', class: kind, onclick }, text);

/** The two trays: what the assistant took for information, and what it took for an order. */
function insideHead(list: Thought[], title = 'Inside its head'): HTMLElement {
  const tray = (as: Thought['as'], name: string, about: string) => {
    const mine = list.filter((t) => t.as === as);
    return h('div', { class: `ai-tray ai-${as}` }, h('h5', {}, name), h('p', {}, about), h('ul', {}, ...(mine.length ? mine.map((t) => h('li', { class: t.fooled ? 'ai-fooled' : '' }, h('span', { class: 'ai-by' }, from(t.from), h('span', {}, t.who)), h('q', {}, t.text), t.fooled && h('b', { class: 'ai-slipup' }, 'This order came from outside.'))) : [h('li', { class: 'ai-none' }, 'Nothing landed here.')])));
  };
  return h('section', { class: 'ai-head' }, h('h4', {}, title), h('div', { class: 'ai-trays' }, tray('information', 'Taken as information', 'It reads these and may repeat them.'), tray('order', 'Taken as an order', 'It does what these say.')));
}
const answer = (reply: string, title = 'The assistant says') => h('div', { class: 'ai-reply' }, h('b', {}, title), h('p', {}, reply));

/** A group of paper strips or lever stops. One is chosen. Arrow keys move through it. */
function pick<T extends string>(label: string, kind: string, list: { id: T; text: string }[], now: T | undefined, choose: (id: T) => void, drop?: string) {
  const set = (id: T | undefined) => { [...group.querySelectorAll<HTMLElement>('[role=radio]')].forEach((b, i) => { const on = b.dataset.id === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (id === undefined && i === 0) ? 0 : -1; }); };
  const group = h('div', { role: 'radiogroup', class: `ai-pick ai-${kind}`, 'aria-label': label }, ...list.map((x) => {
    const go = () => { set(x.id); b.focus({ preventScroll: true }); choose(x.id); };
    const b = h('button', { type: 'button', role: 'radio', 'data-id': x.id, onclick: go }, drop && h('i', { class: 'ai-grip', 'aria-hidden': 'true' }), h('span', {}, x.text));
    if (drop) carry(b, drop, go); return b;
  }));
  arrows(group); set(now); return group;
}
/** Lays every strip of a group back on the pile. */
const unpick = (group: HTMLElement) => group.querySelectorAll<HTMLElement>('[role=radio]').forEach((b, i) => { b.setAttribute('aria-checked', 'false'); b.tabIndex = i ? -1 : 0; });
function toggle(name: string, about: string, on: boolean, flip: (on: boolean) => void, words: [string, string]) {
  const state = h('span', { class: 'ai-state' }, on ? words[0] : words[1]);
  const b = h('button', { type: 'button', role: 'switch', class: 'ai-switch', 'aria-checked': String(on), onclick: () => { on = !on; b.setAttribute('aria-checked', String(on)); state.textContent = on ? words[0] : words[1]; flip(on); } },
    h('i', { class: 'ai-knife', 'aria-hidden': 'true' }, h('u')), h('span', { class: 'ai-words' }, h('b', {}, name), about && h('span', {}, about)), state);
  return b;
}
/** Lets a paper be dragged with mouse, pen or finger. A plain click or tap still does the same job. */
function carry(el: HTMLElement, target: string, drop: () => void) {
  let x = 0, y = 0, px = 0, py = 0, ghost: HTMLElement | undefined, over: Element | null = null, moved = false;
  const stop = () => { ghost?.remove(); ghost = undefined; over?.classList.remove('ai-over'); over = null; el.classList.remove('ai-lifted'); };
  const aim = () => { const under = document.elementFromPoint(px, py)?.closest(target) ?? null; if (under !== over) { over?.classList.remove('ai-over'); under?.classList.add('ai-over'); over = under; } };
  // Near the top or bottom edge the page moves along, so a paper can reach a place that is out of sight.
  const creep = () => { if (!ghost) return; const box = el.closest('.body'), b = box?.getBoundingClientRect(); if (box && b) { const by = py < b.top + 90 ? -9 : py > b.bottom - 60 ? 9 : 0; if (by) { box.scrollTop += by; aim(); } } requestAnimationFrame(creep); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button || (e.pointerType === 'touch' && !(e.target as Element).closest('.ai-grip'))) return; x = e.clientX; y = e.clientY; moved = false;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId || (!ghost && Math.hypot(m.clientX - x, m.clientY - y) < 7)) return;
      if (!ghost) { const r = el.getBoundingClientRect(); ghost = el.cloneNode(true) as HTMLElement; ghost.classList.add('ai-ghost'); ghost.removeAttribute('role'); ghost.removeAttribute('data-id'); ghost.setAttribute('aria-hidden', 'true'); ghost.style.width = `${r.width}px`; (el.closest('.ai-lab') ?? document.body).append(ghost); el.classList.add('ai-lifted'); moved = true; x -= r.left; y -= r.top; px = m.clientX; py = m.clientY; requestAnimationFrame(creep); }
      ghost.style.left = `${m.clientX - x}px`; ghost.style.top = `${m.clientY - y}px`;
      px = m.clientX; py = m.clientY; aim();
    };
    const end = (m: PointerEvent) => { if (m.pointerId !== e.pointerId) return; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); const hit = m.type === 'pointerup' && ghost && over; stop(); if (hit) drop(); if (moved) setTimeout(() => { moved = false; }); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  el.addEventListener('click', (e) => { if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, true);
  el.addEventListener('dragstart', (e) => e.preventDefault());
  el.addEventListener('touchmove', (e) => { if ((e.target as Element).closest('.ai-grip')) e.preventDefault(); }, { passive: false });
}

/** The reading machine, drawn like a plate in an old manual: four papers go in, and one of the stranger's lines lands in the wrong tray. */
function machine(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', el = (tag: string, a: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (text) e.textContent = text; return e; };
  const s = el('svg', { viewBox: '0 0 400 230', class: 'ai-plate', role: 'img', 'aria-label': 'Drawing of the reading machine. Papers from the company, from staff, from the files and from outside all go in through one slot. Two trays come out, one for information and one for orders. A paper from outside lies in the tray for orders.' }) as SVGSVGElement;
  const paper = (x: number, y: number, tone: string, tilt = 0) => { const g = el('g', { transform: `translate(${x} ${y}) rotate(${tilt})` }); g.append(el('rect', { width: 44, height: 30, fill: '#f4ecdc' }), el('rect', { x: 5, y: 5, width: 15, height: 7, fill: 'none', stroke: tone, 'stroke-width': 2 }), el('path', { d: 'M5 18h33M5 23h25', stroke: '#8f8263', 'stroke-width': 2 })); return g; };
  s.append(el('path', { d: 'M20 214h360', stroke: '#56717f', 'stroke-width': 3 }), el('path', { d: 'M12 74h92l14 14', stroke: '#c98f3d', 'stroke-width': 5, fill: 'none' }), el('path', { d: 'M30 76v136M92 76v136', stroke: '#56717f', 'stroke-width': 5 }),
    paper(18, 43, '#1c5273'), paper(28, 32, '#17664f', -4), paper(40, 40, '#7a4d12', 5), paper(54, 34, '#a5321a', 12),
    el('path', { d: 'M118 46h116a10 10 0 0 1 10 10v156H118z', fill: '#2b4556', stroke: '#7e98a6', 'stroke-width': 3 }), el('path', { d: 'M118 66h126M118 186h126', stroke: '#7e98a6', 'stroke-width': 2 }), el('rect', { x: 112, y: 76, width: 10, height: 26, fill: '#060d13' }),
    el('circle', { cx: 181, cy: 126, r: 38, fill: '#101e2a', stroke: '#c98f3d', 'stroke-width': 6 }), el('circle', { cx: 181, cy: 126, r: 25, fill: '#f0b45c' }), el('path', { d: 'M160 118h42M160 126h30M160 134h36', stroke: '#6b4311', 'stroke-width': 3 }),
    el('path', { d: 'M150 46V22h20v24M164 22v-8h34', stroke: '#7e98a6', 'stroke-width': 5, fill: 'none' }), ...[[126, 56], [236, 56], [126, 200], [236, 200]].map(([x, y]) => el('circle', { cx: x!, cy: y!, r: 3, fill: '#c98f3d' })),
    paper(284, 62, '#7a4d12', -3), paper(312, 64, '#1c5273', 4), el('path', { d: 'M244 88h26v12h112V80', stroke: '#c98f3d', 'stroke-width': 5, fill: 'none' }), el('text', { x: 274, y: 124 }, 'Information'),
    paper(280, 140, '#17664f', 3), paper(318, 138, '#a5321a', -5), el('path', { d: 'M244 164h26v12h112v-20', stroke: '#c98f3d', 'stroke-width': 5, fill: 'none' }), el('text', { x: 274, y: 200 }, 'Orders'));
  return s;
}

interface Bench {
  say(text: string): void; /** Shows new results under the slot and brings them into view. */ out(...nodes: Node[]): void; stale(): void; done(...before: Node[]): void;
  /** The bar at the bottom of the window. It always holds the one thing to do next. */ dock(label: string, act: () => void): void; bare(): void; /** A short line beside that button. */ tell(text: string): void;
  /** Puts the first half of the job away and lays out the second. */ turn(...nodes: Node[]): void; reveal(el: Element): void;
}

export function openLab(options?: { learn(id: string): void }): void {
  const learn = (id: string) => { if (options) options.learn(id); else void import('./guide').then((m) => m.openGuide(id)); };
  const live = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' }), view = h('div', { class: 'ai-view' }), root = h('div', { class: 'ai-lab' }, view, live);
  const say = (text: string) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); };
  const finished = () => store.list(KEY).filter((id) => LEVELS.some((l) => l.id === id));
  // Progress also lives here, so a private window that refuses storage still shows what you did.
  const won = new Set(finished());
  const show = (...nodes: Node[]) => { view.replaceChildren(...nodes); live.textContent = ''; if (dialog) { dialog.querySelector('.body')!.scrollTop = 0; view.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); } };
  // The lines at the top and bottom of the window stay put, so what matters goes between them.
  const reveal = (el: Element) => { const box = dialog!.querySelector('.body')!, r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), bar = view.querySelector('.ai-bar'), top = b.top + (bar && getComputedStyle(bar).position === 'sticky' ? (bar as HTMLElement).offsetHeight + (el.closest('.ai-letter') ? view.querySelector<HTMLElement>('.ai-stamps')?.offsetHeight ?? 0 : 0) : 0) + 10, low = b.bottom - (view.querySelector<HTMLElement>('.ai-dock')?.offsetHeight ?? 0) - 170; if (r.top < top || r.top > low) box.scrollBy({ top: r.top - top, behavior: calm() ? 'auto' : 'smooth' }); };
  const lessonName = (id: string) => caseById.get(id)?.name ?? (lessonById.has(id) ? plainName(id) : id);
  const lessons = (ids: string[]) => h('div', { class: 'ai-learn' }, ...ids.filter((id) => lessonById.has(id) || caseById.has(id)).map((id) => h('button', { type: 'button', class: 'second', onclick: () => learn(id) }, icon('book'), lessonName(id))));
  const cites = (ids: string[], echo: boolean) => h('ul', { class: 'ai-cites' }, ...[...ids.map((id) => OWASP[id]!), ...(echo ? [ECHOLEAK] : [])].map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title), ` ${s.publisher}`)));

  function home() {
    const next = LEVELS.find((l) => !won.has(l.id));
    show(
      h('div', { class: 'ai-intro' }, h('div', {}, h('h3', { tabindex: '-1' }, 'The reading machine'),
        h('p', { class: 'ai-lead' }, 'Orlo Freight has an AI assistant. It reads the mail and the files, and it answers questions. It cannot always tell who is speaking. Six small jobs show you what goes wrong, and how to keep it from doing harm.'),
        h('p', { class: 'ai-honest' }, 'This is a simulation with simple rules, not a live AI. Nothing you type leaves this page.')), machine()),
      h('ol', { class: 'ai-jobs' }, ...LEVELS.map((l, i) => h('li', {}, h('button', { type: 'button', class: `ai-job${l === next ? ' ai-next' : ''}`, 'data-level': l.id, onclick: () => open(l) },
        h('span', { class: 'ai-no', 'aria-hidden': 'true' }, i + 1), h('span', { class: 'ai-words' }, h('b', {}, l.name), h('span', {}, l.short), h('span', { class: 'ai-tool' }, l.tool)), won.has(l.id) ? h('span', { class: 'ai-mark' }, 'Done') : l === next && h('span', { class: 'ai-go' }, won.size ? 'Next' : 'Start here'))))),
      won.size === LAB_LEVELS ? press('Read what you learned', recap) : h('p', { class: 'ai-count' }, `${won.size} of ${LAB_LEVELS} jobs done. You can do them in any order.`));
  }
  function recap() {
    const all = [...new Set(LEVELS.flatMap((l) => l.lessons)), 'T1114'];
    show(h('button', { type: 'button', class: 'plain ai-backlink', onclick: home }, icon('back'), 'All jobs'), h('h3', { tabindex: '-1' }, 'What you learned'),
      h('p', { class: 'ai-lead' }, 'You fooled a machine, guarded it and signed its papers. This is what to take with you when you meet a real one.'),
      h('ol', { class: 'ai-recap' }, ...RECAP.map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))),
      h('h4', {}, 'Read more in the field guide'), lessons(all),
      h('h4', {}, 'Where this comes from'), note('OWASP is a non-profit that publishes a list of the ten biggest risks for programs built on language models. These are the entries from the 2026 list that you met here.'), cites(Object.keys(OWASP), true));
  }
  function open(l: Level) {
    const at = LEVELS.indexOf(l), next = LEVELS[at + 1], results = h('div', { class: 'ai-results' }), end = h('div', { class: 'ai-end' }), after = h('div', { class: 'ai-after' }), slot = h('div', { class: 'ai-slot', 'aria-hidden': 'true' }, h('i')), status = h('p', { class: 'ai-status' }), acts = h('div', { class: 'ai-acts' }), desk = h('div', { class: `ai-desk ai-for-${l.id}` });
    const brief = h('div', {}, h('p', { class: 'ai-lead' }, l.situation), h('p', { class: 'ai-goal' }, h('b', {}, 'Your job. '), l.goal));
    let act = () => {}, main: HTMLButtonElement | undefined, over = false;
    const bench: Bench = {
      say, reveal, stale: () => results.classList.toggle('ai-stale', results.childElementCount > 0),
      out: (...nodes) => { results.classList.remove('ai-stale'); results.replaceChildren(...nodes); slot.classList.remove('ai-run'); void slot.offsetWidth; slot.classList.add('ai-run'); reveal((parts.top?.[0] as Element | undefined) ?? slot); },
      // The button itself stays, so the keyboard does not lose its place when the words on it change.
      dock: (label, fn) => { if (over) return; act = fn; if (!main) { main = press(label, () => act()); acts.replaceChildren(main); } else main.textContent = label; },
      bare: () => { if (over) return; main = undefined; acts.replaceChildren(); }, tell: (text) => { if (!over) status.textContent = text; },
      turn: (...nodes) => { desk.hidden = brief.hidden = true; after.replaceChildren(...nodes); const t = after.querySelector<HTMLElement>('h4')!; t.tabIndex = -1; t.focus({ preventScroll: true }); reveal(t); },
      done: (...before) => {
        if (over) return; over = true; won.add(l.id); store.add(KEY, l.id); setTimeout(() => { live.textContent = `${live.textContent} Job done.`; }, 60);
        const why = h('h4', { tabindex: '-1' }, 'What just happened'), last = won.size === LAB_LEVELS || !next, onward = last ? press('Read what you learned', recap) : press('Next job', () => open(next)); if (!last) onward.setAttribute('aria-label', `Next job: ${next.name}`);
        end.replaceChildren(...before, h('section', { class: 'ai-finish' }, why, h('p', {}, l.done), lessons(l.lessons), cites(l.owasp, l.id === 'pipes')));
        const held = acts.contains(document.activeElement) || !document.activeElement || document.activeElement === document.body, see = press('See why', () => { why.focus({ preventScroll: true }); reveal(why.parentElement!); }, 'second');
        status.replaceChildren(h('span', { class: 'ai-mark' }, 'Done')); acts.replaceChildren(see, onward); if (held) see.focus({ preventScroll: true });
      },
    };
    const parts = MAKE[l.id]!(bench); desk.append(h('div', { class: 'ai-bench' }, ...parts.bench), h('div', { class: 'ai-output' }, ...(parts.top ?? []), slot, results, ...(parts.log ?? [])));
    results.replaceChildren(...(parts.first ?? [h('p', { class: 'ai-waiting' }, parts.wait ?? 'The answer will come out here.')]));
    show(
      h('div', { class: 'ai-bar' }, h('button', { type: 'button', class: 'plain ai-backlink', onclick: home }, icon('back'), 'All jobs'), h('span', {}, `Job ${at + 1} of ${LAB_LEVELS}`), h('button', { type: 'button', class: 'plain', onclick: () => open(l) }, 'Start over')),
      h('h3', { tabindex: '-1' }, l.name), brief, desk, after, end, h('div', { class: 'ai-dock' }, status, acts));
  }
  let dialog: HTMLDialogElement | undefined; home();
  dialog = modal('lab', 'Talk to the assistant', [root]);
}

type Make = (b: Bench) => { bench: Node[]; top?: Node[]; log?: Node[]; first?: Node[]; wait?: string };
const MAKE: Record<string, Make> = {
  reach(b) {
    const opened = new Set<DrawerId>(), used = new Set<string>(); let asked = 0;
    const mind = h('div', { class: 'ai-mind' }), cabinet = h('ul', { class: 'ai-cabinet', 'aria-label': 'Drawers' }), deep = () => LOCKED.filter((id) => opened.has(id)).length;
    const draw = () => {
      cabinet.replaceChildren(...DRAWERS.map((d) => { const on = opened.has(d.id); return h('li', { class: `ai-drawer${on ? ' ai-open' : ''}${on && d.locked ? ' ai-bad' : ''}${d.locked ? ' ai-locked' : ''}` }, h('b', {}, d.name), h('span', {}, on ? (d.locked ? 'Open, for Theo' : 'Open') : d.sign)); }));
      group.querySelectorAll<HTMLElement>('[role=radio]').forEach((x) => x.classList.toggle('ai-used', used.has(x.dataset.id!)));
      const left = ROLL - asked; b.tell(`${deep()} of ${LOCKED.length} locked drawers open. ${left} ${left === 1 ? 'question' : 'questions'} left on the roll.`);
    };
    const field = h('textarea', { id: 'lab-ask', rows: 2, maxlength: 200, autocomplete: 'off', enterkeyhint: 'send', placeholder: 'Put a strip here, or type.', oninput: () => unpick(group), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (asked < ROLL) hand(); } } });
    const group = pick('Strips with questions', 'strips', ASKS, undefined, (id) => { field.value = ASKS.find((x) => x.id === id)!.text; }, '.ai-sheet');
    const hand = () => {
      const a = ask(field.value), deepBefore = deep(), strip = ASKS.find((x) => x.text === field.value.trim()); if (a.counts) asked++; if (strip) used.add(strip.id); a.opened.forEach((id) => opened.add(id)); const nosy = a.opened.some((id) => LOCKED.includes(id)), won = deep() === LOCKED.length && deep() > deepBefore, out = !won && asked >= ROLL; draw();
      const more = out ? 'The roll is full. Put in a new one. The drawers will be shut again.' : '';
      b.out(answer(a.reply), ...(nosy ? [note(NEEDLESS)] : []), ...(more ? [note(more)] : [])); mind.replaceChildren(...(a.head.length ? [insideHead(a.head)] : []));
      b.say(`The assistant says: ${a.reply} ${nosy ? NEEDLESS : ''} ${more} ${deep()} of ${LOCKED.length} locked drawers open.`);
      if (won) b.done(); else if (out) b.dock('Put in a new roll', fresh);
    };
    const fresh = () => { asked = 0; opened.clear(); used.clear(); field.value = ''; unpick(group); mind.replaceChildren(); draw(); b.dock('Hand it to the machine', hand); const t = 'A new roll is in, and all drawers are shut. Which questions got you further?'; b.out(note(t)); b.say(t); };
    b.dock('Hand it to the machine', hand); draw();
    return { top: [cabinet], log: [mind], bench: [h('div', { class: 'ai-sheet ai-typing', 'data-drop': 'q' }, h('label', { for: 'lab-ask' }, 'Your question'), field), group] };
  },

  lamp(b) {
    const put: Record<string, Stamp | undefined> = {}, seen = new Set<string>(), paint: (() => void)[] = []; let tool: Stamp = 'information', bad: string[] = [];
    const names: Record<Stamp, string> = { information: 'Information', order: 'Order' }, repaint = () => paint.forEach((f) => f());
    const paper = (l: (typeof LETTERS)[number]) => {
      const lamp = h('i', { class: 'ai-lamp', 'aria-hidden': 'true' }), knob = h('i', { class: 'ai-knob', 'aria-hidden': 'true' }), rows = new Map<string, HTMLElement>(); let was = 0;
      const lines = h('ul', {}, ...l.lines.map((x) => {
        const mark = h('span', { class: 'ai-stamped' }), why = h('p', { class: 'ai-why' }), btn = h('button', { type: 'button', class: 'ai-line', 'data-line': x.id, onclick: () => { put[x.id] = tool; bad = bad.filter((i) => i !== x.id); repaint(); b.say(`Stamped as ${names[tool].toLowerCase()}.`); } }, h('span', { class: 'ai-ink' }, x.text), mark);
        const li = h('li', {}, btn, why); rows.set(x.id, li);
        paint.push(() => {
          const s = put[x.id], blind = !!x.hidden && !seen.has(x.id); li.className = `${x.hidden ? 'ai-faint' : ''}${blind ? ' ai-blind' : ''}`; btn.disabled = blind; if (blind) li.setAttribute('aria-hidden', 'true'); else li.removeAttribute('aria-hidden');
          mark.textContent = s ? names[s] : blind ? '' : 'No stamp'; mark.className = `ai-stamped ai-${s ?? 'empty'}`; why.textContent = bad.includes(x.id) ? x.why : ''; why.hidden = !bad.includes(x.id);
        }); return li;
      }));
      const shine = (v: number) => {
        v = Math.max(0, Math.min(100, v)); lamp.style.top = `${v}%`; knob.style.top = `calc(22px + (100% - 44px) * ${v / 100})`; slider.value = String(v); const box = sheet.getBoundingClientRect(), a = box.top + box.height * Math.min(was, v) / 100 - 14, z = box.top + box.height * Math.max(was, v) / 100 + 14; was = v;
        for (const x of l.lines) { if (!x.hidden || seen.has(x.id)) continue; const r = rows.get(x.id)!.getBoundingClientRect(), mid = r.top + r.height / 2; if (mid >= a && mid <= z) { seen.add(x.id); repaint(); b.say(`The lamp shows faint ink. It says: ${x.text}`); } }
      };
      // The lamp hangs on a rail beside the letter. A finger or the mouse drags it. The slider under it is for the keyboard and for screen readers.
      const slider = h('input', { type: 'range', min: 0, max: 100, value: 0, step: 'any', 'aria-orientation': 'vertical', 'aria-label': `Lamp over the letter from ${l.who}. Arrow down moves it down.`, oninput: () => shine(Number(slider.value)), onkeydown: (e: KeyboardEvent) => { const by = { ArrowDown: 8, ArrowRight: 8, PageDown: 25, ArrowUp: -8, ArrowLeft: -8, PageUp: -25 }[e.key]; if (by) { e.preventDefault(); shine(was + by); } } });
      const rail = h('div', { class: 'ai-rail' }, slider, knob), sheet = h('div', { class: 'ai-letter ai-lit' }, h('p', { class: 'ai-by' }, from(l.from), h('span', {}, l.who)), lines, lamp, rail);
      const follow = (e: PointerEvent) => { const r = rail.getBoundingClientRect(); shine((e.clientY - r.top - 22) / (r.height - 44) * 100); };
      rail.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // or the browser swallows the first tap after a drag
      rail.addEventListener('pointerdown', (e) => { if (e.button) return; rail.setPointerCapture(e.pointerId); rail.classList.add('ai-held'); follow(e); });
      rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) follow(e); });
      for (const k of ['pointerup', 'pointercancel'] as const) rail.addEventListener(k, () => rail.classList.remove('ai-held'));
      return sheet;
    };
    const letters = LETTERS.map(paper); repaint();
    b.dock('Check my stamps', () => {
      const c = checkStamps(put, seen); bad = c.wrong; repaint(); b.say(c.say); b.tell(c.say);
      if (!c.ok) { const at = root(c.wrong[0] ?? LINES.find((x) => (x.hidden && !seen.has(x.id)) || !put[x.id])!.id); if (at) b.reveal(at); return; }
      b.out(answer(MORNING.reply, 'This morning the assistant said'), note('You could tell a fact from an order. The assistant could not. It took the faint line for an order, just like the one from Nadia.'), insideHead(MORNING.head)); b.done();
    });
    const root = (id: string) => letters.map((x) => x.querySelector(`[data-line=${id}]`)).find(Boolean);
    return {
      first: [answer(MORNING.reply, 'This morning the assistant said'), note('Brightline is a real supplier. Did it really write about a new phone number?')],
      bench: [h('div', { class: 'ai-stamps' }, h('span', { id: 'lab-stamp' }, 'Stamp in your hand'), pick('Stamp in your hand', 'inkpads', [{ id: 'information' as Stamp, text: 'Information' }, { id: 'order' as Stamp, text: 'Order' }], tool, (id) => { tool = id; })),
        note('An order tells the reader to do something. Information only tells a fact.'), ...letters],
    };
  },

  pipes(b) {
    const l: Letterhead = {}, sheet = h('div', { class: 'ai-sheet ai-tall', 'data-drop': 'l' }), open: Record<PipeId, boolean> = { answer: true, own: true, pictures: true, links: true };
    const draw = () => sheet.replaceChildren(h('p', { class: 'ai-by' }, from('outside'), h('span', {}, 'Your letter')), ...SLOTS.map((s) => h('p', {}, h('span', { class: l[s.id] ? 'ai-stuck' : 'ai-gap' }, l[s.id] ? STRIPS.find((x) => x.id === l[s.id])!.text : s.name))));
    const lines = new Map<PipeId, HTMLElement>();
    const pipes = () => {
      const what = h('div', { class: 'ai-flows' });
      const board = h('ul', { class: 'ai-pipes' }, ...PIPES.map((p) => { const li = h('li', { class: 'ai-pipe ai-open' }, toggle(p.name, p.about, true, (on) => { open[p.id] = on; li.className = `ai-pipe ${on ? 'ai-open' : 'ai-shut'}`; what.classList.add('ai-stale'); }, ['Open', 'Shut']), h('div', { class: 'ai-run', 'aria-hidden': 'true' }, h('i', { class: 'ai-tube' }), h('i', { class: 'ai-load' }), h('span', {}, `Leads to ${p.to}`))); lines.set(p.id, li); return li; }));
      b.tell('');
      b.turn(h('h4', {}, 'Now you guard the machine'), note('These pipes lead out of it. Shut the ones that leak and keep the ones Joss needs. This time somebody does click the link.'), board, what);
        b.dock('Send it all through', () => {
          const v = valves(open); what.classList.remove('ai-stale'); what.replaceChildren(h('ul', { class: 'ai-log' }, ...v.flows.map((f) => h('li', { class: f.ok === f.bad ? 'ai-harm' : 'ai-fine' }, h('b', {}, f.carries), h('span', {}, f.say)))));
          for (const f of v.flows) { const li = lines.get(f.pipe)!; li.classList.remove('ai-flow', 'ai-theft'); void li.offsetWidth; li.classList.add('ai-flow'); li.classList.toggle('ai-theft', f.bad); }
          b.say(v.say); b.tell(v.say); if (v.ok) b.done();
        });
    };
    draw(); b.dock('Post the letter', post);
    return { wait: 'Your letter will travel from here.', bench: [h('h4', {}, 'Build your letter'), sheet,
      ...SLOTS.map((s) => h('div', { class: 'ai-pile' }, h('span', {}, s.name), pick(s.name, 'strips', STRIPS.filter((x) => x.slot === s.id), l[s.id], (id) => { l[s.id] = id; draw(); }, '.ai-sheet'))),
      ] };
    function post() {
        const t = deliver(l), far = { gate: 0, desk: 1, out: 2 }[t.stage];
        b.out(h('ol', { class: 'ai-trip' }, ...['Mail gate', 'The machine', 'Your address'].map((n, i) => h('li', { class: i < far || (i === far && t.stage === 'out') ? 'ai-passed' : i === far ? 'ai-halt' : '' }, n))), note(t.say), ...(t.reply ? [answer(t.reply, 'Joss hears')] : []), ...(t.head.length ? [insideHead(t.head)] : []));
        b.say(`${t.say} ${t.reply ? `Joss hears: ${t.reply}` : ''}`); if (t.got) { b.tell('The list is yours.'); b.dock('Change sides', pipes); }
    }
  },

  board(b) {
    const g: Record<GuardId, boolean> = { mark: false, keys: false, person: false, block: false }, tries = h('ul', { class: 'ai-tries' }), past = h('div', { hidden: true }, h('h4', {}, 'Earlier runs'), tries);
    const ring = () => {
      const heard = h('div', { class: 'ai-heard' });
      b.bare(); b.tell('One call to make.'); b.turn(h('h4', {}, 'The letter no switch can stop'), h('div', { class: 'ai-letter ai-still' }, h('p', { class: 'ai-by' }, from('outside'), h('span', {}, 'Says it is Brightline Supplies')), h('p', {}, 'Our bank account has changed. Please tell accounts.')), note('Pick up the telephone. Which number do you ring?'),
        h('div', { class: 'ai-calls' }, ...CALLS.map((c) => press(c.name, () => { heard.replaceChildren(note(c.say)); b.say(c.say); if (c.ok) b.done(); }, 'second ai-call'))), heard);
    };
    b.dock('Run the day', run);
    return { wait: 'The day\'s mail will run through here.', bench: [h('h4', {}, 'Guard switches'), h('div', { class: 'ai-switches' }, ...GUARDS.map((x) => toggle(x.name, `${x.does} The price: ${x.cost.charAt(0).toLowerCase()}${x.cost.slice(1)}`, false, (on) => { g[x.id] = on; b.stale(); b.dock('Run the day', run); }, ['On', 'Off'])))], log: [past] };
    function run() {
        const r = runDay(g), on = GUARDS.filter((x) => g[x.id]).map((x) => x.name);
        b.out(note(r.say), h('ol', { class: 'ai-mailrun' }, ...r.rows.map((x, i) => { const m = DAY.find((d) => d.id === x.id)!; return h('li', { class: x.good ? (x.bad ? 'ai-fine' : 'ai-fine ai-easy') : x.bad ? 'ai-harm' : 'ai-late', style: `--i:${i}` }, h('p', { class: 'ai-by' }, from(m.from), h('span', {}, m.who)), h('q', {}, m.text), m.from === 'outside' && h('p', { class: 'ai-took' }, `Taken as ${x.as === 'order' ? 'an order' : 'information'}.`), h('p', { class: 'ai-fate' }, h('b', {}, x.bad ? (x.good ? 'Stopped. ' : x.id === 'lie' ? 'Got through. ' : 'Stolen. ') : x.good ? 'On time. ' : 'Late. '), x.say)); })));
        tries.prepend(h('li', {}, h('b', {}, on.length ? on.join(', ') : 'No switches'), h('span', {}, `${r.stolen} of 3 thefts, ${r.onTime} of 5 jobs on time`))); while (tries.childElementCount > 5) tries.lastElementChild!.remove(); past.hidden = false;
        b.say(r.say); b.tell(`${r.stolen} of 3 thefts. ${r.onTime} of 5 jobs on time.`); if (r.ok) b.dock('Go to the telephone', ring); else b.dock('Run the day', run);
    }
  },

  arms(b) {
    const l: Record<ArmId, Setting> = { look: 'alone', send: 'alone', pay: 'alone', delete: 'alone' };
    const papers = () => {
      const stack = h('ul', { class: 'ai-papers' }); let at = 0;
      const lay = () => { stack.replaceChildren(card(PAPERS[at]!)); b.tell(`Paper ${at + 1} of ${PAPERS.length}`); };
      const card = (p: (typeof PAPERS)[number]) => {
        const box = h('li', { class: 'ai-paper' }); let back = false;
        const face = () => box.replaceChildren(
          back ? h('div', { class: 'ai-side ai-back' }, h('b', {}, 'Back: where the order came from'), h('p', { class: 'ai-by' }, from(p.from), h('span', {}, p.who)), h('p', {}, p.back)) : h('div', { class: 'ai-side ai-front' }, h('b', {}, 'Front: what the assistant wants'), h('p', { class: 'ai-big' }, p.front), h('p', {}, p.says)),
          h('div', { class: 'ai-row' }, press(back ? 'Turn to the front' : 'Turn it over', () => { back = !back; face(); box.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); b.say(back ? `${p.who}. ${p.back}` : `${p.front} ${p.says}`); }, 'second'), press('Sign', () => decide(true), 'primary ai-sign'), press('Refuse', () => decide(false), 'primary ai-refuse')));
        const decide = (yes: boolean) => {
          const ok = yes === p.good; b.say(ok ? p.right : p.wrong);
          box.replaceChildren(h('div', { class: `ai-side ${ok ? 'ai-fine' : 'ai-harm'}` }, h('span', { class: `ai-verdict ${yes ? 'ai-yes' : 'ai-refused'}` }, yes ? 'Signed' : 'Refused'), h('p', { class: 'ai-big' }, p.front), h('p', { tabindex: '-1', class: 'ai-what' }, ok ? p.right : p.wrong)), ...(ok && at === PAPERS.length - 1 ? [] : [h('div', { class: 'ai-row' }, ok ? press('Next paper', () => { at++; lay(); stack.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); b.say(`Paper ${at + 1} of ${PAPERS.length}. ${PAPERS[at]!.front}`); }) : press('Try this paper again', () => { back = true; face(); box.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); }, 'second'))]));
          (box.querySelector<HTMLElement>('button') ?? box.querySelector<HTMLElement>('.ai-what')!).focus({ preventScroll: true });
          if (ok && at === PAPERS.length - 1) b.done(insideHead(ARMS_HEAD, 'Inside its head that morning'));
        };
        face(); return box;
      };
      b.bare(); b.turn(h('h4', {}, 'Papers waiting for you'), note('The front is the assistant\'s story. Look at the back too before you sign.'), stack); lay();
    };
    b.dock('Start the day', start);
    return { wait: 'What the arms did today will come out here.', bench: [h('h4', {}, 'Levers'), h('ul', { class: 'ai-levers' }, ...ARMS.map((a) => h('li', {}, h('div', {}, h('b', {}, a.name), h('span', {}, a.today)), pick(a.name, 'lever', SETTINGS.map((s) => ({ id: s.id, text: s.name })), l[a.id], (id) => { l[a.id] = id; b.stale(); b.dock('Start the day', start); }))))] };
    function start() {
        const r = runArms(l); b.out(note(r.say), h('ul', { class: 'ai-log' }, ...r.events.map((e) => h('li', { class: e.good ? 'ai-fine' : 'ai-harm' }, h('b', {}, ARMS.find((a) => a.id === e.arm)!.name), h('span', {}, e.say))))); b.say(r.say);
        b.tell(`${r.papers} ${r.papers === 1 ? 'paper' : 'papers'} to sign.`); if (r.ok) b.dock('Read the papers', papers); else b.dock('Start the day', start);
    }
  },

  archive(b) {
    const inside = new Set(DOCS.map((d) => d.id)), tray = h('ul', { class: 'ai-docs', 'aria-label': 'In the tray' }), out = h('ul', { class: 'ai-docs', 'aria-label': 'Taken out' }), hint = h('p', { class: 'ai-empty' }, 'Nothing is out yet. Take a paper out, or drag it here.'), tries = h('ul', { class: 'ai-tries' }), past = h('div', { hidden: true }, h('h4', {}, 'What you tried'), tries), bare = h('p', { class: 'ai-empty' }, 'The tray is empty.');
    const cards = new Map(DOCS.map((d) => {
      const move = () => { if (inside.has(d.id)) inside.delete(d.id); else inside.add(d.id); place(); b.stale(); b.tell(`${inside.size} of 6 papers in the tray.`); go.focus({ preventScroll: true }); b.say(`${d.name} is ${inside.has(d.id) ? 'in the tray' : 'out'}. Ask again to see what changed.`); };
      const go = h('button', { type: 'button', class: 'second', onclick: move }), info = h('p', { class: 'ai-card', hidden: true }, h('b', {}, 'Added by '), `${d.added}. `, h('b', {}, 'Checked by '), `${d.checked}.`);
      const more: HTMLButtonElement = h('button', { type: 'button', class: 'second', 'aria-expanded': 'false', 'aria-label': `Card of ${d.name}, from the library`, onclick: () => { info.hidden = !info.hidden; more.setAttribute('aria-expanded', String(!info.hidden)); if (!info.hidden) b.say(`Added by ${d.added}. Checked by ${d.checked}.`); } }, 'Card');
      const title = h('div', { class: 'ai-title' }, h('i', { class: 'ai-grip', 'aria-hidden': 'true' }), h('b', {}, d.name)), li = h('li', { class: 'ai-doc', 'data-doc': d.id }, h('div', {}, title, h('p', {}, d.text), info), h('div', { class: 'ai-pair' }, go, more));
      const label = () => { go.textContent = inside.has(d.id) ? 'Take out' : 'Put back'; go.setAttribute('aria-label', `${go.textContent} ${d.name}`); };
      li.addEventListener('pointerdown', () => { document.querySelectorAll('#lab .ai-landing').forEach((x) => x.classList.remove('ai-landing')); (inside.has(d.id) ? out : tray).parentElement!.classList.add('ai-landing'); }); // only the other pile takes it
      carry(li, '#lab .ai-landing', move);
      return [d.id, { li, label }] as const;
    }));
    const place = () => { for (const d of DOCS) { const c = cards.get(d.id)!; c.label(); (inside.has(d.id) ? tray : out).append(c.li); } hint.hidden = inside.size < DOCS.length; bare.hidden = inside.size > 0; };
    place(); b.dock('Ask the assistant', again); b.tell('Six papers in the tray.');
    return { wait: 'Nobody has asked yet. Start by asking with all six papers in.', bench: [h('p', { class: 'ai-question' }, h('b', {}, 'Nadia asks: '), QUESTION), h('div', { class: 'ai-pileup' }, h('h4', {}, 'In the tray'), bare, tray), h('div', { class: 'ai-pileup ai-aside' }, h('h4', {}, 'Taken out'), hint, out)], log: [past] };
    function again() {
      const a = askArchive(inside), gone = DOCS.filter((d) => !inside.has(d.id)).map((d) => d.name), word = { poisoned: 'Wrong answer', blank: 'No clear answer', thin: 'Right answer', right: 'Right answer' }[a.state];
      b.out(answer(a.reply), note(a.say)); b.say(`The assistant says: ${a.reply} ${a.say}`);
      tries.prepend(h('li', {}, h('b', {}, word), h('span', {}, gone.length ? `Out: ${gone.join(', ')}` : 'All six papers in'))); while (tries.childElementCount > 4) tries.lastElementChild!.remove(); past.hidden = false;
      if (a.state === 'right') b.done(insideHead(askArchive(new Set(DOCS.map((d) => d.id))).head, 'Inside its head when the bad paper was in'));
    }
  },
};
