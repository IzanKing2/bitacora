#!/bin/bash
# Arranca Mis tareas (Linux, macOS o WSL) y abre el navegador.
cd "$(dirname "$(readlink -f "$0")")" || exit 1
exec python3 tareas-server.py "$@"
