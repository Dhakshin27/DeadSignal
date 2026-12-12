import { state, CARDS, CREW, cylinderOf } from '../../core/state.js';
import * as ui from '../../ui/index.js';

function formatTime(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function openMissionComplete() {
  const s = state.stats;
  const elapsed = (s.completedAt ?? performance.now()) - (s.startedAt ?? performance.now());
  const avgMs = s.aiOpenVinoReplies > 0 ? Math.round(s.aiTotalLatencyMs / s.aiOpenVinoReplies) : null;
  const cardsList = [...s.cardsInstalled].map((id) => CARDS[id]?.name || id).join(', ') || 'None';
  const raoO2 = cylinderOf('A') ? `${Math.round(cylinderOf('A').pct)}%` : '—';
  const vossO2 = cylinderOf('B') ? `${Math.round(cylinderOf('B').pct)}%` : '—';

  ui.openModal('Mission complete · Kestrel OSV-7', (body) => {
    const lead = document.createElement('p');
    lead.textContent = 'Earth Control has locked onto your signal. Power, airlock, thermal loop, and distribution systems are all online.';

    const box = document.createElement('div');
    box.style.cssText = 'display:grid;gap:8px;background:#050b11;border:1px solid var(--line);padding:12px;margin-bottom:14px;font:14px/1.45 var(--body)';

    const statRow = (label, value, highlight = false) => {
      const r = document.createElement('div');
      r.style.cssText = 'display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(111,227,255,.12);padding-bottom:4px';
      const k = document.createElement('span');
      k.style.color = 'var(--dim)';
      k.textContent = label;
      const v = document.createElement('strong');
      v.style.color = highlight ? 'var(--cyan)' : 'var(--fg)';
      v.textContent = value;
      r.append(k, v);
      return r;
    };

    box.append(
      statRow('Total playtime', formatTime(elapsed), true),
      statRow('NOVA AI queries', String(s.aiQueries)),
      statRow('Local OpenVINO responses', `${s.aiOpenVinoReplies} live / ${s.aiFallbackReplies} fallback`, true),
      statRow('OpenVINO avg latency', avgMs != null ? `${avgMs} ms` : 'N/A (offline)'),
      statRow('AI context cards used', cardsList),
      statRow(`${CREW.A.name} / ${CREW.B.name} O₂ left`, `${raoO2} / ${vossO2}`),
      statRow('Crew switches · Tether ops · Strikes', `${s.crewSwitches} · ${s.tetherChanges} · ${s.debrisHits}`),
    );

    const actions = document.createElement('div');
    actions.className = 'row';
    actions.append(
      ui.button('Explore freely', ui.closeModal, 'primary'),
      ui.button('Play again', () => location.reload()),
    );
    body.append(lead, box, actions);
  }, { cls: 'chapter' });
}
