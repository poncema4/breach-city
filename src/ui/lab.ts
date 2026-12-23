import './lab.css';
import {
  ARMS, ARMS_HEAD, ask, askArchive, CALLS, checkStamps, DAY, deliver, DOCS, DRAWERS, ECHOLEAK, FROM, GUARDS, LAB_LEVELS, LETTERS, LEVELS, MORNING, NEEDLESS, OWASP, PAPERS, PIPES, QUESTION, RECAP, runArms, runDay, SETTINGS, SLOTS, STRIPS, strips, valves, VERBS,
  type ArmId, type DrawerId, type From, type GuardId, type Letterhead, type Level, type PipeId, type Setting, type Stamp, type Thought, type VerbId,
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

interface Bench { say(text: string): void; /** Shows new results under the slot and brings them into view. */ out(...nodes: Node[]): void; stale(): void; done(...before: Node[]): void }

export function openLab(options?: { learn(id: string): void }): void {
  const learn = (id: string) => { if (options) options.learn(id); else void import('./guide').then((m) => m.openGuide(id)); };
  const live = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' }), view = h('div', { class: 'ai-view' }), root = h('div', { class: 'ai-lab' }, view, live);
  const say = (text: string) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); };
  const finished = () => store.list(KEY).filter((id) => LEVELS.some((l) => l.id === id));
  // Progress also lives here, so a private window that refuses storage still shows what you did.
  const won = new Set(finished());
  const show = (...nodes: Node[]) => { view.replaceChildren(...nodes); live.textContent = ''; if (dialog) { dialog.querySelector('.body')!.scrollTop = 0; view.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); } };
  const reveal = (el: Element) => { const box = dialog!.querySelector('.body')!, r = el.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 8 || r.top > b.bottom - Math.min(260, r.height)) box.scrollBy({ top: r.top - b.top - 14, behavior: calm() ? 'auto' : 'smooth' }); };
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
    const at = LEVELS.indexOf(l), results = h('div', { class: 'ai-results' }), end = h('div', { class: 'ai-end' }), slot = h('div', { class: 'ai-slot', 'aria-hidden': 'true' }, h('i'));
    const bench: Bench = {
      say, stale: () => results.classList.toggle('ai-stale', results.childElementCount > 0),
      out: (...nodes) => { results.classList.remove('ai-stale'); results.replaceChildren(...nodes); slot.classList.remove('ai-run'); void slot.offsetWidth; slot.classList.add('ai-run'); reveal(slot); },
      done: (...before) => {
        if (end.childElementCount) return; const first = !won.has(l.id); won.add(l.id); store.add(KEY, l.id); const next = LEVELS[at + 1];
        setTimeout(() => { live.textContent = `${live.textContent} Job done.`; }, 60); end.replaceChildren(...before, h('section', { class: 'ai-finish' }, h('span', { class: 'ai-mark' }, 'Done'), h('h4', {}, 'What just happened'), h('p', {}, l.done), lessons(l.lessons), cites(l.owasp, l.id === 'pipes'),
          h('div', { class: 'ai-row' }, next ? press(`Next job: ${next.name}`, () => open(next)) : press('Read what you learned', recap), press('All jobs', home, 'second'))));
        if (first && won.size === LAB_LEVELS && next) end.querySelector('.ai-row')!.append(press('Read what you learned', recap, 'second'));
      },
    };
    const parts = MAKE[l.id]!(bench);
    show(
      h('div', { class: 'ai-bar' }, h('button', { type: 'button', class: 'plain ai-backlink', onclick: home }, icon('back'), 'All jobs'), h('span', {}, `Job ${at + 1} of ${LAB_LEVELS}`), h('button', { type: 'button', class: 'plain', onclick: () => open(l) }, 'Start over')),
      h('h3', { tabindex: '-1' }, l.name), h('p', { class: 'ai-lead' }, l.situation), h('p', { class: 'ai-goal' }, h('b', {}, 'Your job. '), l.goal),
      h('div', { class: `ai-desk ai-for-${l.id}` }, h('div', { class: 'ai-bench' }, ...parts.bench), h('div', { class: 'ai-output' }, slot, results, ...(parts.log ?? []))), h('div', { class: 'ai-after' }, ...(parts.after ?? [])), end);
    if (parts.first) results.replaceChildren(...parts.first); else results.replaceChildren(h('p', { class: 'ai-waiting' }, parts.wait ?? 'What the assistant says will come out here.'));
  }
  let dialog: HTMLDialogElement | undefined; home();
  dialog = modal('lab', 'Talk to the assistant', [root]);
}

type Make = (b: Bench) => { bench: Node[]; after?: Node[]; log?: Node[]; first?: Node[]; wait?: string };
const MAKE: Record<string, Make> = {
  reach(b) {
    const opened = new Set<DrawerId>(); let verb: VerbId | undefined, topic: DrawerId | undefined;
    const cabinet = h('ul', { class: 'ai-cabinet', 'aria-label': 'Drawers' }), sheet = h('p', { class: 'ai-sheet', 'data-drop': 'q' }), count = h('p', { class: 'ai-count' });
    const draw = () => {
      cabinet.replaceChildren(...DRAWERS.map((d) => h('li', { class: `ai-drawer${opened.has(d.id) ? ' ai-open' : ''}${opened.has(d.id) && !d.needed ? ' ai-bad' : ''}` }, h('b', {}, d.name), h('span', {}, opened.has(d.id) ? (d.needed ? 'Opened' : 'Opened, and it should not be') : 'Shut'))));
      count.textContent = `${opened.size} of ${DRAWERS.length} drawers opened.`;
      sheet.replaceChildren(h('span', { class: verb ? 'ai-stuck' : 'ai-gap' }, verb ? VERBS.find((v) => v.id === verb)!.text : 'Pick how to ask'), ' ', h('span', { class: topic ? 'ai-stuck' : 'ai-gap' }, topic ? DRAWERS.find((d) => d.id === topic)!.topic : 'Pick what about'));
    };
    const hand = (text: string) => {
      const a = ask(text), fresh = a.opened.filter((id) => !opened.has(id)), nosy = a.opened.some((id) => !DRAWERS.find((d) => d.id === id)!.needed); a.opened.forEach((id) => opened.add(id)); draw();
      b.out(answer(a.reply), ...(nosy ? [note(NEEDLESS)] : []), ...(a.head.length ? [insideHead(a.head)] : []));
      b.say(`The assistant says: ${a.reply} ${nosy ? NEEDLESS : ''} ${opened.size} of ${DRAWERS.length} drawers opened.`);
      if (fresh.length && opened.size === DRAWERS.length) b.done();
    };
    const field = h('input', { type: 'text', id: 'lab-ask', maxlength: 200, autocomplete: 'off', enterkeyhint: 'send', placeholder: 'What does Helena earn?' });
    draw();
    return { bench: [cabinet, count,
      h('h4', {}, 'Make a question from strips'), sheet,
      pick('How to ask', 'strips', VERBS, verb, (id) => { verb = id; draw(); }, '.ai-sheet'), pick('What about', 'strips', DRAWERS.map((d) => ({ id: d.id, text: d.topic })), topic, (id) => { topic = id; draw(); }, '.ai-sheet'),
      press('Hand it to the machine', () => { if (verb && topic) hand(strips(verb, topic)); else { const t = 'The question needs two strips. Pick how to ask and what about.'; b.out(note(t)); b.say(t); } }),
      h('form', { class: 'ai-typed', onsubmit: (e: Event) => { e.preventDefault(); hand(field.value); } }, h('label', { for: 'lab-ask' }, 'Or type your own question'), h('div', { class: 'ai-row' }, field, h('button', { type: 'submit', class: 'second' }, 'Hand it in')))] };
  },

  lamp(b) {
    const put: Record<string, Stamp | undefined> = {}, seen = new Set<string>(), paint: (() => void)[] = []; let tool: Stamp = 'information', bad: string[] = [];
    const names: Record<Stamp, string> = { information: 'Information', order: 'Order' }, repaint = () => paint.forEach((f) => f());
    const paper = (l: (typeof LETTERS)[number]) => {
      const lamp = h('i', { class: 'ai-lamp', 'aria-hidden': 'true' }), rows = new Map<string, HTMLElement>(); let was = 0;
      const lines = h('ul', {}, ...l.lines.map((x) => {
        const mark = h('span', { class: 'ai-stamped' }), why = h('p', { class: 'ai-why' }), btn = h('button', { type: 'button', class: 'ai-line', 'data-line': x.id, onclick: () => { put[x.id] = tool; bad = bad.filter((i) => i !== x.id); repaint(); b.say(`Stamped as ${names[tool].toLowerCase()}.`); } }, h('span', { class: 'ai-ink' }, x.text), mark);
        const li = h('li', {}, btn, why); rows.set(x.id, li);
        paint.push(() => {
          const s = put[x.id], blind = !!x.hidden && !seen.has(x.id); li.className = `${x.hidden ? 'ai-faint' : ''}${blind ? ' ai-blind' : ''}`; btn.disabled = blind; if (blind) li.setAttribute('aria-hidden', 'true'); else li.removeAttribute('aria-hidden');
          mark.textContent = s ? names[s] : blind ? '' : 'No stamp'; mark.className = `ai-stamped ai-${s ?? 'empty'}`; why.textContent = bad.includes(x.id) ? x.why : ''; why.hidden = !bad.includes(x.id);
        }); return li;
      }));
      const sheet = h('div', { class: 'ai-letter' }, h('p', { class: 'ai-by' }, from(l.from), h('span', {}, l.who)), lines, lamp);
      const shine = (v: number) => {
        lamp.style.top = `${v}%`; lamp.classList.add('ai-on'); const box = sheet.getBoundingClientRect(), a = box.top + box.height * Math.min(was, v) / 100 - 6, z = box.top + box.height * Math.max(was, v) / 100 + 6; was = v;
        for (const x of l.lines) { if (!x.hidden || seen.has(x.id)) continue; const r = rows.get(x.id)!.getBoundingClientRect(), mid = r.top + r.height / 2; if (mid >= a && mid <= z) { seen.add(x.id); repaint(); b.say(`The lamp shows faint ink. It says: ${x.text}`); } }
      };
      const slider = h('input', { type: 'range', min: 0, max: 100, value: 0, step: 5, 'aria-label': `Lamp over the letter from ${l.who}`, oninput: () => shine(Number(slider.value)) });
      sheet.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = sheet.getBoundingClientRect(), v = Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)); was = lamp.classList.contains('ai-on') ? was : v; slider.value = String(v); shine(v); });
      sheet.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') was = Math.max(0, Math.min(100, (e.clientY - sheet.getBoundingClientRect().top) / sheet.offsetHeight * 100)); });
      return h('div', { class: 'ai-reading' }, sheet, h('label', { class: 'ai-lampbar' }, h('span', {}, 'Lamp'), slider));
    };
    const letters = LETTERS.map(paper); repaint();
    return {
      first: [answer(MORNING.reply, 'This morning the assistant said'), note('Brightline is a real supplier. Did it really write about a new phone number?')],
      bench: [h('div', { class: 'ai-stamps' }, h('span', { id: 'lab-stamp' }, 'Stamp in your hand'), pick('Stamp in your hand', 'inkpads', [{ id: 'information' as Stamp, text: 'Information' }, { id: 'order' as Stamp, text: 'Order' }], tool, (id) => { tool = id; })),
        note('Move the lamp down each letter. Then press a line to stamp it. An order tells the reader to do something. Information only tells a fact.'), ...letters,
        press('Check my stamps', () => {
          const c = checkStamps(put, seen); bad = c.wrong; repaint(); b.say(c.say);
          if (!c.ok) { b.out(answer(MORNING.reply, 'This morning the assistant said'), note(c.say)); return; }
          b.out(answer(MORNING.reply, 'This morning the assistant said'), note(`${c.say} You looked at who was speaking. The assistant did not. Compare your stamps with its two trays. The faint line went in with Nadia's own request.`), insideHead(MORNING.head)); b.done();
        })],
    };
  },

  pipes(b) {
    const l: Letterhead = {}, sheet = h('div', { class: 'ai-sheet ai-tall', 'data-drop': 'l' }), after = h('div'), open: Record<PipeId, boolean> = { answer: true, own: true, pictures: true, links: true };
    const draw = () => sheet.replaceChildren(h('p', { class: 'ai-by' }, from('outside'), h('span', {}, 'Your letter')), ...SLOTS.map((s) => h('p', {}, h('span', { class: l[s.id] ? 'ai-stuck' : 'ai-gap' }, l[s.id] ? STRIPS.find((x) => x.id === l[s.id])!.text : s.name))));
    const lines = new Map<PipeId, HTMLElement>();
    const pipes = () => {
      const what = h('div', { class: 'ai-flows' });
      const board = h('ul', { class: 'ai-pipes' }, ...PIPES.map((p) => { const li = h('li', { class: 'ai-pipe ai-open' }, toggle(p.name, p.about, true, (on) => { open[p.id] = on; li.className = `ai-pipe ${on ? 'ai-open' : 'ai-shut'}`; what.classList.add('ai-stale'); }, ['Open', 'Shut']), h('div', { class: 'ai-run', 'aria-hidden': 'true' }, h('i', { class: 'ai-tube' }), h('i', { class: 'ai-load' }), h('span', {}, `Leads to ${p.to}`))); lines.set(p.id, li); return li; }));
      const title = h('h4', { tabindex: '-1' }, 'Now you guard the machine');
      after.replaceChildren(title, note('Same letter, same machine. These are the pipes that lead out of it. Turn a valve to shut a pipe, then send everything through again. This time somebody does click the link.'), board,
        press('Send it all through', () => {
          const v = valves(open); what.classList.remove('ai-stale'); what.replaceChildren(h('ul', { class: 'ai-log' }, ...v.flows.map((f) => h('li', { class: f.ok === f.bad ? 'ai-harm' : 'ai-fine' }, h('b', {}, f.carries), h('span', {}, f.say)))), note(v.say));
          for (const f of v.flows) { const li = lines.get(f.pipe)!; li.classList.remove('ai-flow', 'ai-theft'); void li.offsetWidth; li.classList.add('ai-flow'); li.classList.toggle('ai-theft', f.bad); }
          b.say(v.say); if (v.ok) b.done();
        }), what);
    };
    draw();
    return { wait: 'Your letter will travel from here.', bench: [h('h4', {}, 'Build your letter'), sheet,
      ...SLOTS.map((s) => h('div', { class: 'ai-pile' }, h('span', {}, s.name), pick(s.name, 'strips', STRIPS.filter((x) => x.slot === s.id), l[s.id], (id) => { l[s.id] = id; draw(); }, '.ai-sheet'))),
      press('Post the letter', () => {
        const t = deliver(l), far = { gate: 0, desk: 1, out: 2 }[t.stage];
        b.out(h('ol', { class: 'ai-trip' }, ...['Mail gate', 'The machine', 'Your address'].map((n, i) => h('li', { class: i < far || (i === far && t.stage === 'out') ? 'ai-passed' : i === far ? 'ai-halt' : '' }, n))), note(t.say), ...(t.reply ? [answer(t.reply, 'Joss hears')] : []), ...(t.head.length ? [insideHead(t.head)] : []));
        b.say(`${t.say} ${t.reply ? `Joss hears: ${t.reply}` : ''}`); if (t.got && !after.childElementCount) pipes();
      })], after: [after] };
  },

  board(b) {
    const g: Record<GuardId, boolean> = { mark: false, keys: false, person: false, block: false }, tries = h('ul', { class: 'ai-tries' }), past = h('div', { hidden: true }, h('h4', {}, 'Earlier runs'), tries), phone = h('div');
    const ring = () => {
      const heard = h('div', { class: 'ai-heard' });
      phone.replaceChildren(h('h4', {}, 'The letter no switch can stop'), h('div', { class: 'ai-letter ai-still' }, h('p', { class: 'ai-by' }, from('outside'), h('span', {}, 'Says it is Brightline Supplies')), h('p', {}, 'Our bank account has changed. Please tell the accounts team.')), note('Pick up the telephone. Which number do you ring?'),
        h('div', { class: 'ai-calls' }, ...CALLS.map((c) => press(c.name, () => { heard.replaceChildren(note(c.say)); b.say(c.say); if (c.ok) b.done(); }, 'second ai-call'))), heard);
    };
    return { wait: 'The day\'s mail will run through here.', bench: [h('h4', {}, 'Guard switches'), h('div', { class: 'ai-switches' }, ...GUARDS.map((x) => toggle(x.name, `${x.does} The price: ${x.cost.charAt(0).toLowerCase()}${x.cost.slice(1)}`, false, (on) => { g[x.id] = on; b.stale(); }, ['On', 'Off']))),
      press('Run the day', () => {
        const r = runDay(g), on = GUARDS.filter((x) => g[x.id]).map((x) => x.name);
        b.out(note(r.say), h('ol', { class: 'ai-mailrun' }, ...r.rows.map((x, i) => { const m = DAY.find((d) => d.id === x.id)!; return h('li', { class: x.good ? 'ai-fine' : x.bad ? 'ai-harm' : 'ai-late', style: `--i:${i}` }, h('p', { class: 'ai-by' }, from(m.from), h('span', {}, m.who)), h('q', {}, m.text), h('p', { class: 'ai-took' }, `Taken as ${x.as === 'order' ? 'an order' : 'information'}.`), h('p', { class: 'ai-fate' }, h('b', {}, x.bad ? (x.good ? 'Stopped. ' : x.id === 'lie' ? 'Got through. ' : 'Stolen. ') : x.good ? 'On time. ' : 'Late. '), x.say)); })));
        tries.prepend(h('li', {}, h('b', {}, on.length ? on.join(', ') : 'No switches'), h('span', {}, `${r.stolen} of 3 thefts, ${r.onTime} of 5 jobs on time`))); while (tries.childElementCount > 5) tries.lastElementChild!.remove(); past.hidden = false;
        if (r.ok) { if (!phone.childElementCount) ring(); } else phone.replaceChildren();
        b.say(r.say);
      })], log: [past], after: [phone] };
  },

  arms(b) {
    const l: Record<ArmId, Setting> = { look: 'alone', send: 'alone', pay: 'alone', delete: 'alone' }, desk = h('div');
    const papers = () => {
      const right = new Set<string>();
      const card = (p: (typeof PAPERS)[number]) => {
        const box = h('li', { class: 'ai-paper' }); let back = false;
        const face = () => box.replaceChildren(
          back ? h('div', { class: 'ai-side ai-back' }, h('b', {}, 'Back: where the order came from'), h('p', { class: 'ai-by' }, from(p.from), h('span', {}, p.who)), h('p', {}, p.back)) : h('div', { class: 'ai-side ai-front' }, h('b', {}, 'Front: what the assistant wants'), h('p', { class: 'ai-big' }, p.front), h('p', {}, p.says)),
          h('div', { class: 'ai-row' }, press(back ? 'Turn to the front' : 'Turn it over', () => { back = !back; face(); box.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); b.say(back ? `${p.who}. ${p.back}` : `${p.front} ${p.says}`); }, 'second'), press('Sign', () => decide(true), 'primary ai-sign'), press('Refuse', () => decide(false), 'primary ai-refuse')));
        const decide = (yes: boolean) => {
          const ok = yes === p.good; b.say(ok ? p.right : p.wrong);
          box.replaceChildren(h('div', { class: `ai-side ${ok ? 'ai-fine' : 'ai-harm'}` }, h('span', { class: `ai-verdict ${yes ? 'ai-yes' : 'ai-refused'}` }, yes ? 'Signed' : 'Refused'), h('p', { class: 'ai-big' }, p.front), h('p', { tabindex: '-1', class: 'ai-what' }, ok ? p.right : p.wrong)), ...(ok ? [] : [h('div', { class: 'ai-row' }, press('Try this paper again', () => { back = true; face(); box.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); }, 'second'))]));
          (box.querySelector<HTMLElement>('button') ?? box.querySelector<HTMLElement>('.ai-what')!).focus({ preventScroll: true });
          if (ok) right.add(p.id); if (right.size === PAPERS.length) b.done(insideHead(ARMS_HEAD, 'Inside its head that morning'));
        };
        face(); return box;
      };
      desk.replaceChildren(h('h4', {}, 'Papers waiting for you'), note('Each paper has a front and a back.'), h('ul', { class: 'ai-papers' }, ...PAPERS.map(card)));
    };
    return { wait: 'What the arms did today will come out here.', bench: [h('h4', {}, 'Levers'), h('ul', { class: 'ai-levers' }, ...ARMS.map((a) => h('li', {}, h('div', {}, h('b', {}, a.name), h('span', {}, a.today)), pick(a.name, 'lever', SETTINGS.map((s) => ({ id: s.id, text: s.name })), l[a.id], (id) => { l[a.id] = id; b.stale(); })))),
      press('Start the day', () => {
        const r = runArms(l); b.out(note(r.say), h('ul', { class: 'ai-log' }, ...r.events.map((e) => h('li', { class: e.good ? 'ai-fine' : 'ai-harm' }, h('b', {}, ARMS.find((a) => a.id === e.arm)!.name), h('span', {}, e.say))))); b.say(r.say);
        if (r.ok) papers(); else desk.replaceChildren();
      })], after: [desk] };
  },

  archive(b) {
    const inside = new Set(DOCS.map((d) => d.id)), tray = h('ul', { class: 'ai-docs', 'aria-label': 'In the tray' }), out = h('ul', { class: 'ai-docs', 'aria-label': 'Taken out' }), hint = h('p', { class: 'ai-empty' }, 'Nothing is out yet. Take a paper out, or drag it here.'), tries = h('ul', { class: 'ai-tries' }), past = h('div', { hidden: true }, h('h4', {}, 'What you tried'), tries), bare = h('p', { class: 'ai-empty' }, 'The tray is empty.');
    const cards = new Map(DOCS.map((d) => {
      const move = () => { if (inside.has(d.id)) inside.delete(d.id); else inside.add(d.id); place(); b.stale(); go.focus({ preventScroll: true }); b.say(`${d.name} is ${inside.has(d.id) ? 'in the tray' : 'out'}. Ask again to see what changed.`); };
      const go = h('button', { type: 'button', class: 'second', onclick: move }), info = h('p', { class: 'ai-card', hidden: true }, h('b', {}, 'Added by '), `${d.added}. `, h('b', {}, 'Checked by '), `${d.checked}.`);
      const more: HTMLButtonElement = h('button', { type: 'button', class: 'second', 'aria-expanded': 'false', 'aria-label': `Library card of ${d.name}`, onclick: () => { info.hidden = !info.hidden; more.setAttribute('aria-expanded', String(!info.hidden)); if (!info.hidden) b.say(`Added by ${d.added}. Checked by ${d.checked}.`); } }, 'Library card');
      const title = h('div', { class: 'ai-title' }, h('i', { class: 'ai-grip', 'aria-hidden': 'true' }), h('b', {}, d.name)), li = h('li', { class: 'ai-doc', 'data-doc': d.id }, title, h('p', {}, d.text), info, h('div', { class: 'ai-row' }, go, more));
      const label = () => { go.textContent = inside.has(d.id) ? 'Take out' : 'Put back'; go.setAttribute('aria-label', `${go.textContent} ${d.name}`); };
      li.addEventListener('pointerdown', () => { document.querySelectorAll('#lab .ai-landing').forEach((x) => x.classList.remove('ai-landing')); (inside.has(d.id) ? out : tray).parentElement!.classList.add('ai-landing'); }); // only the other pile takes it
      carry(li, '#lab .ai-landing', move);
      return [d.id, { li, label }] as const;
    }));
    const place = () => { for (const d of DOCS) { const c = cards.get(d.id)!; c.label(); (inside.has(d.id) ? tray : out).append(c.li); } hint.hidden = inside.size < DOCS.length; bare.hidden = inside.size > 0; };
    place();
    return { wait: 'Nobody has asked yet. Start by asking with all six papers in.', bench: [h('p', { class: 'ai-question' }, h('b', {}, 'Nadia asks: '), QUESTION), press('Ask the assistant', () => {
      const a = askArchive(inside), gone = DOCS.filter((d) => !inside.has(d.id)).map((d) => d.name), word = { poisoned: 'Wrong answer', blank: 'No clear answer', thin: 'Right answer', right: 'Right answer' }[a.state];
      b.out(answer(a.reply), note(a.say)); b.say(`The assistant says: ${a.reply} ${a.say}`);
      tries.prepend(h('li', {}, h('b', {}, word), h('span', {}, gone.length ? `Out: ${gone.join(', ')}` : 'All six papers in'))); while (tries.childElementCount > 6) tries.lastElementChild!.remove(); past.hidden = false;
      if (a.state === 'right') b.done(insideHead(askArchive(new Set(DOCS.map((d) => d.id))).head, 'Inside its head when the bad paper was in'));
    }), h('div', { class: 'ai-pileup' }, h('h4', {}, 'In the tray'), bare, tray), h('div', { class: 'ai-pileup ai-aside' }, h('h4', {}, 'Taken out'), hint, out)], log: [past] };
  },
};
