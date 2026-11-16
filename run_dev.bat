@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Use run.bat for the offline build.
  pause
  exit /b 1
)
node "%~dp0tools\server.cjs"
pause
