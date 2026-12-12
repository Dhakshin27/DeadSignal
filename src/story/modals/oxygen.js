import { state, CREW } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova } from '../helpers.js';

export function chooseOxygen(game) {
  ui.openModal('Oxygen reserve', (body) => {
    const p = document.createElement('p');
    p.textContent = 'Two cylinders survived. One is full. One holds 12%. Work outside uses oxygen about three times faster. Who takes the full one?';
    body.append(p);
    const give = (who) => {
      state.cylinders[1].owner = who;
      state.cylinders[2].owner = who === 'A' ? 'B' : 'A';
      f.oxygenAssigned = true;
      sfx.install();
      game.cockpit.takeTanks();
      ui.closeModal();
      const other = who === 'A' ? 'B' : 'A';
      ui.say([
        nova(`${CREW[who].name} has the full cylinder and is cleared for EVA spacewalks. ${CREW[other].name} stays inside. You can swap cylinders from the wrist while both are inside.`),
        nova('Now, the damage. Check the main console, the engineering compartment, and the hull outside.'),
        nova(`Press Q to switch between ${CREW.A.name} and ${CREW.B.name}. Whoever holds the fuller cylinder can use the airlock.`),
      ]);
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
