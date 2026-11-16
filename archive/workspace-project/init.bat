@echo off
chcp 65001 >nul
echo Создание структуры папок для проекта РУБЕЖ...

mkdir data 2>nul
mkdir data\prefabs 2>nul
mkdir data\items 2>nul
mkdir schema 2>nul
mkdir game 2>nul
mkdir game\css 2>nul
mkdir game\js 2>nul
mkdir game\js\core 2>nul
mkdir game\js\world 2>nul
mkdir game\js\entities 2>nul
mkdir game\js\combat 2>nul
mkdir game\js\survival 2>nul
mkdir game\js\base 2>nul
mkdir game\js\fx 2>nul
mkdir game\js\ui 2>nul

echo Структура успешно создана!
pause