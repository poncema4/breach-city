import '@fontsource-variable/overpass';
import '@fontsource-variable/overpass-mono';
import './style.css';
import { Playback, hostIndex, type CityView } from './city/playback';
import { createCity } from './city/scene';
import { simulate } from './sim/engine';
import type { DefenseId, HostStatus } from './sim/types';
import { COMPANY, DEFENSES, HOSTS } from './sim/world';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>('#city'), story = $('#story'), hostCard = $('#host'), labels = $('#labels');
const params = new URLSearchParams(location.search), capture = params.has('capture');

$('#company').textContent = `${COMPANY}: ${HOSTS.length} buildings, ${HOSTS.length} computers`;
const icon = { play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5v15l12-7.5z"/></svg>', pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4.5v14H4zM11.5 3H16v14h-4.5z"/></svg>' };

$('#defenses').innerHTML = `<button id="more" aria-expanded="false" aria-controls="panel">Defenses</button><div class="body" id="panel"><h2>Defenses</h2><p>Switch some on, then attack again.</p><ul>${
  DEFENSES.map((d) => `<li><label title="${d.what}">${d.name}<input type="checkbox" value="${d.id}"><span class="track"></span></label></li>`).join('')
}</ul><button id="launch">Launch the attack</button></div>`;
$('#transport').innerHTML = `<button id="play" aria-label="Play">${icon.play}</button><div id="clock" class="num"><b>0h 00m</b><span>since the email</span></div>
  <div id="rail"><div class="bar"><i></i></div><div id="ticks"></div><input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Move through the attack"></div>
  <button id="follow" aria-pressed="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 6.5h9v7H2zM11 9l6-3v8l-6-3"/></svg>Follow the attack</button>`;

const city = await createCity(canvas);
let play = new Playback(simulate([])), t = 0, running = false, view: CityView = play.at(0), shown = '', selected = -1;
const active = () => [...document.querySelectorAll<HTMLInputElement>('#defenses input:checked')].map((i) => i.value as DefenseId);

function load() {
  play = new Playback(simulate(active())); city.load(play); t = 0; running = false; shown = '';
  $('#ticks').innerHTML = play.beats.map((b) => `<i class="tick" data-o="${b.event.outcome}" style="left:${((b.start / play.length) * 100).toFixed(2)}%"></i>`).join('');
}
function launch() { load(); running = true; city.follow = true; $('#panel').classList.remove('open'); $('#more').setAttribute('aria-expanded', 'false'); }

$('#launch').onclick = launch;
$('#more').onclick = () => { const open = $('#panel').classList.toggle('open'); $('#more').setAttribute('aria-expanded', String(open)); };
$('#defenses').addEventListener('change', load);
$('#play').onclick = () => { if (t >= play.length) t = 0; running = !running; };
$('#follow').onclick = () => { city.follow = !city.follow; };
$<HTMLInputElement>('#scrub').oninput = (e) => { t = (Number((e.target as HTMLInputElement).value) / 1000) * play.length; running = false; };
addEventListener('keydown', (e) => { if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); $('#play').click(); } });
addEventListener('resize', () => city.resize());

let down = [0, 0];
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') return; const i = city.pick(e.clientX, e.clientY); city.setHover(i); hovered = i; canvas.classList.toggle('pointing', i >= 0); });
canvas.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { selected = city.pick(e.clientX, e.clientY); city.setSelected(selected); } });
let hovered = -1;

const stateOf = (i: number): HostStatus => { const h = view.hosts[i]; return h.dark > 0.5 ? 'encrypted' : h.isolated > 0.5 ? 'isolated' : h.damaged > 0.5 ? 'damaged' : h.infected > 0.5 ? 'compromised' : 'healthy'; };
const STATE_TEXT: Record<HostStatus, string> = { healthy: 'Working normally', compromised: 'The attacker is inside', encrypted: 'Encrypted, not working', damaged: 'One shared folder is encrypted', isolated: 'Cut off the network by the security team' };

function drawStory() {
  const b = play.beats[view.beat], over = t >= play.length - 1.2, key = over ? 'over' : String(view.beat);
  if (key === shown) return; shown = key;
  if (over) {
    const f = Object.values(play.result.final), lost = f.filter((s) => s === 'encrypted').length, up = f.filter((s) => s === 'healthy').length;
    const verdict = lost > 20 ? (play.result.recoverable ? 'The city went dark, but it can come back' : 'The whole company is down') : lost ? 'The city held' : 'Stopped before any damage';
    story.dataset.outcome = lost > 20 ? 'success' : 'blocked';
    story.innerHTML = `<h2>${verdict}</h2><div class="score"><div><b class="num">${lost}</b><span>computers encrypted</span></div><div><b class="num">${up}</b><span>still working</span></div><div><b>${play.result.recoverable ? 'Safe' : 'Gone'}</b><span>backups</span></div></div><p>${lost > 20 ? 'It started with one laptop. Switch on a defense and try again.' : 'Try other defenses to see how the story changes.'}</p>`;
  } else if (!b) {
    story.dataset.outcome = 'info';
    story.innerHTML = '<h2>A normal evening</h2><p>Every building is a computer. Every car is network traffic. Each island is a separate part of the network, and the bridges are the only way across.</p>';
  } else {
    const e = b.event, by = DEFENSES.find((d) => d.id === e.by);
    story.dataset.outcome = e.outcome;
    story.innerHTML = `<h2>${e.title}</h2><p>${e.detail}</p>${by || e.technique ? `<p class="who">${by ? `<b>${by.name}</b>${e.technique ? '<br>' : ''}` : ''}${e.technique ? `MITRE ATT&amp;CK ${e.technique.id}, ${e.technique.name}` : ''}</p>` : ''}`;
  }
}

const NAMED = ['dc', 'files', 'erp-app', 'erp-db', 'backup', 'jump', 'soc', 'mail', 'vpn', 'website', 'proxy', 'fin-03'];
const tags = HOSTS.map((h) => { const el = document.createElement('div'); el.className = 'label'; el.textContent = h.name; labels.append(el); return { el, w: 0, h: 0 }; });
function drawLabels() {
  const e = play.beats[view.beat]?.event, order = [...new Set([hovered, selected, e?.to && e.to !== 'internet' ? hostIndex(e.to) : -1, e?.from && e.from !== 'internet' ? hostIndex(e.from) : -1, ...NAMED.map(hostIndex)])].filter((i) => i >= 0);
  const taken = ['#brand', '#story', '#defenses', '#host', '#transport'].map((s) => $(s).getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - 8, r.top - 8, r.right + 8, r.bottom + 8]);
  const small = innerWidth < 900, on = new Set<number>();
  for (const i of small ? order.slice(0, 4) : order) {
    const p = city.project(i), g = tags[i]; if (!p) continue;
    if (!g.w) { g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; }
    const x = Math.round(p.x - g.w / 2), y = Math.round(p.y - g.h - 14), box = [x - 5, y - 5, x + g.w + 5, y + g.h + 17];
    if (x < 4 || y < 4 || x + g.w > innerWidth - 4 || taken.some((r) => box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1])) continue;
    taken.push(box); on.add(i); g.el.style.transform = `translate(${x}px, ${y}px)`;
    const s = stateOf(i); g.el.dataset.s = view.hosts[i].shield > 0.3 ? 'safe' : s === 'damaged' ? 'compromised' : s;
  }
  tags.forEach((g, i) => g.el.classList.toggle('on', on.has(i)));
}

let card = '';
function drawChrome() {
  const m = Math.round(view.minutes); $('#clock b').textContent = `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
  $('#rail .bar i').style.transform = `scaleX(${t / play.length})`;
  const s = $<HTMLInputElement>('#scrub'); if (document.activeElement !== s || running) s.value = String(Math.round((t / play.length) * 1000));
  const p = $('#play'), mode = running ? 'Pause' : 'Play'; if (p.getAttribute('aria-label') !== mode) { p.setAttribute('aria-label', mode); p.innerHTML = running ? icon.pause : icon.play; }
  $('#follow').setAttribute('aria-pressed', String(city.follow));
  const i = selected, key = i < 0 ? '' : `${i}${stateOf(i)}`;
  if (key !== card) { card = key; hostCard.hidden = i < 0; if (i >= 0) { const h = HOSTS[i]; hostCard.innerHTML = `<h3>${h.name}</h3><p>${h.about}. ${h.segment === 'office' ? `${h.dept} department.` : ''}</p><p class="state">${STATE_TEXT[stateOf(i)]}</p>`; } }
}

function step(dt: number) {
  if (running) { t = Math.min(play.length, t + dt); if (t >= play.length) running = false; }
  view = play.at(t); city.frame(view, dt); drawStory(); drawChrome(); drawLabels();
}

load();
Object.assign(window, { __breach: { step, launch, seek: (s: number) => { t = s; }, length: () => play.length, beats: () => play.beats.map((b) => ({ start: b.start, title: b.event.title })), defend: (ids: DefenseId[]) => { document.querySelectorAll<HTMLInputElement>('#defenses input').forEach((i) => { i.checked = ids.includes(i.value as DefenseId); }); load(); } } });
if (capture) { await document.fonts.ready; step(0.001); document.documentElement.dataset.ready = '1'; }
else { let last = performance.now(); const loop = (now: number) => { step(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
