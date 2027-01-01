/**
 * THE THEME FILE – every colour, font, corner size and wall height lives here.
 *
 * Change a value, save, and both the 3D model and the buttons follow.
 * Sizes marked "m" are metres in the model; sizes marked "px" are on screen.
 */
import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/jost';
import '@fontsource/marcellus';
import '@fontsource-variable/nunito';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/exo-2';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';

export type ThemeId = 'light' | 'dark' | 'warm' | 'spy' | 'neon';
export type Category = 'fashion' | 'home' | 'food' | 'beauty' | 'leisure';
export type Zone = 'A' | 'B' | 'C' | 'D';

export interface Theme {
  label: string;
  fonts: { heading: string; body: string; headingWeight: number };
  /** Interface colours */
  ui: {
    background: string;
    backdrop?: string; // optional: a gradient behind the 3D map
    panel: string;
    raised: string;
    line: string;
    text: string;
    textSoft: string;
  };
  /** The one strong route colour, and the text colour that sits on top of it */
  route: string;
  onRoute: string;
  /** Interface corner sizes (px) */
  corners: { button: number; panel: number };
  /** Interface shadow */
  shadow: string;
  /** The 3D model */
  model: {
    wallHeight: number; // m – how tall the shops are
    shopCorner: number; // m – rounding of shop corners
    shopGap: number; // m – shadow gap between neighbouring shops
    slabThickness: number; // m
    slabCorner: number; // m
    pillarHeight: number; // m
    routeWidth: number; // m
    floor: string;
    parkingFloor: string;
    slabEdge: string;
    door: string;
    core: string; // lift and escalators
    planter: string;
    foliage: string;
    car: string;
    bayLine: string;
    shops: Record<Category, string>;
    sunlight: number; // 0–1
    ambient: number; // 0–1
    /** Optional: draw see-through blocks with glowing outlines instead of solid ones */
    hologram?: {
      line: string; // outline colour
      lineWidth: number; // px
      grid: string; // floor grid colour
      gridSize: number; // m between grid lines
      fill: number; // how solid the blocks are, 0–1
    };
    /** Optional: solid blocks wrapped in glowing bands, with light trails along the walkways */
    neon?: {
      light: string; // the bright core of each band
      glow: string; // the haze around it
      bands: number; // how many bands up each wall
      bandWidth: number; // px
      glowWidth: number; // px
      trails: string; // light trails on the floor
    };
  };
  /** Parking zone colours, and the text colour that sits on top of them */
  zones: Record<Zone, string>;
  onZone: string;
}

/** With a route on show, how solid the floors are that you neither start from nor end on: 0.2 is 80% see-through. */
export const OTHER_FLOORS_OPACITY = 0.2;

export const themes: Record<ThemeId, Theme> = {
  light: {
    label: 'Light',
    fonts: {
      heading: '"Instrument Sans Variable", system-ui, sans-serif',
      body: '"Instrument Sans Variable", system-ui, sans-serif',
      headingWeight: 600,
    },
    ui: {
      background: '#e9edef',
      panel: '#ffffff',
      raised: '#eef1f3',
      line: '#d3dade',
      text: '#182025',
      textSoft: '#55626a',
    },
    route: '#d9300f',
    onRoute: '#ffffff',
    corners: { button: 10, panel: 16 },
    shadow: '0 6px 24px rgba(24, 40, 50, 0.14)',
    model: {
      wallHeight: 3.6,
      shopCorner: 0.35,
      shopGap: 0.4,
      slabThickness: 0.7,
      slabCorner: 1.5,
      pillarHeight: 3,
      routeWidth: 1.3,
      floor: '#fbfcfc',
      parkingFloor: '#f1f4f5',
      slabEdge: '#c9d1d5',
      door: '#5b6a73',
      core: '#8b9aa3',
      planter: '#dfe5e7',
      foliage: '#9db8a4',
      car: '#c3ccd1',
      bayLine: '#ffffff',
      shops: {
        fashion: '#dfe5e8',
        home: '#d3dcdf',
        food: '#e6e4dc',
        beauty: '#e3dfe4',
        leisure: '#d5dfe6',
      },
      sunlight: 0.5,
      ambient: 0.62,
    },
    zones: { A: '#1d6fb8', B: '#2b7d4f', C: '#8a5a00', D: '#8a3fa0' },
    onZone: '#ffffff',
  },

  dark: {
    label: 'Dark',
    fonts: {
      heading: '"Marcellus", Georgia, serif',
      body: '"Jost Variable", system-ui, sans-serif',
      headingWeight: 400,
    },
    ui: {
      background: '#12151b',
      panel: '#1c2129',
      raised: '#29303a',
      line: '#3a434f',
      text: '#f2efe8',
      textSoft: '#b0b6bf',
    },
    route: '#f3b63f',
    onRoute: '#1b1404',
    corners: { button: 4, panel: 6 },
    shadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
    model: {
      wallHeight: 4.6,
      shopCorner: 0.05,
      shopGap: 0.5,
      slabThickness: 0.5,
      slabCorner: 0.2,
      pillarHeight: 3.4,
      routeWidth: 1.1,
      floor: '#39424f',
      parkingFloor: '#303844',
      slabEdge: '#1f252d',
      door: '#d8c9a8',
      core: '#a08d66',
      planter: '#252c35',
      foliage: '#4f6f62',
      car: '#5c6776',
      bayLine: '#6b7685',
      shops: {
        fashion: '#5f6b7c',
        home: '#566274',
        food: '#6d6870',
        beauty: '#665f75',
        leisure: '#51677a',
      },
      sunlight: 0.75,
      ambient: 0.55,
    },
    zones: { A: '#6db3ee', B: '#74c69a', C: '#ee9a6b', D: '#c79aec' },
    onZone: '#14171c',
  },

  warm: {
    label: 'Warm',
    fonts: {
      heading: '"Fredoka Variable", system-ui, sans-serif',
      body: '"Nunito Variable", system-ui, sans-serif',
      headingWeight: 600,
    },
    ui: {
      background: '#ffdcae',
      panel: '#fffaf2',
      raised: '#ffeccf',
      line: '#f0cf9f',
      text: '#40210f',
      textSoft: '#7a5138',
    },
    route: '#4527c9',
    onRoute: '#ffffff',
    corners: { button: 22, panel: 28 },
    shadow: '0 8px 24px rgba(140, 70, 10, 0.22)',
    model: {
      wallHeight: 3,
      shopCorner: 1.6,
      shopGap: 0.5,
      slabThickness: 1.1,
      slabCorner: 4,
      pillarHeight: 2.8,
      routeWidth: 1.6,
      floor: '#fff6e6',
      parkingFloor: '#fff0d9',
      slabEdge: '#e9a866',
      door: '#ffffff',
      core: '#40a3a0',
      planter: '#d9823f',
      foliage: '#5fa861',
      car: '#e8c79d',
      bayLine: '#ffffff',
      shops: {
        fashion: '#f58a6c',
        home: '#f6bb4c',
        food: '#8fc27a',
        beauty: '#f2a0ae',
        leisure: '#6fbfc4',
      },
      sunlight: 0.45,
      ambient: 0.68,
    },
    zones: { A: '#0b7285', B: '#2f7d32', C: '#c2410c', D: '#b02a6b' },
    onZone: '#ffffff',
  },

  spy: {
    label: 'Spy',
    fonts: {
      heading: '"Chakra Petch", system-ui, sans-serif',
      body: '"Chakra Petch", system-ui, sans-serif',
      headingWeight: 600,
    },
    ui: {
      background: '#000000',
      panel: '#03101a',
      raised: '#0b2433',
      line: '#1d4d66',
      text: '#d6f5ff',
      textSoft: '#8cc4da',
    },
    route: '#ff5a3c',
    onRoute: '#160300',
    corners: { button: 2, panel: 3 },
    shadow: '0 0 0 1px #1d4d66, 0 0 22px rgba(90, 205, 255, 0.18)',
    model: {
      wallHeight: 5,
      shopCorner: 0,
      shopGap: 0.7,
      slabThickness: 0.5,
      slabCorner: 0,
      pillarHeight: 3.6,
      routeWidth: 1.1,
      floor: '#010a11',
      parkingFloor: '#010a11',
      slabEdge: '#0a3348',
      door: '#d6f5ff',
      core: '#bdefff',
      planter: '#2b86ab',
      foliage: '#2b86ab',
      car: '#4fb4da',
      bayLine: '#2b86ab',
      shops: {
        fashion: '#4cc9f5',
        home: '#4cc9f5',
        food: '#4cc9f5',
        beauty: '#4cc9f5',
        leisure: '#4cc9f5',
      },
      sunlight: 0,
      ambient: 1,
      hologram: { line: '#8fe3ff', lineWidth: 1.3, grid: '#0d3c54', gridSize: 4, fill: 0.16 },
    },
    zones: { A: '#7fdcff', B: '#7ff0c0', C: '#ffd07a', D: '#c6b0ff' },
    onZone: '#02101a',
  },

  neon: {
    label: 'Neon',
    fonts: {
      heading: '"Exo 2 Variable", system-ui, sans-serif',
      body: '"Exo 2 Variable", system-ui, sans-serif',
      headingWeight: 650,
    },
    ui: {
      background: '#04203f',
      backdrop: 'radial-gradient(ellipse at 50% 38%, #17879f 0%, #0a4a72 45%, #04203f 85%)',
      panel: '#062a4d',
      raised: '#0d3f69',
      line: '#1f6590',
      text: '#eafcff',
      textSoft: '#a4d8e8',
    },
    route: '#ff6fb5',
    onRoute: '#2a0418',
    corners: { button: 12, panel: 18 },
    shadow: '0 0 0 1px #1f6590, 0 6px 26px rgba(80, 225, 255, 0.22)',
    model: {
      wallHeight: 5.5,
      shopCorner: 1.8,
      shopGap: 0.8,
      slabThickness: 0.6,
      slabCorner: 2.5,
      pillarHeight: 3.6,
      routeWidth: 1.3,
      floor: '#07335c',
      parkingFloor: '#07335c',
      slabEdge: '#5fe3f5',
      door: '#d8fbff',
      core: '#1a7fa6',
      planter: '#0f527c',
      foliage: '#2fb5c4',
      car: '#2a7fa8',
      bayLine: '#5fd0e6',
      shops: {
        fashion: '#0c3f73',
        home: '#0b4a78',
        food: '#0d5580',
        beauty: '#10386b',
        leisure: '#0a4469',
      },
      sunlight: 0.45,
      ambient: 0.75,
      neon: { light: '#b8f8ff', glow: '#3fdcf5', bands: 4, bandWidth: 1.5, glowWidth: 7, trails: '#46c9e6' },
    },
    zones: { A: '#6fd6ff', B: '#6ff0b4', C: '#ffcf6b', D: '#cdb2ff' },
    onZone: '#04203f',
  },
};

/** Hands the interface values to the stylesheet. */
export function applyThemeToPage(t: Theme) {
  const s = document.documentElement.style;
  const vars: Record<string, string> = {
    '--bg': t.ui.background,
    '--backdrop': t.ui.backdrop ?? t.ui.background,
    '--panel': t.ui.panel,
    '--raised': t.ui.raised,
    '--line': t.ui.line,
    '--text': t.ui.text,
    '--text-soft': t.ui.textSoft,
    '--route': t.route,
    '--on-route': t.onRoute,
    '--on-zone': t.onZone,
    '--r-button': `${t.corners.button}px`,
    '--r-panel': `${t.corners.panel}px`,
    '--shadow': t.shadow,
    '--font-heading': t.fonts.heading,
    '--font-body': t.fonts.body,
    '--heading-weight': String(t.fonts.headingWeight),
  };
  for (const z of ['A', 'B', 'C', 'D'] as Zone[]) vars[`--zone-${z}`] = t.zones[z];
  for (const k in vars) s.setProperty(k, vars[k]);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.ui.background);
}
