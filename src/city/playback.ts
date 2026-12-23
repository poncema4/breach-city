import type { SimEvent, SimResult } from '../sim/types';
import { HOSTS } from '../sim/world';
import { BRIDGES, route, type Route } from './layout';

/** Turns a finished simulation into a film: what the city looks like at any second. A pure function of time. */

export interface Beat {
  event: SimEvent; start: number; duration: number;
  /** Seconds after start when the attack arrives and effects begin. */
  arrive: number;
  path?: Route;
  /** How far along the path it gets. Shorter than the path when something stops it. */
  reach: number;
  lifts?: string;
}

export interface HostView { infected: number; dark: number; damaged: number; isolated: number; pulse: number; shield: number }
export interface TrailView { beat: number; head: number; glow: number }
export interface CityView {
  hosts: HostView[]; trails: TrailView[]; lift: Record<string, number>;
  beat: number; minutes: number;
}

const HOST_INDEX = new Map(HOSTS.map((h, i) => [h.id, i]));
export const hostIndex = (id: string) => HOST_INDEX.get(id)!;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const LEAD_IN = 1.5;
const TAIL = 3;

export class Playback {
  readonly beats: Beat[] = [];
  readonly length: number;

  constructor(readonly result: SimResult) {
    let t = LEAD_IN;
    for (const event of result.events) {
      const travels = !!event.from && !!event.to && event.from !== event.to;
      const path = travels ? route(event.from!, event.to!) : undefined;
      const wave = event.effects.length > 8;
      const duration = wave ? 9 : event.from === 'internet' ? 5.5 : travels ? 3.2 + Math.min(1.6, path!.length / 130) : 3.4;
      const arrive = path ? duration * 0.52 : 0.5;
      let reach = path?.length ?? 0;
      let lifts: string | undefined;
      if (event.outcome === 'blocked' && path) {
        const crossing = event.by === 'segmentation' ? path.bridges.at(-1) : undefined;
        if (crossing) { reach = crossing.start - 1.5; lifts = crossing.id; } else reach = Math.max(0, path.length - 1);
      }
      this.beats.push({ event, start: t, duration, arrive, path, reach, lifts });
      t += duration;
    }
    this.length = t + TAIL;
  }

  beatAt(t: number): number {
    let i = -1;
    while (i + 1 < this.beats.length && this.beats[i + 1].start <= t) i++;
    return i;
  }

  at(t: number): CityView {
    const hosts: HostView[] = HOSTS.map(() => ({ infected: 0, dark: 0, damaged: 0, isolated: 0, pulse: 0, shield: 0 }));
    const trails: TrailView[] = [];
    const lift: Record<string, number> = Object.fromEntries(BRIDGES.map((b) => [b.id, 0]));

    this.beats.forEach((b, i) => {
      const s = t - b.start;
      if (s < 0) return;
      const { event } = b;
      if (b.path) {
        const head = smooth(s / b.arrive) * b.reach;
        const fade = event.outcome === 'success' ? 0.34 : 0;
        trails.push({ beat: i, head, glow: Math.max(fade, 1 - smooth((s - b.duration) / 1.2) * (1 - fade)) });
      }
      const target = event.to && event.to !== 'internet' ? hosts[hostIndex(event.to)] : undefined;
      if (target && s < b.duration + 0.6) {
        const amount = smooth((s - b.arrive * 0.8) / 0.4) * (1 - smooth((s - b.duration) / 0.6));
        if (event.outcome === 'blocked' && !b.lifts) target.shield = Math.max(target.shield, amount);
        else if (event.outcome !== 'blocked') target.pulse = Math.max(target.pulse, amount);
      }
      if (b.lifts) {
        const hold = b.duration - 0.5; // back down before allowed traffic needs it
        lift[b.lifts] = Math.max(lift[b.lifts], smooth((s - b.arrive * 0.45) / 1.1) * (1 - smooth((s - hold) / 1.1)));
      }
      const spread = Math.max(0, b.duration - b.arrive - 1.4);
      for (const e of event.effects) {
        const h = hosts[hostIndex(e.host)];
        const k = smooth((s - b.arrive - (e.order ?? 0) * spread) / 1.3);
        if (e.status === 'compromised') h.infected = Math.max(h.infected, k);
        else if (e.status === 'encrypted') h.dark = Math.max(h.dark, k);
        else if (e.status === 'damaged') h.damaged = Math.max(h.damaged, k);
        else if (e.status === 'isolated') { h.isolated = Math.max(h.isolated, k); h.infected *= 1 - k; }
      }
    });

    const beat = this.beatAt(t);
    let minutes = 0;
    if (beat >= 0) {
      const b = this.beats[beat], before = beat ? this.beats[beat - 1].event.at : b.event.at;
      minutes = before + (b.event.at - before) * smooth((t - b.start) / 0.9);
    }
    return { hosts, trails, lift, beat, minutes };
  }
}
