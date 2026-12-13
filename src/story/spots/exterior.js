import { state, CREW, collectCard, CARDS } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { novaLine } from '../../core/nova.js';
import { f, nova, crew, speak, survey } from '../helpers.js';
import { openPowerRepairModal } from '../modals/power.js';

export function exteriorSpots(game) {
  return [
    {
      id: 'airlockOut', x: -6.6, y: 0.2, r: 1.1, key: () => f.airlockObstructionCleared,
      label: () => (f.airlockObstructionCleared ? 'Re-enter airlock' : 'Airlock blocked (jammed)'),
      use() {
        if (!f.airlockObstructionCleared) {
          sfx.denied();
          return ui.say([
            crew(state.active, 'The outer airlock door is jammed by wreckage. I cannot get back inside!'),
            nova('Clearing it safely requires Repair Protocol and both crew working together: one inside at the airlock, one outside at the obstruction.'),
          ]);
        }
        sfx.door();
        const who = state.active;
        game.travel(who, 'cockpit', -5.3, -1.2, () => {
          if (!f.thermalFound) {
            f.thermalFound = true;
            collectCard('thermal');
            sfx.pickup();
            ui.toast(`Collected: ${CARDS.thermal.name} card`);
            ui.say([nova(`${CREW[who].name} recovered a Thermal Vision card from the airlock seal! Install it in the shared wrist computer (I) and inspect Maintenance 04 in Engineering.`)]);
          }
        });
      },
    },
    {
      id: 'jam', x: -5.0, y: -0.55, r: 1.2, key: () => !f.seenAirlock || (f.airlockInsideReady && !f.airlockObstructionCleared),
      label: () => (f.airlockObstructionCleared ? null : f.airlockInsideReady ? 'Pull wreckage clear' : 'Inspect obstruction'),
      use() {
        if (f.airlockObstructionCleared) return;
        if (!f.seenAirlock) {
          return survey('seenAirlock', [
            crew(state.active, 'There is a slab of wreckage wedged in the airlock mechanism. The outer door cannot close.'),
            nova('Confirmed. I cannot restore full pressure while it is there. I have no safe removal procedure yet.'),
          ]);
        }
        if (f.repairProtocolFound) {
          if (!state.inventory.active.includes('repair')) {
            sfx.denied();
            return ui.say([nova('Install the Repair Protocol card in the shared wrist computer (I) first.')]);
          }
          const inside = state.active === 'A' ? 'B' : 'A';
          if (!f.airlockInsideReady) {
            sfx.denied();
            return ui.say([nova(`${CREW[inside].name} must prime the interior airlock hydraulics from inside the cockpit first (switch with Q).`)]);
          }
          f.airlockObstructionCleared = true;
          game.exterior.clearJam();
          sfx.door();
          ui.toast('Airlock obstruction cleared!');
          return ui.say([
            crew(state.active, 'Got it! The wreckage is clear of the seal.'),
            nova('Airlock mechanism operational. You can now re-enter the ship.'),
          ]);
        }
        ui.inspect('Airlock obstruction', ['A bent spar is jammed between the door leaf and the frame. Pulling it blind could tear the seal.']);
      },
    },
    {
      id: 'power', x: 4.3, y: 0.2, r: 1.5, key: () => !f.seenPower || (f.repairProtocolFound && !f.externalWiringRepaired),
      label: () => (f.externalWiringRepaired ? 'Power coupling (repaired)' : f.repairProtocolFound ? 'Repair power coupling' : 'Inspect power coupling'),
      use() {
        if (!f.seenPower) {
          return survey('seenPower', [
            crew(state.active, 'External power coupling is torn open. Three cables, hanging loose.'),
            nova('I can see that they are disconnected. I cannot identify which terminal each belongs to.'),
            nova('A scanning or repair module would help. Please do not guess.'),
          ]);
        }
        if (f.externalWiringRepaired) return speak('External power coupling is repaired and carrying full bus load.');
        if (!f.repairProtocolFound) {
          return ui.inspect('External power coupling', ['Red, blue and yellow leads, all off their terminals. Need Repair Protocol to identify the pinout.']);
        }
        if (!state.inventory.active.includes('repair')) {
          sfx.denied();
          return ui.say([nova('Repair Protocol card must be installed in the shared wrist computer (I) so I can guide the terminal wiring.')]);
        }
        openPowerRepairModal(game);
      },
    },
    {
      id: 'card', x: 10.4, y: 4.3, r: 2.4, key: () => f.tetherExtended && !f.decryptorFound,
      label: () => (f.decryptorFound ? null : f.tetherExtended ? 'Collect Decryptor card' : 'Reach for the floating card'),
      async use() {
        if (!f.tetherExtended) {
          sfx.denied();
          return ui.say([
            crew(state.active, 'I can see a card tumbling out there, but the tether is at full length.'),
            ...(f.localAiInstalled ? [nova('Release the tether winch lock in the cockpit beside the airlock to extend your reach.')] : []),
          ]);
        }
        if (f.decryptorFound) return;
        f.decryptorFound = true;
        collectCard('decrypt');
        game.exterior.takeCard();
        sfx.pickup();
        ui.toast(`Collected: ${CARDS.decrypt.name} card`);
        const line = await novaLine(
          'The EVA crew just picked up the Decryptor card. Tell them to slot it into slot 2 of the shared wrist computer (I) so we can decode the engineering keypad together.',
          'Decryptor card recovered. Install it in slot 2 of the shared wrist computer (press I), then head to the engineering keypad.',
        );
        ui.say([nova(line)]);
      },
    },
  ];
}
