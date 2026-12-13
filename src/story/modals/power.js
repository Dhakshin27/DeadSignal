// External power coupling as a hull junction box. One SVG plus a few buttons:
// no WebGL, no frame loop, no filters. Cables redraw only when the pointer moves.
import { state } from '../../core/state.js';
import * as ui from '../../ui/index.js';
import { sfx } from '../../core/audio.js';
import { getPowerGuidance } from '../../core/nova.js';
import { f, nova, allSystemsRestored } from '../helpers.js';
import { celebrate } from './reward.js';

const NS = 'http://www.w3.org/2000/svg';
const LEADS = [
  { id: 'Red', key: 'r', color: '#e8483b', dark: '#7a1c15', y: 66 },
  { id: 'Blue', key: 'b', color: '#3b8fe8', dark: '#123f78', y: 160 },
  { id: 'Yellow', key: 'y', color: '#f0c232', dark: '#7a5c0c', y: 254 },
];
const PORTS = [{ id: 'T1', y: 66 }, { id: 'T2', y: 160 }, { id: 'T3', y: 254 }];
const GLAND_X = 74, LOOSE_X = 262, SEATED_X = 506, PORT_X = 540;

const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
const CSS = `
.pw{position:fixed;inset:0;z-index:50;display:flex;overflow:auto;padding:14px 14px 40px;box-sizing:border-box;user-select:none;
  background:radial-gradient(ellipse at 50% 45%,rgba(16,28,40,.93),rgba(1,3,7,.96) 75%);font-family:${FONT};color:#d3dee4}
.pw *{box-sizing:border-box}
.pw-box{position:relative;margin:auto;width:min(780px,100%,calc(160vh - 180px));min-width:min(340px,100%);padding:14px 16px 16px;border-radius:12px;
  background:linear-gradient(165deg,#59636a,#303940 40%,#1d2429);border:1px solid #737f87;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 -3px 0 rgba(0,0,0,.45),0 24px 60px rgba(0,0,0,.7);animation:pw-rise .25s ease-out}
.pw-box.shake{animation:pw-shake .4s}
.pw-head{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:space-between;margin-bottom:10px}
.pw-head h3{margin:0;font-size:19px;font-weight:700;letter-spacing:.22em;text-transform:uppercase}
.pw-card{display:flex;align-items:center;gap:7px;padding:3px 10px;border-radius:3px;background:#0d1317;font-size:13px;font-weight:600;letter-spacing:.16em;color:#ff8a78}
.pw-card i{width:9px;height:9px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
.pw-card.in{color:#6dffa8}
.pw svg{display:block;width:100%;height:auto;border-radius:8px;border:5px solid #0c1012;background:#0a0f13;touch-action:none}
.pw-lead,.pw-port{cursor:pointer;outline:none}
.pw-lead .plug{cursor:grab}
.pw-lead.drag .plug{cursor:grabbing}
.pw-ring{fill:none;stroke:#fff;stroke-width:2.5;stroke-dasharray:5 4;opacity:0}
.pw-lead.sel .pw-ring,.pw-lead:focus-visible .pw-ring,.pw-port:focus-visible .pw-ring,.pw-port.hot .pw-ring{opacity:1}
.pw-flow{fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-dasharray:4 22;opacity:0}
.pw-box.live .pw-flow{opacity:.95;animation:pw-flow .45s linear infinite}
.pw-arc{opacity:0;pointer-events:none}
.pw-box.shake .pw-arc{animation:pw-arc .4s steps(2)}
.pw-nova{margin:10px 0;padding:8px 12px;min-height:56px;border-radius:6px;background:#04121a;border:1px solid #1d4556;font:500 15px/1.35 "Barlow",system-ui,sans-serif;color:#bfeefa}
.pw-nova b{display:block;font:700 12px ${FONT};letter-spacing:.3em;color:#6fe3ff}
.pw-nova.warn{border-color:#8a3226;background:#180806;color:#ffc3b8}
.pw-nova.warn b{color:#ff7a63}
.pw-actions{display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between}
.pw button{margin:0;border:0;cursor:pointer;font:700 17px ${FONT};letter-spacing:.18em;text-transform:uppercase;transition:transform .06s}
.pw-btn{flex:1 1 200px;min-height:48px;border-radius:7px;color:#efe9ff;background:linear-gradient(#4d7189,#294557);box-shadow:0 5px 0 #07090a}
.pw-btn.go{color:#1d1200;background:linear-gradient(#ffcf55,#d89312)}
.pw-btn:active:not(:disabled){transform:translateY(4px);box-shadow:0 1px 0 #07090a}
.pw-btn:disabled{cursor:default;filter:saturate(.3) brightness(.7)}
.pw button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pw .pw-back{position:fixed;right:18px;bottom:10px;background:none;color:#8fa8b4;font-size:15px;font-weight:600}
.pw .pw-back:hover{color:#fff}
@keyframes pw-rise{from{opacity:0;transform:translateY(30px)}}
@keyframes pw-shake{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}
@keyframes pw-flow{to{stroke-dashoffset:-26}}
@keyframes pw-arc{30%,80%{opacity:1}}
@media (prefers-reduced-motion:reduce){.pw-box,.pw-box *{animation:none!important;transition:none!important}}
`;

const make = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
function svg(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  parent?.append(n);
  return n;
}
function label(parent, x, y, text, size = 13, fill = '#8c9ba4', anchor = 'middle') {
  const t = svg('text', { x, y, fill, 'font-size': size, 'font-weight': 700, 'letter-spacing': 2, 'text-anchor': anchor, 'font-family': FONT }, parent);
  t.textContent = text;
  return t;
}

// The hull plate, cable glands and terminal block that never change.
function scenery(root) {
  svg('rect', { width: 640, height: 320, fill: '#111a20' }, root);
  for (const x of [214, 428]) svg('path', { d: `M${x} 0V320`, stroke: '#070b0e', 'stroke-width': 3 }, root);
  for (let x = 16; x < 500; x += 61) svg("circle", { cx: x, cy: 10, r: 3, fill: '#3a474f' }, root);
  svg('rect', { x: 0, y: 0, width: 26, height: 320, fill: '#283238' }, root);
  for (let y = -10; y < 320; y += 30) svg('path', { d: `M0 ${y + 16}L26 ${y}V${y + 12}L0 ${y + 28}Z`, fill: '#c99a1c' }, root);
  svg('rect', { x: PORT_X - 12, y: 24, width: 104, height: 272, rx: 8, fill: '#222d34', stroke: '#4b5a63' }, root);
  label(root, PORT_X + 40, 312, 'MAIN BUS', 12);
  label(root, 130, 312, 'SOLAR FEED (SEVERED)', 12);
  for (const lead of LEADS) {
    svg('rect', { x: 26, y: lead.y - 20, width: 48, height: 40, rx: 4, fill: '#48555d', stroke: '#1a2126' }, root);
    svg('rect', { x: 62, y: lead.y - 24, width: 12, height: 48, rx: 3, fill: '#6d7a82' }, root);
  }
}

export function openPowerRepairModal(game) {
  sfx.click();
  let solved = false;

  ui.openModal('External power coupling', (body) => {
    if (!document.getElementById('pw-css')) {
      const s = make('style');
      s.id = 'pw-css';
      s.textContent = CSS;
      document.head.append(s);
    }

    const root = make('div', 'pw');
    const box = make('div', 'pw-box');
    const head = make('div', 'pw-head');
    const card = make('span', 'pw-card');
    const cardText = make('span');
    card.append(make('i'), cardText);
    head.append(make('h3', '', 'Hull junction J-7'), card);

    const stage = svg('svg', { viewBox: '0 0 640 320', role: 'group', 'aria-label': 'Three loose leads and three terminals' });
    scenery(stage);

    const at = {};          // lead id -> terminal id, or undefined while loose
    let selected = null, drag = null, locked = false;
    const unique = new Set(Object.values(state.wireMap)).size === LEADS.length;

    const volts = label(stage, PORT_X + 40, 18, '00.0 V', 15, '#ff6a55');

    const ports = PORTS.map((port) => {
      const g = svg('g', { class: 'pw-port', tabindex: 0, role: 'button', 'aria-label': `Terminal ${port.id}` }, stage);
      svg('rect', { x: PORT_X - 2, y: port.y - 27, width: 84, height: 54, rx: 6, fill: '#141b20', stroke: '#56656e' }, g);
      svg('rect', { x: PORT_X, y: port.y - 15, width: 18, height: 30, rx: 3, fill: '#05080a', stroke: '#b08d3c', 'stroke-width': 2 }, g);
      label(g, PORT_X + 46, port.y + 6, port.id, 20, '#dfe8ec');
      const lamp = svg('circle', { cx: PORT_X + 70, cy: port.y - 15, r: 4.5, fill: '#4a1712' }, g);
      svg('rect', { class: 'pw-ring', x: PORT_X - 6, y: port.y - 31, width: 92, height: 62, rx: 8 }, g);
      g.addEventListener('click', () => selected && plug(selected, port.id));
      g.addEventListener('keydown', (ev) => {
        if ((ev.key === 'Enter' || ev.key === ' ') && selected) { ev.preventDefault(); ev.stopPropagation(); plug(selected, port.id); }
      });
      return { ...port, g, lamp };
    });

    const leads = LEADS.map((lead) => {
      const g = svg('g', { class: 'pw-lead', tabindex: 0, role: 'button' }, stage);
      const cable = (stroke, width) => svg('path', { fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round' }, g);
      const paths = [cable('rgba(0,0,0,.45)', 17), cable(lead.dark, 14), cable(lead.color, 9), svg('path', { class: 'pw-flow' }, g)];
      const plugG = svg('g', { class: 'plug' }, g);
      svg('rect', { x: -34, y: -17, width: 38, height: 34, rx: 6, fill: lead.color, stroke: lead.dark, 'stroke-width': 3 }, plugG);
      svg('rect', { x: 4, y: -9, width: 14, height: 18, rx: 2, fill: '#d9b45a' }, plugG);
      label(plugG, -15, 6, lead.id[0], 18, '#0b0f12');
      svg('rect', { class: 'pw-ring', x: -40, y: -23, width: 64, height: 46, rx: 9 }, plugG);
      label(g, GLAND_X + 8, lead.y - 24, lead.id.toUpperCase(), 13, lead.color, 'start');
      return { ...lead, g, paths, plugG };
    });

    const arc = svg('g', { class: 'pw-arc' }, stage);
    for (const port of PORTS) svg('path', { d: `M${PORT_X - 30} ${port.y - 22}l14 16-10 3 18 25-6-19 10-2z`, fill: '#fff3b0' }, arc);

    // Redraw one lead. (x, y) is where the back of the plug sits.
    function draw(lead, x, y) {
      const seated = at[lead.id];
      const sag = seated || drag?.lead === lead ? 34 : 42;
      const end = x - 34;
      const d = `M${GLAND_X} ${lead.y}C${GLAND_X + 100} ${lead.y + sag},${end - 110} ${y + sag},${end} ${y}`;
      for (const path of lead.paths) path.setAttribute('d', d);
      lead.plugG.setAttribute('transform', `translate(${x} ${y})`);
    }
    const home = (lead) => {
      const port = ports.find((p) => p.id === at[lead.id]);
      return port ? [SEATED_X + 16, port.y] : [LOOSE_X, lead.y + 22];
    };
    function refresh() {
      for (const lead of leads) {
        draw(lead, ...home(lead));
        lead.g.classList.toggle('sel', selected === lead);
        lead.g.setAttribute('aria-label', `${lead.id} lead, ${at[lead.id] ? `on terminal ${at[lead.id]}` : 'loose'}`);
      }
      for (const port of ports) port.lamp.setAttribute('fill', leads.some((l) => at[l.id] === port.id) ? '#ffb347' : '#4a1712');
    }

    function select(lead) {
      if (locked) return;
      selected = lead;
      sfx.click();
      refresh();
    }
    function plug(lead, portId) {
      if (locked) return;
      if (portId && unique) for (const id in at) if (at[id] === portId && id !== lead.id) delete at[id];
      if (portId) at[lead.id] = portId;
      else delete at[lead.id];
      selected = null;
      sfx.click();
      say(hint);
      refresh();
    }

    // drag, or click the lead and then a terminal
    const point = (ev) => new DOMPoint(ev.clientX, ev.clientY).matrixTransform(stage.getScreenCTM().inverse());
    const portUnder = (p) => ports.find((port) => p.x > SEATED_X - 30 && Math.abs(p.y - port.y) < 40);
    const hover = (port) => ports.forEach((p) => p.g.classList.toggle('hot', p === port));

    for (const lead of leads) {
      lead.g.addEventListener('pointerdown', (ev) => {
        if (locked || ev.button > 0) return;
        ev.preventDefault();
        const p = point(ev);
        drag = { lead, sx: p.x, sy: p.y, moved: false };
        stage.setPointerCapture(ev.pointerId);
      });
      lead.g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); select(lead); }
      });
    }
    stage.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const p = point(ev);
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 8) return;
      drag.moved = true;
      drag.lead.g.classList.add('drag');
      draw(drag.lead, Math.max(130, Math.min(SEATED_X + 16, p.x + 16)), Math.max(20, Math.min(300, p.y)));
      hover(portUnder(p));
    });
    const drop = (ev) => {
      if (!drag) return;
      const { lead, moved } = drag;
      drag = null;
      lead.g.classList.remove('drag');
      hover(null);
      if (ev.type === 'pointercancel') return refresh();
      if (moved) plug(lead, portUnder(point(ev))?.id);
      else select(selected === lead ? null : lead);
    };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);

    // NOVA readout and controls
    const readout = make('div', 'pw-nova');
    readout.setAttribute('aria-live', 'polite');
    const readText = make('span');
    readout.append(make('b', '', 'NOVA'), readText);
    let hint = ''; // NOVA's last answer stays up while the player moves leads
    function say(text, warn) {
      readText.textContent = text || 'Drag each lead onto a terminal. Repair Protocol must stay installed in the watch.';
      readout.classList.toggle('warn', !!warn);
      showCard();
    }
    function showCard() {
      const installed = state.inventory.active.includes('repair');
      card.classList.toggle('in', installed);
      cardText.textContent = installed ? 'REPAIR PROTOCOL LOADED' : 'NO REPAIR PROTOCOL';
    }

    const ask = make('button', 'pw-btn', 'Ask NOVA (OpenVINO)');
    ask.type = 'button';
    ask.onclick = async () => {
      ask.disabled = true;
      say('NOVA is reading Repair Protocol pinout...');
      try {
        const reply = await getPowerGuidance();
        hint = reply;
        if (!locked) say(hint);
        sfx.wrist();
      } catch {
        if (!locked) say('NOVA could not read the pinout. Try again.', true);
      }
      ask.disabled = locked;
    };

    function trip(message) {
      sfx.denied();
      say(message, true);
      box.classList.remove('shake');
      void box.offsetWidth;
      box.classList.add('shake');
    }
    function energise() {
      if (locked) return;
      if (!state.inventory.active.includes('repair')) return trip('Repair Protocol card is not installed in the watch.');
      if (leads.some((l) => !at[l.id])) return trip('Every lead needs a terminal before the coupling can be energised.');
      if (!leads.every((l) => at[l.id] === state.wireMap[l.id])) return trip('Incorrect terminal mapping. Ask NOVA with Repair Protocol installed.');

      locked = solved = true;
      selected = null;
      f.externalWiringRepaired = true;
      game.exterior.repairPower();
      if (allSystemsRestored()) game.cockpit.setDamaged(false);
      sfx.install();
      refresh();
      say('Coupling energised. Bus voltage rising.');
      box.classList.add('live');
      ask.disabled = go.disabled = true;
      back.hidden = true;
      volts.setAttribute('fill', '#6dffa8');
      for (const port of ports) port.lamp.setAttribute('fill', '#6dffa8');
      for (let i = 1; i <= 8; i++) setTimeout(() => { volts.textContent = `${(28 * i / 8).toFixed(1)} V`; }, i * 110);
      setTimeout(() => {
        if (!root.isConnected || !root.getClientRects().length) return;
        celebrate(root, { title: 'Power restored', justRestored: 'externalWiringRepaired', onContinue: ui.closeModal });
      }, 1200);
    }

    const go = make('button', 'pw-btn go', 'Energise coupling');
    go.type = 'button';
    go.onclick = energise;
    const actions = make('div', 'pw-actions');
    actions.append(ask, go);
    const back = make('button', 'pw-back', 'Esc · Step back');
    back.type = 'button';
    back.onclick = ui.closeModal;

    box.append(head, stage, readout, actions);
    root.append(box, back);
    body.replaceChildren(root);
    document.activeElement?.blur?.();
    say('');
    refresh();

    // keyboard: R/B/Y pick a lead, 1/2/3 seat it, Backspace pulls it, Enter energises
    const onKey = (ev) => {
      if (!root.isConnected || !root.getClientRects().length) return window.removeEventListener('keydown', onKey);
      if (locked || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const lead = leads.find((l) => l.key === ev.key.toLowerCase());
      if (lead) select(lead);
      else if (selected && PORTS[ev.key - 1]) plug(selected, PORTS[ev.key - 1].id);
      else if (selected && (ev.key === 'Backspace' || ev.key === 'Delete')) plug(selected);
      else if (ev.key === 'Enter' && !ev.target.closest?.('.pw button')) energise();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
  }, {
    // runs on Continue, and also if the player leaves before pressing it
    onClose: () => {
      if (!solved) return;
      ui.toast('External power bus restored!');
      ui.say([nova(allSystemsRestored()
        ? 'Power coupling rewired and all systems are online! Head to the cockpit Comms console to contact Earth.'
        : 'Power coupling rewired and verified. Main bus voltage is nominal.')]);
    },
  });
}