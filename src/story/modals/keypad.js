import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { decryptAccessCode } from '../../core/nova.js';
import { f, nova, crew, survey } from '../helpers.js';

export function openKeypadModal(game) {
  const e = game.engineering;
  const glyphs = document.createElement('div');
  glyphs.className = 'glyphs';
  glyphs.textContent = state.encryptedCode;

  if (!f.seenKeypad) {
    ui.openModal('Engineering keypad', (body) => {
      const p = document.createElement('p');
      p.textContent = 'The access code is on screen, but it is scrambled.';
      body.append(glyphs, p, ui.button('Ask NOVA how to open it', ui.closeModal, 'primary'));
    }, {
      onClose: () => survey('seenKeypad', [
        crew(state.active, 'NOVA, how do we open this?'),
        nova('Encrypted access sequence detected.'),
        nova('I require a decryption module to interpret this information.'),
      ]),
    });
    sfx.click();
    return;
  }

  ui.openModal('Engineering keypad', (body) => {
    const p = document.createElement('p');
    p.textContent = 'Enter the 4-digit access code, or use NOVA with the Decryptor card installed in the shared wrist computer.';
    const aiOut = document.createElement('p');
    aiOut.className = 'note';
    aiOut.textContent = f.codeDecrypted ? `NOVA already decoded this cipher: ${state.accessCode}` : '';

    const form = document.createElement('form');
    form.className = 'row';
    form.style.marginBottom = '12px';
    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.maxLength = 4;
    codeInput.placeholder = '4-digit code';
    codeInput.style.cssText = 'width:140px;background:#061018;color:var(--fg);border:1px solid var(--line);padding:8px 10px;font:600 18px monospace;letter-spacing:0.2em;text-align:center';
    const unlockBtn = ui.button('Unlock', null, 'primary');
    unlockBtn.type = 'submit';
    const err = document.createElement('p');
    err.className = 'msg';
    form.append(codeInput, unlockBtn);

    form.onsubmit = (ev) => {
      ev.preventDefault();
      if (codeInput.value.trim() === state.accessCode) {
        f.engineeringDoorUnlocked = true;
        e.locked.setOpen(true);
        sfx.install();
        sfx.door();
        ui.closeModal();
        ui.toast('Engineering spares unlocked');
        ui.say([nova('Access code accepted. Spares compartment is now open.')]);
      } else {
        sfx.denied();
        err.textContent = 'Invalid access code.';
      }
    };

    const decBtn = ui.button('Decrypt with NOVA + Decryptor', async () => {
      const hasBoth = state.inventory.active.includes('ai') && state.inventory.active.includes('decrypt');
      if (!hasBoth) {
        sfx.denied();
        err.textContent = 'Install both Local AI and Decryptor in the shared wrist computer (press I) first.';
        return;
      }
      decBtn.disabled = true;
      aiOut.textContent = 'NOVA is decrypting with local OpenVINO...';
      const reply = await decryptAccessCode();
      f.codeDecrypted = true;
      aiOut.textContent = reply;
      decBtn.disabled = false;
      sfx.wrist();
    });

    body.append(glyphs, p, form, decBtn, aiOut, err);
  });
  sfx.click();
}
