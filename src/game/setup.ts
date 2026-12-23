import type { DefenseId } from '../sim/types';
import type { Difficulty, ScenarioId } from './types';

/** Every number that makes a difficulty level what it is. Tuned with the bots in bots.ts. */
export interface Tuning {
  /** Attacker play: how fast suspicion builds, and how long until the attack is certain to be found. */
  heat: number;
  attackDeadline: number;
  /** How likely tools are to notice an attack step. */
  detect: number;
  /** False alarms per hour with ordinary tools. */
  noise: number;
  /** Computer defender: minutes it takes to get to the next job. */
  respond: number;
  /** Computer attacker: minutes between steps, and how many ways in it will try. */
  think: number;
  entries: number;
  defendDeadline: number;
  budget: number;
}

export const TUNING: Record<Difficulty, Tuning> = {
  guided: { heat: 0.72, attackDeadline: 1080, detect: 1.1, noise: 0.7, respond: 34, think: 24, entries: 2, defendDeadline: 900, budget: 11 },
  standard: { heat: 1, attackDeadline: 900, detect: 1, noise: 1.3, respond: 20, think: 14, entries: 3, defendDeadline: 840, budget: 9 },
  expert: { heat: 1.15, attackDeadline: 780, detect: 0.9, noise: 2, respond: 12, think: 9, entries: 4, defendDeadline: 780, budget: 7 },
};

/** What the company has switched on when you attack it. One set is picked by the seed. Each leaves at least two ways through. */
export const COMPANY_DEFENSES: Record<ScenarioId, Record<Difficulty, DefenseId[][]>> = {
  invoice: {
    guided: [['email-filtering'], ['immutable-backups'], ['patching']],
    standard: [['edr', 'patching'], ['mfa', 'logging'], ['segmentation', 'immutable-backups'], ['least-privilege', 'email-filtering']],
    expert: [['segmentation', 'mfa', 'logging'], ['least-privilege', 'edr', 'immutable-backups'], ['mfa', 'edr', 'email-filtering']],
  },
  'forgotten-login': {
    guided: [['immutable-backups'], ['patching'], ['email-filtering']],
    standard: [['edr', 'least-privilege'], ['segmentation', 'patching'], ['logging', 'immutable-backups']],
    expert: [['edr', 'least-privilege', 'logging'], ['segmentation', 'patching', 'edr'], ['logging', 'edr', 'email-filtering']],
  },
  'trusted-update': {
    guided: [['email-filtering'], ['immutable-backups'], ['patching']],
    standard: [['edr', 'segmentation'], ['least-privilege', 'logging'], ['mfa', 'patching']],
    expert: [['vendor-risk', 'edr', 'logging'], ['least-privilege', 'edr', 'patching'], ['segmentation', 'mfa', 'logging']],
  },
  'helpful-assistant': {
    guided: [['patching'], ['edr'], ['immutable-backups']],
    standard: [['logging', 'mfa'], ['patching', 'edr'], ['ai-guardrails', 'segmentation']],
    expert: [['ai-guardrails', 'logging', 'edr'], ['patching', 'logging', 'edr'], ['ai-guardrails', 'mfa', 'logging']],
  },
};
