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

/** How easily people get nervous in each story when a beginner plays, so that a normal win is felt on the meter. */
export const NERVOUS: Record<ScenarioId, number> = { invoice: 0.5, 'forgotten-login': 0.5, 'trusted-update': 0.55, 'helpful-assistant': 1.9, 'cold-port': 0.95, 'help-desk-call': 1, 'familiar-face': 1.1, 'unlocked-window': 1 };

/** Long routes need a slower security team to be fair, short ones a quicker team. */
export const PACE: Record<ScenarioId, Record<Difficulty, number>> = {
  invoice: { guided: 1.15, standard: 0.86, expert: 1.15 },
  'forgotten-login': { guided: 1.5, standard: 1.15, expert: 2.1 },
  'trusted-update': { guided: 1.35, standard: 1.02, expert: 1.55 },
  'helpful-assistant': { guided: 2.8, standard: 1.5, expert: 2 },
  'cold-port': { guided: 1.6, standard: 1.1, expert: 1.2 },
  'help-desk-call': { guided: 1.6, standard: 1.15, expert: 2.8 },
  'familiar-face': { guided: 3.2, standard: 2.5, expert: 4 },
  'unlocked-window': { guided: 3.8, standard: 1.6, expert: 1.7 },
};

/**
 * The computer attacker in each story. `loud` scales how often tools notice it, `entries` is how many ways in it tries.
 * `haste` shortens its steps, `charm` makes people believe it more often. A story whose first door is easy to shut needs a more stubborn attacker behind it.
 */
export const FOE: Record<ScenarioId, Record<Difficulty, { loud: number; entries: number; haste?: number; charm?: number }>> = {
  invoice: { guided: { loud: 1, entries: 3 }, standard: { loud: 0.8, entries: 4 }, expert: { loud: 1.05, entries: 4 } },
  'forgotten-login': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.6, entries: 7 }, expert: { loud: 1.8, entries: 4 } },
  'trusted-update': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.78, entries: 6 }, expert: { loud: 1.35, entries: 4 } },
  'helpful-assistant': { guided: { loud: 1.4, entries: 3 }, standard: { loud: 1.15, entries: 5 }, expert: { loud: 0.75, entries: 5 } },
  'cold-port': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 1, entries: 6 }, expert: { loud: 1.1, entries: 8 } },
  'help-desk-call': { guided: { loud: 0.9, entries: 4 }, standard: { loud: 0.12, entries: 10, haste: 0.5 }, expert: { loud: 0.05, entries: 10, haste: 0.4 } },
  'familiar-face': { guided: { loud: 0.9, entries: 5, haste: 0.7 }, standard: { loud: 0.45, entries: 7, haste: 0.75 }, expert: { loud: 0.2, entries: 9, haste: 0.5, charm: 0.15 } },
  'unlocked-window': { guided: { loud: 0.9, entries: 4 }, standard: { loud: 0.3, entries: 7, haste: 0.5, charm: 0.1 }, expert: { loud: 0.2, entries: 7, haste: 0.45, charm: 0.15 } },
};

type Game = { scenario: { id: ScenarioId }; difficulty: Difficulty };
export const foeOf = (s: Game) => FOE[s.scenario.id][s.difficulty];
export const paceOf = (s: Game): number => PACE[s.scenario.id][s.difficulty];

/** When a hole becomes public, and when a fix exists, in minutes. */
export const WINDOW: Record<Difficulty, { notice: number; fix: number }> = { guided: { notice: 130, fix: 300 }, standard: { notice: 110, fix: 300 }, expert: { notice: 120, fix: 330 } };

/** How often a hunt finds an intruder who is there. */
export const HUNT: Record<Difficulty, number> = { guided: 0.6, standard: 0.4, expert: 0.3 };

/** What the company has switched on when you attack it. One set is picked by the seed. Each leaves at least two ways through. */
export const COMPANY_DEFENSES: Record<ScenarioId, Record<Difficulty, DefenseId[][]>> = {
  invoice: {
    guided: [['segmentation'], ['immutable-backups'], ['patching']],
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
  'cold-port': {
    guided: [['edr'], ['immutable-backups'], ['email-filtering']],
    standard: [['mfa', 'immutable-backups'], ['patching', 'edr'], ['segmentation', 'logging']],
    expert: [['mfa', 'app-allowlisting', 'logging'], ['patching', 'immutable-backups', 'edr'], ['ot-segmentation', 'edr']],
  },
  'help-desk-call': {
    guided: [['email-filtering'], ['immutable-backups'], ['patching']],
    standard: [['segmentation', 'logging'], ['phishing-resistant'], ['desk-checks', 'edr']],
    expert: [['phishing-resistant', 'segmentation', 'logging'], ['desk-checks', 'segmentation', 'edr'], ['segmentation', 'logging', 'edr']],
  },
  'familiar-face': {
    guided: [['two-approvers'], ['email-filtering'], ['mfa']],
    standard: [['call-back'], ['two-approvers', 'email-filtering'], ['desk-checks', 'two-approvers']],
    expert: [['call-back', 'two-approvers'], ['call-back', 'email-filtering'], ['two-approvers', 'email-filtering', 'desk-checks']],
  },
  'unlocked-window': {
    guided: [['segmentation'], ['mfa'], ['patching']],
    standard: [['segmentation', 'logging'], ['data-cleanup'], ['mfa', 'patching']],
    expert: [['data-cleanup', 'logging'], ['emergency-patching', 'segmentation'], ['patching', 'app-allowlisting', 'logging']],
  },
};
