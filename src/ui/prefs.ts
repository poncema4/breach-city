/** What a visitor chose, kept on their own device. Private windows may refuse storage, and then everything still works. */
export const store = {
  get(key: string): string | null { try { return localStorage.getItem(`breach:${key}`); } catch { return null; } },
  set(key: string, value: string | null) { try { if (value === null) localStorage.removeItem(`breach:${key}`); else localStorage.setItem(`breach:${key}`, value); } catch { /* private window */ } },
  list(key: string): string[] { try { const v = JSON.parse(store.get(key) ?? '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } },
  add(key: string, value: string) { const all = store.list(key); if (!all.includes(value)) store.set(key, JSON.stringify([...all, value])); },
};

const level = (key: string, usual: number) => { const v = Number(store.get(key) ?? NaN); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : usual; };
export const prefs = {
  get music() { return level('music', 0.6); }, set music(v: number) { store.set('music', String(v)); },
  get effects() { return level('effects', 0.7); }, set effects(v: number) { store.set('effects', String(v)); },
  /** Empty means: the city decides for itself. */
  get detail() { const v = store.get('detail'); return v === 'low' || v === 'medium' || v === 'high' ? v : ''; }, set detail(v: '' | 'low' | 'medium' | 'high') { store.set('detail', v || null); },
  get calm() { return store.get('calm') === 'yes'; }, set calm(v: boolean) { store.set('calm', v ? 'yes' : null); },
};
