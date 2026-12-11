<div align="center">

# Canvil AI

**Fast, self-hosted AI coding & reasoning engine with a polyglot architecture.**

![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Bash](https://img.shields.io/badge/Bash-4EAA25?style=for-the-badge&logo=gnubash&logoColor=white)
![Google Colab](https://img.shields.io/badge/Google_Colab-F9AB00?style=for-the-badge&logo=googlecolab&logoColor=white)

</div>

---

## Overview

**Canvil** is a lightweight, high-throughput AI assistant stack engineered for consumer GPUs (**RTX 3060 12 GB**) and free cloud GPUs (**Google Colab T4**).

- **Rust Gateway (`gateway/`)** — Ultra-low-latency OpenAI-compatible HTTP/SSE proxy (<15 MB RAM, CORS-ready).
- **Python Optimization Engine (`engine/`)** — Hardware auto-profiler (GPU/CPU balancing), isolated Python sandbox, and automatic self-correction loop.
- **Canvil Web UI (`docs/`)** — Zero-dependency static frontend hosted on **GitHub Pages**.
- **LibreChat Integration (`config/`)** — Ready-to-use configuration for self-hosted Docker deployments.

## Models

| Model | Tier | Execution Mode | Best For |
| :--- | :--- | :--- | :--- |
| **CM 1.0 Code** | Standard | 100% GPU | Fast coding, refactoring, debugging |
| **CM 1.0** | Standard | 100% GPU | General logic, reasoning, analysis |
| **CM 2.0 Code** | Flagship | Hybrid GPU + CPU | Deep architecture & complex code |

## Quick Start (Google Colab)

```bash
!git clone https://github.com/fszyszkv/canvil-ai.git
%cd canvil-ai
!bash scripts/start_colab.sh
```

Paste the generated `https://*.trycloudflare.com` URL into the **Canvil** Web UI settings.
"# Canvil" 
