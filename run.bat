@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0game\index.html" (
  echo Game files not found. Extract the whole archive first.
  pause
  exit /b 1
)
start "" "%~dp0game\index.html"
