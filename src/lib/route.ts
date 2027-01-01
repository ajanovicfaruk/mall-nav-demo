import { coreSign, LIFT, type Core, type Level, type Line, type Mall, type Shop } from '../data/mall';

export interface Pt { level: Level; x: number; z: number }
export type Connector = 'lift' | 'escalator';
interface Edge { to: string; cost: number; via?: Connector }

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
const project = ([x0, z0, x1, z1]: Line, x: number, z: number) => [clamp(x, x0, x1), clamp(z, z0, z1)] as const;

/** One floor's share of a route. `exit` is how you leave it for the next floor. */
export interface Leg { level: Level; points: Pt[]; exit?: Connector }
export interface Step { text: string; level: Level; focus: Pt[]; kind: 'walk' | 'left' | 'right' | Connector | 'arrive' }
export interface Route {
  from: string; to: string;
  legs: Leg[];
  metres: number; minutes: number;
  steps: Step[];
  /** Shops the route walks directly past, in order. */
  passes: Shop[];
}

/** Removes duplicate points and points in the middle of a straight line. */
function simplify(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const b = out[out.length - 1];
    if (b && Math.hypot(b.x - p.x, b.z - p.z) < 0.01) continue;
    const a = out[out.length - 2];
    if (a && Math.abs((b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x)) < 0.01 &&
      (b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z) > 0) out.pop();
    out.push(p);
  }
  return out;
}

const len = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const round5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);

function turn(a: Pt, b: Pt, c: Pt): 'left' | 'right' | 'straight' {
  const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
  return Math.abs(cross) < 0.01 ? 'straight' : cross > 0 ? 'right' : 'left';
}

export type Router = ReturnType<typeof buildRouter>;
const built = new WeakMap<Mall, Router>();
/** Each mall's walking network is worked out once, the first time it is needed. */
export function routerFor(mall: Mall): Router {
  if (!built.has(mall)) built.set(mall, buildRouter(mall));
  return built.get(mall)!;
}

function buildRouter(mall: Mall) {
  const { anchors, anchorById, cores, isParking, levelIds, shops, walkways } = mall;
  /** "the lift", or "lift 3" where there are several */
  const the = (core: Core, what: string) => (core.name ? coreSign(core, what) : `the ${what}`);
  const coreAt = (p: Pt) => cores.reduce((a, b) => (Math.abs(b.z + LIFT.doorZ - p.z) < Math.abs(a.z + LIFT.doorZ - p.z) ? b : a));

  const nodes = new Map<string, Pt>();
  const edges = new Map<string, Edge[]>();
  /** The walkway point directly in front of each place. */
  const frontOf = new Map<string, string>();

  const key = (l: Level, x: number, z: number) => `${l}:${x.toFixed(2)},${z.toFixed(2)}`;
  const addNode = (id: string, p: Pt) => {
    if (!nodes.has(id)) { nodes.set(id, p); edges.set(id, []); }
    return id;
  };
  const link = (a: string, b: string, cost: number, via?: Connector) => {
    edges.get(a)!.push({ to: b, cost, via });
    edges.get(b)!.push({ to: a, cost, via });
  };
  for (const level of levelIds) {
    const lines = walkways[level];
    const cuts = lines.map((l) => [[l[0], l[1]], [l[2], l[3]]] as [number, number][]);
    // crossings
    lines.forEach((a, i) => lines.forEach((b, j) => {
      if (a[0] !== a[2] || b[1] !== b[3]) return; // a runs along z, b along x
      const x = a[0], z = b[1];
      if (clamp(x, b[0], b[2]) === x && clamp(z, a[1], a[3]) === z) { cuts[i].push([x, z]); cuts[j].push([x, z]); }
    }));
    // places
    for (const p of anchors.filter((q) => q.level === level)) {
      let best = 0, bestD = Infinity;
      lines.forEach((l, i) => {
        const [x, z] = project(l, p.x, p.z);
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < bestD) { bestD = d; best = i; }
      });
      const [x, z] = project(lines[best], p.x, p.z);
      cuts[best].push([x, z]);
      const front = addNode(key(level, x, z), { level, x, z });
      addNode(p.id, { level, x: p.x, z: p.z });
      link(p.id, front, bestD);
      frontOf.set(p.id, front);
    }
    // join neighbouring points along each walkway
    cuts.forEach((pts) => {
      pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (let i = 0; i < pts.length; i++) {
        addNode(key(level, ...pts[i]), { level, x: pts[i][0], z: pts[i][1] });
        if (!i) continue;
        const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (d > 0) link(key(level, ...pts[i - 1]), key(level, ...pts[i]), d);
      }
    });
  }
  // Cost of changing level, in "metres of walking" (waiting counts too).
  // So one floor is usually quicker by escalator, and several floors by lift.
  for (const core of cores) levelIds.forEach((upper, i) => {
    const lower = levelIds[i + 1];
    if (lower) link(mall.escalatorId(core, upper, 'down'), mall.escalatorId(core, lower, 'up'), 20, 'escalator');
    for (let j = i + 1; j < levelIds.length; j++) link(mall.liftId(core, upper), mall.liftId(core, levelIds[j]), 26 + 4 * (j - i), 'lift');
  });

  function findRoute(from: string, to: string, stepFree = false): Route | null {
    if (!anchorById.has(from) || !anchorById.has(to)) return null;
    // Shortest path, where each corner also costs a few metres, so people get
    // simple routes instead of zigzags of the same length. The state is therefore
    // "where I am" plus "which way I was walking" (along x or z).
    const TURN = 4;
    type State = { id: string; dir: '' | 'x' | 'z'; cost: number; prev?: State; via?: Connector };
    const best = new Map<string, State>();
    const open = new Map<string, State>();
    open.set(`${from}|`, { id: from, dir: '', cost: 0 });
    best.set(`${from}|`, open.get(`${from}|`)!);
    let end: State | undefined;
    while (!end) {
      let cur: State | undefined, curKey = '';
      for (const [k, s] of open) if (!cur || s.cost < cur.cost) { cur = s; curKey = k; }
      if (!cur) return null;
      open.delete(curKey);
      if (cur.id === to) { end = cur; break; }
      const p = nodes.get(cur.id)!;
      for (const e of edges.get(cur.id)!) {
        if (stepFree && e.via === 'escalator') continue;
        const q = nodes.get(e.to)!;
        const dir: State['dir'] = e.via ? '' : Math.hypot(q.x - p.x, q.z - p.z) < 0.01 ? cur.dir : Math.abs(q.x - p.x) > 0.01 ? 'x' : 'z';
        const cost = cur.cost + e.cost + (cur.dir && dir && dir !== cur.dir ? TURN : 0);
        const k = `${e.to}|${dir}`;
        if (cost < (best.get(k)?.cost ?? Infinity)) {
          const next: State = { id: e.to, dir, cost, prev: cur, via: e.via };
          best.set(k, next);
          open.set(k, next);
        }
      }
    }
    const ids: string[] = [];
    const exits: Connector[] = [];
    for (let s: State | undefined = end; s; s = s.prev) {
      ids.unshift(s.id);
      if (s.via) exits.unshift(s.via);
    }

    const legs: Leg[] = [];
    let metres = 0;
    for (const id of ids) {
      const p = nodes.get(id)!;
      const leg = legs[legs.length - 1];
      if (!leg || leg.level !== p.level) { legs.push({ level: p.level, points: [p] }); continue; }
      const last = leg.points[leg.points.length - 1];
      metres += Math.hypot(p.x - last.x, p.z - last.z);
      leg.points.push(p);
    }
    legs.forEach((l, i) => { l.points = simplify(l.points); l.exit = exits[i]; });

    const onPath = new Set(ids);
    const passes = shops
      .filter((p) => p.id !== from && p.id !== to && onPath.has(frontOf.get(p.id)!))
      .sort((a, b) => ids.indexOf(frontOf.get(a.id)!) - ids.indexOf(frontOf.get(b.id)!));

    return {
      from, to, legs, metres: Math.round(metres),
      minutes: from === to ? 0 : Math.max(1, Math.round(metres / 75 + 0.5 * (legs.length - 1))),
      steps: from === to ? [] : describe(legs, from, to), passes,
    };
  }

  /** Does this stretch of the route cross an open well? */
  const onBridge = (a: Pt, b: Pt) =>
    (mall.wells[a.level] ?? []).some((w) => a.z === w.bridge && b.z === w.bridge && Math.min(a.x, b.x) < w.x0 && Math.max(a.x, b.x) > w.x1);

  function landmark(p: Pt, exclude: string[]): string | null {
    if (isParking(p.level)) {
      const core = cores.find((c) => Math.abs(p.z - c.z) < 1 || (Math.abs(p.x) < 10 && Math.abs(p.z - c.z) < 10));
      if (core) return the(core, 'lift');
      // On the line between two zones, naming either would mislead
      return mall.zones.find(({ level, rect: [x0, z0, x1, z1] }) => level === p.level && p.x >= x0 + (x0 ? 0 : 1) && p.x <= x1 - (x1 ? 0 : 1) && p.z > z0 && p.z < z1)?.name ?? null;
    }
    let best: Shop | null = null, d = 9;
    for (const q of shops) {
      if (q.level !== p.level || exclude.includes(q.id)) continue;
      const e = Math.hypot(q.door[0] - p.x, q.door[1] - p.z);
      if (e < d) { d = e; best = q; }
    }
    return best && best.name;
  }

  function describe(legs: Leg[], from: string, to: string): Step[] {
    const steps: Step[] = [];
    const target = anchorById.get(to)!;
    legs.forEach((leg, li) => {
      const via = leg.exit;
      const cameBy = legs[li - 1]?.exit;
      let lastMark: string | null = null;
      let pts = leg.points;
      const isLast = li === legs.length - 1;
      // Stepping out of a doorway, or the last metres to a door, are not steps of their own.
      if (pts.length > 2 && len(pts[0], pts[1]) <= 5) pts = pts.slice(1);
      let arriveSide: 'left' | 'right' | 'straight' = 'straight';
      let n = pts.length;
      if (n > 2 && len(pts[n - 2], pts[n - 1]) <= 5) {
        arriveSide = turn(pts[n - 3], pts[n - 2], pts[n - 1]);
        pts = pts.slice(0, -1);
        n--;
      }
      for (let i = 1; i < n; i++) {
        const a = pts[i - 1], b = pts[i];
        const m = len(a, b);
        if (m < 1) continue;
        const mark = landmark(b, i === 1 ? [from] : [to, from]);
        const onLast = i === n - 1;
        const towards =
          onLast && !isLast ? ` to ${the(coreAt(b), via === 'lift' ? 'lift' : 'escalators')}`
          : onLast && isLast ? ''
          : mark && mark !== lastMark ? (mark.startsWith('Zone') ? ` into ${mark}` : ` towards ${mark}`) : '';
        lastMark = mark;
        if (i === 1) {
          const goal = onBridge(a, b) ? ' across the bridge' : towards || (isLast && onLast ? ` towards ${target.name}` : '');
          const lead = li === 0 ? 'Walk' : `Leave the ${cameBy === 'lift' ? 'lift' : 'escalator'} and walk`;
          steps.push({ kind: 'walk', level: leg.level, focus: [a, b], text: `${lead} ${round5(m)} m${goal}` });
        } else {
          const t = turn(pts[i - 2], a, b);
          const word = t === 'straight' ? 'Continue' : `Turn ${t}`;
          steps.push({ kind: t === 'straight' ? 'walk' : t, level: leg.level, focus: [a, b], text: `${word}, ${onBridge(a, b) ? `cross the bridge, ${round5(m)} m` : `walk ${round5(m)} m`}${towards}` });
        }
      }
      if (!isLast) {
        const next = legs[li + 1].level;
        steps.push({
          kind: via!, level: leg.level, focus: [leg.points[leg.points.length - 1]],
          text: `Take the ${via} ${levelIds.indexOf(next) > levelIds.indexOf(leg.level) ? 'down' : 'up'} to ${mall.levelName(next)}`,
        });
      } else {
        const where = arriveSide === 'straight' ? 'straight ahead' : `on your ${arriveSide}`;
        steps.push({ kind: 'arrive', level: leg.level, focus: [leg.points[leg.points.length - 1]], text: leg.points.length < 2 ? 'You have arrived' : `${target.name} is ${where}` });
      }
    });
    return steps;
  }

  return findRoute;
}

/** The first shop with a promotion that the route walks past. */
export const promoFor = (r: Route | null): Shop | null => r?.passes.find((p) => p.promo) ?? null;
