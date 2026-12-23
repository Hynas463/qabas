@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   Qabas Local Server (Wi-Fi Sync + TTS)
echo ============================================
echo.
where py >nul 2>nul
if %errorlevel%==0 (
    py qabas_tts_server.py --lan
) else (
    where python >nul 2>nul
    if %errorlevel%==0 (
        python qabas_tts_server.py --lan
    ) else (
        echo [ERROR] Python was not found in PATH. Please install Python 3.
    )
)
echo.
pause
