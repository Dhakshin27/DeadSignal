import * as THREE from 'three';
import { std, glow, add, box, cyl, cable, label, canvasTexture, sparks, rng } from './common.js';
import { shell, hatch } from './interior.js';

export function makeEngineering() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020304);
  const room = shell(scene, 41, '#8f9593');
  const { dark, metal } = room;
  const off = std(0xaeb2ad, 0.65, 0.25), amber = std(0xb7791f, 0.6, 0.3);

  const cockpitDoor = hatch(scene, -5.95, room, 0x4a5d68);
  cockpitDoor.lamp.emissive.set(0x49d18a);
  label(scene, '‹ COCKPIT', 1.5, 0.22, -5.95, 3.35, -2.82);

  // Cooling loop: the pipes Chapter 3 will diagnose
  const pipeMat = std(0x6f8690, 0.35, 0.85), pipes = new THREE.Group(); scene.add(pipes);
  const run = (pts) => cable(pipes, pts, 0.11, pipeMat);
  run([[-4.4, 4.1, -2.65], [-4.4, 2.5, -2.65], [-3.9, 2.05, -2.65], [-1.6, 2.05, -2.65]]);
  run([[-1.6, 2.05, -2.65], [-1.1, 1.6, -2.65], [-1.1, 0.0, -2.65]]);
  run([[-4.4, 0, -2.6], [-4.4, 1.0, -2.6], [-3.9, 1.35, -2.6], [-2.2, 1.35, -2.6], [-1.85, 0.9, -2.6], [-1.85, 0, -2.6]]);
  for (const [x, y] of [[-3.3, 2.05], [-2.2, 2.05], [-3.0, 1.35]]) {
    cyl(scene, 0.15, 0.14, metal, x, y, -2.64, 'x');
    add(scene, new THREE.TorusGeometry(0.16, 0.025, 8, 20), std(0x8c2a1f, 0.5, 0.4), x, y, -2.42);
    cyl(scene, 0.03, 0.2, metal, x, y, -2.52, 'z');
  }
  label(scene, 'COOLANT LOOP B', 1.3, 0.18, -2.8, 2.45, -2.82, { color: '#d8dde0' });

  // Damaged distribution panel
  const panel = new THREE.Group(); panel.position.set(0.15, 0, -2.85); scene.add(panel);
  box(panel, 1.7, 1.9, 0.22, dark, 0, 1.65, 0, 0.04);
  const r = rng(77);
  for (let i = 0; i < 10; i++) box(panel, 0.12, 0.26, 0.1, std(i % 3 ? 0x3c4247 : 0x8c6a1f, 0.6, 0.4), -0.6 + (i % 5) * 0.3, 2.1 - Math.floor(i / 5) * 0.45, 0.14);
  const colors = [0x8c2a1f, 0x1f4a7a, 0xa88a1c, 0x171a1d, 0x2c6a48];
  for (let i = 0; i < 9; i++) {
    const x = -0.6 + r() * 1.2;
    cable(panel, [[x, 1.4 - r() * 0.2, 0.14], [x + r() * 0.5 - 0.25, 0.9, 0.35 + r() * 0.2], [x + r() * 0.9 - 0.45, 0.35 + r() * 0.5, 0.15]], 0.022, std(colors[i % 5], 0.55, 0.2));
  }
  const loose = box(scene, 1.6, 0.95, 0.06, off, 1.35, 0.5, -2.35, 0.02); loose.rotation.set(-0.35, 0.25, 0.3);

  // Locked compartment and keypad
  const locked = hatch(scene, 3.5, room, 0xb7791f);
  label(scene, 'SPARES · LOCKED', 1.6, 0.22, 3.5, 3.35, -2.82, { color: '#ffd28a' });
  const GLYPHS = '⟟⌰⍜⎅⏃⌇⊑⋔⍀⎎';
  const keyTex = canvasTexture(256, 320, () => {});
  box(scene, 0.62, 0.8, 0.12, dark, 4.95, 1.45, -2.93, 0.03);
  add(scene, new THREE.PlaneGeometry(0.52, 0.68), new THREE.MeshStandardMaterial({ color: 0x040506, emissive: 0xffffff, emissiveMap: keyTex }), 4.95, 1.45, -2.86, false);

  // Maintenance compartment (holds Thermal Vision in Chapter 3)
  const maint = new THREE.Group(); maint.position.set(-0.0, 0, 0); scene.add(maint);
  box(maint, 1.0, 0.75, 0.3, off, -2.95, 0.45, -2.85, 0.04);
  box(maint, 0.8, 0.55, 0.03, std(0x8a8f8c, 0.5, 0.5), -2.95, 0.45, -2.69, 0.01);
  label(maint, 'MAINT 04', 0.6, 0.13, -2.95, 0.6, -2.668, { color: '#141a1f', size: 56 });

  // Tool rack
  box(scene, 1.0, 1.2, 0.08, dark, 6.3, 1.8, -2.95);
  for (let i = 0; i < 5; i++) {
    cyl(scene, 0.035, 0.45 + (i % 3) * 0.12, metal, 5.98 + i * 0.16, 1.8, -2.86);
    add(scene, new THREE.TorusGeometry(0.06, 0.022, 6, 12, 4.5), metal, 5.98 + i * 0.16, 2.12 + (i % 3) * 0.06, -2.86);
  }
  for (const [x, z, s] of [[-6.6, -1.9, 0.8], [-6.0, -2.3, 0.55], [6.6, -1.6, 0.7]]) {
    box(scene, s, s, s, std(0x555c52, 0.7, 0.3), x, s / 2, z, 0.05).rotation.y = x * 0.3;
    box(scene, s * 1.02, s * 0.1, s * 1.02, amber, x, s * 0.7, z).rotation.y = x * 0.3;
  }

  // Central reactor / coolant manifold island for top-down 2.5D navigation
  box(scene, 2.8, 0.9, 1.3, dark, 0, 0.45, 1.35, 0.06);
  box(scene, 2.9, 0.1, 1.4, metal, 0, 0.92, 1.35, 0.03);
  for (const x of [-0.85, 0, 0.85]) cyl(scene, 0.24, 0.45, glow(x === 0 ? 0xff7030 : 0x3b6e80, x === 0 ? 1.5 : 0.7), x, 1.15, 1.35);
  box(scene, 1.1, 0.75, 0.85, off, -4.6, 0.38, 2.8, 0.05);
  box(scene, 1.1, 0.75, 0.85, off, 4.6, 0.38, 2.8, 0.05);

  const hemi = new THREE.HemisphereLight(0x93a2ad, 0x1c140e, 0.55); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xcdd9e4, 0.8); key.position.set(2, 5, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -3 }); key.shadow.bias = -0.0005;
  scene.add(key);
  const warm = [-3, 2.4].map((x, i) => {
    const lens = glow(i ? 0xffa030 : 0xff3a22, 2.5);
    box(scene, 0.5, 0.08, 0.1, lens, x, 3.5, -2.6);
    const l = new THREE.PointLight(i ? 0xffa030 : 0xff3a22, 12, 8, 1.6); l.position.set(x, 3.2, -1.7); scene.add(l);
    return { l, lens };
  });
  const spk = sparks(scene, 0.45, 1.3, -2.45, 0x9fd8ff);

  let redraw = 0;
  return {
    id: 'engineering', scene, cockpitDoor, locked, sparks: [spk],
    bounds: { x0: -6.7, x1: 6.7, z0: -1.8, z1: 3.55 },
    repairPanel() { spk.enabled = false; },
    obstacles: [
      { x0: -7.0, x1: -5.6, z0: -2.6, z1: -1.4 },
      { x0: 6.1, x1: 7.0, z0: -2.1, z1: -1.1 },
      { x0: -1.5, x1: 1.5, z0: 0.65, z1: 2.05 },
      { x0: -5.2, x1: -4.0, z0: 2.35, z1: 3.25 },
      { x0: 4.0, x1: 5.2, z0: 2.35, z1: 3.25 },
    ],
    update(dt, t) {
      room.update(dt, t); cockpitDoor.update(dt); locked.update(dt); spk.update(dt);
      warm.forEach((w, i) => {
        const p = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 2);
        w.l.intensity = 12 * p; w.lens.emissiveIntensity = 2.5 * p;
      });
      if ((redraw -= dt) <= 0) {
        redraw = 0.5;
        keyTex.userData.redraw((g, w, h) => {
          const q = rng(Math.floor(t * 2) + 3);
          g.fillStyle = '#0a0503'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#ffab45'; g.font = '34px monospace'; g.textAlign = 'center';
          g.fillText('ENCRYPTED', w / 2, 44);
          for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) g.fillText(GLYPHS[Math.floor(q() * GLYPHS.length)], 56 + x * 72, 100 + y * 46);
          g.strokeStyle = '#6a4a22';
          for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) g.strokeRect(34 + x * 66, 176 + y * 44, 56, 36);
        });
      }
    },
  };
}
