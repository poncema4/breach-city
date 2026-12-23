/**
 * A tab that stays open while a new version goes online asks for files that no longer exist, and would quietly lose its tools.
 * So a missing file means: load the new version once, and carry on with the game that was running.
 */
const MARK = 'breach:updated';
const read = () => { try { return Number(sessionStorage.getItem(MARK) ?? 0); } catch { return Date.now(); } };

export function watchForUpdates() {
  addEventListener('vite:preloadError', (e) => {
    if (Date.now() - read() < 60_000) return; // it has just been tried, so the network is the problem and not an update
    e.preventDefault(); try { sessionStorage.setItem(MARK, String(Date.now())); } catch { return; } location.reload();
  });
}

/** True right after such a reload. Asking clears nothing: the time decides. */
export const justUpdated = () => { const t = read(); return t > 0 && Date.now() - t < 45_000; };
