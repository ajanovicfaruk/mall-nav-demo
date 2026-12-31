/**
 * The made-up mall. All positions are metres, seen from above:
 * x runs left to right, z runs from the back (north, negative) to the
 * main entrance (south, positive). Both levels share the same footprint.
 */
import type { Category, Zone } from '../theme';

export type Level = 'shops' | 'parking';
export const LEVEL_NAME: Record<Level, string> = { shops: 'Shops', parking: 'Parking' };
export const MALL_NAME = 'Halden Court';
export const FOOTPRINT = { w: 56, d: 84 };

export interface Shop {
  id: string;
  name: string;
  category: Category;
  sells: string;
  /** x0, z0, x1, z1 */
  rect: [number, number, number, number];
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

const s = (
  id: string, name: string, category: Category, sells: string,
  rect: Shop['rect'], door: Shop['door'], promo?: string,
): Shop => ({ id, name, category, sells, rect, door, promo });

export const shops: Shop[] = [
  // West side, back to front
  s('mossop-market', 'Mossop Market', 'food', 'Groceries', [-28, -42, -16, -23], [-16, -27]),
  s('fernloft', 'Fernloft', 'home', 'Furniture', [-28, -23, -16, -11], [-16, -17], '15% off oak side tables this week'),
  s('quillmoor', 'Quillmoor', 'leisure', 'Books and paper', [-28, -11, -16, 1], [-16, -5], 'Buy two paperbacks, get a third free'),
  s('strideling', 'Strideling', 'fashion', 'Shoes', [-28, 1, -16, 12], [-16, 6.5]),
  s('kettlewren', 'Kettlewren', 'food', 'Tea and coffee', [-28, 12, -16, 23], [-16, 17.5], 'Free pastry with any large tea before noon'),
  s('marlowick', 'Marlowick', 'fashion', 'Clothing for all', [-28, 23, -16, 42], [-16, 27]),
  // East side, back to front
  s('harrowbit', 'Harrowbit', 'leisure', 'Phones and electronics', [16, -42, 28, -20], [16, -26]),
  s('dovetide', 'Dovetide', 'home', 'Bedding and linen', [16, -20, 28, -6], [16, -13], 'Second pillow half price'),
  s('ostrelle', 'Ostrelle', 'beauty', 'Jewellery and watches', [16, -6, 28, 6], [16, 1]),
  s('crumbhaven', 'Crumbhaven', 'food', 'Bakery and lunch', [16, 6, 28, 20], [16, 13], 'Soup and a warm roll for 6.50'),
  s('tarnfield', 'Tarnfield', 'leisure', 'Outdoor and sports', [16, 20, 28, 42], [16, 26]),
  // Back
  s('velmorra', 'Velmorra', 'fashion', 'Womenswear', [-16, -42, 2, -30], [-7, -30], 'New coats: 20% off this weekend'),
  s('pobbinel', 'Pobbinel', 'leisure', 'Toys and games', [2, -42, 16, -30], [9, -30], 'Free wooden puzzle with any board game'),
  // Front, either side of the main entrance
  s('petalune', 'Petalune', 'beauty', 'Flowers and plants', [-16, 30, -4, 42], [-10, 30], 'Tulip bunches, two for one today'),
  s('lumowick', 'Lumowick', 'home', 'Lamps and lighting', [4, 30, 16, 42], [10, 30]),
  // Middle island, back half
  s('sorrelby', 'Sorrelby', 'beauty', 'Skincare and scent', [-10, -24, 0, -9], [-10, -20]),
  s('oskelind', 'Oskelind', 'fashion', 'Menswear', [0, -24, 10, -9], [10, -16]),
  // Middle island, front half
  s('nib-and-tallow', 'Nib & Tallow', 'beauty', 'Candles and gifts', [-10, 9, 0, 17], [-5, 9]),
  s('zephrane', 'Zephrane', 'beauty', 'Glasses and eye tests', [0, 9, 10, 17], [5, 9]),
  s('gelato-brumel', 'Gelato Brumel', 'food', 'Ice cream', [-10, 17, 10, 24], [2, 24], 'Two scoops for the price of one'),
];

shops.find((p) => p.id === 'oskelind')!.labelShift = 3.5;
shops.find((p) => p.id === 'sorrelby')!.labelShift = -2;

// ---- Parking -------------------------------------------------------------

export interface Pillar {
  id: string; // e.g. pillar-a1
  label: string; // e.g. A1
  zone: Zone;
  x: number;
  z: number;
}

export const ZONES: { id: Zone; name: string; sx: number; sz: number }[] = [
  { id: 'A', name: 'Zone A', sx: -1, sz: -1 },
  { id: 'B', name: 'Zone B', sx: 1, sz: -1 },
  { id: 'C', name: 'Zone C', sx: -1, sz: 1 },
  { id: 'D', name: 'Zone D', sx: 1, sz: 1 },
];

export const zoneAt = (x: number, z: number) =>
  ZONES.find((q) => q.sx === (x < 0 ? -1 : 1) && q.sz === (z < 0 ? -1 : 1))!;

export const pillars: Pillar[] = ZONES.flatMap((q) =>
  [14, 24, 34].flatMap((z, row) =>
    [15, 21].map((x, col) => {
      const n = row * 2 + col + 1;
      return { id: `pillar-${q.id.toLowerCase()}${n}`, label: `${q.id}${n}`, zone: q.id, x: q.sx * x, z: q.sz * z };
    }),
  ),
);

/** Parking bays: x range of each row; bays run along z, 2.5 m wide. */
export const BAY_ROWS: [number, number][] = [[5, 10], [10, 15], [21, 26]];
export const BAY_Z = { start: 11.5, count: 10, width: 2.5 };

// ---- Lift and escalators -------------------------------------------------

export const LIFT = { x: 0, z: -5, size: 4 };
export const ESCALATOR = { x0: -5.5, x1: 5.5, z0: 2, z1: 6 };

// ---- Walkways: centre lines, always parallel to x or z --------------------

export type Line = [number, number, number, number];
export const walkways: Record<Level, Line[]> = {
  shops: [
    [-13, -27, -13, 27], [13, -27, 13, 27],
    [-13, -27, 13, -27], [-13, 27, 13, 27],
    [-13, 0, 13, 0], [-13, 7.6, 13, 7.6],
    [-8.4, 0, -8.4, 7.6], [8.4, 0, 8.4, 7.6],
    [0, 27, 0, 42],
  ],
  parking: [
    [-18, -39, -18, 39], [18, -39, 18, 39],
    [-18, -39, 18, -39], [-18, 39, 18, 39],
    [0, -39, 0, -9.5], [0, 9.5, 0, 39],
    [-18, -9.5, 18, -9.5], [-18, 9.5, 18, 9.5],
    [-18, 0, 18, 0],
    [-8.4, -9.5, -8.4, 9.5], [8.4, -9.5, 8.4, 9.5],
  ],
};

// ---- Places a QR code can point to: /#/at/ID -------------------------------

export interface Anchor {
  id: string;
  name: string;
  level: Level;
  x: number;
  z: number;
}

/** Shown in "Change start point". Order matters: the first is the default. */
export const namedAnchors: Anchor[] = [
  { id: 'main-entrance', name: 'Main entrance', level: 'shops', x: 0, z: 37 },
  { id: 'atrium', name: 'Atrium', level: 'shops', x: 0, z: 0 },
  { id: 'north-court', name: 'North court', level: 'shops', x: 0, z: -27 },
  { id: 'lift-shops', name: 'Lift, shops level', level: 'shops', x: 0, z: -2.4 },
  { id: 'escalator-shops', name: 'Escalators, shops level', level: 'shops', x: 7, z: 4 },
  { id: 'lift-parking', name: 'Lift, parking level', level: 'parking', x: 0, z: -2.4 },
  { id: 'escalator-parking', name: 'Escalators, parking level', level: 'parking', x: -7, z: 4 },
];

/** Every valid start or destination: named places, every shop door, every pillar. */
export const anchors: Anchor[] = [
  ...namedAnchors,
  ...shops.map((p): Anchor => ({ id: p.id, name: p.name, level: 'shops', x: p.door[0], z: p.door[1] })),
  ...pillars.map((p): Anchor => ({ id: p.id, name: `Pillar ${p.label}`, level: 'parking', x: p.x, z: p.z })),
];

export const DEFAULT_ANCHOR = namedAnchors[0].id;
export const anchorById = new Map(anchors.map((a) => [a.id, a]));
export const shopById = new Map(shops.map((p) => [p.id, p]));
export const pillarById = new Map(pillars.map((p) => [p.id, p]));
