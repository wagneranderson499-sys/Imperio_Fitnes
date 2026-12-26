@echo off
cd /d "%~dp0"
title Ponte da catraca - Imperio Fitness
:inicio
node src\main.js
echo.
echo A ponte parou. Ela liga de novo sozinha em 10 segundos.
echo Para desligar de vez, feche esta janela.
timeout /t 10 /nobreak >nul
goto inicio
