/** Every lesson the game can point at. The learning content must have an entry for each one. */
export const LESSON_IDS = [
  'T1566.001', 'T1204.002', 'T1071.001', 'T1003.001', 'T1018', 'T1021.002', 'T1021.001', 'T1078', 'T1078.002',
  'T1078.004', 'T1133', 'T1195.002', 'T1552', 'T1550.001', 'T1530', 'T1567.002', 'T1114', 'T1566.004', 'T1606.002', 'T1136.002', 'T1560', 'T1072', 'T1041', 'T1567',
  'T1656', 'T1621', 'T1190', 'T1657', 'T1591', 'T1098.005', 'T1505.003', 'T1588.007', 'T0822', 'T0846', 'T0826', 'T0855',
  'T1490', 'T1484.001', 'T1486', 'T1070.001',
  'phishing', 'mfa', 'segmentation', 'edr', 'least-privilege', 'immutable-backups', 'patching', 'email-filtering', 'logging', 'incident-response',
  'network-isolation', 'password-reset', 'threat-hunting', 'app-allowlisting', 'vendor-risk', 'prompt-injection', 'ai-guardrails', 'cloud-permissions',
  'ot-segmentation', 'emergency-patching', 'data-cleanup', 'desk-checks', 'phishing-resistant', 'call-back', 'two-approvers', 'paper-plan',
  'deepfakes', 'zero-day', 'lateral-movement',
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

const NAMES: Partial<Record<LessonId, string>> = {
  'T1566.001': 'Spearphishing Attachment', 'T1204.002': 'User Execution: Malicious File', 'T1071.001': 'Web Protocols',
  'T1003.001': 'LSASS Memory', T1018: 'Remote System Discovery', 'T1021.002': 'SMB/Windows Admin Shares', 'T1021.001': 'Remote Desktop Protocol',
  T1078: 'Valid Accounts', 'T1078.002': 'Domain Accounts', 'T1078.004': 'Cloud Accounts', T1133: 'External Remote Services',
  'T1195.002': 'Compromise Software Supply Chain', T1552: 'Unsecured Credentials', 'T1550.001': 'Application Access Token',
  T1530: 'Data from Cloud Storage', 'T1567.002': 'Exfiltration to Cloud Storage', T1114: 'Email Collection', T1490: 'Inhibit System Recovery',
  'T1566.004': 'Spearphishing Voice', 'T1606.002': 'Forge Web Credentials: SAML Tokens', 'T1136.002': 'Create Account: Domain Account', T1560: 'Archive Collected Data', T1072: 'Software Deployment Tools',
  T1656: 'Impersonation', T1621: 'Multi-Factor Authentication Request Generation', T1190: 'Exploit Public-Facing Application', T1657: 'Financial Theft', T1591: 'Gather Victim Org Information',
  'T1098.005': 'Account Manipulation: Device Registration', 'T1505.003': 'Server Software Component: Web Shell', 'T1588.007': 'Obtain Capabilities: Artificial Intelligence',
  T0822: 'External Remote Services', T0846: 'Remote System Discovery', T0826: 'Loss of Availability', T0855: 'Unauthorized Command Message',
  T1041: 'Exfiltration Over C2 Channel', T1567: 'Exfiltration Over Web Service',
  'T1484.001': 'Group Policy Modification', T1486: 'Data Encrypted for Impact', 'T1070.001': 'Clear Windows Event Logs',
};

/** The ATT&CK technique behind a lesson, when the lesson is one. */
export const technique = (id: LessonId): { id: string; name: string } | undefined => (NAMES[id] ? { id, name: NAMES[id] } : undefined);
