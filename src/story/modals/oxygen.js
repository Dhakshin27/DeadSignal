import { state, CREW } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { novaLine } from '../../core/nova.js';
import { f, nova } from '../helpers.js';

export function chooseOxygen(game) {
  ui.openModal('Oxygen reserve', (body) => {
    const p = document.createElement('p');
    p.textContent = 'Two cylinders survived. One is full. One holds 12%. Work outside uses oxygen about three times faster. Who takes the full one?';
    body.append(p);
    const give = async (who) => {
      state.cylinders[1].owner = who;
      state.cylinders[2].owner = who === 'A' ? 'B' : 'A';
      f.oxygenAssigned = true;
      sfx.install();
      game.cockpit.takeTanks();
      ui.closeModal();
      const other = who === 'A' ? 'B' : 'A';
      const line = await novaLine(
        `${CREW[who].name} took the 100% oxygen cylinder and is cleared for EVA; ${CREW[other].name} has the 12% cylinder inside. Tell them to inspect the main console, engineering keypad, and hull exterior (switch with Q).`,
        `${CREW[who].name} has the full cylinder for EVA; ${CREW[other].name} stays inside. Check the main console, engineering keypad, and hull outside (press Q to switch).`,
      );
      ui.say([nova(line)]);
    };
    const row = document.createElement('div');
    row.className = 'row';
    row.append(
      ui.button(`${CREW.B.name} (exterior)`, () => give('B'), 'primary'),
      ui.button(`${CREW.A.name} (interior)`, () => give('A')),
    );
    body.append(row);
  });
}
