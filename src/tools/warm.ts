/** Fetches the pictures of the tools one after the other while the player looks at the city, so no tool ever opens with an empty frame. */
export function warm(addresses: string[]): void {
  if (typeof Image === 'undefined' || typeof document === 'undefined' || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const list = addresses.filter((a) => !a.startsWith('data:')), soon = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 60));
  const next = () => { const src = list.shift(); if (!src) return; const img = new Image(); img.fetchPriority = 'low'; img.onload = img.onerror = () => { soon(next); }; img.src = src; };
  for (let line = 0; line < 3; line++) window.setTimeout(next, 700);
}
