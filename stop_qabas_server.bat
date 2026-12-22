@echo off
rem Stops the background Qabas server (pythonw running qabas_tts_server.py).
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*qabas_tts_server.py*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo Qabas server stopped.
timeout /t 2 /nobreak >nul
