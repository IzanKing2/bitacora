<div align="center">

<img src="tareas-icono/icon-128.png" alt="Bitácora" width="96" height="96">

# Bitácora

**Tu agenda personal, local y en texto plano.**
Tareas, diario y notas de reuniones en una sola página, sin cuentas, sin nube y sin dependencias.

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![Dependencias](https://img.shields.io/badge/dependencias-0-success)
![Datos](https://img.shields.io/badge/datos-Markdown-informational?logo=markdown&logoColor=white)
![Licencia](https://img.shields.io/badge/licencia-MIT-yellow)

[English](README.en.md) · [Formato de datos](docs/formato-de-datos.md)

<img src="docs/capturas/hoy.png" alt="Vista Hoy" width="860">

</div>

## ✨ Por qué Bitácora

- 🔒 **Privada de verdad:** todo vive en tu equipo y el servidor solo escucha en `127.0.0.1`.
- 📝 **Tus datos son Markdown:** legibles, editables a mano y fáciles de versionar o copiar.
- 🪶 **Cero instalación:** solo Python 3.9+. Sin `pip`, sin `npm`, sin build.
- ⚡ **Hecha para el teclado:** captura rápida con `Q` y paleta de comandos con `Ctrl+K`.
- 🌗 **Tema claro y oscuro.**

## 🧭 Vistas

| Vista | Para qué sirve |
|---|---|
| **Hoy** | Lo que toca hoy de un vistazo |
| **Tareas** | Subtareas, repetición y temporizador de foco |
| **Tablero** | Kanban para mover el trabajo entre columnas |
| **Calendario** | Tus tareas por fecha, con los festivos y las vacaciones a todo color |
| **Vacaciones** | Planifica el año: saldo de días, solapes y puentes |
| **Planificar semana** | Reparte la carga de los próximos días |
| **Diario** | Una entrada por día |
| **Notas** | Notas de reuniones |
| **Estadísticas** | Cómo avanzas con el tiempo |

<details>
<summary><b>📸 Ver más capturas</b></summary>

<br>

| | |
|---|---|
| ![Tema oscuro](docs/capturas/hoy-oscuro.png) | ![Tareas con detalle](docs/capturas/tareas.png) |
| ![Tablero](docs/capturas/tablero.png) | ![Calendario](docs/capturas/calendario.png) |
| ![Planificar semana](docs/capturas/semana.png) | ![Diario](docs/capturas/diario.png) |
| ![Notas](docs/capturas/notas.png) | ![Estadísticas](docs/capturas/estadisticas.png) |

</details>

## 🚀 Probarla en 1 minuto

Solo necesitas **[Python 3.9 o superior](https://www.python.org/downloads/)**. No hay que instalar nada más.

```bash
git clone https://github.com/IzanKing2/bitacora.git
cd bitacora
```

| Sistema | Con datos de muestra (recomendado para probar) | Con tus datos |
|---|---|---|
| **Windows** | `iniciar.bat --demo` en una terminal (cmd o PowerShell) | doble clic en `iniciar.bat` |
| **Linux · macOS · WSL** | `./iniciar.sh --demo` | `./iniciar.sh` |

El navegador se abre solo en <http://localhost:8765>. Cierra la terminal para parar el servidor.

> 💡 **`--demo`** carga una copia temporal de `ejemplo/`: puedes tocar lo que quieras sin dejar rastro. Las fechas de la muestra son de diciembre de 2026, así que más adelante verás tareas vencidas.

Sin `--demo`, la primera vez se crea la carpeta `datos/` con tres ficheros vacíos (`tareas-pendientes.md`, `diario.md`, `notas.md`); `vacaciones.json` se crea al guardar tus primeras vacaciones. Para hacer copia de seguridad, copia esa carpeta.

## ⚙️ Configuración

| Variable / opción | Qué hace |
|---|---|
| `TAREAS_DIR` | Carpeta de datos (por defecto `datos/`) |
| `TAREAS_FILE`, `TAREAS_DIARIO`, `TAREAS_NOTAS`, `TAREAS_VACACIONES` | Ruta concreta de cada fichero |
| `TAREAS_NO_ABRIR=1` o `--no-abrir` | No abrir el navegador al arrancar |
| `TAREAS_SIN_AVISOS=1` | No enviar avisos de escritorio |
| `TAREAS_WIN_USER` | Usuario de Windows para los avisos (solo WSL) |
| `--demo` | Arranca con una copia temporal de `ejemplo/` |
| primer argumento | Puerto (por defecto 8765) |

> **Avisos de escritorio:** los recordatorios como notificación de Windows solo funcionan en WSL. En otros sistemas se desactivan solos y el resto de la app funciona igual.

## 🗂️ Estructura

```text
tareas-server.py · tareas_core.py     Servidor, API y avisos (escritura atómica con copias .bak)
tareas-ui.html · tareas-ui.css        Interfaz
app-core.js · vista-*.js · paleta.js  Lógica de la interfaz y de cada vista
tareas-ops.js · diario-ops.js · notas-ops.js   Lectura y modificación de los Markdown
docs/formato-de-datos.md              Formato exacto de los ficheros
ejemplo/                              Datos de muestra
tareas-arranque.sh                    Arranque con reintentos para WSL
```

API local: `/api/tareas`, `/api/diario`, `/api/notas`, `/api/vacaciones`.

## 📄 Licencia

MIT. Consulta [LICENSE](LICENSE).
