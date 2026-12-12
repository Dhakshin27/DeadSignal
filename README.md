# DEAD SIGNAL: Chapter 1 build

Play: open `dist/DeadSignal.html` in Chrome or Edge (works offline; fonts fall back without internet).
Build: `npm install`, then `npm run build`.

## Layout
- `src/state.js`     mission state, card rules, oxygen (the only place state is defined)
- `src/nova.js`      NOVA replies and the local-model hook
- `src/chapter1.js`  interactables, objectives and dialogue
- `src/main.js`      loop, movement, switching, cameras, cinematic
- `src/ui.js`        HUD, dialogue, wrist computer
- `src/world/`       cockpit, engineering, exterior, astronauts, Earth

## Local AI
Set `LOCAL_AI_URL` in `src/nova.js`. NOVA's "Ask" menu then POSTs `{topic, question, context}` and
expects `{reply}`; on any failure it uses the scripted line. The Python/OpenVINO service is not written
yet, and this path has not been tested against one. The published web page cannot reach a local service.
