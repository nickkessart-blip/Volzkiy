@echo off
chcp 65001 >nul
echo Применение патча...
powershell -ExecutionPolicy Bypass -File "apply.ps1"
pause