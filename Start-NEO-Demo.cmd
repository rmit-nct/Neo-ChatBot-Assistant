@echo off
setlocal
cd /d "%~dp0backend" || exit /b 1
set "FAQ=%~1"
if not defined FAQ set "FAQ=%~d0\nct_chatbot_knowledge.csv"
if not exist "%FAQ%" (
    echo Drag your private FAQ CSV onto Start-NEO-Demo.cmd to start the chatbot.
    pause
    exit /b 1
)
if not exist ".venv\Scripts\python.exe" goto setup
if not exist "..\frontend\dist\index.html" goto setup
echo Starting NEO on this computer. Press Ctrl+C to stop.
".venv\Scripts\python.exe" -X utf8 -m scripts.demo "%FAQ%" --open
if errorlevel 1 goto setup
exit /b 0
:setup
echo See docs\rag.md for setup instructions and check whether port 8765 is already in use.
pause
exit /b 1
