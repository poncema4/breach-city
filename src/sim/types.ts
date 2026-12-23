export type SegmentId = 'edge' | 'office' | 'core' | 'cloud' | 'port';

export type HostKind =
  | 'workstation' | 'domain-controller' | 'file-server' | 'erp-app' | 'erp-db' | 'backup' | 'jump'
  | 'soc' | 'print' | 'patch' | 'intranet' | 'hr-app' | 'warehouse-app' | 'mail-archive'
  | 'mail-gateway' | 'vpn' | 'proxy' | 'website' | 'partner-api'
  | 'terminal-system' | 'control-room' | 'historian' | 'crane-controller' | 'gate-system' | 'cold-store' | 'engineering-station' | 'safety-system'
  | 'cloud-app' | 'object-storage' | 'key-vault' | 'data-warehouse' | 'ai-assistant' | 'build-server';

/** Something that proves who you are. Whoever holds it can act as that account. */
export type CredentialId = 'finance-user' | 'local-admin' | 'helpdesk' | 'domain-admin';

export type DefenseId = 'mfa' | 'segmentation' | 'edr' | 'least-privilege' | 'immutable-backups' | 'email-filtering' | 'patching' | 'app-allowlisting' | 'logging' | 'incident-response' | 'vendor-risk' | 'ai-guardrails' | 'cloud-permissions'
  | 'ot-segmentation' | 'emergency-patching' | 'data-cleanup' | 'desk-checks' | 'phishing-resistant' | 'call-back' | 'two-approvers' | 'paper-plan';

export interface Host {
  id: string;
  name: string;
  kind: HostKind;
  segment: SegmentId;
  dept: string;
  /** Plain-English line about what this machine does for the company. */
  about: string;
  /** Joined to the company domain, so the domain controller can push software to it. */
  domainJoined: boolean;
  /** Column and row of its lot on the island. */
  lot: [number, number];
}

export type HostStatus = 'healthy' | 'compromised' | 'encrypted' | 'damaged' | 'isolated';

export interface Effect {
  host: string;
  status: HostStatus;
  /** 0..1, when this lands inside a wave event. */
  order?: number;
}

export type Outcome = 'success' | 'blocked' | 'defender' | 'info';

export interface SimEvent {
  index: number;
  /** Minutes since the first email arrived. */
  at: number;
  title: string;
  detail: string;
  outcome: Outcome;
  technique?: { id: string; name: string };
  /** A host id, or 'internet'. */
  from?: string;
  to?: string;
  /** The defense responsible, for blocked and defender events. */
  by?: DefenseId;
  effects: Effect[];
}

export interface SimResult {
  events: SimEvent[];
  final: Record<string, HostStatus>;
  defenses: DefenseId[];
  /** True when a clean copy of the data still exists at the end. */
  recoverable: boolean;
  dataStolen: boolean;
}
