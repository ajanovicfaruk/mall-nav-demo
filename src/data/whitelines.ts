/**
 * Demo 3: a real building, traced from the published floor plans and section of "White Lines"
 * (Archimatika, https://www.behance.net/gallery/259774693/WHITE-LINES).
 * The plan shapes, voids, escalators and floor levels follow those drawings; store names are invented.
 * The drawings don't show the parking floors, so their bays are our own layout inside the same outline.
 *
 * Coordinates are metres on the drawing: x from grid line 1, z from grid line A (negative is further
 * from the street). They are moved to the middle of the map at the end of the file.
 */
import type { Category, Zone } from '../theme';
import { BAY_WIDTH, completeMall, type Anchor, type FreePlan, type Level, type LevelInfo, type Line, type P, type ParkingZone, type Pillar, type Shop } from './mall';

const CX = 84, CZ = -87.5;
const at = ([x, z]: P): P => [Math.round((x - CX) * 100) / 100, Math.round((z - CZ) * 100) / 100];
const all = (ps: P[]) => ps.map(at);

const levels: LevelInfo[] = [
  { id: 'l3', name: 'Level 3', short: '3' },
  { id: 'l2', name: 'Level 2', short: '2' },
  { id: 'l1', name: 'Level 1', short: '1' },
  { id: 'p1', name: 'Parking P1', short: 'P1', parked: 0.62 },
  { id: 'p2', name: 'Parking P2', short: 'P2', parked: 0.4 },
];

// ---- Outlines ---------------------------------------------------------------

const OUTLINE: P[] = [
  [-0.5, -6], [11.5, -72], [13, -75], [28, -91], [80, -148.5], [105, -174.5], [109, -175], [121.5, -162.5], [121.5, -159],
  [94, -126.5], [94, -124.5], [160, -64.5], [166, -54], [168.5, -44], [168.5, -24], [160, -2], [157, 0], [3.5, 0], [0, -3],
];
/** Parking stays clear of the north tower. */
const PARKING: P[] = [...OUTLINE.slice(0, 4), [71, -139], ...OUTLINE.slice(10)];

// ---- Rows of stores along a diagonal wall -----------------------------------

const U: P = [0.734, 0.679], N: P = [0.679, -0.734]; // along and away from the diagonal mall
const go = (o: P, s: number, d: number): P => [o[0] + U[0] * s + N[0] * d, o[1] + U[1] * s + N[1] * d];
/** Units between distances `cuts` along the wall, each `depth` metres deep */
const row = (o: P, cuts: number[], depth: number[]): P[][] => depth.map((d, i) => {
  const a = cuts[i] + 0.15, b = cuts[i + 1] - 0.15;
  return [go(o, a, 0), go(o, b, 0), go(o, b, d), go(o, a, d)];
});

// ---- Stores -----------------------------------------------------------------

type Entry = [name: string, category: Category, sells: string, poly: P[], door: P, promo?: string];
const idOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const shop = (level: Level) => ([name, category, sells, poly, door, promo]: Entry): Shop => {
  const q = all(poly), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
  return { id: idOf(name), level, name, category, sells, promo, poly: q, door: at(door), rect: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
};
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const front = (poly: P[]): P => mid(poly[0], poly[1]);

// The island in the middle and the corner by the heart-shaped void are the same on levels 1 and 2.
const island: P[][] = [
  [[69.3, -79.2], [71.3, -84.9], [74, -86], [77, -85.3], [80, -82.5], [84.4, -78], [77.5, -72.3]],
  [[67, -67.2], [69, -78.5], [77, -71.8], [77.5, -67.2]],
  [[65.2, -61], [66.7, -66.7], [77.5, -66.7], [77.5, -61]],
  [[97.3, -65.4], [85, -76.9], [78.2, -71.5], [78.2, -61.5], [86.5, -61.5], [86.5, -57.8], [89, -57.8]],
  [[107.6, -55.9], [97.7, -65], [89.3, -57.4], [86.9, -57.3], [86.9, -49.9], [102.5, -49.9]],
  [[113.2, -50.8], [108, -55.5], [103.1, -49.6], [108.5, -47.6]],
  [[118.5, -42], [113.5, -39.2], [109.5, -39.4], [109.4, -47], [113.7, -50.3], [117, -48], [119.5, -45.5]],
  [[62.4, -49.8], [64.6, -58], [77.5, -58], [77.5, -49.8]],
  [[63.2, -42.5], [62.4, -49.3], [75, -49.3], [75, -35.6], [70, -35.8], [66, -38]],
  ...[75.3, 84.3, 92.8, 101.2].map((x, i): P[] => {
    const x1 = [84, 92.5, 100.9, 109.1][i], z = (v: number) => -35.6 - 0.11 * (v - 75);
    return [[x, z(x)], [x1, z(x1)], [x1, -48.9 + (i === 3 ? 1.6 : 0)], [x, -48.9]];
  }),
];
const corner = (x: number, z: number): P[] => [[141.5, -38], [141.5, -45], [x, z], ...(z < -48.5 ? [[154, -66.3], [158, -62]] as P[] : [[148, -61], [153, -61], [158, -56]] as P[]), [158, -25], [134.2, -25], [134.2, -26.6], [139, -32]];

const S2: P[] = [[56, -73.5], [57.6, -78.6], [49, -85.5], [41, -76.5], [41, -73.5]];
const S3: P[] = [[58, -79.4], [61.5, -92.5], [57.2, -96.5], [49.6, -86]];
const right1 = row([84, -92.3], [0, 10.4, 20.8, 27, 36.1, 46.5, 54.1, 61.8], [14, 20, 28.5, 28.5, 28.5, 28.5, 28.5]);
const right2 = row([85.5, -94.5], [0, 7.3, 14.4, 22.6, 37.5, 52.5, 60.1, 68.4], [12, 12, 24, 27, 27, 27, 25]);
const south1 = ([[58, 67], [67, 76], [79, 84.3], [84.3, 93], [93, 101.5], [101.5, 110.3], [110.3, 118.5]] as P[])
  .map(([a, b]): P[] => [[a + 0.15, -29], [b - 0.15, -29], [b - 0.15, -5], [a + 0.15, -5]]);
const south2 = ([[84.5, 92.5], [92.5, 101.5], [101.5, 110], [110, 118.5], [118.5, 130]] as P[])
  .map(([a, b]): P[] => [[a + 0.15, -25], [b - 0.15, -25], [b - 0.15, -15.5], [a + 0.15, -15.5]]);
const northWest: P[][] = [
  [[63, -97], [65.5, -104], [55.6, -112], [52, -106]],
  [[65.8, -104.7], [69.2, -110.8], [58.5, -120.3], [56, -112.5]],
  [[69.5, -111.5], [72.7, -118.7], [63, -127], [59, -121]],
  [[73, -119.5], [75.2, -123.3], [66.3, -130.4], [63.4, -127.4]],
  [[75.4, -124], [76.6, -127.6], [69.8, -134], [66.7, -130.9]],
  [[77, -128.3], [79.9, -136], [75.4, -140], [70.2, -134.4]],
  [[80.2, -136.8], [83, -142.5], [83, -145], [81.3, -147.8], [79, -146], [75.8, -140.4]],
];

const isle = (n: number, name: string, category: Category, sells: string, promo?: string): Entry => [name, category, sells, island[n], front(island[n]), promo];
const unit = (poly: P[], name: string, category: Category, sells: string, promo?: string): Entry => [name, category, sells, poly, front(poly), promo];

const shops: Shop[] = [
  ...([
    ['Ostrava Market', 'food', 'Supermarket and groceries', [[56.3, -73], [56.3, -29.5], [57.4, -29.5], [57.4, -17.5], [56.4, -17.5], [56.4, -0.5], [16.5, -0.5], [16.5, -10], [34.2, -10], [34.2, -16], [26.5, -16], [26.5, -62], [34.5, -62], [34.5, -73]], [56.3, -45], 'Fresh bread, two for one'],
    unit(S2, 'Tindrel', 'beauty', 'Pharmacy'),
    unit(S3, 'Marrowick', 'food', 'Coffee and pastries', 'Second coffee half price'),
    ['Hallvard', 'fashion', 'Department store', [[64.8, -95.2], [67, -96.8], [72, -98], [77, -96.8], [80.5, -94.2], [98.3, -112.5], [82, -126], [78, -127.3], [72.5, -121], [58, -103.5]], [72, -98], 'Coats: 30% off'],
    unit(right1[0], 'Pellgrove', 'beauty', 'Perfume'),
    unit(right1[1], 'Quenby', 'fashion', 'Womenswear', 'New knitwear: 15% off'),
    unit(right1[2], 'Rushmere', 'fashion', 'Shoes'),
    unit(right1[3], 'Stavely', 'fashion', 'Menswear'),
    unit(right1[4], 'Torvane', 'leisure', 'Sports and outdoor', 'Running shoes: 20% off'),
    unit(right1[5], 'Umberleigh', 'fashion', 'Denim'),
    unit(right1[6], 'Verrick', 'leisure', 'Phones and gadgets'),
    unit([[129.9, -49.8], [135.5, -48.5], [147.3, -60.9], [143.5, -64.5]], 'Wistow', 'beauty', 'Jewellery'),
    ['Yarlside', 'home', 'Furniture and homeware', corner(136.3, -48.3), [141.5, -41.5], 'Table lamps from 15.00'],
    isle(0, 'Brindle Bar', 'food', 'Juice and smoothies'),
    isle(1, 'Corvane', 'beauty', 'Make-up', 'Free mini makeover'),
    isle(2, 'Dapplewood', 'leisure', 'Toys'),
    isle(3, 'Elverstone', 'fashion', 'Streetwear'),
    isle(4, 'Farrowdale', 'leisure', 'Books and gifts', 'Three books for two'),
    isle(5, 'Gossamer', 'beauty', 'Eyewear'),
    isle(6, 'Hopkiln', 'food', 'Ice cream'),
    isle(7, 'Inglemoor', 'fashion', 'Childrenswear'),
    isle(8, 'Jessamine', 'home', 'Flowers and candles'),
    isle(9, 'Kelvane', 'fashion', 'Lingerie'),
    isle(10, 'Loxcombe', 'fashion', 'Bags and luggage'),
    isle(11, 'Merrivane', 'fashion', 'Accessories'),
    isle(12, 'Nettlebeck', 'beauty', 'Skincare'),
    unit(south1[0], 'Oakhanger', 'home', 'Kitchenware'),
    unit(south1[1], 'Pomfret', 'food', 'Bakery', 'Cinnamon buns, four for three'),
    unit(south1[2], 'Quillet', 'leisure', 'Stationery'),
    unit(south1[3], 'Ravensworth', 'fashion', 'Suits'),
    unit(south1[4], 'Sablewick', 'home', 'Bedding'),
    unit(south1[5], 'Thornbury', 'leisure', 'Music and audio'),
    unit(south1[6], 'Ullswick', 'beauty', 'Hair salon'),
    unit([[118.7, -29], [125, -28], [130, -26], [130, -20], [118.7, -20]], 'Vanterpool', 'food', 'Chocolate'),
  ] as Entry[]).map(shop('l1')),
  ...([
    ['Wolfram', 'leisure', 'Electronics', [[55.2, -73], [55, -68], [53.7, -52.5], [26.8, -52.5], [26.8, -73]], [54.5, -62], 'Headphones: 25% off'],
    unit(S2, 'Yeldersley', 'beauty', 'Watches'),
    unit(S3, 'Aldwark', 'fashion', 'Hats and scarves'),
    unit(northWest[0], 'Barrowfell', 'home', 'Rugs'),
    unit(northWest[1], 'Candover', 'fashion', 'Occasionwear'),
    unit(northWest[2], 'Dunscar', 'leisure', 'Cameras'),
    unit(northWest[3], 'Ember Lane', 'beauty', 'Nails'),
    unit(northWest[4], 'Fenwarden', 'food', 'Tea'),
    unit(northWest[5], 'Grimsdale', 'leisure', 'Board games', 'Family games: 10% off'),
    unit(northWest[6], 'Hawkesley', 'beauty', 'Opticians'),
    unit([[84.3, -129.5], [87, -138], [91, -134], [86, -128]], 'Islay', 'beauty', 'Gifts'),
    unit([[82, -121.8], [83.9, -128.8], [88, -125], [88.9, -117]], 'Juniper Row', 'food', 'Sandwiches'),
    unit([[79.3, -112], [81.5, -121], [88.5, -116], [95.7, -111], [87, -104.5]], 'Kestering', 'fashion', 'Activewear', 'Leggings: two for one'),
    unit([[78, -101.5], [77.3, -106.5], [78.5, -111.4], [86.3, -104.2], [80, -98.3]], 'Lunderby', 'home', 'Lighting'),
    unit([[84, -96.2], [80.6, -98], [86.8, -103.5], [90, -101]], 'Mossgate', 'beauty', 'Soap'),
    unit(right2[0], 'Norrington', 'fashion', 'Shirts'),
    unit(right2[1], 'Osmotherley', 'beauty', 'Cosmetics'),
    unit(right2[2], 'Penhallow', 'fashion', 'Shoes and boots', 'Winter boots: 30% off'),
    unit(right2[3], 'Quarrendon', 'fashion', 'Family clothing'),
    unit(right2[4], 'Rotherby', 'leisure', 'Outdoor gear'),
    unit(right2[5], 'Silverdale', 'fashion', 'Jeans'),
    unit(right2[6], 'Tamblyn', 'home', 'Glass and china'),
    ['Ulverston', 'home', 'Home and garden', corner(137.3, -48.8), [141.5, -41.5]],
    isle(0, 'Vellacott', 'food', 'Frozen yoghurt'),
    isle(1, 'Wexley', 'beauty', 'Hairdresser'),
    isle(2, 'Yewdale', 'leisure', 'Comics'),
    isle(3, 'Arkendale', 'fashion', 'Knitwear', 'Jumpers: 20% off'),
    isle(4, 'Brackley Moon', 'home', 'Curtains and fabric'),
    isle(5, 'Cotherstone', 'beauty', 'Silver'),
    isle(6, 'Dovecote', 'food', 'Crepes'),
    isle(7, 'Everleigh', 'fashion', 'Babywear'),
    isle(8, 'Foxholt', 'leisure', 'Pets'),
    isle(9, 'Greyfriar', 'fashion', 'Workwear'),
    isle(10, 'Hethersett', 'leisure', 'Art supplies'),
    isle(11, 'Ivelet', 'fashion', 'Socks and tights'),
    isle(12, 'Jacoby', 'beauty', 'Vitamins'),
    unit([[40.2, -43], [49, -43], [52.3, -45], [52.3, -49], [40.2, -49]], 'Kiln and Crust', 'food', 'Pizza', 'Lunch slice and drink: 6.00'),
    ['Lemon Wok', 'food', 'Noodles', [[24.5, -49], [39.6, -49], [39.6, -43], [24.5, -43]], [37.8, -43]],
    ['Mangal House', 'food', 'Grill', [[35, -42], [35, -27], [24.3, -27], [24.3, -42]], [35, -34]],
    ['Nook Cafe', 'food', 'Cafe', [[74, -25], [83, -25], [83, -16], [74, -16], [72, -18], [72, -23]], [78.5, -25]],
    ...['Orlestone,fashion,Dresses', 'Patchway,leisure,Crafts', 'Redmire,beauty,Barber', 'Skelwith,fashion,Trainers', 'Tattershall,food,Sweets']
      .map((t, i) => { const [n, c, s] = t.split(','); return unit(south2[i], n, c as Category, s); }),
  ] as Entry[]).map(shop('l2')),
  ...([
    unit([[68, -104.7], [79.4, -118], [71, -131], [54.5, -117.5], [65.3, -107.5]], 'Ironwood Gym', 'leisure', 'Fitness club'),
    unit([[60, -99.5], [64.4, -107], [53.5, -117], [34.4, -95.8], [48.2, -84.8], [50, -88.5]], 'Blue Lane Pool', 'leisure', 'Swimming pool'),
    ...row([78, -106.5], [0, 24, 38, 52, 66, 80], [21, 21, 21, 21, 21])
      .map((poly, i) => unit(poly, `Cinema Screen ${i + 1}`, 'leisure', i ? 'Cinema' : 'Cinema, large screen', i === 2 ? 'Popcorn free with any ticket' : undefined)),
    unit([[150, -42.2], [141, -46], [138.6, -50.4], [152.8, -65.8], [158.3, -60.5], [158.3, -42.2]], 'Arcade Nine', 'leisure', 'Games and bowling'),
  ] as Entry[]).map(shop('l3')),
];

// ---- Openings, back rooms and garden --------------------------------------

const V1: P[] = [[63, -88.5], [65, -90], [67, -89.5], [67.8, -87], [64.7, -73.3], [59.5, -75]];
const V2: P[] = [[58.2, -71.3], [64.2, -69.8], [60.7, -52], [59, -50.5], [57, -52]];
const V3: P[] = [[83.7, -88], [84.5, -89.3], [86.2, -89], [101.2, -75], [98.2, -71], [86.5, -80.5]];
const V4: P[] = [[110.2, -67], [125.5, -53.7], [125.2, -51.5], [123, -51], [119.5, -52.3], [107, -64]];
const HEART: P[] = [[122.7, -41.5], [124.5, -43.3], [128.6, -44], [129, -42], [131.6, -42], [131.8, -44], [136, -44.3], [138, -42.5], [137.8, -39.5], [133.5, -30.6], [129, -30.4], [123, -38]];
/** A slot for one pair of escalators */
const slot = (a: P, b: P, w = 1.9): P[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = ((b[1] - a[1]) / l) * w, z = (-(b[0] - a[0]) / l) * w;
  return [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]];
};
const core: P[] = [[78, -57.6], [86.4, -57.6], [86.4, -50.2], [78, -50.2]];
const behind = (o: P, [a, b, c]: [number, number, number], d: number, e: number): P[] => [go(o, a, d), go(o, b, d), go(o, b, e), go(o, c, e), go(o, c, 28), go(o, a, 28)];

const solids: FreePlan['solids'] = {
  l1: [
    core,
    [[0.5, -3.5], [-0.3, -6], [10.5, -66], [12.3, -72], [34, -72.7], [34, -62.5], [26, -62.5], [26, -15.5], [33.7, -15.5], [33.7, -10.5], [16, -10.5], [16, -1], [11.5, -3.5]],
    [[13.5, -74], [34.5, -73.7], [40.3, -77.5], [48.8, -86.3], [56, -96.8], [49.3, -97], [47.5, -101], [44.5, -104.5], [29, -89.8]],
    [[55, -106.5], [57.5, -104.3], [71.8, -121.3], [76.5, -127], [72.5, -131.5], [54.5, -113]],
    [[74, -132.5], [81, -139.5], [88, -133.5], [80.5, -128.3]],
    [[91.5, -146], [111, -170], [121.3, -160.5], [99, -134.5], [92, -134.5], [89, -139]],
    behind([84, -92.3], [0.2, 10.2, 20.6], 14.5, 20.5),
    [[158.5, -25], [166.5, -25], [168, -28], [168, -44], [165, -52], [158.5, -62]],
    [[119, -19.5], [133.8, -19.5], [133.8, -0.5], [122, -0.5], [119, -5]],
    [[134.3, -24.4], [166, -24.4], [159.5, -3], [157.5, -0.5], [134.3, -0.5]],
  ],
  l2: [
    core,
    [[0.5, -3], [-0.3, -6], [3.4, -25], [52, -25], [52, -4], [44, -3.5], [41, -0.5], [4, -0.5]],
    [[3.7, -25.6], [11.8, -70], [13.2, -73.5], [21.5, -81], [26, -73.5], [26.2, -52], [23.8, -49.5], [23.8, -25.6]],
    [[27, -74], [40.3, -74], [40.3, -76.5], [48.8, -86.3], [56, -96.8], [49.3, -97], [47.5, -101], [44.5, -104.5], [22.5, -82]],
    [[91.5, -146], [111, -170], [121.3, -160.5], [99, -134.5], [92, -134.5], [88.5, -139]],
    [[86.7, -127.7], [91.7, -133.6], [98, -133.6], [91.8, -124.8], [88.6, -124.3]],
    row([85.5, -94.5], [0, 14.4], [27])[0].map((p, i) => (i < 2 ? go([85.5, -94.5], i ? 14.2 : 0.2, 12.6) : p)),
    [[158.5, -25], [166.5, -25], [168, -28], [168, -44], [165, -52], [158.5, -62]],
    [[84.5, -15], [133.8, -15], [133.8, -0.5], [92, -0.5], [88, -4], [84.5, -4]],
    [[134.3, -24.4], [166, -24.4], [159.5, -3], [157.5, -0.5], [134.3, -0.5]],
  ],
  l3: [
    [[79, -57.3], [85, -57.3], [85, -52], [79, -52]],
    [[17, -65], [43.5, -65], [43.5, -73], [57, -70.5], [61, -88], [58.5, -95], [50.5, -88], [48.5, -84.2], [34, -95.2], [30.5, -91], [21, -78]],
    [[79.5, -145], [105, -173.5], [109, -173.8], [120.8, -162], [120.8, -159.5], [93.3, -127.5], [86, -132.5], [88, -136]],
    [[159, -60], [165, -51], [168, -44], [168, -38], [159, -38]],
    [[0.3, -6], [8, -25.5], [44, -25.5], [48.5, -22], [48, -18], [43, -2.5], [2.5, -2.5]],
    [[125, -25.3], [163, -25.3], [166.3, -21], [159.5, -2.5], [126, -2.5], [120.5, -6], [121, -11]],
  ],
  p1: [], p2: [],
};
const areas: FreePlan['areas'] = {
  l3: [
    { kind: 'green', poly: [[74, -80], [82, -77.5], [87, -68.5], [84, -62], [67.5, -62], [67.5, -68]] },
    { kind: 'green', poly: [[66.5, -57], [77, -57], [77, -50], [87, -50], [89, -58], [101, -60], [111, -50], [117.5, -39], [112, -33], [78, -28.5], [64, -32], [61.5, -39]] },
    { kind: 'court', poly: [[19.5, -62.5], [43.5, -62.5], [43.5, -50.5], [19.5, -50.5]] },
    { kind: 'green', poly: [[16, -47], [40, -47], [44, -38], [36, -33], [13, -33]] },
    { kind: 'green', poly: [[74, -19], [112, -19], [113, -3], [70, -3]] },
    { kind: 'green', poly: [[137, -35], [158, -35], [156, -29], [134, -29]] },
    // Glass roofs over the voids below
    { kind: 'glass', poly: [[62.5, -87.5], [67, -88], [64.2, -74], [60.5, -74.5]] },
    { kind: 'glass', poly: [[59, -70.5], [63.2, -69.5], [59.8, -53], [57.7, -53]] },
    { kind: 'glass', poly: HEART.filter((_, i) => i !== 3 && i !== 4) },
  ],
};

// ---- Lifts and escalators ----------------------------------------------------

const every: Level[] = ['l3', 'l2', 'l1', 'p1', 'p2'];
const lifts: FreePlan['lifts'] = [
  { id: '1', x: 82, z: -55.5, door: [82, -58.6], levels: every },
  { id: '2', x: 51.6, z: -103.2, door: [54, -100.8], levels: every.slice(1) },
  { id: '3', x: 94.2, z: -146.9, door: [92.1, -148.5], levels: ['l2', 'l1'] },
];
const escalators: FreePlan['escalators'] = [
  { id: '1', lower: 'p2', upper: 'l1', bottom: [130.3, -43.3], top: [131.3, -29.8] },
  { id: '2', lower: 'p1', upper: 'l1', bottom: [96.2, -75.2], top: [109.9, -62.5] },
  { id: '3', lower: 'l1', upper: 'l2', bottom: [65.9, -87.8], top: [61.7, -72.9] },
  { id: '4', lower: 'l1', upper: 'l2', bottom: [87, -84.5], top: [100.4, -72.2] },
  { id: '5', lower: 'l1', upper: 'l2', bottom: [91.2, -32.7], top: [105.8, -31.4] },
  { id: '6', lower: 'l1', upper: 'l2', bottom: [130.3, -43.3], top: [131.3, -29.8] },
  { id: '7', lower: 'l1', upper: 'l2', bottom: [97.5, -158.5], top: [87.8, -147] },
  { id: '8', lower: 'l2', upper: 'l3', bottom: [107.5, -66.6], top: [119, -55.9] },
];
const hole = (id: string) => { const e = escalators.find((q) => q.id === id)!; return slot(e.bottom, e.top); };
const voids: FreePlan['voids'] = {
  l3: [V3, [[110.2, -67], [119.6, -58.6], [116, -54.5], [107, -64]]],
  l2: [V1, V2, V3, V4, HEART, [[78.5, -32], [104.4, -33.9], [104.4, -28.6], [79, -28.6], [77.7, -30]], [[107.6, -34], [111.7, -34.1], [118, -31.2], [118, -29.5], [116.5, -28.6], [107.6, -28.6]], hole('7')],
  l1: [HEART, hole('2')],
  p1: [HEART],
  p2: [],
};

// ---- Where people can walk ----------------------------------------------------

const path = (...ps: P[]): Line[] => ps.slice(1).map((b, i) => [...at(ps[i]), ...at(b)] as Line);
const ring: P[] = [[120.9, -36.3], [123.5, -33], [124.8, -30], [128, -28.6], [131.3, -28.6], [136, -31.3], [139.7, -40.5], [138.4, -45.5]];
const shopWalks: Record<string, Line[]> = {
  l1: [
    ...path([68.5, -91], [62.3, -87], [59.2, -77.5], [57.6, -72], [57.8, -58], [60.2, -51], [60.5, -42], [64, -32.6]),
    ...path([68.5, -91], [69, -85.5], [66.3, -75], [64.5, -65], [63.5, -59.8], [60.2, -51]),
    ...path([63.5, -59.8], [85.5, -59.8]),
    ...path([68.5, -91], [65, -92.5], [54, -100.8]),
    ...path([68.5, -91], [82.9, -91.1], [128.3, -48.2], [138.4, -45.5]),
    ...path([68.5, -91], [77, -88.2], [86.8, -79.2], [115.1, -52.9], [120.9, -47.3], [120.9, -36.3]),
    ...path([113, -54.85], [117.4, -58.5]),
    ...path([120.9, -47.3], [128.3, -48.2]),
    ...path(...ring),
    ...path([64, -32.6], [88, -35.2], [107, -36], [120.9, -36.3]),
    ...path([64, -32.6], [77.5, -30.4], [118, -30.4], [123.5, -33]),
    ...path([77.5, -30.4], [77.5, -0.8]),
    ...path([104.8, -172], [97.5, -158.5], [99.3, -157], [92.1, -148.5]),
  ],
  l2: [
    ...path([92.1, -148.5], [90.3, -145], [87, -145.5]),
    ...path([71.5, -103], [66.5, -101]),
    ...path([87, -145.5], [83.3, -136], [79, -124], [74.8, -113], [71.5, -103], [70.5, -93.5]),
    ...path([70.5, -93.5], [63.2, -92.5], [60.9, -85.5], [58.2, -76.5], [56.6, -71], [55.4, -52], [57, -47], [60, -47]),
    ...path([70.5, -93.5], [69.7, -88], [66.3, -74], [65.3, -68], [63.8, -59.8], [61.7, -51.5], [60, -47], [59.5, -40], [60, -36]),
    ...path([57.5, -73.5], [65.9, -71.6]),
    ...path([63.8, -59.8], [85.5, -59.8]),
    ...path([63.2, -92.5], [54, -100.8]),
    ...path([70.5, -93.5], [84.5, -93.5], [135.5, -46.6], [138.4, -45.5]),
    ...path([70.5, -93.5], [79, -88], [86.6, -78.7], [114.8, -52.5], [120.9, -47], [120.9, -36.3]),
    ...path([100.7, -65.6], [108, -71.9]),
    ...path([120.9, -47], [135.5, -46.6]),
    ...path(...ring),
    ...path([60, -36], [74, -33.7], [88, -35], [106, -36.3], [120.9, -36.3]),
    ...path([60, -36], [60, -27.5], [70, -26.8], [118, -26.8], [124.8, -30]),
    ...path([106, -36.3], [106, -26.8]),
    ...path([60, -27.5], [63, -12]),
    ...path([59.5, -40], [37.5, -40], [37.5, -30]),
  ],
  l3: [
    ...path([73.5, -103.5], [84, -117]),
    ...path([73.5, -103.5], [65.5, -102]),
    ...path([73.5, -103.5], [134.3, -49.3], [141, -42.6], [156, -39.5]),
    ...path([73.5, -103.5], [72, -93], [70.5, -84], [65.2, -69], [65, -59.8], [60, -52], [58.5, -38], [63, -25.5], [90, -24], [116, -27.5], [120.5, -38], [119, -50], [122, -58.5]),
    ...path([65, -59.8], [88.5, -59.8], [102.6, -70], [107.9, -73.2]),
    ...path([60, -52], [46, -49]),
  ],
};

// ---- Parking ------------------------------------------------------------------

/** Is the point inside the shape? */
const inside = ([x, z]: P, poly: P[]) => poly.reduce((v, a, i) => {
  const b = poly[(i + 1) % poly.length];
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !v : v;
}, false);
const AISLES = [16, 33, 50, 67, 84, 101, 118, 135, 152];
const CROSS = [-30, -59.8, -90];
/** The furthest a north-south aisle can run before it meets the outside wall */
const topOf = (x: number) => { let z = -6; while ([-6, 0, 6].every((o) => inside([x + o, z - 3], PARKING))) z -= 0.5; return z; };
const parkingWalks: P[][] = [
  // The aisle at 135 stops on either side of the heart-shaped void
  ...AISLES.flatMap((x): P[][] => (x === 135 ? [[[x, topOf(x)], [x, -45.5]], [[x, CROSS[0]], [x, -5]]] : [[[x, topOf(x)], [x, -5]]])),
  [[12, CROSS[0]], [166, CROSS[0]]], [[17, CROSS[1]], [152, CROSS[1]]], [[33, CROSS[2]], [118, CROSS[2]]],
];
const QUARTERS: { rect: [number, number, number, number]; label: P }[] = [
  { rect: [-2, -140, 58.5, 1], label: [33, -45] },
  { rect: [58.5, -45, 109.5, 1], label: [84, -19] },
  { rect: [58.5, -140, 109.5, -45], label: [84, -100] },
  { rect: [109.5, -140, 170, 1], label: [135, -19] },
];
const keepClear: Record<string, [number, number, number][]> = {
  p1: [[82, -56, 6], [54, -101, 6], [96, -75, 5], [103, -69, 6], [130, -41, 9], [131, -33, 7], [140, -38, 8]],
  p2: [[82, -56, 6], [54, -101, 6], [130, -43, 7], [131, -35, 5]],
};
const zones: ParkingZone[] = [], pillars: Pillar[] = [];
for (const [level, letters] of [['p1', 'ABCD'], ['p2', 'EFGH']] as const) QUARTERS.forEach(({ rect: [x0, z0, x1, z1], label }, qi) => {
  const id = letters[qi], colour = 'ABCD'[qi] as Zone;
  const bays: ParkingZone['bays'] = [];
  const free = (bx: number, z: number) =>
    [[bx, z], [bx + 5, z], [bx, z + BAY_WIDTH], [bx + 5, z + BAY_WIDTH]].every(([x, y]) => inside([x, y], PARKING) && inside([x - 1, y], PARKING) && inside([x + 1, y], PARKING)) &&
    CROSS.every((c) => z > c + 2.5 || z + BAY_WIDTH < c - 2.5) &&
    keepClear[level].every(([x, y, r]) => Math.hypot(bx + 2.5 - x, z + 1.25 - y) > r);
  for (const a of AISLES) for (const bx of [a - 8.3, a + 3.3]) {
    if (bx < x0 || bx + 5 > x1) continue;
    let run: { x0: number; x1: number; z0: number; count: number } | null = null;
    for (let z = Math.max(z0, topOf(a)); z + BAY_WIDTH <= Math.min(z1, -3); z += BAY_WIDTH) {
      if (free(bx, z)) { if (run) run.count++; else bays.push(run = { x0: bx, x1: bx + 5, z0: z, count: 1 }); } else run = null;
    }
  }
  const [cx, cz] = at([0, 0]);
  const good = bays.filter((b) => b.count > 1);
  zones.push({ id, name: `Zone ${id}`, level, colour, rect: [x0 + cx, z0 + cz, x1 + cx, z1 + cz], label: at(label), bays: good.map((b) => ({ ...b, x0: b.x0 + cx, x1: b.x1 + cx, z0: b.z0 + cz })) });
  // Pillars stand between the backs of two rows, on the building's 8.5 m grid
  const spots: P[] = [];
  for (const a of AISLES) for (let z = -8; z > -125; z -= 8.5) {
    const x = a + 8.5;
    if (x > x0 && x < x1 && z > z0 && z < z1 && good.some((b) => Math.abs(b.x1 - (x - 0.2)) < 0.6 && z > b.z0 && z < b.z0 + b.count * BAY_WIDTH)) spots.push([x, z]);
  }
  const step = Math.max(1, spots.length / 12);
  for (let i = 0; i < Math.min(12, spots.length); i++) {
    const [x, z] = at(spots[Math.floor(i * step)]);
    pillars.push({ id: `pillar-${id.toLowerCase()}${i + 1}`, label: `${id}${i + 1}`, level, zone: id, colour, x, z });
  }
});

const place = (id: string, name: string, level: Level, p: P, sign?: string, turn?: number): Anchor => ({ id, name, level, x: at(p)[0], z: at(p)[1], sign, turn });
const both = <T,>(f: () => T) => ({ p1: f(), p2: f() });

export const whitelines = completeMall({
  id: 'whitelines',
  name: 'White Lines',
  about: 'Real building, 168 by 175 m: diagonal malls, roof garden and cinema. Traced from plans by Archimatika',
  linkPrefix: 'white/',
  footprint: { w: 171, d: 176 },
  levels, shops, zones, pillars,
  cores: [], wells: {},
  walkways: { ...shopWalks, ...both(() => parkingWalks.flatMap((w) => path(...w))) },
  planters: {
    l3: ([[75, -76], [79, -72], [72, -66], [80, -65], [70, -52], [67, -42], [73, -36], [82, -33], [90, -48], [95, -55], [103, -54], [108, -44], [98, -40], [113, -37], [88, -36], [20, -43], [27, -38], [35, -42], [78, -14], [84, -7], [92, -14], [99, -7], [106, -14], [141, -32], [149, -32]] as P[]).map(at),
    l2: ([[60, -20], [68, -12], [56, -15]] as P[]).map(at),
  },
  places: [
    place('south-entrance', 'South entrance', 'l1', [77.5, -1], 'South entrance', 0),
    place('north-entrance', 'North entrance', 'l1', [104.3, -171.5], 'North entrance', -0.82),
    place('main-entrance', 'Main entrance, east side', 'p2', [165.5, -30], 'Main entrance', Math.PI / 2),
    place('food-hall', 'Food hall', 'l2', [63, -13]),
    place('cinema-foyer', 'Cinema foyer', 'l3', [110, -71]),
    place('roof-garden', 'Roof garden', 'l3', [90, -24]),
    place('sports-court', 'Sports court', 'l3', [46, -50]),
    place('heart', 'Heart atrium', 'l1', [124, -47.7]),
  ],
  start: 'south-entrance',
  liftId: () => '', escalatorId: () => '',
  stackTurn: 0.3,
  floorLabel: at([20, -6]),
  nearView: 38,
  free: {
    outline: { l3: all(OUTLINE), l2: all(OUTLINE), l1: all(OUTLINE), p1: all(PARKING), p2: all(PARKING) },
    voids: Object.fromEntries(Object.entries(voids).map(([l, v]) => [l, v.map(all)])),
    solids: Object.fromEntries(Object.entries(solids).map(([l, v]) => [l, v.map(all)])),
    areas: Object.fromEntries(Object.entries(areas).map(([l, v]) => [l, v.map((a) => ({ ...a, poly: all(a.poly) }))])),
    lifts: lifts.map((l) => { const [x, z] = at([l.x, l.z]); return { ...l, x, z, door: at(l.door) }; }),
    escalators: escalators.map((e) => ({ ...e, bottom: at(e.bottom), top: at(e.top) })),
  },
});
