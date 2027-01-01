/**
 * Demo 2: Skerrow Mile, a very long mall: 48 m wide and 240 m long, 1 to 5.
 * Two shop floors sit between parking below (basement, ground) and above (level 3, roof).
 * z runs from the north end (negative) to the main entrance at the south end (positive).
 */
import type { Category, Zone } from '../theme';
import { completeMall, type CarRamp, type Core, type Level, type LevelInfo, type Line, type ParkingZone, type Pillar, type Shop, type Well } from './mall';

const W = 48, D = 240;
const levels: LevelInfo[] = [
  { id: 'roof', name: 'Roof parking', short: 'R', parked: 0.18 },
  { id: 'l3', name: 'Level 3 parking', short: '3', parked: 0.4 },
  { id: 'l2', name: 'Level 2', short: '2' },
  { id: 'l1', name: 'Level 1', short: '1' },
  { id: 'g', name: 'Ground parking', short: 'G', parked: 0.66 },
  { id: 'b1', name: 'Basement parking', short: 'B1', parked: 0.5 },
];

/** Five groups of lifts and escalators, numbered from the main entrance, spread evenly so no shop or pillar is far from one. */
const cores: Core[] = [88, 44, 0, -44, -88].map((z, i) => ({ id: `${i + 1}`, name: `${i + 1}`, z, lifts: 2 }));
/** Extra ways across the mall, halfway between the groups. */
const CROSSINGS = [-66, -22, 22, 66];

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

/** Each zone is 60 m long. Its bays leave gaps so people can reach the lifts and doors, and cars the ramps. */
const BANDS = [
  { from: -120, sign: -72, bays: [{ z0: -115.75, count: 10 }, { z0: -84.25, count: 9 }], columns: [-108.25, -98.25, -74.25] },
  { from: -60, sign: -29, bays: [{ z0: -58, count: 4 }, { z0: -40.25, count: 15 }], columns: [-53, -30.25, -12.75] },
  { from: 0, sign: 29, bays: [{ z0: 2.75, count: 15 }, { z0: 48, count: 4 }], columns: [12.75, 30.25, 53] },
  { from: 60, sign: 72, bays: [{ z0: 61.75, count: 9 }, { z0: 90.75, count: 10 }], columns: [74.25, 98.25, 108.25] },
];
// No zone is called B, G or R, because those are floors here.
const bands = ([['b1', 'ACDE'], ['g', 'FHJK'], ['l3', 'LMNP'], ['roof', 'STUV']] as [Level, string][]).flatMap(
  ([level, letters]) => [...letters].map((id, i) => ({ id, level, colour: 'ABCD'[i] as Zone, ...BANDS[i] })),
);
const zones: ParkingZone[] = bands.map(({ id, level, colour, from, sign, bays }) => ({
  id, level, colour, name: `Zone ${id}`,
  rect: [-W / 2, from, W / 2, from + 60],
  label: [0, sign],
  bays: [[-24, -19], [-13, -8], [8, 13], [19, 24]].flatMap(([x0, x1]) => bays.map((b) => ({ x0, x1, ...b }))),
}));
const pillars: Pillar[] = bands.flatMap((q) =>
  q.columns.flatMap((z, row) =>
    [-19, -13, 13, 19].map((x, col) => {
      const n = row * 4 + col + 1;
      return { id: `pillar-${q.id.toLowerCase()}${n}`, label: `${q.id}${n}`, level: q.level, zone: q.id, colour: q.colour, x, z };
    }),
  ),
);

// ---- Wells, bridges and walkways -------------------------------------------

const wells: Record<Level, Well[]> = {
  l2: [[-79, -54, -66], [-35, -10, -22], [9, 34, 22], [53, 78, 66]].map(([z0, z1, bridge]) => ({ x0: -4, x1: 4, z0, z1, bridge })),
};
const across = (x: number, zs: number[]) => zs.map((z): Line => [-x, z, x, z]);
const coreZ = cores.map((c) => c.z);
const shopWalks: Line[] = [[-7, -101, -7, 101], [7, -101, 7, 101], ...across(7, [-101, ...coreZ, ...CROSSINGS, 101])];
const parkingWalks: Line[] = [
  [-16, -117, -16, 117], [16, -117, 16, 117], [-7, -117, -7, 117], [7, -117, 7, 117],
  ...across(16, [-117, ...coreZ, 117]), ...across(7, CROSSINGS),
];
/** The ground floor also has doors on both long sides. */
const groundWalks: Line[] = [...parkingWalks, ...across(24, [-44, 44]), [0, -120, 0, -117], [0, 117, 0, 120]];

/** Four places to drive in, each with a ramp to the other parking floors. */
const rampsSigned = (sign: string): CarRamp[] => ([-1, 1] as const).flatMap((s) => [-88, 88].map((z) => ({ side: s, z, sign })));

export const skerrow = completeMall({
  id: 'skerrow',
  name: 'Skerrow Mile',
  about: 'Very long mall, 48 by 240 m: two shop floors between parking below and above',
  linkPrefix: 'long/',
  footprint: { w: W, d: D },
  levels, shops, zones, pillars, cores, wells,
  walkways: { l1: shopWalks, l2: shopWalks, b1: parkingWalks, g: groundWalks, l3: parkingWalks, roof: parkingWalks },
  planters: {
    l1: [-73, -59, -29, -15, 15, 29, 59, 73].map((z) => [0, z]),
    roof: [-105, -58, -15, 15, 58, 105].map((z) => [0, z]),
  },
  ramps: { g: rampsSigned('Car entrance'), b1: rampsSigned('Car ramp'), l3: rampsSigned('Car ramp'), roof: rampsSigned('Car ramp') },
  places: [
    { id: 'main-entrance', name: 'Main entrance, south end', level: 'g', x: 0, z: 118.5, sign: 'Main entrance' },
    { id: 'north-entrance', name: 'North entrance', level: 'g', x: 0, z: -118.5, sign: 'North entrance' },
    { id: 'west-entrance-1', name: 'West entrance 1, by lift 2', level: 'g', x: -23.5, z: 44, sign: 'West 1' },
    { id: 'west-entrance-2', name: 'West entrance 2, by lift 4', level: 'g', x: -23.5, z: -44, sign: 'West 2' },
    { id: 'east-entrance-1', name: 'East entrance 1, by lift 2', level: 'g', x: 23.5, z: 44, sign: 'East 1' },
    { id: 'east-entrance-2', name: 'East entrance 2, by lift 4', level: 'g', x: 23.5, z: -44, sign: 'East 2' },
    { id: 'bridge-south', name: 'South bridge, Level 2', level: 'l2', x: -7, z: 66 },
    { id: 'bridge-north', name: 'North bridge, Level 2', level: 'l2', x: -7, z: -66 },
  ],
  start: 'main-entrance',
  liftId: (c, l) => `lift-${c.id}-${l}`,
  escalatorId: (c, l, dir) => `escalator-${c.id}-${l}-${dir}`,
  // Seen from the side, so the length runs across the screen
  stackTurn: 1.35,
  floorLabel: [20, 84],
  nearView: 30,
});
