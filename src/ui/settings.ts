import { h } from './dom';
import { modal } from './modal';
import { prefs, store } from './prefs';
import { sound } from './sound';

const slider = (name: string, value: number, change: (v: number) => void) => { const out = h('span', { class: 'num' }, `${Math.round(value * 100)}`); return h('label', { class: 'set' }, h('b', {}, name), h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(value * 100), oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value) / 100; out.textContent = `${Math.round(v * 100)}`; change(v); } }), out); };

export function openSettings(changed: () => void) {
  const detail = prefs.detail, calm = prefs.calm; let next: typeof detail = detail, still = calm;
  const apply = h('button', { class: 'primary', hidden: true, onclick: () => { prefs.detail = next; prefs.calm = still; location.reload(); } }, 'Load the city again with this'), note = h('p', { class: 'quiet', hidden: true }, 'A game you have started will be waiting for you.');
  const check = () => { const off = next === detail && still === calm; apply.hidden = off; note.hidden = off; };
  const on = h('button', { class: 'second', 'aria-pressed': String(sound.on), onclick: () => { sound.toggle(); on.setAttribute('aria-pressed', String(sound.on)); on.textContent = sound.on ? 'Sound is on' : 'Sound is off'; changed(); } }, sound.on ? 'Sound is on' : 'Sound is off');
  const choices = h('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Picture detail' });
  const paint = () => choices.replaceChildren(...([['', 'Automatic', 'Fits your device'], ['low', 'Light', 'Old or slow devices'], ['medium', 'Medium', 'Most laptops'], ['high', 'High', 'Strong graphics card']] as const).map(([id, name, what]) => h('button', { role: 'radio', 'aria-checked': String(id === next), onclick: () => { next = id; paint(); check(); choices.querySelector<HTMLElement>('[aria-checked=true]')?.focus(); } }, h('b', {}, name), h('span', {}, what))));
  paint();
  let sure = false; const wipe = h('button', { class: 'second', onclick: () => { if (!sure) { sure = true; wipe.textContent = 'Yes, forget everything'; return; } for (const k of ['read', 'quiz', 'lab', 'toured']) store.set(k, null); try { Object.keys(localStorage).filter((k) => k.startsWith('breach:best:') || k.startsWith('breach:task:')).forEach((k) => localStorage.removeItem(k)); } catch { /* private window */ } try { localStorage.removeItem('breach:game2'); localStorage.removeItem('breach:games'); } catch { /* storage is blocked */ } wipe.textContent = 'Done'; wipe.setAttribute('disabled', ''); changed(); } }, 'Forget my grades and progress');
  modal('settings', 'Settings', [
    h('section', {}, h('h3', {}, 'Sound'), on, slider('Music', prefs.music, (v) => { prefs.music = v; sound.mix(); }), slider('Effects', prefs.effects, (v) => { prefs.effects = v; sound.mix(); sound.tap(); })),
    h('section', {}, h('h3', {}, 'Picture detail'), choices, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: still, onchange: (e: Event) => { still = (e.target as HTMLInputElement).checked; check(); } }), h('span', {}, h('b', {}, 'Calmer motion'), ' The camera moves less and the rooms hold still.')), apply, note),
    h('section', {}, h('h3', {}, 'Your progress'), h('p', {}, 'Grades and progress are stored only in this browser. Nothing about you is sent anywhere.'), wipe),
    h('section', {}, h('h3', {}, 'Credits'), h('p', {}, 'Built by ', h('a', { href: 'https://poncema4.vercel.app', target: '_blank', rel: 'noopener noreferrer' }, 'Marco Ponce'), ' with Claude. Music by Kevin MacLeod (incompetech.com), used under the Creative Commons Attribution 4.0 license. ', h('a', { href: '/music/CREDITS.txt', target: '_blank', rel: 'noopener noreferrer' }, 'All music credits'), ', ', h('a', { href: '/licenses.txt', target: '_blank', rel: 'noopener noreferrer' }, 'licenses'), '. ', h('a', { href: 'https://github.com/poncema4/breach-city', target: '_blank', rel: 'noopener noreferrer' }, 'Source code'), '.')),
  ]);
}
