import { collectCard, CARDS } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { f, nova, speak } from '../helpers.js';

const MANUAL_PAGES = [
  'PAGE 1/4 · EVA AIRLOCK HYDRAULICS: Depressurization interlock MK-IV requires dual-operator override. Interior operator primes manifold pressure to 210 kPa before exterior operator disengages spar jam.',
  'PAGE 2/4 · MAIN BUS COUPLING SPEC: Three-phase umbilical (Red, Blue, Yellow). Improper phase mapping triggers arc-fault trip. Refer to vessel-specific terminal pinout loaded into Repair Protocol ROM.',
  'PAGE 3/4 · COOLANT LOOP B: Ethylene-glycol primary intake must reach Core Heat Exchanger without cross-contaminating Sodium-exhaust return line. Isolate all crossover bypass valves.',
  'PAGE 4/4 · DIAGNOSTIC INDEX: 428 sub-routines archived. Install the enclosed Repair Protocol data card into the shared wrist computer so NOVA can parse and summarize active procedures.',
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
