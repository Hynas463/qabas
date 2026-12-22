@echo off
rem Silent one-click launcher: starts the Qabas server (no window) and opens the app window.
cd /d "%~dp0"
where pythonw >nul 2>nul
if %errorlevel%==0 (
    start "" pythonw "launch_qabas.pyw"
) else (
    start "" pyw "launch_qabas.pyw"
)
exit /b 0
