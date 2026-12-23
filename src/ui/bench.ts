import type { Tool, ToolJob, ToolResult } from '../tools/types';
import { h, icon } from './dom';
import { sound } from './sound';
import './bench.css';

export const glyph = (d: string) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.classList.add('icon', 'line'); p.setAttribute('d', d); s.append(p); return s; };

const WORD = (s: number) => (s >= 0.8 ? 'Clean work' : s >= 0.45 ? 'Good enough' : 'Clumsy');

/** The workbench: opens a tool on a job, shows how it went, and hands the result back. */
export function openBench(tool: Tool, job: ToolJob, finish: (r: ToolResult | null) => void): { close(): void } {
  const back = document.activeElement as HTMLElement | null, stage = h('div', { class: 'stage' }), foot = h('footer'); let work: { stop(): void } | undefined, over = false, answer: ToolResult | null = null;
  const quick = h('button', { class: 'second', onclick: () => end({ skill: 0.5, note: '' }) }, 'Do it the quick way');
  const dialog = h('dialog', { id: 'bench', 'data-side': job.side, 'aria-label': `${tool.name}, ${job.move.label}` },
    h('header', {}, h('span', { class: 'badge' }, glyph(tool.icon)), h('div', {}, h('h2', { tabindex: '-1' }, tool.name), h('p', {}, job.move.label)), h('button', { class: 'plain', 'aria-label': 'Put the tool away', onclick: () => dialog.close() }, icon('close'))), stage, foot);
  foot.append(quick, h('span', {}, 'An ordinary result, no hands needed.'));
  const stop = () => { try { work?.stop(); } catch (e) { console.error(e); } work = undefined; };
  const end = (r: ToolResult) => { answer = r; dialog.close(); };
  const done = (r: ToolResult) => {
    if (over) return; over = true; stop(); const skill = Math.max(0, Math.min(1, Number.isFinite(r.skill) ? r.skill : 0.5)), final = { skill, note: r.note }; answer = final; // finished work counts, however the window is closed
    if (skill >= 0.45) sound.blocked(); else sound.tap();
    const go = h('button', { class: 'primary', onclick: () => end(final) }, 'See what happens');
    foot.replaceChildren(h('div', { class: 'score', 'data-good': skill >= 0.45, role: 'status' }, h('b', {}, WORD(skill)), h('p', {}, r.note)), go); go.focus();
  };
  dialog.addEventListener('close', () => { over = true; stop(); dialog.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); finish(answer); });
  document.querySelector('#app')!.append(dialog); dialog.showModal(); dialog.querySelector('h2')!.focus();
  try { work = tool.open(job, stage, done); } catch (e) { console.error(e); end({ skill: 0.5, note: '' }); } // a tool that fails must never cost anyone their game
  return { close: () => { if (dialog.open) dialog.close(); } };
}
