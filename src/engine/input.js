import * as ui from '../ui/index.js';
import { $ } from '../ui/index.js';
import { initAudio, toggleMute } from '../core/audio.js';

export function bindInput({ getMode, getNear, interact, switchCrew, wrist, askNova, startIntro, endIntro }) {
  const held = new Set();
  const mute = () => { $('btnMute').textContent = toggleMute() ? 'Sound off' : 'Sound on'; };

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      if (e.code === 'Escape' && !ui.modalLocked()) ui.closeModal();
      return;
    }
    const k = e.code;
    const mode = getMode();
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && mode !== 'title' && !ui.modalOpen()) {
      e.preventDefault();
    }
    held.add(k);
    if (e.repeat) return;
    if (mode === 'intro' && (k === 'Space' || k === 'Enter' || k === 'Escape')) return endIntro();
    if (k === 'KeyE') interact();
    else if (k === 'KeyQ') switchCrew();
    else if (k === 'KeyI' || k === 'Tab') wrist();
    else if (k === 'KeyN') askNova();
    else if (k === 'KeyM') mute();
    else if (k === 'Space' && !ui.modalOpen()) ui.skipLine();
    else if (k === 'Escape' && !ui.modalLocked()) ui.closeModal();
  });

  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  $('prompt').onclick = () => getNear() && interact();
  $('btnWrist').onclick = wrist;
  $('btnAsk').onclick = askNova;
  $('btnSwitch').onclick = switchCrew;
  $('btnMute').onclick = mute;
  $('dialogue').onclick = ui.skipLine;
  $('modalClose').onclick = ui.closeModal;
  $('skip').onclick = endIntro;
  $('start').onclick = () => { initAudio(); startIntro(); };

  // HUD buttons must not keep focus, otherwise Space would press them again.
  document.querySelectorAll('#bar button, #start, #skip').forEach((b) => b.addEventListener('mouseup', () => b.blur()));

  return held;
}
