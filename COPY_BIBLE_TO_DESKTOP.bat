@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $desktopPath=[Environment]::GetFolderPath('Desktop'); if (-not $desktopPath) { throw 'Desktop folder was not found' }; $targetPath=Join-Path $desktopPath 'RUBEZH_MASTER_BIBLE.md'; if (Test-Path -LiteralPath $targetPath) { Copy-Item -LiteralPath $targetPath -Destination ($targetPath + '.' + (Get-Date -Format yyyyMMdd-HHmmss) + '.bak') }; Copy-Item -LiteralPath '.\RUBEZH_MASTER_BIBLE.md' -Destination $targetPath; Write-Host ('Saved: '+$targetPath)"
if errorlevel 1 (
  echo Could not copy the Bible. You can copy RUBEZH_MASTER_BIBLE.md manually.
  pause
  exit /b 1
)
pause
