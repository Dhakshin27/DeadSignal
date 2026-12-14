import os
import subprocess
import time
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import openvino as ov
import openvino_genai as ov_genai

try:
    import psutil
except ImportError:
    psutil = None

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

LAST_NOVA_LATENCY_MS: int | None = None

# Prime psutil CPU counter once so polling returns real deltas immediately.
if psutil:
    psutil.cpu_percent(interval=None)

NVIDIA_THROTTLE_BITS = {
    0x0000000000000002: "SW Power Cap",
    0x0000000000000004: "HW Slowdown",
    0x0000000000000008: "Sync Boost",
    0x0000000000000010: "SW Thermal",
    0x0000000000000020: "HW Thermal",
    0x0000000000000040: "HW Power Brake",
    0x0000000000000080: "Display Clock Limit",
}


def decode_nvidia_throttle(raw_val: str) -> str:
    cleaned = (raw_val or "").strip().lower()
    if not cleaned or cleaned in ("none", "not active", "n/a", "0", "0x0", "0x0000000000000000"):
        return "NONE"
    try:
        mask = int(cleaned, 16) if cleaned.startswith("0x") else int(cleaned)
    except ValueError:
        return "NONE" if "idle" in cleaned else f"THROTTLED ({raw_val.strip()})"

    # Bit 0x1 is GPU Idle; ignore it when no real throttle bits are active.
    active_mask = mask & ~0x1
    if active_mask == 0:
        return "NONE"

    reasons = [label for bit, label in NVIDIA_THROTTLE_BITS.items() if (active_mask & bit) != 0]
    if not reasons:
        reasons = [f"0x{active_mask:x}"]
    return f"THROTTLED ({', '.join(reasons)})"


def get_cpu_telemetry() -> dict:
    if not psutil:
        return {
            "usage_pct": None,
            "freq_mhz": None,
            "max_freq_mhz": None,
            "throttle": "UNAVAILABLE",
        }

    usage = round(psutil.cpu_percent(interval=None), 1)
    freq = psutil.cpu_freq()
    cur_mhz = round(freq.current) if freq and freq.current else None
    max_mhz = round(freq.max) if freq and freq.max else None

    throttle = "NONE"
    if cur_mhz and max_mhz and max_mhz > 0:
        if usage >= 70 and (cur_mhz / max_mhz) < 0.78:
            throttle = "THROTTLED"

    return {
        "usage_pct": usage,
        "freq_mhz": cur_mhz,
        "max_freq_mhz": max_mhz,
        "throttle": throttle,
    }


def get_gpu_telemetry() -> dict:
    throttle = "UNAVAILABLE"
    util_pct = None
    name = "GPU"

    try:
        out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,utilization.gpu,clocks_throttle_reasons.active",
                "--format=csv,noheader,nounits",
            ],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=1.0,
        ).strip()
        if out:
            parts = [p.strip() for p in out.splitlines()[0].split(",")]
            if len(parts) >= 3:
                name = parts[0] or "GPU"
                raw_util = parts[1].replace("%", "").strip()
                try:
                    util_pct = float(raw_util)
                except ValueError:
                    util_pct = None
                throttle = decode_nvidia_throttle(parts[2])
    except Exception:
        pass

    return {
        "available": "GPU" in AVAILABLE_DEVICES or util_pct is not None,
        "active_for_nova": ACTIVE_DEVICE == "GPU",
        "name": name,
        "usage_pct": util_pct,
        "throttle": throttle,
    }


def get_npu_telemetry() -> dict:
    return {
        "available": "NPU" in AVAILABLE_DEVICES,
        "active_for_nova": ACTIVE_DEVICE == "NPU",
        "last_latency_ms": LAST_NOVA_LATENCY_MS,
        "throttle": "UNAVAILABLE",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "device": ACTIVE_DEVICE,
        "available_devices": AVAILABLE_DEVICES,
        "model": "nova-model",
    }


@app.get("/telemetry")
def telemetry():
    return {
        "status": "ok",
        "active_device": ACTIVE_DEVICE,
        "available_devices": AVAILABLE_DEVICES,
        "npu": get_npu_telemetry(),
        "gpu": get_gpu_telemetry(),
        "cpu": get_cpu_telemetry(),
    }


class NovaRequest(BaseModel):
    mission_state: dict
    installed_cards: list[str]
    player_query: str
    card_contexts: dict = {}
    decrypt_code: str | None = None


@app.post("/nova")
def ask_nova(req: NovaRequest):
    global LAST_NOVA_LATENCY_MS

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
    if req.decrypt_code and "ai" in req.installed_cards and "decrypt" in req.card_contexts:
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
    LAST_NOVA_LATENCY_MS = latency_ms

    if req.decrypt_code and "ai" in req.installed_cards and "decrypt" in req.card_contexts:
        if req.decrypt_code not in reply:
            reply = f"{reply} Access code: {req.decrypt_code}."
    return {"reply": reply, "device": ACTIVE_DEVICE, "latency_ms": latency_ms}