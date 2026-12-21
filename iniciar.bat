@echo off
rem Arranca Bitácora en Windows y abre el navegador. Uso: iniciar.bat [--demo]
cd /d "%~dp0"
where py >nul 2>nul && (py -3 tareas-server.py %* & goto fin)
where python >nul 2>nul && (python tareas-server.py %* & goto fin)
echo.
echo  No se encontro Python. Instalalo desde https://www.python.org/downloads/
echo  (marca la casilla "Add python.exe to PATH") y vuelve a abrir este archivo.
:fin
pause
