@echo off
chcp 65001 >nul
title PDF Tools

echo [1/2] Installing dependencies...
pip install -r "%~dp0requirements.txt" -q

echo [2/2] Starting server...
echo.
echo ================================
echo   PDF Tools is running!
echo   Open: http://localhost:8000
echo ================================
echo.

python "%~dp0main.py"

pause
