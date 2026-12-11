#!/usr/bin/env bash
set -e

echo "=== Canvil AI — Start na Google Colab ==="

# 1. Zależności systemowe i runtime
if ! command -v ollama >/dev/null 2>&1; then
  echo "[1/4] Instalacja runtime GPU..."
  apt-get update -qq && apt-get install -y -qq zstd pciutils >/dev/null
  curl -fsSL https://ollama.com/install.sh | sh >/dev/null
fi

# 2. Zależności Python
echo "[2/4] Instalacja paczek Python..."
pip install -q -r engine/requirements.txt

# 3. Uruchomienie silnika (opcjonalnie z Rust Gateway przez USE_RUST=1)
if [ "${USE_RUST:-0}" = "1" ] && command -v cargo >/dev/null 2>&1; then
  echo "[3/4] Start Canvil Engine (:8001) + Rust Gateway (:8000)..."
  python3 engine/canvil_engine.py --host 127.0.0.1 --port 8001 > canvil_engine.log 2>&1 &
  sleep 4
  (cd gateway && cargo run --release > ../canvil_gateway.log 2>&1 &)
else
  echo "[3/4] Start Canvil Engine bezpośrednio na porcie 8000..."
  python3 engine/canvil_engine.py --host 0.0.0.0 --port 8000 > canvil_engine.log 2>&1 &
fi
sleep 5

# 4. Tunel HTTPS Cloudflare dla GitHub Pages / LibreChat
if [ ! -f ./cloudflared ]; then
  wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O cloudflared
  chmod +x cloudflared
fi

echo "[4/4] Otwieranie tunelu HTTPS..."
echo "Skopiuj adres https://*.trycloudflare.com i wklej w ustawieniach Canvil (GitHub Pages)."
./cloudflared tunnel --url http://127.0.0.1:8000
