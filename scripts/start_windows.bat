@echo off
title Canvil AI — Local Server
echo === Canvil AI — Starting Local Server ===
pip install -q -r engine\requirements.txt
if exist "gateway\target\release\canvil-gateway.exe" (
    echo Starting Canvil Engine [:8001] + Rust Gateway [:8000]...
    start /b python engine\canvil_engine.py --host 127.0.0.1 --port 8001
    timeout /t 4 /nobreak >nul
    gateway\target\release\canvil-gateway.exe
) else (
    echo Starting Canvil Engine on http://127.0.0.1:8000 ...
    python engine\canvil_engine.py --host 0.0.0.0 --port 8000
)
pause
