/**
 * Demo 2: Skerrow Mile, a very long mall: 48 m wide and 240 m long, 1 to 5.
 * Two shop floors sit between parking below (basement, ground) and above (level 3, roof).
 * z runs from the north end (negative) to the main entrance at the south end (positive).
 */
import type { Category, Zone } from '../theme';
import { completeMall, type Core, type Level, type LevelInfo, type Line, type ParkingZone, type Pillar, type Shop, type Well } from './mall';

const W = 48, D = 240;
const levels: LevelInfo[] = [
  { id: 'roof', name: 'Roof parking', short: 'R', parked: 0.18 },
  { id: 'l3', name: 'Level 3 parking', short: '3', parked: 0.4 },
  { id: 'l2', name: 'Level 2', short: '2' },
  { id: 'l1', name: 'Level 1', short: '1' },
  { id: 'g', name: 'Ground parking', short: 'G', parked: 0.66 },
  { id: 'b1', name: 'Basement parking', short: 'B1', parked: 0.5 },
];

/** Three lift and escalator groups, so nobody walks the whole length to change floor. */
const cores: Core[] = [
  { id: 'north', name: 'north', z: -60 },
  { id: 'centre', name: 'centre', z: 0 },
  { id: 'south', name: 'south', z: 60 },
];
const CROSSINGS = [-83, -30, 30, 83];

// ---- Shops: listed north to south along each side -------------------------

type Entry = [name: string, category: Category, sells: string, promo?: string];
const westLengths = [20, 16, 18, 14, 22, 16, 18, 14, 20, 16, 18, 16];
const eastLengths = [14, 18, 16, 22, 16, 20, 14, 18, 16, 20, 18, 16];
const idOf = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-');

function side(level: Level, west: boolean, lengths: number[], list: Entry[]): Shop[] {
  let z = -104;
  return list.map(([name, category, sells, promo], i) => {
    const z0 = z;
    z += lengths[i];
    return {
      id: idOf(name), level, name, category, sells, promo,
      rect: west ? [-W / 2, z0, -10, z] : [10, z0, W / 2, z],
      door: [west ? -10 : 10, (z0 + z) / 2],
    };
  });
}
const end = (level: Level, north: boolean, [name, category, sells, promo]: Entry): Shop => ({
  id: idOf(name), level, name, category, sells, promo,
  rect: north ? [-W / 2, -D / 2, W / 2, -104] : [-W / 2, 104, W / 2, D / 2],
  door: [0, north ? -104 : 104],
});

const shops: Shop[] = [
  // ==== Level 1 ====
  end('l1', true, ['Zennor Hall', 'fashion', 'Department store']),
  ...side('l1', true, westLengths, [
    ['Aldermoor', 'fashion', 'Womenswear'],
    ['Brackenfold', 'fashion', 'Knitwear', 'Lambswool jumpers: 20% off'],
    ['Cindle', 'beauty', 'Make-up'],
    ['Dunmarrow', 'fashion', 'Menswear'],
    ['Eskerlane', 'leisure', 'Outdoor gear'],
    ['Fablewick', 'leisure', 'Books', 'Any three picture books for 12.00'],
    ['Garrowby', 'fashion', 'Shoes'],
    ['Hesperine', 'beauty', 'Jewellery'],
    ['Inkerley', 'leisure', 'Stationery and art'],
    ['Jorvane', 'fashion', 'Denim', 'Free hemming on all jeans today'],
    ['Kestrelle', 'beauty', 'Scent'],
    ['Lindenfold', 'fashion', 'Kidswear'],
  ]),
  ...side('l1', false, eastLengths, [
    ['Merrowick', 'fashion', 'Bags and luggage'],
    ['Nettlecombe', 'beauty', 'Soaps and bath', 'Four soaps for the price of three'],
    ['Orrisdale', 'beauty', 'Skincare'],
    ['Penhallick', 'fashion', 'Suits and tailoring'],
    ['Quorley', 'leisure', 'Phones and electronics'],
    ['Ravensel', 'fashion', 'Sportswear', 'Running socks free with any trainers'],
    ['Stannery', 'beauty', 'Watches'],
    ['Thimblecroft', 'home', 'Fabrics and sewing'],
    ['Umberline', 'beauty', 'Glasses and eye tests'],
    ['Veldmoor', 'fashion', 'Boots', 'Winter boots: 30% off'],
    ['Wexcombe', 'leisure', 'Toys'],
    ['Yarrowgate', 'fashion', 'Nightwear'],
  ]),
  end('l1', false, ['Ambleforde Market', 'food', 'Groceries']),

  // ==== Level 2 ====
  end('l2', true, ['Lanternfield', 'leisure', 'Cinema']),
  ...side('l2', true, eastLengths, [
    ['Basilwood', 'food', 'Italian kitchen', 'Two pasta dishes for 18.00'],
    ['Cobbleshore', 'home', 'Kitchenware'],
    ['Driftmere', 'home', 'Bedding and linen'],
    ['Emberlode', 'home', 'Lamps and lighting'],
    ['Fennelby', 'food', 'Bakery', 'Fresh loaf and a coffee for 5.00'],
    ['Gildersleeve', 'leisure', 'Music and instruments'],
    ['Harrowmint', 'food', 'Ice cream'],
    ['Islebrook', 'home', 'Furniture'],
    ['Juniper Rill', 'food', 'Juice and salads'],
    ['Kilnsea', 'home', 'Ceramics', 'Second mug half price'],
    ['Larkhollow', 'leisure', 'Board games'],
    ['Mistlethwaite', 'home', 'Candles and gifts'],
  ]),
  ...side('l2', false, westLengths, [
    ['Northquay', 'food', 'Seafood'],
    ['Oakenshade', 'home', 'Rugs and curtains', 'Free delivery on all rugs'],
    ['Pepperfold', 'food', 'Noodles'],
    ['Quillfeather', 'leisure', 'Craft supplies'],
    ['Rookhaven', 'leisure', 'Pet supplies'],
    ['Saffronel', 'food', 'Curry house', 'Lunch thali for 9.50'],
    ['Thornveil', 'beauty', 'Hair salon'],
    ['Underhay', 'home', 'Plants and garden'],
    ['Vantry', 'food', 'Coffee and cake', 'Free refill until noon'],
    ['Willowmarch', 'leisure', 'Yoga studio'],
    ['Yewbarrow', 'food', 'Burgers'],
    ['Zephyrdale', 'leisure', 'Travel shop'],
  ]),
  end('l2', false, ['Copperhearth', 'food', 'Food hall']),
];

// ---- Parking: four zones one after another on each floor -------------------

// No zone is called B, G or R, because those are floors here.
const bands = ([['b1', 'ACDE'], ['g', 'FHJK'], ['l3', 'LMNP'], ['roof', 'STUV']] as [Level, string][]).flatMap(
  ([level, letters]) => [...letters].map((id, i) => ({ id, level, colour: 'ABCD'[i] as Zone, mid: -90 + i * 60 })),
);
const zones: ParkingZone[] = bands.map(({ id, level, colour, mid }) => ({
  id, level, colour, name: `Zone ${id}`,
  rect: [-W / 2, mid - 30, W / 2, mid + 30],
  label: [0, mid + 9],
  bays: [[-24, -19], [-13, -8], [8, 13], [19, 24]].map(([x0, x1]) => ({ x0, x1, z0: mid - 26.25, count: 21 })),
}));
const pillars: Pillar[] = bands.flatMap((q) =>
  [-18.75, -1.25, 16.25].flatMap((dz, row) =>
    [-19, -13, 13, 19].map((x, col) => {
      const n = row * 4 + col + 1;
      return { id: `pillar-${q.id.toLowerCase()}${n}`, label: `${q.id}${n}`, level: q.level, zone: q.id, colour: q.colour, x, z: q.mid + dz };
    }),
  ),
);

// ---- Wells, bridges and walkways -------------------------------------------

const wells: Record<Level, Well[]> = {
  l2: [[-97, -70, -83], [-51, -10, -30], [9, 50, 30], [69, 97, 83]].map(([z0, z1, bridge]) => ({ x0: -4, x1: 4, z0, z1, bridge })),
};
const across = (x: number, zs: number[]) => zs.map((z): Line => [-x, z, x, z]);
const coreZ = cores.map((c) => c.z);
const shopWalks: Line[] = [[-7, -101, -7, 101], [7, -101, 7, 101], ...across(7, [-101, ...coreZ, ...CROSSINGS, 101])];
const parkingWalks: Line[] = [
  [-16, -117, -16, 117], [16, -117, 16, 117], [-7, -117, -7, 117], [7, -117, 7, 117],
  ...across(16, [-117, ...coreZ, 117]), ...across(7, [-90, -30, 30, 90]),
];

export const skerrow = completeMall({
  id: 'skerrow',
  name: 'Skerrow Mile',
  about: 'Very long mall, 48 by 240 m: two shop floors between parking below and above',
  linkPrefix: 'long/',
  footprint: { w: W, d: D },
  levels, shops, zones, pillars, cores, wells,
  walkways: { l1: shopWalks, l2: shopWalks, b1: parkingWalks, g: parkingWalks, l3: parkingWalks, roof: parkingWalks },
  planters: {
    l1: [-95, -72, -44, -18, 18, 44, 72, 95].map((z) => [0, z]),
    roof: [-105, -75, -45, -15, 20, 48, 75, 108].map((z) => [0, z]),
  },
  places: [
    { id: 'main-entrance', name: 'Main entrance, south end', level: 'g', x: 0, z: 118.5 },
    { id: 'north-entrance', name: 'North entrance', level: 'g', x: 0, z: -118.5 },
    { id: 'bridge-south', name: 'South bridge, Level 2', level: 'l2', x: -7, z: 83 },
    { id: 'bridge-north', name: 'North bridge, Level 2', level: 'l2', x: -7, z: -83 },
  ],
  start: 'main-entrance',
  liftId: (c, l) => `lift-${c.id}-${l}`,
  escalatorId: (c, l, dir) => `escalator-${c.id}-${l}-${dir}`,
  // Seen from the side, so the length runs across the screen
  stackTurn: 1.35,
  floorLabel: [20, 84],
  nearView: 30,
});
