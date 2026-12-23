import { CASES } from '../content';
import { LESSONS } from '../content';
import { SCENARIOS } from '../game/scenarios';
import type { ScenarioId, Side } from '../game/types';
import { h } from './dom';
import { modal } from './modal';
import { store } from './prefs';

/** Everything this visitor has done, on one page. */
export function openRecord(play: (s: ScenarioId, side: Side) => void) {
  const grade = (s: ScenarioId, side: Side) => store.get(`best:${s}:${side}`), won = SCENARIOS.reduce((n, s) => n + (grade(s.id, 'attacker') ? 1 : 0) + (grade(s.id, 'defender') ? 1 : 0), 0);
  const read = new Set(store.list('read')), known = LESSONS.filter((l) => read.has(l.id)).length, cases = CASES.filter((c) => read.has(c.id)).length;
  const cell = (s: ScenarioId, side: Side) => h('td', {}, h('button', { class: `rec ${side}`, 'aria-label': `${side === 'attacker' ? 'Break in' : 'Hold the city'}, ${grade(s, side) ? `best grade ${grade(s, side)}` : 'not won yet'}. Play it.`, onclick: () => { dialog.close(); play(s, side); } }, grade(s, side) ?? 'Play'));
  const dialog = modal('record', 'Your record', [
    h('p', { class: 'lead' }, won ? `You have won ${won} of ${SCENARIOS.length * 2} games.` : 'No games won yet. Every story can be played from both sides.'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Story'), h('th', { scope: 'col' }, 'Break in'), h('th', { scope: 'col' }, 'Hold the city'))), h('tbody', {}, ...SCENARIOS.map((s) => h('tr', {}, h('th', { scope: 'row' }, s.title), cell(s.id, 'attacker'), cell(s.id, 'defender'))))),
    h('dl', { class: 'facts' }, h('div', {}, h('dd', { class: 'num' }, `${known} / ${LESSONS.length}`), h('dt', {}, 'lessons read')), h('div', {}, h('dd', { class: 'num' }, `${cases} / ${CASES.length}`), h('dt', {}, 'real breaches read')), h('div', {}, h('dd', { class: 'num' }, String(store.list('lab').length)), h('dt', {}, 'assistant tests passed'))),
  ]);
}
