import type { DefenseId } from '../sim/types';
import type { Difficulty, ScenarioId } from './types';

/** Every number that makes a difficulty level what it is. Tuned with the bots in bots.ts. */
export interface Tuning {
  /** Attacker play: how fast suspicion builds, and how long until the attack is certain to be found. */
  heat: number;
  attackDeadline: number;
  /** How likely tools are to notice a step: when you attack, and when you defend. */
  watch: number; detect: number;
  /** Defender play: how long investigating takes. */
  effort: number;
  /** False alarms per hour with ordinary tools. */
  noise: number;
  /** Computer defender: minutes it takes to get to the next job. */
  respond: number;
  /** Computer attacker: how much suspicion scares it. A bold one stops hiding and hurries. */
  nerves: number;
  /** Computer attacker: minutes between steps. */
  think: number;
  defendDeadline: number;
  budget: number;
}

export const TUNING: Record<Difficulty, Tuning> = {
  guided: { heat: 0.66, attackDeadline: 1080, watch: 1.1, detect: 0.6, effort: 1.2, noise: 1, respond: 34, nerves: 1, think: 20, defendDeadline: 900, budget: 11 },
  standard: { heat: 0.86, attackDeadline: 960, watch: 0.95, detect: 0.35, effort: 1.8, noise: 2.6, respond: 24, nerves: 0.55, think: 9, defendDeadline: 900, budget: 9 },
  expert: { heat: 0.88, attackDeadline: 960, watch: 0.85, detect: 0.3, effort: 2, noise: 3, respond: 16, nerves: 0.4, think: 8, defendDeadline: 780, budget: 7 },
};

/** Long routes need a slower security team to be fair, short ones a quicker team. */
export const PACE: Record<ScenarioId, Record<Difficulty, number>> = {
  invoice: { guided: 1.15, standard: 0.86, expert: 1.15 },
  'forgotten-login': { guided: 1.5, standard: 1.15, expert: 2.1 },
  'trusted-update': { guided: 1.35, standard: 1.02, expert: 1.55 },
  'helpful-assistant': { guided: 2.8, standard: 1.5, expert: 2 },
};

/**
 * The computer attacker in each story. `loud` scales how often tools notice it, `entries` is how many ways in it tries.
 * A story whose first door is easy to shut needs a more stubborn attacker behind it.
 */
export const FOE: Record<ScenarioId, Record<Difficulty, { loud: number; entries: number }>> = {
  invoice: { guided: { loud: 1, entries: 3 }, standard: { loud: 0.8, entries: 4 }, expert: { loud: 0.75, entries: 4 } },
  'forgotten-login': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.6, entries: 7 }, expert: { loud: 0.9, entries: 4 } },
  'trusted-update': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.65, entries: 6 }, expert: { loud: 1.05, entries: 4 } },
  'helpful-assistant': { guided: { loud: 1.4, entries: 3 }, standard: { loud: 0.55, entries: 5 }, expert: { loud: 0.35, entries: 6 } },
};

/** How often a hunt finds an intruder who is there. */
export const HUNT: Record<Difficulty, number> = { guided: 0.6, standard: 0.4, expert: 0.3 };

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
