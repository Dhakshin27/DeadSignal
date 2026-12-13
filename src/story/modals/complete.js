import { state, CARDS, CREW, cylinderOf } from '../../core/state.js';
import * as ui from '../../ui/index.js';

function formatTime(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function statRow(label, value, highlight = false) {
  const r = document.createElement('div');
  r.style.cssText = 'display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(111,227,255,.12);padding-bottom:5px';
  const k = document.createElement('span');
  k.style.color = 'var(--dim)';
  k.textContent = label;
  const v = document.createElement('strong');
  v.style.cssText = `text-align:right;color:${highlight ? 'var(--cyan)' : 'var(--fg)'}`;
  v.textContent = value;
  r.append(k, v);
  return r;
}

export function openMissionComplete() {
  const s = state.stats;
  const elapsedMs = Math.max(1000, (s.completedAt ?? performance.now()) - (s.startedAt ?? performance.now()));
  const avgMs = s.aiOpenVinoReplies > 0 ? Math.round(s.aiTotalLatencyMs / s.aiOpenVinoReplies) : null;
  const avgFps = Math.round((s.frames / elapsedMs) * 1000);
  const cardsList = [...s.cardsInstalled].map((id) => CARDS[id]?.name || id).join(', ') || 'None';
  const raoO2 = cylinderOf('A') ? `${Math.round(cylinderOf('A').pct)}%` : '—';
  const vossO2 = cylinderOf('B') ? `${Math.round(cylinderOf('B').pct)}%` : '—';
  const cores = navigator.hardwareConcurrency || '—';
  const gpuName = s.gpuInfo?.gpuName ? s.gpuInfo.gpuName.replace(/ANGLE \((.*)\)/, '$1').slice(0, 42) : 'WebGL GPU';
  const draws = s.gpuInfo ? `${s.gpuInfo.calls} calls · ${(s.gpuInfo.triangles / 1000).toFixed(1)}k tris` : '—';
  const npuActive = s.aiDevice === 'NPU';

  let tab = 'summary';

  ui.openModal('Mission complete · Kestrel OSV-7', (body) => {
    const lead = document.createElement('p');
    lead.textContent = 'Earth Control has locked onto your signal. All ship systems are online.';

    const tabs = document.createElement('div');
    tabs.className = 'row';
    tabs.style.marginBottom = '10px';

    const box = document.createElement('div');
    box.style.cssText = 'display:grid;gap:8px;background:#050b11;border:1px solid var(--line);padding:12px;margin-bottom:14px;font:13.5px/1.45 var(--body)';

    const renderTab = () => {
      tabs.replaceChildren(
        ui.button('Mission', () => { tab = 'summary'; renderTab(); }, tab === 'summary' ? 'primary' : ''),
        ui.button('CPU · GPU · NPU', () => { tab = 'hardware'; renderTab(); }, tab === 'hardware' ? 'primary' : ''),
        ui.button('Privacy & Power', () => { tab = 'privacy'; renderTab(); }, tab === 'privacy' ? 'primary' : ''),
      );
      box.replaceChildren();

      if (tab === 'summary') {
        box.append(
          statRow('Total playtime', formatTime(elapsedMs), true),
          statRow('NOVA AI queries', `${s.aiQueries} total (${s.aiOpenVinoReplies} OpenVINO · ${s.aiFallbackReplies} fallback)`, true),
          statRow('AI context cards used', cardsList),
          statRow(`${CREW.A.name} / ${CREW.B.name} O₂ left`, `${raoO2} / ${vossO2}`),
          statRow('Crew switches · Tether · Strikes', `${s.crewSwitches} · ${s.tetherChanges} · ${s.debrisHits}`),
        );
      } else if (tab === 'hardware') {
        box.append(
          statRow('CPU · Logic, Physics & Audio', `${cores} logical cores`, false),
          statRow('GPU · 3D WebGL & Bloom', `${gpuName} (${avgFps} FPS)`, true),
          statRow('GPU · Scene Load', draws),
          statRow('NPU / OpenVINO · NOVA AI', s.aiDevice === 'OFFLINE' ? 'Offline' : `${s.aiDevice} (detected: ${s.aiAvailableDevices.join(', ') || s.aiDevice})`, npuActive),
          statRow('AI Inference Latency', avgMs != null ? `${avgMs} ms avg` : 'N/A (offline)'),
        );
      } else {
        box.append(
          statRow('Data Privacy', '100% On-Device · 0 Cloud Calls', true),
          statRow('Telemetry & Prompts', 'Stayed local on 127.0.0.1', true),
          statRow('AI Multitasking Split', npuActive ? 'CPU (Logic) + GPU (3D) + NPU (AI)' : `CPU (Logic + ${s.aiDevice} AI) + GPU (3D)`),
          statRow('Power Profile', npuActive ? 'Low-power NPU offload active' : 'CPU fallback (NPU ready on Intel Core Ultra)'),
        );
      }
    };

    renderTab();

    const actions = document.createElement('div');
    actions.className = 'row';
    actions.append(
      ui.button('Explore freely', ui.closeModal, 'primary'),
      ui.button('Play again', () => location.reload()),
    );
    body.append(lead, tabs, box, actions);
  }, { cls: 'chapter' });
}
