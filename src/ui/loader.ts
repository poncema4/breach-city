import { h } from './dom';
import './loader.css';

export interface Loader { set(f: number): void; done(): Promise<void>; fail(title: string, text: string): void }

/** How bright a building is, this many milliseconds after its switch was thrown: a catch, a dip, then it holds. */
const warm = (ms: number, calm: boolean) => {
  if (ms <= 0) return 0;
  if (calm) return Math.min(1, ms / 420);
  if (ms < 70) return (ms / 70) * 0.55;
  if (ms < 150) return 0.55 - ((ms - 70) / 80) * 0.4;
  const t = Math.min(1, (ms - 150) / 460); return 0.15 + 0.85 * (1 - (1 - t) ** 3);
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function picture(url: string, first = false): Promise<HTMLImageElement> {
  const img = new Image(); img.decoding = 'async'; img.alt = ''; img.fetchPriority = first ? 'high' : 'auto'; img.src = url; await img.decode(); return img;
}

/**
 * The loading screen: our city asleep at dusk, and one building after another switching on as the real one arrives.
 * Three small files per orientation, made by art/loading: the city asleep, the same picture lit, and a map that says
 * which light reaches which spot (one gray level per building, in lighting order).
 */
export function createLoader(): Loader {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shape = matchMedia('(max-aspect-ratio: 62/100)').matches ? 'tall' : 'wide', file = (part: string) => `/pics/loading-${shape}-${part}.webp`;
  const text = h('p', { class: 'num', 'aria-hidden': 'true' }, '0%'), canvas = h('canvas', { class: 'awake' }), view = h('div', { class: 'view', 'aria-hidden': 'true' }, canvas);
  const words = h('div', { class: 'words' }, h('h1', {}, 'Breach City'), text);
  const root = h('div', { id: 'loader', role: 'status', 'aria-label': 'Loading the city', 'data-shape': shape }, view, words);
  document.querySelector('#app')!.append(root);

  let goal = 0, shown = 0, count = 0, lit = 0, gap = 0, last = 0, frame = 0, hurry = false, over = false;
  let paint: ((levels: number[]) => void) | undefined; const ages: number[] = [];

  void (async () => {
    const sleep = await picture(file('sleep'), true); if (over) return;
    sleep.className = 'asleep'; view.prepend(sleep);
    const [awake, order] = await Promise.all([picture(file('awake')), picture(file('order'))]); if (over) return;
    paint = prepare(canvas, awake, order, (n) => { count = n; });
  })().catch(() => { /* a picture is missing: the dusk colors, the name and the number still do the job */ });

  // Counts only the time it really got to draw, so a long pause in the browser delays the lights instead of skipping them.
  const tick = (now: number) => {
    const dt = Math.min(48, now - (last || now)); last = now;
    shown = Math.max(shown, Math.min(goal, shown + (goal - shown) * Math.min(1, dt / 130) + (hurry ? 0.004 : 0.0008) * dt)); text.textContent = `${Math.round(shown * 100)}%`;
    if (paint) {
      let moving = false; for (let k = 0; k < lit; k++) if (ages[k] < 650) { ages[k] += dt * (hurry ? 2.5 : 1); moving = true; }
      gap += dt;
      while (lit < count && (lit + 0.6) / count <= shown && gap >= (hurry ? 12 : 70)) { ages[lit++] = 1; gap = 0; moving = true; }
      if (moving) paint(ages.map((ms) => warm(ms, calm)));
    }
    if (!over) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return {
    set(f) { goal = Math.max(goal, Math.min(1, f)); },
    async done() {
      goal = 1; hurry = true; const start = performance.now();
      // Let the last lights come on, but never hold a ready city back for long.
      while (performance.now() - start < 800 && !(shown > 0.995 && (!paint || (lit === count && ages[count - 1] >= 600)))) await wait(40);
      await wait(calm ? 60 : 120); view.style.transform = getComputedStyle(view).transform; root.classList.add('gone'); await wait(calm ? 60 : 1250);
      over = true; cancelAnimationFrame(frame); root.remove(); canvas.width = canvas.height = 0;
    },
    fail(title, body) {
      over = true; cancelAnimationFrame(frame); root.classList.add('failed'); root.removeAttribute('aria-label'); root.setAttribute('role', 'alert');
      words.replaceChildren(h('h1', {}, title), h('p', { class: 'fail' }, body));
    },
  };
}

/** Sets up the lit layer: the small map becomes a soft mask with one brightness per building, and the lit picture shows through it. */
function prepare(canvas: HTMLCanvasElement, awake: HTMLImageElement, order: HTMLImageElement, found: (n: number) => void): (levels: number[]) => void {
  const box = canvas.getBoundingClientRect(), need = Math.max(box.width / awake.naturalWidth, box.height / awake.naturalHeight) * Math.min(2, devicePixelRatio), scale = Math.min(1, need || 1);
  canvas.width = Math.round(awake.naturalWidth * scale); canvas.height = Math.round(awake.naturalHeight * scale);
  const mask = document.createElement('canvas'); mask.width = order.naturalWidth; mask.height = order.naturalHeight;
  const ctx = canvas.getContext('2d')!, m = mask.getContext('2d', { willReadFrequently: true })!; m.drawImage(order, 0, 0);
  const data = m.getImageData(0, 0, mask.width, mask.height), px = data.data, who = new Uint8Array(px.length / 4); let n = 0;
  for (let i = 0; i < who.length; i++) { who[i] = Math.round((px[i * 4] - 5) / 10); n = Math.max(n, who[i] + 1); }
  found(n); ctx.imageSmoothingQuality = 'high';
  const alpha = new Uint8Array(256);
  return (levels) => {
    alpha.fill(0); levels.forEach((v, k) => { alpha[k] = v * 255; });
    for (let i = 0; i < who.length; i++) px[i * 4 + 3] = alpha[who[i]];
    m.putImageData(data, 0, 0);
    ctx.globalCompositeOperation = 'copy'; ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(awake, 0, 0, canvas.width, canvas.height);
  };
}
