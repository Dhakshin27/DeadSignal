// Authoritative mission state. Only game code writes here; NOVA can only read it.
export const CARDS = {
  ai:      { name: 'Local AI',        tag: 'AI',  color: '#6fe3ff', desc: 'Basic intelligence and general system status.' },
  decrypt: { name: 'Decryptor',       tag: 'DC',  color: '#b79cff', desc: 'Reads encrypted text and access codes.' },
  scanner: { name: 'Scanner',         tag: 'SC',  color: '#7dffb0', desc: 'Identifies unfamiliar components.' },
  repair:  { name: 'Repair Protocol', tag: 'RP',  color: '#ffc86b', desc: 'Specialist engineering procedures.' },
  thermal: { name: 'Thermal Vision',  tag: 'TV',  color: '#ff7a5c', desc: 'Interprets temperature data.' },
};

export const CREW = {
  A: { name: 'RAO',  role: 'Interior specialist', color: '#4aa8d8' },
  B: { name: 'VOSS', role: 'Exterior specialist', color: '#e0863a' },
};

const GLYPHS = '⟟⌰⍜⎅⏃⌇⊑⋔⍀⎎';
const makeCipher = () => {
  const syms = [...GLYPHS].sort(() => Math.random() - 0.5).slice(0, 6);
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].sort(() => Math.random() - 0.5).slice(0, 6);
  const map = Object.fromEntries(syms.map((s, i) => [s, digits[i]]));
  const pick = Array.from({ length: 4 }, () => syms[Math.floor(Math.random() * syms.length)]);
  return {
    cipherMap: map,
    encryptedCode: pick.join(' '),
    accessCode: pick.map((s) => map[s]).join(''),
  };
};
const makeWires = () => {
  const ports = ['T1', 'T2', 'T3'].sort(() => Math.random() - 0.5);
  return { Red: ports[0], Blue: ports[1], Yellow: ports[2] };
};
const makePanelLevers = () => Array.from({ length: 5 }, () => (Math.random() < 0.5 ? 'UP' : 'DOWN'));
const makePanelWires = () => {
  const ports = ['P1', 'P2', 'P3', 'P4'].sort(() => Math.random() - 0.5);
  return { Red: ports[0], Blue: ports[1], Yellow: ports[2], Cyan: ports[3] };
};
const makeThermalLayout = () => ({
  coolTop: Math.random() < 0.5,
  start: {
    V1: Math.random() < 0.4,
    V2: Math.random() < 0.6,
    V3: Math.random() < 0.4,
    V4: Math.random() < 0.6,
    V5: true,
    V6: Math.random() < 0.7,
  },
});
const CIPHER = makeCipher();

export const state = {
  chapter: 1,
  active: 'A',
  accessCode: CIPHER.accessCode,
  encryptedCode: CIPHER.encryptedCode,
  cipherMap: CIPHER.cipherMap,
  wireMap: makeWires(),
  panelLevers: makePanelLevers(),
  panelWireMap: makePanelWires(),
  thermalLayout: makeThermalLayout(),
  flags: {
    introDone: false, drawerOpen: false, localAiFound: false, localAiInstalled: false,
    oxygenOpen: false, oxygenAssigned: false,
    seenConsole: false, seenComms: false, seenKeypad: false, seenPower: false, seenAirlock: false,
    chapter1Complete: false, tetherExtended: false, codeDecrypted: false, airlockInsideReady: false,
    decryptorFound: false, engineeringDoorUnlocked: false, scannerFound: false, repairProtocolFound: false,
    thermalFound: false,
    externalWiringRepaired: false, thermalRegulatorRepaired: false, airlockObstructionCleared: false,
    panelRepaired: false, communicationRestored: false,
  },
  // Knowledge NOVA keeps even after a card is swapped out.
  learned: new Set(),
  stats: {
    startedAt: null,
    completedAt: null,
    aiDevice: 'OFFLINE',
    aiAvailableDevices: [],
    aiQueries: 0,
    aiOpenVinoReplies: 0,
    aiFallbackReplies: 0,
    aiTotalLatencyMs: 0,
    cardsInstalled: new Set(),
    crewSwitches: 0,
    debrisHits: 0,
    tetherChanges: 0,
    frames: 0,
    gpuInfo: null,
  },
  suitBuffer: { A: 8, B: 8 },
  inventory: {
    active: [null, null],   // slot 0 is reserved for Local AI
    storage: [null, null, null],
  },
  cylinders: {
    1: { pct: 100, owner: null },
    2: { pct: 12,  owner: null },
  },
};

export const cylinderOf = (who) => Object.values(state.cylinders).find((c) => c.owner === who);
export const oxygenPct = (who) => (state.flags.oxygenAssigned ? cylinderOf(who)?.pct ?? 0 : state.suitBuffer[who]);

// Whoever holds the fuller oxygen cylinder is cleared for EVA spacewalks.
export function evaSpecialist() {
  const a = cylinderOf('A')?.pct ?? 0;
  const b = cylinderOf('B')?.pct ?? 0;
  if (a === b) return state.active;
  return a > b ? 'A' : 'B';
}

export function collectCard(id) {
  const s = state.inventory.storage;
  const i = s.indexOf(null);
  if (i < 0) return false;
  s[i] = id;
  return true;
}

// Move a card between two slots ({zone:'active'|'storage', i}). Returns an error string or null.
export function moveCard(from, to) {
  const inv = state.inventory;
  const a = inv[from.zone][from.i], b = inv[to.zone][to.i];
  if (!a) return 'That slot is empty.';
  if (from.zone === 'active' && a === 'ai') return 'Local AI is permanently installed.';
  if (to.zone === 'active') {
    if (to.i === 0 && a !== 'ai') return 'Slot 1 only accepts the Local AI card.';
    if (to.i === 1 && a === 'ai') return 'Local AI belongs in slot 1.';
    if (a !== 'ai' && !inv.active[0]) return 'Install the Local AI first.';
  }
  if (from.zone === 'active' && b === 'ai') return 'Local AI belongs in slot 1.';
  inv[to.zone][to.i] = a;
  inv[from.zone][from.i] = b;
  return null;
}

export function drainOxygen(dt, areaOf) {
  if (state.flags.communicationRestored) return;
  if (!state.flags.oxygenAssigned) {
    for (const who of ['A', 'B']) {
      state.suitBuffer[who] = Math.max(0, state.suitBuffer[who] - 0.12 * dt);
    }
    return;
  }
  for (const c of Object.values(state.cylinders)) {
    if (!c.owner) continue;
    const rate = areaOf(c.owner) === 'exterior' ? 0.59 : 0.05; // percent per second
    c.pct = Math.max(0, c.pct - rate * dt);
  }
}
