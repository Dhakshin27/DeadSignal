import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { getPanelBreakerHint, getPanelWireHint } from '../../core/nova.js';
import { f, nova, allSystemsRestored } from '../helpers.js';

const COLORS = { Red: '#ff5a46', Blue: '#4aa8d8', Yellow: '#ffc86b', Cyan: '#6fe3ff' };
const PORTS = ['P1', 'P2', 'P3', 'P4'];

export function openPanelPuzzle(game) {
  sfx.click();
  // Start all levers opposite to target so player must flick them using NOVA's hint
  const levers = state.panelLevers.map((v) => (v === 'UP' ? 'DOWN' : 'UP'));
  const wires = { Red: 'P1', Blue: 'P1', Yellow: 'P1', Cyan: 'P1' };

  ui.openModal('Distribution panel', (body) => {
    const topSec = document.createElement('div');
    topSec.style.cssText = 'border:1px solid rgba(111,227,255,.25);background:#050b11;padding:10px;margin-bottom:10px';
    const topTitle = document.createElement('div');
    topTitle.className = 'note';
    topTitle.textContent = 'SECTION 1 · BREAKER LEVERS (Light all 5 indicators)';
    const bulbs = document.createElement('div');
    bulbs.className = 'row';
    bulbs.style.cssText = 'justify-content:space-around;margin:8px 0';
    const leverRow = document.createElement('div');
    leverRow.className = 'row';
    leverRow.style.cssText = 'justify-content:space-around;margin-bottom:8px';
    const topHint = document.createElement('p');
    topHint.className = 'note';
    topHint.style.margin = '6px 0 0';

    const botSec = document.createElement('div');
    botSec.style.cssText = 'border:1px solid rgba(111,227,255,.25);background:#050b11;padding:10px;margin-bottom:10px';
    const botTitle = document.createElement('div');
    botTitle.className = 'note';
    botTitle.textContent = 'SECTION 2 · FIX WIRING (Connect each lead to its port)';
    const svgBox = document.createElement('div');
    svgBox.style.margin = '8px 0';
    const wireGrid = document.createElement('div');
    wireGrid.className = 'row';
    wireGrid.style.marginBottom = '8px';
    const botHint = document.createElement('p');
    botHint.className = 'note';
    botHint.style.margin = '6px 0 0';

    const err = document.createElement('p');
    err.className = 'msg';

    const renderTop = () => {
      bulbs.replaceChildren();
      leverRow.replaceChildren();
      levers.forEach((val, i) => {
        const lit = val === state.panelLevers[i];
        const b = document.createElement('div');
        b.style.cssText = `width:22px;height:22px;border-radius:50%;border:1px solid #3c4d5e;background:${lit ? '#63d69a' : '#182028'};box-shadow:${lit ? '0 0 12px #63d69a' : 'none'}`;
        bulbs.append(b);

        const sw = ui.button(`L${i + 1}: ${val}`, () => {
          levers[i] = levers[i] === 'UP' ? 'DOWN' : 'UP';
          sfx.click();
          renderTop();
        }, val === 'UP' ? 'primary' : '');
        sw.style.minWidth = '74px';
        leverRow.append(sw);
      });
    };

    const renderWires = () => {
      const yLeft = { Red: 16, Blue: 44, Yellow: 72, Cyan: 100 };
      const yRight = { P1: 16, P2: 44, P3: 72, P4: 100 };
      const paths = Object.keys(COLORS).map((c) => {
        const y1 = yLeft[c];
        const y2 = yRight[wires[c]];
        return `<path d="M 55 ${y1} C 140 ${y1}, 180 ${y2}, 265 ${y2}" fill="none" stroke="${COLORS[c]}" stroke-width="5" stroke-linecap="round"/>` +
          `<rect x="4" y="${y1 - 9}" width="50" height="18" rx="3" fill="#0d1720" stroke="${COLORS[c]}" stroke-width="1.5"/>` +
          `<text x="29" y="${y1 + 4}" text-anchor="middle" fill="#e3eaee" font-size="10" font-family="monospace">${c.toUpperCase()}</text>`;
      }).join('');
      const portsSvg = PORTS.map((p) => {
        const y = yRight[p];
        return `<rect x="266" y="${y - 9}" width="44" height="18" rx="3" fill="#0d1720" stroke="#4a6070" stroke-width="1.5"/>` +
          `<text x="288" y="${y + 4}" text-anchor="middle" fill="#e3eaee" font-size="10" font-family="monospace">${p}</text>`;
      }).join('');
      svgBox.innerHTML = `<svg viewBox="0 0 316 116" style="width:100%;height:auto;display:block;background:#03070b;border:1px solid #1b2a36">${paths}${portsSvg}</svg>`;
    };

    for (const c of Object.keys(COLORS)) {
      const sel = document.createElement('select');
      sel.style.cssText = `background:#061018;color:${COLORS[c]};border:1px solid ${COLORS[c]};padding:5px 8px;font:600 13px monospace`;
      for (const p of PORTS) {
        const o = document.createElement('option');
        o.value = p;
        o.textContent = `${c}: ${p}`;
        sel.append(o);
      }
      sel.onchange = () => { wires[c] = sel.value; sfx.click(); renderWires(); };
      wireGrid.append(sel);
    }

    const askBreakers = ui.button('Ask NOVA (Breakers)', async () => {
      askBreakers.disabled = true;
      topHint.textContent = 'NOVA is reading breaker diagnostics...';
      topHint.textContent = await getPanelBreakerHint();
      askBreakers.disabled = false;
      sfx.wrist();
    });
    const askWires = ui.button('Ask NOVA (Wiring)', async () => {
      askWires.disabled = true;
      botHint.textContent = 'NOVA is reading wiring schematic...';
      botHint.textContent = await getPanelWireHint();
      askWires.disabled = false;
      sfx.wrist();
    });

    topSec.append(topTitle, bulbs, leverRow, askBreakers, topHint);
    botSec.append(botTitle, svgBox, wireGrid, askWires, botHint);

    const engage = ui.button('Engage distribution panel', () => {
      if (!state.inventory.active.includes('repair')) {
        sfx.denied();
        err.textContent = 'Repair Protocol must remain installed in the wrist computer (I).';
        return;
      }
      const leversOk = levers.every((v, i) => v === state.panelLevers[i]);
      const wiresOk = Object.keys(COLORS).every((c) => wires[c] === state.panelWireMap[c]);
      if (!leversOk || !wiresOk) {
        sfx.denied();
        err.textContent = !leversOk
          ? 'Not all 5 breaker lights are lit. Check NOVA’s breaker hint.'
          : 'Wiring mismatch. Check NOVA’s wiring hint.';
        return;
      }
      f.panelRepaired = true;
      game.engineering.repairPanel();
      if (allSystemsRestored()) game.cockpit.setDamaged(false);
      sfx.complete();
      ui.closeModal();
      ui.toast('Distribution panel restored!');
      ui.say([nova(allSystemsRestored()
        ? 'Distribution panel online! All systems are restored — head to the cockpit Comms console to contact Earth.'
        : 'Engineering distribution panel online!')]);
    }, 'primary');

    renderTop();
    renderWires();
    body.append(topSec, botSec, engage, err);
  });
}
