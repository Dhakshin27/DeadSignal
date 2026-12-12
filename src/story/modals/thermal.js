import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova, allSystemsRestored } from '../helpers.js';

export function openThermalValveGame(game) {
  sfx.click();
  const valves = { V1: false, V2: true, V3: false, V4: true, V5: true, V6: true };
  const hasThermal = () => state.inventory.active.includes('thermal');

  ui.openModal('Maintenance 04 · Thermal Loop', (body) => {
    const info = document.createElement('p');
    const svgWrap = document.createElement('div');
    svgWrap.style.cssText = 'background:#04080d;border:1px solid var(--line);padding:10px;margin-bottom:10px';
    const status = document.createElement('p');
    status.className = 'note';
    const vRow = document.createElement('div');
    vRow.className = 'row';
    vRow.style.marginBottom = '10px';

    const computeFlow = () => {
      const edges = [
        ['C_SRC', 'C_MID', valves.V1],
        ['C_MID', 'CORE', valves.V2],
        ['H_SRC', 'H_MID', valves.V3],
        ['H_MID', 'VENT', valves.V4],
        ['C_MID', 'H_MID', valves.V5],
        ['C_SRC', 'H_MID', valves.V6],
      ];
      const reach = (start) => {
        const seen = new Set([start]);
        const q = [start];
        while (q.length) {
          const cur = q.shift();
          for (const [a, b, open] of edges) {
            if (!open) continue;
            if (a === cur && !seen.has(b)) { seen.add(b); q.push(b); }
            if (b === cur && !seen.has(a)) { seen.add(a); q.push(a); }
          }
        }
        return seen;
      };
      const cool = reach('C_SRC');
      const heat = reach('H_SRC');
      const mixed = [...cool].some((n) => heat.has(n));
      return { cool, heat, mixed, edges, win: cool.has('CORE') && heat.has('VENT') && !mixed };
    };

    const render = () => {
      const thermal = hasThermal();
      const { cool, heat, mixed, edges, win } = computeFlow();
      info.textContent = thermal
        ? 'Thermal Vision active: Open valves to route Coolant (cyan) to Core and Heat (orange) to Vent. Close crossovers so they NEVER meet.'
        : 'THERMAL SENSOR OFFLINE: Pipes look identical without Thermal Vision installed in the shared wrist computer (I).';

      const segColor = (a, b, open) => {
        if (!thermal) return open ? '#5b656e' : '#2a3036';
        if (!open) return '#262d34';
        const c = cool.has(a) && cool.has(b);
        const h = heat.has(a) && heat.has(b);
        if (c && h) return '#ff3060';
        if (c) return '#6fe3ff';
        if (h) return '#ff7a3c';
        return '#44505a';
      };

      const pts = { C_SRC: [45, 40], C_MID: [185, 40], CORE: [345, 40], H_SRC: [45, 130], H_MID: [185, 130], VENT: [345, 130] };
      const lines = edges.map(([a, b, open], idx) => {
        const [x1, y1] = pts[a];
        const [x2, y2] = pts[b];
        const col = segColor(a, b, open);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="8" stroke-linecap="round"/>` +
          `<circle cx="${mx}" cy="${my}" r="11" fill="${open ? '#0b1922' : '#2b1212'}" stroke="${open ? '#6fe3ff' : '#ff5a46'}" stroke-width="2"/>` +
          `<text x="${mx}" y="${my + 4}" text-anchor="middle" fill="#e3eaee" font-size="10" font-family="monospace">V${idx + 1}</text>`;
      }).join('');

      const lbl = (x, y, txt, c) =>
        `<rect x="${x - 36}" y="${y - 14}" width="72" height="28" rx="4" fill="#0d1720" stroke="${c}" stroke-width="1.5"/>` +
        `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#e3eaee" font-size="10" font-family="sans-serif">${txt}</text>`;

      svgWrap.innerHTML = `<svg viewBox="0 0 390 170" style="width:100%;height:auto;display:block">${lines}` +
        lbl(45, 40, thermal ? 'COOLANT' : 'IN A', thermal ? '#6fe3ff' : '#667') +
        lbl(345, 40, thermal ? 'CORE IN' : 'OUT A', thermal ? '#6fe3ff' : '#667') +
        lbl(45, 130, thermal ? 'HEAT SRC' : 'IN B', thermal ? '#ff7a3c' : '#667') +
        lbl(345, 130, thermal ? 'VENT OUT' : 'OUT B', thermal ? '#ff7a3c' : '#667') +
        `</svg>`;

      status.textContent = !thermal
        ? 'Install Thermal Vision in the wrist computer (I) to see heat and coolant.'
        : mixed
          ? 'WARNING: Coolant and Heat are mixing! Close crossover valves.'
          : win
            ? 'STABLE: Coolant reaching Core and Heat venting safely!'
            : `Coolant → Core: ${cool.has('CORE') ? 'OK' : 'BLOCKED'} | Heat → Vent: ${heat.has('VENT') ? 'OK' : 'BLOCKED'}`;

      vRow.replaceChildren();
      for (const k of ['V1', 'V2', 'V3', 'V4', 'V5', 'V6']) {
        const b = ui.button(`${k}: ${valves[k] ? 'OPEN' : 'CLOSED'}`, () => {
          valves[k] = !valves[k];
          sfx.click();
          render();
          if (hasThermal() && computeFlow().win && !f.thermalRegulatorRepaired) {
            f.thermalRegulatorRepaired = true;
            if (allSystemsRestored()) game.cockpit.setDamaged(false);
            sfx.complete();
            ui.closeModal();
            ui.toast('Thermal loop stabilized!');
            ui.say([nova(allSystemsRestored()
              ? 'Thermal loop nominal and all ship systems are online! Head to the cockpit Comms console to contact Earth.'
              : 'Coolant and heat exhaust isolated cleanly. Ship thermal regulation is nominal!')]);
          }
        }, valves[k] ? 'primary' : '');
        vRow.append(b);
      }
    };

    render();
    body.append(info, svgWrap, vRow, status, ui.button('Close', ui.closeModal));
  });
}
