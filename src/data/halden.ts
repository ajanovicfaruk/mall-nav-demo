/**
 * Demo 1: Halden Court, a compact mall. All positions are metres, seen from above:
 * x runs left to right, z runs from the back (north, negative) to the
 * main entrance (south, positive). All levels share the same footprint.
 */
import type { Category, Zone } from '../theme';
import { completeMall, type Level, type LevelInfo, type Line, type ParkingZone, type Pillar, type Shop, type Well } from './mall';

/** `shops` is the ground floor and `parking` is P1: old links keep working. */
const levels: LevelInfo[] = [
  { id: 'u2', name: 'Level 2', short: '2' },
  { id: 'u1', name: 'Level 1', short: '1' },
  { id: 'shops', name: 'Ground floor', short: 'G' },
  { id: 'parking', name: 'Parking P1', short: 'P1', parked: 0.62 },
  { id: 'p2', name: 'Parking P2', short: 'P2', parked: 0.42 },
  { id: 'p3', name: 'Parking P3', short: 'P3', parked: 0.22 },
];

const on = (level: Level) => (
  id: string, name: string, category: Category, sells: string,
  rect: Shop['rect'], door: Shop['door'], promo?: string,
): Shop => ({ id, level, name, category, sells, rect, door, promo });

const s = on('shops'), one = on('u1'), two = on('u2');

const shops: Shop[] = [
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

// ---- Parking: four quarters on each floor ---------------------------------

const quarters = ([['parking', 'ABCD'], ['p2', 'EFGH'], ['p3', 'JKLM']] as [Level, string][]).flatMap(
  ([level, letters]) => [...letters].map((id, i) => ({
    id, level, colour: 'ABCD'[i] as Zone, sx: i % 2 ? 1 : -1, sz: i < 2 ? -1 : 1,
  })),
);
const zones: ParkingZone[] = quarters.map(({ id, level, colour, sx, sz }) => ({
  id, level, colour, name: `Zone ${id}`,
  rect: [sx < 0 ? -28 : 0, sz < 0 ? -42 : 0, sx < 0 ? 0 : 28, sz < 0 ? 0 : 42],
  label: [sx * 24, sz * 6],
  bays: [[5, 10], [10, 15], [21, 26]].map(([a, b]) => ({
    x0: Math.min(sx * a, sx * b), x1: Math.max(sx * a, sx * b), z0: sz < 0 ? -36.5 : 11.5, count: 10,
  })),
}));
const pillars: Pillar[] = quarters.flatMap((q) =>
  [14, 24, 34].flatMap((z, row) =>
    [15, 21].map((x, col) => {
      const n = row * 2 + col + 1;
      return { id: `pillar-${q.id.toLowerCase()}${n}`, label: `${q.id}${n}`, level: q.level, zone: q.id, colour: q.colour, x: q.sx * x, z: q.sz * z };
    }),
  ),
);

// ---- Wells, bridges and walkways -------------------------------------------

const back = { x0: -10, x1: 10, z0: -24, z1: -9 };
const front = { x0: -10, x1: 10, z0: 9.8, z1: 24 };
const wells: Record<Level, Well[]> = {
  u1: [{ ...back, bridge: -16.5 }],
  u2: [{ ...back, bridge: -19 }, { ...front, bridge: 17 }],
};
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
const walkways: Record<Level, Line[]> = {
  u2: [...shopWalks, ...bridges('u2')],
  u1: [...shopWalks, ...bridges('u1')],
  shops: [...shopWalks, [0, 27, 0, 42]], // plus the way in
  parking: parkingWalks,
  p2: parkingWalks,
  p3: parkingWalks,
};

const trees: [number, number][] = [[-14.7, -12], [14.7, -8], [-14.7, 11], [14.7, 18], [-6, -28.9], [6.5, 28.7]];

export const halden = completeMall({
  id: 'halden',
  name: 'Halden Court',
  about: 'Compact mall: three shop floors with bridges, three parking floors below',
  linkPrefix: '',
  footprint: { w: 56, d: 84 },
  levels, shops, zones, pillars, wells, walkways,
  cores: [{ id: 'main', name: '', z: 0, lifts: 1 }],
  planters: { u2: trees, u1: trees, shops: trees },
  places: [
    { id: 'main-entrance', name: 'Main entrance', level: 'shops', x: 0, z: 37 },
    { id: 'atrium', name: 'Atrium', level: 'shops', x: 0, z: 0 },
    { id: 'north-court', name: 'North court', level: 'shops', x: 0, z: -27 },
    { id: 'fashion-gallery', name: 'Fashion gallery', level: 'u1', x: 0, z: -27 },
    { id: 'bridge-u1', name: 'Bridge, Level 1', level: 'u1', x: -13, z: -16.5 },
    { id: 'bridge-u2', name: 'Bridge, Level 2', level: 'u2', x: -13, z: 17 },
    { id: 'food-terrace', name: 'Food terrace', level: 'u2', x: 0, z: 27 },
  ],
  start: 'food-terrace',
  liftId: (_, l) => `lift-${l}`,
  // `escalator-shops` and `escalator-parking` are the original link names.
  escalatorId: (_, l, dir) =>
    (l === 'shops' && dir === 'down') || (l === 'parking' && dir === 'up') ? `escalator-${l}` : `escalator-${l}-${dir}`,
  stackTurn: 0.32,
  floorLabel: [-22, 40],
});
