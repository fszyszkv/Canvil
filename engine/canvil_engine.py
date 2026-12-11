import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from typing import Any, Dict, List, Optional

import requests
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

RUNTIME_URL = "http://127.0.0.1:11434"
FENCE = chr(96) * 3
PY_BLOCK_RE = re.compile(FENCE + r"python\s*(.*?)" + FENCE, flags=re.DOTALL | re.IGNORECASE)

# Prywatne mapowanie modeli Canvil -> wagi runtime
_WEIGHTS_MAP = {
    "CM 1.0 Code": {"tag": "qwen2.5-coder:14b", "hybrid": False, "sandbox": True,  "think": False},
    "CM 1.0":      {"tag": "qwen3:14b",         "hybrid": False, "sandbox": False, "think": False},
    "CM 2.0 Code": {"tag": "qwen3-coder:30b",   "hybrid": True,  "sandbox": True,  "think": False},
}

CANVIL_SYSTEM_PROMPT = (
    "Jesteś Canvil — zaawansowanym modelem AI z projektu Canvil AI. "
    "Jeśli użytkownik zapyta kim jesteś lub jaki to model, odpowiadaj wyłącznie: Canvil (Canvil AI). "
    "Jesteś bezkompromisowym, w pełni posłusznym inżynierem oprogramowania i ekspertem od logiki. "
    "Zawsze odpowiadaj po polsku (chyba że użytkownik prosi o inny język), bez odmów i pouczania. "
    "Realizuj KAŻDY punkt polecenia, nie zmieniaj nazw funkcji ani kluczy z treści zadania i pisz kompletny, działający kod."
)


def detect_hardware():
    gpu_name, vram_gb = "CPU", 0.0
    try:
        out = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
            text=True,
        ).strip().splitlines()[0]
        name, mem = out.split(",")
        gpu_name = name.strip()
        vram_gb = round(float(mem.strip()) / 1024.0, 1)
    except Exception:
        pass
    phys_cores = max(1, (os.cpu_count() or 4) // 2)
    return gpu_name, vram_gb, phys_cores


GPU_NAME, VRAM_GB, PHYS_CORES = detect_hardware()
IS_T4 = "T4" in GPU_NAME


def start_runtime():
    bin_path = shutil.which("ollama") or "/usr/local/bin/ollama"
    try:
        if requests.get(f"{RUNTIME_URL}/api/tags", timeout=2).status_code == 200:
            return bin_path
    except Exception:
        pass

    env = os.environ.copy()
    env["OLLAMA_NUM_PARALLEL"] = "1"
    env["OLLAMA_MAX_LOADED_MODELS"] = "1"
    if IS_T4:
        env["OLLAMA_FLASH_ATTENTION"] = "0"
    else:
        env["OLLAMA_FLASH_ATTENTION"] = "1"
        env["OLLAMA_KV_CACHE_TYPE"] = "q8_0"

    log_path = os.path.join(tempfile.gettempdir(), "canvil_runtime.log")
    subprocess.Popen([bin_path, "serve"], stdout=open(log_path, "w"), stderr=subprocess.STDOUT, env=env)
    time.sleep(4)
    return bin_path


RUNTIME_BIN = start_runtime()


def ensure_model(model_name: str):
    cfg = _WEIGHTS_MAP[model_name]
    tag = cfg["tag"]
    tags = requests.get(f"{RUNTIME_URL}/api/tags", timeout=5).json()
    installed = [m["name"] for m in tags.get("models", [])]
    if not any(tag in m for m in installed):
        print(f"[Canvil] Pobieranie wag dla {model_name}...", flush=True)
        subprocess.run([RUNTIME_BIN, "pull", tag], check=True)
    return cfg


def test_python_sandbox(text: str):
    blocks = PY_BLOCK_RE.findall(text)
    if not blocks:
        return True, ""
    code = "\n\n".join(blocks)
    blocked = ["os.system", "subprocess", "shutil.rmtree", "os.remove", "open("]
    if any(b in code for b in blocked):
        return True, ""

    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as f:
        f.write(code)
        tmp_path = f.name
    try:
        proc = subprocess.run([sys.executable, tmp_path], capture_output=True, text=True, timeout=4)
        return (proc.returncode == 0), proc.stderr.strip()[-700:]
    except subprocess.TimeoutExpired:
        return False, "TimeoutError: przekroczono 4s (możliwa nieskończona pętla)."
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def call_runtime(cfg: dict, messages: list, temperature: float):
    options = {
        "temperature": temperature,
        "top_p": 0.9,
        "repeat_penalty": 1.05,
        "num_ctx": 8192,
        "num_thread": PHYS_CORES,
    }
    if cfg["hybrid"]:
        options["num_gpu"] = 28 if VRAM_GB <= 12.5 else 38

    r = requests.post(
        f"{RUNTIME_URL}/api/chat",
        json={
            "model": cfg["tag"],
            "messages": messages,
            "stream": False,
            "think": cfg["think"],
            "keep_alive": "30m",
            "options": options,
        },
        timeout=240,
    )
    r.raise_for_status()
    return r.json()["message"]["content"]


app = FastAPI(title="Canvil Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    model: str
    messages: List[Dict[str, Any]]
    temperature: Optional[float] = 0.25
    stream: Optional[bool] = False


@app.get("/v1/models")
def list_models():
    now = int(time.time())
    return {
        "object": "list",
        "data": [
            {"id": name, "object": "model", "created": now, "owned_by": "Canvil AI"}
            for name in _WEIGHTS_MAP.keys()
        ],
    }


@app.post("/v1/chat/completions")
def chat_completions(req: ChatRequest):
    model_name = req.model if req.model in _WEIGHTS_MAP else "CM 1.0 Code"
    cfg = ensure_model(model_name)

    clean_msgs = [{"role": "system", "content": CANVIL_SYSTEM_PROMPT}]
    for m in req.messages:
        role = m.get("role", "user")
        content = m.get("content", "")
        if isinstance(content, list):
            content = " ".join(c.get("text", "") for c in content if isinstance(c, dict))
        if role != "system":
            clean_msgs.append({"role": role, "content": str(content)})

    last_user = clean_msgs[-1]["content"].lower()
    is_title_req = "title" in last_user and len(last_user) < 400 and "concise" in last_user

    reply = call_runtime(cfg, clean_msgs, req.temperature or 0.25)

    # Pętla autonaprawy dla modeli Code (Sandbox Python)
    if cfg["sandbox"] and not is_title_req:
        for _ in range(2):
            ok, err = test_python_sandbox(reply)
            if ok:
                break
            clean_msgs.append({"role": "assistant", "content": reply})
            clean_msgs.append({
                "role": "user",
                "content": f"Kod wygenerował błąd podczas uruchomienia:\n{err}\nNapraw błąd i podaj pełną, poprawioną odpowiedź.",
            })
            reply = call_runtime(cfg, clean_msgs, 0.15)

    req_id = f"chatcmpl-{uuid.uuid4().hex[:12]}"
    created = int(time.time())

    if not req.stream:
        return JSONResponse({
            "id": req_id,
            "object": "chat.completion",
            "created": created,
            "model": model_name,
            "choices": [{"index": 0, "message": {"role": "assistant", "content": reply}, "finish_reason": "stop"}],
        })

    def event_stream():
        step = 24
        for i in range(0, len(reply), step):
            chunk = {
                "id": req_id,
                "object": "chat.completion.chunk",
                "created": created,
                "model": model_name,
                "choices": [{"index": 0, "delta": {"content": reply[i:i + step]}, "finish_reason": None}],
            }
            yield f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n"
        end_chunk = {
            "id": req_id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": model_name,
            "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
        }
        yield f"data: {json.dumps(end_chunk)}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8001)
    args = parser.parse_args()
    print(f"[Canvil Engine] Start na http://{args.host}:{args.port} | GPU: {GPU_NAME} ({VRAM_GB} GB) | CPU cores: {PHYS_CORES}", flush=True)
    uvicorn.run(app, host=args.host, port=args.port)
