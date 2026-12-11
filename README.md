<div align="center">

# Canvil AI

**Fast, self-hosted AI coding & reasoning stack with a polyglot architecture.**

![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Bash](https://img.shields.io/badge/Bash-4EAA25?style=for-the-badge&logo=gnubash&logoColor=white)
![Google Colab](https://img.shields.io/badge/Google_Colab-F9AB00?style=for-the-badge&logo=googlecolab&logoColor=white)

</div>

---

## Overview

**Canvil** is a lightweight, OpenAI-compatible AI assistant stack designed to run smoothly on any modern **NVIDIA GPU**, **CPU**, or free **Google Colab** instance.

- **Rust API Gateway (`gateway/`)** — Low-latency OpenAI-compatible HTTP/SSE proxy with CORS support and minimal RAM usage (<15 MB).
- **Python Optimization Engine (`engine/`)** — Automatic hardware profiler (VRAM/CPU thread tuning), isolated Python sandbox, and self-correction loop for code generation.
- **Canvil Web UI (`docs/`)** — Clean, static Claude-inspired web interface hosted on **GitHub Pages** with syntax highlighting and local chat history.
- **Open Frontends Ready (`config/`)** — Compatible with **LobeChat**, **Open WebUI**, and **LibreChat** via standard OpenAI API (`/v1`).

## Models

| Model | Tier | Execution Mode | Best For |
| :--- | :--- | :--- | :--- |
| **CM 1.0 Code** | Standard | GPU | Fast coding, refactoring, debugging |
| **CM 1.0** | Standard | GPU | Reasoning, logic, general tasks |
| **CM 2.0 Code** | Flagship | Hybrid GPU + CPU | Complex architecture & deep code |

---

## Quick Start

### Option A: Run Backend on Google Colab (Free GPU)

1. Open a new **Google Colab** notebook and select **Runtime → Change runtime type → T4 GPU**.
2. Run:

```bash
!git clone https://github.com/fszyszkv/Canvil.git
%cd Canvil
!bash scripts/start_colab.sh
```

3. Copy the generated `https://*.trycloudflare.com` URL.
4. Open the **Canvil Web UI** (GitHub Pages), click **Settings**, paste the URL (default API key: `canvil-local-secret`), and start chatting.

### Option B: Run Locally (Windows / Linux / macOS)

1. Install [Python 3.10+](https://www.python.org/) and the local model runtime (`ollama.com`).
2. Clone the repository and start the server:
   - **Windows:** double-click `scripts/start_windows.bat`
   - **Linux / macOS:** `pip install -r engine/requirements.txt && python3 engine/canvil_engine.py --host 0.0.0.0 --port 8000`
3. Open `docs/index.html` or your GitHub Pages URL (defaults to `http://127.0.0.1:8000`).

### Option C: Connect to LobeChat / Open WebUI / LibreChat

Canvil exposes a standard OpenAI-compatible API at `<YOUR_SERVER_URL>/v1` with API key `canvil-local-secret` and models `CM 1.0 Code`, `CM 1.0`, `CM 2.0 Code`.
- **LibreChat:** ready-to-use configs are in `config/`.
- **Open WebUI / LobeChat:** add a Custom OpenAI Provider pointing to `<YOUR_SERVER_URL>/v1`.

---

## License

MIT License
