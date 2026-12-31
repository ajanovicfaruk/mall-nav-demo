import { beforeEach, describe, expect, it } from 'vitest';
import { anchors, pillars, shops, walkways } from '../data/mall';
import { findRoute, promoFor } from './route';
import { searchShops } from './search';
import { loadCar, readHash, saveCar } from './storage';

describe('mall', () => {
  it('has 20 shops, 24 pillars and no duplicate ids', () => {
    expect(shops).toHaveLength(20);
    expect(pillars).toHaveLength(24);
    expect(new Set(anchors.map((a) => a.id)).size).toBe(anchors.length);
  });
  it('has no overlapping shops, and no walkway cutting through one', () => {
    for (const a of shops) {
      const [x0, z0, x1, z1] = a.rect;
      for (const b of shops) if (a !== b)
        expect(x0 >= b.rect[2] || x1 <= b.rect[0] || z0 >= b.rect[3] || z1 <= b.rect[1], `${a.id}/${b.id}`).toBe(true);
      for (const w of walkways.shops)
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
    expect(searchShops('')).toHaveLength(20);
    expect(searchShops('zzzzzz')).toHaveLength(0);
  });
});

describe('routing', () => {
  it('connects every place to every other place, with sensible steps', () => {
    for (const a of anchors) for (const b of anchors) for (const lift of [false, true]) {
      const r = findRoute(a.id, b.id, lift)!;
      expect(r, `${a.id} to ${b.id}`).toBeTruthy();
      expect(r.legs[0].points[0]).toMatchObject({ x: a.x, z: a.z });
      expect(r.legs.at(-1)!.points.at(-1)).toMatchObject({ x: b.x, z: b.z });
      expect(r.legs.length).toBe(a.level === b.level ? 1 : 2);
      if (lift && r.legs.length > 1) expect(r.via).toBe('lift');
      if (a !== b) {
        expect(r.steps.at(-1)!.kind).toBe('arrive');
        expect(r.steps.length, `${a.id} to ${b.id}`).toBeLessThanOrEqual(10);
      }
    }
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
    expect(readHash('#/at/nope')).toEqual({ id: 'main-entrance', unknown: true });
    expect(readHash('').unknown).toBe(false);
  });
  it('remembers, replaces and forgets the car', () => {
    expect(loadCar()).toBeNull();
    saveCar('pillar-c4'); expect(loadCar()).toBe('pillar-c4');
    saveCar('junk'); expect(loadCar()).toBeNull();
    saveCar(null); expect(loadCar()).toBeNull();
  });
});
