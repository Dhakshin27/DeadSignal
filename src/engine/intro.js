import { state, CREW } from '../core/state.js';
import * as ui from '../ui/index.js';
import { $ } from '../ui/index.js';
import { sfx } from '../core/audio.js';

export function createIntroController(cockpit, cam, onPlay) {
  let it = 0;
  let stage = 0;

  function start() {
    $('title').hidden = true;
    $('intro').hidden = false;
    it = 0;
    stage = 0;
    cockpit.setDamaged(false);
    $('caption').textContent = 'Low Earth orbit, 408 km';
  }

  function end() {
    cam.snapNext();
    cam.addShake(0);
    cockpit.setDamaged(true);
    cockpit.streak.visible = false;
    state.flags.introDone = true;
    state.stats.startedAt ??= performance.now();
    $('intro').hidden = true;
    $('fade').classList.remove('on');
    $('hud').hidden = false;
    onPlay();
    ui.say([
      { who: CREW.B.name, text: 'Rao? You all right? We took a hit. Everything is dark.' },
      { who: CREW.A.name, text: 'Still here. Comms are gone. Check the emergency drawer, right of the window.' },
    ]);
  }

  function update(dt) {
    it += dt;
    const s = cockpit.streak;
    if (it > 2.2 && it < 4.4) {
      s.visible = true;
      const u = Math.pow((it - 2.2) / 2.2, 2);
      s.position.set(16 - 14.5 * u, 9 - 6.3 * u, -45 + 41.5 * u);
      s.rotation.x += dt * 4;
      s.rotation.y += dt * 3;
      $('caption').textContent = 'Proximity alert';
    }
    if (stage === 0 && it >= 4.4) {
      stage = 1;
      s.visible = false;
      cockpit.setDamaged(true);
      cam.addShake(1.4);
      sfx.impact();
      sfx.alarm();
      const fl = $('flash');
      fl.classList.remove('go');
      void fl.offsetWidth;
      fl.classList.add('go');
      $('caption').textContent = 'Impact';
    }
    if (stage === 1 && it >= 6.6) {
      stage = 2;
      $('fade').classList.add('on');
      $('fadeText').textContent = '';
      $('caption').textContent = '';
    }
    if (stage === 2 && it >= 8.4) end();
  }

  return { start, update, end, get time() { return it; } };
}
