import type { Evidence, Habits } from '../tools/types';
import type { DefenseId, HostStatus, SimEvent } from '../sim/types';

/**
 * The rules of play, shared by the engine, the city and the screens.
 * Both sides use one engine: the player moves for one side and the computer moves for the other.
 */

export type Side = 'attacker' | 'defender';
export type ScenarioId = 'invoice' | 'forgotten-login' | 'trusted-update' | 'helpful-assistant' | 'cold-port' | 'help-desk-call' | 'familiar-face' | 'unlocked-window';

/** Something the city can act out for an event, beside the path from `from` to `to`. */
export type Show =
  /** A voice or video call, or a written message, from one side to the other. */
  | 'call' | 'message'
  /** Money leaves the company, or comes back. */
  | 'money' | 'money-back'
  /** The port stops or starts: cranes, trucks and ships. */
  | 'port-stops' | 'port-starts'
  /** The cold store warns that its goods are getting warm. */
  | 'cold-alarm'
  /** The supplier publishes a fix. */
  | 'fix-arrives';
export type Difficulty = 'guided' | 'standard' | 'expert';

export interface Scenario {
  id: ScenarioId;
  title: string;
  /** One sentence that makes you want to play it. */
  hook: string;
  briefing: Record<Side, string>;
  goal: Record<Side, string>;
  /** Id of the real breach in src/content that this one is modelled on. */
  realCase: string;
  /** Where the attack comes in. */
  entry: string;
  /** Machines the attacker is ultimately after. */
  targets: string[];
}

/** Something the player has already found out that helps to do a job well. */
export interface Clue {
  label: string;
  text: string;
  /** Set when the player already knows that this line is suspicious. A missing mark proves nothing. */
  odd?: boolean;
}

/** How well the hands-on part of a move was done. 0 clumsy, 0.5 ordinary, 1 clean. In a talk, 0.4 or less means that the other side hung up. */
export interface Work { skill: number;
  /** Scanner only: the part of the machines that was really caught, from 0 to 1. With it, the tool and the story name the same number. */
  found?: number;
  /** The names of the logins that were caught by hand. Left out: the skill decides how many. */
  took?: string[] }

/** One thing a side can do right now. */
export interface Move {
  /** Stable while the state does not change, for example "dump-secrets:fin-03". */
  id: string;
  side: Side;
  /** Groups moves in the interface. */
  group: 'get-in' | 'look-around' | 'steal' | 'spread' | 'hide' | 'finish' | 'investigate' | 'contain' | 'recover' | 'prepare' | 'wait';
  label: string;
  /** What it does and why you would, in one or two plain sentences. */
  why: string;
  /** Lesson to open for more: a technique or control id in src/content. */
  lesson?: string;
  from?: string;
  to?: string;
  minutes: number;
  /** Attacker only: how likely it is to be noticed. 0 silent, 3 loud. */
  noise?: 0 | 1 | 2 | 3;
  /** Defender only: how much normal work this interrupts. 0 none, 3 a lot. */
  disruption?: 0 | 1 | 2 | 3;
  /** Prepare phase only: what it costs from the budget. */
  cost?: number;
  /** The thing it touches in the room of `room` (see insideOf with the same RoomState). */
  item?: { room: string; floor: number; item: number };
  /** What kind of work it is, for example 'send-document'. Every move has one. The list is FAMILIES in src/game/rooms.ts. */
  family?: string;
  /** What the player knows that helps with this job. */
  clues?: Clue[];
  /** Set when the move is shown but cannot be used yet, with the reason. */
  locked?: string;
}

export interface Alert {
  id: string;
  minute: number;
  host: string;
  title: string;
  /** What the tool saw, written the way a real alert reads, then translated. */
  raw: string;
  plain: string;
  severity: 'low' | 'medium' | 'high';
  state: 'new' | 'confirmed' | 'false-alarm' | 'closed';
  /** Host ids named in the text. */
  mentions?: string[];
  /** Checking first is too slow for this one. Cut the machine off, then ask questions. */
  urgent?: boolean;
  /** The person at this machine can settle it in one phone call. */
  ask?: boolean;
  /** What the investigation found. Empty until investigated. */
  finding?: string;
  /** The machine to deal with, when the finding is about another one than the alert. */
  about?: string;
  /** The alert itself was harmless, and somebody was found on that machine all the same. */
  beside?: boolean;
  /** The move that really helps, when the trouble is a stolen name and not a machine. */
  cure?: string;
  /** The move that asks the person whose name was used. */
  ring?: string;
}

/** What a player may know about a machine. Never contains the truth when the player should not have it. */
export interface HostView {
  id: string;
  /** Attacker: discovered yet. Defender: always true. */
  known: boolean;
  status: HostStatus | 'suspicious';
  /** Attacker only. */
  access: 'none' | 'user' | 'admin';
  facts: { label: string; value: string; good?: boolean }[];
}

export interface GameEvent extends SimEvent {
  side: Side;
  /** Host ids named in the text. */
  mentions?: string[];
  /** On the first event after a guided choice: why it was a strong or weak one. */
  feedback?: { good: boolean; text: string; /** The work was fine and a defense stopped it. Neither praise nor blame. */ held?: boolean };
  /** What the city should act out. */
  show?: Show;
  /** The move of the player did not work. The title and the text say why, and nothing on the screen may sound like success. */
  failed?: boolean;
  /** False when it happened out of the player's sight. Shown in the debrief replay. */
  seen: boolean;
}

/** Changes to a room caused by the game. Never holds anything the player should not know. */
export interface RoomState {
  /** Attacker: this machine has not been searched yet, so its valuables stay a mystery. */
  unsearched?: boolean;
  /** Logins already taken from here, by key id. */
  taken?: string[];
  /** Defenses this player knows about. */
  defenses?: DefenseId[];
  /** After encryption: the files here are scrambled. */
  locked?: boolean;
  /** Set for the defender, who works here. Unset for the attacker. */
  staff?: boolean;
  /** The defense list is complete, so a missing one is really missing. */
  certain?: boolean;
  /** Attacker: never been inside this machine. */
  outside?: boolean;
  /** Attacker: which hiding places were searched, and the logins that were really there. */
  seen?: ('memory' | 'files')[];
  found?: string[];
  /** Taken logins that stopped working because the password was changed. */
  changed?: string[];
  /** Attacker: the data here has been packed. */
  copied?: boolean;
  /** What is known about the forgotten contractor account. */
  oldLogin?: 'found' | 'closed' | 'tidy';
  backups?: 'offline' | 'gone';
  /** Old files were moved away from here. */
  cleared?: boolean;
}

export interface TurningPoint {
  minute: number;
  title: string;
  /** What happened, and what would have changed it. */
  lesson: string;
  /** Technique or control id in src/content. */
  learn: string;
  good: boolean;
}

export interface Ending {
  winner: Side;
  title: string;
  summary: string;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  machinesLost: number;
  dataStolen: boolean;
  recoverable: boolean;
  /** Percent of normal work that kept running. */
  uptime: number;
  turningPoints: TurningPoint[];
  /** How it went: clean, with a price, almost, over early, or simply over. */
  outcome?: 'clean' | 'price' | 'near' | 'early' | 'over';
  /** One sentence for grades A, B and C: what stood between this game and a better grade. */
  missed?: string;
  /** What counts in this story, in the order to show it. Shown in place of machines, data, backups and work. */
  facts?: { value: string; label: string }[];
}

/** A consequence in plain words: what happened, and what it costs. */
export interface News {
  title: string;
  text: string;
  /** Labels of moves that were possible before and are not now. */
  lost?: string[];
}

export interface GameView {
  scenario: Scenario;
  side: Side;
  difficulty: Difficulty;
  phase: 'prepare' | 'live' | 'over';
  minute: number;
  hosts: Record<string, HostView>;
  defenses: DefenseId[];
  /** The assignment of this game. Pass its id back to createGame when a saved game is opened again. */
  task: { id: string; title: string; text: string };
  /** The building that matters in this game, and the one where it begins. */
  want: string; start: string;
  /** Four short steps, and how many of them are done. */
  plan: { steps: [string, string, string, string]; done: number };
  /** What is special about this day. Another one in every game, the same for both sides, and it changes what is wise. */
  today: { id: string; title: string; text: string };
  /** Attacker only: something that has just come up and lasts for a while. `fresh` until the player has made a move. */
  now?: { id: string; title: string; text: string; tip: string; until: number; host?: string; fresh?: boolean };
  /** Attacker: stolen logins, in plain words. */
  keys: { id: string; name: string; opens: string }[];
  /** Attacker: 0..100, how close the security team is. Reaching 100 ends it. */
  heat: number;
  alerts: Alert[];
  /** Defender, prepare phase. */
  budget: number;
  uptime: number;
  /** Defender: why work stands still right now, in plain words. Missing while nothing is switched off or broken. */
  toll?: string;
  /** Attacker only: what is left to do. */
  goals?: { id: string; text: string; done: boolean }[];
  /** Attacker only: minutes until the attack is certain to be found. */
  timeLeft?: number;
  /** Attacker only: why waiting is the dangerous choice right now. */
  risk?: string;
  /** Which connections are open right now. False means raised, stopped or blocked. */
  links?: { bridge: boolean; cables: boolean; outside: boolean };
  /** What the other side did since the player's last move, and what it costs. */
  news?: News[];
  /** Things worth a bar on the screen in some stories: trust, money on its way, minutes until a fix. Values run from 0 to 100. */
  meters?: { id: string; label: string; value: number; text: string; good?: boolean }[];
  /** A nudge for guided play. */
  hint?: { text: string; move?: string; /** Nothing is urgent: time may run. */ wait?: boolean; /** Guided play asks before it tells. */ question?: string; /** Three move ids, the best one among them. */ choices?: string[]; };
  /** What this player may know about the inside of each machine. Pass to insideOf. */
  rooms?: Record<string, RoomState>;
  ending?: Ending;
}

export interface Game {
  view(): GameView;
  moves(): Move[];
  /** Plays a move for the player. Time passes and the other side acts. Returns only what is new, in order. */
  play(moveId: string, work?: Work): GameEvent[];
  /** Lets time pass (defender mode runs in real time). */
  advance(minutes: number): GameEvent[];
  /** What a tool for this move will uncover. Asked for when the tool opens. Changes nothing, and matches what play() says for work of 0.5 or better. */
  evidence(moveId: string): Evidence | undefined;
  /** What is always true about a person, by the id of their machine or by first name. */
  habits(personOrHostId: string | undefined): Habits | undefined;
  /** Everything that happened, including what the player could not see. For the debrief. */
  history(): GameEvent[];
}

/** `task` asks for one assignment, for example "classic" for a first game. `avoid` leaves out the one from last time. Unknown ids are ignored. */
export type CreateGame = (options: { scenario: ScenarioId; side: Side; difficulty: Difficulty; seed: number; task?: string; avoid?: string }) => Game;
