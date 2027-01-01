import * as THREE from 'three';
import { twoFingers } from './twoFingers';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAY_WIDTH, BRIDGE_WIDTH, coreSign, ESCALATOR, LIFT, type Core, type Level, type Mall, type P, type Shop } from '../data/mall';
import type { Pt, Route } from '../lib/route';
import { OTHER_FLOORS_OPACITY, type Theme, type Zone } from '../theme';

/** One floor, or several floating above each other. */
export type View = Level | 'stack';
export interface Overlay {
  here: string;
  dest: string | null;
  route: Route | null;
  car: string | null;
  promo: string | null;
}
interface Label {
  el: HTMLElement;
  /** Position on its own floor; the floor's height is added when drawing */
  pos: THREE.Vector3;
  priority: number;
  level: Level;
  /** Hidden while all floors are on show, to keep that view readable */
  detail: boolean;
  target?: string;
  w: number;
  h: number;
  /** Pixels to shift down, so a label can sit below its marker */
  dy: number;
}

/** Least and most vertical distance between floors in the stacked view (m) */
const FLOOR_GAP = [19, 26], FLOOR_GAP_LONG = [14, 39];
/** How far the stacked view leans back from looking straight down */
const STACK_TILT = 1.18, STACK_TILT_WIDE = 1.3;

export class MallScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 5, 6000);
  private controls: MapControls;
  private levels: Record<Level, THREE.Group>;
  /** Floors kept solid while the others are see-through; null when all are solid */
  private solid: Level[] | null = null;
  private gap = FLOOR_GAP[1];
  /** Longest side of the plan compared with the first mall, to scale camera and shadow limits */
  private reach: number;
  private overlayGroup = new THREE.Group();
  private sun = new THREE.DirectionalLight('#fff', 1);
  private ambient = new THREE.HemisphereLight('#fff', '#dcdcdc', 1);
  private theme!: Theme;
  private view: View = 'shops';
  private overlay: Overlay = { here: '', dest: null, route: null, car: null, promo: null };
  private labels: Label[] = [];
  private overlayLabels: Label[] = [];
  private shopMeshes = new Map<string, THREE.Mesh>();
  private insets = { top: 0, bottom: 0, left: 0 };
  private dirty = true;
  private raf = 0;
  private flight: { t0: number; ms: number; p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Vector3; q1: THREE.Vector3 } | null = null;
  private resizer: ResizeObserver;
  private abort = new AbortController();

  constructor(private mall: Mall, private host: HTMLElement, private labelHost: HTMLElement, private onPick: (id: string) => void) {
    this.levels = Object.fromEntries(mall.levelIds.map((l) => [l, new THREE.Group()]));
    const longest = Math.max(mall.footprint.w, mall.footprint.d);
    this.reach = longest / 84;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    host.appendChild(this.renderer.domElement);

    this.sun.position.set(-45, 90, 30).multiplyScalar(this.reach);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 4;
    this.sun.shadow.normalBias = 0.15;
    const half = longest * 0.52 + 14;
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 260 * this.reach });
    this.scene.add(this.sun, this.sun.target, this.ambient, ...Object.values(this.levels), this.overlayGroup);

    this.controls = new MapControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 25, maxDistance: 900 * this.reach, maxPolarAngle: 1.25, zoomSpeed: 1.2 });
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { this.flight = null; });
    // One finger and the mouse are left to MapControls; its two-finger handling ignores twisting, so that is ours.
    this.controls.touches.TWO = null;
    twoFingers({
      camera: this.camera, target: this.controls.target, el: this.renderer.domElement, signal: this.abort.signal, limits: this.controls,
      stacked: () => this.view === 'stack',
      onStart: () => { this.flight = null; },
      onChange: () => { this.dirty = true; },
    });

    this.listenForTaps();
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.resize();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.resizer.disconnect();
    this.controls.dispose();
    [...Object.values(this.levels), this.overlayGroup].forEach(clear);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelHost.replaceChildren();
  }

  // ---- What the interface can ask for --------------------------------------

  setTheme(t: Theme) {
    this.theme = t;
    this.sun.intensity = t.model.sunlight * Math.PI;
    this.ambient.intensity = t.model.ambient * Math.PI;
    this.labels.forEach((l) => l.el.remove());
    this.labels = [];
    this.shopMeshes.clear();
    for (const l of this.mall.levelIds) {
      clear(this.levels[l]);
      if (this.mall.isParking(l)) this.buildParking(l);
      else this.buildShops(l);
      this.label(this.labels, l, this.mall.levelName(l), 'floor', new THREE.Vector3(this.mall.floorLabel[0], 1, this.mall.floorLabel[1]), 40, `level:${l}`);
    }
    this.placeLevels();
    this.buildOverlay();
  }

  /** In the stacked view, floors not listed in `solid` are see-through. */
  setView(v: View, solid: Level[] | null) {
    this.view = v;
    this.solid = solid;
    this.placeLevels();
    this.buildOverlay();
  }

  setOverlay(o: Overlay) {
    this.overlay = o;
    this.buildOverlay();
  }

  setInsets(insets: { top: number; bottom: number; left: number }) {
    this.insets = insets;
    this.resize();
  }

  /** Frames the current view, or the given points if there are any on show. */
  frame(points?: Pt[], animate = true) {
    const { w, d } = this.mall.footprint;
    const W = this.host.clientWidth, H = this.host.clientHeight;
    const freeH = Math.max(90, H - this.insets.top - this.insets.bottom);
    const freeW = Math.max(120, W - this.insets.left);
    const gap = this.bestGap(freeW, freeH);
    if (this.view === 'stack' && Math.abs(gap - this.gap) > 0.5) {
      this.gap = gap;
      this.placeLevels();
      this.buildOverlay();
    }
    let pts = (points ?? []).filter((p) => this.view === 'stack' || p.level === this.view).map((p) => this.at(p.level, p.x, 0, p.z));
    let margin = 1.12;
    if (!pts.length || this.view === 'stack') {
      margin = 1.01;
      pts = this.mall.levelIds.filter((l) => this.levels[l].visible).flatMap((l) =>
        [[-1, -1, 1], [1, -1, 1], [-1, 1, 0], [1, 1, 0]].map(([x, z, top]) => this.at(l, (x * w) / 2, this.mall.isParking(l) ? 0 : top * this.theme.model.wallHeight, (z * d) / 2)));
    }
    // An irregular building is fitted by its true outline: the corners of a box around it would be empty.
    const free = this.mall.free, whole = free && margin === 1.01;
    if (whole) pts = this.mall.levelIds.filter((l) => this.levels[l].visible).flatMap((l) =>
      free.outline[l].map(([x, z]) => this.at(l, x, this.mall.isParking(l) ? 0 : this.theme.model.wallHeight, z)));
    const box = new THREE.Box3().setFromPoints(pts);
    if (box.getSize(new THREE.Vector3()).length() < 34) box.expandByVector(new THREE.Vector3(13, 0, 13));
    const { min, max } = box;
    const corners = whole ? pts : [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))));
    const target = box.getCenter(new THREE.Vector3());
    const tilt = this.view !== 'stack' ? 0.62 : this.stackTilt;
    const turn = this.view === 'stack' ? this.mall.stackTurn : 0;
    const dir = new THREE.Vector3(Math.sin(turn) * Math.sin(tilt), Math.cos(tilt), Math.cos(turn) * Math.sin(tilt));

    // Move back until everything fits in the part of the screen not covered by panels,
    // re-centring as we go because perspective shifts the middle.
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const probe = this.camera.clone();
    probe.clearViewOffset();
    let dist = 60;
    for (let i = 0; i < 12; i++) {
      probe.position.copy(target).addScaledVector(dir, dist);
      probe.lookAt(target);
      probe.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) {
        const v = c.clone().applyMatrix4(probe.matrixWorldInverse);
        const depth = Math.max(1, -v.z);
        x0 = Math.min(x0, v.x / depth); x1 = Math.max(x1, v.x / depth);
        y0 = Math.min(y0, v.y / depth); y1 = Math.max(y1, v.y / depth);
      }
      const right = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1);
      target.addScaledVector(right, ((x0 + x1) / 2) * dist * 0.8).addScaledVector(up, ((y0 + y1) / 2) * dist * 0.8);
      const needed = Math.max((x1 - x0) / 2 / (tanV * (freeW / H)), (y1 - y0) / 2 / (tanV * (freeH / H)));
      dist = THREE.MathUtils.clamp(dist * needed * margin, 40, 880 * this.reach);
    }
    // Panning needs the look-at point on the floor; slide along the view line to reach it.
    if (this.view !== 'stack') {
      const k = target.y / dir.y;
      target.addScaledVector(dir, -k);
      dist += k;
    }
    this.fly(target.clone().addScaledVector(dir, dist), target, animate);
  }

  rotate(angle = Math.PI / 4) {
    const off = this.goal().p.sub(this.goal().q).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    const q = this.goal().q;
    this.fly(q.clone().add(off), q);
  }

  zoom(factor: number) {
    const { p, q } = this.goal();
    const off = p.sub(q);
    off.setLength(THREE.MathUtils.clamp(off.length() * factor, this.controls.minDistance, this.controls.maxDistance));
    this.fly(q.clone().add(off), q);
  }

  // ---- Camera ----------------------------------------------------------------

  private goal() {
    return { p: (this.flight?.p1 ?? this.camera.position).clone(), q: (this.flight?.q1 ?? this.controls.target).clone() };
  }

  private fly(p1: THREE.Vector3, q1: THREE.Vector3, animate = true) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flight = {
      t0: performance.now(), ms: animate && !still ? 550 : 0,
      p0: this.camera.position.clone(), p1, q0: this.controls.target.clone(), q1,
    };
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Shift the picture so its middle sits between the top bar and the bottom panel.
    this.camera.setViewOffset(w, h, -this.insets.left / 2, (this.insets.bottom - this.insets.top) / 2, w, h);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private tick() {
    if (this.flight) {
      const f = this.flight;
      const k = f.ms ? Math.min(1, (performance.now() - f.t0) / f.ms) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      // Glide around the target rather than cutting straight through the model.
      const a = new THREE.Spherical().setFromVector3(f.p0.clone().sub(f.q0));
      const b = new THREE.Spherical().setFromVector3(f.p1.clone().sub(f.q1));
      let dT = b.theta - a.theta;
      dT -= Math.round(dT / (2 * Math.PI)) * 2 * Math.PI;
      this.controls.target.lerpVectors(f.q0, f.q1, e);
      const s = new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dT * e);
      this.camera.position.setFromSpherical(s.makeSafe()).add(this.controls.target);
      if (k === 1) this.flight = null;
      this.dirty = true;
    }
    // Keep the mall from being dragged out of reach.
    const t = this.controls.target;
    const { w: fw, d: fd } = this.mall.footprint;
    const cx = THREE.MathUtils.clamp(t.x, -fw * 0.6, fw * 0.6), cz = THREE.MathUtils.clamp(t.z, -fd * 0.7, fd * 0.7);
    if (cx !== t.x || cz !== t.z) {
      this.camera.position.x += cx - t.x;
      this.camera.position.z += cz - t.z;
      t.x = cx; t.z = cz;
    }
    this.controls.update();
    if (!this.dirty) return;
    this.dirty = false;
    // Nothing is ever much closer than this, and a far-off near plane keeps thin floor markings crisp.
    const near = Math.max(1, this.camera.position.distanceTo(t) * 0.06);
    if (Math.abs(near - this.camera.near) > near * 0.05) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  // ---- Tapping -----------------------------------------------------------------

  private listenForTaps() {
    const el = this.renderer.domElement;
    const { signal } = this.abort;
    let start: { x: number; y: number; t: number } | null = null;
    let fingers = 0;
    el.addEventListener('pointerdown', (e) => {
      fingers++;
      start = fingers === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    }, { signal });
    const lift = (e: PointerEvent) => {
      fingers = Math.max(0, fingers - 1);
      if (e.type === 'pointerup' && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9 && performance.now() - start.t < 600) this.tap(e.clientX, e.clientY);
      start = null;
    };
    el.addEventListener('pointerup', lift, { signal });
    el.addEventListener('pointercancel', lift, { signal });
  }

  private tap(cx: number, cy: number) {
    const r = this.host.getBoundingClientRect();
    const x = cx - r.left, y = cy - r.top;
    for (const l of [...this.overlayLabels, ...this.labels]) {
      if (!l.target || l.el.dataset.show !== '1') continue;
      const p = this.toScreen(l);
      if (Math.abs(p.x - x) < Math.max(l.w / 2, 20) && Math.abs(p.y - y) < Math.max(l.h / 2, 18)) return this.onPick(l.target);
    }
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    const groups = this.mall.levelIds.map((l) => this.levels[l]).filter((g) => g.visible);
    const hit = ray.intersectObjects(groups, true)[0];
    if (!hit) return;
    const level = this.mall.levelIds.find((l) => { let o: THREE.Object3D | null = hit.object; while (o && o !== this.levels[l]) o = o.parent; return !!o; })!;
    // With several floors on show, a tap opens the floor.
    if (this.view === 'stack') return this.onPick(`level:${level}`);
    if (hit.object.userData.id) return this.onPick(hit.object.userData.id);
    // Pillars are slim, so accept a tap on the floor close to one.
    if (this.mall.isParking(level)) {
      const near = this.mall.pillars.filter((p) => p.level === level).map((p) => ({ p, d: Math.hypot(p.x - hit.point.x, p.z - hit.point.z) })).sort((a, b) => a.d - b.d)[0];
      if (near.d < 3) this.onPick(near.p.id);
    }
  }

  // ---- Labels ------------------------------------------------------------------

  private label(list: Label[], level: Level, text: string, cls: string, pos: THREE.Vector3, priority: number, target?: string, colour?: string) {
    const el = document.createElement('div');
    el.className = `label ${cls}`;
    el.textContent = text;
    if (colour) el.style.setProperty('--c', colour);
    this.labelHost.appendChild(el);
    list.push({ el, pos, priority, level, detail: list === this.labels && cls !== 'floor', target, w: 0, h: 0, dy: cls === 'here' ? 26 : 0 });
  }

  private toScreen(l: Label) {
    const p = l.pos.clone().setY(l.pos.y + this.levels[l.level].position.y).project(this.camera);
    const W = this.host.clientWidth;
    let x = ((p.x + 1) / 2) * W;
    // Markers near the edge of the screen slide inwards, so their text is never cut off.
    if (this.overlayLabels.includes(l) && x > 0 && x < W) x = THREE.MathUtils.clamp(x, l.w / 2 + 6, W - l.w / 2 - 6);
    return { x, y: ((1 - p.y) / 2) * this.host.clientHeight + l.dy, z: p.z };
  }

  /** Puts labels on screen, most important first, and hides any that would overlap. */
  private placeLabels() {
    const all = [...this.overlayLabels, ...this.labels].sort((a, b) => b.priority - a.priority);
    for (const l of all) if (!l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    const crowded = this.view === 'stack';
    const taken: [number, number, number, number][] = [];
    for (const l of all) {
      let show = this.levels[l.level].visible && !(crowded && l.detail) && (this.view === 'stack' || !l.el.classList.contains('floor'));
      if (show) {
        const p = this.toScreen(l);
        const b: [number, number, number, number] = [p.x - l.w / 2 - 1, p.y - l.h / 2, p.x + l.w / 2 + 1, p.y + l.h / 2];
        show = p.z < 1 && b[2] > 0 && b[0] < this.host.clientWidth && b[3] > 0 && b[1] < this.host.clientHeight &&
          !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
        if (show) {
          taken.push(b);
          l.el.style.transform = `translate(${p.x - l.w / 2}px, ${p.y - l.h / 2}px)`;
        }
      }
      l.el.dataset.show = show ? '1' : '0';
    }
  }

  /** Call when web fonts finish loading: label sizes change. */
  remeasure() {
    for (const l of [...this.labels, ...this.overlayLabels]) l.w = 0;
    this.dirty = true;
  }

  // ---- Building the model ---------------------------------------------------------

  /** Spreads the floors just enough to fill the free part of the screen, so a short screen doesn't shrink the plan. */
  /** A broad building is seen flatter, or its floors would hide each other. */
  private get stackTilt() { return this.mall.free ? STACK_TILT_WIDE : STACK_TILT; }

  private bestGap(freeW: number, freeH: number) {
    const { w, d } = this.mall.footprint;
    const c = Math.abs(Math.cos(this.mall.stackTurn)), s = Math.abs(Math.sin(this.mall.stackTurn));
    const wide = w * c + d * s, deep = (w * s + d * c) * Math.cos(this.stackTilt);
    const [min, max] = this.mall.nearView ? FLOOR_GAP_LONG : FLOOR_GAP;
    const room = (wide * freeH) / freeW - deep;
    // See-through floors may overlap more without hiding each other.
    return THREE.MathUtils.clamp(room / (this.mall.levelIds.length - 1) / Math.sin(this.stackTilt), this.solid ? 12 : min, max);
  }

  private placeLevels() {
    const floors = this.view === 'stack' ? this.mall.levelIds : [this.view];
    for (const l of this.mall.levelIds) {
      this.levels[l].visible = floors.includes(l);
      this.levels[l].position.y = -Math.max(0, floors.indexOf(l)) * this.gap;
    }
    // One floor's shadow falling on the next would only confuse.
    this.sun.castShadow = this.view !== 'stack';
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }

  /** Makes a floor see-through, or solid again. */
  private fade(level: Level, faint: boolean) {
    const g = this.levels[level];
    // See-through floors are blended from the bottom up, so each one tints what lies behind it.
    g.renderOrder = faint ? -1 - this.mall.levelIds.indexOf(level) : 0;
    g.traverse((o) => {
      for (const m of [(o as THREE.Mesh).material].flat()) {
        if (!m) continue;
        if (faint) {
          m.userData.solid = { opacity: m.opacity, transparent: m.transparent };
          // Neon's many overlapping light lines add up, so they are dimmed further.
          m.opacity *= OTHER_FLOORS_OPACITY * (this.theme.model.neon && m instanceof LineMaterial ? 0.4 : 1);
          m.transparent = true;
        } else if (m.userData.solid) {
          Object.assign(m, m.userData.solid);
          delete m.userData.solid;
        }
        m.needsUpdate = true;
      }
    });
    for (const l of this.labels) if (l.level === level && !l.detail) {
      l.el.classList.toggle('faint', faint);
      l.priority = faint ? 40 : 41;
    }
  }

  private at(level: Level, x: number, y: number, z: number) {
    return new THREE.Vector3(x, y + this.levels[level].position.y, z);
  }

  private mesh(geo: THREE.BufferGeometry, colour: string, parent: THREE.Object3D, cast = true, edged = geo.type === 'BoxGeometry') {
    const m = new THREE.Mesh(geo, this.material(colour));
    const holo = this.theme.model.hologram;
    m.castShadow = cast && !holo;
    m.receiveShadow = !holo;
    if (holo) m.add(this.outline(new THREE.EdgesGeometry(geo, 20), colour));
    else if (this.theme.model.neon && edged) m.add(this.outline(new THREE.EdgesGeometry(geo), this.theme.model.neon.light, 0.8));
    parent.add(m);
    return m;
  }

  private material(colour: string) {
    const holo = this.theme.model.hologram;
    return holo
      ? new THREE.MeshLambertMaterial({ color: colour, transparent: true, opacity: holo.fill, depthWrite: false })
      : new THREE.MeshLambertMaterial({ color: colour });
  }

  /** Glowing lines for the hologram and neon looks. They ignore taps, so the block behind is what gets picked. */
  private outline(edges: THREE.BufferGeometry, colour: string, width = this.theme.model.hologram?.lineWidth ?? 1, opacity = 1) {
    const geo = new LineSegmentsGeometry().setPositions(edges.getAttribute('position').array as Float32Array);
    edges.dispose();
    const lines = new LineSegments2(geo, new LineMaterial({ color: colour, linewidth: width, transparent: true, opacity, depthWrite: false }));
    lines.raycast = () => {};
    return lines;
  }

  private slab(level: Level, colour: string) {
    const { model: m } = this.theme;
    const { w, d } = this.mall.footprint;
    const e = 1.2; // the slab runs slightly past the shops
    const free = this.mall.free;
    const shape = free ? outlined(free.outline[level]) : roundedRect(-w / 2 - e, -d / 2 - e, w / 2 + e, d / 2 + e, m.slabCorner);
    const holes = level === this.mall.levelIds[this.mall.levelIds.length - 1] ? [] : this.mall.cores.map((c) => ({ x0: ESCALATOR.x0, x1: ESCALATOR.x1, z0: c.z + ESCALATOR.z0, z1: c.z + ESCALATOR.z1 }));
    const plain = holes.length;
    // A well is two openings with the bridge left standing between them.
    for (const o of this.mall.wells[level] ?? []) {
      holes.push({ ...o, z1: o.bridge - BRIDGE_WIDTH / 2 }, { ...o, z0: o.bridge + BRIDGE_WIDTH / 2 });
    }
    holes.forEach((h, i) => {
      shape.holes.push(new THREE.Path([[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1]].map(([x, z]) => new THREE.Vector2(x, z))));
      if (i >= plain) this.railing(level, h);
    });
    for (const v of free?.voids[level] ?? []) {
      shape.holes.push(new THREE.Path(v.map(([x, z]) => new THREE.Vector2(x, z))));
      this.parapet(level, v);
    }
    const geo = extrude(shape, m.slabThickness, -m.slabThickness);
    const mesh = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: colour }), new THREE.MeshLambertMaterial({ color: m.slabEdge })]);
    mesh.receiveShadow = true;
    this.levels[level].add(mesh);
    const holo = m.hologram;
    if (holo) {
      const pts: number[] = [];
      const open = this.mall.wells[level] ?? [];
      const step = holo.gridSize;
      if (free) {
        // The grid stops at every wall it meets, inside or out
        const edges = [free.outline[level], ...(free.voids[level] ?? [])];
        for (const axis of [0, 1] as const) for (let v = Math.ceil(-200 / step) * step; v < 200; v += step) {
          const hits = edges.flatMap((e) => e.flatMap((a, i) => {
            const b = e[(i + 1) % e.length];
            return (a[axis] > v) !== (b[axis] > v) ? [a[1 - axis] + ((b[1 - axis] - a[1 - axis]) * (v - a[axis])) / (b[axis] - a[axis])] : [];
          })).sort((p, q) => p - q);
          for (let i = 0; i + 1 < hits.length; i += 2) pts.push(...(axis ? [hits[i], 0.02, v, hits[i + 1], 0.02, v] : [v, 0.02, hits[i], v, 0.02, hits[i + 1]]));
        }
      } else for (let x = Math.ceil(-w / 2 / step) * step; x <= w / 2; x += step) {
        // The grid stops at the edge of a well
        let z = -d / 2 - e;
        for (const o of open) if (x > o.x0 && x < o.x1) { pts.push(x, 0.02, z, x, 0.02, o.z0); z = o.z1; }
        pts.push(x, 0.02, z, x, 0.02, d / 2 + e);
      }
      if (!free) for (let z = Math.ceil(-d / 2 / step) * step; z <= d / 2; z += step) {
        const o = open.find((q) => z > q.z0 && z < q.z1);
        if (o) pts.push(-w / 2 - e, 0.02, z, o.x0, 0.02, z, o.x1, 0.02, z, w / 2 + e, 0.02, z);
        else pts.push(-w / 2 - e, 0.02, z, w / 2 + e, 0.02, z);
      }
      const grid = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.levels[level].add(this.outline(grid, holo.grid, 1), this.outline(new THREE.EdgesGeometry(geo, 20), holo.line, holo.lineWidth * 1.4));
    }
  }

  /** Horizontal light bands around a building: a bright line with a wide, faint one behind it. */
  private bands(shape: THREE.Shape, height: number, block: THREE.Mesh) {
    const n = this.theme.model.neon!;
    const ring = shape.getPoints(6);
    const pts: number[] = [];
    for (let b = 1; b <= n.bands; b++) {
      const y = (height * b) / n.bands + (b === n.bands ? 0.03 : 0);
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; pts.push(p.x, y, p.y, q.x, y, q.y); });
    }
    const line = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    block.add(this.outline(line(), n.glow, n.glowWidth, 0.22), this.outline(line(), n.light, n.bandWidth));
  }

  /** Parallel lines of light along both sides of every walkway. */
  private trails(level: Level) {
    const n = this.theme.model.neon;
    if (!n) return;
    const pts: number[] = [];
    for (const [x0, z0, x1, z1] of this.mall.walkways[level]) {
      if (Math.hypot(x1 - x0, z1 - z0) < 20) continue;
      for (const o of [-2.5, -2.05, -1.2, 1.2, 2.05, 2.5]) {
        const l = Math.hypot(x1 - x0, z1 - z0), dx = ((z1 - z0) / l) * o, dz = ((x1 - x0) / l) * o * (x0 === x1 || z0 === z1 ? 1 : -1);
        pts.push(x0 + dx, 0.12, z0 + dz, x1 + dx, 0.12, z1 + dz);
      }
    }
    const line = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.levels[level].add(this.outline(line(), n.glow, n.glowWidth, 0.1), this.outline(line(), n.trails, 0.9, 0.6));
  }

  /** Waist-high balustrade around an opening. */
  private railing(level: Level, h: { x0: number; x1: number; z0: number; z1: number }) {
    const { core } = this.theme.model;
    const g = this.levels[level];
    const lx = h.x1 - h.x0, lz = h.z1 - h.z0, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2;
    for (const z of [h.z0, h.z1]) this.mesh(new THREE.BoxGeometry(lx, 1.1, 0.18), core, g).position.set(cx, 0.55, z);
    for (const x of [h.x0, h.x1]) this.mesh(new THREE.BoxGeometry(0.18, 1.1, lz), core, g).position.set(x, 0.55, cz);
  }

  /** The same around an opening of any shape, as one mesh. */
  private parapet(level: Level, poly: P[]) {
    const bars = poly.map((a, i) => wall(a, poly[(i + 1) % poly.length], 1.1, 0.18));
    this.mesh(mergeGeometries(bars), this.theme.model.core, this.levels[level], true, true);
  }

  /** Back rooms, garden, glass roofs, lifts and escalators of a building without a regular plan. */
  private buildFree(level: Level) {
    const free = this.mall.free;
    if (!free) return;
    const g = this.levels[level];
    const { model: m } = this.theme;
    const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
    const solids = free.solids[level] ?? [];
    if (solids.length) this.mesh(mergeGeometries(solids.map((s) => extrude(outlined(s), m.wallHeight * 0.8, 0))), mix(m.floor, m.core, 0.3), g, true, true);
    for (const a of free.areas[level] ?? []) {
      const colour = a.kind === 'green' ? mix(m.floor, m.foliage, 0.55) : a.kind === 'court' ? m.shops.leisure : mix(m.floor, m.door, 0.35);
      this.mesh(extrude(outlined(a.poly), a.kind === 'glass' ? 1 : 0.15, 0), colour, g, false, true);
    }
    for (const l of free.lifts) {
      if (!l.levels.includes(level)) continue;
      const h = m.wallHeight + 0.8, s = LIFT.size, turn = Math.atan2(l.door[0] - l.x, l.door[1] - l.z);
      const box = new THREE.Group();
      box.position.set(l.x, 0, l.z);
      box.rotation.y = turn;
      this.mesh(new THREE.BoxGeometry(s, h, s), m.core, box).position.y = h / 2;
      this.mesh(new THREE.BoxGeometry(2.2, 2.4, 0.2), m.door, box, false).position.set(0, 1.2, s / 2 + 0.05);
      g.add(box);
      this.label(this.labels, level, `Lift ${l.id}`, 'core', new THREE.Vector3(l.x, h, l.z), 13);
    }
    for (const e of free.escalators) {
      if (e.lower !== level && e.upper !== level) continue;
      const [x0, z0] = e.bottom, [x1, z1] = e.top, rise = e.lower === level;
      const run = Math.hypot(x1 - x0, z1 - z0) - 2;
      const bank = new THREE.Group();
      bank.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      bank.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      for (const z of [-0.9, 0.9]) bank.add(this.escalator(run, rise ? 2.1 : -2.1, z));
      g.add(bank);
      const [x, z] = rise ? e.bottom : e.top;
      this.label(this.labels, level, `Escalators ${e.id}`, 'core', new THREE.Vector3(x, 1, z), 12);
    }
  }

  /** One escalator, rising 4.2 m towards +x. */
  private escalator(run: number, y: number, z: number) {
    const { model: m } = this.theme;
    const slope = Math.atan2(4.2, run), length = Math.hypot(4.2, run);
    const flight = new THREE.Group();
    flight.position.set(0, y, z);
    flight.rotation.z = slope;
    this.mesh(new THREE.BoxGeometry(length, 0.3, 1.5), m.core, flight).position.y = -0.1;
    for (const side of [-0.85, 0.85]) this.mesh(new THREE.BoxGeometry(length, 0.9, 0.12), m.door, flight).position.set(0, 0.35, side);
    const n = 14;
    const treads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.06, 1.4), new THREE.MeshLambertMaterial({ color: m.floor }), n);
    for (let i = 0; i < n; i++) treads.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-length / 2 + ((i + 0.5) * length) / n, 0.07, 0));
    flight.add(treads);
    return flight;
  }

  private buildShops(level: Level) {
    const g = this.levels[level];
    const { model: m } = this.theme;
    this.slab(level, m.floor);
    this.trails(level);
    for (const p of this.mall.shops.filter((q) => q.level === level)) {
      const [x0, z0, x1, z1] = p.rect;
      const k = m.shopGap / 2;
      const plan = p.poly ? outlined(p.poly) : roundedRect(x0 + k, z0 + k, x1 - k, z1 - k, m.shopCorner);
      const block = this.mesh(extrude(plan, m.wallHeight, 0), m.shops[p.category], g);
      if (m.neon) this.bands(plan, m.wallHeight, block);
      block.userData.id = p.id;
      this.shopMeshes.set(p.id, block);
      // Doorway: a contrasting panel on the shopfront
      const alongZ = p.door[0] === x0 || p.door[0] === x1;
      const door = this.mesh(new THREE.BoxGeometry(alongZ ? 0.5 : 3, Math.min(2.4, m.wallHeight * 0.75), alongZ ? 3 : 0.5), m.door, g, false);
      door.position.set(p.door[0], Math.min(2.4, m.wallHeight * 0.75) / 2, p.door[1]);
      const inward = 0.2;
      if (p.poly) door.rotation.y = wallAngle(p.poly, p.door) + (alongZ ? Math.PI / 2 : 0);
      else if (alongZ) door.position.x += p.door[0] === x0 ? inward : -inward;
      else door.position.z += p.door[1] === z0 ? inward : -inward;
      door.userData.id = p.id;
      const area = p.poly ? Math.abs(measure(p.poly).area) : (x1 - x0) * (z1 - z0);
      const [lx, lz] = middle(p);
      this.label(this.labels, level, x1 - x0 < 15 ? p.name.replace(/ (?=\S+$)/, '\n') : p.name, 'shop', new THREE.Vector3(lx, m.wallHeight, lz + (p.labelShift ?? 0)), 10 + area / 100, p.id);
    }
    for (const c of this.mall.cores) this.buildCore(level, c);
    this.buildFree(level);
    this.buildEntrances(level);
    for (const o of this.mall.wells[level] ?? []) this.label(this.labels, level, 'Bridge', 'core', new THREE.Vector3(0, 0.5, o.bridge), 7);
    for (const [x, z] of this.mall.planters[level] ?? []) this.planter(g, x, z);
  }

  private planter(g: THREE.Group, x: number, z: number) {
    const { model: m } = this.theme;
    this.mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.7, 20), m.planter, g).position.set(x, 0.35, z);
    this.mesh(new THREE.SphereGeometry(0.95, 16, 12), m.foliage, g).position.set(x, 1.5, z);
  }

  private buildCore(level: Level, core: Core) {
    const g = this.levels[level];
    const { model: m } = this.theme;
    const h = m.wallHeight + 0.8;
    const s = LIFT.size;
    for (const x of core.lifts === 2 ? [-s / 2 - 0.1, s / 2 + 0.1] : [LIFT.x]) {
      this.mesh(new THREE.BoxGeometry(s, h, s), m.core, g).position.set(x, h / 2, core.z + LIFT.z);
      this.mesh(new THREE.BoxGeometry(2.2, 2.4, 0.2), m.door, g, false).position.set(x, 1.2, core.z + LIFT.z + s / 2 + 0.05);
    }
    this.label(this.labels, level, coreSign(core, core.lifts === 2 ? 'Lifts' : 'Lift'), 'core', new THREE.Vector3(LIFT.x, h, core.z + LIFT.z), 9);

    // Stacked flights: one pair sinks through the floor, the pair above it rises to the next.
    const e = ESCALATOR;
    const run = e.x1 - e.x0, drop = 4.2;
    const i = this.mall.levelIds.indexOf(level);
    const flights = [...(i < this.mall.levelIds.length - 1 ? [-drop / 2] : []), ...(i > 0 ? [drop / 2] : [])];
    for (const y of flights) for (const z of [e.z0 + 1, e.z1 - 1]) g.add(this.escalator(run, y, core.z + z));
    this.label(this.labels, level, coreSign(core, 'Escalators'), 'core', new THREE.Vector3(0, i > 0 ? 3 : 0.5, core.z + 4), 8);
  }

  /** Doors for people and ramps for cars, along the edge of the building. */
  private buildEntrances(level: Level) {
    const g = this.levels[level];
    const { model: m } = this.theme;
    const { w, d } = this.mall.footprint;
    for (const a of this.mall.namedAnchors) {
      if (!a.sign || a.level !== level) continue;
      // A gateway: two posts and a beam on the nearest edge
      const side = Math.abs(a.x) / w > Math.abs(a.z) / d;
      const gate = new THREE.Group();
      for (const o of [-2.4, 2.4]) this.mesh(new THREE.BoxGeometry(0.5, 3.4, 0.5), m.core, gate).position.set(o, 1.7, 0);
      this.mesh(new THREE.BoxGeometry(5.3, 0.6, 0.7), m.core, gate).position.set(0, 3.6, 0);
      if (side) gate.rotation.y = Math.PI / 2;
      if (this.mall.free) {
        gate.rotation.y = a.turn ?? 0;
        gate.position.set(a.x, 0, a.z);
        g.add(gate);
        this.label(this.labels, level, a.sign, 'core', new THREE.Vector3(a.x, 4.4, a.z), 15);
        continue;
      }
      gate.position.set(side ? (Math.sign(a.x) * w) / 2 : a.x, 0, side ? a.z : (Math.sign(a.z) * d) / 2);
      g.add(gate);
      this.label(this.labels, level, a.sign, 'core', new THREE.Vector3(side ? Math.sign(a.x) * (w / 2 - 3) : a.x, 4.4, a.z), 15);
    }
    for (const q of this.mall.ramps?.[level] ?? []) {
      const ramp = this.mesh(new THREE.BoxGeometry(9, 0.5, 5.4), m.slabEdge, g);
      ramp.position.set(q.side * (w / 2 + 5.4), -0.9, q.z);
      ramp.rotation.z = -q.side * 0.16;
      this.label(this.labels, level, q.sign, 'core', new THREE.Vector3(q.side * (w / 2 - 4), 0.6, q.z), 11);
    }
  }

  private buildParking(level: Level) {
    const g = this.levels[level];
    const zonesHere = this.mall.zones.filter((q) => q.level === level);
    const { model: m, zones } = this.theme;
    this.slab(level, m.parkingFloor);
    this.trails(level);

    const lines: THREE.BufferGeometry[] = [];
    const bayTint: Record<Zone, THREE.BufferGeometry[]> = { A: [], B: [], C: [], D: [] };
    const cars: THREE.Matrix4[] = [];
    let seed = 7 + this.mall.levelIds.indexOf(level) * 31;
    const full = this.mall.parked(level);
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const q of zonesHere) {
      for (const { x0, x1, z0, count } of q.bays) {
        const cx = (x0 + x1) / 2, length = count * BAY_WIDTH;
        bayTint[q.colour].push(new THREE.BoxGeometry(x1 - x0, 0.06, length).translate(cx, 0.03, z0 + length / 2));
        for (let i = 0; i <= count; i++) lines.push(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.05, 0.14).translate(cx, 0.08, z0 + i * BAY_WIDTH));
        for (let i = 0; i < count; i++) if (rnd() < full) cars.push(new THREE.Matrix4().makeTranslation(cx, 0, z0 + (i + 0.5) * BAY_WIDTH));
      }
      // Tinted floor: the zone colour softened towards the floor colour
      const tint = new THREE.Color(m.parkingFloor).lerp(new THREE.Color(zones[q.colour]), 0.38);
      if (bayTint[q.colour].length) this.mesh(mergeGeometries(bayTint[q.colour]), `#${tint.getHexString()}`, g, false);
      this.label(this.labels, level, q.name, 'zone', new THREE.Vector3(q.label[0], 0.5, q.label[1]), 20, undefined, zones[q.colour]);
    }
    this.mesh(mergeGeometries(lines), m.bayLine, g, false);

    const body = new THREE.InstancedMesh(extrude(roundedRect(-2.1, -0.9, 2.1, 0.9, 0.45), 0.8, 0.25), new THREE.MeshLambertMaterial({ color: m.car }), cars.length);
    const cabin = new THREE.InstancedMesh(extrude(roundedRect(-1.2, -0.78, 1.1, 0.78, 0.4), 0.55, 1.05), new THREE.MeshLambertMaterial({ color: m.car }), cars.length);
    cars.forEach((c, i) => { body.setMatrixAt(i, c); cabin.setMatrixAt(i, c); });
    body.castShadow = cabin.castShadow = true;
    if (m.hologram) {
      const edges = [body, cabin].map((part) => new THREE.EdgesGeometry(part.geometry, 40));
      const all = mergeGeometries(cars.flatMap((c) => edges.map((e) => e.clone().applyMatrix4(c))));
      g.add(this.outline(all, m.car, 0.8));
      edges.forEach((e) => e.dispose());
      body.dispose(); cabin.dispose();
      body.geometry.dispose(); cabin.geometry.dispose();
    } else g.add(body, cabin);

    // One mesh per zone keeps hundreds of pillars cheap to draw; taps find the nearest one.
    for (const q of zonesHere) {
      const own = this.mall.pillars.filter((p) => p.zone === q.id);
      this.mesh(mergeGeometries(own.map((p) => new THREE.BoxGeometry(1, m.pillarHeight, 1).translate(p.x, m.pillarHeight / 2, p.z))), zones[q.colour], g, true, true);
      for (const p of own) this.label(this.labels, level, p.label, 'pillar', new THREE.Vector3(p.x, m.pillarHeight + 0.6, p.z), 12, p.id, zones[q.colour]);
    }
    for (const [x, z] of this.mall.planters[level] ?? []) this.planter(g, x, z);
    for (const c of this.mall.cores) this.buildCore(level, c);
    this.buildFree(level);
    this.buildEntrances(level);
  }

  // ---- Route and markers -------------------------------------------------------------

  private buildOverlay() {
    if (!this.theme) return;
    clear(this.overlayGroup);
    this.overlayLabels.forEach((l) => l.el.remove());
    this.overlayLabels = [];
    const { here, dest, route, car, promo } = this.overlay;
    const t = this.theme;
    for (const l of this.mall.levelIds) this.fade(l, false);

    for (const [id, mesh] of this.shopMeshes) {
      const p = this.mall.shops.find((q) => q.id === id)!;
      const mat = mesh.material as THREE.MeshLambertMaterial;
      mat.color.set(id === dest ? t.route : t.model.shops[p.category]);
      const holo = t.model.hologram;
      if (holo) {
        mat.opacity = id === dest ? 0.6 : holo.fill;
        ((mesh.children[0] as LineSegments2).material as LineMaterial).color.set(id === dest ? t.route : holo.line);
      }
      if (t.model.neon) ((mesh.children[0] as LineSegments2).material as LineMaterial).color.set(id === dest ? t.route : t.model.neon.glow);
    }

    if (route) {
      const solid = new THREE.MeshBasicMaterial({ color: t.route });
      // A faint second copy drawn over everything, so shops never hide the route.
      const ghost = new THREE.MeshBasicMaterial({ color: t.route, transparent: true, opacity: 0.35, depthTest: false });
      const parts: THREE.BufferGeometry[] = [];
      // A very long mall is drawn small when stacked, so its route needs a bolder line.
      const w = t.model.routeWidth * (this.view === 'stack' && this.mall.nearView ? 2.6 : 1);
      for (const leg of route.legs) {
        if (!this.levels[leg.level].visible) continue;
        const y = this.levels[leg.level].position.y + 0.25;
        leg.points.forEach((p, i) => {
          parts.push(new THREE.CylinderGeometry(w / 2, w / 2, 0.3, 24).translate(p.x, y, p.z));
          const n = leg.points[i + 1];
          if (n) parts.push(wall([p.x, p.z], [n.x, n.z], 0.3, w).translate(0, y - 0.15, 0));
        });
      }
      if (this.view === 'stack') {
        for (let i = 1; i < route.legs.length; i++) {
          const a = route.legs[i - 1].points.at(-1)!, b = route.legs[i].points[0];
          const from = this.at(a.level, a.x, 0.25, a.z), to = this.at(b.level, b.x, 0.25, b.z);
          const tube = new THREE.CylinderGeometry(w * 0.35, w * 0.35, from.distanceTo(to), 12);
          tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
          parts.push(tube.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2));
        }
      }
      if (parts.length) {
        const geo = mergeGeometries(parts);
        const under = new THREE.Mesh(geo, ghost);
        under.renderOrder = 5;
        this.overlayGroup.add(under, new THREE.Mesh(geo, solid));
      }
    }

    const mark = (id: string, text: string, cls: string, priority: number, pin: boolean) => {
      const a = this.mall.anchorById.get(id);
      if (!a || !this.levels[a.level].visible) return;
      const p = this.at(a.level, a.x, 0, a.z);
      let y = 2.5;
      if (pin) {
        const m = new THREE.MeshBasicMaterial({ color: t.route, transparent: true });
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.35, 32), m);
        disc.position.set(p.x, p.y + 0.3, p.z);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.4, 24), new THREE.MeshBasicMaterial({ color: t.onRoute, transparent: true }));
        inner.position.set(p.x, p.y + 0.35, p.z);
        disc.renderOrder = 6; // above the see-through copy of the route
        inner.renderOrder = 7;
        this.overlayGroup.add(disc, inner);
        y = 0.5;
      }
      const shop = this.mall.shops.find((q) => q.id === id);
      const pos = shop && !pin
        ? new THREE.Vector3(middle(shop)[0], t.model.wallHeight, middle(shop)[1])
        : new THREE.Vector3(a.x, this.mall.pillarById.has(id) ? t.model.pillarHeight + 0.6 : y, a.z);
      this.label(this.overlayLabels, a.level, text, cls, pos, priority, shop || this.mall.pillarById.has(id) ? id : undefined);
    };
    mark(here, 'You are here', 'here', 100, true);
    if (dest && dest !== here) mark(dest, dest === car ? `My car · ${this.mall.pillarById.get(dest)!.label}` : this.mall.anchorById.get(dest)!.name, 'dest', 99, false);
    if (car && car !== dest) mark(car, `My car · ${this.mall.pillarById.get(car)!.label}`, 'car', 98, false);
    if (promo) mark(promo, this.mall.anchorById.get(promo)!.name, 'promo', 50, false);
    if (this.view === 'stack' && this.solid) for (const l of this.mall.levelIds) this.fade(l, !this.solid.includes(l));
    this.dirty = true;
  }
}

/** A straight bar on the floor from a to b */
function wall(a: P, b: P, height: number, width: number) {
  return new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), height, width)
    .rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, height / 2, (a[1] + b[1]) / 2);
}

const outlined = (poly: P[]) => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));

function measure(poly: P[]) {
  let area = 0, x = 0, z = 0;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], k = a[0] * b[1] - b[0] * a[1];
    area += k / 2; x += (a[0] + b[0]) * k; z += (a[1] + b[1]) * k;
  });
  return { area, x: x / (6 * area), z: z / (6 * area) };
}

/** Where a shop's name goes */
const middle = (p: Shop): P => {
  if (!p.poly) return [(p.rect[0] + p.rect[2]) / 2, (p.rect[1] + p.rect[3]) / 2];
  const m = measure(p.poly);
  return [m.x, m.z];
};

/** The direction of the wall that a door is in */
function wallAngle(poly: P[], [x, z]: P) {
  let best = Infinity, angle = 0;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const k = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z);
    if (d < best) { best = d; angle = -Math.atan2(dz, dx); }
  });
  return angle;
}

function roundedRect(x0: number, z0: number, x1: number, z1: number, r: number) {
  const s = new THREE.Shape();
  if (r <= 0.01) return s.moveTo(x0, z0).lineTo(x1, z0).lineTo(x1, z1).lineTo(x0, z1).closePath(), s;
  s.moveTo(x0 + r, z0);
  s.lineTo(x1 - r, z0).absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, z1 - r).absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, z1).absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, z0 + r).absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Extrudes a plan shape (x, z) upwards from height `y`. */
function extrude(shape: THREE.Shape, height: number, y: number) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 6 });
  return geo.rotateX(Math.PI / 2).translate(0, y + height, 0);
}

function clear(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat()) mat?.dispose();
  });
  g.clear();
}
