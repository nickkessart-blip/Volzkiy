@echo off
setlocal
cd /d "%~dp0"
for %%D in (data schema game\js\core game\js\world game\js\entities game\js\combat game\js\survival game\js\ui game\assets\models game\assets\textures game\assets\audio docs tools research\snapshots) do if not exist "%%D" mkdir "%%D"
echo RUBEZH folders are ready. Existing files were preserved.
pause
