# Formato de la agenda (tareas y diario)

Léelo antes de escribir en `la carpeta del proyecto/tareas-pendientes.md` o `la carpeta del proyecto/diario.md`. La página `http://localhost:8765` lee y escribe los mismos ficheros, así que hay que respetar el formato. Los ficheros reales viven en la carpeta de datos que elijas; `la carpeta del proyecto/` tiene enlaces simbólicos.

## Tareas

- El usuario las dicta como `TAREA (estado): descripción`, p. ej. `TAREA (pendiente-no-obligatoria): …`. Estados: `pendiente`, `en curso`, `bloqueada`, `hecha`. Lo que va tras un guion (`no-obligatoria`) es prioridad o etiqueta y se anota junto al estado: `pendiente` (no obligatoria). Una línea con ese formato se añade aunque no diga «apunta».
- Al apuntar: id nuevo correlativo (T7, T8…), proyecto (el del directorio de trabajo si no lo indica), estado, fecha de alta absoluta (no «hoy») y notas con lo necesario para retomarlo sin contexto (rutas, decisiones, qué falta).
- Formato de cada tarea: `- **T7** · \`estado\` (etiqueta) · alta AAAA-MM-DD · vence AAAA-MM-DD · recordar AAAA-MM-DD HH:MM · descripción`, con notas en líneas siguientes sangradas con dos espacios (`  Notas: …`).
- La etiqueta entre paréntesis admite varias partes separadas por comas; la página pinta `urgencia baja|media|alta|crítica` como tarjetita de color (p. ej. `(urgencia alta, no obligatoria)`).
- `vence` y `recordar` son opcionales: ponlos solo si el usuario da fecha u hora. `recordar` dispara un aviso de Windows a esa hora.
- Campos opcionales nuevos, entre `recordar` y la descripción, en este orden: `plan AAAA-MM-DD` (día en que piensa hacerla; no es la fecha límite), `repite diaria|laborables|semanal|mensual` (al completarla la página crea la siguiente con las fechas desplazadas) y `tiempo 95m` (minutos de foco acumulados, lo escribe la página). Ejemplo: `- **T7** · \`pendiente\` · alta 2026-12-14 · vence 2026-12-23 · plan 2026-12-22 · repite semanal · tiempo 40m · descripción`.
- Subtareas: líneas sangradas de las notas, `  - [ ] texto` (pendiente) o `  - [x] texto` (hecha). No llevan id propio.
- Notas de reuniones: fichero `notas.md` (mismo directorio y enlace simbólico que los otros). Cada nota: `## AAAA-MM-DD · Título`, opcionalmente `Proyecto: nombre` y el cuerpo en Markdown (`- [ ] acción`; un `T7` enlaza la tarea). Solo se añaden notas si el usuario lo dicta.
- Imágenes: la página permite añadirlas a las notas (botón «Añadir imagen» o Ctrl+V). Se guardan en `Claude-datos/imagenes/` y la nota lleva una línea `[imagen: imagenes/archivo.png]`. Si una tarea cita una imagen, léela con Read en `la subcarpeta `imagenes/` de tu carpeta de datos`. Sin imágenes con datos personales de terceros.
- Si el usuario pasa un ticket: número, título, tablero, fecha límite (`vence`) y urgencia; sin nombre del gestor ni otros datos personales.
- Al terminar una tarea, muévela a `## Hechas` bajo su mismo `### proyecto` con `alta AAAA-MM-DD · hecha AAAA-MM-DD`.
- `## Eliminadas` es la papelera de la página: ignórala al resumir salvo que el usuario la pida, y no la borres.
- Al resumir: abiertas por proyecto con estado y nota clave, y las hechas recientes.

## Vacaciones

- Viven en `vacaciones.json`, en la carpeta de datos; no son tareas.
- Campos: `diasAnuales` (por año), `periodos` (`id`, `inicio`, `fin`, `estado` borrador|pendiente|validada|rechazada, `nota`) y `festivos` (`fecha`, `nombre`).
- Los festivos se añaden a mano en ese fichero; sin ellos el cálculo solo descuenta fines de semana.

## Diario

- Sirve para preparar el guion de las reuniones: qué cosas interesantes comentar.
- Formato: un `## AAAA-MM-DD · día` por fecha, en orden cronológico, y bajo él `- [HH:MM · ]tipo[ · [proyecto]] · texto`. Tipos: `hecho`, `comentar` (para la reunión), `bloqueo`, `idea`, `decision`. Hora y proyecto opcionales. Detalle opcional en líneas siguientes sangradas con dos espacios.
- Ejemplo: `- 09:10 · hecho · [web-gestion · Proyecta Moda] · Sacado el Excel de tests`.
- Al apuntar algo interesante para la reunión: tipo `comentar` y primera línea de detalle sangrada `  Por qué importa: …` (una frase). Los `hecho` rutinarios no se marcan. Si algo encaja como `comentar`, propónselo al usuario; no lo apuntes por iniciativa.
- «Guion de la reunión» / «resumen del lunes» / «apuntes de la reunión»: lee `diario.md` de la semana (desde el lunes anterior) y `tareas-pendientes.md` (hechas esa semana y abiertas con vencimiento próximo). Redacta un **guion de máx. 1 página**, no un informe:
  - 3–5 temas ordenados por interés. Cada uno: título gancho, 1–2 frases con el dato interesante o el porqué, y la pregunta o decisión que se plantea al equipo.
  - Fuente: primero `comentar` (usa su «Por qué importa»), luego `decision`, `bloqueo` e `idea` que necesiten al equipo. Los `hecho` solo si dan pie a una historia (algo aprendido, descubierto o que ahorra trabajo); no listes todo lo hecho.
  - Cierre: «Vence pronto» (tareas con `vence` en 7 días). Anexo breve de lo hecho solo si el usuario lo pide.
