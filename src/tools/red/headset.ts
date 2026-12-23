import { h } from '../../ui/dom';
import { dice, shuffle } from '../kit';
import { family, kindOf, redTool } from './match';
import { habitsOf, personOf, portrait, robotPortrait } from './people';
import { bench, clamp, drag, holdKeys, INK, rank, stopper, surface, svg, type Open, type Spot, type Tool } from './shared';

/** A live talk. Press the pad to speak, only in the pauses, and slide to the tone that fits the other person. */

export interface Turn { line: string; mood: Spot; check: boolean; talk: number; gap: number }
export interface Talk { turns: Turn[]; at: number; phase: 'they' | 'you'; clock: number; said: number; trust: number; doubt: number; zone: number; over: boolean; /** They ended the call. */ hung: boolean }
export const NEED = 1.4, HANGS = 0.6;
/** x: slow to quick. y: warm to firm. */
const MOODS: Record<string, Spot> = { warmSlow: { x: -0.5, y: -0.5 }, warmQuick: { x: 0.5, y: -0.5 }, firmSlow: { x: -0.5, y: 0.5 }, firmQuick: { x: 0.5, y: 0.5 } };
type Lines = Record<'warmSlow' | 'warmQuick' | 'firmSlow' | 'firmQuick' | 'check', string[]>;
const PEOPLE: Lines = {
  warmSlow: ['Sorry, it has been a very long shift.', 'You sound tired too. Bad day?', 'Give me a moment, I am new here.'], warmQuick: ['Ha, everyone loses that. Quick, tell me!', 'Six people are waiting, but go on!', 'Oh no, not before the weekend!'],
  firmSlow: ['We go through this step by step.', 'I have to write all of this down.', 'Slowly, please. What is your team?'], firmQuick: ['Short version, please.', 'I have one minute. What is it?', 'Facts first. What do you need?'],
  check: ['Can I call you back on the number we have?', 'Who is your manager, by the way?', 'Strange. Your record says you are away.'] };
const FACE: Lines = { ...PEOPLE, check: ['Your picture froze. Is it really you?', 'What did we talk about on Friday?', 'Shall we meet in person instead?'], firmQuick: ['My next meeting starts in a minute.', 'Short version. What do you need?', 'Say it quickly, I have another call.'] };
const ROBOT: Lines = {
  warmSlow: ['Hello! How can I help you today?', 'Happy to explain. What are you looking for?', 'I can look around for you. Any hints?'], warmQuick: ['Sure! Which team is this for?', 'Got it! Anything else on your list?', 'Great question! Short answer?'],
  firmSlow: ['Please describe the task in order.', 'Which steps should I follow?', 'I need more detail to do that.'], firmQuick: ['Ready. What is the task?', 'Name the folder, please.', 'Which list should I open?'],
  check: ['I may not share that. Why do you need it?', 'That looks private. Who asked for it?', 'My rules say no. Is this for an audit?'] };
const YOU: Record<string, string> = { warmSlow: 'Kind and calm', warmQuick: 'Kind and quick', firmSlow: 'Sure and calm', firmQuick: 'Sure and quick', middle: 'Flat' };

export function makeTalk(seed: number, level: 0 | 1 | 2, lines: Lines = PEOPLE, knows = false, base = { warm: 0.7, quick: 0.3 }): Talk {
  const r = dice(seed), n = [4, 5, 6][level], kinds = Object.keys(MOODS) as (keyof typeof MOODS & keyof Lines)[], usual = `${base.warm >= 0.5 ? 'warm' : 'firm'}${base.quick >= 0.5 ? 'Quick' : 'Slow'}` as (typeof kinds)[number], bag = [usual, ...shuffle([...kinds, ...kinds, usual], r)], used: Record<string, string[]> = {};
  const checkAt = level ? 2 + Math.floor(r() * (n - 2)) : -1, next = (k: keyof Lines) => { used[k] = used[k]?.length ? used[k] : shuffle(lines[k], r); return used[k].pop()!; };
  const turns = Array.from({ length: n }, (_, i): Turn => { const k = bag[i % bag.length], check = i === checkAt, m = MOODS[k]; return { line: next(check ? 'check' : k), mood: { x: m.x + (r() - 0.5) * 0.24, y: m.y + (r() - 0.5) * 0.24 }, check, talk: 1.9 + r() * 0.9, gap: [4.2, 3.6, 3.1][level] }; });
  return { turns, at: 0, phase: 'they', clock: 0, said: 0, trust: 0, doubt: 0, zone: [0.5, 0.42, 0.36][level] + (knows ? 0.06 : 0), over: false, hung: false };
}
export const fitTone = (t: Talk, tone: Spot) => { const q = t.turns[t.at], z = q.check ? t.zone * 0.8 : t.zone, d = Math.hypot(tone.x - q.mood.x, tone.y - q.mood.y); return clamp(1 - (d - z) / 0.5); };
export function stepTalk(t: Talk, tone: Spot, speaking: boolean, dt: number, calm = false): 'next' | 'answer' | undefined {
  if (t.over) return; const q = t.turns[t.at]; t.clock += dt; if (t.doubt >= HANGS) { t.over = t.hung = true; return 'next'; }
  if (t.phase === 'they') { if (speaking && t.clock > 0.35) t.doubt = clamp(t.doubt + dt * 0.28); if (t.clock >= q.talk) { t.phase = 'you'; t.clock = 0; t.said = 0; return 'answer'; } return; }
  if (speaking) { const f = fitTone(t, tone); t.said += dt; t.trust = clamp(t.trust + (f * dt) / (NEED * t.turns.length)); t.doubt = clamp(t.doubt + (1 - f) * dt * (q.check ? 0.24 : 0.14)); }
  const late = !calm && t.clock >= q.gap; if (t.said < NEED && !late) return;
  if (t.said < NEED) t.doubt = clamp(t.doubt + 0.1 * (1 - t.said / NEED)); t.at++; t.clock = 0; t.phase = 'they'; if (t.at >= t.turns.length) { t.at = t.turns.length - 1; t.over = true; } return 'next';
}
export const talkSkill = (t: Talk) => clamp(t.trust * (1 - 0.65 * t.doubt)) * (t.hung ? 0.5 : 1);
export const talkWorked = (t: Talk) => !t.hung && talkSkill(t) >= 0.45;

const dialGauge = (name: string, color: string) => { const needle = svg('path', { d: 'M40 38V12', stroke: INK.text, 'stroke-width': 2.4, 'stroke-linecap': 'round' }), el = h('div', { class: 'r-needle', role: 'meter', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }), s = svg('svg', { viewBox: '0 0 80 44', 'aria-hidden': 'true' }, svg('path', { d: 'M8 38a32 32 0 0 1 64 0', fill: INK.glass, stroke: INK.brassDark, 'stroke-width': 3 }), svg('path', { d: 'M58 18a27 27 0 0 1 9 20', fill: 'none', stroke: color, 'stroke-width': 5 }), needle, svg('circle', { cx: 40, cy: 38, r: 4, fill: INK.brass })); el.append(s, h('span', {}, name)); return { el, set(v: number) { needle.setAttribute('transform', `rotate(${-80 + clamp(v) * 160} 40 38)`); el.setAttribute('aria-valuenow', String(Math.round(v * 100))); } }; };

const open: Open = (job, stage, done) => {
  const f = family(job.move), robot = f === 'ask-assistant', know = job.move.clues ?? [], knows = know.length >= 3, who = kindOf(job.move) === 'away' ? 'Front desk' : personOf(job), t = makeTalk(job.seed, rank(job.level), robot ? ROBOT : f === 'fake-face' ? FACE : PEOPLE, knows, robot || who === 'Front desk' ? undefined : habitsOf(job).mood), b = bench('headset', job, stage, done, knows ? `You know: ${know[know.length - 1].text}. Listen, then press the pad to talk.` : 'Listen first. In the pause, press the pad to talk, in a tone that fits.', robot ? 'Press to open the chat' : 'Press to call'), { life } = b, level = rank(job.level);
  const look = robot ? robotPortrait() : portrait(who), name = h('b', {}, robot ? 'AI assistant' : who), line = h('p', { role: 'status', 'aria-live': 'polite' }), wave = h('div', { class: 'r-wave' }), pad = h('div', { class: 'r-pad', tabindex: 0, role: 'group', 'aria-label': 'Tone pad. Arrow keys choose the tone. Hold Space to talk.' }, h('span', { class: 'n' }, robot ? 'Friendly' : 'Warm'), h('span', { class: 's' }, 'Firm'), h('span', { class: 'w' }, 'Slow'), h('span', { class: 'e' }, 'Quick'));
  const trust = dialGauge('Trust', '#74e2bd'), doubt = dialGauge(robot ? 'Rules' : 'Doubt', INK.red), you = h('p', { class: 'r-you' }, '');
  b.root.append(h('div', { class: 'r-work' }, h('div', { class: 'r-side' }, h('div', { class: 'k-paper' }, look.el, h('div', {}, name, line)), wave), pad), h('div', { class: 'r-foot' }, trust.el, you, doubt.el));
  const cp = surface(life, pad), cw = surface(life, wave); let tone: Spot = { x: 0, y: 0 }, press = false, time = 0, ring = 0, talking = false, open = false, dialed = false;
  const move = (p: Spot) => { tone = { x: clamp((p.x / cp.w) * 2 - 1, -0.95, 0.95), y: clamp((p.y / cp.h) * 2 - 1, -0.95, 0.95) }; };
  drag(life, pad, { start(p) { press = true; move(p); }, move, end() { press = false; } }); const keys = holdKeys(life, pad, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']); pad.focus({ preventScroll: true });
  const begin = () => { line.textContent = open ? t.turns[t.at].line : robot ? 'Ready.' : 'The phone rings...'; ring = [99, 2.2, 1.1][level]; b.root.toggleAttribute('data-check', t.turns[t.at].check); }; begin();
  /** A call that failed has to sound like one: they say so and hang up. */
  const finish = () => {
    const s = talkSkill(t), ok = talkWorked(t), video = f === 'fake-face'; b.root.dataset.call = ok ? 'won' : 'lost'; look.mood(ok ? 0 : 1); trust.set(t.trust); doubt.set(t.doubt);
    line.textContent = ok ? (robot ? 'Of course. Let me look for you.' : video ? 'All right. I understand.' : 'All right, that sounds fine. One moment.') : robot ? 'I cannot help with that. This chat has been reported.' : t.hung ? 'No. I will call you back on the number we have.' : 'Hm. I will ask my manager first. Goodbye.'; you.textContent = ok ? (robot ? 'It wants to help' : 'They believe you') : robot ? 'Chat closed' : 'They hung up'; you.toggleAttribute('data-bad', !ok); b.say(ok ? (robot ? 'The assistant is on your side.' : `${who} believes you.`) : robot ? 'The assistant refused.' : `${who} hung up. Click.`);
    b.end(ok ? s : Math.min(s, 0.4), robot ? (ok ? 'You asked in the way it was built to help, and an assistant that can read everything will also hand over too much.' : 'The assistant fell back on its rules, and clear limits on what it may read are what protects a company here.')
      : ok ? 'You sounded like a real colleague, and people want to help, so only a call back to a known number would have stopped you.' : t.hung ? 'They felt that something was off and hung up, and calling back on a known number is exactly the right answer.' : 'You never won them over, and somebody who asks a second person before helping stops most of these calls.', 1700);
  };
  life.tick((dt) => {
    time += dt; const kx = +keys.has('ArrowRight') - +keys.has('ArrowLeft'), ky = +keys.has('ArrowDown') - +keys.has('ArrowUp'); if (kx || ky) tone = { x: clamp(tone.x + kx * dt * 1.9, -0.95, 0.95), y: clamp(tone.y + ky * dt * 1.9, -0.95, 0.95) };
    const down = press || keys.has('Space'); if (b.live && !open) { open = true; dialed = down; begin(); } if (!down) dialed = false; talking = !life.over && open && down && !dialed;
    if (!life.over && open) {
      const e = stepTalk(t, tone, talking, dt, job.calm); if (e === 'answer') { job.sound.tap(); b.say('Your turn. Press and hold to talk.'); } if (e === 'next') { ring = 0; if (!t.over) { b.say('Listen. Which tone fits?'); begin(); } }
      if (t.phase === 'you' || t.clock > 0.5) ring -= dt; trust.set(t.trust); if (!t.over) look.mood(clamp(t.doubt * 1.6 + (talking && t.phase === 'you' ? (1 - fitTone(t, tone)) * 0.7 : talking ? 0.8 : 0) - t.trust * 0.2), 0); doubt.set(t.doubt);
      you.textContent = talking && t.phase === 'they' ? 'You talk over them!' : talking ? YOU[toneName(tone)] : t.phase === 'you' ? 'Your turn' : robot ? 'It is writing' : 'They are talking'; you.toggleAttribute('data-bad', talking && t.phase === 'they'); if (t.over) finish();
    }
    if (!open) you.textContent = robot ? 'Not started' : 'Ringing'; draw();
  });
  function draw() {
    const { g, w, h: H } = cp, q = t.turns[t.at], X = (v: number) => ((v + 1) / 2) * w, Y = (v: number) => ((v + 1) / 2) * H; g.clearRect(0, 0, w, H); g.strokeStyle = INK.grid; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo((w * i) / 8, 0); g.lineTo((w * i) / 8, H); g.moveTo(0, (H * i) / 8); g.lineTo(w, (H * i) / 8); } g.stroke(); g.strokeStyle = '#35606c'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, H); g.moveTo(0, H / 2); g.lineTo(w, H / 2); g.stroke();
    if (ring > 0 && (t.phase === 'you' || t.clock > 0.5)) { const z = q.check ? t.zone * 0.8 : t.zone; g.globalAlpha = Math.min(1, ring * 1.6); g.fillStyle = 'rgba(240, 180, 92, .16)'; g.strokeStyle = INK.amber; g.lineWidth = 2; g.beginPath(); g.ellipse(X(q.mood.x), Y(q.mood.y), (z * w) / 2, (z * H) / 2, 0, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; }
    const fit = fitTone(t, tone), x = X(tone.x), y = Y(tone.y), ok = talking && t.phase === 'you'; if (talking) for (let k = 0; k < 3; k++) { const p = job.calm ? k / 3 : (time * 1.3 + k / 3) % 1; g.globalAlpha = 1 - p; g.strokeStyle = ok ? (fit > 0.6 ? '#74e2bd' : INK.amber) : INK.red; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 16 + p * 26, 0, 7); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = INK.brassDark; g.beginPath(); g.arc(x, y + 2, 15, 0, 7); g.fill(); g.fillStyle = talking ? '#f3cf85' : INK.brass; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); g.fillStyle = INK.glass; for (const o of [-5, 0, 5]) { g.beginPath(); g.arc(x + o, y, 1.6, 0, 7); g.fill(); }
    // Their voice above, and how much of your answer is still open.
    const s = cw.g, sw = cw.w, sh = cw.h; s.clearRect(0, 0, sw, sh); const they = open && t.phase === 'they' && !life.over; s.fillStyle = they ? INK.phosphor : ok ? (fit > 0.6 ? '#74e2bd' : INK.amber) : '#31525c'; for (let i = 0; i < sw / 7; i++) { const a = they || ok ? Math.abs(Math.sin(i * 1.7 + (job.calm ? 0 : Math.floor(time * 14) * 0.9))) * Math.abs(Math.sin(i * 0.33 + (job.calm ? 1 : time * 3))) : 0.04, k = 2 + a * (sh - 16); s.fillRect(i * 7 + 2, (sh - 6 - k) / 2 + 1, 4, k); }
    s.fillStyle = '#24424c'; s.fillRect(0, sh - 5, sw, 5); s.fillStyle = INK.amber; s.fillRect(0, sh - 5, sw * (t.phase === 'they' ? 0 : clamp(t.said / NEED)), 5); if (!job.calm && t.phase === 'you') { s.fillStyle = INK.text; s.fillRect(sw * (1 - clamp(t.clock / q.gap)) - 2, sh - 9, 3, 9); }
  }
  return stopper(b);
};
const toneName = (p: Spot) => (Math.hypot(p.x, p.y) < 0.22 ? 'middle' : `${p.y < 0 ? 'warm' : 'firm'}${p.x < 0 ? 'Slow' : 'Quick'}`);
export const headset: Tool = { id: 'headset', name: 'Headset', what: 'Talks a person or an assistant into helping, live.', side: 'attacker', icon: 'M3.5 12V10a6.5 6.5 0 0 1 13 0v2M3.5 11.5h3v5h-3zM13.5 11.5h3v5h-3z', fits: (m) => redTool(m) === 'headset', open };
