import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { anchorById, BAY_ROWS, BAY_Z, ESCALATOR, FOOTPRINT, LIFT, pillarById, pillars, shops, walkways, ZONES, type Level } from '../data/mall';
import type { Pt, Route } from '../lib/route';
import type { Theme, Zone } from '../theme';

export type View = Level | 'both';
export interface Overlay {
  here: string;
  dest: string | null;
  route: Route | null;
  car: string | null;
  promo: string | null;
}
interface Label {
  el: HTMLElement;
  pos: THREE.Vector3;
  priority: number;
  level: Level;
  target?: string;
  w: number;
  h: number;
  /** Pixels to shift down, so a label can sit below its marker */
  dy: number;
}

/** Vertical distance between the two levels in the "Both" view (m). */
const GAP = 62;
const LEVELS: Level[] = ['shops', 'parking'];

export class MallScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 5, 1400);
  private controls: MapControls;
  private levels: Record<Level, THREE.Group> = { shops: new THREE.Group(), parking: new THREE.Group() };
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

  constructor(private host: HTMLElement, private labelHost: HTMLElement, private onPick: (id: string) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    host.appendChild(this.renderer.domElement);

    this.sun.position.set(-45, 90, 30);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 4;
    this.sun.shadow.normalBias = 0.15;
    Object.assign(this.sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 260 });
    this.scene.add(this.sun, this.sun.target, this.ambient, this.levels.shops, this.levels.parking, this.overlayGroup);

    this.controls = new MapControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 25, maxDistance: 900, maxPolarAngle: 1.25, zoomSpeed: 1.2 });
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { this.flight = null; });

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
    [this.levels.shops, this.levels.parking, this.overlayGroup].forEach(clear);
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
    clear(this.levels.shops);
    clear(this.levels.parking);
    this.buildShops();
    this.buildParking();
    this.placeLevels();
    this.buildOverlay();
  }

  setView(v: View) {
    this.view = v;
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
    const { w, d } = FOOTPRINT;
    let pts = (points ?? []).filter((p) => this.view === 'both' || p.level === this.view).map((p) => this.at(p.level, p.x, 0, p.z));
    let margin = 1.12;
    if (!pts.length || this.view === 'both') {
      margin = 1.01;
      pts = LEVELS.filter((l) => this.view === 'both' || l === this.view).flatMap((l) =>
        [[-1, -1, 1], [1, -1, 1], [-1, 1, 0], [1, 1, 0]].map(([x, z, top]) => this.at(l, (x * w) / 2, l === 'shops' ? top * this.theme.model.wallHeight : 0, (z * d) / 2)));
    }
    const box = new THREE.Box3().setFromPoints(pts);
    if (box.getSize(new THREE.Vector3()).length() < 34) box.expandByVector(new THREE.Vector3(13, 0, 13));
    const { min, max } = box;
    const corners = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))));
    const target = box.getCenter(new THREE.Vector3());
    const tilt = this.view === 'both' ? 1.02 : 0.62;
    const turn = this.view === 'both' ? 0.32 : 0;
    const dir = new THREE.Vector3(Math.sin(turn) * Math.sin(tilt), Math.cos(tilt), Math.cos(turn) * Math.sin(tilt));

    // Move back until everything fits in the part of the screen not covered by panels,
    // re-centring as we go because perspective shifts the middle.
    const W = this.host.clientWidth, H = this.host.clientHeight;
    const freeH = Math.max(120, H - this.insets.top - this.insets.bottom);
    const freeW = Math.max(120, W - this.insets.left);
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
      dist = THREE.MathUtils.clamp(dist * needed * margin, 40, 880);
    }
    // Panning needs the look-at point on the floor; slide along the view line to reach it.
    if (this.view !== 'both') {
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
    const cx = THREE.MathUtils.clamp(t.x, -34, 34), cz = THREE.MathUtils.clamp(t.z, -60, 60);
    if (cx !== t.x || cz !== t.z) {
      this.camera.position.x += cx - t.x;
      this.camera.position.z += cz - t.z;
      t.x = cx; t.z = cz;
    }
    this.controls.update();
    if (!this.dirty) return;
    this.dirty = false;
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
      const p = this.toScreen(l.pos);
      p.y += l.dy;
      if (Math.abs(p.x - x) < Math.max(l.w / 2, 20) && Math.abs(p.y - y) < Math.max(l.h / 2, 18)) return this.onPick(l.target);
    }
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    const groups = LEVELS.map((l) => this.levels[l]).filter((g) => g.visible);
    const hit = ray.intersectObjects(groups, true)[0];
    if (!hit) return;
    if (hit.object.userData.id) return this.onPick(hit.object.userData.id);
    // Pillars are slim, so accept a tap on the floor close to one.
    if (this.levels.parking.visible && hit.point.y < this.levels.parking.position.y + 4) {
      const near = pillars.map((p) => ({ p, d: Math.hypot(p.x - hit.point.x, p.z - hit.point.z) })).sort((a, b) => a.d - b.d)[0];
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
    list.push({ el, pos, priority, level, target, w: 0, h: 0, dy: cls === 'here' ? 26 : 0 });
  }

  private toScreen(v: THREE.Vector3) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight, z: p.z };
  }

  /** Puts labels on screen, most important first, and hides any that would overlap. */
  private placeLabels() {
    const all = [...this.overlayLabels, ...this.labels].sort((a, b) => b.priority - a.priority);
    for (const l of all) if (!l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    const taken: [number, number, number, number][] = [];
    for (const l of all) {
      let show = this.levels[l.level].visible;
      if (show) {
        const p = this.toScreen(l.pos);
        p.y += l.dy;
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

  private placeLevels() {
    this.levels.shops.visible = this.view !== 'parking';
    this.levels.parking.visible = this.view !== 'shops';
    this.levels.parking.position.y = this.view === 'both' ? -GAP : 0;
    this.labels.forEach((l) => { if (l.level === 'parking') l.pos.y = (l.pos.y > -GAP / 2 ? l.pos.y : l.pos.y + GAP) + this.levels.parking.position.y; });
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }

  private at(level: Level, x: number, y: number, z: number) {
    return new THREE.Vector3(x, y + this.levels[level].position.y, z);
  }

  private mesh(geo: THREE.BufferGeometry, colour: string, parent: THREE.Object3D, cast = true) {
    const m = new THREE.Mesh(geo, this.material(colour));
    const holo = this.theme.model.hologram;
    m.castShadow = cast && !holo;
    m.receiveShadow = !holo;
    if (holo) m.add(this.outline(new THREE.EdgesGeometry(geo, 20), colour));
    else if (this.theme.model.neon && geo.type === 'BoxGeometry') m.add(this.outline(new THREE.EdgesGeometry(geo), this.theme.model.neon.light, 0.8));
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

  private slab(level: Level, colour: string, hole: boolean) {
    const { model: m } = this.theme;
    const { w, d } = FOOTPRINT;
    const e = 1.2; // the slab runs slightly past the shops
    const shape = roundedRect(-w / 2 - e, -d / 2 - e, w / 2 + e, d / 2 + e, m.slabCorner);
    if (hole) {
      const h = ESCALATOR;
      shape.holes.push(new THREE.Path([[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1]].map(([x, z]) => new THREE.Vector2(x, z))));
    }
    const geo = extrude(shape, m.slabThickness, -m.slabThickness);
    const mesh = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: colour }), new THREE.MeshLambertMaterial({ color: m.slabEdge })]);
    mesh.receiveShadow = true;
    this.levels[level].add(mesh);
    const holo = m.hologram;
    if (holo) {
      const pts: number[] = [];
      const step = holo.gridSize;
      for (let x = Math.ceil(-w / 2 / step) * step; x <= w / 2; x += step) pts.push(x, 0.02, -d / 2 - e, x, 0.02, d / 2 + e);
      for (let z = Math.ceil(-d / 2 / step) * step; z <= d / 2; z += step) pts.push(-w / 2 - e, 0.02, z, w / 2 + e, 0.02, z);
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
    for (const [x0, z0, x1, z1] of walkways[level]) {
      if (Math.hypot(x1 - x0, z1 - z0) < 20) continue;
      for (const o of [-2.5, -2.05, -1.2, 1.2, 2.05, 2.5]) {
        const dx = x0 === x1 ? o : 0, dz = x0 === x1 ? 0 : o;
        pts.push(x0 + dx, 0.12, z0 + dz, x1 + dx, 0.12, z1 + dz);
      }
    }
    const line = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.levels[level].add(this.outline(line(), n.glow, n.glowWidth, 0.1), this.outline(line(), n.trails, 0.9, 0.6));
  }

  private buildShops() {
    const g = this.levels.shops;
    const { model: m } = this.theme;
    this.slab('shops', m.floor, true);
    this.trails('shops');
    for (const p of shops) {
      const [x0, z0, x1, z1] = p.rect;
      const k = m.shopGap / 2;
      const plan = roundedRect(x0 + k, z0 + k, x1 - k, z1 - k, m.shopCorner);
      const block = this.mesh(extrude(plan, m.wallHeight, 0), m.shops[p.category], g);
      if (m.neon) this.bands(plan, m.wallHeight, block);
      block.userData.id = p.id;
      this.shopMeshes.set(p.id, block);
      // Doorway: a contrasting panel on the shopfront
      const alongZ = p.door[0] === x0 || p.door[0] === x1;
      const door = this.mesh(new THREE.BoxGeometry(alongZ ? 0.5 : 3, Math.min(2.4, m.wallHeight * 0.75), alongZ ? 3 : 0.5), m.door, g, false);
      door.position.set(p.door[0], Math.min(2.4, m.wallHeight * 0.75) / 2, p.door[1]);
      const inward = 0.2;
      if (alongZ) door.position.x += p.door[0] === x0 ? inward : -inward;
      else door.position.z += p.door[1] === z0 ? inward : -inward;
      door.userData.id = p.id;
      const area = (x1 - x0) * (z1 - z0);
      this.label(this.labels, 'shops', x1 - x0 < 15 ? p.name.replace(/ (?=\S+$)/, '\n') : p.name, 'shop', new THREE.Vector3((x0 + x1) / 2, m.wallHeight, (z0 + z1) / 2 + (p.labelShift ?? 0)), 10 + area / 100, p.id);
    }
    this.buildCore('shops');
    // Planters in the wide walkways
    for (const [x, z] of [[-13, -12], [13, -8], [-13, 11], [13, 18], [-6, -27.2], [6.5, 27]] as const) this.planter(g, x, z);
  }

  private planter(g: THREE.Group, x: number, z: number) {
    const { model: m } = this.theme;
    // Kept off the centre line, where the route is drawn
    const vertical = Math.abs(x) === 13;
    const px = vertical ? x + Math.sign(x) * -1.7 : x, pz = vertical ? z : z + Math.sign(z) * -1.7;
    this.mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.7, 20), m.planter, g).position.set(px, 0.35, pz);
    this.mesh(new THREE.SphereGeometry(0.95, 16, 12), m.foliage, g).position.set(px, 1.5, pz);
  }

  private buildCore(level: Level) {
    const g = this.levels[level];
    const { model: m } = this.theme;
    const h = m.wallHeight + 0.8;
    const s = LIFT.size;
    this.mesh(new THREE.BoxGeometry(s, h, s), m.core, g).position.set(LIFT.x, h / 2, LIFT.z);
    this.mesh(new THREE.BoxGeometry(2.2, 2.4, 0.2), m.door, g, false).position.set(LIFT.x, 1.2, LIFT.z + s / 2 + 0.05);
    this.label(this.labels, level, 'Lift', 'core', new THREE.Vector3(LIFT.x, h, LIFT.z), 9, `lift-${level}`);

    // Two inclined flights: sinking through the floor on Shops, rising on Parking.
    const e = ESCALATOR;
    const run = e.x1 - e.x0, drop = 4.2;
    const slope = Math.atan2(drop, run), length = Math.hypot(drop, run);
    for (const z of [e.z0 + 1, e.z1 - 1]) {
      const y = level === 'shops' ? -drop / 2 : drop / 2;
      const flight = new THREE.Group();
      flight.position.set(0, y, z);
      flight.rotation.z = slope;
      this.mesh(new THREE.BoxGeometry(length, 0.3, 1.5), m.core, flight).position.y = -0.1;
      for (const side of [-0.85, 0.85]) this.mesh(new THREE.BoxGeometry(length, 0.9, 0.12), m.door, flight).position.set(0, 0.35, side);
      const n = 14;
      const treads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.06, 1.4), new THREE.MeshLambertMaterial({ color: m.floor }), n);
      for (let i = 0; i < n; i++) treads.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-length / 2 + ((i + 0.5) * length) / n, 0.07, 0));
      flight.add(treads);
      g.add(flight);
    }
    this.label(this.labels, level, 'Escalators', 'core', new THREE.Vector3(0, level === 'shops' ? 0.5 : 3, 4), 8, `escalator-${level}`);
  }

  private buildParking() {
    const g = this.levels.parking;
    const { model: m, zones } = this.theme;
    this.slab('parking', m.parkingFloor, false);
    this.trails('parking');

    const lines: THREE.BufferGeometry[] = [];
    const bayTint: Record<Zone, THREE.BufferGeometry[]> = { A: [], B: [], C: [], D: [] };
    const cars: THREE.Matrix4[] = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const zLen = BAY_Z.count * BAY_Z.width;
    for (const q of ZONES) {
      for (const [a, b] of BAY_ROWS) {
        const cx = (q.sx * (a + b)) / 2, cz = q.sz * (BAY_Z.start + zLen / 2);
        bayTint[q.id].push(new THREE.BoxGeometry(b - a, 0.06, zLen).translate(cx, 0.03, cz));
        for (let i = 0; i <= BAY_Z.count; i++) lines.push(new THREE.BoxGeometry(b - a - 0.3, 0.05, 0.14).translate(cx, 0.08, q.sz * (BAY_Z.start + i * BAY_Z.width)));
        for (let i = 0; i < BAY_Z.count; i++) if (rnd() < 0.42) cars.push(new THREE.Matrix4().makeTranslation(cx, 0, q.sz * (BAY_Z.start + (i + 0.5) * BAY_Z.width)));
      }
      // Tinted floor: the zone colour softened towards the floor colour
      const tint = new THREE.Color(m.parkingFloor).lerp(new THREE.Color(zones[q.id]), 0.38);
      this.mesh(mergeGeometries(bayTint[q.id]), `#${tint.getHexString()}`, g, false);
      this.label(this.labels, 'parking', q.name, 'zone', new THREE.Vector3(q.sx * 24, 0.5, q.sz * 6), 20, undefined, zones[q.id]);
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

    for (const p of pillars) {
      const col = this.mesh(new THREE.BoxGeometry(1, m.pillarHeight, 1), zones[p.zone], g);
      col.position.set(p.x, m.pillarHeight / 2, p.z);
      col.userData.id = p.id;
      this.label(this.labels, 'parking', p.label, 'pillar', new THREE.Vector3(p.x, m.pillarHeight + 0.6, p.z), 12, p.id, zones[p.zone]);
    }
    this.buildCore('parking');
  }

  // ---- Route and markers -------------------------------------------------------------

  private buildOverlay() {
    if (!this.theme) return;
    clear(this.overlayGroup);
    this.overlayLabels.forEach((l) => l.el.remove());
    this.overlayLabels = [];
    const { here, dest, route, car, promo } = this.overlay;
    const t = this.theme;

    for (const [id, mesh] of this.shopMeshes) {
      const p = shops.find((q) => q.id === id)!;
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
      const w = t.model.routeWidth;
      for (const leg of route.legs) {
        if (!this.levels[leg.level].visible) continue;
        const y = this.levels[leg.level].position.y + 0.25;
        leg.points.forEach((p, i) => {
          parts.push(new THREE.CylinderGeometry(w / 2, w / 2, 0.3, 24).translate(p.x, y, p.z));
          const n = leg.points[i + 1];
          if (n) parts.push(new THREE.BoxGeometry(Math.abs(n.x - p.x) || w, 0.3, Math.abs(n.z - p.z) || w).translate((p.x + n.x) / 2, y, (p.z + n.z) / 2));
        });
      }
      if (this.view === 'both') {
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
      const a = anchorById.get(id);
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
      const shop = shops.find((q) => q.id === id);
      const pos = shop && !pin
        ? this.at('shops', (shop.rect[0] + shop.rect[2]) / 2, t.model.wallHeight, (shop.rect[1] + shop.rect[3]) / 2)
        : p.setY(p.y + (pillarById.has(id) ? t.model.pillarHeight + 0.6 : y));
      this.label(this.overlayLabels, a.level, text, cls, pos, priority, shop || pillarById.has(id) ? id : undefined);
    };
    mark(here, 'You are here', 'here', 100, true);
    if (dest && dest !== here) mark(dest, dest === car ? `My car · ${pillarById.get(dest)!.label}` : anchorById.get(dest)!.name, 'dest', 99, false);
    if (car && car !== dest) mark(car, `My car · ${pillarById.get(car)!.label}`, 'car', 98, false);
    if (promo) mark(promo, anchorById.get(promo)!.name, 'promo', 50, false);
    this.dirty = true;
  }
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
