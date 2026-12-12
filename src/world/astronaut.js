import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { std, glow, add, canvasTexture } from './common.js';

const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);

export function makeAstronaut({ name, color, id }) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const suit = std(0xd4d6d2, 0.78, 0.05), dark = std(0x33383d, 0.6, 0.4), trim = std(color, 0.55, 0.15);
  const rbox = (p, w, h, d, m, x, y, z, r = 0.08) => add(p, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);

  rbox(body, 0.58, 0.62, 0.38, suit, 0, 1.24, 0, 0.15);                  // torso
  rbox(body, 0.46, 0.22, 0.32, suit, 0, 0.90, 0, 0.09);                  // hips
  rbox(body, 0.50, 0.07, 0.35, dark, 0, 0.99, 0, 0.02);                  // belt
  rbox(body, 0.30, 0.19, 0.1, dark, 0, 1.22, 0.21, 0.02);                // chest unit
  [0x6fe3ff, 0xffb14a, color].forEach((c, i) => add(body, new THREE.SphereGeometry(0.018, 8, 8), glow(c, 2), -0.08 + i * 0.08, 1.25, 0.265, false));
  rbox(body, 0.52, 0.66, 0.24, suit, 0, 1.30, -0.30, 0.08);              // life-support pack
  rbox(body, 0.40, 0.08, 0.05, trim, 0, 1.52, -0.43, 0.015);
  add(body, new THREE.TorusGeometry(0.2, 0.045, 10, 24), dark, 0, 1.55, 0).rotation.x = Math.PI / 2;

  const head = new THREE.Group(); head.position.set(0, 1.78, 0); body.add(head);
  add(head, new THREE.SphereGeometry(0.245, 32, 24), suit);
  add(head, new THREE.SphereGeometry(0.256, 32, 20, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.42),
    std(0x0b1118, 0.06, 1.0, { envMapIntensity: 2.4 }), 0, 0, 0, false);  // visor faces +z
  add(head, new THREE.TorusGeometry(0.247, 0.02, 8, 40, Math.PI), trim, 0, 0, -0.02).rotation.set(0, Math.PI / 2, 0);
  for (const s of [-1, 1]) add(head, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), glow(0xdfefff, 1.4), s * 0.235, 0.08, 0.05, false).rotation.z = Math.PI / 2;

  const tag = canvasTexture(256, 80, (g) => {
    g.fillStyle = '#20252a'; g.fillRect(0, 0, 256, 80);
    g.fillStyle = color; g.fillRect(0, 0, 18, 80);
    g.fillStyle = '#e8edf0'; g.font = '600 46px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.textBaseline = 'middle'; g.fillText(`${id}  ${name}`, 34, 42);
  });
  add(body, new THREE.PlaneGeometry(0.34, 0.106), new THREE.MeshStandardMaterial({ map: tag, roughness: 0.8 }), 0, 1.42, 0.192, false);

  const limb = (x, y, upperR, upperL, lowerR, lowerL, isArm) => {
    const top = new THREE.Group(); top.position.set(x, y, 0); body.add(top);
    add(top, capsule(upperR, upperL), suit, 0, -upperL / 2 - 0.03, 0);
    add(top, new THREE.CylinderGeometry(upperR * 1.08, upperR * 1.08, 0.07, 16), trim, 0, -upperL * 0.45, 0);
    const mid = new THREE.Group(); mid.position.y = -upperL - 0.07; top.add(mid);
    add(mid, new THREE.SphereGeometry(upperR * 0.95, 12, 10), dark);
    add(mid, capsule(lowerR, lowerL), suit, 0, -lowerL / 2 - 0.04, 0);
    if (isArm) add(mid, new THREE.SphereGeometry(0.082, 12, 10), dark, 0, -lowerL - 0.14, 0).scale.set(1, 1.2, 0.85);
    else rbox(mid, 0.19, 0.14, 0.31, dark, 0, -lowerL - 0.13, 0.05, 0.05);
    return { top, mid };
  };
  const armL = limb(0.37, 1.46, 0.095, 0.24, 0.085, 0.22, true);
  const armR = limb(-0.37, 1.46, 0.095, 0.24, 0.085, 0.22, true);
  const legL = limb(0.14, 0.87, 0.122, 0.28, 0.103, 0.26, false);
  const legR = limb(-0.14, 0.87, 0.122, 0.28, 0.103, 0.26, false);

  const wrist = new THREE.Group(); wrist.position.set(0, -0.17, 0); armL.mid.add(wrist);
  add(wrist, new THREE.CylinderGeometry(0.098, 0.098, 0.13, 16), dark);
  const screenMat = glow(0x0c2a33, 1);
  add(wrist, new RoundedBoxGeometry(0.035, 0.1, 0.1, 2, 0.008), screenMat, 0.1, 0, 0, false);
  const wristLight = new THREE.PointLight(0x6fe3ff, 0, 2.4, 2); wristLight.position.set(0.22, 0, 0.1); wrist.add(wristLight);

  let phase = Math.random() * 6, amp = 0, reach = 0;
  return {
    root,
    setNova(on) { screenMat.emissive.set(on ? 0x6fe3ff : 0x0c2a33); wristLight.intensity = on ? 1.6 : 0; },
    interact() { reach = 0.8; },
    animate(dt, t, speed, floating) {
      amp += ((floating ? 0 : Math.min(speed / 2.2, 1)) - amp) * Math.min(1, dt * 8);
      phase += dt * (4 + speed * 2.2);
      reach = Math.max(0, reach - dt);
      const r = Math.sin((reach / 0.8) * Math.PI);
      if (floating) {
        const s = Math.sin(t * 1.3 + phase * 0.02), c = Math.cos(t * 0.9);
        armL.top.rotation.set(-0.35 + s * 0.12 - r, 0, 0.45 + c * 0.08);
        armR.top.rotation.set(-0.25 - s * 0.12, 0, -0.45 - c * 0.08);
        armL.mid.rotation.x = -0.7; armR.mid.rotation.x = -0.6;
        legL.top.rotation.set(-0.35 + s * 0.14, 0, 0.08); legR.top.rotation.set(-0.1 - s * 0.14, 0, -0.08);
        legL.mid.rotation.x = 0.75; legR.mid.rotation.x = 0.45;
        body.position.y = Math.sin(t * 1.1) * 0.05;
      } else {
        const s = Math.sin(phase) * amp;
        legL.top.rotation.set(s * 0.6, 0, 0); legR.top.rotation.set(-s * 0.6, 0, 0);
        legL.mid.rotation.x = Math.max(0, -Math.cos(phase)) * amp * 0.9;
        legR.mid.rotation.x = Math.max(0, Math.cos(phase)) * amp * 0.9;
        armL.top.rotation.set(-s * 0.4 - r * 1.2, 0, 0.1); armR.top.rotation.set(s * 0.4, 0, -0.1);
        armL.mid.rotation.x = -0.25 - r * 0.6; armR.mid.rotation.x = -0.25;
        body.position.y = Math.abs(Math.cos(phase)) * amp * 0.04 + Math.sin(t * 1.6) * 0.006;
      }
    },
  };
}
