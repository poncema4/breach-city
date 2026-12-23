import type { Difficulty, ScenarioId, Side } from './types';

/**
 * What may be dealt, for each story, side and level. A game only draws an assignment, a situation or a surprise
 * that has kept the limits in the tests. Everything else waits, and the game is the classic one on an ordinary day.
 */
export interface Ready {
  /** The assignments that may be dealt. "all" means every one the story has. */
  tasks: 'all' | readonly string[];
  /** The situations that may be dealt. An empty list means an ordinary day. */
  days: 'all' | readonly string[];
  surprises: boolean;
}
export const CLASSIC: Ready = { tasks: ['classic'], days: [], surprises: false };
export const FULL: Ready = { tasks: 'all', days: 'all', surprises: true };

/** Every situation and surprise, with the classic assignment and these. */
const only = (...tasks: string[]): Ready => ({ ...FULL, tasks: ['classic', ...tasks] });
/** Every assignment and surprise, on these days. */
const on = (...days: string[]): Ready => ({ ...FULL, days });

export const READY: Record<ScenarioId, Record<Side, Record<Difficulty, Ready>>> = {
  invoice: {
    attacker: { guided: FULL, standard: only('payroll'), expert: CLASSIC },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'forgotten-login': {
    attacker: { guided: FULL, standard: CLASSIC, expert: CLASSIC },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'trusted-update': {
    attacker: { guided: FULL, standard: only('mail'), expert: only() },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'helpful-assistant': {
    attacker: { guided: on('analyst', 'updates', 'flu', 'customer'), standard: CLASSIC, expert: CLASSIC },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'cold-port': {
    attacker: { guided: FULL, standard: CLASSIC, expert: CLASSIC },
    defender: { guided: FULL, standard: CLASSIC, expert: FULL },
  },
  'help-desk-call': {
    attacker: { guided: FULL, standard: CLASSIC, expert: CLASSIC },
    defender: { guided: FULL, standard: CLASSIC, expert: CLASSIC },
  },
  'familiar-face': {
    attacker: { guided: FULL, standard: only('small'), expert: only('small') },
    defender: { guided: on('payday', 'analyst', 'storm', 'open-day', 'new-phones', 'flu', 'holiday'), standard: only('book'), expert: FULL },
  },
  'unlocked-window': {
    attacker: { guided: FULL, standard: FULL, expert: only('payslips') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
};
