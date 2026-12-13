import { collectCard, CARDS } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova, speak } from '../helpers.js';

const MANUAL_PAGES = [
  'PAGE 1/10 · KESTREL OSV-7 FLIGHT & MAINTENANCE COMPENDIUM (REV 4.8): Unauthorized servicing of Class-II pressurized bulkheads, high-voltage DC umbilicals, or regenerative thermal manifolds without telemetry verification voids hull-integrity certification. All procedures below reference MIL-STD-1553B bus telemetry.',
  'PAGE 2/10 · EVA AIRLOCK HYDRAULICS (INTERLOCK MK-IV): Outer hatch actuator relies on a dual-solenoid differential lock rated at 210 kPa. When mechanical spar debris jams the cam ring, single-side torque will shear the Viton pressure seal and cause rapid cabin decompression.',
  'PAGE 3/10 · DUAL-OPERATOR UNJAM PROCEDURE: Interior specialist must first engage the Cockpit Airlock Hydraulic Override to equalize manifold backpressure to 210 kPa ± 2%. Only after manifold priming is confirmed may the EVA specialist apply manual extraction force to the outer spar obstruction.',
  'PAGE 4/10 · EXTERNAL POWER COUPLING (UMBILICAL BUS A): Three-phase hull-mounted power coupling routes 400 Hz solar-array feed via Red (Phase-A), Blue (Phase-B), and Yellow (Phase-C) insulated conductors to terminals T1, T2, and T3. Crossing phases induces immediate arc-fault trip.',
  'PAGE 5/10 · COUPLING SOLVE & PINOUT VERIFICATION: Because factory harnesses are field-keyed per hull serial, conductor-to-terminal assignments (Red/Blue/Yellow → T1/T2/T3) are stored exclusively in the encrypted Repair Protocol ROM. Do not energize Bus A without NOVA ROM decoding.',
  'PAGE 6/10 · THERMAL MANAGEMENT THEORY (WHY COOLANT IS CRITICAL): Orbital avionics, life-support scrubbers, and Bus B inverters reject ~14.2 kW of continuous waste heat. Without active convective cooling, core junction temperatures exceed 145°C within 18 minutes, triggering permanent thermal runaway.',
  'PAGE 7/10 · COOLANT LOOP B ARCHITECTURE: Primary loop circulates sub-cooled ethylene-glycol (Cyan spectroscopic signature) from the intake manifold into the Reactor Core Heat Exchanger. Secondary loop rejects superheated NaK exhaust (Orange/Red signature) to the external radiator Vent.',
  'PAGE 8/10 · CROSSOVER ISOLATION & THERMAL VISION: Valves V1–V6 govern main rails and emergency crossover bypasses. If glycol coolant and NaK exhaust mix across an open crossover valve, flash-vaporization spikes loop pressure past 900 kPa. Thermal Vision IR overlay is mandatory to distinguish fluid channels.',
  'PAGE 9/10 · DISTRIBUTION PANEL (BUS B) BREAKER & WIRING SPEC: Upper bay houses five magneto-thermal breaker latches (L1–L5) requiring exact UP/DOWN polarity to clear ground-fault interlocks. Lower bay routes Red, Blue, Yellow, and Cyan branch feeders to ports P1–P4 per Repair Protocol.',
  'PAGE 10/10 · DIAGNOSTIC INDEX (428 SUB-ROUTINES ARCHIVED): Manual cross-referencing of all 10 chapters is impractical under low-O₂ conditions. Insert the enclosed Repair Protocol data card into the shared wrist computer (I) so NOVA AI can parse this manual and summarize exact next steps.',
];

export function openSparesLocker() {
  if (f.repairProtocolFound) return speak('Nothing else useful inside the spares compartment.');
  sfx.click();
  let page = 0;
  ui.openModal('Spares & repair manual', (body) => {
    const box = document.createElement('div');
    box.style.cssText = 'background:#050b11;border:1px solid var(--line);padding:12px;margin-bottom:12px;font:13.5px/1.5 monospace;color:#b8c7d1';
    const pgLabel = document.createElement('div');
    pgLabel.className = 'note';
    pgLabel.style.marginBottom = '8px';
    const nav = document.createElement('div');
    nav.className = 'row';
    nav.style.marginBottom = '12px';
    const draw = () => {
      box.textContent = MANUAL_PAGES[page];
      pgLabel.textContent = `Dense technical manual (Page ${page + 1} of ${MANUAL_PAGES.length}) — or let NOVA summarize via Repair Protocol card.`;
    };
    nav.append(
      ui.button('Prev page', () => { page = (page + MANUAL_PAGES.length - 1) % MANUAL_PAGES.length; draw(); }),
      ui.button('Next page', () => { page = (page + 1) % MANUAL_PAGES.length; draw(); }),
    );
    draw();
    const take = ui.button('Collect Repair Protocol card', () => {
      f.repairProtocolFound = true;
      collectCard('repair');
      sfx.pickup();
      ui.closeModal();
      ui.toast(`Collected: ${CARDS.repair.name} card`);
      ui.say([nova('Repair Protocol card collected. Install it in the shared wrist computer (I) so I can summarize the manual and update your tasks.')]);
    }, 'primary');
    body.append(pgLabel, box, nav, take);
  });
}
