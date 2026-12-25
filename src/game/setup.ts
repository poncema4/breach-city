import type { DefenseId } from '../sim/types';
import type { Difficulty, ScenarioId } from './types';

/** Every number that makes a difficulty level what it is. Tuned with the bots in bots.ts. */
export interface Tuning {
  /** Attacker play: how fast suspicion builds, how much more clumsy hands add, how many minutes until it drops by one on its own, how much lying low and cleaning up take off, and how long until the attack is certain to be found. */
  heat: number; clumsy: number; fade: number; rest: number; tidy: number;
  /** Defender play: the same for the computer attacker, on a scale of its own. */
  foeHeat: number;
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
  guided: { heat: 1.3, clumsy: 0.3, fade: 12, rest: 27, tidy: 16, foeHeat: 0.66, attackDeadline: 1080, watch: 1.1, detect: 0.6, effort: 1.2, noise: 1, respond: 34, nerves: 1, think: 20, defendDeadline: 900, budget: 11 },
  standard: { heat: 1.4, clumsy: 1.2, fade: 15, rest: 15, tidy: 10, foeHeat: 0.86, attackDeadline: 960, watch: 0.95, detect: 0.35, effort: 1.8, noise: 2.6, respond: 24, nerves: 0.55, think: 9, defendDeadline: 900, budget: 9 },
  expert: { heat: 1.42, clumsy: 1, fade: 18, rest: 12, tidy: 8, foeHeat: 0.88, attackDeadline: 960, watch: 0.85, detect: 0.3, effort: 2, noise: 3, respond: 16, nerves: 0.4, think: 8, defendDeadline: 780, budget: 7 },
};

/**
 * The suspicion bar of an attacker. Its level is what the security team does: nothing at first, from LOOK they look into things,
 * from LOCK they lock machines and logins, and at 100 the attacker is caught. The numbers are points for ordinary work.
 */
export const LOOK = 35, LOCK = 60, WARN = 85;
/** One step by its noise, from quiet to very loud. */
export const RISE = [1, 7, 12, 19];
/** Something that went wrong, a machine that was found, a machine that was lost, and a login or a way in that was lost. */
export const FAIL = 13, FOUND = 7, LOST = 10, SHUT = 7;
/** Long stories have more steps than short ones, so each step weighs a little less there. All stay close to 1. */
export const LENGTH: Record<ScenarioId, number> = { invoice: 0.85, 'forgotten-login': 0.82, 'trusted-update': 0.95, 'helpful-assistant': 0.74, 'cold-port': 1.05, 'help-desk-call': 1.6, 'familiar-face': 1.05, 'unlocked-window': 1.1 };

/** How easily the computer attacker gets nervous in each story when a beginner defends. */
export const NERVOUS: Record<ScenarioId, number> = { invoice: 0.5, 'forgotten-login': 0.5, 'trusted-update': 0.55, 'helpful-assistant': 1.9, 'cold-port': 0.95, 'help-desk-call': 1, 'familiar-face': 1.1, 'unlocked-window': 1 };

/** Long routes need a slower security team to be fair, short ones a quicker team. */
export const PACE: Record<ScenarioId, Record<Difficulty, number>> = {
  invoice: { guided: 1.15, standard: 0.82, expert: 1.07 },
  'forgotten-login': { guided: 1.5, standard: 1.4, expert: 2.7 },
  'trusted-update': { guided: 1.35, standard: 1.2, expert: 2.9 },
  'helpful-assistant': { guided: 2.8, standard: 0.92, expert: 2 },
  'cold-port': { guided: 1.6, standard: 0.72, expert: 0.8 },
  'help-desk-call': { guided: 1.6, standard: 0.92, expert: 2.5 },
  'familiar-face': { guided: 3.2, standard: 2.1, expert: 1.75 },
  'unlocked-window': { guided: 3.8, standard: 2.6, expert: 1.2 },
};

/**
 * The computer attacker in each story. `loud` scales how often tools notice it, `entries` is how many ways in it tries.
 * `haste` shortens its steps, `think` its pauses between them, `charm` makes people believe it more often. A story whose first door is easy to shut needs a more stubborn attacker behind it.
 */
export const FOE: Record<ScenarioId, Record<Difficulty, { loud: number; entries: number; haste?: number; charm?: number; think?: number }>> = {
  invoice: { guided: { loud: 1, entries: 3 }, standard: { loud: 0.8, entries: 4 }, expert: { loud: 1.05, entries: 4 } },
  'forgotten-login': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.6, entries: 7 }, expert: { loud: 1.8, entries: 4 } },
  'trusted-update': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 0.85, entries: 6 }, expert: { loud: 1.45, entries: 4 } },
  'helpful-assistant': { guided: { loud: 1.4, entries: 3 }, standard: { loud: 0.85, entries: 5 }, expert: { loud: 0.75, entries: 5 } },
  'cold-port': { guided: { loud: 0.9, entries: 3 }, standard: { loud: 1.15, entries: 6, haste: 1.15 }, expert: { loud: 1.2, entries: 8 } },
  'help-desk-call': { guided: { loud: 0.9, entries: 4 }, standard: { loud: 0.05, entries: 14, haste: 0.18, charm: 0.35, think: 0.35 }, expert: { loud: 0, entries: 14, haste: 0.3, charm: 0.45, think: 0.9 } },
  'familiar-face': { guided: { loud: 0.4, entries: 14, haste: 0.15, charm: 0.4 }, standard: { loud: 0.15, entries: 14, haste: 0.12, charm: 0.3, think: 0.3 }, expert: { loud: 0.17, entries: 14, haste: 0.14, charm: 0.4 } },
  'unlocked-window': { guided: { loud: 0.9, entries: 4 }, standard: { loud: 0.17, entries: 7, haste: 0.38, think: 0.3, charm: 0.12 }, expert: { loud: 0.15, entries: 7, haste: 0.35, think: 0.45, charm: 0.17 } },
};

/**
 * Assignments of one story are not equally long. When the player attacks, this multiplies the pace of the security team:
 * below 1 it is quicker, because the job is short, and above 1 it is slower. Guided games do without it.
 */
export const TASK_PACE: Record<string, Partial<Record<Difficulty, number>>> = {
  'invoice/classic': { standard: 0.69, expert: 0.77 },
  'invoice/backups': { standard: 0.83, expert: 0.81 },
  'forgotten-login/classic': { standard: 0.78, expert: 0.74 },
  'forgotten-login/copy': { standard: 0.49, expert: 0.47 },
  'forgotten-login/dark': { standard: 0.63, expert: 0.72 },
  'trusted-update/classic': { standard: 0.99, expert: 0.69 },
  'trusted-update/stay': { standard: 0.59, expert: 0.35 },
  'helpful-assistant/classic': { standard: 0.5, expert: 0.34 },
  'helpful-assistant/history': { standard: 0.86, expert: 0.85 },
  'cold-port/classic': { standard: 0.45, expert: 0.41 },
  'cold-port/blind': { standard: 0.51, expert: 0.36 },
  'cold-port/warning': { standard: 0.85, expert: 1.16 },
  'help-desk-call/classic': { standard: 0.6, expert: 0.6 },
  'help-desk-call/lights': { standard: 0.5, expert: 0.79 },
  'familiar-face/classic': { standard: 0.93, expert: 1.55 },
  'familiar-face/small': { standard: 1.01, expert: 1.09 },
  'unlocked-window/classic': { standard: 0.75, expert: 0.5 },
  'unlocked-window/payslips': { standard: 1.05, expert: 0.5 },
  'invoice/payroll': { standard: 0.55 },
  'trusted-update/mail': { standard: 0.37 },
  'help-desk-call/list': { standard: 0.4 },
};
/** Some assignments are over before a quicker team can do anything. There each step is a little louder instead. */
export const TASK_HEAT: Record<string, Partial<Record<Difficulty, number>>> = {
  'invoice/payroll': { standard: 1.13 },
  'helpful-assistant/classic': { standard: 1.2 },
  'help-desk-call/classic': { standard: 1.22 },
  'help-desk-call/list': { standard: 1.64 },
  'help-desk-call/lights': { standard: 1.18 },
  'unlocked-window/classic': { expert: 1.33 },
  'unlocked-window/payslips': { expert: 1.13 },
};
type Game = { scenario: { id: ScenarioId }; difficulty: Difficulty; task: { id: string } };
export const foeOf = (s: Game) => FOE[s.scenario.id][s.difficulty];
export const paceOf = (s: Game): number => PACE[s.scenario.id][s.difficulty] * (TASK_PACE[`${s.scenario.id}/${s.task.id}`]?.[s.difficulty] ?? 1);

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
