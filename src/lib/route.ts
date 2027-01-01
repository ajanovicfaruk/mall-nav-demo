import type { Level, Line, Mall, Shop } from '../data/mall';

export interface Pt { level: Level; x: number; z: number }
export type Connector = 'lift' | 'escalator';
interface Edge { to: string; cost: number; via?: Connector }

/** Drops rounding dust, so the same spot always gets the same coordinates */
const tidy = (v: number) => Math.round(v * 1e4) / 1e4;
/** The nearest point of a walkway */
const project = ([x0, z0, x1, z1]: Line, x: number, z: number) => {
  const dx = x1 - x0, dz = z1 - z0;
  const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
  return [tidy(x0 + dx * t), tidy(z0 + dz * t)] as const;
};
/** Where two walkways meet, if they do and aren't parallel */
function crossing(a: Line, b: Line): [number, number] | null {
  const ax = a[2] - a[0], az = a[3] - a[1], bx = b[2] - b[0], bz = b[3] - b[1];
  const det = ax * bz - az * bx;
  if (Math.abs(det) < 1e-6) return null;
  const s = ((b[0] - a[0]) * bz - (b[1] - a[1]) * bx) / det, t = ((b[0] - a[0]) * az - (b[1] - a[1]) * ax) / det;
  const inside = (v: number, l: number) => v * l > -0.02 && (v - 1) * l < 0.02;
  return inside(s, Math.hypot(ax, az)) && inside(t, Math.hypot(bx, bz)) ? [tidy(a[0] + ax * s), tidy(a[1] + az * s)] : null;
}

/** One floor's share of a route. `exit` is how you leave it for the next floor. */
export interface Leg { level: Level; points: Pt[]; exit?: Connector; exitSign?: string }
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
  const ahead = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z);
  return Math.abs(cross) < 0.01 || (ahead > 0 && Math.abs(cross) < ahead * 0.84) ? 'straight' : cross > 0 ? 'right' : 'left';
}

/** The corners worth announcing, with the distance walked so far: gentle bends just follow the corridor. */
function corners(pts: Pt[]) {
  const out = [{ p: pts[0], along: 0 }];
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    along += len(pts[i - 1], pts[i]);
    if (i === pts.length - 1 || turn(out[out.length - 1].p, pts[i], pts[i + 1]) !== 'straight' || reverses(pts[i - 1], pts[i], pts[i + 1])) out.push({ p: pts[i], along });
  }
  return out;
}
const reverses = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z) < 0;

export type Router = ReturnType<typeof buildRouter>;
const built = new WeakMap<Mall, Router>();
/** Each mall's walking network is worked out once, the first time it is needed. */
export function routerFor(mall: Mall): Router {
  if (!built.has(mall)) built.set(mall, buildRouter(mall));
  return built.get(mall)!;
}

function buildRouter(mall: Mall) {
  const { anchors, anchorById, isParking, levelIds, shops, signAt, walkways } = mall;
  const liftDoors = anchors.filter((a) => a.id.startsWith('lift'));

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
      const at = j > i && crossing(a, b);
      if (at) { cuts[i].push(at); cuts[j].push(at); }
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
  for (const l of mall.links) link(l.a, l.b, l.cost, l.kind);

  /** How much of a full corner it is to go from one compass line to another, 0 to 1 */
  const bend = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, 180 - d) / 90; };

  /** People expect to stay on their floor if they can, even where going over another one is shorter. */
  const findRoute = (from: string, to: string, stepFree = false): Route | null => {
    const a = anchorById.get(from), b = anchorById.get(to);
    if (!a || !b) return null;
    return (a.level === b.level ? search(from, to, stepFree, true) : null) ?? search(from, to, stepFree, false);
  };

  function search(from: string, to: string, stepFree: boolean, stay: boolean): Route | null {
    // Shortest path, where each corner also costs a few metres, so people get
    // simple routes instead of zigzags of the same length. The state is therefore
    // "where I am" plus "which way I was walking" (a compass line, 0 to 179 degrees).
    const TURN = 4;
    type State = { id: string; dir: number | null; cost: number; seq: number; prev?: State; via?: Connector };
    const best = new Map<string, State>();
    const first: State = { id: from, dir: null, cost: 0, seq: 0 };
    // States still to look at, as a heap: cheapest first, and the one found first when equal
    const open: State[] = [first];
    const before = (a: State, b: State) => a.cost < b.cost || (a.cost === b.cost && a.seq < b.seq);
    const done = new Set<string>();
    let found = 0;
    best.set(`${from}|`, first);
    let end: State | undefined;
    while (!end) {
      const cur = open[0];
      if (!cur) return null;
      const last = open.pop()!;
      for (let i = 0; open.length; ) {
        const l = 2 * i + 1, r = l + 1, c = r < open.length && before(open[r], open[l]) ? r : l;
        if (c >= open.length || !before(open[c], last)) { open[i] = last; break; }
        open[i] = open[c];
        i = c;
      }
      const curKey = `${cur.id}|${cur.dir ?? ''}`;
      if (done.has(curKey)) continue; // a cheaper way here was already used
      done.add(curKey);
      if (cur.id === to) { end = cur; break; }
      const p = nodes.get(cur.id)!;
      for (const e of edges.get(cur.id)!) {
        if ((stay && e.via) || (stepFree && e.via === 'escalator')) continue;
        const q = nodes.get(e.to)!;
        const dir: State['dir'] = e.via ? null : Math.hypot(q.x - p.x, q.z - p.z) < 0.01 ? cur.dir : (Math.round((Math.atan2(q.z - p.z, q.x - p.x) * 180) / Math.PI) + 360) % 180;
        const cost = cur.cost + e.cost + (cur.dir !== null && dir !== null ? TURN * bend(cur.dir, dir) : 0);
        const k = `${e.to}|${dir ?? ''}`;
        if (cost < (best.get(k)?.cost ?? Infinity)) {
          const next: State = { id: e.to, dir, cost, seq: best.get(k)?.seq ?? ++found, prev: cur, via: e.via };
          best.set(k, next);
          let i = open.length;
          for (let up; i && before(next, open[(up = (i - 1) >> 1)]); i = up) open[i] = open[up];
          open[i] = next;
        }
      }
    }
    const ids: string[] = [];
    const exits: { via: Connector; sign: string }[] = [];
    for (let s: State | undefined = end; s; s = s.prev) {
      ids.unshift(s.id);
      if (s.via) exits.unshift({ via: s.via, sign: signAt.get(s.prev!.id)! });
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
    legs.forEach((l, i) => { l.points = simplify(l.points); l.exit = exits[i]?.via; l.exitSign = exits[i]?.sign; });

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
      const core = mall.cores.find((c) => Math.abs(p.z - c.z) < 1 || (Math.abs(p.x) < 10 && Math.abs(p.z - c.z) < 10));
      const lift = core ? { id: mall.liftId(core, p.level) } : mall.free && liftDoors.find((a) => a.level === p.level && Math.hypot(a.x - p.x, a.z - p.z) < 9);
      if (lift) return signAt.get(lift.id)!;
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
      const bends = corners(pts);
      n = bends.length;
      for (let i = 1; i < n; i++) {
        const a = bends[i - 1].p, b = bends[i].p;
        const m = bends[i].along - bends[i - 1].along;
        if (m < 1) continue;
        const mark = landmark(b, i === 1 ? [from] : [to, from]);
        const onLast = i === n - 1;
        const towards =
          onLast && !isLast ? ` to ${leg.exitSign}`
          : onLast && isLast ? ''
          : mark && mark !== lastMark ? (mark.startsWith('Zone') ? ` into ${mark}` : ` towards ${mark}`) : '';
        lastMark = mark;
        if (i === 1) {
          const goal = onBridge(a, b) ? ' across the bridge' : towards || (isLast && onLast ? ` towards ${target.name}` : '');
          const lead = li === 0 ? 'Walk' : `Leave the ${cameBy === 'lift' ? 'lift' : 'escalator'} and walk`;
          steps.push({ kind: 'walk', level: leg.level, focus: [a, b], text: `${lead} ${round5(m)} m${goal}` });
        } else {
          const t = turn(bends[i - 2].p, a, b);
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
