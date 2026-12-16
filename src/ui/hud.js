// Minimal HUD: who you are, how much air, the one thing to do next, and optional HW telemetry.
import { state, CREW, oxygenPct } from '../core/state.js';
import { $, el } from './dom.js';

const LOW = 15;
const CRITICAL = 5;
const TICK_MS = 1600; // how long a finished objective stays on screen
const TELEMETRY_URL = 'http://127.0.0.1:8000/telemetry';
const TELEMETRY_POLL_MS = 1500;

const CSS = `
#crew.min, #objective.min {
  position: absolute;
  top: max(20px, env(safe-area-inset-top, 0px));
  margin: 0;
  padding: 0;
  width: auto;
  background: none;
  border: 0;
  display: block;
  font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #f4f7fa;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85), 0 2px 10px rgba(0, 0, 0, 0.55);
  pointer-events: none;
  user-select: none;
}
#crew.min[hidden], #objective.min[hidden] { display: none; }

/* ==========================================================================
   TOP-LEFT: REWORKED CHARACTER & OXYGEN DISPLAY + HW THROTTLE OVERLAY
   ========================================================================== */
#crew.min {
  left: max(24px, env(safe-area-inset-left, 0px));
}

.hw-toggle {
  pointer-events: auto;
  margin-bottom: 10px;
  padding: 4px 8px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e6eef7;
  background: rgba(14, 21, 30, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  cursor: pointer;
  text-shadow: none;
}

.hw-toggle[aria-pressed="true"] {
  border-color: #63b3ed;
  color: #ffffff;
}

#hw-throttle {
  pointer-events: none;
  margin-top: 12px;
  padding: 8px 10px;
  min-width: 230px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 1.45;
  color: #f4f7fa;
  background: rgba(10, 16, 24, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  backdrop-filter: blur(4px);
  text-shadow: none;
}

#hw-throttle[hidden] { display: none; }

.hw-meta {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: rgba(208, 223, 238, 0.72);
  margin-bottom: 4px;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.hw-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.hw-ok { color: #8ce9b5; }
.hw-bad { color: #ff6b6b; }
.hw-na { color: rgba(214, 226, 238, 0.65); }

.m-list {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.m-crew {
  order: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  opacity: 0.68;
  transition: opacity 0.25s ease;
}

.m-crew.on {
  order: 1;
  display: block;
  min-width: 176px;
  opacity: 1;
}

/* Active crew header: color pill + name + location */
.m-head {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.m-badge {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.45);
  align-self: center;
  flex: none;
}

.m-crew:not(.on) .m-badge {
  width: 6px;
  height: 6px;
}

.m-name {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(235, 241, 247, 0.86);
}

.m-crew.on .m-name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #ffffff;
}

.m-area {
  display: none;
  font-size: 12px;
  font-weight: 500;
  color: rgba(214, 226, 238, 0.72);
}

.m-crew.on .m-area:not(:empty) {
  display: inline;
}

.m-crew.on .m-area:not(:empty)::before {
  content: "·";
  margin-right: 7px;
  opacity: 0.6;
}

/* Oxygen bar & percentage */
.m-air {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #eef5fb;
}

.m-crew.on .m-air {
  margin-top: 6px;
}

.m-bar {
  display: none;
  flex: 1;
  height: 4px;
  border-radius: 99px;
  background: rgba(15, 22, 30, 0.55);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 1px 3px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}

.m-crew.on .m-bar {
  display: block;
}

.m-bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: currentColor;
  transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.25s ease;
}

.m-pct {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgba(232, 240, 248, 0.85);
}

.m-crew.on .m-pct {
  font-size: 13px;
  font-weight: 700;
  color: currentColor;
}

/* Empty, Low, and Critical O2 states */
.m-crew.empty .m-bar {
  background: repeating-linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.22) 0 4px,
    rgba(15, 22, 30, 0.45) 4px 8px
  );
}

.m-crew.low {
  opacity: 1;
}
.m-crew.low .m-air,
.m-crew.low .m-pct {
  color: #ffc46b;
}

.m-crew.critical {
  opacity: 1;
}
.m-crew.critical .m-air,
.m-crew.critical .m-pct {
  color: #ff6b6b;
}
.m-crew.critical .m-pct {
  animation: m-blink 1.2s ease-in-out infinite;
}

/* ==========================================================================
   TOP-RIGHT: RETAINED TASK STRUCTURE WITH POLISHED READABILITY COLORS
   ========================================================================== */
#objective.min {
  right: max(24px, env(safe-area-inset-right, 0px));
  max-width: min(340px, 45vw);
  text-align: right;
}

.m-title {
  font-family: "Barlow Condensed", "Inter", sans-serif;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(208, 223, 238, 0.78);
}

.m-task {
  margin-top: 4px;
  font-family: "Barlow Condensed", "Inter", sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.28;
  letter-spacing: 0.015em;
  color: #ffffff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.92), 0 2px 12px rgba(0, 0, 0, 0.72);
  transition: opacity 0.25s ease, color 0.25s ease;
  text-wrap: balance;
}

.m-task.done {
  color: #8ce9b5;
}

.m-task.done::before {
  content: "✓ ";
  font-weight: 700;
}

@keyframes m-blink {
  50% { opacity: 0.35; }
}

@media (max-width: 720px) {
  #crew.min, #objective.min { top: 14px; }
  #crew.min { left: 16px; }
  #objective.min { right: 16px; max-width: 48vw; }
  .m-crew.on { min-width: 132px; }
  .m-area { display: none !important; }
  .m-task { font-size: 15px; }
}

@media (prefers-reduced-motion: reduce) {
  .m-crew .m-pct { animation: none !important; }
  .m-bar i, .m-task { transition: none; }
}
`;

let ui = null;
let lastHud = '';
let hwOpen = false;
let hwTimer = 0;
let fpsVal = null;
let fpsRaf = 0;

function startFpsSampler() {
  if (fpsRaf) return;
  let frames = 0;
  let lastT = performance.now();
  const tick = (now) => {
    frames += 1;
    const elapsed = now - lastT;
    if (elapsed >= 750) {
      fpsVal = Math.round((frames * 1000) / elapsed);
      frames = 0;
      lastT = now;
    }
    fpsRaf = requestAnimationFrame(tick);
  };
  fpsRaf = requestAnimationFrame(tick);
}

function throttleClass(val) {
  if (!val || val === 'UNAVAILABLE' || val === 'OFFLINE' || val === 'NO NPU') return 'hw-na';
  if (val === 'NONE') return 'hw-ok';
  return 'hw-bad';
}

function renderHwPanel(panel, data) {
  const fmt = (v, s = '') => (v === null || v === undefined ? '—' : `${v}${s}`);
  const npuRole = data.npu?.active_for_nova ? 'ACTIVE' : (data.npu?.available ? 'IDLE' : 'N/A');
  const npuLat = data.npu?.last_latency_ms != null ? `${data.npu.last_latency_ms}ms` : '—';
  const gpuTag = (data.gpu?.name || '').includes('Intel') ? 'Intel iGPU' : 'GPU';
  const gpuRole = data.gpu?.active_for_nova ? `${gpuTag} · AI+GFX` : `${gpuTag} · GFX`;
  const cpuClock = data.cpu?.freq_mhz ? `${data.cpu.freq_mhz}MHz` : '—';
  const aiDev = data.active_device || state.stats.aiDevice || '—';
  const fpsText = fpsVal != null ? `${fpsVal} FPS` : '— FPS';

  panel.innerHTML = `
    <div class="hw-meta">
      <span>AI: ${aiDev}</span>
      <span>${fpsText}</span>
    </div>
    <div class="hw-row">
      <span>NPU (${npuRole}) · ${npuLat}</span>
      <span class="${throttleClass(data.npu?.throttle)}">${data.npu?.throttle ?? 'N/A'}</span>
    </div>
    <div class="hw-row">
      <span>GPU (${gpuRole}) · ${fmt(data.gpu?.usage_pct, '%')}</span>
      <span class="${throttleClass(data.gpu?.throttle)}">${data.gpu?.throttle ?? 'N/A'}</span>
    </div>
    <div class="hw-row">
      <span>CPU · ${fmt(data.cpu?.usage_pct, '%')} · ${cpuClock}</span>
      <span class="${throttleClass(data.cpu?.throttle)}">${data.cpu?.throttle ?? 'N/A'}</span>
    </div>
  `;
}

async function pollTelemetry(panel) {
  if (!hwOpen || !panel) return;
  try {
    const r = await fetch(TELEMETRY_URL, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error('telemetry error');
    const data = await r.json();
    if (data.active_device) state.stats.aiDevice = data.active_device;
    renderHwPanel(panel, data);
  } catch {
    renderHwPanel(panel, {
      npu: { available: false, active_for_nova: false, last_latency_ms: null, throttle: 'OFFLINE' },
      gpu: { available: false, active_for_nova: false, usage_pct: null, throttle: 'OFFLINE' },
      cpu: { usage_pct: null, freq_mhz: null, max_freq_mhz: null, throttle: 'OFFLINE' },
    });
  }
}

function mountHwControls(crewContainer) {
  let btn = document.getElementById('btnHwThrottle');
  let panel = document.getElementById('hw-throttle');

  if (!btn) {
    btn = el('button', 'hw-toggle');
    btn.id = 'btnHwThrottle';
    btn.type = 'button';
    btn.textContent = 'HW Throttle';
    btn.setAttribute('aria-pressed', String(hwOpen));
    crewContainer.prepend(btn);
  }

  if (!panel) {
    panel = el('div');
    panel.id = 'hw-throttle';
    panel.hidden = !hwOpen;
    crewContainer.append(panel);
  }

  if (!btn.dataset.bound) {
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      hwOpen = !hwOpen;
      btn.setAttribute('aria-pressed', String(hwOpen));
      panel.hidden = !hwOpen;
      clearInterval(hwTimer);
      hwTimer = 0;
      if (hwOpen) {
        startFpsSampler();
        pollTelemetry(panel);
        hwTimer = setInterval(() => pollTelemetry(panel), TELEMETRY_POLL_MS);
      }
    });
  }
}

function makeCrew(who) {
  const root = el('div', 'm-crew');
  root.style.setProperty('--c', CREW[who].color);

  const head = el('div', 'm-head');
  const badge = el('span', 'm-badge');
  const name = el('span', 'm-name', CREW[who].name);
  const area = el('span', 'm-area');
  head.append(badge, name, area);

  const air = el('div', 'm-air');
  const bar = el('div', 'm-bar');
  const fill = el('i');
  bar.append(fill);
  const pct = el('span', 'm-pct');
  air.append(bar, pct);

  root.append(head, air);
  return { root, area, fill, pct };
}

function mount() {
  const crew = $('crew');
  const objective = $('objective');
  if (ui && crew.contains(ui.crew.A.root)) {
    mountHwControls(crew);
    return;
  }

  if (!document.getElementById('hud-min-css')) {
    const style = el('style');
    style.id = 'hud-min-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  crew.classList.add('min');
  objective.classList.add('min');
  objective.setAttribute('aria-live', 'polite');

  const A = makeCrew('A');
  const B = makeCrew('B');
  const list = el('div', 'm-list');
  list.append(A.root, B.root);
  crew.replaceChildren(list);
  mountHwControls(crew);

  const title = el('div', 'm-title');
  const task = el('div', 'm-task');
  objective.replaceChildren(title, task);

  clearTimeout(ui?.timer);
  ui = { crew: { A, B }, title, task, goal: null, done: [], timer: 0, latest: null };
  lastHud = '';
}

function updateCrew(who, areaName) {
  const view = ui.crew[who];
  const pct = oxygenPct(who);
  const active = who === state.active;
  const has = pct != null;
  const clamped = has ? Math.max(0, Math.min(100, pct)) : 0;

  view.root.classList.toggle('on', active);
  view.root.classList.toggle('empty', !has);
  view.root.classList.toggle('critical', has && pct <= CRITICAL);
  view.root.classList.toggle('low', has && pct > CRITICAL && pct <= LOW);

  view.area.textContent = areaName || '';
  view.fill.style.width = `${clamped}%`;
  view.pct.textContent = has ? (state.flags.oxygenAssigned ? `${Math.ceil(pct)}%` : `BUF ${Math.ceil(pct)}%`) : '—';
}

// Shows the first unfinished item, with its position in the list.
function showCurrent() {
  const { title, items } = ui.latest;
  const next = items.find((it) => !it.done);
  const count = items.filter((it) => it.done).length;
  ui.title.textContent = items.length > 1 ? `${title} · ${count}/${items.length}` : title;
  ui.task.classList.toggle('done', !next);
  ui.task.textContent = next ? next.text : items[items.length - 1]?.text ?? '';
}

function updateObjective(objective) {
  $('objective').hidden = !objective;
  if (!objective) return;

  const done = objective.items.map((it) => it.done);
  const sameGoal = ui.goal === objective.title;
  const justDone = sameGoal ? objective.items.find((it, i) => it.done && !ui.done[i]) : null;
  ui.goal = objective.title;
  ui.done = done;
  ui.latest = objective;

  if (justDone) {
    clearTimeout(ui.timer);
    ui.task.textContent = justDone.text;
    ui.task.classList.add('done');
    ui.timer = setTimeout(() => { ui.timer = 0; showCurrent(); }, TICK_MS);
  } else if (!sameGoal || !ui.timer) {
    clearTimeout(ui.timer);
    ui.timer = 0;
    showCurrent();
  }
}

export function updateHud(objective, areaName) {
  mount();
  const o2 = (w) => oxygenPct(w);
  const key = [
    state.active,
    areaName,
    Math.ceil(o2('A') ?? -1),
    Math.ceil(o2('B') ?? -1),
    JSON.stringify(objective),
    state.flags.localAiInstalled,
    state.flags.oxygenAssigned,
    state.stats.aiDevice,
  ].join('|');
  if (key === lastHud) return;
  lastHud = key;

  updateCrew('A', areaName);
  updateCrew('B', areaName);
  updateObjective(objective);
  const askBtn = $('btnAsk');
  askBtn.disabled = !state.flags.localAiInstalled;
  askBtn.innerHTML = `<kbd>N</kbd>Ask NOVA · ${state.stats.aiDevice}`;
}