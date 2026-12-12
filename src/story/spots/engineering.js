import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, speak, needAir } from '../helpers.js';
import { openKeypadModal } from '../modals/keypad.js';
import { openSparesLocker } from '../modals/spares.js';
import { openThermalValveGame } from '../modals/thermal.js';
import { openPanelPuzzle } from '../modals/panel.js';

export function engineeringSpots(game) {
  const e = game.engineering;
  return [
    {
      id: 'back', x: -5.95, y: 2.3, z: -2.3, r: 1.3,
      label: () => 'Return to cockpit',
      use() {
        sfx.door();
        e.cockpitDoor.setOpen(true);
        game.travel(state.active, 'cockpit', 5.5, -1.2, () => e.cockpitDoor.setOpen(false));
      },
    },
    {
      id: 'maint', x: -2.95, y: 1.1, z: -2.2, r: 1.2, key: () => f.thermalFound && !f.thermalRegulatorRepaired,
      label: () => (f.thermalRegulatorRepaired ? 'Inspect Maintenance 04' : 'Open Maintenance 04'),
      use() {
        if (f.thermalRegulatorRepaired) return speak('Thermal loop stabilized. Coolant and heat are flowing in separate channels.');
        openThermalValveGame(game);
      },
    },
    {
      id: 'panel', x: 0.15, y: 2.7, z: -2.2, r: 1.35,
      key: () => f.thermalRegulatorRepaired && !f.panelRepaired,
      label: () => (f.panelRepaired ? 'Distribution panel (repaired)' : f.repairProtocolFound ? 'Repair distribution panel' : 'Inspect damaged panel'),
      use() {
        if (f.panelRepaired) return speak('Engineering distribution panel is repaired and carrying full load.');
        if (!f.repairProtocolFound) {
          return ui.inspect('Distribution panel', ['Torn wiring and scorched breakers. Without an engineering procedure, touching this would be guesswork.']);
        }
        if (!state.inventory.active.includes('repair')) {
          sfx.denied();
          return speak('Install the Repair Protocol card in the shared wrist computer (I) so I can guide the breakers and wiring.');
        }
        openPanelPuzzle(game);
      },
    },
    {
      id: 'locked', x: 3.5, y: 2.3, z: -2.3, r: 1.25, key: () => f.engineeringDoorUnlocked && !f.repairProtocolFound,
      label: () => (f.engineeringDoorUnlocked ? (f.repairProtocolFound ? 'Inspect spares compartment' : 'Search spares compartment') : 'Try locked compartment'),
      use() {
        if (!f.engineeringDoorUnlocked) {
          sfx.denied();
          return speak(f.seenKeypad ? 'Still locked. The access code is encrypted.' : 'Locked. The keypad beside it controls the latch.');
        }
        openSparesLocker();
      },
    },
    {
      id: 'keypad', x: 4.95, y: 2.05, z: -2.3, r: 1.15,
      key: () => f.oxygenAssigned && (!f.seenKeypad || (state.inventory.active.includes('decrypt') && !f.engineeringDoorUnlocked)),
      label: () => (f.engineeringDoorUnlocked ? 'Keypad (unlocked)' : 'Inspect keypad'),
      use() {
        if (!f.oxygenAssigned) return needAir();
        if (f.engineeringDoorUnlocked) return speak('The spares compartment is already unlocked.');
        openKeypadModal(game);
      },
    },
  ];
}
