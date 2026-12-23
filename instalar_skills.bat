@echo off
rem Copia todas as skills deste repositorio para a pasta do Claude Code.
cd /d "%~dp0"
set "DEST=%USERPROFILE%\.claude\skills"
if not exist "%DEST%" mkdir "%DEST%"
echo Copiando skills para %DEST% ...
xcopy "skills\*" "%DEST%\" /E /I /Y /Q
echo.
echo Pronto! Feche e abra o Claude Code de novo para ele enxergar as skills.
pause
