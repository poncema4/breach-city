import type { CredentialId, DefenseId, Effect, HostStatus, Outcome, SegmentId, SimEvent, SimResult } from './types';
import { HOSTS, HOST_BY_ID } from './world';

/**
 * Phishing to ransomware, decided by rules.
 *
 * Nothing here is scripted per defense combination. The attacker holds machines and credentials, and tries
 * the next move toward its goal. Each move asks two questions: does the network let this traffic through,
 * and does the target accept this login? Defenses only change those answers, or put a responder on the clock.
 */

const T = {
  attachment: { id: 'T1566.001', name: 'Spearphishing Attachment' },
  userExec: { id: 'T1204.002', name: 'User Execution: Malicious File' },
  powershell: { id: 'T1059.001', name: 'PowerShell' },
  c2: { id: 'T1071.001', name: 'Web Protocols' },
  lsass: { id: 'T1003.001', name: 'LSASS Memory' },
  discovery: { id: 'T1018', name: 'Remote System Discovery' },
  smb: { id: 'T1021.002', name: 'SMB/Windows Admin Shares' },
  rdp: { id: 'T1021.001', name: 'Remote Desktop Protocol' },
  domainAccount: { id: 'T1078.002', name: 'Domain Accounts' },
  exfil: { id: 'T1567.002', name: 'Exfiltration to Cloud Storage' },
  inhibit: { id: 'T1490', name: 'Inhibit System Recovery' },
  gpo: { id: 'T1484.001', name: 'Group Policy Modification' },
  encrypt: { id: 'T1486', name: 'Data Encrypted for Impact' },
} as const;

export const PATIENT_ZERO = 'fin-03';
const LATERAL_TARGETS = ['fin-02', 'sal-04', 'itd-01', 'exe-02'];
/** Minutes between the first password-theft alert and the security team cutting machines off. */
const RESPONSE_MINUTES = 38;

type Protocol = 'admin-share' | 'rdp' | 'file-share' | 'web';

/** Does the network let this traffic through? */
export function networkAllows(from: string, to: string, protocol: Protocol, defenses: ReadonlySet<DefenseId>): boolean {
  if (!defenses.has('segmentation')) return true;
  const a = HOST_BY_ID.get(from)!, b = HOST_BY_ID.get(to)!;
  if (protocol === 'web' || protocol === 'file-share') return true; // people still need the web and their files
  const zone = (s: SegmentId, t: SegmentId) => a.segment === s && b.segment === t;
  if (zone('core', 'core')) return true;
  if (zone('office', 'core')) return a.dept === 'IT' && b.id === 'jump';
  return false; // laptop to laptop, and everything else, is denied for admin protocols
}

/** Does the target accept this login from someone who only has the stolen secret? */
export function loginAccepted(to: string, cred: CredentialId, defenses: ReadonlySet<DefenseId>): boolean {
  const host = HOST_BY_ID.get(to)!;
  switch (cred) {
    case 'finance-user': return host.id === 'files';
    // The same local admin password on every laptop, unless least privilege made them unique.
    case 'local-admin': return host.kind === 'workstation' && !defenses.has('least-privilege');
    case 'helpdesk': return host.kind === 'workstation' || (host.id === 'jump' && !defenses.has('mfa'));
    case 'domain-admin': return host.domainJoined;
  }
}

/** Which secrets are sitting in memory on this machine? */
export function secretsOn(hostId: string, defenses: ReadonlySet<DefenseId>): CredentialId[] {
  if (hostId === 'jump') return ['domain-admin'];
  if (hostId === PATIENT_ZERO) return defenses.has('least-privilege') ? ['finance-user'] : ['finance-user', 'local-admin', 'helpdesk'];
  return [];
}

export function simulate(active: Iterable<DefenseId>): SimResult {
  const defenses = new Set(active);
  const status: Record<string, HostStatus> = Object.fromEntries(HOSTS.map((h) => [h.id, 'healthy']));
  const creds = new Set<CredentialId>();
  const events: SimEvent[] = [];
  let now = 0;
  let isolateAt = Infinity;
  let evicted = false;
  let backupsAlive = true;
  let dataStolen = false;

  const owned = () => HOSTS.filter((h) => status[h.id] === 'compromised').map((h) => h.id);
  const name = (id: string) => HOST_BY_ID.get(id)!.name;

  const emit = (
    outcome: Outcome, title: string, detail: string,
    extra: Partial<Pick<SimEvent, 'technique' | 'from' | 'to' | 'by' | 'effects'>> = {},
  ) => {
    const effects: Effect[] = extra.effects ?? [];
    for (const e of effects) status[e.host] = e.status;
    events.push({ index: events.length, at: now, outcome, title, detail, ...extra, effects });
  };

  /** Moves the clock. Returns false when the defenders act first and the attacker has nothing left. */
  const wait = (minutes: number): boolean => {
    if (evicted) return false;
    if (now + minutes >= isolateAt) {
      now = isolateAt;
      isolateAt = Infinity;
      evicted = true;
      const cut = owned();
      emit('defender', 'Security team cuts them off',
        `The alert was investigated and ${cut.length === 1 ? 'the infected machine was' : `all ${cut.length} infected machines were`} taken off the network. The attacker is locked out.`,
        { by: 'edr', from: 'soc', to: cut[0], effects: cut.map((host, i) => ({ host, status: 'isolated' as const, order: i / Math.max(1, cut.length) })) });
      return false;
    }
    now += minutes;
    return true;
  };

  const stealPasswords = (host: string): void => {
    const found = secretsOn(host, defenses);
    found.forEach((c) => creds.add(c));
    const adminFound = found.some((c) => c !== 'finance-user');
    emit('success', adminFound ? 'Steals admin passwords from memory' : 'Finds only one ordinary password',
      host === 'jump'
        ? 'A domain administrator is logged in here. The attacker now holds the keys to every machine in the company.'
        : adminFound
          ? 'The help desk fixed this laptop last week and its login is still in memory, next to an admin password that every laptop shares.'
          : 'Least privilege worked. There is nothing in memory except the clerk\'s own login.',
      { technique: T.lsass, from: host, to: host, ...(adminFound ? {} : { by: 'least-privilege' as const }) });
    if (defenses.has('edr') && isolateAt === Infinity) isolateAt = now + RESPONSE_MINUTES;
  };

  const finish = (): SimResult =>
    ({ events, final: status, defenses: [...defenses], recoverable: backupsAlive, dataStolen });

  /** Out of ways forward: encrypt whatever is in reach and leave. */
  const cashOut = (): SimResult => {
    if (!wait(25)) return finish();
    const mine = owned();
    const effects: Effect[] = mine.map((host, i) => ({ host, status: 'encrypted', order: (i / (mine.length + 1)) }));
    if (creds.has('finance-user') && networkAllows(PATIENT_ZERO, 'files', 'file-share', defenses)) {
      effects.push({ host: 'files', status: 'damaged', order: mine.length / (mine.length + 1) });
    }
    emit('success', 'Settles for what it can reach',
      `With no way to the servers, it encrypts ${mine.length === 1 ? 'one laptop' : `${mine.length} laptops`} and the finance folder that the clerk can edit. The rest of the company keeps working.`,
      { technique: T.encrypt, from: PATIENT_ZERO, to: 'files', effects });
    return finish();
  };

  // Getting in
  emit('info', 'An invoice arrives by email', 'It looks like it came from a supplier. It is addressed to a clerk in accounts payable.',
    { technique: T.attachment, from: 'internet', to: 'mail' });
  wait(3);
  emit('success', 'The email reaches the clerk', 'The mail gateway sees a normal document and passes it on.',
    { technique: T.attachment, from: 'mail', to: PATIENT_ZERO });
  wait(14);
  emit('success', 'The clerk opens it', 'The document runs a hidden PowerShell script. One laptop now belongs to someone else.',
    { technique: T.userExec, from: PATIENT_ZERO, to: PATIENT_ZERO, effects: [{ host: PATIENT_ZERO, status: 'compromised' }] });
  wait(2);
  emit('success', 'The laptop phones home', 'It calls the attacker through the web proxy. The traffic looks like ordinary browsing.',
    { technique: T.c2, from: PATIENT_ZERO, to: 'proxy' });

  // Passwords
  wait(21);
  stealPasswords(PATIENT_ZERO);
  if (!wait(9)) return finish();
  emit('info', 'Maps the network', 'It quietly lists the machines around it and looks for the servers.', { technique: T.discovery, from: PATIENT_ZERO, to: PATIENT_ZERO });

  // Laptop to laptop
  let blockedByNetwork = false;
  for (const target of LATERAL_TARGETS) {
    if (!wait(6)) return finish();
    if (!networkAllows(PATIENT_ZERO, target, 'admin-share', defenses)) {
      emit('blocked', 'Cannot reach the next laptop', `Segmentation drops the connection to ${name(target)}. Laptops have no reason to control each other, so they are not allowed to.`,
        { technique: T.smb, from: PATIENT_ZERO, to: target, by: 'segmentation' });
      blockedByNetwork = true;
      break;
    }
    const cred = (['local-admin', 'helpdesk'] as const).find((c) => creds.has(c) && loginAccepted(target, c, defenses));
    if (!cred) {
      emit('blocked', 'The stolen password does not work', `${name(target)} has its own admin password. What was taken from one laptop opens nothing else.`,
        { technique: T.smb, from: PATIENT_ZERO, to: target, by: 'least-privilege' });
      break;
    }
    emit('success', `Takes over ${name(target)}`, target === 'itd-01' ? 'This one belongs to the IT help desk.' : 'Same admin password, so the door opens on the first try.',
      { technique: T.smb, from: PATIENT_ZERO, to: target, effects: [{ host: target, status: 'compromised' }] });
  }

  // Into the servers
  if (!wait(14)) return finish();
  const stagingHost = owned().includes('itd-01') ? 'itd-01' : PATIENT_ZERO;
  if (!networkAllows(stagingHost, 'jump', 'rdp', defenses)) {
    emit('blocked', 'The bridge to the servers goes up', `${blockedByNetwork ? 'It tries the servers directly. ' : ''}Only IT machines may use the admin door, and this laptop is not one of them.`,
      { technique: T.rdp, from: stagingHost, to: 'jump', by: 'segmentation' });
    return cashOut();
  }
  if (!creds.has('helpdesk')) {
    emit('blocked', 'No login for the servers', 'The admin door is right there, but a clerk\'s password does not open it.',
      { technique: T.rdp, from: stagingHost, to: 'jump', by: 'least-privilege' });
    return cashOut();
  }
  if (!loginAccepted('jump', 'helpdesk', defenses)) {
    emit('blocked', 'The password is right, the key is missing', 'The admin door asks for a physical security key. A stolen password is not enough.',
      { technique: T.rdp, from: stagingHost, to: 'jump', by: 'mfa' });
    return cashOut();
  }
  emit('success', 'Crosses the bridge to the servers', 'It logs in to the admin jump server with the stolen help desk account.',
    { technique: T.rdp, from: stagingHost, to: 'jump', effects: [{ host: 'jump', status: 'compromised' }] });
  if (!wait(11)) return finish();
  stealPasswords('jump');

  // The keys to everything
  if (!wait(7)) return finish();
  emit('success', 'Takes the domain controller', 'This server decides who can log in to what. Whoever controls it controls the company.',
    { technique: T.domainAccount, from: 'jump', to: 'dc', effects: [{ host: 'dc', status: 'compromised' }] });
  if (!wait(30)) return finish();
  emit('success', 'Opens the file server', 'Contracts, payroll and customer files are copied and packed up.',
    { technique: T.smb, from: 'dc', to: 'files', effects: [{ host: 'files', status: 'compromised' }] });
  if (!wait(95)) return finish();
  dataStolen = true;
  emit('success', 'Company files leave the city', 'The stolen data goes out through the web proxy. Now they can threaten to publish it.',
    { technique: T.exfil, from: 'files', to: 'proxy' });

  if (!wait(12)) return finish();
  if (defenses.has('immutable-backups')) {
    emit('blocked', 'The vault does not open', 'It orders the backups deleted. They are locked, and not even an administrator can remove them.',
      { technique: T.inhibit, from: 'dc', to: 'backup', by: 'immutable-backups' });
  } else {
    backupsAlive = false;
    emit('success', 'Destroys the backups', 'With administrator rights, every nightly copy is deleted. There is no way back now.',
      { technique: T.inhibit, from: 'dc', to: 'backup', effects: [{ host: 'backup', status: 'encrypted' }] });
  }

  if (!wait(18)) return finish();
  const victims = HOSTS.filter((h) => h.domainJoined && status[h.id] !== 'encrypted' && h.id !== 'backup');
  emit('success', 'Lights out', `The domain controller hands the ransomware to every machine it manages. ${victims.length} go dark within minutes.`,
    { technique: T.encrypt, from: 'dc', to: 'dc', effects: victims.map((h) => ({ host: h.id, status: 'encrypted' })) });

  if (backupsAlive) {
    wait(60);
    emit('defender', 'Recovery starts from the vault', 'Every server is still encrypted, but a clean copy exists. The company rebuilds instead of paying.',
      { by: 'immutable-backups', from: 'backup', to: 'erp-db' });
  }
  return finish();
}
