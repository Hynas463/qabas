@echo off
chcp 65001 >nul
cd /d "%~dp0"
python qabas_tts_server.py
pause