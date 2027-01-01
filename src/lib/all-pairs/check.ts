import { expect, it } from 'vitest';
import { halden } from '../../data/halden';
import type { Mall } from '../../data/mall';
import { skerrow } from '../../data/skerrow';
import { whitelines } from '../../data/whitelines';
import { routerFor } from '../route';

/**
 * The compact mall is checked for every pair of places. The long one has far more places, so each
 * is tried as a start with every ninth place as the goal, shifting along so that all get their turn.
 * Split over four files so they are tested side by side.
 */
export const checkPart = (part: number) => {
  check(part, halden, 1);
  check(part, skerrow, 9);
  check(part, whitelines, 9);
};

const check = (part: number, mall: Mall, every: number) =>
  it(`${mall.name}: routes connect (part ${part + 1} of 4)`, () => {
    const { anchors } = mall;
    const findRoute = routerFor(mall);
    for (const [i, a] of anchors.entries()) if (i % 4 === part) for (const [j, b] of anchors.entries()) if ((i + j) % every === 0) for (const lift of [false, true]) {
      const r = findRoute(a.id, b.id, lift)!;
      expect(r, `${a.id} to ${b.id}`).toBeTruthy();
      expect(r.legs[0].points[0]).toMatchObject({ x: a.x, z: a.z });
      expect(r.legs.at(-1)!.points.at(-1)).toMatchObject({ x: b.x, z: b.z });
      // The north entrance hall of the real building only connects one floor up
      if (a.level === b.level) expect(r.legs.length === 1 || [a, b].some((p) => /north-entrance|lift-3-l1|escalator-7-up/.test(p.id)), `${a.id} to ${b.id}`).toBe(true);
      else expect(r.legs.length).toBeGreaterThan(1);
      expect(r.legs.slice(0, -1).every((l) => l.exit && (!lift || l.exit === 'lift'))).toBe(true);
      if (lift) expect(r.legs.length).toBeLessThanOrEqual(mall.free ? 4 : 2);
      if (a !== b) {
        expect(r.steps.at(-1)!.kind).toBe('arrive');
        expect(r.steps.length, `${a.id} to ${b.id}`).toBeLessThanOrEqual(mall.free ? 18 : 12);
      }
    }
  }, 60_000);
