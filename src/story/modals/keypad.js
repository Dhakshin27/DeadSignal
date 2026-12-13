// Engineering keypad as a wall-mounted device. Plain DOM and CSS: no WebGL, no
// frame loop, no blur filters. Animations use only transform and opacity.
import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { decryptAccessCode } from '../../core/nova.js';
import { f, nova, crew, survey } from '../helpers.js';

const CSS = `
.kp{position:fixed;inset:0;z-index:50;display:flex;overflow:auto;padding:16px;box-sizing:border-box;background:rgba(2,5,8,.9);
  font-family:"Barlow Condensed","Arial Narrow",sans-serif;color:#cfdbe1;user-select:none}
.kp *{box-sizing:border-box}
.kp-unit{position:relative;margin:auto;display:grid;grid-template-columns:330px 232px;gap:20px;padding:34px 30px 30px;border-radius:14px;
  background:linear-gradient(160deg,#4b545b,#2a3137 45%,#1c2227);border:1px solid #6a747b;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 -3px 0 rgba(0,0,0,.45),0 24px 60px rgba(0,0,0,.7);animation:kp-rise .25s ease-out}
.kp-screw{position:absolute;width:13px;height:13px;border-radius:50%;background:linear-gradient(135deg,#b9c2c7,#4a5358);box-shadow:0 1px 2px #000}
.kp-screw::after{content:"";position:absolute;left:2px;right:2px;top:6px;height:1.5px;background:#20262a;transform:rotate(38deg)}
.kp-plate{position:absolute;left:44px;right:44px;top:10px;display:flex;justify-content:space-between;white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:.3em;color:#aab6bd}
.kp-col{display:flex;flex-direction:column;gap:14px;min-width:0}

.kp-crt{position:relative;height:214px;padding:14px 16px;border-radius:8px;border:6px solid #0c0f11;overflow:hidden;display:flex;flex-direction:column;justify-content:space-evenly;text-align:center;
  background:radial-gradient(ellipse at 50% 40%,#2a1704,#0b0601 75%);color:#ffb347}
.kp-crt::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,.28) 3px 4px),linear-gradient(135deg,rgba(255,255,255,.08),transparent 40%)}
.kp-state{font-size:15px;font-weight:700;letter-spacing:.3em}
.kp-glyphs{font:30px/1.2 monospace;letter-spacing:.12em;text-shadow:0 0 10px currentColor;word-break:break-all}
.kp-cells{display:flex;justify-content:center;gap:9px}
.kp-cell{width:42px;height:50px;display:grid;place-items:center;border:1px solid currentColor;border-radius:3px;font:700 30px monospace;opacity:.55}
.kp-cell.full{opacity:1;text-shadow:0 0 10px currentColor}
.kp-cell.next{opacity:1;animation:kp-blink 1s steps(2) infinite}
.kp-crt.ok{color:#6dffa8;background:radial-gradient(ellipse at 50% 40%,#06301a,#010c06 75%)}
.kp-crt.bad{color:#ff5a46;background:radial-gradient(ellipse at 50% 40%,#350904,#0e0201 75%)}

.kp-nova{min-height:62px;padding:8px 12px;background:#04121a;border:1px solid #1d4556;border-radius:6px;font:500 15px/1.3 "Barlow",system-ui,sans-serif;color:#bfeefa}
.kp-nova b{display:block;font:700 12px "Barlow Condensed","Arial Narrow",sans-serif;letter-spacing:.3em;color:#6fe3ff;margin-bottom:2px}

.kp button{font-family:inherit;cursor:pointer;margin:0;text-transform:uppercase;letter-spacing:.1em;border:0;
  transition:transform .06s;box-shadow:0 5px 0 #07090a,0 7px 10px rgba(0,0,0,.5)}
.kp button:active:not(:disabled),.kp button.down{transform:translateY(4px);box-shadow:0 1px 0 #07090a,0 2px 4px rgba(0,0,0,.5)}
.kp button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.kp button:disabled{cursor:default;filter:saturate(.3) brightness(.7)}
.kp-keys{display:grid;grid-template-columns:repeat(3,1fr);gap:13px;padding:14px 14px 18px;border-radius:8px;background:#14191d;box-shadow:inset 0 3px 8px rgba(0,0,0,.6)}
.kp .kp-key{height:48px;border-radius:7px;font-size:25px;font-weight:700;color:#eef4f6;background:linear-gradient(#5b666e,#333c43)}
.kp .kp-key.clr{font-size:16px;background:linear-gradient(#8a4636,#552419)}
.kp .kp-key.ent{font-size:16px;background:linear-gradient(#2f7a52,#17452d)}
.kp .kp-wide{display:flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:8px 14px;border-radius:7px;font-size:16px;font-weight:700;color:#efe9ff;background:linear-gradient(#5f4b93,#38295f)}
.kp-chip{width:26px;height:18px;border-radius:3px;background:repeating-linear-gradient(90deg,#d9b45a 0 3px,#6e5621 3px 6px)}

.kp-lock{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;letter-spacing:.24em;color:#9aa7ae}
.kp-led{width:11px;height:11px;border-radius:50%;background:#ff4a35;box-shadow:0 0 9px #ff4a35}
.kp-led.ok{background:#5cffa0;box-shadow:0 0 9px #5cffa0}
.kp-bolts{flex:1;display:grid;gap:4px;overflow:hidden}
.kp-bolts i{display:block;height:6px;border-radius:2px;background:linear-gradient(#d5dde1,#636d73);transition:transform .45s cubic-bezier(.6,0,.2,1)}
.kp-unit.open .kp-bolts i{transform:translateX(-86%)}
.kp-unit.open .kp-bolts i:nth-child(2){transition-delay:.18s}
.kp-unit.open .kp-bolts i:nth-child(3){transition-delay:.36s}
.kp-glow{position:absolute;inset:-6px;border-radius:18px;border:3px solid #6dffa8;box-shadow:0 0 50px #2bd977;opacity:0;pointer-events:none}
.kp-unit.open .kp-glow{animation:kp-flash 1.6s .5s ease-out}
.kp-unit.shake{animation:kp-shake .4s}

.kp .kp-back{position:fixed;right:18px;bottom:12px;background:none;box-shadow:none;color:#8fa8b4;font-size:15px;font-weight:600;letter-spacing:.16em}
.kp .kp-back:hover{color:#fff}

@keyframes kp-rise{from{opacity:0;transform:translateY(30px)}}
@keyframes kp-blink{50%{opacity:.35}}
@keyframes kp-shake{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}
@keyframes kp-flash{25%{opacity:1}}
@media (min-width:900px) and (min-height:640px){.kp-unit{zoom:1.35}}
@media (max-width:640px){.kp{padding-bottom:46px}.kp-unit{grid-template-columns:minmax(0,300px);padding:32px 18px 22px}.kp-plate{letter-spacing:.1em}}
@media (prefers-reduced-motion:reduce){.kp *{animation:none!important;transition:none!important}}
`;

const make = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
function key(label, cls, onPress) {
  const b = make('button', cls, label);
  b.type = 'button';
  b.onmousedown = (ev) => ev.preventDefault(); // keep Enter from re-pressing the last clicked key
  b.onclick = onPress;
  return b;
}
const scramble = (ch) => (ch === ' ' ? ' ' : '⟟⌰⍜⎅⏃⌇⊑⋔⍀⎎'[Math.floor(Math.random() * 10)]);

// The casing, screen and lock that both visits share.
function device(body) {
  if (!document.getElementById('kp-css')) {
    const style = make('style');
    style.id = 'kp-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  const root = make('div', 'kp');
  const unit = make('div', 'kp-unit');
  for (const pos of ['left:12px;top:12px', 'right:12px;top:12px', 'left:12px;bottom:12px', 'right:12px;bottom:12px']) {
    const s = make('span', 'kp-screw');
    s.style.cssText = pos;
    unit.append(s);
  }
  const plate = make('div', 'kp-plate');
  plate.append(make('span', '', 'SPARES COMPARTMENT'), make('span', '', 'SEC-03'));

  const left = make('div', 'kp-col');
  const right = make('div', 'kp-col');
  const crt = make('div', 'kp-crt');
  const status = make('div', 'kp-state', 'ENCRYPTED');
  status.setAttribute('role', 'status');
  const glyphs = make('div', 'kp-glyphs', state.encryptedCode);
  crt.append(status, glyphs);

  const lock = make('div', 'kp-lock');
  const led = make('span', 'kp-led');
  const bolts = make('span', 'kp-bolts');
  bolts.append(make('i'), make('i'), make('i'));
  const lockText = make('span', '', 'LOCKED');
  lock.append(led, lockText, bolts);

  const readout = make('div', 'kp-nova');
  readout.setAttribute('aria-live', 'polite');
  const novaText = make('span');
  readout.append(make('b', '', 'NOVA'), novaText);

  left.append(crt, lock);
  unit.append(plate, left, right, make('div', 'kp-glow'));
  const back = key('Esc · Step back', 'kp-back', ui.closeModal);
  root.append(unit, back);
  body.replaceChildren(root);
  document.activeElement?.blur?.(); // a focused button behind the keypad would swallow Enter
  return { root, unit, left, right, crt, status, glyphs, led, lockText, readout, novaText, back };
}

export function openKeypadModal(game) {
  const e = game.engineering;

  // ---------- first visit: the code is unreadable ----------
  if (!f.seenKeypad) {
    ui.openModal('Engineering keypad', (body) => {
      const d = device(body);
      d.novaText.textContent = 'The access code is on screen, but it is scrambled.';
      const askKey = key('Ask NOVA how to open it', 'kp-wide', ui.closeModal);
      d.right.style.justifyContent = 'space-between';
      d.right.append(d.readout, askKey);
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

  // ---------- later visits: decrypt and enter ----------
  ui.openModal('Engineering keypad', (body) => {
    const d = device(body);
    const length = String(state.accessCode).length;
    let typed = '', locked = false, spin = 0;

    const cells = make('div', 'kp-cells');
    cells.append(...Array.from({ length }, () => make('span', 'kp-cell')));
    d.crt.append(cells);

    const draw = () => [...cells.children].forEach((c, i) => {
      c.textContent = typed[i] ?? '';
      c.className = 'kp-cell' + (i < typed.length ? ' full' : i === typed.length ? ' next' : '');
    });
    const screen = (mode, text) => {
      d.crt.className = 'kp-crt' + (mode ? ` ${mode}` : '');
      d.status.textContent = text;
    };
    const idle = () => screen('', f.codeDecrypted ? 'ENTER CODE' : 'ENCRYPTED');

    function press(digit) {
      if (locked || typed.length >= length) return;
      typed += digit;
      sfx.click();
      draw();
    }
    function erase() {
      if (locked) return;
      typed = typed.slice(0, -1);
      sfx.click();
      draw();
    }
    function clear() {
      if (locked) return;
      typed = '';
      sfx.click();
      draw();
    }
    function submit() {
      if (locked || !typed) return;
      locked = true;
      if (typed !== String(state.accessCode)) {
        sfx.denied();
        screen('bad', 'ACCESS DENIED');
        d.unit.classList.remove('shake');
        void d.unit.offsetWidth;
        d.unit.classList.add('shake');
        setTimeout(() => { typed = ''; locked = false; draw(); idle(); }, 800);
        return;
      }
      f.engineeringDoorUnlocked = true;
      sfx.install();
      screen('ok', 'ACCESS GRANTED');
      d.led.classList.add('ok');
      d.lockText.textContent = 'RELEASED';
      d.unit.classList.add('open');
      d.back.hidden = true;
      setTimeout(() => sfx.complete(), 500);
      // Open the door as the keypad drops away, so the player sees it move.
      // This runs even if they step back early.
      setTimeout(() => {
        if (d.root.isConnected && d.root.getClientRects().length) ui.closeModal();
        e.locked.setOpen(true);
        sfx.door();
        ui.toast('Engineering spares unlocked');
        ui.say([nova('Access code accepted. Spares compartment is now open.')]);
      }, 1800);
    }

    const pad = make('div', 'kp-keys');
    for (const n of '123456789') pad.append(key(n, 'kp-key', () => press(n)));
    pad.append(key('CLR', 'kp-key clr', clear), key('0', 'kp-key', () => press('0')), key('ENT', 'kp-key ent', submit));
    d.right.append(pad);

    // the Decryptor
    const decKey = key('Run Decryptor', 'kp-wide', async () => {
      const cards = state.inventory.active;
      if (!cards.includes('ai') || !cards.includes('decrypt')) {
        sfx.denied();
        d.novaText.textContent = 'Install both Local AI and Decryptor in the shared wrist computer (press I) first.';
        return;
      }
      decKey.disabled = true;
      sfx.click();
      d.novaText.textContent = 'Decrypting with local OpenVINO...';
      const chars = [...String(state.encryptedCode)];
      spin = setInterval(() => { d.glyphs.textContent = chars.map(scramble).join(''); }, 90);
      try {
        const reply = await decryptAccessCode();
        f.codeDecrypted = true;
        clearInterval(spin);
        sfx.wrist();
        d.novaText.textContent = reply;
        reveal();
      } catch {
        clearInterval(spin);
        d.glyphs.textContent = state.encryptedCode;
        d.novaText.textContent = 'Decryption failed. Try again.';
        decKey.disabled = false;
      }
    });
    decKey.prepend(make('span', 'kp-chip'));

    // the digits surface out of the cipher one at a time
    function reveal() {
      const code = String(state.accessCode);
      let shown = 0;
      (function step() {
        d.glyphs.textContent = [...code].map((c, i) => (i < shown ? c : scramble(c))).join(' ');
        if (shown++ < code.length) { sfx.click(); setTimeout(step, 180); } else if (!locked) idle();
      })();
    }

    d.left.append(d.readout, decKey);
    if (f.codeDecrypted) {
      d.glyphs.textContent = [...String(state.accessCode)].join(' ');
      d.novaText.textContent = `NOVA already decoded this cipher: ${state.accessCode}`;
      decKey.disabled = true;
    } else {
      d.novaText.textContent = 'Enter the access code, or run the Decryptor from the shared wrist computer.';
    }
    idle();
    draw();

    // keyboard: digits, Backspace, Enter. The listener removes itself once the keypad is gone.
    const onKey = (ev) => {
      if (!d.root.isConnected || !d.root.getClientRects().length) {
        window.removeEventListener('keydown', onKey);
        clearInterval(spin);
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (/^\d$/.test(ev.key)) press(ev.key);
      else if (ev.key === 'Backspace') erase();
      else if (ev.key === 'Enter' && !ev.target.closest?.('.kp button')) submit();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
  });
  sfx.click();
}