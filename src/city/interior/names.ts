import type { ItemKind } from '../../content/types';
import { Scr } from './art';

/** Things that look like what they are called. The shapes themselves are in forms.ts. */
export type FormName = 'gauge' | 'wind' | 'book' | 'siren' | 'stop' | 'lever' | 'phone' | 'radio' | 'clock' | 'badges' | 'sticky' | 'envelope' | 'curtain' | 'crate' | 'cable' | 'software' | 'photos' | 'drawings' | 'cab' | 'recorder' | 'boom';

/** Which form a thing gets from its name. The first line that fits wins. */
const NAMES: [RegExp, FormName, ItemKind[]?][] = [
  [/crane driver/i, 'cab'], [/wind speed/i, 'wind'], [/session recorder/i, 'recorder'], [/barrier for trucks/i, 'boom'], [/light curtain/i, 'curtain'],
  [/\b(voicemail|phone list)\b/i, 'phone'], [/clipboards and radios/i, 'crate'], [/^radio link/i, 'radio'], [/approved software$/i, 'software'],
  [/stop button|approval button/i, 'stop'], [/(isolation|public access) switch|command panel/i, 'lever'], [/\balarm\b(?! list)/i, 'siren', ['camera', 'screen']],
  [/\b(diary|ledger|handbook)\b|\b(visitor|visit|access|question|repair|night|mail|error) log\b|test book|hand-written|record of every|checklist/i, 'book'],
  [/\bmeter\b|\bcounter$|temperature settings/i, 'gauge', ['camera', 'robot', 'program']], [/time lock|timer|countdown|3 a\.m\./i, 'clock'],
  [/partner passes|paper passes/i, 'badges'], [/sealed envelope/i, 'envelope'], [/under the keyboard|sticky note|on a label|in a settings file/i, 'sticky'], [/^cable up|own cable|^power for/i, 'cable'],
  [/photos/i, 'photos', ['files']], [/^drawings|^diagram|bridge plans/i, 'drawings'],
];
export const formOf = (name: string, kind: ItemKind): FormName | undefined => NAMES.find(([re, , kinds]) => re.test(name) && (!kinds || kinds.includes(kind)))?.[1];
/** The picture a screen shows, from what it is called. */
const PICTURES: [RegExp, Scr][] = [
  [/login/i, Scr.Login], [/calendar|time off/i, Scr.Calendar], [/map\b|positions|seen from above|cranes, live|trucks|portal, six/i, Scr.Map], [/loading plan|home page|ship/i, Scr.Ship], [/alert|alarm|health|behind on updates|waiting for a repair|out of paper/i, Scr.Alert],
  [/order 5512|mail|spot the fake/i, Scr.Mail], [/dashboard|power use|top sites|server health/i, Scr.Chart], [/all quiet|dock doors|passed/i, Scr.Pulse], [/rules|log\b/i, Scr.Log], [/queue|orders|renewals|menu|directory|list|frozen|tracking|boarding pass/i, Scr.Table],
];
export const pictureOf = (name: string): Scr | undefined => PICTURES.find(([re]) => re.test(name))?.[1];
