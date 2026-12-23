/** Learning content. Every factual claim carries a source that was opened and read. */

export interface Source { title: string; publisher: string; url: string }

export interface Lesson {
  /** ATT&CK id such as "T1566.001", or a defense id such as "mfa". */
  id: string;
  kind: 'technique' | 'defense' | 'concept';
  name: string;
  /** One sentence a twelve-year-old would understand, using the city as the picture. */
  simple: string;
  /** How it actually works, 60 to 110 words, no commands or exploit code. */
  how: string;
  /** What a defender can see when it happens. */
  signs: string;
  /** What stops it, in order of effect. */
  stops: string[];
  sources: Source[];
}

export interface RealCase {
  id: string;
  name: string;
  year: number;
  who: string;
  /** Four to six dated or ordered steps. */
  story: { when: string; what: string }[];
  damage: string;
  lesson: string;
  sources: Source[];
}

/** What you see when you step inside a machine. */
export interface Inside {
  host: string;
  /** Three or four floors, bottom to top. */
  floors: { name: string; about: string; items: { kind: ItemKind; name: string; about: string; /** Matters to an attacker. */ prize?: boolean }[] }[];
}
export type ItemKind = 'door' | 'person' | 'key' | 'files' | 'program' | 'screen' | 'vault' | 'mail' | 'robot' | 'camera' | 'pipe';
