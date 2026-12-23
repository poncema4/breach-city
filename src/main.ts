import '@fontsource-variable/overpass';
import '@fontsource-variable/overpass-mono';
import './style.css';
import { createLoader } from './ui/loader';
import { prefs } from './ui/prefs';
import { sound } from './ui/sound';
import { justUpdated, watchForUpdates } from './ui/update';

const params = new URLSearchParams(location.search), capture = (import.meta.env.DEV || import.meta.env.VITE_TOOLS === '1') && params.has('capture'); // for our own test tools, never on the published site
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || prefs.calm;
if (prefs.calm) document.documentElement.dataset.calm = '1';
const canvas = document.querySelector<HTMLCanvasElement>('#city')!;
const loader = createLoader(); watchForUpdates();

async function start() {
  const [{ createCity }, { createApp }] = await Promise.all([import('./city/scene'), import('./ui/app')]);
  // No 3D on this device? The same game runs on a drawn map.
  const flat = async () => { const fresh = canvas.cloneNode() as HTMLCanvasElement; canvas.replaceWith(fresh); return (await import('./city/flat')).createFlatCity(fresh, loader.set); };
  const city = params.has('flat') ? await flat() : await createCity(canvas, loader.set, reduced).catch((e: unknown) => { console.warn('3D is not available, drawing the map instead.', e); return flat(); }), app = createApp(city, reduced);
  if (capture) Object.assign(window, { __breach: { app, city, step: app.step, hostIndex: (await import('./city/playback')).hostIndex } });
  if (capture) { app.step(0.001); await loader.done(); document.documentElement.dataset.ready = '1'; return; }
  let last = performance.now();
  const loop = (now: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; app.step(dt); }; // the next frame is booked first, so one mistake cannot freeze the city
  sound.prepare(); requestAnimationFrame(loop); if (justUpdated()) app.carryOn(); await loader.done();
}

start().catch((e: unknown) => {
  console.error(e);
  loader.fail('The city could not be drawn', 'Something went wrong while loading. Check your connection and refresh the page.');
});
