#!/bin/bash
# Arranca el servidor de la lista de tareas y lo reintenta si cae al iniciar (p. ej. WSL aún no está listo).
# Si ya está en marcha, no hace nada. El registro queda en tareas-server.log junto al script
cd "$(dirname "$(readlink -f "$0")")" || exit 1
LOG="$PWD/tareas-server.log"
[ -f "$LOG" ] && [ "$(stat -c %s "$LOG")" -gt 200000 ] && tail -n 200 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
for i in 1 2 3 4 5 6; do
  curl -sf -m 2 http://localhost:8765/api/config >/dev/null 2>&1 && exit 0
  echo "$(date '+%F %T') arrancando (intento $i)" >> "$LOG"
  python3 tareas-server.py --no-abrir >> "$LOG" 2>&1
  echo "$(date '+%F %T') el servidor terminó con código $?" >> "$LOG"
  sleep 10
done
