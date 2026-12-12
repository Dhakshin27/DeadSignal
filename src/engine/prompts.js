import * as THREE from 'three';
import { $ } from '../ui/index.js';

export function createPromptUpdater(camera) {
  const v = new THREE.Vector3();
  const markerEls = [];

  function screenPos(x, y, z) {
    v.set(x, y, z).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  return function updatePrompt(activeCrew, spots, playing) {
    const list = spots[activeCrew.area];
    let near = null;
    let best = 1e9;

    if (playing) {
      for (const s of list) {
        const d = activeCrew.area === 'exterior'
          ? Math.hypot(activeCrew.x - s.x, activeCrew.y - s.y)
          : Math.hypot(activeCrew.x - s.x, activeCrew.z - (s.z ?? -2.3));
        if (d < s.r && d / s.r < best) {
          best = d / s.r;
          near = s;
        }
      }
    }

    const p = $('prompt');
    p.hidden = !near;
    if (near) {
      const depth = activeCrew.area === 'exterior' ? 0 : (near.z ?? -2.5);
      const q = screenPos(near.x, near.y, depth);
      $('promptText').textContent = near.label();
      const half = p.offsetWidth / 2 + 12;
      p.style.left = THREE.MathUtils.clamp(q.x, half, window.innerWidth - half) + 'px';
      p.style.top = THREE.MathUtils.clamp(q.y, 160, window.innerHeight - 200) + 'px';
    }

    const marks = playing ? list.filter((s) => s !== near && s.key?.()) : [];
    while (markerEls.length < marks.length) {
      const m = document.createElement('div');
      m.className = 'marker';
      $('markers').append(m);
      markerEls.push(m);
    }
    markerEls.forEach((m, i) => {
      m.hidden = i >= marks.length;
      if (m.hidden) return;
      const depth = activeCrew.area === 'exterior' ? 0 : (marks[i].z ?? -2.5);
      const q = screenPos(marks[i].x, marks[i].y, depth);
      m.style.left = THREE.MathUtils.clamp(q.x, 24, window.innerWidth - 24) + 'px';
      m.style.top = THREE.MathUtils.clamp(q.y, 24, window.innerHeight - 24) + 'px';
    });

    return near;
  };
}
