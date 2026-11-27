@echo off
title CPE-Hub V2 Launcher
echo ===================================================
echo   Starting CPE-Hub V2 Full Stack Environment...
echo   1. Gitea Git Server  - http://localhost:3001
echo   2. FastAPI Backend   - http://127.0.0.1:8000
echo   3. Next.js Frontend  - http://localhost:3000
echo ===================================================

:: Stop any leftover Gitea background process so there is no file lock
taskkill /F /IM gitea.exe >nul 2>&1

:: Start Gitea on Port 3001
start "Gitea Server (Port 3001)" cmd /k "cd /d C:\gitea && gitea.exe web --port 3001"

:: Wait 2 seconds then start FastAPI Backend on Port 8000
timeout /t 2 /nobreak >nul
start "FastAPI Backend (Port 8000)" cmd /k "cd /d "%~dp0backend" && python -m uvicorn main:app --reload --port 8000"

:: Wait 2 seconds then start Next.js Frontend on Port 3000
timeout /t 2 /nobreak >nul
start "Next.js Frontend (Port 3000)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

:: Wait 4 seconds then open CPE-Hub V2 and Gitea in browser
timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"
start "" "http://localhost:3001"

echo All services launched! You may close this launcher window.
pause