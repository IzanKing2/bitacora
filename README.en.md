# Bitácora

[Español](README.md)

A local personal planner: tasks, a daily journal and meeting notes in one page. Your data lives in plain, human-readable Markdown files. The server is pure Python (no dependencies) and only listens on `127.0.0.1`. The interface is in Spanish.

**Views:** Today, Tasks (subtasks, recurrence, focus timer), Board (Kanban), Calendar, Weekly planning, Journal, Meeting notes and Statistics. Quick capture (`Q`) and command palette (`Ctrl+K`). Light and dark themes.

![Today view](docs/capturas/hoy.png)

## Install and run
You only need **Python 3.9+**.

1. Clone the repository: `git clone https://github.com/IzanKing2/bitacora.git`.
2. Start it: double-click `iniciar.bat` (Windows) or run `./iniciar.sh` (Linux, macOS, WSL), or `python3 tareas-server.py`.
3. Your browser opens at <http://localhost:8765>.

On first run it creates a `datos/` folder with empty `tareas-pendientes.md`, `diario.md` and `notas.md`. `vacaciones.json` is created when you first save holidays in the **Vacaciones** (time off) view; public holidays are added by hand in that file. Back up by copying that folder. **To just try it:** run `iniciar.bat --demo` (Windows) or `./iniciar.sh --demo` (Linux/macOS/WSL). It loads a throwaway copy of the sample data, so nothing is left behind.

Options: `--demo`, `TAREAS_DIR` (data folder), `TAREAS_NO_ABRIR=1` / `--no-abrir` (don't open the browser), first argument = port. Desktop notifications only work on WSL (Windows); elsewhere they are disabled automatically and everything else works.

Data format: [docs/formato-de-datos.md](docs/formato-de-datos.md) (Spanish). License: MIT.
