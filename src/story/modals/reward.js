
// Shared payoff for a finished repair: flash, sparks, a stamped result and the
// ship's systems coming back one by one. Lay it over a minigame's root element.

import { sfx } from '../../core/audio.js';
import { f, allSystemsRestored } from '../helpers.js';

// [flag, label]
const SYSTEMS = [
  ['externalWiringRepaired', 'External power'],
  ['thermalRegulatorRepaired', 'Thermal loop'],
  ['panelRepaired', 'Power distribution'],
  ['airlockObstructionCleared', 'Airlock'],
];

const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';

const CSS = `
.rw {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 14px;
  padding: 20px;
  text-align: center;
  font-family: ${FONT};
  color: #eafff3;
  background: radial-gradient(
    ellipse at center,
    rgba(3,26,18,.9),
    rgba(1,6,8,.82) 70%
  );
  animation: rw-in .45s ease-out both;
}

.rw canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.rw > *:not(canvas) {
  position: relative;
}

.rw-kicker {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: .5em;
  text-transform: uppercase;
  color: #6dffb0;
  animation: rw-up .4s .15s both;
}

.rw h2 {
  margin: 0;
  font-size: clamp(40px,8vw,86px);
  font-weight: 700;
  line-height: .95;
  letter-spacing: .1em;
  text-transform: uppercase;
  text-shadow: 0 0 30px rgba(109,255,176,.55);
  text-wrap: balance;
  animation: rw-stamp .5s .2s cubic-bezier(.2,1.5,.4,1) both;
}

.rw-line {
  width: min(460px,80vw);
  height: 2px;
  background: linear-gradient(90deg,transparent,#6dffb0,transparent);
  animation: rw-wipe .6s .5s both;
}

.rw ul {
  list-style: none;
  margin: 6px 0;
  padding: 0;
  width: min(380px,86vw);
}

.rw li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 5px 0;
  border-bottom: 1px solid rgba(255,255,255,.1);
  font-size: 18px;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: #587068;
  transition: color .3s,text-shadow .3s;
}

.rw li b {
  font-weight: 700;
}

.rw li span {
  white-space: nowrap;
}

.rw li.on {
  color: #eafff3;
}

.rw li.on b {
  color: #6dffb0;
}

.rw li.new {
  text-shadow: 0 0 14px #6dffb0;
  animation: rw-hit .5s ease-out;
}

.rw-count {
  font-size: 16px;
  letter-spacing: .2em;
  text-transform: uppercase;
  color: #a8cfbd;
  min-height: 20px;
}

.rw button {
  margin-top: 4px;
  padding: 11px 36px;
  font: 700 18px ${FONT};
  letter-spacing: .24em;
  text-transform: uppercase;
  cursor: pointer;
  color: #03140c;
  background: #6dffb0;
  border: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity .4s;
}

.rw button.ready {
  opacity: 1;
  pointer-events: auto;
}

.rw button:hover {
  background: #b4ffd6;
}

.rw button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

@keyframes rw-in {
  from { background-color: #dfffee; }
}

@keyframes rw-up {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}

@keyframes rw-stamp {
  from {
    opacity: 0;
    transform: scale(1.7);
  }
}

@keyframes rw-wipe {
  from { transform: scaleX(0); }
}

@keyframes rw-hit {
  from { transform: translateX(-14px); }
}

@media (prefers-reduced-motion: reduce) {
  .rw, .rw * {
    animation: none !important;
  }
}
`;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);

  if (cls) n.className = cls;
  if (text != null) n.textContent = text;

  return n;
};

export function celebrate(host, {
  title,
  justRestored,
  onContinue
}) {
  // Inject CSS only once.
  if (!document.getElementById('rw-css')) {
    const style = el('style');
    style.id = 'rw-css';
    style.textContent = CSS;
    document.head.append(style);
  }

  const reduced = matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const wrap = el('div', 'rw');
  const canvas = el('canvas');
  const list = el('ul');
  const count = el('div', 'rw-count');
  const go = el('button', '', 'Continue');

  go.type = 'button';
  go.onclick = onContinue;

  wrap.setAttribute('role', 'status');

  wrap.append(
    canvas,
    el('div', 'rw-kicker', 'System restored'),
    el('h2', '', title),
    el('div', 'rw-line'),
    list,
    count,
    go
  );

  host.append(wrap);

  // Build system status list.
  const all = allSystemsRestored();

  const rows = SYSTEMS.map(([flag, label]) => {
    const li = el('li');
    const value = el('b', '', 'Offline');

    li.append(
      el('span', '', label),
      value
    );

    list.append(li);

    return {
      li,
      value,
      flag,
      on: all || !!f[flag] || flag === justRestored
    };
  });

  // Systems report one by one.
  // The system just repaired appears last.
  const order = rows
    .filter(r => r.on)
    .sort(
      (a, b) =>
        (a.flag === justRestored) -
        (b.flag === justRestored)
    );

  const step = reduced ? 0 : 320;

  order.forEach((r, i) => {
    setTimeout(() => {
      if (!wrap.isConnected) return;

      r.li.classList.add('on');

      if (r.flag === justRestored) {
        r.li.classList.add('new');
      }

      r.value.textContent = 'Online';

      sfx.click();
    }, step * (i + 2));
  });

  // Reveal continue button after report.
  setTimeout(() => {
    if (!wrap.isConnected) return;

    count.textContent = all
      ? 'All systems online. Contact Earth from the cockpit.'
      : `${order.length} of ${rows.length} systems online`;

    go.classList.add('ready');
    go.focus({ preventScroll: true });
  }, step * (order.length + 2));

  // Skip particle effects when reduced motion is enabled.
  if (reduced) return;

  // Spark particle animation.
  const g = canvas.getContext('2d');

  if (!g) return;

  let w, h;
  let last = performance.now();

  const sparks = Array.from({ length: 150 }, () => {
    const a = Math.random() * 7;
    const v = 180 + Math.random() * 620;

    return {
      x: 0,
      y: 0,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 120,
      life: 0.7 + Math.random() * 1.1,
      warm: Math.random() < 0.3
    };
  });

  (function frame(now) {
    if (
      !wrap.isConnected ||
      !wrap.getClientRects().length
    ) return;

    const dt = Math.min(
      0.05,
      (now - last) / 1000 || 0
    );

    last = now;

    if (
      w !== wrap.clientWidth ||
      h !== wrap.clientHeight
    ) {
      w = canvas.width = wrap.clientWidth;
      h = canvas.height = wrap.clientHeight;
    }

    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';

    let alive = false;

    for (const p of sparks) {
      if ((p.life -= dt) <= 0) continue;

      alive = true;

      p.vy += 420 * dt;
      p.vx *= 1 - dt * 1.3;
      p.vy *= 1 - dt * 0.8;

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      g.strokeStyle = p.warm
        ? '#ffd27a'
        : '#8dffc4';

      g.globalAlpha = Math.min(1, p.life);
      g.lineWidth = 2;

      g.beginPath();

      g.moveTo(
        w / 2 + p.x,
        h * 0.3 + p.y
      );

      g.lineTo(
        w / 2 + p.x - p.vx * 0.03,
        h * 0.3 + p.y - p.vy * 0.03
      );

      g.stroke();
    }

    if (alive) {
      requestAnimationFrame(frame);
    }
  })(last);
}
