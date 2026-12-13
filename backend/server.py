import os
import time
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import openvino as ov
import openvino_genai as ov_genai

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Auto-select Intel NPU on Core Ultra AI PCs, falling back to GPU or CPU.
core = ov.Core()
AVAILABLE_DEVICES = list(core.available_devices)
env_dev = os.environ.get("NOVA_DEVICE")
if env_dev and env_dev in AVAILABLE_DEVICES:
    ACTIVE_DEVICE = env_dev
elif "NPU" in AVAILABLE_DEVICES:
    ACTIVE_DEVICE = "NPU"
elif "GPU" in AVAILABLE_DEVICES:
    ACTIVE_DEVICE = "GPU"
else:
    ACTIVE_DEVICE = "CPU"

MODEL_DIR = Path(__file__).resolve().parent / "models" / "nova-model"
pipe = ov_genai.LLMPipeline(str(MODEL_DIR), ACTIVE_DEVICE)

@app.get("/health")
def health():
    return {
        "status": "ok",
        "device": ACTIVE_DEVICE,
        "available_devices": AVAILABLE_DEVICES,
        "model": "nova-model",
    }

class NovaRequest(BaseModel):
    mission_state: dict
    installed_cards: list[str]
    player_query: str
    card_contexts: dict = {}
    decrypt_code: str | None = None

@app.post("/nova")
def ask_nova(req: NovaRequest):
    ctx_parts = []
    if "decrypt" in req.installed_cards and "decrypt" in req.card_contexts:
        dc = req.card_contexts["decrypt"]
        ctx_parts.append(
            f"[DECRYPTOR CARD CONTEXT] Symbol-to-digit table: {dc.get('cipher_map')}. "
            f"Encrypted keypad cipher: '{dc.get('encrypted_code')}'. "
            f"Decoded 4-digit access code: {dc.get('decoded_code')}."
        )
    if "repair" in req.installed_cards and "repair" in req.card_contexts:
        rc = req.card_contexts["repair"]
        ctx_parts.append(
            f"[REPAIR PROTOCOL CARD CONTEXT] Manual summary rules: {rc.get('manual_summary')} "
            f"Power coupling terminal pinout: {rc.get('wire_map')}. "
            f"Engineering distribution panel breaker sequence (L1..L5): {rc.get('panel_levers')}. "
            f"Engineering distribution panel wiring pinout: {rc.get('panel_wires')}."
        )
    if "thermal" in req.installed_cards and "thermal" in req.card_contexts:
        tc = req.card_contexts["thermal"]
        ctx_parts.append(
            f"[THERMAL VISION CARD CONTEXT] {tc.get('thermal_rules')}"
        )
    if req.decrypt_code and "ai" in req.installed_cards and "decrypt" in req.installed_cards:
        ctx_parts.append(
            f"Tell the crew the exact 4-digit access code {req.decrypt_code} and briefly how the symbols map to it."
        )

    card_block = (" " + " ".join(ctx_parts)) if ctx_parts else " No specialist cards installed; only basic telemetry is available."
    system_prompt = (
        "You are NOVA, the single onboard spacecraft AI running on the crew's shared wrist computer. "
        "Answer ONLY the specific question asked, concisely (1-2 short sentences). "
        "Do NOT dump a multi-point summary unless asked. When Repair Protocol or Decryptor is installed, "
        "use its exact pinouts, breaker sequences, or cipher values to directly solve the player's problem. "
        "Never invent completed tasks or knowledge from uninstalled cards. "
        f"Installed cards: {req.installed_cards}. "
        f"Mission state: {req.mission_state}.{card_block}"
    )
    prompt = f"<|im_start|>system\n{system_prompt}<|im_end|>\n<|im_start|>user\n{req.player_query}<|im_end|>\n<|im_start|>assistant\n"
    
    config = ov_genai.GenerationConfig()
    config.max_new_tokens = 90
    config.temperature = 0.25
    
    t0 = time.perf_counter()
    reply = pipe.generate(prompt, config).strip()
    latency_ms = round((time.perf_counter() - t0) * 1000)
    if req.decrypt_code and "ai" in req.installed_cards and "decrypt" in req.installed_cards:
        if req.decrypt_code not in reply:
            reply = f"{reply} Access code: {req.decrypt_code}."
    return {"reply": reply, "device": ACTIVE_DEVICE, "latency_ms": latency_ms}