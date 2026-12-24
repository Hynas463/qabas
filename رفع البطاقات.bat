@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo [1/3] Reindexing audio packs (en-GB & en-US)...
py qabas_tts_server.py --reindex-audio
if errorlevel 1 python qabas_tts_server.py --reindex-audio
if errorlevel 1 (
    echo [ERROR] Reindex failed. Make sure Python is installed.
    pause
    exit /b 1
)

echo.
echo [2/3] Audio counts:
for /f %%a in ('dir /b "packs\audio\en-GB\*.mp3" 2^>nul ^| find /c /v ""') do echo   en-GB: %%a files
for /f %%a in ('dir /b "packs\audio\en-US\*.mp3" 2^>nul ^| find /c /v ""') do echo   en-US: %%a files

echo.
echo [3/3] Publishing packs to GitHub (general archive)...
git add -A packs
git commit -m "Publish updated cards and en-GB/en-US audio"
git push

echo.
echo Done!
pause
