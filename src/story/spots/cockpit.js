import { state, CREW, collectCard, CARDS, evaSpecialist } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { novaLine } from '../../core/nova.js';
import { f, nova, crew, speak, needAir, survey, allSystemsRestored } from '../helpers.js';
import { chooseOxygen } from '../modals/oxygen.js';
import { openMissionComplete } from '../modals/complete.js';

export function cockpitSpots(game) {
  const c = game.cockpit;
  return [
    {
      id: 'drawer', x: 3.2, y: 1.45, z: -2.05, r: 1.15, key: () => !f.localAiFound,
      label: () => (!f.drawerOpen ? 'Open drawer' : !f.localAiFound ? 'Collect card' : 'Inspect drawer'),
      use() {
        if (!f.drawerOpen) {
          f.drawerOpen = true;
          c.openDrawer();
          sfx.door();
          ui.say([crew(state.active, 'Emergency kit. There is a data card in here: "Local AI".')]);
        } else if (!f.localAiFound) {
          f.localAiFound = true;
          collectCard('ai');
          c.takeCard();
          sfx.pickup();
          ui.toast(`Collected: ${CARDS.ai.name} card`);
          ui.say([crew(state.active, 'It fits the wrist computer. I will open it up and slot this in. (Press I)')]);
        } else {
          speak('Nothing else useful in the drawer.');
        }
      },
    },
    {
      id: 'oxygen', x: -3.55, y: 2.35, z: -2.15, r: 1.2, key: () => f.localAiInstalled && !f.oxygenAssigned,
      label: () => (!f.oxygenOpen ? 'Open oxygen compartment' : !f.oxygenAssigned ? 'Assign cylinders' : 'Check oxygen locker'),
      use() {
        if (!f.localAiInstalled) return speak('Oxygen locker. I want a system check before I touch this.');
        if (f.oxygenAssigned) return speak('The locker is empty. What we are wearing is what we have.');
        if (!f.oxygenOpen) { f.oxygenOpen = true; c.openOxygen(); sfx.door(); }
        chooseOxygen(game);
      },
    },
    {
      id: 'console', x: 0, y: 1.5, z: -1.6, r: 1.8, key: () => f.oxygenAssigned && !f.seenConsole,
      label: () => 'Inspect main console',
      use() {
        if (!f.oxygenAssigned) return f.localAiInstalled ? needAir() : speak('Main console is dead. Half the panels are dark.');
        if (!survey('seenConsole', [
          nova('The console reports one thing clearly: no power reaching the main bus from outside.'),
          nova('Something on the hull has come apart. Someone will need to go and look.'),
        ])) {
          const att = f.panelRepaired ? 'NOMINAL (distribution panel online)' : 'FAULT';
          const pwr = f.externalWiringRepaired ? 'ONLINE (hull coupling restored)' : 'NO INPUT';
          const life = f.thermalRegulatorRepaired && f.airlockObstructionCleared
            ? 'NOMINAL (airlock & thermal loop stable)'
            : f.thermalRegulatorRepaired
              ? 'PARTIAL (airlock seal jammed)'
              : 'RESERVE ONLY (thermal loop unstable)';
          const com = f.communicationRestored ? 'EARTH LINK ACTIVE' : allSystemsRestored() ? 'READY TO TRANSMIT' : 'NO CARRIER';
          ui.inspect('Main console', [
            `Attitude & Distribution: ${att}`,
            `Power Bus: ${pwr}`,
            `Life Support: ${life}`,
            `Comms Array: ${com}`,
          ]);
        }
      },
    },
    {
      id: 'comms', x: 4.55, y: 2.15, z: -2.1, r: 1.15,
      key: () => allSystemsRestored() && !f.communicationRestored,
      label: () => (f.communicationRestored
        ? 'Comms console (Earth linked)'
        : allSystemsRestored()
          ? 'Transmit to Earth (Complete mission)'
          : 'Inspect communication console'),
      use() {
        f.seenComms = true;
        if (f.communicationRestored) {
          return openMissionComplete();
        }
        if (allSystemsRestored()) {
          f.communicationRestored = true;
          state.stats.completedAt = performance.now();
          c.setDamaged(false);
          sfx.complete();
          return ui.say([
            nova('Carrier wave locked. All ship systems nominal. Transmitting telemetry to Earth Control...'),
            { who: 'EARTH CONTROL', text: 'Kestrel OSV-7, we read you loud and clear! Rescue tug is inbound to your 408 km orbit.' },
            crew('B', 'Good to hear your voice, Houston.'),
            crew('A', 'Couldn’t have pulled this off without NOVA.'),
          ], () => openMissionComplete());
        }
        ui.inspect('Communication console', [
          'NO CARRIER. Restore external power, airlock, thermal loop, and distribution panel before transmitting.',
          f.localAiInstalled ? 'NOVA: "I can lock onto Earth Control the moment all ship systems are back online."' : 'The status lamp stays dark.',
        ]);
      },
    },
    {
      id: 'airlockIn', x: -5.75, y: 2.3, z: -2.3, r: 1.35,
      key: () => (f.oxygenAssigned && !(f.seenPower && f.seenAirlock))
        || (f.tetherExtended && !f.decryptorFound)
        || (f.repairProtocolFound && state.inventory.active.includes('repair') && !f.airlockInsideReady),
      label: () => {
        const other = state.active === 'A' ? 'B' : 'A';
        if (f.repairProtocolFound && !f.airlockInsideReady && game.areaOf(other) === 'exterior') return 'Prime airlock hydraulic release';
        return state.active === evaSpecialist() ? 'Cycle airlock (go outside)' : 'Inspect airlock';
      },
      use() {
        if (!f.oxygenAssigned) return speak('No one goes outside without a cylinder.');
        const other = state.active === 'A' ? 'B' : 'A';
        if (f.repairProtocolFound && !f.airlockInsideReady && game.areaOf(other) === 'exterior') {
          if (!state.inventory.active.includes('repair')) {
            sfx.denied();
            return speak('Install the Repair Protocol card in the shared wrist computer (I) first.');
          }
          f.airlockInsideReady = true;
          sfx.install();
          ui.toast('Airlock hydraulics primed');
          return ui.say([nova(`Interior hydraulics primed. Switch to ${CREW[other].name} (Q) outside and pull the wreckage clear.`)]);
        }
        const eva = evaSpecialist();
        if (state.active !== eva) {
          return speak(`${CREW[eva].name} has the fuller oxygen cylinder and should go outside. Switch with Q, or swap cylinders in the wrist computer (I).`);
        }
        sfx.door();
        c.airlock.setOpen(true);
        game.travel(state.active, 'exterior', -6.1, 0.5, () => {
          c.airlock.setOpen(false);
          if (!f.seenPower && !f.seenAirlock) {
            ui.say([nova('Tether attached. Use W, A, S and D to fire your thrusters. Debris is still drifting out here, so give it room.')]);
          }
        });
      },
    },
    {
      id: 'tetherWinch', x: -6.5, y: 1.25, z: -1.1, r: 1.5, key: () => f.oxygenAssigned && !f.tetherExtended,
      label: () => 'Inspect tether winch',
      use() {
        if (!f.oxygenAssigned) return needAir();
        ui.openModal('EVA tether winch', (body) => {
          const p = document.createElement('p');
          p.textContent = f.tetherExtended
            ? 'Current tether limit: 18.5m (Extended). You can revert it to the standard 13.6m safety lock.'
            : 'Current tether limit: 13.6m (Standard safety lock). Releasing the spool extends EVA reach to 18.5m.';
          const row = document.createElement('div');
          row.className = 'row';
          const toggle = ui.button(f.tetherExtended ? 'Revert to 13.6m' : 'Extend to 18.5m', async () => {
            f.tetherExtended = !f.tetherExtended;
            state.stats.tetherChanges += 1;
            c.setTetherExtended(f.tetherExtended);
            game.exterior.setTetherLength(f.tetherExtended ? 18.5 : 13.6);
            sfx.install();
            ui.closeModal();
            ui.toast(f.tetherExtended ? 'EVA tether extended to 18.5m' : 'EVA tether reverted to 13.6m');
            if (f.tetherExtended && f.localAiInstalled) {
              const line = await novaLine(
                `Tether winch released to 18.5m. Tell ${CREW[evaSpecialist()].name} they can now reach the floating Decryptor card past the antenna mast.`,
                `Tether lock released. ${CREW[evaSpecialist()].name} can now reach the Decryptor card past the antenna mast.`,
              );
              ui.say([nova(line)]);
            }
          }, 'primary');
          row.append(toggle, ui.button('Keep current', ui.closeModal));
          body.append(p, row);
        });
        sfx.click();
      },
    },
    {
      id: 'engDoor', x: 5.95, y: 2.3, z: -2.3, r: 1.3, key: () => f.oxygenAssigned && !f.seenKeypad,
      label: () => 'Go to engineering',
      use() {
        sfx.door();
        c.engDoor.setOpen(true);
        game.travel(state.active, 'engineering', -5.5, -1.2, () => c.engDoor.setOpen(false));
      },
    },
  ];
}
