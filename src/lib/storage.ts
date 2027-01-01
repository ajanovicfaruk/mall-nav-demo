import type { Mall } from '../data/mall';
import { malls } from '../data/malls';
import { themes, type ThemeId } from '../theme';

// Private browsing can block storage; the app must still work then.
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* not saved */ }
};

/** Each mall remembers its own car. The first keeps the original name, so cars saved earlier are still there. */
const carKey = (mall: Mall) => (mall === malls[0] ? 'mall-demo.car' : `mall-demo.car.${mall.id}`);
export const loadCar = (mall: Mall) => { const v = read(carKey(mall)); return v && mall.pillarById.has(v) ? v : null; };
export const saveCar = (mall: Mall, id: string | null) => write(carKey(mall), id);
export const loadTheme = (): ThemeId => { const v = read('mall-demo.theme'); return v && Object.hasOwn(themes, v) ? (v as ThemeId) : 'light'; };
export const saveTheme = (id: ThemeId) => write('mall-demo.theme', id);

export const linkTo = (mall: Mall, place?: string) => `/${mall.linkPrefix}${place ? `at/${place}` : ''}`;

/** Reads #/at/PLACE (demo 1) or #/long/at/PLACE (demo 2). `unknown` is set when a link names a place that does not exist. */
export function readHash(hash: string): { mall: Mall; id: string; unknown: boolean } {
  const path = hash.replace(/^#\/?/, '').toLowerCase();
  const mall = malls.find((m) => m.linkPrefix && `${path}/`.startsWith(m.linkPrefix)) ?? malls[0];
  const m = /^at\/([^/?]+)/.exec(path.slice(mall.linkPrefix.length));
  if (!m) return { mall, id: mall.start, unknown: false };
  return mall.anchorById.has(m[1]) ? { mall, id: m[1], unknown: false } : { mall, id: mall.start, unknown: true };
}
