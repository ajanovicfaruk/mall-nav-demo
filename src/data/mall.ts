/** What a mall is made of. The malls themselves are in halden.ts and skerrow.ts. */
import type { Category, Zone } from '../theme';

export type Level = string;
export type Line = [number, number, number, number];
/** A point on a plan: x, z */
export type P = [number, number];

export interface Shop {
  id: string;
  level: Level;
  name: string;
  category: Category;
  sells: string;
  /** x0, z0, x1, z1 */
  rect: [number, number, number, number];
  /** The true outline where it isn't a rectangle; `rect` is then the box around it */
  poly?: P[];
  door: [number, number];
  promo?: string;
  /** Metres to slide the name along z, so neighbours' names don't collide */
  labelShift?: number;
}

export const CATEGORY_NAME: Record<Category, string> = {
  fashion: 'Fashion',
  home: 'Home',
  food: 'Food & drink',
  beauty: 'Beauty & gifts',
  leisure: 'Leisure & tech',
};

export interface LevelInfo {
  id: Level;
  name: string;
  /** What fits on a button */
  short: string;
  /** Set on parking floors: how full it looks, 0–1 */
  parked?: number;
}

/** A parking zone. Letters are never reused, so a pillar number alone says which floor you are on. */
export interface ParkingZone {
  id: string;
  name: string;
  level: Level;
  colour: Zone;
  rect: [number, number, number, number];
  label: [number, number];
  /** Rows of bays: x range, first z, number of bays. Bays are BAY_WIDTH wide along z. */
  bays: { x0: number; x1: number; z0: number; count: number }[];
}
export const BAY_WIDTH = 2.5;

export interface Pillar {
  id: string; // e.g. pillar-a1
  label: string; // e.g. A1
  level: Level;
  zone: string;
  colour: Zone;
  x: number;
  z: number;
}

/** Lifts with escalators beside them, centred on z. `name` is the number on the signs, or empty if there is only one group. */
export interface Core { id: string; name: string; z: number; lifts: 1 | 2 }
/** "lift 3", or just "lift" where there is only one group */
export const coreSign = (core: Core, what: string) => (core.name ? `${what} ${core.name}` : what);
/** Positions relative to the core's z. */
export const LIFT = { x: 0, z: -5, size: 4, doorZ: -2.4 };
/** Escalators are stacked: on every floor you go down from the east end and up from the west end. */
export const ESCALATOR = { x0: -5.5, x1: 5.5, z0: 2, z1: 6, landing: 7 };

/** Open wells, looking down over the floor below. Each is crossed by a bridge at z = `bridge`. */
export interface Well { x0: number; x1: number; z0: number; z1: number; bridge: number }
export const BRIDGE_WIDTH = 4;

/** A place a QR code can point to. */
export interface Anchor {
  id: string; name: string; level: Level; x: number; z: number;
  /** Set for a way into the building: the sign to show on the map */
  sign?: string;
  /** Which way a gateway is turned (radians), for buildings that aren't a box */
  turn?: number;
}

/** A lift anywhere on the plan, in a building without regular cores. */
export interface FreeLift { id: string; x: number; z: number; door: P; levels: Level[] }
/** One pair of escalators between two floors, from its lower end to its upper end. */
export interface FreeEscalator { id: string; lower: Level; upper: Level; bottom: P; top: P }
/** Everything a building with angled walls needs on top of a regular plan. */
export interface FreePlan {
  outline: Record<Level, P[]>;
  /** Openings in the floor */
  voids: Record<Level, P[][]>;
  /** Back rooms, stairs and towers: drawn, but not places to go */
  solids: Record<Level, P[][]>;
  areas: Record<Level, { kind: 'green' | 'court' | 'glass'; poly: P[] }[]>;
  lifts: FreeLift[];
  escalators: FreeEscalator[];
}

/** Where cars drive in or change floor, on the west (-1) or east (1) side. Never used for walking routes. */
export interface CarRamp { side: -1 | 1; z: number; sign: string }

export interface MallPlan {
  id: string;
  name: string;
  /** One line for the demo picker */
  about: string;
  /** Goes before "at/PLACE" in links */
  linkPrefix: string;
  footprint: { w: number; d: number };
  /** Top to bottom */
  levels: LevelInfo[];
  shops: Shop[];
  zones: ParkingZone[];
  pillars: Pillar[];
  cores: Core[];
  wells: Record<Level, Well[]>;
  /** Centre lines of everywhere people can walk, always parallel to x or z */
  walkways: Record<Level, Line[]>;
  planters: Record<Level, [number, number][]>;
  ramps?: Record<Level, CarRamp[]>;
  free?: FreePlan;
  /** Named places for "Where are you?"; lifts are added automatically */
  places: Anchor[];
  start: string;
  liftId: (core: Core, level: Level) => string;
  escalatorId: (core: Core, level: Level, dir: 'up' | 'down') => string;
  /** How far the stacked view is turned (radians) and where its floor names sit */
  stackTurn: number;
  floorLabel: [number, number];
  /** Set for a plan too long to read in one go: open close to "You are here" instead of showing it all */
  nearView?: number;
}

export type Mall = ReturnType<typeof completeMall>;

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Adds lifts, escalators and the look-up tables that the app needs. */
export function completeMall(plan: MallPlan) {
  const { levels, cores } = plan;
  const levelIds = levels.map((l) => l.id);
  const info = new Map(levels.map((l) => [l.id, l]));
  const levelName = (l: Level) => info.get(l)!.name;
  const coreName = (c: Core, what: string) => capital(coreSign(c, what));

  const namedAnchors: Anchor[] = [
    ...plan.places,
    ...cores.flatMap((c) => levelIds.map((level) => ({
      id: plan.liftId(c, level), name: `${coreName(c, 'lift')}, ${levelName(level)}`, level, x: LIFT.x, z: c.z + LIFT.doorZ,
    }))),
  ];
  const escalators: Anchor[] = cores.flatMap((c) => levelIds.flatMap((level, i) => [
    ...(i < levels.length - 1 ? [{ id: plan.escalatorId(c, level, 'down'), name: `${coreName(c, 'escalator')} down, ${levelName(level)}`, level, x: ESCALATOR.landing, z: c.z + 4 }] : []),
    ...(i > 0 ? [{ id: plan.escalatorId(c, level, 'up'), name: `${coreName(c, 'escalator')} up, ${levelName(level)}`, level, x: -ESCALATOR.landing, z: c.z + 4 }] : []),
  ]));
  /** Ways between floors: which two places they join and what that costs in metres of walking (waiting counts too). */
  const links: { a: string; b: string; kind: 'lift' | 'escalator'; cost: number }[] = [];
  /** What the directions call the lift or escalator at a place */
  const signAt = new Map<string, string>();
  const said = (c: Core, what: string) => (c.name ? coreSign(c, what) : `the ${what}`);
  // One floor is usually quicker by escalator, and several floors by lift.
  for (const c of cores) levelIds.forEach((upper, i) => {
    const lower = levelIds[i + 1];
    signAt.set(plan.liftId(c, upper), said(c, 'lift'));
    for (const dir of ['up', 'down'] as const) signAt.set(plan.escalatorId(c, upper, dir), said(c, 'escalators'));
    if (lower) links.push({ a: plan.escalatorId(c, upper, 'down'), b: plan.escalatorId(c, lower, 'up'), kind: 'escalator', cost: 20 });
    for (let j = i + 1; j < levelIds.length; j++) links.push({ a: plan.liftId(c, upper), b: plan.liftId(c, levelIds[j]), kind: 'lift', cost: 26 + 4 * (j - i) });
  });
  for (const f of plan.free?.lifts ?? []) f.levels.forEach((level, i) => {
    const id = `lift-${f.id}-${level}`;
    namedAnchors.push({ id, name: `Lift ${f.id}, ${levelName(level)}`, level, x: f.door[0], z: f.door[1] });
    signAt.set(id, `lift ${f.id}`);
    for (let j = i + 1; j < f.levels.length; j++) links.push({ a: id, b: `lift-${f.id}-${f.levels[j]}`, kind: 'lift', cost: 26 + 4 * (j - i) });
  });
  for (const e of plan.free?.escalators ?? []) {
    const ends = ([['up', e.lower, e.bottom], ['down', e.upper, e.top]] as const).map(([dir, level, [x, z]]) => {
      const id = `escalator-${e.id}-${dir}`;
      escalators.push({ id, name: `Escalators ${e.id} ${dir}, ${levelName(level)}`, level, x, z });
      signAt.set(id, `escalators ${e.id}`);
      return id;
    });
    links.push({ a: ends[0], b: ends[1], kind: 'escalator', cost: 20 });
  }
  /** Every valid start or destination: named places, every shop door, every pillar. */
  const anchors: Anchor[] = [
    ...namedAnchors,
    ...escalators,
    ...plan.shops.map((p) => ({ id: p.id, name: p.name, level: p.level, x: p.door[0], z: p.door[1] })),
    ...plan.pillars.map((p) => ({ id: p.id, name: `Pillar ${p.label}`, level: p.level, x: p.x, z: p.z })),
  ];
  return {
    ...plan,
    levelIds,
    levelName,
    levelShort: (l: Level) => info.get(l)!.short,
    parked: (l: Level) => info.get(l)!.parked ?? 0,
    isParking: (l: Level) => info.get(l)!.parked !== undefined,
    namedAnchors,
    links,
    signAt,
    anchors,
    anchorById: new Map(anchors.map((a) => [a.id, a])),
    shopById: new Map(plan.shops.map((p) => [p.id, p])),
    pillarById: new Map(plan.pillars.map((p) => [p.id, p])),
  };
}
