import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const std = (color, rough = 0.7, metal = 0.2, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const glow = (color, intensity = 1.6) =>
  new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.5 });

export function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, mat, x, y, z, r = 0) =>
  add(p, r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export const cyl = (p, r, len, mat, x, y, z, axis = 'y', seg = 18) => {
  const m = add(p, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
};
export const cable = (p, pts, radius, mat) =>
  add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a))), 40, radius, 7), mat);

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.redraw = (fn) => { fn(g, w, h); t.needsUpdate = true; };
  return t;
}

export function label(parent, text, w, h, x, y, z, { color = '#c9d2d8', bg = null, size = 40 } = {}) {
  const tex = canvasTexture(512, Math.round((512 * h) / w), (g, cw, ch) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
    g.fillStyle = color; g.font = `600 ${size * 1.6}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, ch / 2, cw * 0.92);
  });
  return add(parent, new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: !bg, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }),
    x, y, z, false);
}

// Seeded random so the wreckage looks the same every run.
export function rng(seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

// Panel-line and grime texture for walls and hull.
export function panelTexture(base, seed, cells = 4) {
  const r = rng(seed);
  const t = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 14, 1 + r() * 3);
    }
    const s = w / cells;
    for (let x = 0; x < cells; x++) for (let y = 0; y < cells; y++) {
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.strokeRect(x * s + 5, y * s + 5, s - 10, s - 10);
      g.fillStyle = 'rgba(0,0,0,.5)';
      for (const [dx, dy] of [[12, 12], [s - 12, 12], [12, s - 12], [s - 12, s - 12]]) {
        g.beginPath(); g.arc(x * s + dx, y * s + dy, 2.5, 0, 7); g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function sparks(parent, x, y, z, color = 0xffc27a) {
  const n = 28, pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) vel.push(new THREE.Vector3());
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.055, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.position.set(x, y, z); pts.frustumCulled = false; parent.add(pts);
  const light = new THREE.PointLight(color, 0, 4, 2); light.position.set(x, y, z + 0.2); parent.add(light);
  let life = 0, wait = 1;
  return {
    enabled: true, onBurst: null,
    update(dt) {
      wait -= dt; life -= dt;
      if (wait <= 0 && this.enabled) {
        wait = 1.2 + Math.random() * 3; life = 0.55;
        for (let i = 0; i < n; i++) {
          pos.set([0, 0, 0], i * 3);
          vel[i].set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.2).multiplyScalar(2.6);
        }
        this.onBurst?.();
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i].getComponent(k) * dt;
      geo.attributes.position.needsUpdate = true;
      pts.material.opacity = Math.max(0, life * 1.8);
      light.intensity = life > 0.3 ? 6 * Math.random() : 0;
    },
  };
}

export function debrisMesh(r, size, mat) {
  const geo = r() < 0.5 ? new THREE.DodecahedronGeometry(size, 0) : new THREE.BoxGeometry(size * 2.2, size * 0.25, size * 1.3);
  const p = geo.attributes.position;
  const jig = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!jig.has(k)) jig.set(k, 0.65 + r() * 0.7);
    const s = jig.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  m.userData.spin = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5);
  return m;
}
