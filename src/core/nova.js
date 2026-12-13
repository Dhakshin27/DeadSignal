// NOVA: scripted replies built from mission state, with an optional local-model hook.
import { state, cylinderOf, CREW, evaSpecialist } from './state.js';

// Local OpenVINO inference service (e.g. BlackOut/backend/server.py on port 8000).
// Falls back to scripted replies automatically if the local server is not running.
export const LOCAL_AI_URL = 'http://127.0.0.1:8000/nova';
const HEALTH_URL = 'http://127.0.0.1:8000/health';

export async function probeOpenVino() {
  try {
    const r = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return;
    const data = await r.json();
    if (data.device) state.stats.aiDevice = data.device;
    if (Array.isArray(data.available_devices)) state.stats.aiAvailableDevices = data.available_devices;
  } catch {
    state.stats.aiDevice = 'OFFLINE';
  }
}

export function cardContexts() {
  const active = state.inventory.active.filter(Boolean);
  const ctx = {};
  if (active.includes('decrypt')) {
    ctx.decrypt = {
      cipher_map: state.cipherMap,
      encrypted_code: state.encryptedCode,
      decoded_code: state.accessCode,
    };
  }
  if (active.includes('repair')) {
    ctx.repair = {
      manual_summary:
        '1) Airlock unjam: Inside crew primes airlock hydraulics; outside crew pulls wreckage clear. ' +
        '2) Hull power coupling: Reconnect Red, Blue, Yellow leads per wire_map while Repair Protocol is installed. ' +
        '3) Engineering distribution panel: Set breaker levers L1..L5 per panel_levers and wire Red/Blue/Yellow/Cyan per panel_wires.',
      wire_map: state.wireMap,
      panel_levers: state.panelLevers,
      panel_wires: state.panelWireMap,
    };
  }
  if (active.includes('thermal')) {
    ctx.thermal = {
      thermal_rules:
        'Coolant intake (cyan) must reach Core; Heat exhaust (orange/red) must reach Vent. ' +
        'Close crossover valves so coolant and heat never mix in any pipe.',
    };
  }
  return ctx;
}

export function context() {
  return {
    mission: { ...state.flags },
    installedCards: state.inventory.active.filter(Boolean),
    learned: [...state.learned],
    oxygen: { [CREW.A.name]: cylinderOf('A')?.pct ?? null, [CREW.B.name]: cylinderOf('B')?.pct ?? null },
  };
}

export function topics() {
  const f = state.flags;
  const t = [
    { id: 'status', q: 'What is our status?' },
    { id: 'next', q: 'What should I do now?' },
  ];
  if (f.oxygenAssigned) t.push({ id: 'oxygen', q: 'How is our oxygen?' });
  if (f.seenKeypad && !f.engineeringDoorUnlocked) t.push({ id: 'door', q: 'How do I open the engineering door?' });
  if (f.seenPower && !f.externalWiringRepaired) t.push({ id: 'power', q: 'How do I fix the external power wiring?' });
  if (f.seenAirlock && !f.airlockObstructionCleared) t.push({ id: 'airlock', q: 'How do we clear the jammed airlock?' });
  if (f.thermalFound && !f.thermalRegulatorRepaired) t.push({ id: 'thermal', q: 'How do I balance the coolant and heat valves?' });
  return t;
}

export function nextStep() {
  const f = state.flags;
  if (!f.localAiFound) return 'Check the emergency drawer.';
  if (!f.localAiInstalled) return 'Open the wrist computer and install the card.';
  if (!f.oxygenAssigned) return 'Open the oxygen compartment and assign a cylinder to each of you.';
  if (!f.seenConsole) return 'Check the main console under the window. I want to know what it still reports.';
  if (!f.seenKeypad) return 'Go through the right-hand hatch and examine the locked engineering compartment.';
  const eva = CREW[evaSpecialist()].name;
  const inside = CREW[evaSpecialist() === 'A' ? 'B' : 'A'].name;
  if (!f.seenPower) return `Switch to ${eva}, cycle the airlock and inspect the damaged power coupling on the hull.`;
  if (!f.seenAirlock) return `${eva} should look at the airlock mechanism from outside.`;
  if (!f.tetherExtended) return 'Release the tether winch lock in the cockpit beside the airlock so we can reach the floating card.';
  if (!f.decryptorFound) return `Take ${eva} outside and collect the Decryptor card past the antenna mast.`;
  if (!state.inventory.active.includes('decrypt')) return 'Install the Decryptor card into slot 2 of the shared wrist computer (press I).';
  if (!f.engineeringDoorUnlocked) return 'Go to the engineering keypad, have me decrypt the cipher, and enter the 4-digit code.';
  if (!f.repairProtocolFound) return 'Search the unlocked spares compartment in engineering.';
  if (!state.inventory.active.includes('repair')) return 'Install the Repair Protocol card into slot 2 of the shared wrist computer (press I).';
  if (!f.airlockInsideReady) return `Have ${inside} prime the airlock hydraulics from inside the cockpit.`;
  if (!f.airlockObstructionCleared) return `Switch to ${eva} outside and pull the jammed wreckage clear of the airlock.`;
  if (!f.externalWiringRepaired) return `With Repair Protocol installed, have ${eva} repair the external power coupling outside.`;
  if (!f.thermalFound) return `Re-enter the cockpit with ${eva} to recover the Thermal Vision card.`;
  if (!state.inventory.active.includes('thermal')) return 'Install Thermal Vision in slot 2 of the shared wrist computer (press I).';
  if (!f.thermalRegulatorRepaired) return 'Use Thermal Vision at the maintenance compartment in engineering to route coolant and heat without mixing.';
  if (!f.panelRepaired) return 'Install Repair Protocol in the wrist computer and fix the damaged distribution panel in engineering.';
  if (!f.communicationRestored) return 'All systems are online! Use the communication console in the cockpit to contact Earth.';
  return 'Mission complete. Earth Control has received our telemetry.';
}

function scripted(topic) {
  switch (topic) {
    case 'status': return 'Multiple systems are offline. Oxygen is limited. Repairs are required. That is the full extent of what I know, which I agree is not much.';
    case 'next': return nextStep();
    case 'oxygen': {
      const a = Math.round(cylinderOf('A').pct), b = Math.round(cylinderOf('B').pct);
      return `${CREW.A.name} has ${a} percent. ${CREW.B.name} has ${b} percent. Work outside uses it about three times faster.`;
    }
    case 'door': return f.engineeringDoorUnlocked
      ? 'The engineering spares compartment is already unlocked.'
      : state.inventory.active.includes('decrypt')
        ? `Decryptor online. The keypad access code is ${state.accessCode}.`
        : 'The access sequence is encrypted. Install the Decryptor card alongside me in the wrist computer to decode it.';
    case 'power': return state.inventory.active.includes('repair')
      ? `Repair Protocol pinout: Red -> ${state.wireMap.Red}, Blue -> ${state.wireMap.Blue}, Yellow -> ${state.wireMap.Yellow}.`
      : 'Install Repair Protocol in the wrist computer so I can read the power coupling pinout.';
    case 'airlock': return state.inventory.active.includes('repair')
      ? 'Have RAO prime the airlock hydraulics inside, then VOSS pulls the wreckage clear outside.'
      : 'A piece of debris is lodged in the outer mechanism. Install Repair Protocol for safe removal steps.';
    case 'thermal': return state.inventory.active.includes('thermal')
      ? 'Route cyan coolant into the Core and orange heat out to the Exhaust Vent. Keep all crossover valves closed.'
      : 'Install Thermal Vision in the wrist computer so we can see heat vs coolant pipes.';
    default: return 'I do not have information on that.';
  }
}

export async function ask(topic, question, extra = {}) {
  state.stats.aiQueries += 1;
  const t0 = performance.now();
  if (LOCAL_AI_URL) {
    try {
      const ctx = context();
      const r = await fetch(LOCAL_AI_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission_state: { ...ctx.mission, oxygen: ctx.oxygen, learned: ctx.learned },
          installed_cards: ctx.installedCards,
          card_contexts: cardContexts(),
          player_query: question,
          ...extra,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await r.json();
      if (data.device) state.stats.aiDevice = data.device;
      if (typeof data.reply === 'string' && data.reply.trim()) {
        state.stats.aiOpenVinoReplies += 1;
        state.stats.aiTotalLatencyMs += typeof data.latency_ms === 'number' ? data.latency_ms : (performance.now() - t0);
        return data.reply.trim();
      }
    } catch { /* fall back if local OpenVINO server is offline */ }
  }
  state.stats.aiFallbackReplies += 1;
  return scripted(topic);
}

// Generates live in-world NOVA dialogue from OpenVINO, with a concise fallback if offline.
export async function novaLine(eventPrompt, fallback) {
  state.stats.aiQueries += 1;
  const t0 = performance.now();
  try {
    const ctx = context();
    const r = await fetch(LOCAL_AI_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mission_state: { ...ctx.mission, oxygen: ctx.oxygen, learned: ctx.learned },
        installed_cards: ctx.installedCards,
        card_contexts: cardContexts(),
        player_query: eventPrompt,
      }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await r.json();
    if (data.device) state.stats.aiDevice = data.device;
    if (typeof data.reply === 'string' && data.reply.trim()) {
      state.stats.aiOpenVinoReplies += 1;
      state.stats.aiTotalLatencyMs += typeof data.latency_ms === 'number' ? data.latency_ms : (performance.now() - t0);
      return data.reply.trim();
    }
  } catch { /* offline fallback */ }
  state.stats.aiFallbackReplies += 1;
  return fallback;
}

export async function decryptAccessCode() {
  const active = state.inventory.active;
  if (!active.includes('ai') || !active.includes('decrypt')) return null;
  const reply = await ask(
    'door',
    `Using the Decryptor card symbol table, decode "${state.encryptedCode}" and state the 4-digit access code clearly.`,
    { decrypt_code: state.accessCode },
  );
  return reply.includes(state.accessCode) ? reply : `${reply} Decrypted access code: ${state.accessCode}.`;
}

export async function summarizeRepairManual() {
  if (!state.inventory.active.includes('repair')) return null;
  return ask(
    'next',
    'I just installed the Repair Protocol card from the spares manual. Summarize the exact tasks we need to do in simple steps.',
  );
}

export async function getPowerGuidance() {
  if (!state.inventory.active.includes('repair')) return null;
  const reply = await ask(
    'power',
    'Give me the exact terminal wiring for the Red, Blue, and Yellow leads on the external power coupling.',
  );
  const { Red, Blue, Yellow } = state.wireMap;
  const exact = `Pinout: Red→${Red}, Blue→${Blue}, Yellow→${Yellow}`;
  const ok = new RegExp(`Red\\W*${Red}`, 'i').test(reply)
    && new RegExp(`Blue\\W*${Blue}`, 'i').test(reply)
    && new RegExp(`Yellow\\W*${Yellow}`, 'i').test(reply);
  return ok ? reply : `${reply} (${exact})`;
}

export async function getPanelBreakerHint() {
  if (!state.inventory.active.includes('repair')) return null;
  const reply = await ask(
    'next',
    'Give a clear hint for the 5 breaker levers (L1 through L5, UP or DOWN) on the engineering distribution panel.',
  );
  const seq = state.panelLevers.map((v, i) => `L${i + 1}:${v}`).join(', ');
  const ok = state.panelLevers.every((v, i) => new RegExp(`L${i + 1}\\W*${v}`, 'i').test(reply));
  return ok ? reply : `${reply} (${seq})`;
}

export async function getPanelWireHint() {
  if (!state.inventory.active.includes('repair')) return null;
  const reply = await ask(
    'next',
    'Give the exact port mapping (P1-P4) for Red, Blue, Yellow, and Cyan wires on the engineering distribution panel.',
  );
  const { Red, Blue, Yellow, Cyan } = state.panelWireMap;
  const exact = `Red→${Red}, Blue→${Blue}, Yellow→${Yellow}, Cyan→${Cyan}`;
  const ok = new RegExp(`Red\\W*${Red}`, 'i').test(reply)
    && new RegExp(`Blue\\W*${Blue}`, 'i').test(reply)
    && new RegExp(`Yellow\\W*${Yellow}`, 'i').test(reply)
    && new RegExp(`Cyan\\W*${Cyan}`, 'i').test(reply);
  return ok ? reply : `${reply} (${exact})`;
}
