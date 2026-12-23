import { lessonById } from './index';

/** What each ATT&CK technique is, said the way you would to a friend. The official name is always shown with it. */
const PLAIN: Record<string, string> = {
  'T1566.001': 'Fake documents by email', 'T1204.002': 'Getting someone to open it', 'T1059.001': 'Using the computer\'s own tools', 'T1071.001': 'Hiding in web traffic',
  'T1003.001': 'Stealing passwords from memory', T1018: 'Finding other machines', 'T1021.002': 'Using the admin entrance on other machines', 'T1021.001': 'Remote control of a machine',
  T1078: 'Logging in as someone else', 'T1078.002': 'Using a company-wide login', 'T1078.004': 'Using a cloud login', T1133: 'Walking in through remote access',
  'T1195.002': 'Poisoned software updates', T1552: 'Passwords left lying around', 'T1550.001': 'Stolen access tokens', T1530: 'Taking files from cloud storage',
  'T1567.002': 'Uploading files to a storage site', T1114: 'Reading company email', T1490: 'Destroying the backups', 'T1484.001': 'Changing the rules for every machine',
  T1486: 'Locking files for ransom', 'T1070.001': 'Erasing the tracks', 'T1566.004': 'Tricking someone by phone', 'T1606.002': 'Forging a login pass',
  'T1136.002': 'Making a spare account', T1560: 'Packing up stolen files', T1072: 'Misusing the update server', T1041: 'Sneaking files out bit by bit', T1567: 'Sending files out through a website',
  T1656: 'Pretending to be someone else', T1621: 'Asking until someone says yes', T1190: 'Getting in through a hole in public software', T1657: 'Stealing money', T1591: 'Learning about the company first', 'T1098.005': 'Adding your own phone to an account',
  'T1505.003': 'A hidden page as a back door', 'T1588.007': 'Using AI to prepare an attack', T0822: 'The repair firm\'s way in', T0846: 'Finding the machines of a port', T0826: 'Making work stop', T0855: 'Giving a machine a false order',
};
/** MITRE sometimes gives a technique a new number. The game keeps the old one inside and shows the current one. */
const RENUMBERED: Record<string, string> = { 'T1070.001': 'T1685.005', T1656: 'T1684.001', T0855: 'T1692.001' };
export const currentId = (id: string): string => RENUMBERED[id] ?? id;
export const plainName = (id: string): string => PLAIN[id] ?? lessonById.get(id)?.name ?? id;
export const PLAIN_IDS = Object.keys(PLAIN);
