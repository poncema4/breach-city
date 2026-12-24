import type { SimEvent, SimResult } from '../sim/types';
import { HOSTS } from '../sim/world';
import { BRIDGES, CABLES, lotOf, route, type Route } from './layout';

/** Turns events into film: what the city looks like at any second. */

export interface Beat {
  event: SimEvent; start: number; duration: number;
  /** Seconds after start when the attack arrives and effects begin. */
  arrive: number;
  path?: Route;
  /** How far along the path it gets. Shorter than the path when something stops it. */
  reach: number;
  lifts?: string;
}

export interface HostLook {
  infected: number; dark: number; damaged: number; isolated: number; pulse: number; shield: number;
  /** Not discovered yet. */
  fog: number;
  /** Something looks wrong here, but nobody has checked. */
  suspicious: number;
  /** Sliced open, or cleared out of the camera's way. */
  cut: number;
  /** 1: an unchecked alert. 2: a known intruder. */
  beacon: number;
}
export interface TrailView { beat: number; head: number; glow: number }
export interface CityView { hosts: HostLook[]; trails: TrailView[]; lift: Record<string, number>; beat: number; minutes: number }

const HOST_INDEX = new Map(HOSTS.map((h, i) => [h.id, i]));
export const hostIndex = (id: string) => HOST_INDEX.get(id)!;
export const blankLook = (): HostLook => ({ infected: 0, dark: 0, damaged: 0, isolated: 0, pulse: 0, shield: 0, fog: 0, suspicious: 0, cut: 0, beacon: 0 });

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const LEAD_IN = 1.5;
const TAIL = 3;
const BLOCKING = new Set(['segmentation', 'network-isolation']);

/** A wave rolls outward from where it was ordered, street by street. */
export function rolling(event: SimEvent): SimEvent {
  if (event.effects.length <= 8 || !event.from || event.from === 'internet') return event;
  const c = lotOf(event.from), far = event.effects.map((e) => { const l = lotOf(e.host); return Math.hypot(l.cx - c.cx, l.cz - c.cz, l.y - c.y); }), most = Math.max(...far, 1);
  return { ...event, effects: event.effects.map((e, i) => ({ ...e, order: far[i] / most })) };
}

export function makeBeat(given: SimEvent, start: number, pace = 1): Beat {
  const event = rolling(given);
  const travels = !!event.from && !!event.to && event.to !== 'internet' && event.from !== event.to;
  const outward = event.to === 'internet' && !!event.from && event.from !== 'internet';
  let path = travels ? route(event.from!, event.to!) : undefined;
  if (outward) { const r = route('internet', event.from!); path = { points: [...r.points].reverse(), length: r.length, bridges: [] }; }
  const wave = event.effects.length > 8;
  const duration = (wave ? 9 : event.from === 'internet' || outward ? 5.5 : path ? 3.2 + Math.min(1.6, path.length / 130) : 3.4) * pace;
  let reach = path?.length ?? 0;
  let lifts: string | undefined;
  if (event.outcome === 'blocked' && path) {
    const crossing = event.by && BLOCKING.has(event.by) ? path.bridges.at(-1) : undefined;
    if (crossing) { reach = crossing.start - 1.5; lifts = crossing.id; } else reach = Math.max(0, path.length - 1);
  }
  return { event, start, duration, arrive: path ? duration * 0.52 : 0.5 * pace, path, reach, lifts };
}

/** A list of beats that can keep growing while it plays. */
export class Timeline {
  readonly beats: Beat[] = [];
  /** Changes when beats are added, so the city knows to draw new trails. */
  version = 0;
  get end(): number { const b = this.beats.at(-1); return b ? b.start + b.duration : LEAD_IN; }

  append(event: SimEvent, now: number, pace = 1): Beat {
    const beat = makeBeat(event, Math.max(now, this.end), pace);
    this.beats.push(beat); this.version++;
    return beat;
  }

  beatAt(t: number): number {
    let lo = -1, hi = this.beats.length - 1;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (this.beats[mid].start <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }

  at(t: number, applyEffects = true): CityView {
    const hosts = HOSTS.map(blankLook);
    const trails: TrailView[] = [];
    const lift: Record<string, number> = Object.fromEntries([...BRIDGES, ...CABLES].map((b) => [b.id, 0]));
    const newest = this.beatAt(t);

    for (let i = 0; i <= newest; i++) {
      const b = this.beats[i], s = t - b.start, { event } = b;
      if (b.path) {
        const head = smooth(s / b.arrive) * b.reach;
        // Old trails stay as embers, and fade away once the story has moved on.
        const fade = event.outcome === 'success' ? 0.34 * (1 - smooth((newest - i - 7) / 4)) : 0;
        const glow = Math.max(fade, 1 - smooth((s - b.duration) / 1.2) * (1 - fade));
        if (glow > 0.01) trails.push({ beat: i, head, glow });
      }
      const target = event.to && event.to !== 'internet' ? hosts[hostIndex(event.to)] : undefined;
      if (target && s < b.duration + 0.6) {
        const amount = smooth((s - b.arrive * 0.8) / 0.4) * (1 - smooth((s - b.duration) / 0.6));
        if (event.outcome === 'blocked' && !b.lifts) target.shield = Math.max(target.shield, amount);
        else if (event.outcome !== 'blocked') target.pulse = Math.max(target.pulse, amount);
      }
      if (b.lifts) lift[b.lifts] = Math.max(lift[b.lifts], smooth((s - b.arrive * 0.45) / 1.1) * (1 - smooth((s - b.duration + 0.5) / 1.1)));
      if (!applyEffects) continue;
      const spread = Math.max(0, b.duration - b.arrive - 1.4);
      for (const e of event.effects) {
        const h = hosts[hostIndex(e.host)], k = smooth((s - b.arrive - (e.order ?? 0) * spread) / 1.3);
        if (e.status === 'compromised') h.infected = Math.max(h.infected, k);
        else if (e.status === 'encrypted') h.dark = Math.max(h.dark, k);
        else if (e.status === 'damaged') h.damaged = Math.max(h.damaged, k);
        else if (e.status === 'isolated') { h.isolated = Math.max(h.isolated, k); h.infected *= 1 - k; }
        else for (const key of ['infected', 'dark', 'damaged', 'isolated'] as const) h[key] *= 1 - k; // healed
      }
    }

    let minutes = 0;
    if (newest >= 0) {
      const b = this.beats[newest], before = newest ? this.beats[newest - 1].event.at : b.event.at;
      minutes = before + (b.event.at - before) * smooth((t - b.start) / 0.9);
    }
    return { hosts, trails, lift, beat: newest, minutes };
  }
}

/** A finished attack, ready to be watched and rewound. */
export class Playback extends Timeline {
  readonly length: number;
  constructor(readonly result: Pick<SimResult, 'events'>) {
    super();
    for (const event of result.events) this.append(event, 0);
    this.length = this.end + TAIL;
  }
  /** In a finished story the clock shows the minute of the moment on the screen, also right after a jump and while it stands still. */
  override at(t: number, applyEffects = true): CityView { const v = super.at(t, applyEffects); return v.beat < 0 ? v : { ...v, minutes: this.beats[v.beat].event.at }; }
}

export type LiveStatus = 'healthy' | 'compromised' | 'encrypted' | 'damaged' | 'isolated' | 'suspicious';
interface Goal { status: LiveStatus; known: boolean }

/** The city during play. Events travel as beats, and each building eases toward what the player knows about it. */
export class LiveCity {
  readonly timeline = new Timeline();
  time = 0;
  private looks = HOSTS.map(blankLook);
  private goals: Goal[] = HOSTS.map(() => ({ status: 'healthy', known: true }));
  private queue: { at: number; run: () => void }[] = [];
  /** Bridges and cable cars someone is holding shut. */
  held = new Set<string>();

  /** True while something is still on its way through the streets. */
  get busy(): boolean { const b = this.timeline.beats.at(-1); return !!b && this.time < b.start + b.arrive + 0.25; }

  reset(status: (i: number) => Goal) { this.goals = HOSTS.map((_, i) => status(i)); this.looks = HOSTS.map((_, i) => ({ ...blankLook(), fog: this.goals[i].known ? 0 : 1 })); }

  /** Shows new events one after another, then settles on the state the player should see. */
  push(events: SimEvent[], status: (i: number) => Goal, pace = 0.8, onBeat?: (e: SimEvent) => void) {
    for (const e of events) {
      const beat = this.timeline.append(e, this.time, pace), hit = beat.start + beat.arrive;
      if (onBeat) this.queue.push({ at: beat.start, run: () => onBeat(e) });
      const spread = Math.max(0, beat.duration - beat.arrive - 1.4);
      for (const f of beat.event.effects) this.queue.push({ at: hit + (f.order ?? 0) * spread, run: () => { this.goals[hostIndex(f.host)] = { status: f.status, known: true }; } });
    }
    const last = this.timeline.beats.at(-1), wave = events.some((e) => e.effects.length > 8);
    const settle = events.length && last ? last.start + (wave ? last.duration : last.arrive + 0.05) : this.time;
    const final = HOSTS.map((_, i) => status(i));
    this.queue.push({ at: settle, run: () => { this.goals = final; } });
    this.queue.sort((a, b) => a.at - b.at);
  }

  step(dt: number): CityView {
    this.time += dt;
    while (this.queue.length && this.queue[0].at <= this.time) this.queue.shift()!.run();
    const v = this.timeline.at(this.time, false), k = 1 - Math.exp(-dt * 3.2);
    this.looks.forEach((h, i) => {
      const g = this.goals[i], to = (key: 'infected' | 'dark' | 'damaged' | 'isolated' | 'suspicious' | 'fog', on: boolean) => { h[key] += ((on ? 1 : 0) - h[key]) * k; };
      to('infected', g.status === 'compromised'); to('dark', g.status === 'encrypted'); to('damaged', g.status === 'damaged');
      to('isolated', g.status === 'isolated'); to('suspicious', g.status === 'suspicious'); to('fog', !g.known);
      const from = v.hosts[i]; from.infected = h.infected; from.dark = h.dark; from.damaged = h.damaged; from.isolated = h.isolated; from.suspicious = h.suspicious; from.fog = h.fog;
    });
    for (const id of this.held) v.lift[id] = this.hold(id, true, dt);
    for (const id of this.easing.keys()) if (!this.held.has(id)) v.lift[id] = Math.max(v.lift[id], this.hold(id, false, dt));
    return v;
  }
  private easing = new Map<string, number>();
  private hold(id: string, up: boolean, dt: number): number {
    const now = this.easing.get(id) ?? 0, next = clamp01(now + (up ? dt : -dt) / 1.4);
    if (next === 0 && !up) this.easing.delete(id); else this.easing.set(id, next);
    return smooth(next);
  }
}
