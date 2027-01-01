import * as THREE from 'three';

interface Setup {
  camera: THREE.PerspectiveCamera;
  target: THREE.Vector3;
  el: HTMLElement;
  signal: AbortSignal;
  /** True when floors are stacked: the building then turns on its own axis, not around the fingers */
  stacked: () => boolean;
  limits: { minDistance: number; maxDistance: number; maxPolarAngle: number };
  onStart: () => void;
  onChange: () => void;
}

const UP = new THREE.Vector3(0, 1, 0);
const DEG = Math.PI / 180;

/**
 * Two fingers move the map as if it were paper: twist to turn, pinch to zoom, drag to move,
 * and slide both up or down to tilt. Turning and zooming each need a small deliberate movement
 * first, so that a pinch doesn't wobble the map round and a twist doesn't zoom it.
 */
export function twoFingers({ camera, target, el, signal, stacked, limits, onStart, onChange }: Setup) {
  const fingers = new Map<number, { x: number; y: number; x0: number; y0: number }>();
  const ray = new THREE.Raycaster();
  let mode: 'wait' | 'map' | 'tilt' = 'wait';
  let last = { x: 0, y: 0, dist: 1, angle: 0 };
  let twist = 0, stretch = 1, turning = false, zooming = false;

  const measure = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  /** The point of the map under a spot on the screen */
  const under = (x: number, y: number) => {
    const r = el.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
    const facing = stacked() ? camera.getWorldDirection(new THREE.Vector3()) : UP;
    return ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(facing, target), new THREE.Vector3());
  };

  const begin = () => {
    for (const f of fingers.values()) { f.x0 = f.x; f.y0 = f.y; }
    last = measure();
    mode = 'wait'; twist = 0; stretch = 1; turning = zooming = false;
    onStart();
  };

  const decide = () => {
    const [a, b] = [...fingers.values()].map((f) => ({ x: f.x - f.x0, y: f.y - f.y0 }));
    const far = Math.max(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)), near = Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y));
    if (far < 8) return;
    const upright = (d: typeof a) => Math.abs(d.y) > 2 * Math.abs(d.x);
    // The fingers report one after the other, so give the second a moment to follow.
    if (near < 4 && far < 16) return;
    mode = near >= 4 && upright(a) && upright(b) && a.y * b.y > 0 && Math.abs(a.y - b.y) < far * 0.5 ? 'tilt' : 'map';
  };

  const move = () => {
    const now = measure();
    if (mode === 'wait') decide();
    if (mode === 'wait') return;
    const was = last;
    last = now;

    if (mode === 'tilt') {
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
      s.phi = THREE.MathUtils.clamp(s.phi - (now.y - was.y) * 0.006, 0.05, limits.maxPolarAngle);
      camera.position.setFromSpherical(s).add(target);
    } else {
      const dAngle = Math.atan2(Math.sin(now.angle - was.angle), Math.cos(now.angle - was.angle));
      const dScale = was.dist / now.dist;
      twist += dAngle; stretch *= dScale;
      // Whichever starts first makes the other a little harder to set off by accident.
      turning ||= Math.abs(twist) > (zooming ? 13 : 5) * DEG;
      zooming ||= Math.abs(Math.log(stretch)) > (turning ? 0.16 : 0.07);

      // Drag: keep the same spot of the map under the fingers.
      const from = under(was.x, was.y), to = under(now.x, now.y);
      if (from && to) {
        const shift = from.sub(to);
        // Near the horizon a small movement would cover a huge distance.
        shift.clampLength(0, camera.position.distanceTo(target) * 0.2);
        camera.position.add(shift); target.add(shift);
      }
      camera.updateMatrixWorld();
      const pivot = under(now.x, now.y) ?? target.clone();
      if (zooming) {
        const d = camera.position.distanceTo(target);
        const k = THREE.MathUtils.clamp(d * dScale, limits.minDistance, limits.maxDistance) / d;
        camera.position.sub(pivot).multiplyScalar(k).add(pivot);
        target.sub(pivot).multiplyScalar(k).add(pivot);
      }
      if (turning) {
        const axis = stacked() ? target.clone() : pivot;
        camera.position.sub(axis).applyAxisAngle(UP, dAngle).add(axis);
        target.sub(axis).applyAxisAngle(UP, dAngle).add(axis);
      }
    }
    camera.lookAt(target);
    onChange();
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (fingers.size === 2) begin();
  }, { signal });
  el.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (fingers.size === 2) move();
  }, { signal });
  const lift = (e: PointerEvent) => {
    if (fingers.delete(e.pointerId) && fingers.size === 2) begin();
  };
  el.addEventListener('pointerup', lift, { signal });
  el.addEventListener('pointercancel', lift, { signal });
}
