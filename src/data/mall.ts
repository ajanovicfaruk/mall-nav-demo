/**
 * The made-up mall. All positions are metres, seen from above:
 * x runs left to right, z runs from the back (north, negative) to the
 * main entrance (south, positive). All levels share the same footprint.
 */
import type { Category, Zone } from '../theme';

/** `shops` is the ground floor and `parking` is P1: old links keep working. */
export type Level = 'u2' | 'u1' | 'shops' | 'parking' | 'p2' | 'p3';
/** Top to bottom. */
export const LEVELS: Level[] = ['u2', 'u1', 'shops', 'parking', 'p2', 'p3'];
export const LEVEL_NAME: Record<Level, string> = {
  u2: 'Level 2', u1: 'Level 1', shops: 'Ground floor', parking: 'Parking P1', p2: 'Parking P2', p3: 'Parking P3',
};
/** What fits on a button. */
export const LEVEL_SHORT: Record<Level, string> = { u2: '2', u1: '1', shops: 'G', parking: 'P1', p2: 'P2', p3: 'P3' };
export const isParking = (l: Level) => l === 'parking' || l === 'p2' || l === 'p3';
export const MALL_NAME = 'Halden Court';
export const FOOTPRINT = { w: 56, d: 84 };

export interface Shop {
  id: string;
  level: Level;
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

const on = (level: Level) => (
  id: string, name: string, category: Category, sells: string,
  rect: Shop['rect'], door: Shop['door'], promo?: string,
): Shop => ({ id, level, name, category, sells, rect, door, promo });

const s = on('shops'), one = on('u1'), two = on('u2');

export const shops: Shop[] = [
  // ==== Ground floor ====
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

  // ==== Level 1: fashion and home, around an open well ====
  one('wrenhollow', 'Wrenhollow', 'fashion', 'Kidswear', [-28, -42, -16, -24], [-16, -27]),
  one('tassel-and-thorn', 'Tassel & Thorn', 'home', 'Fabrics and sewing', [-28, -24, -16, -8], [-16, -16], 'Third metre of any cotton free'),
  one('ombrelin', 'Ombrelin', 'fashion', 'Bags and umbrellas', [-28, -8, -16, 8], [-16, 3]),
  one('pinchbrook', 'Pinchbrook', 'home', 'Kitchenware', [-28, 8, -16, 24], [-16, 16], 'Cast iron pans: 25% off'),
  one('halvarde', 'Halvarde', 'fashion', 'Coats and tailoring', [-28, 24, -16, 42], [-16, 27]),
  one('sundermoss', 'Sundermoss', 'leisure', 'Yoga and running', [16, -42, 28, -18], [16, -25]),
  one('clavette', 'Clavette', 'leisure', 'Music and instruments', [16, -18, 28, 0], [16, -9], 'Free tuning with any new strings'),
  one('brindlewick', 'Brindlewick', 'home', 'Pet supplies', [16, 0, 28, 20], [16, 11]),
  one('lorrimay', 'Lorrimay', 'fashion', 'Nightwear and socks', [16, 20, 28, 42], [16, 26]),
  one('mirelvane', 'Mirelvane', 'fashion', 'Boots and heels', [-16, -42, 0, -30], [-8, -30]),
  one('fennimoor', 'Fennimoor', 'home', 'Rugs and curtains', [0, -42, 16, -30], [8, -30], 'Free measuring on all curtains'),
  one('tillandrel', 'Tillandrel', 'beauty', 'Hair salon', [-16, 30, 0, 42], [-7, 30]),
  one('novabrook', 'Novabrook', 'leisure', 'Consoles and games', [0, 30, 16, 42], [7, 30]),
  one('copperjay', 'Copperjay', 'home', 'Design and gifts', [-10, 9, 10, 24], [0, 9], 'Small gifts wrapped for free'),

  // ==== Level 2: food, cinema and leisure ====
  two('vesperlight', 'Vesperlight', 'leisure', 'Cinema', [-28, -42, -16, -14], [-16, -22]),
  two('emberwick', 'Emberwick', 'food', 'Grill restaurant', [-28, -14, -16, 12], [-16, -3], 'Lunch plate and a drink for 11.00'),
  two('noodlewarren', 'Noodlewarren', 'food', 'Noodles and dumplings', [-28, 12, -16, 25], [-16, 20]),
  two('saltmarrow', 'Saltmarrow', 'food', 'Seafood', [16, -42, 28, -20], [16, -26]),
  two('pipkin-hall', 'Pipkin Hall', 'leisure', 'Family play area', [16, -20, 28, 4], [16, -10], 'Second child plays free on weekdays'),
  two('zestrel', 'Zestrel', 'food', 'Juice and salads', [16, 4, 28, 16], [16, 12]),
  two('dolcetrine', 'Dolcetrine', 'food', 'Cakes and desserts', [16, 16, 28, 25], [16, 20]),
  two('cloudberry', 'Cloudberry Terrace', 'food', 'Rooftop restaurant', [-16, -42, 16, -30], [0, -30]),
  two('ironlark', 'Ironlark', 'leisure', 'Gym and pool', [-16, 30, 16, 42], [0, 30]),
  two('tacovane', 'Tacovane', 'food', 'Tacos', [-28, 25, -16, 42], [-16, 27], 'Three tacos for the price of two'),
  two('brothwell', 'Brothwell', 'food', 'Soup and sandwiches', [16, 25, 28, 42], [16, 27]),
];

shops.find((p) => p.id === 'oskelind')!.labelShift = 3.5;
shops.find((p) => p.id === 'sorrelby')!.labelShift = -2;
shops.find((p) => p.id === 'ironlark')!.labelShift = 4;

// ---- Parking -------------------------------------------------------------

/** Every zone on every parking level has its own letter, so "F3" alone says which level you are on. */
export interface ParkingZone { id: string; name: string; level: Level; colour: Zone; sx: number; sz: number }

export const ZONES: ParkingZone[] = ([['parking', 'ABCD'], ['p2', 'EFGH'], ['p3', 'JKLM']] as [Level, string][]).flatMap(
  ([level, letters]) => [...letters].map((id, i) => ({
    id, name: `Zone ${id}`, level, colour: 'ABCD'[i] as Zone, sx: i % 2 ? 1 : -1, sz: i < 2 ? -1 : 1,
  })),
);

export interface Pillar {
  id: string; // e.g. pillar-a1
  label: string; // e.g. A1
  level: Level;
  zone: string;
  colour: Zone;
  x: number;
  z: number;
}

export const zoneAt = (level: Level, x: number, z: number) =>
  ZONES.find((q) => q.level === level && q.sx === (x < 0 ? -1 : 1) && q.sz === (z < 0 ? -1 : 1))!;

export const pillars: Pillar[] = ZONES.flatMap((q) =>
  [14, 24, 34].flatMap((z, row) =>
    [15, 21].map((x, col) => {
      const n = row * 2 + col + 1;
      return { id: `pillar-${q.id.toLowerCase()}${n}`, label: `${q.id}${n}`, level: q.level, zone: q.id, colour: q.colour, x: q.sx * x, z: q.sz * z };
    }),
  ),
);

/** Parking bays: x range of each row; bays run along z, 2.5 m wide. */
export const BAY_ROWS: [number, number][] = [[5, 10], [10, 15], [21, 26]];
export const BAY_Z = { start: 11.5, count: 10, width: 2.5 };

// ---- Lift and escalators -------------------------------------------------

export const LIFT = { x: 0, z: -5, size: 4 };
/** Escalators are stacked: on every floor you go down from the east end and up from the west end. */
export const ESCALATOR = { x0: -5.5, x1: 5.5, z0: 2, z1: 6 };
/** Open wells on the upper floors, looking down over the floor below. Each is crossed by a bridge at z = `bridge`. */
export interface Well { x0: number; x1: number; z0: number; z1: number; bridge: number }
export const BRIDGE_WIDTH = 4;
const back = { x0: -10, x1: 10, z0: -24, z1: -9 };
const front = { x0: -10, x1: 10, z0: 9.8, z1: 24 };
export const wells: Partial<Record<Level, Well[]>> = {
  u1: [{ ...back, bridge: -16.5 }],
  u2: [{ ...back, bridge: -19 }, { ...front, bridge: 17 }],
};

// ---- Walkways: centre lines, always parallel to x or z --------------------

export type Line = [number, number, number, number];
const shopWalks: Line[] = [
  [-13, -27, -13, 27], [13, -27, 13, 27],
  [-13, -27, 13, -27], [-13, 27, 13, 27],
  [-13, 0, 13, 0], [-13, 7.6, 13, 7.6],
  [-8.4, 0, -8.4, 7.6], [8.4, 0, 8.4, 7.6],
];
const parkingWalks: Line[] = [
  [-18, -39, -18, 39], [18, -39, 18, 39],
  [-18, -39, 18, -39], [-18, 39, 18, 39],
  [0, -39, 0, -9.5], [0, 9.5, 0, 39],
  [-18, -9.5, 18, -9.5], [-18, 9.5, 18, 9.5],
  [-18, 0, 18, 0],
  [-8.4, -9.5, -8.4, 9.5], [8.4, -9.5, 8.4, 9.5],
];
const bridges = (l: Level) => (wells[l] ?? []).map((w): Line => [-13, w.bridge, 13, w.bridge]);
export const walkways: Record<Level, Line[]> = {
  u2: [...shopWalks, ...bridges('u2')],
  u1: [...shopWalks, ...bridges('u1')],
  shops: [...shopWalks, [0, 27, 0, 42]], // plus the way in
  parking: parkingWalks,
  p2: parkingWalks,
  p3: parkingWalks,
};

// ---- Places a QR code can point to: /#/at/ID -------------------------------

export interface Anchor {
  id: string;
  name: string;
  level: Level;
  x: number;
  z: number;
}

/** Where each escalator starts or ends. `escalator-shops` and `escalator-parking` are the original link names. */
export const escalatorId = (l: Level, dir: 'up' | 'down') =>
  (l === 'shops' && dir === 'down') || (l === 'parking' && dir === 'up') ? `escalator-${l}` : `escalator-${l}-${dir}`;

/** Shown in "Change start point". */
export const namedAnchors: Anchor[] = [
  { id: 'main-entrance', name: 'Main entrance', level: 'shops', x: 0, z: 37 },
  { id: 'atrium', name: 'Atrium', level: 'shops', x: 0, z: 0 },
  { id: 'north-court', name: 'North court', level: 'shops', x: 0, z: -27 },
  { id: 'fashion-gallery', name: 'Fashion gallery', level: 'u1', x: 0, z: -27 },
  { id: 'bridge-u1', name: 'Bridge, Level 1', level: 'u1', x: -13, z: -16.5 },
  { id: 'bridge-u2', name: 'Bridge, Level 2', level: 'u2', x: -13, z: 17 },
  { id: 'food-terrace', name: 'Food terrace', level: 'u2', x: 0, z: 27 },
  ...LEVELS.map((level): Anchor => ({ id: `lift-${level}`, name: `Lift, ${LEVEL_NAME[level]}`, level, x: 0, z: -2.4 })),
];

const escalatorAnchors: Anchor[] = LEVELS.flatMap((level, i) => [
  ...(i < LEVELS.length - 1 ? [{ id: escalatorId(level, 'down'), name: `Escalator down, ${LEVEL_NAME[level]}`, level, x: 7, z: 4 }] : []),
  ...(i > 0 ? [{ id: escalatorId(level, 'up'), name: `Escalator up, ${LEVEL_NAME[level]}`, level, x: -7, z: 4 }] : []),
]);

/** Every valid start or destination: named places, every shop door, every pillar. */
export const anchors: Anchor[] = [
  ...namedAnchors,
  ...escalatorAnchors,
  ...shops.map((p): Anchor => ({ id: p.id, name: p.name, level: p.level, x: p.door[0], z: p.door[1] })),
  ...pillars.map((p): Anchor => ({ id: p.id, name: `Pillar ${p.label}`, level: p.level, x: p.x, z: p.z })),
];

/** Where you start when the link doesn't say. */
export const DEFAULT_ANCHOR = 'food-terrace';
export const anchorById = new Map(anchors.map((a) => [a.id, a]));
export const shopById = new Map(shops.map((p) => [p.id, p]));
export const pillarById = new Map(pillars.map((p) => [p.id, p]));
