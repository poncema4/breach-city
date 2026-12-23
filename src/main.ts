import '@fontsource-variable/overpass';
import '@fontsource-variable/overpass-mono';
import './style.css';
import { createLoader } from './ui/loader';

const params = new URLSearchParams(location.search), capture = params.has('capture');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector<HTMLCanvasElement>('#city')!;
const loader = createLoader();

async function start() {
  const [{ createCity }, { createApp }] = await Promise.all([import('./city/scene'), import('./ui/app')]);
  const city = await createCity(canvas, loader.set, reduced), app = createApp(city, reduced);
  if (import.meta.env.DEV || capture) Object.assign(window, { __breach: { app, city, step: app.step, hostIndex: (await import('./city/playback')).hostIndex } });
  if (capture) { app.step(0.001); await loader.done(); document.documentElement.dataset.ready = '1'; return; }
  let last = performance.now();
  const loop = (now: number) => { app.step(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop); await loader.done();
}

start().catch((e: unknown) => {
  console.error(e);
  loader.fail('The city could not be drawn', 'This page needs WebGL, which draws 3D pictures in the browser. Try a newer browser, or turn on hardware acceleration in its settings.');
});
