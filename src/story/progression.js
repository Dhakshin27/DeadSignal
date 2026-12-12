import { state, CREW, cylinderOf, evaSpecialist } from '../core/state.js';
import * as ui from '../ui/index.js';
import { sfx } from '../core/audio.js';
import { ask, topics, summarizeRepairManual } from '../core/nova.js';
import { f, nova } from './helpers.js';

export function objective() {
  if (!f.introDone) return null;
  if (!f.oxygenAssigned) return {
    title: 'Wake NOVA and secure air',
    items: [
      { text: 'Find something that can help (emergency drawer)', done: f.localAiFound },
      { text: 'Install the Local AI card (wrist, I)', done: f.localAiInstalled },
      { text: 'Assign the oxygen cylinders', done: f.oxygenAssigned },
    ],
  };
  const eva = CREW[evaSpecialist()].name;
  const inside = CREW[evaSpecialist() === 'A' ? 'B' : 'A'].name;
  if (!f.chapter1Complete) return {
    title: 'Investigate the damage',
    items: [
      { text: 'Check the main console', done: f.seenConsole },
      { text: 'Examine the engineering keypad', done: f.seenKeypad },
      { text: `EVA: inspect the power coupling (${eva})`, done: f.seenPower },
      { text: `EVA: inspect the airlock (${eva})`, done: f.seenAirlock },
    ],
  };
  if (!f.repairProtocolFound) return {
    title: 'Unlock engineering spares',
    items: [
      { text: 'Release EVA tether lock (cockpit)', done: f.tetherExtended },
      { text: `EVA: collect Decryptor card (${eva})`, done: f.decryptorFound },
      { text: 'Install Decryptor in shared wrist (I)', done: state.inventory.active.includes('decrypt') },
      { text: 'Decrypt & enter engineering keypad code', done: f.engineeringDoorUnlocked },
      { text: 'Search unlocked spares compartment', done: f.repairProtocolFound },
    ],
  };
  if (!f.airlockObstructionCleared || !f.externalWiringRepaired) return {
    title: 'Repair airlock & hull power',
    items: [
      { text: 'Install Repair Protocol in wrist (I)', done: state.inventory.active.includes('repair') },
      { text: `EVA: repair external power coupling (${eva})`, done: f.externalWiringRepaired },
      { text: `Prime interior airlock hydraulics (${inside})`, done: f.airlockInsideReady },
      { text: `Pull airlock wreckage clear (${eva})`, done: f.airlockObstructionCleared },
    ],
  };
  if (!f.thermalFound) return {
    title: 'Recover airlock salvage',
    items: [
      { text: `Re-enter cockpit via airlock (${eva})`, done: f.thermalFound },
    ],
  };
  if (!f.thermalRegulatorRepaired) return {
    title: 'Stabilize thermal coolant loop',
    items: [
      { text: 'Install Thermal Vision in wrist (I)', done: state.inventory.active.includes('thermal') },
      { text: 'Balance coolant & heat valves (Maint 04)', done: f.thermalRegulatorRepaired },
    ],
  };
  if (!f.panelRepaired) return {
    title: 'Restore distribution panel',
    items: [
      { text: 'Install Repair Protocol in wrist (I)', done: state.inventory.active.includes('repair') },
      { text: 'Fix breakers & wiring (Distribution panel)', done: f.panelRepaired },
    ],
  };
  if (!f.communicationRestored) return {
    title: 'Contact Earth Control',
    items: [
      { text: 'Transmit on cockpit Comms console', done: f.communicationRestored },
    ],
  };
  return {
    title: 'Mission complete',
    items: [{ text: 'Earth Control link established — explore freely', done: true }],
  };
}

export function installedAi(game) {
  f.localAiInstalled = true;
  ui.say([
    { ...nova('System boot sequence initiated...'), onStart: () => game.setNova(true) },
    nova('Local processing module detected.'),
    nova('Hello! I am NOVA, your local AI assistant.'),
    nova('How unfortunate. It appears we have experienced a spacecraft collision.'),
    nova('Running preliminary diagnostics...'),
    { ...nova('Warning: Multiple systems are offline. Available information is insufficient for a complete damage assessment.'), onStart: () => sfx.warn() },
    nova('Priority one is air. There is an oxygen reserve locker left of the window.'),
  ]);
}

export async function installedCard(id) {
  if (id === 'repair' && !state.learned.has('repairSummary')) {
    state.learned.add('repairSummary');
    ui.toast('NOVA is summarizing the Repair Manual...');
    const summary = await summarizeRepairManual();
    if (summary) ui.say([nova(summary)]);
  } else if (id === 'thermal' && !state.learned.has('thermalIntro')) {
    state.learned.add('thermalIntro');
    ui.say([nova('Thermal Vision online. Inspect Maintenance 04 in Engineering to isolate coolant from exhaust heat.')]);
  }
}

export function openAsk() {
  if (!f.localAiInstalled) return;
  sfx.wrist();
  ui.openModal('Ask NOVA', (body) => {
    const form = document.createElement('form');
    form.className = 'row';
    form.style.marginBottom = '10px';
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Ask NOVA anything (local OpenVINO)...';
    input.style.cssText = 'flex:1;min-width:180px;background:#061018;color:var(--fg);border:1px solid var(--line);padding:8px 10px;font:15px var(--body)';
    const send = ui.button('Ask', null, 'primary');
    send.type = 'submit';
    form.append(input, send);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      ui.closeModal();
      ui.toast('NOVA is processing...');
      const reply = await ask('custom', q);
      ui.say([nova(reply)]);
    };
    body.append(form);
    for (const t of topics()) {
      body.append(ui.button(t.q, async () => {
        ui.closeModal();
        ui.toast('NOVA is processing...');
        const reply = await ask(t.id, t.q);
        ui.say([nova(reply)]);
      }, 'question'));
    }
  }, { cls: 'ask' });
}

export function oxygenWarnings(dt, game) {
  for (const who of ['A', 'B']) {
    const tank = cylinderOf(who);
    if (!tank) continue;
    for (const level of [10, 5]) {
      const k = `w${level}${who}`;
      if (tank.pct <= level && !game.warned.has(k)) {
        game.warned.add(k);
        sfx.warn();
        ui.say([nova(`${CREW[who].name}: oxygen at ${level} percent. Swap cylinders from the wrist while you are both inside.`)]);
      }
      if (tank.pct > level + 2) game.warned.delete(k);
    }
    if (tank.pct <= 0 && !f.communicationRestored) {
      sfx.alarm();
      ui.openModal('Mission failed · Oxygen depleted', (body) => {
        const p = document.createElement('p');
        p.textContent = `${CREW[who].name} ran out of oxygen. Without a working reserve, the mission cannot continue.`;
        body.append(p, ui.button('Retry mission', () => location.reload(), 'primary'));
      }, { locked: true });
      return;
    }
  }
}
