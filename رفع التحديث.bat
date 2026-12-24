@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo === Changed files ===
git status -s
echo.
set /p msg="Commit message (press Enter for 'Update Qabas', or close window to cancel): "
if "%msg%"=="" set msg=Update Qabas

git add -A
git commit -m "%msg%"
if errorlevel 1 (
    echo [ERROR] Nothing to commit or commit failed.
    pause
    exit /b 1
)
git push
echo.
echo Done!
pause
