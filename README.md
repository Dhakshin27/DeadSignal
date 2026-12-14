# DEAD SIGNAL
### WHEN EVERYTHING GOES DARK, INTELLIGENCE REMAINS.

<p align="center">
  <img src="docs/images/dead-signal-banner.jpg" alt="DEAD SIGNAL" width="100%" />
</p>

<p align="center">
  <strong>A SCI-FI SURVIVAL PUZZLE GAME POWERED BY INTEL AI.</strong>
  <br/>
  Two astronauts. One failing spacecraft. An intelligence that must work offline.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/ENGINE-Three.js-black?style=for-the-badge&logo=threedotjs" />
  <img src="https://img.shields.io/badge/AI-Intel%20OpenVINO-0071C5?style=for-the-badge&logo=intel" />
  <img src="https://img.shields.io/badge/INFERENCE-LOCAL%20AI-00A98F?style=for-the-badge" />
  <img src="https://img.shields.io/badge/ACCELERATION-NPU%20%7C%20GPU%20%7C%20CPU-0071C5?style=for-the-badge" />
</p>

---

# 🚀 RUN DEAD SIGNAL

**Want to experience the game? Get started in two steps.**

### 1. Clone the repository

Open a terminal and run:

```bash
git clone https://github.com/Dhakshin27/DeadSignal.git
cd DeadSignal
```

### 2. Launch the game

```bash
npm start
```

That's it.

The one-click launcher automatically:

- Installs missing frontend dependencies.
- Sets up the local Python environment and backend dependencies when needed.
- Starts the local Intel OpenVINO AI server.
- Selects the available inference device (NPU / GPU / CPU).
- Starts the game server.
- Opens DEAD SIGNAL in your browser.

<p align="center">
  <strong>RECOMMENDED: Windows + Chrome / Edge</strong>
  <br/>
  Intel Core Ultra AI PC recommended for NPU acceleration.
</p>

### Before launching: Important model requirement

The NOVA model weights (`openvino_model.bin`, approximately 910 MB) may not be included in the GitHub repository because of their size.

If they are excluded, obtain the provided model files and place the complete `nova-model` directory here:

```text
backend/models/nova-model/
```

**The game and AI backend both need to be available locally for the complete experience.** A browser-only deployment does not automatically start the Python AI backend.

### System requirements

| Requirement | Specification |
|---|---|
| Operating System | Windows recommended |
| Node.js | v18 or newer |
| Python | 3.10–3.13 |
| Browser | Chrome / Edge |
| Graphics | WebGL hardware acceleration |
| AI Hardware | Intel Core Ultra AI PC recommended |

NPU availability depends on compatible Intel hardware, drivers and OpenVINO device support. Systems without a supported NPU can use GPU or CPU inference.

---

# THE MISSION

You're stranded aboard a damaged spacecraft.

Critical systems are failing. Communication with Earth is unavailable. Your crewmate is outside the spacecraft, and the engineering manuals contain classified information that cannot be sent to external AI services.

You have two astronauts, a failing spacecraft, and one onboard intelligence: **NOVA**.

But NOVA has limitations of its own.

It needs information. It needs context. And it needs the right capabilities to help you survive.

**Discover intelligence. Restore systems. Make it home.**

---

# THE GAMEPLAY

DEAD SIGNAL combines two distinct gameplay perspectives into one interconnected survival experience.

## 01 — INSIDE THE SPACECRAFT
**Explore. Investigate. Repair.**

A top-down 2.5D exploration experience with interactive 3D repair challenges.

- Explore spacecraft compartments.
- Investigate damaged equipment.
- Interact with environmental objects.
- Solve mechanical and electrical repair puzzles.
- Discover technical documents and intelligence cards.

<p align="center">
  <img src="docs/images/interior-gameplay.jpg" width="100%" alt="Interior gameplay" />
</p>

## 02 — OUTSIDE THE SPACECRAFT
**Enter the void.**

Switch to a side-on 2.5D EVA experience and navigate the spacecraft exterior.

- Zero-gravity movement.
- Directional thruster physics.
- Tether-based movement mechanics.
- External spacecraft exploration.
- EVA repair objectives.

<p align="center">
  <img src="docs/images/eva-gameplay.jpg" width="100%" alt="EVA gameplay" />
</p>

## 03 — THE WRIST COMPUTER
**Your equipment. Your intelligence. Your survival.**

An interactive 3D wrist computer shared between the two astronauts.

Discover collectible intelligence cards that provide NOVA with additional context and specialized capabilities.

NOVA's usefulness evolves as you explore and uncover information.

<p align="center">
  <img src="docs/images/wrist-computer.jpg" width="100%" alt="3D wrist computer" />
</p>

---

# MEET NOVA
### YOUR ONBOARD AI. YOUR LAST LINE OF INTELLIGENCE.

NOVA is a locally running AI system powered by **Intel OpenVINO**.

Unlike an ordinary chatbot, NOVA is integrated into the actual gameplay experience. It assists with understanding the spacecraft, interpreting technical information and solving repair challenges.

### What can NOVA do?

| Capability | In-game application |
|---|---|
| Contextual assistance | Understands the spacecraft's situation and repair progress. |
| Document intelligence | Summarizes lengthy technical documentation. |
| Decryption assistance | Helps interpret encrypted information when paired with the appropriate module. |
| Repair guidance | Uses discovered technical documentation to assist with wiring connections. |
| Progressive intelligence | Gains additional context and capabilities through collectible cards. |

### INTELLIGENCE THAT EVOLVES

NOVA doesn't begin with every capability unlocked.

At the beginning, it has only basic awareness of the spacecraft's condition.

As players discover and combine intelligence cards, NOVA gains access to additional information and specialized abilities.

**The player doesn't just use AI. The player develops it.**

<p align="center">
  <img src="docs/images/nova-interface.jpg" width="100%" alt="NOVA AI interface" />
</p>

---

# WHY INTEL AI?
### INTELLIGENCE THAT DOESN'T NEED EARTH.

DEAD SIGNAL is built around a situation where conventional cloud-dependent intelligence is not enough.

The astronauts are isolated, their technical information is confidential, and the spacecraft cannot afford to have its essential computing resources unnecessarily occupied.

This is where local AI and dedicated AI acceleration become meaningful.

## THREE ADVANTAGES. ONE SPACECRAFT.

### 01 — OFFLINE INTELLIGENCE

<kbd>NO NETWORK REQUIRED</kbd>

The astronauts are beyond reliable communication range.

NOVA runs locally through Intel OpenVINO, allowing AI assistance without depending on an external cloud inference service.

**When communication with Earth is lost, onboard intelligence remains available.**

### 02 — DATA PRIVACY

<kbd>YOUR DATA STAYS ONBOARD</kbd>

The spacecraft's engineering documentation contains restricted technical information.

Sending confidential repair manuals and schematics to external AI services is not an option.

NOVA processes information locally, keeping the AI inference workflow on the player's device.

**Sensitive information doesn't need to leave the spacecraft.**

### 03 — EFFICIENT MULTITASKING

<kbd>DEDICATED AI ACCELERATION</kbd>

A spacecraft has multiple responsibilities, and so does the computer running it.

DEAD SIGNAL uses a heterogeneous computing approach:

| Hardware | Responsibility |
|---|---|
| GPU | Three.js rendering and WebGL graphics. |
| CPU | Gameplay logic, interactions and physics. |
| Intel NPU | Dedicated local AI inference when supported. |

Intel OpenVINO provides hardware-aware model execution with automatic device selection and GPU/CPU fallback.

**Render the world. Simulate the physics. Run the intelligence. Together.**

---

# TECHNICAL ARCHITECTURE

DEAD SIGNAL connects a browser-based 3D game with a locally hosted AI inference backend.

```text
                 DEAD SIGNAL
                      |
          +-----------+-----------+
          |                       |
     GAME ENGINE              NOVA AI
          |                       |
       Three.js              FastAPI
          |                       |
       WebGL                 OpenVINO
          |                       |
         GPU             Device Selection
                                  |
                         +--------+--------+
                         |        |        |
                        NPU      GPU      CPU
```

### TECHNOLOGY STACK

| Technology | Purpose |
|---|---|
| Three.js | 3D rendering and interactive environments. |
| JavaScript | Gameplay systems and application logic. |
| WebGL | Hardware-accelerated graphics. |
| Python | Local AI backend. |
| FastAPI | Game-to-AI communication. |
| Uvicorn | Backend server. |
| Intel OpenVINO | Optimized AI inference. |
| Local LLM | NOVA's language model. |

### LOCAL AI BACKEND

The FastAPI server exposes:

| Endpoint | Purpose |
|---|---|
| `GET /health` | Backend health and availability. |
| `POST /nova` | NOVA inference requests. |

Default backend address:

```text
http://127.0.0.1:8000
```

The inference device can be configured through the `NOVA_DEVICE` environment variable.

Supported execution targets depend on the hardware and installed OpenVINO drivers.

---

# CONTROLS

| Key | Action |
|---|---|
| `W A S D` / Arrow Keys | Move / EVA thrusters |
| `E` | Interact with highlighted objects |
| `I` / `Tab` | Open shared Wrist Computer |
| `Q` | Switch between RAO and VOSS |
| `N` | Ask NOVA |
| `Space` | Advance / skip dialogue |
| `M` | Mute / unmute audio |
| `Esc` | Close active modal |

---

# MANUAL INSTALLATION

For users who prefer to configure and launch the components individually.

### 1. Install frontend dependencies

```bash
npm install
npm run build
```

This bundles `src/` and Three.js into:

```text
dist/DeadSignal.html
```

### 2. Create the Python environment

**Windows (PowerShell)**

```powershell
python -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

**macOS / Linux**

```bash
python3 -m venv backend/venv
backend/venv/bin/python -m pip install -r backend/requirements.txt
```

### 3. Prepare the model

Ensure the NOVA model files are present in:

```text
backend/models/nova-model/
```

### 4. Start the AI backend

```bash
npm run ai
```

To force CPU inference on Windows PowerShell:

```powershell
$env:NOVA_DEVICE="CPU"
npm run ai
```

### 5. Start the game server

Open another terminal:

```bash
python -m http.server 8123 -d dist
```

Open the game in Chrome or Edge:

```text
http://localhost:8123/DeadSignal.html
```

---

# PROJECT STRUCTURE

```text
DeadSignal/
│
├── src/
│   ├── core/          # Game state, audio, NOVA client
│   ├── engine/        # Rendering, physics, input, cameras
│   ├── ui/            # HUD, dialogue, wrist computer
│   ├── story/         # Progression, interactables, puzzles
│   └── world/         # Cockpit, engineering, EVA, astronauts
│
├── backend/
│   ├── server.py      # FastAPI OpenVINO server
│   ├── requirements.txt
│   └── models/
│       └── nova-model/
│
├── dist/              # Built standalone game
│
├── Play-DeadSignal.bat
├── package.json
└── README.md
```

---

<p align="center">
  <h1>DEAD SIGNAL</h1>
  <strong>WHEN EVERYTHING GOES DARK, INTELLIGENCE REMAINS.</strong>
  <br/><br/>
  Built with Three.js, Python and Intel OpenVINO.
  <br/>
  <a href="https://github.com/Dhakshin27/DeadSignal">EXPLORE THE PROJECT ON GITHUB</a>
</p>
