import type { State } from '../state';
import type { Care, Step, Story } from '../story';
import type { ScenarioId } from '../types';
import { coldPort } from './cold-port';
import { familiarFace } from './familiar-face';
import { helpDeskCall } from './help-desk-call';
import { unlockedWindow } from './unlocked-window';

/** Every story that brings its own steps. */
export const STORIES: Partial<Record<ScenarioId, Story>> = Object.fromEntries([coldPort, helpDeskCall, familiarFace, unlockedWindow].map((s) => [s.id, s]));
export const storyOf = (s: State): Story | undefined => STORIES[s.scenario.id];
/** Whether machines and passwords, as in the older cases, are part of this one. */
export const classic = (s: State) => STORIES[s.scenario.id]?.classic ?? true;

const steps = new Map<string, Step>(), cares = new Map<string, Care>();
for (const [id, story] of Object.entries(STORIES)) { story!.steps.forEach((x) => steps.set(`${id}/${x.id}`, x)); story!.cares.forEach((x) => cares.set(`${id}/${x.id}`, x)); }
export const stepFor = (scenario: ScenarioId, move: string) => steps.get(`${scenario}/${move}`);
export const careFor = (scenario: ScenarioId, move: string) => cares.get(`${scenario}/${move}`);
