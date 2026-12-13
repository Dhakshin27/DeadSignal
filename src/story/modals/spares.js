// Unlocked spares compartment: a physical 3D open engineering binder and the Repair Protocol card.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { collectCard, CARDS } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova, speak } from '../helpers.js';

const MANUAL_PAGES = [
  'KESTREL OSV-7 FLIGHT & MAINTENANCE COMPENDIUM (REV 4.8 · DOC-9941-B)\n\nMIL-STD-1553B BUS TELEMETRY: Unauthorized servicing of Class-II pressurized bulkheads, 400 Hz three-phase DC umbilicals, or regenerative thermal manifolds without encrypted telemetry verification voids hull-integrity certification.\n\nSECTION 1.1 · SCOPE: This compendium governs emergency post-impact recovery across Cockpit Bus A, EVA Airlock MK-IV, Coolant Loop B, and Engineering Distribution Bus B. Under low-O2 conditions, manual cross-referencing is discouraged; install the Repair Protocol ROM into the shared wrist unit for NOVA parsing.',
  'SECTION 1.2 · SYSTEM DEPENDENCY MATRIX & SAFETY INTERLOCKS\n\nAll shipboard subsystems share a hierarchical fault-isolation tree. Restoring Bus B distribution breakers prior to verifying exterior umbilical phase continuity risks cascading inverter latch-up. Likewise, energizing primary avionics without active ethylene-glycol circulation induces core junction thermal runaway.\n\nCREW PROTOCOL: Two-person verification is mandatory for pressure-boundary interventions. Maintain continuous wrist-link telemetry between EVA and interior specialists at all times.',
  'SECTION 2.1 · EVA AIRLOCK HYDRAULICS (INTERLOCK MK-IV)\n\nThe outer EVA hatch actuator relies on a dual-solenoid differential cam lock rated at 210 kPa ± 2% nominal holding pressure. Following micrometeoroid or orbital-debris impact, structural spar fragments frequently wedge between the outer leaf flange and the titanium cam ring.\n\nHAZARD: Applying unassisted exterior torque against a pressurized cam lock will shear the Viton primary O-ring seal, resulting in instantaneous cabin depressurization and irreversible latch seizure.',
  'SECTION 2.2 · DUAL-OPERATOR UNJAM & REPRESSURIZATION SEQUENCE\n\nStep A (Interior): Specialist inside Cockpit must engage the Airlock Hydraulic Override manifold to bleed residual latch backpressure and equalize differential solenoids to 210 kPa.\n\nStep B (Exterior): Only after interior manifold priming is confirmed via shared wrist telemetry may the EVA specialist apply manual extraction force to clear the outer spar obstruction. Attempting extraction out of sequence triggers automatic mechanical lock-out.',
  'SECTION 3.1 · EXTERNAL POWER COUPLING (UMBILICAL BUS A)\n\nHull-mounted umbilical Bus A routes 400 Hz solar-array feed through three high-ampacity insulated conductors (Red Phase-A, Blue Phase-B, Yellow Phase-C) to bulkhead terminals T1, T2, and T3.\n\nARC-FAULT PROTECTION: Reversing or cross-phasing any two conductors across Bus A induces an immediate zero-crossing phase-angle fault, tripping the main solid-state contactor and permanently fusing the terminal lug.',
  'SECTION 3.2 · CONDUCTOR PINOUT ENCRYPTION & ROM DECODING\n\nPer Orbital Fleet Security Directive 19-C, factory umbilical harnesses are field-keyed uniquely per hull serial number during orbital commissioning. Static diagrams in printed manuals are intentionally omitted to prevent unauthorized hot-wiring.\n\nPROCEDURE: Vessel-specific conductor-to-terminal assignments are stored exclusively inside the encrypted Repair Protocol ROM. Keep Repair Protocol seated in the shared wrist bay while servicing the hull coupling so NOVA can resolve live phase assignments.',
  'SECTION 4.1 · THERMODYNAMICS & WHY COOLANT IS CRITICAL\n\nContinuous operation of orbital avionics, CO2 amine scrubbers, and Bus B solid-state inverters rejects approximately 14.2 kW of steady-state waste heat into the aft equipment bay.\n\nTHERMAL RUNAWAY: In vacuum, radiative dissipation through the hull skin alone is insufficient. Without active convective heat transport, core silicon junction temperatures exceed 145°C within 18 minutes, causing solder reflow, electrolyte boil-off, and permanent inverter destruction.',
  'SECTION 4.2 · COOLANT LOOP B DUAL-FLUID ARCHITECTURE\n\nMaintenance 04 houses two physically distinct but cross-linked fluid circuits: (1) Primary sub-cooled ethylene-glycol intake feeding the Reactor Core Heat Exchanger, and (2) Secondary superheated Sodium-Potassium (NaK) exhaust returning waste heat to the external radiator Vent.\n\nCRITICAL ISOLATION RULE: Glycol and NaK streams must remain strictly segregated across all manifold junctions. Allowing streams to contact in any shared pipe causes violent exothermic flash-vaporization, spiking loop pressure past 900 kPa.',
  'SECTION 4.3 · MANIFOLD VALVES & IR THERMAL SPECTROSCOPY\n\nSix rotary handwheels (V1–V6) govern primary intake rails, core/vent discharge rails, and emergency crossover bypasses. Because exterior pipe jackets are thermally insulated with identical brushed inconel cladding, fluid identity and flow direction are visually indistinguishable to the naked eye.\n\nPROCEDURE: Seat the Thermal Vision IR module in the wrist computer to resolve spectral temperature gradients, route intake coolant to Core, route exhaust heat to Vent, and seal all crossover junctions.',
  'SECTION 5.1 · DISTRIBUTION PANEL (BUS B) BREAKER LATCHES\n\nThe upper bay of Engineering Distribution Panel B contains five magneto-thermal breaker latches (L1–L5) wired in series with the main bus contactor. Each latch employs a bi-stable UP/DOWN polarity shunt calibrated to the vessel’s active load profile.\n\nFAULT RESPONSE: Pulling the main Bus B engagement throw while any single breaker indicator lamp remains unlit trips the under-voltage relay, kicking the main handle back to safe-off.',
  'SECTION 5.2 · BRANCH FEEDER WIRING & POLARITY MATCHING\n\nThe lower bay terminates four color-coded branch feeders (Red, Blue, Yellow, Cyan) into four keyed bus ports (P1–P4). Each feeder carries a distinct harmonic impedance matched to its downstream subsystem.\n\nPROCEDURE: Because per-vessel breaker polarities and branch port assignments are dynamically keyed in firmware, consult NOVA with the Repair Protocol ROM installed to verify both breaker sequence and feeder-to-port routing before throwing the main switch.',
  'SECTION 6.0 · DIAGNOSTIC INDEX & EARTH COMMS HANDSHAKE\n\n428 sub-routines archived (Ref: KST-DIAG-001 through KST-DIAG-428). Once Hull Power Bus A, EVA Airlock MK-IV, Coolant Loop B, and Distribution Panel Bus B all report nominal telemetry, the Cockpit Comms Array automatically unlocks carrier-wave acquisition.\n\nFINAL STEP: Return to the Cockpit Comms Console to transmit full vessel telemetry to Earth Control. Install the Repair Protocol ROM on the right tray into your wrist computer (I) for NOVA’s concise action summary.',
];

const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
const CSS = `
.sp{position:fixed;inset:0;z-index:50;overflow:hidden;user-select:none;background:rgba(1,4,8,.93)}
.sp canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sp .hit{position:absolute;margin:0;padding:0;border:0;background:transparent;color:transparent;font-size:0;min-width:0;cursor:pointer}
.sp .hit:hover:not(:disabled){background:transparent}
.sp .hit:focus-visible{outline:2px solid #fff;outline-offset:2px}
.sp .hit:disabled{cursor:default}
.sp .back{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:14px;background:none;border:0;cursor:pointer;
  color:#9ab6c4;font:600 15px ${FONT};letter-spacing:.16em;text-transform:uppercase;text-shadow:0 1px 4px #000}
.sp .back:hover{color:#fff}
.sp .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw?.(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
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
function plate(parent, w, h, x, y, z, draw) {
  const tex = canvasTex(Math.round(w * 150), Math.round(h * 150), draw);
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

let kit = null;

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

  const steel = std(0x889198, 0.34, 0.9), dark = std(0x161b20, 0.6, 0.6), rubber = std(0x0d1013, 0.9, 0.05);
  slab(scene, 28, 16, 0.4, 0.1, std(0x1a2026, 0.8, 0.45), 0, 0, -0.9);
  slab(scene, 11.8, 7.2, 0.4, 0.18, std(0x283038, 0.65, 0.55), 0, 0, -0.45);
  slab(scene, 4.4, 0.42, 0.1, 0.05, dark, 0, 3.05, -0.2);
  plate(scene, 4.2, 0.3, 0, 3.05, -0.14, (g, w, h) => {
    g.fillStyle = '#d5dee3'; g.font = `600 ${h * 0.68}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SPARES LOCKER  ·  TECH MANUAL', w / 2, h / 2);
  });

  // Open 3D technical binder on the left
  const book = new THREE.Group();
  book.position.set(-1.35, -0.05, 0);
  scene.add(book);
  slab(book, 6.9, 5.1, 0.22, 0.06, std(0x2d353c, 0.7, 0.25), 0, 0, -0.14); // binder cover
  const paper = std(0xe6e1d3, 0.9, 0.02);
  const pageL = slab(book, 3.18, 4.75, 0.28, 0.02, paper, -1.66, 0, 0.04);
  pageL.rotation.y = 0.06;
  const pageR = slab(book, 3.18, 4.75, 0.28, 0.02, paper, 1.66, 0, 0.04);
  pageR.rotation.y = -0.06;
  for (let i = -3; i <= 3; i++) {
    mesh(book, new THREE.TorusGeometry(0.16, 0.025, 8, 16), steel, 0, i * 0.6, 0.18).rotation.y = Math.PI / 2;
  }
  const texL = plate(pageL, 2.95, 4.45, 0, 0, 0.145);
  const texR = plate(pageR, 2.95, 4.45, 0, 0, 0.145);

  // Prev / Next physical tabs below the binder
  const tabMat = std(0x1f2b35, 0.45, 0.6);
  const prevTab = slab(book, 1.5, 0.46, 0.14, 0.05, tabMat, -1.65, -2.78, 0.06);
  plate(prevTab, 1.3, 0.28, 0, 0, 0.075, (g, w, h) => {
    g.fillStyle = '#8fe8ff'; g.font = `700 ${h * 0.7}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('‹ PREV PAGE', w / 2, h / 2);
  });
  const nextTab = slab(book, 1.5, 0.46, 0.14, 0.05, tabMat, 1.65, -2.78, 0.06);
  plate(nextTab, 1.3, 0.28, 0, 0, 0.075, (g, w, h) => {
    g.fillStyle = '#8fe8ff'; g.font = `700 ${h * 0.7}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('NEXT PAGE ›', w / 2, h / 2);
  });

  // Card tray & 3D Repair Protocol card on the right
  const trayX = 3.75, trayY = -0.15;
  slab(scene, 2.8, 3.6, 0.28, 0.1, dark, trayX, trayY, -0.12);
  slab(scene, 2.3, 1.8, 0.14, 0.06, rubber, trayX, trayY + 0.25, 0.01);
  plate(scene, 2.3, 0.26, trayX, trayY + 1.4, 0.03, (g, w, h) => {
    g.fillStyle = '#ffc86b'; g.font = `600 ${h * 0.72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('REPAIR PROTOCOL ROM', w / 2, h / 2);
  });
  const led = mesh(scene, new THREE.SphereGeometry(0.08, 12, 10), std(0x111111, 0.3, 0, { emissive: 0xffc86b, emissiveIntensity: 2.2 }), trayX + 0.95, trayY - 1.3, 0.06);

  const c = CARDS.repair;
  const card = new THREE.Group();
  card.position.set(trayX, trayY + 0.25, 0.16);
  scene.add(card);
  slab(card, 2.1, 1.35, 0.14, 0.06, std(0x2b343c, 0.36, 0.85), 0, 0, 0);
  slab(card, 1.96, 1.21, 0.04, 0.02, std(0x0b1116, 0.5, 0.4), 0, 0, 0.075);
  plate(card, 1.9, 1.15, 0, 0, 0.098, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c.color + '44'); grad.addColorStop(0.65, c.color + '0a');
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    x.strokeStyle = c.color + '55'; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(w, 20 + i * 16); x.lineTo(w * 0.72 - i * 8, 20 + i * 16); x.lineTo(w * 0.66 - i * 8, 40 + i * 16); x.stroke(); }
    x.fillStyle = c.color; x.fillRect(0, 0, 10, h);
    x.font = `700 ${h * 0.42}px ${FONT}`; x.textBaseline = 'alphabetic'; x.fillText(c.tag, 24, h * 0.44);
    x.fillStyle = '#e8f2f6'; x.font = `600 ${h * 0.17}px ${FONT}`; x.fillText(c.name.toUpperCase(), 24, h * 0.67, w - 36);
    x.fillStyle = '#c9a550';
    for (let i = 0; i < 8; i++) x.fillRect(26 + i * 28, h - 24, 16, 24);
  });
  const cardGlow = mesh(card, new THREE.BoxGeometry(1.15, 0.04, 0.05), std(0x000000, 1, 0, { emissive: c.color, emissiveIntensity: 1.8 }), 0, 0.68, 0);
  cardGlow.castShadow = false;

  plate(scene, 2.3, 0.34, trayX, trayY - 0.92, 0.03, (g, w, h) => {
    g.fillStyle = '#9ab6c4'; g.font = `600 ${h * 0.54}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('CLICK CARD TO COLLECT', w / 2, h / 2);
  });

  const hemi = new THREE.HemisphereLight(0xc9d6e2, 0x241a12, 0.85);
  const key = new THREE.DirectionalLight(0xfff1dc, 1.5);
  key.position.set(-4, 5, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6 });
  scene.add(hemi, key);

  return { renderer, scene, camera, texL, texR, card, led, trayX, trayY };
}

function drawPage(plateMesh, text, pageNum, total) {
  redraw(plateMesh, (g, w, h) => {
    g.fillStyle = '#ebe6d8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,30,40,.14)'; g.lineWidth = 2;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#33404a'; g.font = '700 18px monospace'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(`PAGE ${pageNum}/${total}`, 26, 24);
    g.fillRect(26, 48, w - 52, 2);

    g.fillStyle = '#182026'; g.font = '500 13px monospace';
    let y = 58;
    for (const para of text.split('\n\n')) {
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (g.measureText(next).width > w - 52 && line) {
          g.fillText(line, 26, y);
          y += 17;
          line = word;
        } else {
          line = next;
        }
      }
      if (line) { g.fillText(line, 26, y); y += 17; }
      y += 8;
    }
  });
}

export function openSparesLocker() {
  if (f.repairProtocolFound) return speak('Nothing else useful inside the spares compartment.');
  sfx.click();
  ui.openModal('Spares & repair manual', (body) => mount(body));
}

function mount(body) {
  if (!document.getElementById('sp-css')) {
    const style = document.createElement('style');
    style.id = 'sp-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const K = (kit ||= build());
  let spread = 0; // 0, 2, 4
  let picked = false;
  const pointer = new THREE.Vector2();

  const root = document.createElement('div');
  root.className = 'sp';
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'back'; back.textContent = 'Esc · Step back';
  back.onclick = ui.closeModal;
  root.append(K.renderer.domElement, back);
  body.replaceChildren(root);
  root.onpointermove = (e) => pointer.set((e.clientX / root.clientWidth) * 2 - 1, -(e.clientY / root.clientHeight) * 2 + 1);

  const renderSpread = () => {
    drawPage(K.texL, MANUAL_PAGES[spread], spread + 1, MANUAL_PAGES.length);
    drawPage(K.texR, MANUAL_PAGES[spread + 1], spread + 2, MANUAL_PAGES.length);
  };
  renderSpread();
  K.card.visible = true;
  K.card.position.set(K.trayX, K.trayY + 0.25, 0.16);
  K.card.scale.setScalar(1);
  K.led.material.emissiveIntensity = 2.2;

  const controls = [];
  const btn = (label, box, onUse) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hit'; b.textContent = label;
    b.onclick = onUse;
    root.append(b);
    controls.push({ b, box });
    return b;
  };
  btn('Previous pages', [-3.0, -2.83, 0.14, 1.55, 0.5], () => {
    if (picked) return;
    spread = (spread + MANUAL_PAGES.length - 2) % MANUAL_PAGES.length;
    sfx.page();
    renderSpread();
  });
  btn('Next pages', [0.3, -2.83, 0.14, 1.55, 0.5], () => {
    if (picked) return;
    spread = (spread + 2) % MANUAL_PAGES.length;
    sfx.page();
    renderSpread();
  });
  btn('Collect Repair Protocol card', [K.trayX, K.trayY + 0.25, 0.25, 2.2, 1.45], () => {
    if (picked) return;
    picked = true;
    f.repairProtocolFound = true;
    collectCard('repair');
    sfx.pickup();
    K.led.material.emissiveIntensity = 0.2;
    setTimeout(() => {
      if (!root.isConnected) return;
      ui.closeModal();
      ui.toast(`Collected: ${CARDS.repair.name} card`);
      ui.say([nova('Repair Protocol card collected. Install it in the shared wrist computer (I) so I can summarize the manual and update your tasks.')]);
    }, 320);
  });

  let W = 0, H = 0, t = 0, last = performance.now();
  const v = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    v.set(x, y, z).project(K.camera);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  };

  function frame(now) {
    if (!root.isConnected || !root.getClientRects().length) return;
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
    const dist = Math.max(4.1 / tan, 5.9 / (tan * K.camera.aspect));
    K.camera.position.set(pointer.x * 0.35, -dist * 0.08 + pointer.y * 0.2, dist);
    K.camera.lookAt(0, -0.05, 0);

    if (picked) {
      K.card.position.z += dt * 4.5;
      K.card.scale.multiplyScalar(Math.max(0.01, 1 - dt * 3));
    } else {
      K.card.position.z = 0.16 + Math.sin(t * 2.5) * 0.03;
    }

    K.camera.updateMatrixWorld();
    for (const { b, box: [x, y, z, w, h] } of controls) {
      const [x0, y0] = toScreen(x - w / 2, y + h / 2, z), [x1, y1] = toScreen(x + w / 2, y - h / 2, z);
      Object.assign(b.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    }
    K.renderer.render(K.scene, K.camera);
  }
  requestAnimationFrame(frame);
}
