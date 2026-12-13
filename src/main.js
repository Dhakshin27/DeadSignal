import { state, CREW, drainOxygen } from './core/state.js';
import * as ui from './ui/index.js';
import { $ } from './ui/index.js';
import { sfx, setThrust, setOutside } from './core/audio.js';
import { makeCockpit } from './world/cockpit.js';
import { makeEngineering } from './world/engineering.js';
import { makeExterior } from './world/exterior.js';
import { makeAstronaut } from './world/astronaut.js';
import * as story from './story/index.js';
import { probeOpenVino } from './core/nova.js';
import { createRenderer } from './engine/renderer.js';
import { createCameraController } from './engine/camera.js';
import { moveCrew, animateCrew } from './engine/physics.js';
import { createPromptUpdater } from './engine/prompts.js';
import { createIntroController } from './engine/intro.js';
import { bindInput } from './engine/input.js';

const areas = { cockpit: makeCockpit(), engineering: makeEngineering(), exterior: makeExterior() };
const AREA_NAMES = { cockpit: 'Cockpit', engineering: 'Engineering', exterior: 'Hull exterior' };
const { camera, composer, renderPass, getInfo } = createRenderer(areas);
const cam = createCameraController(camera);
const updatePrompt = createPromptUpdater(camera);

const crew = {
  A: { area: 'cockpit', x: -0.3, y: 0, z: 0.5, vx: 0, vy: 0, vz: 0, face: 0.4, model: makeAstronaut({ name: CREW.A.name, color: CREW.A.color, id: 'A' }) },
  B: { area: 'cockpit', x: -2.6, y: 0, z: 0.9, vx: 0, vy: 0, vz: 0, face: -0.4, model: makeAstronaut({ name: CREW.B.name, color: CREW.B.color, id: 'B' }) },
};

function place(who) {
  const c = crew[who];
  areas[c.area].scene.add(c.model.root);
  c.model.root.scale.setScalar(c.area === 'exterior' ? 0.98 : 1.08);
}
place('A');
place('B');

let busy = false;
let mode = 'title';
let clock = 0;
let near = null;

function transition(text, mid) {
  const f = $('fade');
  busy = true;
  $('fadeText').textContent = text;
  f.classList.add('on');
  setTimeout(() => {
    mid();
    setTimeout(() => { f.classList.remove('on'); busy = false; }, 120);
  }, text ? 650 : 340);
}

const game = {
  cockpit: areas.cockpit,
  engineering: areas.engineering,
  exterior: areas.exterior,
  warned: new Set(),
  areaOf: (who) => crew[who].area,
  setNova(on) { crew.A.model.setNova(on); crew.B.model.setNova(on); sfx.wrist(); },
  travel(who, area, x, y, done) {
    busy = true;
    transition(area === 'exterior' ? 'Cycling airlock' : crew[who].area === 'exterior' ? 'Repressurising' : '', () => {
      const c = crew[who];
      Object.assign(c, { area, x, vx: 0, vy: 0, vz: 0 });
      if (area === 'exterior') { c.y = y; c.z = 0; c.face = 0.9; }
      else { c.y = 0; c.z = y; c.face = 0.3; }
      place(who);
      cam.snapNext();
      done?.();
    });
  },
};

const spots = story.spots(game);
const intro = createIntroController(areas.cockpit, cam, () => { mode = 'play'; });

function switchCrew() {
  if (mode !== 'play' || busy || ui.modalOpen()) return;
  if (!state.flags.oxygenAssigned) { ui.toast('Assign the oxygen cylinders before splitting up'); sfx.denied(); return; }
  const next = state.active === 'A' ? 'B' : 'A';
  state.stats.crewSwitches += 1;
  crew[state.active].vx = crew[state.active].vy = crew[state.active].vz = 0;
  sfx.click();
  transition(`${CREW[next].name} · ${AREA_NAMES[crew[next].area]}`, () => {
    state.active = next;
    cam.snapNext();
  });
}

function interact() {
  if (mode !== 'play' || busy || ui.modalOpen() || !near) return;
  const c = crew[state.active];
  c.model.interact();
  if (c.area !== 'exterior') c.face = Math.atan2(near.x - c.x, (near.z ?? -2.6) - c.z);
  near.use();
}

function wrist() {
  if (mode !== 'play' || busy) return;
  if (ui.modalOpen()) { if (!ui.modalLocked()) ui.closeModal(); return; }
  ui.openWrist({ onInstallAi: () => story.installedAi(game), onInstallCard: (id) => story.installedCard(id), areaOf: game.areaOf });
}

const held = bindInput({
  getMode: () => mode,
  getNear: () => near,
  interact,
  switchCrew,
  wrist,
  askNova: () => { if (mode === 'play' && !busy && !ui.modalOpen()) story.openAsk(); },
  startIntro: () => { mode = 'intro'; intro.start(); },
  endIntro: () => { if (mode === 'intro') intro.end(); },
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  const paused = ui.modalOpen();
  const playing = mode === 'play' && !busy && !paused;
  if (mode === 'intro') intro.update(dt);
  if (!paused) {
    moveCrew(dt, held, crew, areas, playing, (s) => cam.addShake(s));
    if (mode === 'play') {
      ui.updateDialogue(dt);
      if (!busy) {
        drainOxygen(dt, game.areaOf);
        story.oxygenWarnings(dt, game);
      }
    }
    animateCrew(dt, clock, crew, areas.exterior);
    const area = areas[mode === 'play' ? crew[state.active].area : 'cockpit'];
    area.update(dt, clock);
    setOutside(area.id === 'exterior');
    cam.update(dt, clock, mode, intro.time, crew[state.active]);
    near = updatePrompt(crew[state.active], spots, playing);
    if (mode === 'play') ui.updateHud(story.objective(), AREA_NAMES[crew[state.active].area]);
    renderPass.scene = area.scene;
    composer.render();
    state.stats.frames += 1;
    state.stats.gpuInfo = getInfo();
  } else {
    setThrust(0);
  }
}

areas.cockpit.setDamaged(false);
probeOpenVino();
requestAnimationFrame(frame);

window.__deadSignal = { state, crew, areas, get mode() { return mode; }, get busy() { return busy; }, get near() { return near?.id; } };
