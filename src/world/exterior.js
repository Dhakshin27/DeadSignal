import * as THREE from 'three';
import { std, glow, add, box, cyl, cable, label, canvasTexture, panelTexture, sparks, rng, debrisMesh } from './common.js';
import { makeEarth, makeStars } from './space.js';

export function makeExterior() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000104);
  const earth = makeEarth(62, new THREE.Vector3(14, -71, -62)); scene.add(earth);
  scene.add(makeStars(2400));

  const skinTex = panelTexture('#c2c4bf', 101, 3); skinTex.repeat.set(5, 2);
  const skin = std(0xffffff, 0.55, 0.45, { map: skinTex });
  const dark = std(0x23272c, 0.55, 0.65), metal = std(0x8a9094, 0.35, 0.9), foil = std(0xb08a3c, 0.3, 1.0), black = std(0x030405, 1, 0);

  const hull = new THREE.Group(); scene.add(hull);
  const HZ = -3.4, HR = 2.6;
  cyl(hull, HR, 19, skin, 0, -0.2, HZ, 'x', 48);
  add(hull, new THREE.CylinderGeometry(1.4, HR, 2.2, 48), skin, 10.6, -0.2, HZ).rotation.z = -Math.PI / 2;
  add(hull, new THREE.CylinderGeometry(1.8, HR, 1.6, 48), foil, -10.3, -0.2, HZ).rotation.z = Math.PI / 2;
  for (const x of [-9.4, -3, 1.2, 7.4, 9.4]) add(hull, new THREE.TorusGeometry(HR + 0.03, 0.09, 8, 64), dark, x, -0.2, HZ).rotation.y = Math.PI / 2;
  for (const x of [-0.9, 0.7]) {                                     // portholes
    add(hull, new THREE.TorusGeometry(0.45, 0.09, 10, 32), dark, x, 0.5, HZ + 2.55);
    add(hull, new THREE.CircleGeometry(0.42, 32), glow(0x5a1a10, 1.4), x, 0.5, HZ + 2.54, false);
  }
  label(hull, 'KESTREL  OSV-7', 3.2, 0.42, -0.95, -0.75, HZ + 2.68, { color: '#1d262d', size: 56 });

  // Solar wings: one intact, one torn
  const cellTex = canvasTexture(256, 512, (g) => {
    g.fillStyle = '#0a1530'; g.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 6; x++) for (let y = 0; y < 16; y++) { g.fillStyle = (x + y) % 5 ? '#122450' : '#182d5e'; g.fillRect(x * 42 + 4, y * 32 + 3, 37, 27); }
  });
  const cells = std(0xffffff, 0.25, 0.7, { map: cellTex, side: THREE.DoubleSide });
  const wing = (x, y, h, rz) => {
    const g = new THREE.Group(); g.position.set(x, y, HZ); g.rotation.z = rz; hull.add(g);
    cyl(g, 0.09, 1.6, metal, 0, 0.6, 0);
    box(g, 2.0, h, 0.05, cells, 0, 1.4 + h / 2, 0);
    for (const s of [-1.02, 0, 1.02]) box(g, 0.05, h, 0.08, metal, s, 1.4 + h / 2, 0);
  };
  wing(-2.0, 2.1, 4.8, 0.06); wing(2.6, 2.1, 2.1, -0.28);

  // Airlock with a wedged piece of wreckage
  const lock = new THREE.Group(); lock.position.set(-6, -0.2, -0.85); hull.add(lock);
  cyl(lock, 1.25, 0.6, dark, 0, 0, -0.1, 'z', 32);
  add(lock, new THREE.TorusGeometry(1.12, 0.13, 12, 40), foil, 0, 0, 0.22);
  add(lock, new THREE.CircleGeometry(0.98, 36), black, 0, 0, 0.21, false);
  const leaf = cyl(lock, 0.95, 0.12, metal, -0.38, 0.05, 0.28, 'z', 32);
  add(lock, new THREE.TorusGeometry(0.35, 0.05, 8, 24), dark, -0.38, 0.05, 0.38);
  const jam = new THREE.Group(); jam.position.set(0.72, -0.28, 0.45); jam.rotation.z = 0.7; lock.add(jam);
  box(jam, 1.7, 0.22, 0.14, std(0x55504a, 0.5, 0.8), 0, 0, 0);
  box(jam, 0.5, 0.55, 0.08, foil, 0.55, 0.1, 0.04).rotation.z = 0.5;
  box(jam, 0.14, 0.9, 0.12, dark, -0.4, 0.15, -0.02).rotation.z = -0.3;
  label(hull, 'EVA AIRLOCK', 1.8, 0.26, -6, 1.45, HZ + 2.5, { color: '#2a1c05', bg: '#e0a43a', size: 52 });

  // Damaged external power coupling
  const pwr = new THREE.Group(); pwr.position.set(4.3, -0.15, -0.75); hull.add(pwr);
  box(pwr, 2.3, 1.7, 0.45, dark, 0, 0, -0.1, 0.06);
  box(pwr, 2.05, 1.45, 0.05, black, 0, 0, 0.13);
  const pwrLeds = [-0.65, 0, 0.65].map((x, i) => {
    box(pwr, 0.34, 0.26, 0.14, metal, x, 0.45, 0.2, 0.02);
    box(pwr, 0.34, 0.26, 0.14, metal, x, -0.45, 0.2, 0.02);
    const ledMat = glow([0xff5030, 0x2a2f33, 0x2a2f33][i], 2);
    cyl(pwr, 0.05, 0.1, ledMat, x, 0.65, 0.22, 'z');
    return ledMat;
  });
  const wire = (pts, c) => cable(pwr, pts, 0.038, std(c, 0.5, 0.2));
  wire([[-0.65, 0.33, 0.25], [-0.5, 0, 0.55], [0.0, -0.33, 0.25]], 0xb03426);
  wire([[0, 0.33, 0.25], [0.35, 0.05, 0.6], [0.8, 0.1, 0.9], [1.05, -0.35, 1.0]], 0x2a62b0);
  wire([[-0.65, -0.33, 0.25], [-1.1, -0.6, 0.7], [-0.9, -1.15, 0.55]], 0xc7a424);
  const cover = box(scene, 1.4, 1.0, 0.06, skin, 6.0, 1.35, -0.3, 0.02); cover.rotation.set(0.4, -0.5, 0.6);
  label(hull, 'EXT POWER', 1.3, 0.22, 4.3, 0.98, -0.62, { color: '#f0e6d0', bg: '#4a2018', size: 52 });

  // Antenna mast, bent
  cyl(hull, 0.07, 2.4, metal, 8.0, 3.1, HZ + 0.8).rotation.z = 0.25;
  const dish = add(hull, new THREE.SphereGeometry(0.9, 28, 12, 0, 6.283, 0, 0.8), std(0xc9ccc8, 0.5, 0.5, { side: THREE.DoubleSide }), 7.2, 4.6, HZ + 0.8);
  dish.rotation.set(2.2, 0, 0.7);
  for (let x = -8; x <= 8; x += 1.6) {                               // handrail
    cyl(hull, 0.03, 0.35, metal, x, -1.55, -1.25, 'z');
  }
  cyl(hull, 0.035, 16.4, foil, 0, -1.55, -1.08, 'x');

  // Impact scar
  const r = rng(303);
  for (let i = 0; i < 26; i++) {
    const m = debrisMesh(r, 0.07 + r() * 0.2, i % 3 ? dark : foil);
    m.position.set(2.4 + (r() - 0.5) * 1.8, 1.3 + (r() - 0.5) * 1.2, -1.35 + r() * 0.3); hull.add(m);
  }

  // Drifting wreckage (decorative)
  const junk = new THREE.Group(); scene.add(junk);
  for (let i = 0; i < 90; i++) {
    const m = debrisMesh(r, 0.03 + r() * r() * 0.22, i % 4 ? metal : foil);
    m.position.set(-14 + r() * 28, -5 + r() * 12, i % 5 ? -10 + r() * 6 : 1.8 + r() * 1.5);
    if (m.position.z > 0) { m.scale.setScalar(0.4); m.position.y = -4.2 + r() * 1.5; }
    junk.add(m);
  }
  // Moving hazards in the astronaut's plane
  const hazards = [
    { cx: -1.6, cy: 2.3, ax: 1.4, ay: 1.1, s: 0.55, size: 0.42 },
    { cx: 1.8, cy: -2.3, ax: 2.4, ay: 0.4, s: 0.4, size: 0.34 },
    { cx: 7.0, cy: 2.0, ax: 0.5, ay: 2.4, s: 0.5, size: 0.46 },
    { cx: -8.6, cy: 3.0, ax: 1.0, ay: 1.3, s: 0.45, size: 0.36 },
  ].map((h, i) => {
    const m = debrisMesh(rng(500 + i), h.size, std(0x6d665e, 0.55, 0.75, { emissive: 0x1a0c04 }));
    scene.add(m); return { ...h, mesh: m, ph: i * 1.9 };
  });

  // Decryptor card, tumbling out of tether range until Chapter 2
  const card = new THREE.Group(); card.position.set(10.4, 4.3, 0); scene.add(card);
  box(card, 0.42, 0.28, 0.04, glow(0xb79cff, 2.6), 0, 0, 0, 0.012);
  const halo = add(card, new THREE.TorusGeometry(0.4, 0.008, 6, 40), glow(0xb79cff, 1.5), 0, 0, 0, false);

  // Safety tether
  const TETHER = { x: -6, y: 0.55, max: 13.6 };
  const tGeo = new THREE.BufferGeometry(); tGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(41 * 3), 3));
  const tether = new THREE.Line(tGeo, new THREE.LineBasicMaterial({ color: 0xd8b060 })); tether.frustumCulled = false; scene.add(tether);

  const sun = new THREE.DirectionalLight(0xfff1df, 2.3); sun.position.set(-8, 10, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -8 }); sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x1a2436, 0x2f6bb8, 0.75));
  const fill = new THREE.DirectionalLight(0x4d8fe0, 0.6); fill.position.set(4, -8, 4); scene.add(fill);
  const spk = sparks(scene, 4.3, -0.15, -0.2, 0xaee4ff);

  return {
    id: 'exterior', scene, earth, hazards, tether: TETHER, sparks: [spk], leaf,
    bounds: { x0: -10.5, x1: 11, y0: -3.4, y1: 5.2 },
    updateTether(px, py, t) {
      const a = tGeo.attributes.position, d = Math.hypot(px - TETHER.x, py - TETHER.y);
      const slack = Math.max(0, TETHER.max - d) * 0.09;
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, w = Math.sin(u * Math.PI);
        a.setXYZ(i, TETHER.x + (px - TETHER.x) * u, TETHER.y + (py - TETHER.y) * u - w * slack + Math.sin(u * 9 + t) * w * 0.07, 0.15 - 0.25 * w);
      }
      a.needsUpdate = true;
    },
    showTether(v) { tether.visible = v; },
    extendTether() { TETHER.max = 18.5; },
    setTetherLength(len) { TETHER.max = len; },
    repairPower() { spk.enabled = false; pwrLeds.forEach((m) => m.emissive.set(0x49d18a)); },
    takeCard() { card.visible = false; halo.visible = false; },
    clearJam() { jam.visible = false; },
    update(dt, t) {
      earth.userData.update(t); spk.update(dt);
      for (const m of junk.children) { m.rotation.x += m.userData.spin.x * dt * 0.6; m.rotation.y += m.userData.spin.y * dt * 0.6; }
      for (const h of hazards) {
        h.mesh.position.set(h.cx + Math.sin(t * h.s + h.ph) * h.ax, h.cy + Math.cos(t * h.s * 0.8 + h.ph) * h.ay, 0);
        h.mesh.rotation.x += h.mesh.userData.spin.x * dt * 2; h.mesh.rotation.z += h.mesh.userData.spin.z * dt * 2;
      }
      card.rotation.y = t * 1.1; card.rotation.z = Math.sin(t * 0.6) * 0.4;
      card.position.y = 4.3 + Math.sin(t * 0.5) * 0.25; halo.rotation.x = t;
    },
  };
}
