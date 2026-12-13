# DEAD SIGNAL

A dual-perspective 3D/2.5D sci-fi survival puzzle game built with **Three.js** and powered by a **local Intel OpenVINO AI ("NOVA")** backend.
- **Inside the spacecraft**: Top-down 2.5D *Among Us*-style exploration and interactive 3D mini-games.
- **Outside the spacecraft**: Side-on 2.5D zero-G EVA spacewalk with thruster physics and tether mechanics.
- **AI Multitasking**: GPU handles WebGL 3D rendering, CPU handles game logic & physics, and **Intel NPU** (with automatic GPU/CPU fallback) runs local OpenVINO LLM inference 100% on-device.

---

## Quick Start (One-Click for Judges)

1. **Double-click `Play-DeadSignal.bat`** (or run `npm start` in a terminal).
2. It automatically installs any missing dependencies, starts the local **Intel OpenVINO AI** (`NPU` / `GPU` / `CPU`), starts the game server, and opens **Dead Signal** in your browser.

---

## Prerequisites

Make sure the following are installed on your new PC:
- **Git**
- **Node.js** (v18 or newer, includes `npm`)
- **Python** (3.10 – 3.13)
- **Chrome or Edge** (with WebGL hardware acceleration enabled)

---

## 1. Clone from GitHub

```powershell
git clone https://github.com/Dhakshin27/DeadSignal.git
cd dead-signal-source
```

---

## 2. Install Frontend Dependencies & Build

```powershell
npm install
npm run build
```

This bundles `src/` and Three.js into `dist/DeadSignal.html`.

---

## 3. Set Up the Local OpenVINO AI Backend

Create a Python virtual environment inside `backend/venv` and install the dependencies:

### Windows (PowerShell)
```powershell
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### macOS / Linux
```bash
python3 -m venv backend/venv
backend/venv/bin/python -m pip install -r backend/requirements.txt
```

> **Note on the AI Model (`backend/models/nova-model/`)**:  
> Because `openvino_model.bin` is ~910 MB, if it was excluded from GitHub, copy your `nova-model` folder into `backend/models/nova-model/` before starting the AI server.

---

## 4. Run the Project Locally

Open **two terminals** in the project root:

### Terminal 1 — Start the Local OpenVINO AI Server
```powershell
npm run ai
```
This starts FastAPI + Uvicorn at `http://127.0.0.1:8000` (`POST /nova`, `GET /health`).
- **Auto-device selection**: Automatically uses **`NPU`** on Intel Core Ultra AI PCs, falling back to **`GPU`** or **`CPU`**.
- **Force a specific device** (optional):
  ```powershell
  $env:NOVA_DEVICE="CPU"; npm run ai
  ```

### Terminal 2 — Serve & Play the Game
```powershell
python -m http.server 8123 -d dist
```
Then open **`http://localhost:8123/DeadSignal.html`** in Chrome or Edge.  
*(You can also double-click `dist/DeadSignal.html` directly, though a local HTTP server is recommended.)*

---

## Controls

| Key | Action |
| --- | --- |
| `W A S D` / Arrow Keys | Move (interior) / Fire thrusters (EVA) |
| `E` | Interact with highlighted object |
| `I` / `Tab` | Open shared Wrist Computer (3D watch & cards) |
| `Q` | Switch between `RAO` and `VOSS` |
| `N` | Ask NOVA (local OpenVINO AI) |
| `Space` | Advance / skip dialogue |
| `M` | Mute / unmute audio |
| `Esc` | Close active modal |

---

## Project Structure

- `src/core/` — Game state, WebAudio SFX, OpenVINO AI client (`nova.js`)
- `src/engine/` — Renderer, dual-perspective camera, physics/collision, prompts, input, intro
- `src/ui/` — HUD, dialogue typewriter, DOM helpers, 3D Wrist Computer (`wrist.js`)
- `src/story/` — Linear progression, room interactables (`spots/`), and 3D puzzles (`modals/`)
- `src/world/` — Procedural 3D scenes (cockpit, engineering, exterior, astronauts, Earth/stars)
- `backend/` — FastAPI OpenVINO server (`server.py`), `requirements.txt`, `models/nova-model/`
- `dist/` — Built standalone `DeadSignal.html`
