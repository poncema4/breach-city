import type { Host, HostKind } from './types';

export const COMPANY = 'Orlo Freight';

const staff: [string, string, string][] = [
  // [dept, machine, what it is for]
  ['Dispatch', 'DSP-01', 'Plans the day\'s truck routes'], ['Dispatch', 'DSP-02', 'Tracks trucks on the road'],
  ['Dispatch', 'DSP-03', 'Books drivers'], ['Dispatch', 'DSP-04', 'Night shift desk'], ['Dispatch', 'DSP-05', 'Handles late deliveries'],
  ['Sales', 'SAL-01', 'Quotes new customers'], ['Sales', 'SAL-02', 'Renews contracts'], ['Sales', 'SAL-03', 'Runs the sales pipeline'],
  ['Sales', 'SAL-04', 'Regional sales lead'], ['Sales', 'SAL-05', 'Shared demo laptop'],
  ['Finance', 'FIN-01', 'Pays suppliers'], ['Finance', 'FIN-02', 'Sends invoices'], ['Finance', 'FIN-03', 'Accounts payable clerk'],
  ['Finance', 'FIN-04', 'Runs payroll'], ['Finance', 'FIN-05', 'Head of finance'],
  ['People', 'HRS-01', 'Hiring'], ['People', 'HRS-02', 'Benefits'], ['People', 'HRS-03', 'Training records'],
  ['Legal', 'LEG-01', 'Contract review'], ['Legal', 'LEG-02', 'Customs paperwork'],
  ['IT', 'ITD-01', 'Help desk'], ['IT', 'ITD-02', 'System administrator'], ['IT', 'ITD-03', 'Network administrator'],
  ['Leadership', 'EXE-01', 'Chief executive'], ['Leadership', 'EXE-02', 'Chief operating officer'],
];

const workstations: Host[] = staff.map(([dept, name, about], i) => ({
  id: name.toLowerCase(), name, kind: 'workstation', segment: 'office', dept, about,
  domainJoined: true, lot: [i % 5, Math.floor(i / 5)],
}));

const server = (
  id: string, name: string, kind: HostKind, about: string, lot: [number, number], domainJoined = true,
): Host => ({ id, name, kind, segment: 'core', dept: 'Servers', about, domainJoined, lot });

const edge = (id: string, name: string, kind: HostKind, about: string, col: number): Host =>
  ({ id, name, kind, segment: 'edge', dept: 'Edge', about, domainJoined: false, lot: [col, 0] });

const cloud = (id: string, name: string, kind: HostKind, about: string, lot: [number, number]): Host =>
  ({ id, name, kind, segment: 'cloud', dept: 'Cloud', about, domainJoined: false, lot });

/** The machines that move real things. They are old, they are fragile, and they were never meant to meet the internet. */
const port = (id: string, name: string, kind: HostKind, about: string, lot: [number, number], domainJoined = false): Host =>
  ({ id, name, kind, segment: 'port', dept: 'Port', about, domainJoined, lot });

export const HOSTS: Host[] = [
  ...workstations,
  server('wms', 'Warehouse system', 'warehouse-app', 'Knows where every pallet is', [0, 0]),
  server('erp-db', 'Orders database', 'erp-db', 'Every order, customer and price', [1, 0]),
  server('erp-app', 'Orders app', 'erp-app', 'The system the whole company works in', [2, 0]),
  server('backup', 'Backup vault', 'backup', 'Nightly copies of every server', [3, 0]),
  server('files', 'File server', 'file-server', 'Shared folders for every department', [0, 1]),
  server('dc', 'Domain controller', 'domain-controller', 'Decides who can log in to what', [1, 1]),
  server('hr-app', 'HR system', 'hr-app', 'Staff records and pay', [2, 1]),
  server('soc', 'Security watch', 'soc', 'Collects alerts from every machine', [3, 1]),
  server('jump', 'Admin jump server', 'jump', 'The one door administrators use to reach servers', [0, 2]),
  server('intranet', 'Intranet', 'intranet', 'Internal news and forms', [1, 2]),
  server('patch', 'Update server', 'patch', 'Hands out software updates', [2, 2]),
  server('print', 'Print server', 'print', 'Shipping labels and paperwork', [3, 2]),
  edge('vpn', 'VPN gateway', 'vpn', 'Remote staff connect here', 0),
  edge('mail', 'Mail gateway', 'mail-gateway', 'All email arrives here first', 1),
  edge('proxy', 'Web proxy', 'proxy', 'Office web traffic leaves through here', 2),
  edge('website', 'Public website', 'website', 'What customers see', 3),
  edge('partner', 'Partner gateway', 'partner-api', 'Ports and customs systems connect here', 4),
  cloud('cloud-app', 'Customer portal', 'cloud-app', 'Where customers track their shipments', [0, 0]),
  cloud('storage', 'Cloud storage', 'object-storage', 'Documents, scans and exports', [1, 0]),
  cloud('data', 'Data warehouse', 'data-warehouse', 'Years of shipping data for reports', [2, 0]),
  cloud('vault', 'Key vault', 'key-vault', 'Passwords and keys that programs use', [0, 1]),
  cloud('assistant', 'AI assistant', 'ai-assistant', 'Reads mail and files to answer staff questions', [1, 1]),
  cloud('build', 'Build server', 'build-server', 'Turns the company\'s code into running software', [2, 1]),
  port('tos', 'Terminal system', 'terminal-system', 'Decides which container goes on which ship', [0, 0], true),
  port('scada', 'Control room', 'control-room', 'Watches and commands every machine in the port', [1, 0], true),
  port('historian', 'Readings archive', 'historian', 'Keeps every measurement the machines ever made', [2, 0], true),
  port('eng', 'Engineering station', 'engineering-station', 'The computer that programs the machines', [3, 0], true),
  port('gate', 'Gate system', 'gate-system', 'Reads number plates and lets trucks in', [0, 1]),
  port('crane', 'Crane controller', 'crane-controller', 'Moves the big cranes', [1, 1]),
  port('reefer', 'Cold store controller', 'cold-store', 'Keeps food and medicine cold', [2, 1]),
  port('safety', 'Safety system', 'safety-system', 'Stops machines before someone gets hurt', [3, 1]),
];

export const HOST_BY_ID: ReadonlyMap<string, Host> = new Map(HOSTS.map((h) => [h.id, h]));
