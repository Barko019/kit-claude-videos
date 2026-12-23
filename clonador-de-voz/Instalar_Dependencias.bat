@echo off
cd /d "%~dp0"
echo Criando ambiente virtual Python...
python -m venv .venv
if errorlevel 1 (
  echo Erro: Python nao encontrado no PATH. Instale o Python 3.12+ primeiro.
  pause
  exit /b 1
)
echo Instalando dependencias (numpy, scipy, noisereduce)...
".venv\Scripts\python.exe" -m pip install --upgrade pip numpy scipy noisereduce
echo Concluido!
