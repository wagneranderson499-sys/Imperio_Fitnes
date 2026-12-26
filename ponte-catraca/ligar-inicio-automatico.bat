@echo off
rem Faz a ponte abrir sozinha (minimizada) sempre que o Windows ligar.
cd /d "%~dp0"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Ponte da catraca.lnk'); $s.TargetPath='%~dp0iniciar-ponte.bat'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()"
if errorlevel 1 (
  echo Nao consegui ligar o inicio automatico. Tire uma foto desta tela.
) else (
  echo Pronto. A ponte vai abrir sozinha quando o computador ligar.
)
pause
