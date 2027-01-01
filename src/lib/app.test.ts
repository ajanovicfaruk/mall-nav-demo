import { beforeEach, describe, expect, it } from 'vitest';
import { halden } from '../data/halden';
import { malls } from '../data/malls';
import type { P } from '../data/mall';
import { skerrow } from '../data/skerrow';
import { whitelines } from '../data/whitelines';
import { promoFor, routerFor } from './route';
import { searchShops as search } from './search';
import { linkTo, loadCar, readHash, saveCar } from './storage';

const { shops } = halden;
const findRoute = routerFor(halden), findLong = routerFor(skerrow);
const searchShops = (q: string) => search(shops, q);

describe.each(malls.filter((m) => !m.free))('$name', ({ shops, pillars, anchors, walkways, wells, levelIds, footprint, zones }) => {
  it('has no duplicate ids', () => {
    expect(new Set(anchors.map((a) => a.id)).size).toBe(anchors.length);
    expect(new Set(pillars.map((p) => p.label)).size).toBe(pillars.length);
  });
  it('has no overlapping shops, and no walkway cutting through one', () => {
    for (const a of shops) {
      const [x0, z0, x1, z1] = a.rect;
      expect(x0 >= -footprint.w / 2 && x1 <= footprint.w / 2 && z0 >= -footprint.d / 2 && z1 <= footprint.d / 2, `${a.id} outside`).toBe(true);
      for (const b of shops) if (a !== b && a.level === b.level)
        expect(x0 >= b.rect[2] || x1 <= b.rect[0] || z0 >= b.rect[3] || z1 <= b.rect[1], `${a.id}/${b.id}`).toBe(true);
      for (const w of walkways[a.level])
        expect(w[0] >= x1 || w[2] <= x0 || w[1] >= z1 || w[3] <= z0, `${a.id} on walkway ${w}`).toBe(true);
    }
  });
  it('has no walkway through parking bays, and each pillar in its zone', () => {
    for (const q of zones) for (const b of q.bays) for (const [wx0, wz0, wx1, wz1] of walkways[q.level])
      expect(wx0 >= b.x1 || wx1 <= b.x0 || wz0 >= b.z0 + b.count * 2.5 || wz1 <= b.z0, `${q.id}: ${[wx0, wz0, wx1, wz1]}`).toBe(true);
    for (const p of pillars) {
      const [x0, z0, x1, z1] = zones.find((q) => q.id === p.zone)!.rect;
      expect(p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1, p.label).toBe(true);
    }
  });
  it('crosses open wells only by bridge', () => {
    for (const l of levelIds) for (const w of wells[l] ?? []) {
      for (const p of shops.filter((q) => q.level === l))
        expect(p.rect[0] >= w.x1 || p.rect[2] <= w.x0 || p.rect[1] >= w.z1 || p.rect[3] <= w.z0, `${p.id} in a well`).toBe(true);
      const over = walkways[l].filter((k) => k[0] < w.x1 && k[2] > w.x0 && k[1] < w.z1 && k[3] > w.z0);
      expect(over.map((k) => [k[1], k[3]])).toEqual([[w.bridge, w.bridge]]);
    }
  });
});

describe('the real building', () => {
  const free = whitelines.free!;
  const inside = ([x, z]: P, poly: P[]) => poly.reduce((v, a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !v : v;
  }, false);
  /** Problems on one floor, found by looking at every half metre */
  const scan = (level: string) => {
    const bad = new Set<string>();
    const blocks = [
      ...whitelines.shops.filter((p) => p.level === level).map((p) => ({ id: p.id, poly: p.poly! })),
      ...free.solids[level].map((poly, i) => ({ id: `solid ${i}`, poly })),
      ...free.voids[level].map((poly, i) => ({ id: `void ${i}`, poly })),
    ];
    for (let x = -86; x < 86; x += 0.5) for (let z = -88; z < 89; z += 0.5) {
      const here = blocks.filter((b) => inside([x + 0.01, z + 0.01], b.poly)).map((b) => b.id);
      if (here.length > 1) bad.add(here.join(' overlaps '));
      if (here.length && !inside([x, z], free.outline[level])) bad.add(`${here[0]} outside`);
    }
    for (const [x0, z0, x1, z1] of whitelines.walkways[level]) {
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 4);
      for (let i = 0; i <= n; i++) {
        const p: P = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
        for (const b of blocks) if (inside(p, b.poly)) bad.add(`walkway ${[x0, z0, x1, z1]} through ${b.id}`);
        if (!inside(p, free.outline[level])) bad.add(`walkway ${[x0, z0, x1, z1]} outside`);
      }
    }
    return [...bad];
  };
  it.each(whitelines.levelIds)('has nothing overlapping or blocked on %s', (level) => expect(scan(level)).toEqual([]));
  it('has unique ids, and bays and pillars that leave the walkways free', () => {
    expect(new Set(whitelines.anchors.map((a) => a.id)).size).toBe(whitelines.anchors.length);
    for (const q of whitelines.zones) {
      expect(q.bays.length, q.id).toBeGreaterThan(3);
      expect(whitelines.pillars.filter((p) => p.zone === q.id).length, q.id).toBeGreaterThan(5);
      for (const b of q.bays) for (const [x0, z0, x1, z1] of whitelines.walkways[q.level])
        expect(x0 >= b.x1 || x1 <= b.x0 || Math.min(z0, z1) >= b.z0 + b.count * 2.5 || Math.max(z0, z1) <= b.z0).toBe(true);
    }
  });
  it('has every door and lift a short, open step from a walkway', () => {
    const go = routerFor(whitelines);
    const bad = new Set<string>();
    for (const p of whitelines.shops) {
      const r = go(p.id, p.level === 'l3' ? 'cinema-foyer' : p.level === 'l2' ? 'food-hall' : 'heart');
      if (!r) { bad.add(`${p.id} no route`); continue; }
      const [a, b] = r.legs[0].points;
      const n = 40;
      for (let i = 2; i <= n; i++) {
        const at: P = [a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n];
        for (const q of [...whitelines.shops.filter((s) => s.level === p.level).map((s) => s.poly!), ...free.voids[p.level], ...free.solids[p.level]])
          if (Math.hypot(at[0] - a.x, at[1] - a.z) > 0.4 && inside(at, q)) bad.add(`${p.id} ${[a.x + 84, a.z - 87.5, b.x + 84, b.z - 87.5].map(Math.round)}`);
      }
    }
    expect([...bad]).toEqual([]);
  });
  it('gives sensible directions', () => {
    const say = (a: string, b: string, free = false) => routerFor(whitelines)(a, b, free)!.steps.map((s) => s.text);
    expect(say('main-entrance', 'yarlside').join()).toContain('escalators 1');
    expect(say('south-entrance', 'cinema-screen-3', true).join()).toContain('lift 1');
  });
});

describe('the long mall', () => {
  it('is five times as long as it is wide, with parking below and above two shop floors', () => {
    expect(skerrow.footprint.d / skerrow.footprint.w).toBe(5);
    expect(skerrow.levelIds.map((l) => (skerrow.isParking(l) ? 'P' : 'S')).join('')).toBe('PPSSPP');
    expect(skerrow.shops).toHaveLength(52);
    // A zone letter must not be mistaken for a floor button
    for (const z of skerrow.zones) expect(skerrow.levels.some((l) => l.short[0] === z.id), z.id).toBe(false);
  });
  it('keeps every shop door and parking pillar close to a lift', () => {
    for (const a of [...skerrow.shops.map((p) => p.id), ...skerrow.pillars.map((p) => p.id)]) {
      const { level } = skerrow.anchorById.get(a)!;
      const nearest = Math.min(...skerrow.cores.map((c) => findLong(a, skerrow.liftId(c, level))!.metres));
      expect(nearest, a).toBeLessThanOrEqual(45);
    }
  });
  it('has six ways in on foot, and keeps walkers off the car ramps', () => {
    expect(skerrow.places.filter((p) => p.sign)).toHaveLength(6);
    for (const [l, ramps] of Object.entries(skerrow.ramps!)) for (const q of ramps)
      expect(skerrow.walkways[l].some(([x0, z0, x1, z1]) => z0 === z1 && z0 === q.z && Math.max(Math.abs(x0), Math.abs(x1)) > 16)).toBe(false);
  });
  it('sends people to the lift or escalator that suits the trip', () => {
    const said = (a: string, b: string) => findLong(a, b)!.steps.map((s) => s.text).join('; ');
    expect(said('main-entrance', 'yarrowgate')).toContain('to escalators 1');
    expect(said('north-entrance', 'zennor-hall')).toContain('to escalators 5');
    expect(said('pillar-s1', 'lanternfield')).toContain('to lift 5');
    expect(said('west-entrance-2', 'fennelby')).toContain('lift 4');
    expect(said('bridge-south', 'yewbarrow')).toContain('the bridge');
  });
});

describe('search', () => {
  it('finds by name, product, category and with a typo', () => {
    expect(searchShops('quill')[0].id).toBe('quillmoor');
    expect(searchShops('SHOES')[0].id).toBe('strideling');
    expect(searchShops('coffee')[0].id).toBe('kettlewren');
    expect(searchShops('nib and')[0].id).toBe('nib-and-tallow');
    expect(searchShops('petalun')[0].id).toBe('petalune');
    expect(searchShops('harowbit')[0].id).toBe('harrowbit');
    expect(searchShops('cinema')[0].id).toBe('vesperlight');
    expect(searchShops('')).toHaveLength(45);
    expect(searchShops('zzzzzz')).toHaveLength(0);
  });
});

describe('routing', () => {
  it('uses the escalator for one floor and the lift for several', () => {
    const exits = (a: string, b: string) => findRoute(a, b)!.legs.map((l) => l.exit).filter(Boolean);
    expect(exits('atrium', 'copperjay')).toEqual(['escalator']);
    expect(exits('main-entrance', 'vesperlight')).toEqual(['lift']);
    expect(exits('pillar-k3', 'cloudberry')).toEqual(['lift']);
    expect(findRoute('pillar-k3', 'cloudberry')!.steps.map((s) => s.text)).toContain('Take the lift up to Level 2');
    expect(findRoute('main-entrance', 'pillar-f1')!.steps.some((s) => s.text.includes('down to Parking P2'))).toBe(true);
  });
  it('says when a route crosses a bridge', () => {
    for (const [a, b] of [['bridge-u1', 'clavette'], ['bridge-u2', 'dolcetrine'], ['tassel-and-thorn', 'clavette'], ['vesperlight', 'pipkin-hall'], ['noodlewarren', 'dolcetrine']])
      expect(findRoute(a, b)!.steps.some((s) => s.text.includes('the bridge')), `${a} to ${b}`).toBe(true);
  });
  it('gives the right turns', () => {
    // In at the front, left along the front walkway, right up the west walkway, shop on the left.
    const r = findRoute('main-entrance', 'quillmoor')!;
    expect(r.steps.map((s) => s.kind)).toEqual(['walk', 'left', 'right', 'arrive']);
    expect(r.steps.at(-1)!.text).toBe('Quillmoor is on your left');
  });
  it('only promotes a shop the route passes, never the destination', () => {
    for (const p of shops) {
      const r = findRoute('main-entrance', p.id);
      const promo = promoFor(r);
      if (promo) { expect(promo.promo).toBeTruthy(); expect(promo.id).not.toBe(p.id); expect(r!.passes).toContain(promo); }
    }
  });
});

describe('links and saved parking', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) };
  });
  it('reads /#/at/ID and falls back safely', () => {
    expect(readHash('#/at/atrium')).toEqual({ mall: halden, id: 'atrium', unknown: false });
    expect(readHash('#/at/PILLAR-B3').id).toBe('pillar-b3');
    expect(readHash('#/at/nope')).toEqual({ mall: halden, id: 'food-terrace', unknown: true });
    expect(readHash('')).toEqual({ mall: halden, id: 'food-terrace', unknown: false });
  });
  it('keeps links for the two malls apart', () => {
    expect(readHash('#/long')).toEqual({ mall: skerrow, id: 'main-entrance', unknown: false });
    expect(readHash('#/long/at/pillar-s1')).toEqual({ mall: skerrow, id: 'pillar-s1', unknown: false });
    expect(readHash('#/long/at/atrium').unknown).toBe(true);
    for (const m of malls) expect(readHash(`#${linkTo(m, m.start)}`)).toEqual({ mall: m, id: m.start, unknown: false });
  });
  it('remembers, replaces and forgets the car', () => {
    expect(loadCar(halden)).toBeNull();
    saveCar(halden, 'pillar-c4'); expect(loadCar(halden)).toBe('pillar-c4');
    saveCar(skerrow, 'pillar-s2'); expect(loadCar(skerrow)).toBe('pillar-s2');
    expect(loadCar(halden)).toBe('pillar-c4');
    saveCar(halden, 'junk'); expect(loadCar(halden)).toBeNull();
    saveCar(skerrow, null); expect(loadCar(skerrow)).toBeNull();
  });
});
