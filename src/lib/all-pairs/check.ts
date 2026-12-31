import { expect, it } from 'vitest';
import { anchors } from '../../data/mall';
import { findRoute } from '../route';

/** About 40,000 routes, split over four files so they are tested side by side. */
export const checkPart = (part: number) =>
  it(`connects every place to every other place (part ${part + 1} of 4)`, () => {
    for (const a of anchors.filter((_, i) => i % 4 === part)) for (const b of anchors) for (const lift of [false, true]) {
      const r = findRoute(a.id, b.id, lift)!;
      expect(r, `${a.id} to ${b.id}`).toBeTruthy();
      expect(r.legs[0].points[0]).toMatchObject({ x: a.x, z: a.z });
      expect(r.legs.at(-1)!.points.at(-1)).toMatchObject({ x: b.x, z: b.z });
      if (a.level === b.level) expect(r.legs.length).toBe(1);
      else expect(r.legs.length).toBeGreaterThan(1);
      expect(r.legs.slice(0, -1).every((l) => l.exit && (!lift || l.exit === 'lift'))).toBe(true);
      if (lift) expect(r.legs.length).toBeLessThanOrEqual(2);
      if (a !== b) {
        expect(r.steps.at(-1)!.kind).toBe('arrive');
        expect(r.steps.length, `${a.id} to ${b.id}`).toBeLessThanOrEqual(12);
      }
    }
  }, 60_000);
