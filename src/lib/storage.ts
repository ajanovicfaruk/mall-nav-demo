import { anchorById, DEFAULT_ANCHOR, pillarById } from '../data/mall';
import { themes, type ThemeId } from '../theme';

// Private browsing can block storage; the app must still work then.
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* not saved */ }
};

export const loadCar = () => { const v = read('mall-demo.car'); return v && pillarById.has(v) ? v : null; };
export const saveCar = (id: string | null) => write('mall-demo.car', id);
export const loadTheme = (): ThemeId => { const v = read('mall-demo.theme'); return v && Object.hasOwn(themes, v) ? (v as ThemeId) : 'light'; };
export const saveTheme = (id: ThemeId) => write('mall-demo.theme', id);

/** Reads /#/at/ANCHOR_ID. `unknown` is set when a link names a place that does not exist. */
export function readHash(hash: string): { id: string; unknown: boolean } {
  const m = /^#\/at\/([^/?]+)/.exec(hash);
  if (!m) return { id: DEFAULT_ANCHOR, unknown: false };
  const id = m[1].toLowerCase();
  return anchorById.has(id) ? { id, unknown: false } : { id: DEFAULT_ANCHOR, unknown: true };
}
