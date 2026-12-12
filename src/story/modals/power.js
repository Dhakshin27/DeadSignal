import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { getPowerGuidance } from '../../core/nova.js';
import { f, nova, allSystemsRestored } from '../helpers.js';

export function openPowerRepairModal(game) {
  sfx.click();
  ui.openModal('External power coupling', (body) => {
    const p = document.createElement('p');
    p.textContent = 'Connect each loose lead to its matching terminal (T1, T2, T3). Repair Protocol must remain installed in the watch.';
    const aiOut = document.createElement('p');
    aiOut.className = 'note';
    const pick = {};
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;gap:8px;margin-bottom:12px';

    for (const color of ['Red', 'Blue', 'Yellow']) {
      const row = document.createElement('div');
      row.className = 'row';
      row.style.alignItems = 'center';
      const lbl = document.createElement('span');
      lbl.textContent = `${color} lead →`;
      lbl.style.cssText = 'width:100px;font-weight:600';
      const sel = document.createElement('select');
      sel.style.cssText = 'background:#061018;color:var(--fg);border:1px solid var(--line);padding:6px 10px;font:15px var(--body)';
      for (const port of ['T1', 'T2', 'T3']) {
        const o = document.createElement('option');
        o.value = port;
        o.textContent = port;
        sel.append(o);
      }
      pick[color] = sel;
      row.append(lbl, sel);
      grid.append(row);
    }

    const err = document.createElement('p');
    err.className = 'msg';
    const askBtn = ui.button('Ask NOVA (OpenVINO)', async () => {
      askBtn.disabled = true;
      aiOut.textContent = 'NOVA is reading Repair Protocol pinout...';
      aiOut.textContent = await getPowerGuidance();
      askBtn.disabled = false;
      sfx.wrist();
    });
    const applyBtn = ui.button('Connect leads', () => {
      if (!state.inventory.active.includes('repair')) {
        sfx.denied();
        err.textContent = 'Repair Protocol card is not installed in the watch.';
        return;
      }
      if (pick.Red.value === state.wireMap.Red && pick.Blue.value === state.wireMap.Blue && pick.Yellow.value === state.wireMap.Yellow) {
        f.externalWiringRepaired = true;
        game.exterior.repairPower();
        if (allSystemsRestored()) game.cockpit.setDamaged(false);
        sfx.install();
        ui.closeModal();
        ui.toast('External power bus restored!');
        ui.say([nova(allSystemsRestored()
          ? 'Power coupling rewired and all systems are online! Head to the cockpit Comms console to contact Earth.'
          : 'Power coupling rewired and verified. Main bus voltage is nominal.')]);
      } else {
        sfx.denied();
        err.textContent = 'Incorrect terminal mapping. Ask NOVA with Repair Protocol installed.';
      }
    }, 'primary');

    const row = document.createElement('div');
    row.className = 'row';
    row.append(applyBtn, askBtn);
    body.append(p, grid, row, aiOut, err);
  });
}
