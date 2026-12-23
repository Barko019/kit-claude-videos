@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Ambiente ainda nao configurado. Rodando instalador rapido primeiro...
  call "%~dp0Instalar_Dependencias.bat"
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0start_clonador.ps1"
