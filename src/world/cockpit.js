import * as THREE from 'three';
import { std, glow, add, box, cyl, cable, label, canvasTexture, sparks, rng } from './common.js';
import { shell, hatch } from './interior.js';
import { makeEarth, makeStars } from './space.js';
import { state } from '../core/state.js';

export function makeCockpit() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010206);
  const win = { w: 4.6, y0: 1.5, y1: 3.45 };
  const room = shell(scene, 11, '#b9bcb6', win);
  const { dark, metal } = room;
  const off = std(0xc4c6c0, 0.65, 0.2), amber = std(0xb7791f, 0.6, 0.3), red = std(0x8c2a1f, 0.6, 0.3);

  const earth = makeEarth(46, new THREE.Vector3(9, -44, -82)); scene.add(earth);
  scene.add(makeStars());

  // Window frame and mullions
  for (const [w, h, x, y] of [[4.85, 0.16, 0, win.y0], [4.85, 0.16, 0, win.y1], [0.16, 2.0, -2.34, 2.47], [0.16, 2.0, 2.34, 2.47]])
    box(scene, w, h, 0.42, dark, x, y, -3.0, 0.03);
  for (const x of [-0.82, 0.82]) box(scene, 0.07, 1.95, 0.2, dark, x, 2.47, -3.12);
  const glass = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTexture(1024, 440, (g) => {
    const r = rng(5); g.strokeStyle = 'rgba(210,230,245,.45)';
    const cx = 790, cy = 120;
    for (let i = 0; i < 11; i++) {
      g.lineWidth = 0.7 + r() * 1.3; g.beginPath(); let x = cx, y = cy, a = (i / 11) * 6.28 + r() * 0.4; g.moveTo(x, y);
      for (let s = 0; s < 4; s++) { a += r() * 0.7 - 0.35; x += Math.cos(a) * (14 + r() * 30); y += Math.sin(a) * (14 + r() * 30); g.lineTo(x, y); }
      g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.stroke();
  }) });
  const crack = add(scene, new THREE.PlaneGeometry(4.6, 1.95), glass, 0, 2.47, -3.05, false);

  // Main control console with live displays
  const screens = [];
  const screen = (w, h, x, y, z, tilt, title) => {
    const tex = canvasTexture(320, Math.round((320 * h) / w), () => {});
    const m = add(scene, new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: 0x050708, emissive: 0xffffff, emissiveMap: tex, roughness: 0.25 }), x, y, z, false);
    m.rotation.x = tilt;
    screens.push({ tex, title, seed: screens.length + 1, mat: m.material });
  };
  box(scene, 4.3, 0.72, 0.7, off, 0, 0.36, -2.55, 0.08);
  const deck = box(scene, 4.3, 0.16, 0.95, dark, 0, 0.9, -2.45, 0.05); deck.rotation.x = 0.3;
  [-1.45, 0, 1.45].forEach((x, i) => screen(1.15, 0.5, x, 0.999, -2.415, -Math.PI / 2 + 0.3, ['ATTITUDE', 'POWER BUS', 'LIFE SUPPORT'][i]));
  const r = rng(23), buttons = [];
  for (let i = 0; i < 40; i++) {
    const m = glow([0xff5a3c, 0xffb14a, 0x3a4a55, 0x3a4a55][i % 4], 1.4);
    const x = -2.02 + (i % 20) * 0.21, row = Math.floor(i / 20);
    box(scene, 0.07, 0.03, 0.05, m, x, 0.71 - row * 0.1, -2.17);
    buttons.push({ m, ph: r() * 9 });
  }
  for (const x of [-1.2, 1.2]) {                                   // crew seats
    box(scene, 0.7, 0.14, 0.6, dark, x, 0.5, -1.65, 0.06);
    box(scene, 0.62, 0.8, 0.14, dark, x, 0.93, -1.33, 0.07).rotation.x = 0.12;
    cyl(scene, 0.09, 0.45, metal, x, 0.22, -1.65);
  }

  // Central navigation table & aft storage crates (gives top-down 2.5D room depth)
  box(scene, 2.2, 0.78, 1.1, dark, 0, 0.39, 1.35, 0.06);
  box(scene, 2.32, 0.08, 1.22, off, 0, 0.81, 1.35, 0.03);
  box(scene, 1.8, 0.02, 0.82, glow(0x164254, 1.1), 0, 0.86, 1.35);
  for (const x of [-5.8, 5.8]) {
    box(scene, 0.95, 0.7, 0.8, std(0x555c52, 0.7, 0.3), x, 0.35, 3.2, 0.05);
    box(scene, 0.97, 0.1, 0.82, amber, x, 0.55, 3.2);
  }

  // Airlock hatch (left), tether winch (left wall), and engineering hatch (right)
  const airlock = hatch(scene, -5.75, room, 0xb7791f);
  label(scene, 'AIRLOCK · EVA', 1.5, 0.22, -5.75, 3.35, -2.82, { color: '#ffd28a' });
  const winch = new THREE.Group(); winch.position.set(-7.05, 0, -1.1); scene.add(winch);
  box(winch, 0.36, 1.35, 0.72, off, 0, 0.68, 0, 0.04);
  cyl(winch, 0.22, 0.42, std(0xd8b060, 0.55, 0.35), 0.12, 0.85, 0, 'z');
  cyl(winch, 0.26, 0.06, dark, 0.12, 0.85, 0.22, 'z');
  cyl(winch, 0.26, 0.06, dark, 0.12, 0.85, -0.22, 'z');
  const winchLamp = glow(0xffaa30, 2.2);
  box(winch, 0.08, 0.12, 0.24, winchLamp, 0.19, 1.24, 0);
  label(winch, 'TETHER WINCH', 0.64, 0.14, 0.195, 1.08, 0, { color: '#ffd28a', size: 42 }).rotation.y = Math.PI / 2;
  const engDoor = hatch(scene, 5.95, room, 0x4a5d68);
  engDoor.lamp.emissive.set(0x49d18a);
  label(scene, 'ENGINEERING ›', 1.5, 0.22, 5.95, 3.35, -2.82);

  // Oxygen storage
  const oxy = new THREE.Group(); oxy.position.set(-3.55, 0, -2.85); scene.add(oxy);
  box(oxy, 1.3, 1.9, 0.3, off, 0, 1.15, -0.02, 0.05);
  box(oxy, 1.08, 1.6, 0.06, std(0x0a0d10, 1, 0), 0, 1.15, 0.14);
  const tanks = [-0.27, 0.27].map((x, i) => {
    const t = new THREE.Group(); t.position.set(x, 1.1, 0.26); oxy.add(t);
    add(t, new THREE.CapsuleGeometry(0.17, 0.82, 6, 16), std(i ? 0x8f9498 : 0xdfe3e2, 0.35, 0.75));
    cyl(t, 0.175, 0.09, i ? red : std(0x2f8f6a, 0.5, 0.3), 0, 0.22, 0);
    cyl(t, 0.06, 0.14, metal, 0, 0.64, 0);
    return t;
  });
  const oxyDoor = new THREE.Group(); oxyDoor.position.set(-0.56, 1.15, 0.43); oxy.add(oxyDoor);
  box(oxyDoor, 1.12, 1.64, 0.07, off, 0.56, 0, 0, 0.02);
  label(oxyDoor, 'O₂ RESERVE', 0.95, 0.24, 0.56, 0.45, 0.045, { color: '#152028', size: 50 });
  box(oxyDoor, 0.08, 0.36, 0.05, amber, 0.98, -0.1, 0.06);

  // Emergency drawer cabinet
  const cab = new THREE.Group(); cab.position.set(3.2, 0, -2.65); scene.add(cab);
  box(cab, 1.2, 1.35, 0.6, off, 0, 0.68, 0, 0.05);
  box(cab, 1.0, 0.3, 0.02, dark, 0, 0.4, 0.31);
  const drawer = new THREE.Group(); drawer.position.set(0, 0.98, 0); cab.add(drawer);
  box(drawer, 1.04, 0.32, 0.07, red, 0, 0, 0.32, 0.02);
  box(drawer, 0.96, 0.05, 0.55, dark, 0, -0.13, 0.04);
  box(drawer, 0.34, 0.05, 0.05, metal, 0, 0.06, 0.38);
  label(drawer, 'EMERGENCY', 0.7, 0.13, 0, -0.07, 0.362, { color: '#ffe9e2', size: 56 });
  const card = box(drawer, 0.22, 0.03, 0.15, glow(0x6fe3ff, 2.4), 0.05, -0.085, 0.16, 0.008);

  // Communication console
  const com = new THREE.Group(); com.position.set(4.55, 0, -2.7); scene.add(com);
  box(com, 1.0, 1.05, 0.5, dark, 0, 0.52, 0, 0.06);
  box(com, 1.0, 0.75, 0.14, off, 0, 1.55, -0.18, 0.05);
  screen(0.82, 0.55, 4.55, 1.56, -2.8, 0, 'COMMS');
  for (let i = 0; i < 3; i++) cyl(com, 0.07, 0.05, metal, -0.28 + i * 0.28, 1.08, 0.12);
  cable(scene, [[4.9, 1.9, -2.8], [5.0, 2.5, -2.55], [4.6, 3.0, -2.8], [4.75, 4.1, -2.8]], 0.025, std(0x14171a, 0.6, 0.2));

  // Lights
  const hemi = new THREE.HemisphereLight(0x8fa9c8, 0x1a1410, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0x9fc4ff, 1.5); sun.position.set(-2, 5, 4);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -3 }); sun.shadow.bias = -0.0005;
  scene.add(sun);
  const earthshine = new THREE.PointLight(0x5c9dff, 9, 7, 1.8); earthshine.position.set(0, 2.6, -2.2); scene.add(earthshine);
  const alarms = [-4.6, 3.9].map((x) => {
    box(scene, 0.5, 0.1, 0.16, dark, x, 3.55, -2.75);
    const lens = glow(0xff2a1a, 3);
    box(scene, 0.4, 0.07, 0.1, lens, x, 3.5, -2.7);
    const l = new THREE.PointLight(0xff3020, 0, 9, 1.6); l.position.set(x, 3.3, -1.6); scene.add(l);
    return { l, lens };
  });
  const spk = sparks(scene, 4.75, 3.35, -2.6);
  const spk2 = sparks(scene, -1.9, 1.05, -2.1);

  // Debris streak used by the opening cinematic
  const streak = add(scene, new THREE.DodecahedronGeometry(0.35, 0), std(0x9a928a, 0.5, 0.7, { emissive: 0x5a2a10 }), 0, 0, -20, false);
  streak.visible = false;

  let damaged = false, drawerT = 0, drawerTarget = 0, oxyT = 0, oxyTarget = 0, redraw = 0;
  function screenFault(title) {
    if (!damaged) return false;
    const f = state.flags;
    if (title === 'POWER BUS') return !f.externalWiringRepaired;
    if (title === 'LIFE SUPPORT') return !(f.thermalRegulatorRepaired && f.airlockObstructionCleared);
    if (title === 'ATTITUDE') return !f.panelRepaired;
    if (title === 'COMMS') return !f.communicationRestored;
    return true;
  }

  function paint(s, t) {
    s.tex.userData.redraw((g, w, h) => {
      const r = rng(Math.floor(t * 3) * 7 + s.seed);
      const bad = screenFault(s.title);
      g.fillStyle = '#02070a'; g.fillRect(0, 0, w, h);
      g.fillStyle = bad ? '#ff7a55' : '#7fd8ff';
      g.font = '600 22px "Barlow Condensed", sans-serif'; g.fillText(s.title, 12, 26);
      g.fillRect(12, 34, w - 24, 2);
      if (!bad) {
        g.strokeStyle = '#7fd8ff'; g.beginPath();
        for (let x = 0; x < w - 24; x += 4) g.lineTo(12 + x, h * 0.65 + Math.sin(x * 0.06 + t * 2 + s.seed) * h * 0.13);
        g.stroke(); g.fillText(s.title === 'COMMS' && state.flags.communicationRestored ? 'EARTH LINK' : 'NOMINAL', 12, h - 12);
      } else if (r() < 0.85) {
        g.font = '700 30px "Barlow Condensed", "Arial Narrow", sans-serif';
        g.fillText(s.title === 'COMMS' ? 'NO CARRIER' : s.title === 'POWER BUS' ? 'NO INPUT' : 'FAULT', 12, h * 0.66);
        for (let i = 0; i < 6; i++) { g.globalAlpha = r() * 0.7; g.fillRect(r() * w, 40 + r() * (h - 44), r() * 80, 2); }
        g.globalAlpha = 1;
      }
    });
    s.mat.emissiveIntensity = screenFault(s.title) ? (Math.random() < 0.06 ? 0.15 : 0.9) : 1.1;
  }

  return {
    id: 'cockpit', scene, earth, streak, airlock, engDoor, sparks: [spk, spk2],
    bounds: { x0: -6.7, x1: 6.7, z0: -1.6, z1: 3.55 },
    obstacles: [
      { x0: -1.65, x1: -0.75, z0: -2.05, z1: -1.2 },
      { x0: 0.75, x1: 1.65, z0: -2.05, z1: -1.2 },
      { x0: -1.2, x1: 1.2, z0: 0.7, z1: 2.0 },
      { x0: -6.35, x1: -5.25, z0: 2.75, z1: 3.65 },
      { x0: 5.25, x1: 6.35, z0: 2.75, z1: 3.65 },
    ],
    setDamaged(v) { damaged = v; crack.visible = v; spk.enabled = spk2.enabled = v; redraw = 0; },
    setTetherExtended(v) { winchLamp.emissive.set(v ? 0x49d18a : 0xffaa30); },
    openDrawer() { drawerTarget = 1; },
    takeCard() { card.visible = false; },
    openOxygen() { oxyTarget = 1; },
    takeTanks() { tanks.forEach((t) => { t.visible = false; }); },
    update(dt, t) {
      room.update(dt, t); earth.userData.update(t); airlock.update(dt); engDoor.update(dt);
      spk.update(dt); spk2.update(dt);
      drawerT += (drawerTarget - drawerT) * Math.min(1, dt * 5); drawer.position.z = drawerT * 0.48;
      oxyT += (oxyTarget - oxyT) * Math.min(1, dt * 4); oxyDoor.rotation.y = -oxyT * 2.0;
      if (card.visible) card.material.emissiveIntensity = 2 + Math.sin(t * 4);
      if ((redraw -= dt) <= 0) { redraw = 0.18; screens.forEach((s) => paint(s, t)); }
      const pulse = damaged ? 0.55 + 0.45 * Math.sin(t * 2.6) : 0;
      alarms.forEach((a) => { a.l.intensity = 1.5 + pulse * 7; a.l.visible = damaged; a.lens.emissiveIntensity = damaged ? 0.5 + pulse * 3 : 0.1; });
      for (const b of buttons) b.m.emissiveIntensity = damaged ? (Math.sin(t * 3 + b.ph) > 0.4 ? 1.8 : 0.1) : 1.2;
      hemi.intensity = damaged ? 0.22 : 0.95; sun.intensity = damaged ? 0.4 : 1.8;
      scene.environmentIntensity = damaged ? 0.09 : 0.2;
    },
  };
}
