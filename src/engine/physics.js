import * as THREE from 'three';
import { state, cylinderOf } from '../core/state.js';
import * as ui from '../ui/index.js';
import { sfx, setThrust } from '../core/audio.js';

const axis = (held, pos, neg) => (pos.some((k) => held.has(k)) ? 1 : 0) - (neg.some((k) => held.has(k)) ? 1 : 0);
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

let bumpCooldown = 0;

export function moveCrew(dt, held, crew, areas, free, onShake) {
  const c = crew[state.active];
  const area = areas[c.area];
  const ix = free ? axis(held, ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) : 0;
  const iy = free ? axis(held, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) : 0;
  const b = area.bounds;

  if (c.area === 'exterior') {
    c.vx += ix * 7 * dt;
    c.vy += iy * 7 * dt;
    const drag = Math.exp(-dt * 1.7);
    c.vx *= drag;
    c.vy *= drag;
    c.x = THREE.MathUtils.clamp(c.x + c.vx * dt, b.x0, b.x1);
    c.y = THREE.MathUtils.clamp(c.y + c.vy * dt, b.y0, b.y1);

    const t = area.tether;
    const dx = c.x - t.x;
    const dy = c.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d > t.max) {
      c.x = t.x + (dx / d) * t.max;
      c.y = t.y + (dy / d) * t.max;
      c.vx *= 0.3;
      c.vy *= 0.3;
    }

    if (ix) c.face = ix * 1.15;
    else if (iy) c.face *= 0.98;

    bumpCooldown -= dt;
    for (const h of area.hazards) {
      const hx = c.x - h.mesh.position.x;
      const hy = c.y - h.mesh.position.y;
      const hd = Math.hypot(hx, hy);
      if (hd < h.size + 0.42 && hd > 0.001) {
        c.vx = (hx / hd) * 4;
        c.vy = (hy / hd) * 4;
        if (bumpCooldown <= 0) {
          bumpCooldown = 1.2;
          state.stats.debrisHits += 1;
          sfx.bump();
          onShake(0.45);
          const tank = cylinderOf(state.active);
          if (tank) {
            tank.pct = Math.max(0, tank.pct - 5);
            ui.toast('Debris strike! Suit vented 5% oxygen');
          }
        }
      }
    }
    setThrust(ix || iy ? 1 : 0);
  } else {
    setThrust(0);
    const len = Math.hypot(ix, iy) || 1;
    const speed = 3.2;
    const k = Math.min(1, dt * 12);
    c.vx += ((ix / len) * speed - c.vx) * k;
    c.vz += ((-iy / len) * speed - c.vz) * k;
    c.x = THREE.MathUtils.clamp(c.x + c.vx * dt, b.x0, b.x1);
    c.z = THREE.MathUtils.clamp(c.z + c.vz * dt, b.z0, b.z1);

    const r = 0.38;
    for (const o of area.obstacles || []) {
      const cx = THREE.MathUtils.clamp(c.x, o.x0, o.x1);
      const cz = THREE.MathUtils.clamp(c.z, o.z0, o.z1);
      const dx = c.x - cx;
      const dz = c.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 0.0001) {
          c.x = cx + (dx / d) * r;
          c.z = cz + (dz / d) * r;
        } else {
          const px = Math.min(c.x - o.x0, o.x1 - c.x);
          const pz = Math.min(c.z - o.z0, o.z1 - c.z);
          if (px < pz) c.x = c.x - o.x0 < o.x1 - c.x ? o.x0 - r : o.x1 + r;
          else c.z = c.z - o.z0 < o.z1 - c.z ? o.z0 - r : o.z1 + r;
        }
      }
    }
    c.x = THREE.MathUtils.clamp(c.x, b.x0, b.x1);
    c.z = THREE.MathUtils.clamp(c.z, b.z0, b.z1);
    if (ix || iy) c.face = Math.atan2(c.vx, c.vz);
  }
}

export function animateCrew(dt, clock, crew, exterior) {
  for (const [who, c] of Object.entries(crew)) {
    if (who !== state.active) {
      c.vx *= 0.9;
      c.vy *= 0.9;
      c.vz *= 0.9;
    }
    const floating = c.area === 'exterior';
    const m = c.model.root;
    m.position.set(c.x, floating ? c.y - 1.15 : 0, floating ? 0 : c.z);
    m.rotation.y = turn(m.rotation.y, c.face, Math.min(1, dt * 10));
    m.rotation.z = floating ? -c.vx * 0.09 : 0;
    c.model.animate(dt, clock + (who === 'B' ? 2 : 0), Math.hypot(c.vx, c.vz), floating);
  }
  const eva = crew.A.area === 'exterior' ? crew.A : crew.B.area === 'exterior' ? crew.B : null;
  exterior.showTether(!!eva);
  if (eva) exterior.updateTether(eva.x, eva.y, clock);
}
