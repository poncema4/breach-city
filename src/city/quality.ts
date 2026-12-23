import { prefs } from '../ui/prefs';

export type Quality = 'low' | 'medium' | 'high';

export interface Settings { /** Most pixels to draw per picture, in millions. Small screens end up sharp, big ones stay fast. */ pixels: number; samples: number; bloom: boolean; mirror: number; mirrorEvery: number; shadows: number; cars: number; ground: number }

export const SETTINGS: Record<Quality, Settings> = {
  high: { pixels: 2.6, samples: 4, bloom: true, mirror: 1024, mirrorEvery: 2, shadows: 2048, cars: 58, ground: 14 },
  medium: { pixels: 1.3, samples: 4, bloom: true, mirror: 512, mirrorEvery: 2, shadows: 1024, cars: 36, ground: 10 },
  low: { pixels: 0.85, samples: 2, bloom: false, mirror: 256, mirrorEvery: 0, shadows: 0, cars: 16, ground: 7 },
};
const ORDER: Quality[] = ['low', 'medium', 'high'];

/** A first guess from what the browser tells us. The governor corrects it once frames are being drawn. */
export function guessQuality(gpu = ''): Quality {
  const forced = new URLSearchParams(location.search).get('quality') ?? prefs.detail;
  if (forced && Object.hasOwn(SETTINGS, forced)) return forced as Quality;
  const cores = navigator.hardwareConcurrency ?? 4, memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
  if (cores <= 4 || memory <= 3) return 'low';
  const shared = /intel|iris|uhd|mali|adreno|powervr|swiftshader|basic render|vega \d|radeon\(tm\) graphics/i.test(gpu); // graphics that borrow the computer's own memory
  return /swiftshader|basic render/i.test(gpu) ? 'low' : phone || shared || memory <= 6 ? 'medium' : 'high';
}

/** Watches real frame times and lowers the detail when the device cannot keep up. It never raises it again, so it cannot flicker. */
export class Governor {
  private total = 0; private count = 0; private skip = 40;
  constructor(public level: Quality, private onChange: (q: Quality, ratio: number) => void) {}
  private squeeze = 1;
  /** A detail level the visitor chose is theirs to keep. Only the resolution may still give way. */
  private readonly chosen = !!prefs.detail;
  frame(ms: number) {
    if (this.skip > 0) { this.skip--; return; }
    if (ms > 250) return; // a hidden tab or a breakpoint, not a slow device
    this.total += ms; this.count++;
    if (this.count < 75) return;
    const mean = this.total / this.count; this.total = this.count = 0;
    if (mean < 29) return;
    const i = ORDER.indexOf(this.level);
    if (i > 0 && !this.chosen) this.level = ORDER[i - 1]; else if (this.squeeze > 0.65) this.squeeze -= 0.15; else return;
    this.skip = 40; this.onChange(this.level, this.squeeze);
  }
}
