import { CATEGORY_NAME, type Shop } from '../data/mall';

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, '').trim();

/** Number of typing mistakes between a query and the start of a word. */
function typos(q: string, word: string): number {
  let row = Array.from({ length: word.length + 1 }, (_, i) => i);
  for (let i = 1; i <= q.length; i++) {
    const next = [i];
    for (let j = 1; j <= word.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (q[i - 1] === word[j - 1] ? 0 : 1));
    row = next;
  }
  return Math.min(...row);
}

export function searchShops(shops: Shop[], query: string): Shop[] {
  const q = norm(query);
  const byName = [...shops].sort((a, b) => a.name.localeCompare(b.name));
  if (!q) return byName;
  const scored = byName.map((p) => {
    const name = norm(p.name);
    const about = norm(`${p.sells} ${CATEGORY_NAME[p.category]}`);
    const words = `${name} ${about}`.split(' ');
    let score = 0;
    if (name.startsWith(q)) score = 5;
    else if (name.includes(q)) score = 4;
    else if (` ${about}`.includes(` ${q}`)) score = 3;
    else if (about.includes(q)) score = 2;
    else if (q.length >= 4 && words.some((w) => typos(q, w) <= (q.length >= 7 ? 2 : 1))) score = 1;
    return { p, score };
  });
  return scored.filter((r) => r.score).sort((a, b) => b.score - a.score).map((r) => r.p);
}
