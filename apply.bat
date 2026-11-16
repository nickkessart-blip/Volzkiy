@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0apply.ps1"
if errorlevel 1 (
  echo Patch was not applied completely. Read the error above.
  pause
  exit /b 1
)
pause
