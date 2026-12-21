@echo off
rem Arranca Mis tareas en Windows y abre el navegador.
cd /d "%~dp0"
where py >nul 2>nul && (py -3 tareas-server.py %*) || (python tareas-server.py %*)
pause
