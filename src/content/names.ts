import { lessonById } from './index';

/** What each ATT&CK technique is, said the way you would to a friend. The official name is always shown with it. */
const PLAIN: Record<string, string> = {
  'T1566.001': 'Fake documents by email', 'T1204.002': 'Getting someone to open it', 'T1059.001': 'Using the computer\'s own tools', 'T1071.001': 'Hiding in web traffic',
  'T1003.001': 'Stealing passwords from memory', T1018: 'Finding other machines', 'T1021.002': 'Moving through shared folders', 'T1021.001': 'Remote control of a machine',
  T1078: 'Logging in as someone else', 'T1078.002': 'Using an administrator\'s login', 'T1078.004': 'Using a cloud login', T1133: 'Walking in through remote access',
  'T1195.002': 'Poisoned software updates', T1552: 'Passwords left lying around', 'T1550.001': 'Stolen access tokens', T1530: 'Taking files from cloud storage',
  'T1567.002': 'Sending stolen files out', T1114: 'Reading company email', T1490: 'Destroying the backups', 'T1484.001': 'Changing the rules for every machine',
  T1486: 'Locking files for ransom', 'T1070.001': 'Erasing the tracks',
};
export const plainName = (id: string): string => PLAIN[id] ?? lessonById.get(id)?.name ?? id;
export const PLAIN_IDS = Object.keys(PLAIN);
