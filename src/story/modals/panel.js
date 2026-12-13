// The distribution panel as an open breaker cabinet. The 3D scene is the picture;
// transparent buttons projected over it are the controls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { getPanelBreakerHint, getPanelWireHint } from '../../core/nova.js';
import { f, nova, allSystemsRestored } from '../helpers.js';
import { celebrate } from './reward.js';

const COLORS = { Red: '#ff5a46', Blue: '#3f9fe0', Yellow: '#ffc23d', Cyan: '#5ff0e0' };
const PORTS = ['P1', 'P2', 'P3', 'P4'];
const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';

const ROW_Y = [-0.55, -1.4, -2.25, -3.1];
const TERM_X = -4.6, LOOSE_X = -2.5, PORT_X = 0.75;
const leverX = (i, n) => -1.95 + (i - (n - 1) / 2) * Math.min(1.4, 6.2 / n);
const LEVER_Y = 1.35;

const CSS = `
.pp{position:fixed;inset:0;z-index:50;overflow:hidden;user-select:none;touch-action:none;background:rgba(1,4,8,.93)}
.pp canvas.scene{position:absolute;inset:0;width:100%;height:100%;display:block}
.pp .hit{position:absolute;margin:0;padding:0;border:0;background:transparent;color:transparent;font-size:0;min-width:0;cursor:pointer}
.pp .hit:hover:not(:disabled){background:transparent}
.pp .hit:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pp .hit:disabled{cursor:default}
.pp .back{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:12px;background:none;border:0;cursor:pointer;
  color:#9ab6c4;font:600 15px ${FONT};letter-spacing:.16em;text-transform:uppercase;text-shadow:0 1px 4px #000}
.pp .back:hover{color:#fff}
.pp .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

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
const disc = (p, r, len, mat, x, y, z, seg = 28) => {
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

function build(leverCount) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = 'scene';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030507);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const steel = std(0x8d969c, 0.32, 0.92), dark = std(0x161b20, 0.6, 0.6), rubber = std(0x0b0d0f, 0.9, 0.05);

  let s = 9;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grime = canvasTex(1024, 660, (g, w, h) => {
    g.fillStyle = '#4a5157'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${rand() < 0.55 ? '0,0,0' : '255,255,255'},${rand() * 0.07})`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 24, 1 + rand() * 2);
    }
    for (const [x, y] of [[560, 120], [80, 560], [900, 600]]) { // scorch marks
      const grad = g.createRadialGradient(x, y, 0, x, y, 150);
      grad.addColorStop(0, 'rgba(8,4,2,.65)'); grad.addColorStop(1, 'rgba(8,4,2,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    }
  });
  slab(scene, 30, 18, 0.4, 0.1, std(0x191e22, 0.8, 0.5), 0, 0, -1);
  slab(scene, 12.3, 8.0, 0.4, 0.18, std(0xffffff, 0.6, 0.55, { map: grime, bumpMap: grime, bumpScale: 0.6 }), 0, 0, -0.5);
  for (const x of [-5.9, 5.9]) for (const y of [-3.75, 3.75]) disc(scene, 0.12, 0.12, steel, x, y, -0.25, 6);
  plate(scene, 4.6, 0.36, -1.95, 3.55, -0.27, words('POWER DISTRIBUTION  ·  BUS B', '#d5dee3'));
  plate(scene, 1.7, 0.22, -5.0, -0.04, -0.27, words('LEADS', '#8fa0aa'));
  plate(scene, 1.7, 0.22, PORT_X + 0.3, -0.04, -0.27, words('PORTS', '#8fa0aa'));
  slab(scene, 7.6, 0.05, 0.06, 0.02, rubber, -1.95, 0.14, -0.29);

  // breakers: an indicator lamp over a throw lever
  const levers = Array.from({ length: leverCount }, (_, i) => {
    const x = leverX(i, leverCount);
    disc(scene, 0.27, 0.12, steel, x, 2.8, -0.24);
    const lampMat = std(0x20282d, 0.2, 0.1, { emissive: 0x000000 });
    mesh(scene, new THREE.SphereGeometry(0.19, 18, 12), lampMat, x, 2.8, -0.14);
    slab(scene, 0.95, 1.75, 0.16, 0.07, dark, x, LEVER_Y, -0.24);
    slab(scene, 0.16, 1.35, 0.05, 0.02, rubber, x, LEVER_Y, -0.14);
    const arm = new THREE.Group();
    arm.position.set(x, LEVER_Y, -0.1);
    scene.add(arm);
    mesh(arm, new THREE.CylinderGeometry(0.09, 0.09, 0.95, 14), steel, 0, 0, 0.45).rotation.x = Math.PI / 2;
    slab(arm, 0.56, 0.3, 0.34, 0.12, std(0xb5301f, 0.4, 0.35), 0, 0, 1.0);
    disc(scene, 0.17, 0.62, steel, x, LEVER_Y, -0.1).rotation.set(0, 0, Math.PI / 2);
    return { x, arm, lampMat, tag: plate(scene, 1.0, 0.24, x, 0.33, -0.2) };
  });

  // wiring: fixed terminals on the left, sockets on the right
  const leads = Object.entries(COLORS).map(([name, color], i) => {
    const y = ROW_Y[i];
    slab(scene, 1.25, 0.62, 0.5, 0.1, dark, TERM_X, y, -0.05);
    slab(scene, 0.16, 0.62, 0.54, 0.05, std(color, 0.4, 0.3, { emissive: color, emissiveIntensity: 0.25 }), TERM_X - 0.66, y, -0.04);
    plate(scene, 1.05, 0.36, TERM_X, y, 0.215, words(name.toUpperCase(), '#f0f4f6'));
    const cableMat = std(color, 0.45, 0.15, { emissive: color, emissiveIntensity: 0.06 });
    const cable = mesh(scene, new THREE.BufferGeometry(), cableMat);
    const plug = new THREE.Group();
    scene.add(plug);
    const body = mesh(plug, new THREE.CylinderGeometry(0.19, 0.19, 0.62, 24), steel);
    body.rotation.z = Math.PI / 2;
    mesh(plug, new THREE.CylinderGeometry(0.23, 0.23, 0.2, 24), std(color, 0.4, 0.2, { emissive: color, emissiveIntensity: 0.35 }), -0.16, 0, 0).rotation.z = Math.PI / 2;
    for (const dy of [-0.07, 0.07]) mesh(plug, new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), std(0xd9b45a, 0.3, 1), 0.4, dy, 0).rotation.z = Math.PI / 2;
    const pulse = mesh(scene, new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    pulse.visible = false;
    return { name, color, i, cable, cableMat, plug, pulse, curve: null, key: '' };
  });
  const ports = PORTS.map((id, i) => {
    const y = ROW_Y[i];
    slab(scene, 1.0, 0.66, 0.55, 0.1, steel, PORT_X + 0.35, y, -0.08);
    disc(scene, 0.24, 0.1, rubber, PORT_X + 0.35, y, 0.2);
    const ledMat = std(0x222222, 0.3, 0, { emissive: 0x000000 });
    disc(scene, 0.08, 0.08, ledMat, PORT_X + 1.12, y, 0.02);
    plate(scene, 0.5, 0.34, PORT_X + 1.55, y, -0.2, words(id, '#d5dee3', 0.8));
    const ring = mesh(scene, new THREE.TorusGeometry(0.38, 0.028, 8, 40), new THREE.MeshBasicMaterial({ color: '#9ff4ff', transparent: true, toneMapped: false }), PORT_X + 0.35, y, 0.34);
    return { id, i, y, ledMat, ring };
  });

  // NOVA's readout and its two hint keys
  slab(scene, 3.55, 3.0, 0.3, 0.12, steel, 4.1, 1.95, -0.2);
  slab(scene, 3.36, 2.8, 0.1, 0.05, rubber, 4.1, 1.95, -0.03);
  const screen = plate(scene, 3.24, 2.68, 4.1, 1.95, 0.04);
  const keys = [['BREAKER HINT', 0.0], ['WIRING HINT', -0.65]].map(([label, y]) => {
    const g = new THREE.Group();
    g.position.set(4.1, y, -0.1);
    scene.add(g);
    slab(g, 2.7, 0.5, 0.3, 0.1, std(0x1d5566, 0.45, 0.5), 0, 0, 0);
    plate(g, 2.4, 0.32, 0, 0, 0.16, words(label, '#d8f8ff'));
    return { g, label, y, press: 0 };
  });

  // main switch
  slab(scene, 3.0, 2.25, 0.18, 0.1, dark, 4.1, -2.35, -0.24);
  for (let i = -6; i <= 6; i++) slab(scene, 0.13, 0.22, 0.03, 0.01, std(i % 2 ? 0x15171a : 0xd7a21f, 0.6, 0.2), 4.1 + i * 0.22, -1.33, -0.13);
  plate(scene, 2.2, 0.3, 4.1, -3.68, -0.27, words('MAIN ENGAGE', '#ffd9a0'));
  const main = new THREE.Group();
  main.position.set(4.1, -2.3, -0.1);
  scene.add(main);
  for (const x of [-0.75, 0.75]) mesh(main, new THREE.CylinderGeometry(0.1, 0.1, 1.05, 16), steel, x, 0, 0.5).rotation.x = Math.PI / 2;
  mesh(main, new THREE.CylinderGeometry(0.24, 0.24, 1.9, 28), std(0xc0261a, 0.35, 0.35), 0, 0, 1.05).rotation.z = Math.PI / 2;

  const hemi = new THREE.HemisphereLight(0xc9d6e2, 0x241a12, 0.7);
  const key = new THREE.DirectionalLight(0xfff0dc, 1.6);
  key.position.set(-4, 5, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6 });
  key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  const red = new THREE.PointLight(0xff3020, 6, 12, 1.5);
  red.position.set(-5, 2, 2.5);
  const surge = new THREE.PointLight(0x8dffc4, 0, 18, 1.2);
  surge.position.set(0, 0, 3.5);
  scene.add(hemi, key, red, surge);

  return { renderer, scene, camera, levers, leads, ports, screen, keys, main, hemi, key, red, surge, leverCount };
}

export function openPanelPuzzle(game) {
  sfx.click();
  ui.openModal('Distribution panel', (body) => mount(body, game));
}

function mount(body, game) {
  if (!document.getElementById('pp-css')) {
    const style = document.createElement('style');
    style.id = 'pp-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const count = state.panelLevers.length;
  if (!kit || kit.leverCount !== count) { kit?.renderer.dispose(); kit = build(count); }
  const K = kit;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Levers start opposite to the target; every lead starts unplugged.
  const levers = state.panelLevers.map((v) => (v === 'UP' ? 'DOWN' : 'UP'));
  const wires = { Red: null, Blue: null, Yellow: null, Cyan: null };
  const onePerPort = new Set(Object.values(state.panelWireMap)).size === Object.keys(COLORS).length;

  let held = null, drag = null, solved = null, reported = false, mainPull = 0, pulled = false, shake = 0;
  const pointer = new THREE.Vector2();

  const root = document.createElement('div');
  root.className = 'pp';
  const live = document.createElement('div');
  live.className = 'sr';
  live.setAttribute('role', 'status');
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'back'; back.textContent = 'Esc · Step back';
  back.onclick = ui.closeModal;
  root.append(K.renderer.domElement, live, back);
  body.replaceChildren(root);

  function say(title, text, color = '#8fe8ff') {
    live.textContent = `${title}. ${text}`;
    redraw(K.screen, (g, w, h) => {
      g.fillStyle = '#03121a'; g.fillRect(0, 0, w, h);
      g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillStyle = color; g.font = `700 36px ${FONT}`; g.fillText(title, 24, 20, w - 48);
      g.fillRect(24, 66, w - 48, 3);
      // shrink until the whole hint fits
      let size = 38, lines;
      do {
        size -= 2;
        g.font = `500 ${size}px ${FONT}`;
        lines = [''];
        for (const word of String(text).split(/\s+/)) {
          const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
          if (g.measureText(next).width > w - 48 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
        }
      } while (size > 18 && lines.length * size * 1.18 > h - 96);
      g.fillStyle = '#e4f6fb';
      lines.forEach((l, i) => g.fillText(l, 24, 86 + i * size * 1.18, w - 48));
      g.fillStyle = 'rgba(0,0,0,.2)';
      for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5);
    });
  }

  const matched = (i) => levers[i] === state.panelLevers[i];

  function labels() {
    K.levers.forEach((lv, i) => {
      redraw(lv.tag, words(`L${i + 1} · ${levers[i]}`, '#d5dee3', 0.7));
      leverBtns[i].setAttribute('aria-label', `Lever ${i + 1}: ${levers[i]}, lamp ${matched(i) ? 'lit' : 'dark'}`);
    });
    K.leads.forEach((l) => leadBtns[l.i].setAttribute('aria-label', `${l.name} lead, ${wires[l.name] || 'unplugged'}`));
    K.ports.forEach((p) => portBtns[p.i].setAttribute('aria-label', `Port ${p.id}`));
  }

  function plugIn(name, port) {
    if (onePerPort) for (const other in wires) if (wires[other] === port) wires[other] = null;
    wires[name] = port;
    held = null;
    sfx.install?.();
    labels();
    live.textContent = `${name} lead in ${port}`;
  }
  const inPort = (id) => Object.keys(wires).filter((n) => wires[n] === id).at(-1);

  function pickLead(name) {
    held = held === name ? null : name;
    if (held) wires[held] = null;
    sfx.click();
    labels();
  }
  function usePort(id) {
    if (held) return plugIn(held, id);
    const there = inPort(id);
    if (there) pickLead(there);
  }

  // ---------- engage ----------
  function report() {
    if (reported) return;
    reported = true;
    ui.toast('Distribution panel restored!');
    ui.say([nova(allSystemsRestored()
      ? 'Distribution panel online! All systems are restored — head to the cockpit Comms console to contact Earth.'
      : 'Engineering distribution panel online!')]);
  }

  function engage() {
    if (solved) return;
    pulled = true;
    sfx.click();
    let problem = null;
    if (!state.inventory.active.includes('repair')) problem = 'Repair Protocol must remain installed in the wrist computer (I).';
    else if (!levers.every((_, i) => matched(i))) problem = 'Not all 5 breaker lights are lit. Check NOVA’s breaker hint.';
    else if (!Object.keys(COLORS).every((c) => wires[c] === state.panelWireMap[c])) problem = 'Wiring mismatch. Check NOVA’s wiring hint.';
    if (problem) {
      // the switch kicks back
      setTimeout(() => { pulled = false; shake = 0.55; sfx.denied(); say('BREAKER TRIPPED', problem, '#ff6a50'); }, 260);
      return;
    }
    solved = { t: 0, lamps: 0, ports: 0, surged: false, shown: false };
    held = drag = null;
    root.querySelectorAll('.hit').forEach((b) => { b.disabled = true; });
    back.hidden = true;
    f.panelRepaired = true;
    game.engineering.repairPanel();
    if (allSystemsRestored()) game.cockpit.setDamaged(false);
    sfx.install?.();
    shake = 0.5;
    say('ENGAGING', 'Stand by.', '#ffc86b');
  }

  // ---------- controls ----------
  const controls = [];
  const button = (label, box, onUse) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hit'; b.textContent = label;
    b.setAttribute('aria-label', label);
    b.onclick = (e) => { if (e.detail === 0 || !b.byPointer) onUse(); };
    root.append(b);
    controls.push({ b, box });
    return b;
  };
  const leverBtns = K.levers.map((lv, i) => button(`Lever ${i + 1}`, [lv.x, LEVER_Y, 0.6, 1.1, 1.9], () => {
    levers[i] = levers[i] === 'UP' ? 'DOWN' : 'UP';
    sfx.click();
    labels();
  }));
  const leadBtns = K.leads.map((l) => button(l.name, [-3.35, ROW_Y[l.i], 0.3, 3.9, 0.8], () => pickLead(l.name)));
  const portBtns = K.ports.map((p) => button(p.id, [PORT_X + 0.55, p.y, 0.3, 2.1, 0.8], () => usePort(p.id)));
  const hint = (i, label, fetchHint) => {
    const b = button(label, [4.1, K.keys[i].y, 0.1, 2.7, 0.5], async () => {
      b.disabled = true;
      K.keys[i].press = 0.2;
      sfx.click();
      say('NOVA', `Reading ${i ? 'wiring schematic' : 'breaker diagnostics'}...`);
      const text = await fetchHint();
      if (solved) return;
      b.disabled = false;
      say('NOVA', text);
      sfx.wrist();
    });
  };
  hint(0, 'Ask NOVA about the breakers', getPanelBreakerHint);
  hint(1, 'Ask NOVA about the wiring', getPanelWireHint);
  button('Engage distribution panel', [4.1, -2.3, 0.95, 2.3, 1.2], engage);

  // drag a lead from its terminal, or out of a port, onto a port
  const under = (e, list) => list.findIndex((b) => {
    const r = b.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
  [...leadBtns, ...portBtns].forEach((b, n) => {
    b.onpointerdown = (e) => {
      b.byPointer = false;
      if (e.button || solved) return;
      const name = n < 4 ? K.leads[n].name : inPort(PORTS[n - 4]);
      if (!name || (n >= 4 && held)) return;
      b.byPointer = true;
      drag = { name, from: n, x: e.clientX, y: e.clientY, moved: false };
    };
  });
  root.onpointermove = (e) => {
    pointer.set((e.clientX / root.clientWidth) * 2 - 1, -(e.clientY / root.clientHeight) * 2 + 1);
    if (drag && !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
      drag.moved = true; held = drag.name; wires[held] = null; labels(); sfx.click();
    }
  };
  root.onpointerup = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    const port = under(e, portBtns);
    if (d.moved) {
      if (port >= 0) plugIn(d.name, PORTS[port]); else { held = null; labels(); }
    } else if (d.from < 4) pickLead(d.name);
    else usePort(PORTS[d.from - 4]);
  };
  root.onpointercancel = () => { drag = null; held = null; };

  say('BUS B OFFLINE', 'Light every breaker lamp, plug each lead into its port, then pull the main switch.');
  labels();

  // start pose
  for (const l of K.leads) { l.plug.position.set(LOOSE_X, ROW_Y[l.i] - 0.18, 0.3); l.key = ''; l.pulse.visible = false; }
  K.levers.forEach((lv, i) => { lv.arm.rotation.x = levers[i] === 'UP' ? -0.62 : 0.62; });
  K.main.rotation.x = -0.62;

  let W = 0, H = 0, t = 0, last = performance.now();
  const v = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.8), hit = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    v.set(x, y, z).project(K.camera);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  };

  function frame(now) {
    if (!root.isConnected || !root.getClientRects().length) {
      if (solved) report(); // closed during the payoff: still tell the player
      return;
    }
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
    const dist = Math.max(4.25 / tan, 6.35 / (tan * K.camera.aspect));
    const sway = reduced ? 0 : 1;
    shake *= Math.exp(-dt * 5);
    K.camera.position.set(
      pointer.x * 0.5 * sway + (Math.random() - 0.5) * shake * 0.35 * sway,
      -dist * 0.09 + pointer.y * 0.3 * sway + (Math.random() - 0.5) * shake * 0.35 * sway,
      dist,
    );
    K.camera.lookAt(0, -0.1, 0);

    // ---------- payoff: dark beat, lamps, current down the leads, surge ----------
    let power = 0;
    if (solved) {
      solved.t += dt;
      const T = reduced ? 9 : solved.t;
      while (solved.lamps < count && T > 0.55 + solved.lamps * 0.16) { solved.lamps++; sfx.click(); }
      K.leads.forEach((l, i) => {
        const u = (T - 1.45 - i * 0.14) / 0.55;
        l.pulse.visible = u > 0 && u < 1 && !!l.curve;
        if (l.pulse.visible) l.pulse.position.copy(l.curve.getPoint(u));
        l.cableMat.emissiveIntensity = u > 0 ? 0.9 : 0.06;
      });
      while (solved.ports < 4 && T > 2.0 + solved.ports * 0.14) { solved.ports++; sfx.click(); }
      if (!solved.surged && T > 2.6) {
        solved.surged = true; shake = 0.8; sfx.complete();
        say('BUS B ONLINE', 'Current is flowing to every branch.', '#6dffb0');
      }
      power = solved.surged ? 1 : 0;
      if (!solved.shown && T > 3.3) {
        solved.shown = true;
        celebrate(root, {
          title: 'Power restored',
          justRestored: 'panelRepaired',
          onContinue: () => { ui.closeModal(); report(); },
        });
      }
    }
    const dip = solved && !solved.surged ? 0.3 : 1;
    K.hemi.intensity = (0.7 + power * 0.6) * dip;
    K.key.intensity = (1.6 + power * 0.8) * dip;
    K.scene.environmentIntensity = (0.3 + power * 0.25) * dip;
    K.red.intensity = power ? 0 : 3 + 4 * Math.max(0, Math.sin(t * 2.6));
    K.surge.intensity = power ? 10 + 60 * Math.max(0, 1 - (solved.t - 2.6) * 1.8) : 0;

    // ---------- moving parts ----------
    K.levers.forEach((lv, i) => {
      const goal = levers[i] === 'UP' ? -0.62 : 0.62;
      lv.arm.rotation.x += (goal - lv.arm.rotation.x) * (reduced ? 1 : Math.min(1, dt * 16));
      const on = solved ? i < solved.lamps : matched(i);
      lv.lampMat.emissive.set(on ? 0x4dff9a : 0x000000);
      lv.lampMat.emissiveIntensity = on ? 1.8 + power * 1.2 : 0;
    });
    mainPull += ((pulled ? 1 : 0) - mainPull) * (reduced ? 1 : Math.min(1, dt * 14));
    K.main.rotation.x = -0.62 + mainPull * 1.24;
    for (const k of K.keys) { k.press = Math.max(0, k.press - dt); k.g.position.z = -0.1 - (k.press > 0 ? 0.1 : 0); }

    for (const l of K.leads) {
      let x = LOOSE_X, y = ROW_Y[l.i] - 0.18, z = 0.3;
      if (held === l.name) {
        if (!drag && !matchMedia('(hover: hover)').matches) { x = LOOSE_X + 0.5; z = 1; }
        else {
          ray.setFromCamera(pointer, K.camera);
          if (ray.ray.intersectPlane(plane, hit)) { x = THREE.MathUtils.clamp(hit.x, -3.6, 2.2); y = THREE.MathUtils.clamp(hit.y, -3.7, 0.2); z = 0.8; }
        }
      } else if (wires[l.name]) {
        const p = K.ports[PORTS.indexOf(wires[l.name])];
        x = PORT_X - 0.02; y = p.y; z = 0.24;
      }
      const k = reduced ? 1 : Math.min(1, dt * (held === l.name ? 20 : 11));
      l.plug.position.x += (x - l.plug.position.x) * k;
      l.plug.position.y += (y - l.plug.position.y) * k;
      l.plug.position.z += (z - l.plug.position.z) * k;
      const key = l.plug.position.toArray().map((n) => n.toFixed(2)).join();
      if (key !== l.key) { // rebuild the cable only when its plug moves
        l.key = key;
        const a = new THREE.Vector3(TERM_X + 0.62, ROW_Y[l.i], 0);
        const b = l.plug.position.clone().add(new THREE.Vector3(-0.3, 0, 0));
        const sag = wires[l.name] ? 0.28 : 0.42;
        l.curve = new THREE.CubicBezierCurve3(a, a.clone().add(new THREE.Vector3(1.4, -sag, 0.55)), b.clone().add(new THREE.Vector3(-1.4, -sag, 0.4)), b);
        l.cable.geometry.dispose();
        l.cable.geometry = new THREE.TubeGeometry(l.curve, 24, 0.095, 8);
      }
    }
    K.ports.forEach((p) => {
      const name = inPort(p.id);
      const on = solved ? p.i < solved.ports : !!name;
      p.ledMat.emissive.set(!on ? 0x000000 : solved ? 0x4dff9a : 0xffc23d); // amber: seated, green: powered
      p.ledMat.emissiveIntensity = on ? 2.4 : 0;
      p.ring.visible = !!held;
      p.ring.material.opacity = 0.45 + 0.4 * Math.sin(t * 5);
    });

    K.camera.updateMatrixWorld();
    for (const { b, box: [x, y, z, w, h] } of controls) {
      const [x0, y0] = toScreen(x - w / 2, y + h / 2, z), [x1, y1] = toScreen(x + w / 2, y - h / 2, z);
      Object.assign(b.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    }
    K.renderer.render(K.scene, K.camera);
  }
  requestAnimationFrame(frame);
}