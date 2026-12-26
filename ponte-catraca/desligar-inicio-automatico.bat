@echo off
rem Faz a ponte parar de abrir sozinha quando o Windows ligar.
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Ponte da catraca.lnk" 2>nul
echo Pronto. A ponte nao abre mais sozinha.
pause
