// Shared shell for the two pressurised rooms.
import * as THREE from 'three';
import { std, box, cyl, cable, panelTexture, rng, debrisMesh, glow } from './common.js';

export function shell(scene, seed, tint, win) {
  const wallTex = panelTexture(tint, seed, 3); wallTex.repeat.set(2, 1);
  const floorTex = panelTexture('#3a3f44', seed + 9, 4); floorTex.repeat.set(6, 3);
  const wall = std(0xffffff, 0.75, 0.25, { map: wallTex });
  const floor = std(0xffffff, 0.55, 0.55, { map: floorTex });
  const dark = std(0x23272c, 0.6, 0.55), metal = std(0x747b80, 0.38, 0.85);

  box(scene, 15, 0.3, 7.6, floor, 0, -0.15, 0.6);
  const slab = (x0, x1, y0, y1) => box(scene, x1 - x0, y1 - y0, 0.3, wall, (x0 + x1) / 2, (y0 + y1) / 2, -3.15);
  if (win) {
    slab(-7.4, -win.w / 2, 0, 4.2); slab(win.w / 2, 7.4, 0, 4.2);
    slab(-win.w / 2, win.w / 2, 0, win.y0); slab(-win.w / 2, win.w / 2, win.y1, 4.2);
  } else slab(-7.4, 7.4, 0, 4.2);
  for (const s of [-1, 1]) {
    box(scene, 0.3, 4.2, 7.6, wall, s * 7.4, 2.1, 0.6);
    box(scene, 0.34, 0.08, 7.6, dark, s * 7.4, 4.22, 0.6);
  }
  // Low cutaway front wall so the room reads as a 4-walled compartment from top-down without blocking the camera.
  box(scene, 15.1, 0.62, 0.3, wall, 0, 0.31, 4.25);
  box(scene, 15.1, 0.08, 0.34, dark, 0, 0.65, 4.25);
  box(scene, 15, 0.25, 0.6, dark, 0, 4.2, -2.9);
  for (let x = -6.9; x <= 7; x += 2.3) {                        // ribs
    if (!win || Math.abs(x) > win.w / 2 + 0.2) box(scene, 0.14, 4.2, 0.18, dark, x, 2.1, -2.95);
    box(scene, 0.14, 0.14, 0.7, dark, x, 4.02, -2.85);
  }
  for (const [y, z, r] of [[3.86, -2.75, 0.07], [3.66, -2.82, 0.045]]) cyl(scene, r, 14.6, metal, 0, y, z, 'x');
  box(scene, 14.6, 0.05, 0.06, glow(0x1b2a33, 1), 0, 0.03, -2.95);
  box(scene, 14.4, 0.03, 0.06, glow(0x1b2a33, 0.8), 0, 0.015, 4.06);

  const r = rng(seed + 3);
  for (let i = 0; i < 9; i++) {                                 // loose wiring from the ceiling
    const x = -6.5 + r() * 13, z = -2.7 + r() * 0.6;
    if (win && Math.abs(x) < win.w / 2) continue;
    cable(scene, [[x, 4.1, z], [x + r() * 0.5 - 0.25, 3.5 - r() * 0.5, z + 0.25], [x + r() - 0.5, 3.1 - r() * 0.4, z + 0.1]],
      0.018, std([0x151515, 0x6b2c20, 0x1f3550][i % 3], 0.6, 0.2));
  }

  const floaters = new THREE.Group(); scene.add(floaters);
  const chip = std(0x8a9095, 0.4, 0.8);
  for (let i = 0; i < 46; i++) {
    const m = debrisMesh(r, 0.012 + r() * r() * 0.07, chip);
    m.position.set(-7 + r() * 14, 0.5 + r() * 3.2, -2.6 + r() * 4);
    m.userData.base = m.position.clone(); m.userData.ph = r() * 6;
    floaters.add(m);
  }
  const n = 320, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([-7 + r() * 14, r() * 3.8, -2.8 + r() * 5], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.016, color: 0xaab4bc, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  return {
    wall, dark, metal,
    update(dt, t) {
      for (const m of floaters.children) {
        m.position.y = m.userData.base.y + Math.sin(t * 0.35 + m.userData.ph) * 0.18;
        m.position.x = m.userData.base.x + Math.sin(t * 0.17 + m.userData.ph * 2) * 0.12;
        m.rotation.x += m.userData.spin.x * dt; m.rotation.y += m.userData.spin.y * dt;
      }
      dust.position.y = Math.sin(t * 0.12) * 0.08;
      dust.position.x = Math.sin(t * 0.07) * 0.15;
    },
  };
}

// Sliding two-leaf hatch set into the back wall.
export function hatch(scene, x, mats, accent) {
  const g = new THREE.Group(); g.position.set(x, 0, -2.95); scene.add(g);
  box(g, 1.7, 2.9, 0.12, std(0x07090b, 1, 0), 0, 1.45, 0);
  for (const s of [-1, 1]) box(g, 0.22, 3.1, 0.34, mats.dark, s * 0.95, 1.55, 0.06, 0.04);
  box(g, 2.12, 0.24, 0.34, mats.dark, 0, 3.0, 0.06, 0.04);
  const leaves = [-1, 1].map((s) => {
    const l = box(g, 0.84, 2.82, 0.12, std(0x9aa0a2, 0.5, 0.6), s * 0.42, 1.42, 0.12, 0.03);
    box(l, 0.5, 0.06, 0.02, mats.dark, 0, 0.3, 0.07); box(l, 0.5, 0.06, 0.02, mats.dark, 0, -0.6, 0.07);
    box(l, 0.06, 2.7, 0.02, std(accent, 0.6, 0.2), -s * 0.34, 0, 0.065);
    return l;
  });
  const lamp = glow(0xff4030, 2.2);
  box(g, 0.5, 0.07, 0.05, lamp, 0, 3.02, 0.25);
  let open = 0, target = 0;
  return {
    lamp,
    setOpen(v) { target = v ? 1 : 0; },
    update(dt) {
      open += (target - open) * Math.min(1, dt * 6);
      leaves[0].position.x = -0.42 - open * 0.62; leaves[1].position.x = 0.42 + open * 0.62;
      leaves.forEach((l) => { l.scale.x = 1 - open * 0.75; });
    },
  };
}
