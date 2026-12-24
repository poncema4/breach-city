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
/** Tasks that good luck can finish in six moves are not dealt on expert. The other tasks of the story take twice as long. */
const only = (...tasks: string[]): Ready => ({ ...FULL, tasks: ['classic', ...tasks] });
/** Every assignment and surprise, on these days. */
const on = (...days: string[]): Ready => ({ ...FULL, days });

// Two assignments for attackers, "guest" and "number", are so short that a careless player is through before the bar is full.
// They are dealt on guided only.
export const READY: Record<ScenarioId, Record<Side, Record<Difficulty, Ready>>> = {
  invoice: {
    attacker: { guided: FULL, standard: FULL, expert: only('backups') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'forgotten-login': {
    attacker: { guided: FULL, standard: FULL, expert: FULL },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'trusted-update': {
    attacker: { guided: FULL, standard: FULL, expert: only('stay') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'helpful-assistant': {
    attacker: { guided: on('analyst', 'updates', 'flu', 'customer'), standard: only('history'), expert: only('history') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'cold-port': {
    attacker: { guided: FULL, standard: FULL, expert: FULL },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'help-desk-call': {
    attacker: { guided: FULL, standard: FULL, expert: only('lights') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
  'familiar-face': {
    attacker: { guided: FULL, standard: only('small'), expert: only('small') },
    defender: { guided: on('payday', 'analyst', 'storm', 'open-day', 'new-phones', 'flu', 'holiday'), standard: only('book'), expert: FULL },
  },
  'unlocked-window': {
    attacker: { guided: FULL, standard: only('payslips'), expert: only('payslips') },
    defender: { guided: FULL, standard: FULL, expert: FULL },
  },
};
