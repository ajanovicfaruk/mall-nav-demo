import { beforeEach, describe, expect, it } from 'vitest';
import { anchors, LEVELS, pillars, shops, walkways, wells } from '../data/mall';
import { findRoute, promoFor } from './route';
import { searchShops } from './search';
import { loadCar, readHash, saveCar } from './storage';

describe('mall', () => {
  it('has 45 shops, 72 pillars and no duplicate ids', () => {
    expect(shops).toHaveLength(45);
    expect(pillars).toHaveLength(72);
    expect(new Set(anchors.map((a) => a.id)).size).toBe(anchors.length);
  });
  it('has no overlapping shops, and no walkway cutting through one', () => {
    for (const a of shops) {
      const [x0, z0, x1, z1] = a.rect;
      for (const b of shops) if (a !== b && a.level === b.level)
        expect(x0 >= b.rect[2] || x1 <= b.rect[0] || z0 >= b.rect[3] || z1 <= b.rect[1], `${a.id}/${b.id}`).toBe(true);
      for (const w of walkways[a.level])
        expect(w[0] >= x1 || w[2] <= x0 || w[1] >= z1 || w[3] <= z0, `${a.id} on walkway ${w}`).toBe(true);
    }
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
  it('crosses open wells only by bridge, and says so', () => {
    for (const l of LEVELS) for (const w of wells[l] ?? []) {
      for (const p of shops.filter((q) => q.level === l))
        expect(p.rect[0] >= w.x1 || p.rect[2] <= w.x0 || p.rect[1] >= w.z1 || p.rect[3] <= w.z0, `${p.id} in a well`).toBe(true);
      const over = walkways[l].filter((k) => k[0] < w.x1 && k[2] > w.x0 && k[1] < w.z1 && k[3] > w.z0);
      expect(over).toEqual([[-13, w.bridge, 13, w.bridge]]);
    }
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
    expect(readHash('#/at/atrium')).toEqual({ id: 'atrium', unknown: false });
    expect(readHash('#/at/PILLAR-B3').id).toBe('pillar-b3');
    expect(readHash('#/at/nope')).toEqual({ id: 'food-terrace', unknown: true });
    expect(readHash('')).toEqual({ id: 'food-terrace', unknown: false });
  });
  it('remembers, replaces and forgets the car', () => {
    expect(loadCar()).toBeNull();
    saveCar('pillar-c4'); expect(loadCar()).toBe('pillar-c4');
    saveCar('junk'); expect(loadCar()).toBeNull();
    saveCar(null); expect(loadCar()).toBeNull();
  });
});
