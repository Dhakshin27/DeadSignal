import { state, CREW } from '../core/state.js';
import * as ui from '../ui/index.js';
import { sfx } from '../core/audio.js';

export const f = state.flags;
export const allSystemsRestored = () =>
  f.externalWiringRepaired && f.airlockObstructionCleared && f.thermalRegulatorRepaired && f.panelRepaired;
export const nova = (text) => ({ who: 'NOVA', text });
export const crew = (w, text) => ({ who: CREW[w].name, text });
export const speak = (text) => ui.say([f.localAiInstalled ? nova(text) : crew(state.active, text)]);
export const needAir = () => {
  speak('We should secure an air supply before surveying the damage.');
  sfx.denied();
};

export function checkSurveyComplete() {
  if (f.chapter1Complete || !(f.seenConsole && f.seenKeypad && f.seenPower && f.seenAirlock)) return;
  f.chapter1Complete = true;
  ui.say([
    nova('Damage survey complete. Power input lost, airlock jammed, engineering locked behind an encrypted keypad.'),
    nova('I am picking up a Decryptor card signature past the antenna mast, just beyond current tether range.'),
    nova(`Release the tether winch lock beside the cockpit airlock so ${CREW.B.name} can reach it.`),
  ]);
}

export function survey(flag, lines) {
  const first = !f[flag];
  f[flag] = true;
  if (first) ui.say(lines, checkSurveyComplete);
  return first;
}
