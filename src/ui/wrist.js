// Wrist computer as an in-world device: a 3D gauntlet on the suit's forearm.
// The 3D scene is the picture; transparent buttons projected over it are the controls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { state, CARDS, CREW, moveCard } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { el, openModal, closeModal } from './dom.js';

const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
const CARD_W = 2.3, CARD_H = 1.42;
const BAY = [{ x: 2.98, y: 1.72, z: 0.5 }, { x: 2.98, y: -0.28, z: 0.5 }];
const pouchX = (i, n) => (i - (n - 1) / 2) * 2.85;
const POUCH_Y = -2.95;

const CSS = `
.wr{position:fixed;inset:0;z-index:50;overflow:hidden;user-select:none;touch-action:none;
  background:radial-gradient(ellipse at 50% 45%,rgba(4,14,22,.55),rgba(0,2,6,.94) 75%);backdrop-filter:blur(5px)}
.wr canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.wr .hit{position:absolute;margin:0;padding:0;border:0;background:transparent;cursor:pointer;color:transparent;font-size:0;min-width:0}
.wr .hit:hover:not(:disabled){background:transparent}
.wr .hit:focus-visible{outline:2px solid #6fe3ff;outline-offset:3px}
.wr .hit:disabled{cursor:default}
.wr .hit.full{cursor:grab}.wr.dragging .hit{cursor:grabbing}
.wr .lower{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:16px;background:none;border:0;
  color:#8fb4c4;font:600 15px ${FONT};letter-spacing:.16em;text-transform:uppercase;cursor:pointer;text-shadow:0 1px 4px #000}
.wr .lower:hover{color:#fff}
.wr .lower kbd{border:1px solid #456;padding:0 6px;margin-right:8px;font:inherit}
.wr .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

let kit = null; // renderer and scene are built once and reused, so WebGL contexts never pile up

// ---------- drawing helpers ----------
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
const slab = (p, w, h, d, r, mat, x, y, z) => mesh(p, new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z);
function plate(parent, w, h, x, y, z, draw, px = 160) {
  const tex = canvasTex(Math.round(w * px), Math.round(h * px), draw);
  const m = mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), x, y, z);
  m.castShadow = false;
  return m;
}
const stencil = (text, color = '#93a7b3') => (g, w, h) => {
  g.fillStyle = color; g.font = `600 ${h * 0.74}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = `${h * 0.12}px`;
  g.fillText(text, w / 2, h / 2, w * 0.96);
};

function fabric(base, seed) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      g.fillStyle = (x + y) % 8 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.14)';
      g.fillRect(x, y, 3, 3);
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(40,30,20,${r() * 0.07})`;
      g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 46, 2 + r() * 14, r() * 3, 0, 7); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- the card cartridge ----------
function makeCard(id) {
  const c = CARDS[id];
  const g = new THREE.Group();
  slab(g, CARD_W, CARD_H, 0.17, 0.07, std(0x2b343c, 0.36, 0.85), 0, 0, 0);
  slab(g, CARD_W - 0.16, CARD_H - 0.16, 0.04, 0.02, std(0x0b1116, 0.5, 0.4), 0, 0, 0.09);
  plate(g, CARD_W - 0.22, CARD_H - 0.22, 0, 0, 0.116, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c.color + '40'); grad.addColorStop(0.6, c.color + '08');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    x.strokeStyle = c.color + '55'; x.lineWidth = 3;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(w, 22 + i * 17); x.lineTo(w * 0.72 - i * 9, 22 + i * 17); x.lineTo(w * 0.66 - i * 9, 46 + i * 17); x.stroke(); }
    x.fillStyle = c.color; x.fillRect(0, 0, 12, h);
    x.font = `700 ${h * 0.44}px ${FONT}`; x.textBaseline = 'alphabetic'; x.fillText(c.tag, 30, h * 0.44);
    x.fillStyle = '#e8f2f6'; x.font = `600 ${h * 0.18}px ${FONT}`; x.fillText(c.name.toUpperCase(), 30, h * 0.67, w - 48);
    x.fillStyle = '#c9a550';
    for (let i = 0; i < 9; i++) x.fillRect(34 + i * 30, h - 30, 18, 30);
  });
  const edge = mesh(g, new THREE.BoxGeometry(CARD_W * 0.55, 0.05, 0.06), std(0x000000, 1, 0, { emissive: c.color, emissiveIntensity: 1.8 }), 0, CARD_H / 2 + 0.01, 0);
  edge.castShadow = false;
  return g;
}

// ---------- the gauntlet ----------
function build(storageCount) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pm.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const rig = new THREE.Group();
  scene.add(rig);

  const gunmetal = std(0x3a434b, 0.42, 0.85), dark = std(0x141a1f, 0.55, 0.6), steel = std(0x8b949b, 0.28, 0.95);
  const rubber = std(0x101215, 0.95, 0.05);

  // forearm, joint rings and glove cuff
  const cloth = fabric('#b9bbb4', 7);
  cloth.repeat.set(5, 3);
  const arm = mesh(rig, new THREE.CylinderGeometry(2.55, 2.9, 30, 64, 40), std(0xffffff, 0.93, 0, { map: cloth, bumpMap: cloth, bumpScale: 1.5 }), 0, 0.6, -2.85);
  arm.rotation.z = Math.PI / 2;
  const pos = arm.geometry.attributes.position; // creases
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), a = Math.atan2(pos.getZ(i), pos.getX(i));
    const k = 1 + Math.sin(y * 3.1 + Math.sin(a * 3) * 1.6) * 0.012 * Math.min(1, Math.abs(y) / 4);
    pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
  }
  arm.geometry.computeVertexNormals();
  for (const x of [-6.6, 6.6]) {
    mesh(rig, new THREE.TorusGeometry(2.78, 0.3, 20, 72), steel, x, 0.6, -2.85).rotation.y = Math.PI / 2;
    mesh(rig, new THREE.TorusGeometry(2.8, 0.09, 12, 72), std(0xb8652a, 0.6, 0.3), x + Math.sign(x) * 0.42, 0.6, -2.85).rotation.y = Math.PI / 2;
  }
  for (const x of [-3.7, 3.7]) { // straps
    const s = mesh(rig, new THREE.CylinderGeometry(2.74, 2.74, 0.75, 64, 1, true), std(0x23272b, 0.9, 0.05, { side: THREE.DoubleSide }), x, 0.6, -2.85);
    s.rotation.z = Math.PI / 2;
  }

  // chassis
  slab(rig, 10.0, 4.55, 0.55, 0.26, gunmetal, 0, 0.72, -0.12);
  slab(rig, 9.66, 4.22, 0.12, 0.05, dark, 0, 0.72, 0.18);
  for (const x of [-4.68, 4.68]) for (const y of [-1.2, 2.64]) {
    mesh(rig, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20), steel, x, y, 0.27).rotation.x = Math.PI / 2;
    mesh(rig, new THREE.BoxGeometry(0.14, 0.03, 0.03), rubber, x, y, 0.31).rotation.z = x * y;
  }
  for (let i = 0; i < 12; i++) slab(rig, 0.34, 0.14, 0.2, 0.05, rubber, -4.2 + i * 0.5, 3.04, -0.02); // grip ridge
  plate(rig, 2.6, 0.17, 2.98, -1.36, 0.245, stencil('KESTREL EVA · WRIST UNIT', '#64747d'));

  // screen
  slab(rig, 5.86, 3.62, 0.16, 0.12, steel, -1.55, 0.95, 0.27);
  slab(rig, 5.7, 3.46, 0.16, 0.08, rubber, -1.55, 0.95, 0.31);
  const screenTex = canvasTex(1100, 660);
  const screen = mesh(rig, new THREE.PlaneGeometry(5.5, 3.3), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), -1.55, 0.95, 0.395);
  screen.castShadow = false;
  plate(rig, 5.5, 3.3, -1.55, 0.95, 0.402, (g, w, h) => { // glass glare and scratches
    const a = g.createLinearGradient(0, 0, w * 0.7, h);
    a.addColorStop(0, 'rgba(200,235,255,.14)'); a.addColorStop(0.36, 'rgba(200,235,255,.03)'); a.addColorStop(0.37, 'rgba(0,0,0,0)');
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,240,255,.13)';
    for (const [x, y, x2, y2] of [[700, 40, 820, 130], [730, 52, 790, 118], [90, 430, 150, 415]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
  }, 120);
  const glow = new THREE.PointLight(0x5fd8ff, 5, 7, 2);
  glow.position.set(-1.5, 0.9, 1.6);
  rig.add(glow);

  // hardware swap button and speaker slots
  const swap = new THREE.Group();
  swap.position.set(-1.55, -1.18, 0.33);
  rig.add(swap);
  const capMat = std(0x7a4a18, 0.5, 0.5);
  slab(swap, 2.3, 0.44, 0.24, 0.1, capMat, 0, 0, 0);
  plate(swap, 2.1, 0.24, 0, 0, 0.125, stencil('⇄ SWAP CYLINDERS', '#ffe4c2'));
  for (let i = 0; i < 5; i++) for (const x of [-3.9, 0.8]) slab(rig, 0.09, 0.34, 0.06, 0.02, rubber, x + i * 0.17, -1.18, 0.25);

  // card bays
  const bays = BAY.map((b, i) => {
    slab(rig, CARD_W + 0.4, CARD_H + 0.3, 0.2, 0.09, steel, b.x, b.y, 0.2);
    slab(rig, CARD_W + 0.16, CARD_H + 0.08, 0.1, 0.04, rubber, b.x, b.y, 0.28);
    plate(rig, CARD_W, 0.24, b.x, b.y - 0.02, 0.34, stencil(i ? 'SPECIALIST BAY' : 'CORE AI BAY', '#4b5a63'));
    plate(rig, CARD_W + 0.3, 0.22, b.x, b.y + CARD_H / 2 + 0.28, 0.25, stencil(i ? 'SLOT 2' : 'SLOT 1'));
    for (const s of [-1, 1]) slab(rig, 0.16, CARD_H * 0.6, 0.34, 0.05, gunmetal, b.x + s * (CARD_W / 2 + 0.17), b.y, 0.42);
    const led = mesh(rig, new THREE.SphereGeometry(0.075, 16, 12), std(0x111111, 0.4, 0, { emissive: 0x000000 }), b.x + 0.95, b.y + CARD_H / 2 + 0.28, 0.3);
    const ring = plate(rig, CARD_W + 0.5, CARD_H + 0.4, b.x, b.y, 0.55, (g, w, h) => {
      g.strokeStyle = '#8ff0ff'; g.lineWidth = 9; g.shadowColor = '#6fe3ff'; g.shadowBlur = 22;
      g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 26); g.stroke();
    });
    return { led, ring };
  });

  // suit pouch for carried cards
  const pouchCloth = fabric('#4a4f48', 19);
  const pouchMat = std(0xffffff, 0.95, 0, { map: pouchCloth, bumpMap: pouchCloth, bumpScale: 2 });
  const width = storageCount * 2.85 + 0.4;
  slab(rig, width, 1.75, 0.25, 0.12, std(0x23261f, 0.95, 0), 0, POUCH_Y - 0.05, -0.02);
  const pockets = Array.from({ length: storageCount }, (_, i) => {
    const x = pouchX(i, storageCount);
    slab(rig, 2.55, 0.72, 0.3, 0.13, pouchMat, x, POUCH_Y - 0.5, 0.42);
    slab(rig, 2.55, 0.07, 0.33, 0.03, rubber, x, POUCH_Y - 0.15, 0.42);
    plate(rig, 1.9, 0.22, x, POUCH_Y - 0.55, 0.575, stencil(`POUCH ${i + 1}`, '#c3c8bb'));
    const ring = plate(rig, CARD_W + 0.4, CARD_H + 0.4, x, POUCH_Y + 0.25, 0.7, (g, w, h) => {
      g.strokeStyle = '#8ff0ff'; g.lineWidth = 8; g.setLineDash([34, 22]);
      g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 24); g.stroke();
    });
    return { ring };
  });

  scene.add(new THREE.HemisphereLight(0x9db6cc, 0x241610, 0.75));
  const key = new THREE.DirectionalLight(0xdcecff, 1.9);
  key.position.set(-5, 6, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7 });
  key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  scene.add(key);
  const alarm = new THREE.DirectionalLight(0xff4a30, 1.1);
  alarm.position.set(9, -2, 3);
  scene.add(alarm);

  return { renderer, scene, camera, rig, screenTex, swap, capMat, bays, pockets, alarm, cards: new Map(), storageCount };
}

// ---------- the screen ----------
function drawScreen(tex, { t, message, warn, areaOf }) {
  const { g, w, h } = tex.userData;
  const online = state.flags.localAiInstalled;
  const main = online ? '#7fe6ff' : '#ffb14a';
  g.letterSpacing = '0px';
  g.fillStyle = '#021017'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(110,220,255,.07)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 44) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const text = (s, x, y, size, color, align = 'left', max) => {
    g.font = `600 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y, max);
  };

  g.shadowColor = main; g.shadowBlur = 14;
  text(online ? 'NOVA LINK' : 'NO AI MODULE', 34, 62, 46, main);
  text(online ? '● ONLINE' : '○ OFFLINE', w - 34, 60, 30, main, 'right');
  g.fillStyle = main; g.fillRect(34, 82, w - 68, 3);

  [1, 2].forEach((n, i) => {
    const c = state.cylinders[n], known = state.flags.oxygenOpen;
    const x = 60 + i * 300, y = 138, cw = 92, ch = 300, pct = known ? c.pct : 0;
    const low = known && c.pct <= 15, col = low ? '#ff5a46' : main;
    g.shadowColor = col; g.strokeStyle = col; g.lineWidth = 4;
    g.beginPath(); g.roundRect(x, y, cw, ch, 44); g.stroke();
    g.strokeRect(x + 30, y - 20, 32, 20);
    g.save(); g.beginPath(); g.roundRect(x + 8, y + 8, cw - 16, ch - 16, 36); g.clip();
    const top = y + 8 + (ch - 16) * (1 - pct / 100);
    g.globalAlpha = low ? 0.55 + 0.4 * Math.sin(t * 5) : 0.8;
    g.fillStyle = col; g.beginPath(); g.moveTo(x, y + ch);
    for (let k = 0; k <= cw; k += 6) g.lineTo(x + k, top + Math.sin(k * 0.09 + t * 2.4 + i) * 5);
    g.lineTo(x + cw, y + ch); g.fill();
    g.restore();
    g.globalAlpha = 1;
    text(known ? `${Math.ceil(c.pct)}` : '--', x + cw + 22, y + 90, 92, col);
    text('% O₂', x + cw + 26, y + 128, 30, col);
    text(c.owner ? CREW[c.owner].name : known ? 'UNASSIGNED' : 'NOT FOUND', x + cw + 24, y + 196, 34, '#e4f4fa', 'left', 160);
    text(`CYL ${n === 1 ? 'A' : 'B'}`, x + cw + 24, y + 234, 26, '#6f96a6');
  });

  // crew telemetry
  g.shadowBlur = 8;
  ['A', 'B'].forEach((who, i) => {
    const y = 160 + i * 150, x = 690;
    const where = state.flags.oxygenAssigned || areaOf(who) === 'exterior' ? (areaOf(who) === 'exterior' ? 'OUTSIDE' : 'ABOARD') : 'ABOARD';
    text(`${CREW[who].name} · ${where}`, x, y, 28, CREW[who].color);
    g.strokeStyle = CREW[who].color; g.shadowColor = CREW[who].color; g.lineWidth = 3; g.beginPath();
    for (let k = 0; k <= 370; k += 4) {
      const p = ((k / 370) * 2 - t * 0.55 + i * 0.4) % 1, q = (p + 1) % 1;
      const beat = q > 0.46 && q < 0.5 ? -38 : q >= 0.5 && q < 0.54 ? 22 : Math.sin(k * 0.2) * 1.5;
      g.lineTo(x + k, y + 58 + beat);
    }
    g.stroke();
  });

  g.shadowBlur = 0;
  g.fillStyle = warn ? 'rgba(255,90,60,.18)' : 'rgba(110,220,255,.10)';
  g.fillRect(24, h - 154, w - 48, 130);
  g.fillStyle = warn ? '#ff6a50' : main; g.fillRect(24, h - 154, 8, 130);
  g.font = `600 36px ${FONT}`; g.textAlign = 'left';
  const lines = [''];
  for (const word of message.split(' ')) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (g.measureText(next).width > w - 120) lines.push(word); else lines[lines.length - 1] = next;
  }
  lines.slice(0, 2).forEach((l, i) => text(l, 56, h - (lines.length > 1 ? 100 : 76) + i * 46, 36, warn ? '#ffd0c6' : '#dff6ff'));

  g.fillStyle = 'rgba(0,0,0,.22)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5);
  g.fillStyle = 'rgba(130,230,255,.05)'; g.fillRect(0, ((t * 120) % (h + 90)) - 90, w, 90);
  tex.needsUpdate = true;
}

// ---------- public entry ----------
export function openWrist({ onInstallAi, onInstallCard, areaOf }) {
  sfx.wrist();
  openModal('Wrist computer', (body) => mount(body, { onInstallAi, onInstallCard, areaOf }), { cls: 'wrist' });
}

function mount(body, { onInstallAi, onInstallCard, areaOf }) {
  if (!document.getElementById('wr-css')) {
    const s = el('style'); s.id = 'wr-css'; s.textContent = CSS; document.head.append(s);
  }
  const inv = state.inventory;
  const count = inv.storage.length;
  if (!kit || kit.storageCount !== count) { kit?.renderer.dispose(); kit = build(count); }
  const K = kit;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const root = el('div', 'wr');
  const live = el('div', 'sr'); live.setAttribute('role', 'status');
  const lower = el('button', 'lower'); lower.type = 'button';
  lower.append(el('kbd', '', 'Esc'), 'Lower wrist');
  lower.onclick = closeModal;
  root.append(K.renderer.domElement, live, lower);
  body.replaceChildren(root);

  let selected = null, hover = null, drag = null, warn = false, message = '';
  const pointer = new THREE.Vector2();
  const say = (m, bad = false) => { message = m; warn = bad; live.textContent = m; };
  const idle = () => (inv.storage.includes('ai')
    ? 'Pick up the Local AI card and seat it in Slot 1.'
    : 'Select a card, then select where it goes. You can also drag it.');

  const slots = [
    ...BAY.map((b, i) => ({ zone: 'active', i, x: b.x, y: b.y, z: b.z })),
    ...Array.from({ length: count }, (_, i) => ({ zone: 'storage', i, x: pouchX(i, count), y: POUCH_Y + 0.25, z: 0.27 })),
  ];
  const same = (a, b) => a && b && a.zone === b.zone && a.i === b.i;

  function move(from, to) {
    const err = moveCard(from, to);
    selected = null;
    if (err) { say(err, true); sfx.denied(); return refresh(); }
    sfx.install();
    say('');
    if (to.zone === 'active' && inv.active[to.i]) state.stats.cardsInstalled.add(inv.active[to.i]);
    if (to.zone === 'active' && to.i === 0 && !state.flags.localAiInstalled) {
      say('Card seated. Booting…');
      refresh();
      slots.forEach((s) => { s.btn.disabled = true; });
      // runs even if the wrist is lowered early, so the boot can never be lost
      setTimeout(() => { if (root.isConnected && root.getClientRects().length) closeModal(); onInstallAi(); }, reduced ? 0 : 750);
      return;
    }
    if (to.zone === 'active' && to.i === 1 && inv.active[1]) onInstallCard?.(inv.active[1]);
    refresh();
  }

  function activate(s) {
    if (selected && !same(selected, s)) return move(selected, s);
    const id = inv[s.zone][s.i];
    selected = selected || !id ? null : s;
    say(id ? CARDS[id].desc : '');
    sfx.click();
    refresh();
  }

  function refresh() {
    for (const s of slots) {
      const id = inv[s.zone][s.i];
      const where = s.zone === 'active' ? `Slot ${s.i + 1}` : `Pouch ${s.i + 1}`;
      s.btn.classList.toggle('full', !!id);
      s.btn.setAttribute('aria-label', `${where}: ${id ? CARDS[id].name : 'empty'}`);
      s.btn.setAttribute('aria-pressed', String(!!same(selected, s)));
    }
    swapBtn.hidden = !state.flags.oxygenAssigned;
    const together = areaOf('A') !== 'exterior' && areaOf('B') !== 'exterior';
    swapBtn.disabled = !together;
    K.swap.visible = state.flags.oxygenAssigned;
    K.capMat.color.set(together ? 0xa8641c : 0x3a3a3a);
    if (state.flags.oxygenAssigned && !together && !message) say('Both crew must be inside to swap cylinders.');
  }

  for (const s of slots) {
    const b = el('button', 'hit slot'); b.type = 'button';
    b.dataset.zone = s.zone; b.dataset.i = s.i;
    s.btn = b;
    b.onpointerenter = () => { hover = s; };
    b.onpointerleave = () => { if (hover === s) hover = null; };
    b.onpointerdown = (e) => {
      s.handledByPointer = false;
      if (e.button || b.disabled || !inv[s.zone][s.i]) return;
      s.handledByPointer = true;
      drag = { from: s, x: e.clientX, y: e.clientY, moved: false };
    };
    // Filled slots are handled on pointer release; keyboard activation and empty slots arrive here.
    b.onclick = (e) => { if (e.detail === 0 || !s.handledByPointer) activate(s); };
    root.append(b);
  }
  const swapBtn = el('button', 'hit', 'Swap cylinders'); swapBtn.type = 'button';
  swapBtn.setAttribute('aria-label', 'Swap cylinders');
  let pressed = 0;
  swapBtn.onclick = () => {
    const c = state.cylinders;
    [c[1].owner, c[2].owner] = [c[2].owner, c[1].owner];
    pressed = 0.18;
    sfx.install();
    say('Cylinders swapped.');
  };
  root.append(swapBtn);

  const slotAt = (x, y) => slots.find((s) => {
    const r = s.btn.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  root.onpointermove = (e) => {
    const r = root.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
      drag.moved = true; selected = null; root.classList.add('dragging');
      say(CARDS[inv[drag.from.zone][drag.from.i]].desc); sfx.click();
    }
    hover = slotAt(e.clientX, e.clientY) || null;
  };
  const release = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    root.classList.remove('dragging');
    const to = slotAt(e.clientX, e.clientY);
    if (d.moved) { if (to && !same(to, d.from)) move(d.from, to); else refresh(); }
    else if (same(to, d.from)) activate(d.from);
  };
  root.onpointerup = release;
  root.onpointercancel = () => { drag = null; root.classList.remove('dragging'); };

  // cards start where the state says they are
  for (const [, c] of K.cards) c.visible = false;
  const homeOf = (id) => slots.find((s) => inv[s.zone][s.i] === id);
  const cardFor = (id) => {
    let c = K.cards.get(id);
    if (!c) { c = makeCard(id); K.cards.set(id, c); K.rig.add(c); }
    return c;
  };
  for (const s of slots) {
    const id = inv[s.zone][s.i];
    if (id) { const c = cardFor(id); c.visible = true; c.position.set(s.x, s.y, s.z); c.rotation.set(0, 0, 0); }
  }
  refresh();

  let W = 0, H = 0, last = performance.now(), t = 0, raise = reduced ? 1 : 0, screenTimer = 0;
  const v = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.6), hit = new THREE.Vector3();
  const project = (btn, x, y, z, w, h) => {
    const a = v.set(x - w / 2, y + h / 2, z).applyMatrix4(K.rig.matrixWorld).project(K.camera);
    const x0 = (a.x * 0.5 + 0.5) * W, y0 = (-a.y * 0.5 + 0.5) * H;
    const b = v.set(x + w / 2, y - h / 2, z).applyMatrix4(K.rig.matrixWorld).project(K.camera);
    Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${(b.x * 0.5 + 0.5) * W - x0}px`, height: `${(-b.y * 0.5 + 0.5) * H - y0}px` });
  };

  function frame(now) {
    // stop as soon as the modal closes or is rebuilt
    if (!root.isConnected || !root.getClientRects().length) { drag = null; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;

    if (root.clientWidth !== W || root.clientHeight !== H) {
      W = root.clientWidth; H = root.clientHeight;
      K.renderer.setSize(W, H, false);
      K.camera.aspect = W / H;
      const tan = Math.tan((K.camera.fov * Math.PI) / 360);
      const dist = Math.max(4.25 / tan, 5.35 / (tan * K.camera.aspect));
      K.camera.position.set(0, -dist * 0.16, dist * 0.99);
      K.camera.lookAt(0, -0.28, 0);
      K.camera.updateProjectionMatrix();
    }

    raise = Math.min(1, raise + dt * 3);
    const e = 1 - Math.pow(1 - raise, 3);
    K.rig.position.y = -(1 - e) * 5;
    K.rig.rotation.z = (1 - e) * -0.18;
    const sway = reduced || drag ? 0 : 1;
    K.rig.rotation.x += (((-pointer.y * 0.045 + Math.sin(t * 0.9) * 0.006) * sway) - K.rig.rotation.x) * Math.min(1, dt * 5);
    K.rig.rotation.y += (((pointer.x * 0.06) * sway) - K.rig.rotation.y) * Math.min(1, dt * 5);
    K.rig.updateMatrixWorld();

    // cards glide to their slot, lifting while they travel
    const dragId = drag?.moved ? inv[drag.from.zone][drag.from.i] : null;
    for (const s of slots) {
      const id = inv[s.zone][s.i];
      if (!id) continue;
      const c = cardFor(id);
      if (!c.visible) { c.visible = true; c.position.set(s.x, s.y, s.z); }
      let { x, y, z } = s, tilt = 0;
      if (id === dragId) {
        ray.setFromCamera(pointer, K.camera);
        if (ray.ray.intersectPlane(plane, hit)) { K.rig.worldToLocal(hit); x = hit.x; y = hit.y; z = 1.6; tilt = -0.12; }
      } else {
        const lift = same(selected, s) ? 0.75 + Math.sin(t * 3) * 0.05 : same(hover, s) ? 0.2 : 0;
        const travel = Math.hypot(s.x - c.position.x, s.y - c.position.y);
        z += lift + Math.min(travel, 2) * 0.6;
        tilt = same(selected, s) ? -0.16 : 0;
      }
      const k = reduced ? 1 : Math.min(1, dt * (id === dragId ? 22 : 9));
      c.position.x += (x - c.position.x) * k;
      c.position.y += (y - c.position.y) * k;
      c.position.z += (z - c.position.z) * k;
      c.rotation.x += (tilt - c.rotation.x) * k;
    }

    // bay lights and drop targets
    const holding = dragId || (selected && inv[selected.zone][selected.i]);
    for (const s of slots) {
      const ring = (s.zone === 'active' ? K.bays[s.i] : K.pockets[s.i]).ring;
      const accepts = holding && (s.zone === 'storage' || (s.i === 0) === (holding === 'ai'));
      const held = drag?.moved ? drag.from : selected;
      ring.visible = !!accepts && !same(held, s);
      ring.material.opacity = same(hover, s) ? 1 : 0.35 + 0.25 * Math.sin(t * 4);
    }
    K.bays.forEach((bay, i) => {
      const id = inv.active[i];
      bay.led.material.emissive.set(id ? CARDS[id].color : 0xff7a1a);
      bay.led.material.emissiveIntensity = id ? 2.4 : 0.4 + 0.4 * Math.sin(t * 2.5);
    });
    pressed = Math.max(0, pressed - dt);
    K.swap.position.z = 0.33 - (pressed > 0 ? 0.08 : 0);
    K.alarm.intensity = state.flags.externalWiringRepaired ? 0.2 : 0.8 + 0.7 * Math.sin(t * 2.6);

    if ((screenTimer -= dt) <= 0) { screenTimer = 1 / 8; drawScreen(K.screenTex, { t, message: message || idle(), warn, areaOf }); }

    K.camera.updateMatrixWorld();
    for (const s of slots) project(s.btn, s.x, s.y, s.z, CARD_W, CARD_H);
    if (!swapBtn.hidden) project(swapBtn, -1.55, -1.18, 0.46, 2.3, 0.44);
    K.renderer.render(K.scene, K.camera);
  }
  requestAnimationFrame(frame);
}