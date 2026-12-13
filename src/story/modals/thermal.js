// Maintenance 04 as an in-world manifold. The 3D panel is the picture; transparent
// buttons projected over the handwheels are the controls. Keys 1-6 work too.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova, allSystemsRestored } from '../helpers.js';
import { celebrate } from './reward.js';

// ---------- puzzle rules ----------
const EDGES = [
  ['V1', 'TL', 'TM'],
  ['V2', 'TM', 'TR'],
  ['V3', 'BL', 'BM'],
  ['V4', 'BM', 'BR'],
  ['V5', 'TM', 'BM'],
  ['V6', 'TL', 'BM'],
];

function roles() {
  return state.thermalLayout?.coolTop !== false
    ? { C_SRC: 'TL', CORE: 'TR', H_SRC: 'BL', VENT: 'BR' }
    : { C_SRC: 'BL', CORE: 'BR', H_SRC: 'TL', VENT: 'TR' };
}

function computeFlow(valves) {
  const R = roles();
  const reach = (start) => {
    const depth = new Map([[start, 0]]);
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      for (const [k, a, b] of EDGES) {
        if (!valves[k]) continue;
        const next = a === cur ? b : b === cur ? a : null;
        if (next && !depth.has(next)) { depth.set(next, depth.get(cur) + 1); q.push(next); }
      }
    }
    return depth;
  };
  const cool = reach(R.C_SRC);
  const heat = reach(R.H_SRC);
  const mixed = [...cool.keys()].some((n) => heat.has(n));
  return { cool, heat, mixed, win: cool.has(R.CORE) && heat.has(R.VENT) && !mixed };
}

// ---------- layout ----------
const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
const NODE = { TL: [-4.3, 1.45], TM: [0, 1.45], TR: [4.3, 1.45], BL: [-4.3, -1.45], BM: [0, -1.45], BR: [4.3, -1.45] };
const PORT_BLIND = { TL: 'PORT 1', TR: 'PORT 2', BL: 'PORT 3', BR: 'PORT 4' };
const TAG_OFFSET = { V1: [0, 1.08], V2: [0, 1.08], V3: [0, -1.08], V4: [0, -1.08], V5: [1.12, 0], V6: [-1.12, 0] };
const COLOR = { cool: new THREE.Color(0x35d4ff), heat: new THREE.Color(0xff6a1f), mix: new THREE.Color(0xff1f55), none: new THREE.Color(0x10202c) };

const CSS = `
.tv{position:fixed;inset:0;z-index:50;overflow:hidden;user-select:none;background:rgba(1,4,8,.93)}
.tv canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.tv .hit{position:absolute;margin:0;padding:0;border:0;border-radius:50%;background:transparent;color:transparent;font-size:0;min-width:0;cursor:grab}
.tv .hit:hover:not(:disabled){background:transparent}
.tv .hit:focus-visible{outline:2px solid #fff;outline-offset:2px}
.tv .hit:disabled{cursor:default}
.tv .back{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:14px;background:none;border:0;cursor:pointer;
  color:#9ab6c4;font:600 15px ${FONT};letter-spacing:.16em;text-transform:uppercase;text-shadow:0 1px 4px #000}
.tv .back:hover{color:#fff}
.tv .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

// ---------- helpers ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw?.(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData = { g, w, h };
  return t;
}
const std = (color, roughness, metalness, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const slab = (p, w, h, d, r, mat, x, y, z) => mesh(p, new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
const disc = (p, r, len, mat, x, y, z, seg = 32) => {
  const m = mesh(p, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
};
function plate(parent, w, h, x, y, z, draw) {
  const tex = canvasTex(Math.round(w * 160), Math.round(h * 160), draw);
  const m = mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), x, y, z);
  m.castShadow = false;
  return m;
}
function redraw(m, draw) {
  const t = m.material.map, { g, w, h } = t.userData;
  g.clearRect(0, 0, w, h);
  draw(g, w, h);
  t.needsUpdate = true;
}
const words = (text, color, size = 0.66) => (g, w, h) => {
  g.fillStyle = color; g.font = `600 ${h * size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2, w * 0.95);
};

let kit = null; // built once and reused so WebGL contexts never pile up

function build() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030507);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const steel = std(0x8d969c, 0.32, 0.92), dark = std(0x171d22, 0.6, 0.6), rubber = std(0x0c0e10, 0.95, 0);

  // bulkhead plate
  let s = 5;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grime = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#4b5258'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${rand() < 0.55 ? '0,0,0' : '255,255,255'},${rand() * 0.07})`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 26, 1 + rand() * 2);
    }
    for (let i = 0; i < 26; i++) {
      const x = rand() * w, y = rand() * h, grad = g.createRadialGradient(x, y, 0, x, y, 20 + rand() * 90);
      grad.addColorStop(0, 'rgba(20,12,6,.28)'); grad.addColorStop(1, 'rgba(20,12,6,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    }
  });
  slab(scene, 30, 18, 0.4, 0.1, std(0x1d2226, 0.8, 0.5), 0, 0, -0.85);
  slab(scene, 11.9, 7.9, 0.4, 0.16, std(0xffffff, 0.6, 0.55, { map: grime, bumpMap: grime, bumpScale: 0.6 }), 0, -0.4, -0.45);
  for (const x of [-5.65, 5.65]) for (const y of [-4.05, -0.4, 3.25]) {
    disc(scene, 0.12, 0.12, steel, x, y, -0.2, 6);
  }
  for (const x of [-4.6, -4.15, -3.7, 3.7, 4.15, 4.6]) { // hazard stripes
    slab(scene, 0.16, 0.5, 0.04, 0.02, std(0xc28a1c, 0.6, 0.3), x, 2.8, -0.23).rotation.z = -0.5;
  }
  slab(scene, 3.3, 0.46, 0.1, 0.05, dark, 0, 3.1, -0.2);
  plate(scene, 3.1, 0.3, 0, 3.1, -0.13, words('MAINTENANCE 04  ·  THERMAL LOOP', '#d5dee3'));

  // pipe halves, one material each so they can heat and cool separately
  const stripes = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#555'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      const grad = g.createLinearGradient(0, y, 0, y + 64);
      grad.addColorStop(0, '#444'); grad.addColorStop(0.7, '#fff'); grad.addColorStop(0.72, '#444');
      g.fillStyle = grad; g.fillRect(0, y, w, 64);
    }
  });
  const halves = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const [key, a, b] of EDGES) {
    const A = new THREE.Vector3(...NODE[a], 0.15), B = new THREE.Vector3(...NODE[b], 0.15);
    const M = A.clone().lerp(B, 0.5);
    for (const [from, node, side] of [[A, a, 0], [B, b, 1]]) {
      const dir = M.clone().sub(from), len = dir.length();
      dir.normalize();
      const flowTex = stripes.clone();
      flowTex.wrapS = flowTex.wrapT = THREE.RepeatWrapping;
      flowTex.repeat.set(1, len * 0.9);
      flowTex.needsUpdate = true;
      const mat = std(0x78838b, 0.34, 0.88, { emissive: 0x000000, emissiveMap: flowTex });
      const mid = from.clone().lerp(M, 0.5);
      const pipe = mesh(scene, new THREE.CylinderGeometry(0.25, 0.25, len, 24, 1, true), mat, mid.x, mid.y, mid.z);
      pipe.quaternion.setFromUnitVectors(up, dir);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const halo = mesh(scene, new THREE.CylinderGeometry(0.4, 0.4, len, 24, 1, true), haloMat, mid.x, mid.y, mid.z);
      halo.quaternion.copy(pipe.quaternion);
      halo.castShadow = halo.receiveShadow = false;
      for (const at of [0.3, 0.74]) { // flanges
        const p = from.clone().lerp(M, at);
        mesh(scene, new THREE.CylinderGeometry(0.34, 0.34, 0.12, 24), steel, p.x, p.y, p.z).quaternion.copy(pipe.quaternion);
      }
      halves.push({ key, node, side, mat, haloMat, flowTex, color: COLOR.none.clone(), glow: 0, wait: 0, target: 'none' });
    }
  }
  for (const n of ['TM', 'BM']) mesh(scene, new THREE.SphereGeometry(0.42, 24, 18), steel, ...NODE[n], 0.15);

  // end units
  const ends = Object.keys(PORT_BLIND).map((node) => {
    const [x, y] = NODE[node];
    slab(scene, 1.75, 1.15, 0.8, 0.14, dark, x, y, 0.12);
    slab(scene, 1.55, 0.95, 0.1, 0.05, std(0x2b333a, 0.45, 0.75), x, y, 0.52);
    for (const dx of [-0.6, 0.6]) disc(scene, 0.06, 0.08, steel, x + dx, y + 0.3, 0.6, 12);
    const lamp = disc(scene, 0.09, 0.08, std(0x111111, 0.4, 0, { emissive: 0x000000 }), x, y + 0.29, 0.6, 20);
    return { node, lamp, label: plate(scene, 1.45, 0.36, x, y - 0.12, 0.58) };
  });

  // valves and handwheels
  const paint = std(0xa8301f, 0.45, 0.45);
  const valves = EDGES.map(([key, a, b], i) => {
    const x = (NODE[a][0] + NODE[b][0]) / 2, y = (NODE[a][1] + NODE[b][1]) / 2;
    disc(scene, 0.42, 0.6, std(0x444d54, 0.4, 0.85), x, y, 0.15);
    disc(scene, 0.11, 0.55, steel, x, y, 0.6, 16);
    const wheel = new THREE.Group();
    wheel.position.set(x, y, 0.9);
    scene.add(wheel);
    mesh(wheel, new THREE.TorusGeometry(0.58, 0.085, 16, 48), paint);
    for (let k = 0; k < 3; k++) slab(wheel, 1.12, 0.09, 0.07, 0.03, paint, 0, 0, 0).rotation.z = (k * Math.PI) / 3;
    disc(wheel, 0.17, 0.18, steel, 0, 0, 0.02, 6);
    disc(wheel, 0.05, 0.06, std(0xe8e8e8, 0.4, 0.2), 0, 0.58, 0.09, 12); // rim mark shows the turn
    const tx = x + TAG_OFFSET[key][0], ty = y + TAG_OFFSET[key][1];
    slab(scene, 0.9, 0.5, 0.08, 0.05, dark, tx, ty, -0.18);
    return { key, i, x, y, wheel, angle: 0, tag: plate(scene, 0.82, 0.42, tx, ty, -0.13) };
  });

  // two needle gauges: core temperature and vent pressure
  const gauge = (x, caption) => {
    disc(scene, 0.66, 0.24, steel, x, -3.45, -0.14, 48);
    plate(scene, 1.16, 1.16, x, -3.45, 0.0, (g, w, h) => {
      const r = w / 2;
      g.fillStyle = '#e4e1d6'; g.beginPath(); g.arc(r, r, r - 2, 0, 7); g.fill();
      g.strokeStyle = '#b3261a'; g.lineWidth = 13; g.beginPath(); g.arc(r, r, r - 18, -0.55, 0.75); g.stroke();
      g.strokeStyle = '#1b1f22'; g.lineWidth = 3;
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
        g.beginPath(); g.moveTo(r + Math.cos(a) * (r - 24), r + Math.sin(a) * (r - 24)); g.lineTo(r + Math.cos(a) * (r - 8), r + Math.sin(a) * (r - 8)); g.stroke();
      }
      g.fillStyle = '#1b1f22'; g.font = `600 ${h * 0.11}px ${FONT}`; g.textAlign = 'center'; g.fillText(caption, r, h * 0.78);
    });
    const needle = new THREE.Group();
    needle.position.set(x, -3.45, 0.05);
    scene.add(needle);
    slab(needle, 0.045, 0.48, 0.02, 0.008, std(0x8c1d14, 0.5, 0.2), 0, 0.17, 0);
    disc(needle, 0.07, 0.06, dark, 0, 0, 0.01, 16);
    return { needle, value: 0.8 };
  };
  const coreGauge = gauge(-4.3, 'CORE TEMP');
  const ventGauge = gauge(4.3, 'LOOP PRESS');

  // status readout
  slab(scene, 5.9, 0.9, 0.2, 0.08, steel, 0, -3.45, -0.18);
  slab(scene, 5.72, 0.74, 0.1, 0.04, rubber, 0, -3.45, -0.07);
  const readout = plate(scene, 5.6, 0.64, 0, -3.45, 0.0);

  // steam from a mixed junction
  const N = 90, steamPos = new Float32Array(N * 3), seeds = Array.from({ length: N }, () => [rand(), rand(), rand()]);
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const puff = canvasTex(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  });
  const steam = new THREE.Points(steamGeo, new THREE.PointsMaterial({ map: puff, size: 0.42, transparent: true, opacity: 0, depthWrite: false, color: 0xffd9d0 }));
  steam.frustumCulled = false;
  scene.add(steam);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-4, 5, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6 });
  key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  const alarm = new THREE.PointLight(0xff2a1a, 0, 14, 1.4);
  alarm.position.set(0, 0, 2.6);
  scene.add(hemi, key, alarm);

  return { renderer, scene, camera, halves, ends, valves, coreGauge, ventGauge, readout, steam, steamPos, seeds, hemi, key, alarm };
}

// ---------- public entry ----------
export function openThermalValveGame(game) {
  sfx.click();
  ui.openModal('Maintenance 04 · Thermal Loop', (body) => mount(body, game));
}

function mount(body, game) {
  if (!document.getElementById('tv-css')) {
    const style = document.createElement('style');
    style.id = 'tv-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const K = (kit ||= build());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = roles();
  const valves = { ...(state.thermalLayout?.start || { V1: false, V2: true, V3: false, V4: true, V5: true, V6: true }) };
  const hasThermal = () => state.inventory.active.includes('thermal');
  let flow = computeFlow(valves);
  let solved = false, shake = 0, shown = '', thermalShown = null;
  const pointer = new THREE.Vector2();

  const root = document.createElement('div');
  root.className = 'tv';
  const live = document.createElement('div');
  live.className = 'sr';
  live.setAttribute('role', 'status');
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'back'; back.textContent = 'Esc · Step back';
  back.onclick = ui.closeModal;
  root.append(K.renderer.domElement, live, back);
  body.replaceChildren(root);
  root.onpointermove = (e) => pointer.set((e.clientX / root.clientWidth) * 2 - 1, -(e.clientY / root.clientHeight) * 2 + 1);

  function status() {
    if (!hasThermal()) return ['NO THERMAL SENSOR', 'Install Thermal Vision from the wrist (I)', '#ffb14a'];
    if (solved) return ['LOOP STABLE', 'Coolant to core, heat to vent', '#6dffb0'];
    if (flow.mixed) return ['WARNING · STREAMS MIXING', 'Close the crossover valves', '#ff5a46'];
    return [`CORE ${flow.cool.has(R.CORE) ? 'COOLING' : 'DRY'}    VENT ${flow.heat.has(R.VENT) ? 'OPEN' : 'BLOCKED'}`, 'Cool the core, vent the heat, never mix them', '#8fe8ff'];
  }

  // Set what each pipe half should look like; the frame loop eases toward it,
  // later for pipes farther from the source, so flow visibly travels.
  function retarget() {
    for (const h of K.halves) {
      const c = flow.cool.get(h.node), w = flow.heat.get(h.node);
      const next = c != null && w != null ? 'mix' : c != null ? 'cool' : w != null ? 'heat' : 'none';
      if (next !== h.target) {
        h.target = next;
        h.wait = reduced ? 0 : (Math.min(c ?? 9, w ?? 9) % 9) * 0.22 + (valves[h.key] ? h.side * 0.1 : 0);
      }
    }
  }

  function labels() {
    for (const v of K.valves) {
      const open = valves[v.key];
      redraw(v.tag, (g, w, h) => {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#e8eef2'; g.font = `700 ${h * 0.46}px ${FONT}`; g.fillText(v.key, w / 2, h * 0.3);
        g.fillStyle = open ? '#6dffb0' : '#ff7a66'; g.font = `600 ${h * 0.38}px ${FONT}`; g.fillText(open ? 'OPEN' : 'SHUT', w / 2, h * 0.76);
      });
      v.btn.setAttribute('aria-label', `Valve ${v.i + 1}, ${open ? 'open' : 'shut'}`);
      v.btn.setAttribute('aria-pressed', String(open));
    }
  }

  function turn(v) {
    if (solved) return;
    const wasMixed = flow.mixed;
    valves[v.key] = !valves[v.key];
    flow = computeFlow(valves);
    sfx.click();
    retarget();
    labels();
    if (hasThermal() && flow.mixed && !wasMixed) { shake = 0.5; sfx.denied?.(); }
    if (hasThermal() && flow.win && !f.thermalRegulatorRepaired) finish();
    live.textContent = status().slice(0, 2).join('. ');
  }

  let reported = false;
  function report() {
    if (reported) return;
    reported = true;
    ui.toast('Thermal loop stabilized!');
    ui.say([nova(allSystemsRestored()
      ? 'Thermal loop nominal and all ship systems are online! Head to the cockpit Comms console to contact Earth.'
      : 'Coolant and heat exhaust isolated cleanly. Ship thermal regulation is nominal!')]);
  }

  function finish() {
    solved = true;
    f.thermalRegulatorRepaired = true;
    if (allSystemsRestored()) game.cockpit.setDamaged(false);
    sfx.complete();
    K.valves.forEach((v) => { v.btn.disabled = true; });
    back.hidden = true;
    // a moment to watch the loop settle, then the payoff
    setTimeout(() => {
      if (!root.isConnected || !root.getClientRects().length) return;
      celebrate(root, {
        title: 'Loop stable',
        justRestored: 'thermalRegulatorRepaired',
        onContinue: () => { ui.closeModal(); report(); },
      });
    }, 1700);
  }

  for (const v of K.valves) {
    v.btn = document.createElement('button');
    v.btn.type = 'button'; v.btn.className = 'hit'; v.btn.textContent = v.key;
    v.btn.onclick = () => turn(v);
    v.angle = valves[v.key] ? -Math.PI * 1.5 : 0;
    v.wheel.rotation.z = v.angle;
    root.append(v.btn);
  }
  const onKey = (e) => {
    const v = K.valves[Number(e.key) - 1];
    if (v && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) turn(v);
  };
  window.addEventListener('keydown', onKey);
  labels();
  for (const h of K.halves) { h.target = ''; h.color.copy(COLOR.none); h.glow = 0; }
  retarget();

  let W = 0, H = 0, t = 0, last = performance.now();
  const v3 = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    v3.set(x, y, z).project(K.camera);
    return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H];
  };

  function frame(now) {
    if (!root.isConnected || !root.getClientRects().length) { window.removeEventListener('keydown', onKey); if (solved) report(); return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; t += dt;

    if (root.clientWidth !== W || root.clientHeight !== H) {
      W = root.clientWidth; H = root.clientHeight;
      K.renderer.setSize(W, H, false);
      K.camera.aspect = W / H;
      K.camera.updateProjectionMatrix();
    }
    const tan = Math.tan((K.camera.fov * Math.PI) / 360);
    const dist = Math.max(4.2 / tan, 6.15 / (tan * K.camera.aspect));
    const sway = reduced ? 0 : 1;
    shake *= Math.exp(-dt * 5);
    K.camera.position.set(
      pointer.x * 0.5 * sway + (Math.random() - 0.5) * shake * 0.3 * sway,
      -dist * 0.09 + pointer.y * 0.3 * sway + (Math.random() - 0.5) * shake * 0.3 * sway,
      dist,
    );
    K.camera.lookAt(0, -0.4, 0);

    const thermal = hasThermal();
    if (thermal !== thermalShown) {
      thermalShown = thermal;
      K.hemi.color.set(thermal ? 0x5d6cc0 : 0xd8c9b4);
      K.hemi.groundColor.set(thermal ? 0x140a26 : 0x241a12);
      K.hemi.intensity = thermal ? 0.55 : 0.8;
      K.key.intensity = thermal ? 0.75 : 1.7;
      K.scene.environmentIntensity = thermal ? 0.12 : 0.32;
      const thermalText = {
        [R.C_SRC]: 'COOLANT',
        [R.CORE]: 'REACTOR CORE',
        [R.H_SRC]: 'HEAT SOURCE',
        [R.VENT]: 'EXHAUST VENT',
      };
      for (const e of K.ends) {
        redraw(e.label, words(thermal ? thermalText[e.node] : PORT_BLIND[e.node], thermal ? '#eaf6ff' : '#8e98a0'));
      }
    }

    // fluid in the pipes
    for (const h of K.halves) {
      h.wait = Math.max(0, h.wait - dt);
      if (!h.wait) {
        const k = reduced ? 1 : Math.min(1, dt * 7);
        h.color.lerp(COLOR[h.target], k);
        h.glow += ((h.target === 'none' ? 0.12 : 1) - h.glow) * k;
      }
      h.mat.emissive.copy(thermal ? h.color : COLOR.none);
      h.mat.emissiveIntensity = thermal ? 0.4 + h.glow * 2.1 : 0;
      h.mat.color.set(thermal ? 0x3a4248 : 0x78838b);
      h.haloMat.color.copy(h.color);
      h.haloMat.opacity = thermal && h.target !== 'none' ? h.glow * (h.target === 'mix' ? 0.2 + 0.12 * Math.sin(t * 11) : 0.2) : 0;
      // half 0 runs source-ward to valve, half 1 valve to far node
      if (!reduced && h.target !== 'none') {
        const towardNode = (flow.cool.get(h.node) ?? flow.heat.get(h.node) ?? 0) > 0 && h.side === 1;
        h.flowTex.offset.y += dt * (towardNode ? 0.9 : -0.9);
      }
    }

    for (const e of K.ends) {
      const on = thermal && (e.node === R.C_SRC || e.node === R.H_SRC || flow.cool.has(e.node) || flow.heat.has(e.node));
      const isCool = e.node === R.C_SRC || e.node === R.CORE;
      const color = isCool ? COLOR.cool : COLOR.heat;
      e.lamp.material.emissive.copy(on ? color : COLOR.none);
      e.lamp.material.emissiveIntensity = on ? 2.4 : 0.3;
    }

    for (const v of K.valves) {
      const goal = valves[v.key] ? -Math.PI * 1.5 : 0;
      v.angle += (goal - v.angle) * (reduced ? 1 : Math.min(1, dt * 9));
      v.wheel.rotation.z = v.angle;
    }

    // gauges: the needle sits in the red until the loop is right
    const settle = (gauge, target) => {
      gauge.value += (target - gauge.value) * Math.min(1, dt * 1.6);
      const wobble = reduced ? 0 : Math.sin(t * 17) * 0.012 * gauge.value;
      gauge.needle.rotation.z = Math.PI * 0.75 - (gauge.value + wobble) * Math.PI * 1.5;
    };
    // without the sensor the gauges stay put, so they cannot give the answer away
    settle(K.coreGauge, !thermal ? 0.82 : flow.mixed ? 0.96 : flow.cool.has(R.CORE) ? 0.32 : 0.82);
    settle(K.ventGauge, !thermal ? 0.86 : flow.mixed ? 0.93 : flow.heat.has(R.VENT) ? 0.38 : 0.86);

    const [head, sub, color] = status();
    if (head + sub !== shown) {
      shown = head + sub;
      redraw(K.readout, (g, w, h) => {
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 10;
        g.font = `700 ${h * 0.44}px ${FONT}`; g.fillText(head, w / 2, h * 0.3, w * 0.94);
        g.shadowBlur = 0; g.fillStyle = '#b8cdd6'; g.font = `500 ${h * 0.3}px ${FONT}`; g.fillText(sub, w / 2, h * 0.76, w * 0.94);
      });
    }

    // alarm and steam only when you can tell something is wrong
    const danger = thermal && flow.mixed;
    K.alarm.intensity = danger ? 9 + 7 * Math.sin(t * 8) : 0;
    const from = NODE[flow.cool.has('BM') && flow.heat.has('BM') ? 'BM' : 'TM'];
    K.seeds.forEach(([a, b, c], i) => {
      const life = (t * (0.7 + a * 0.6) + b) % 1;
      K.steamPos.set([from[0] + (b - 0.5) * 1.6 * life, from[1] + life * (0.6 + c), 0.5 + a * 0.8 * life], i * 3);
    });
    K.steam.geometry.attributes.position.needsUpdate = true;
    K.steam.material.opacity += ((danger && !reduced ? 0.22 : 0) - K.steam.material.opacity) * Math.min(1, dt * 4);

    K.camera.updateMatrixWorld();
    for (const v of K.valves) {
      const [x0, y0] = toScreen(v.x - 0.68, v.y + 0.68, 0.9), [x1, y1] = toScreen(v.x + 0.68, v.y - 0.68, 0.9);
      Object.assign(v.btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    }
    K.renderer.render(K.scene, K.camera);
  }
  requestAnimationFrame(frame);
}