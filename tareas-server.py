#!/usr/bin/env python3
"""Servidor local de la lista de tareas: sirve la página, lee/escribe tareas-pendientes.md,
guarda los ajustes y envía avisos a Windows. Solo escucha en 127.0.0.1.
Uso: python3 tareas-server.py [puerto] [--demo] [--no-abrir]"""
import json, os, re, sys, tempfile, threading, time
for _f in (sys.stdout, sys.stderr):  # la consola de Windows (cp1252) no sabe imprimir tildes ni flechas
    try: _f.reconfigure(encoding='utf-8', errors='replace')
    except Exception: pass
if sys.version_info < (3, 9):
    sys.exit('Bitácora necesita Python 3.9 o superior (tienes %d.%d). Descárgalo en https://www.python.org/downloads/' % sys.version_info[:2])
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tareas_core as core

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PUERTO = int(ARGS[0]) if ARGS else 8765
BASE = os.path.dirname(os.path.abspath(__file__))
if '--demo' in sys.argv:
    # Modo demo: trabaja sobre una copia temporal de ejemplo/, así no se toca nada tuyo ni del repositorio
    import shutil
    _demo = os.path.join(tempfile.mkdtemp(prefix='bitacora-demo-'), 'datos')
    shutil.copytree(os.path.join(BASE, 'ejemplo'), _demo)
    os.environ['TAREAS_DIR'] = _demo
# Carpeta de tus datos (TAREAS_DIR para cambiarla); se crea sola con ficheros vacíos
DATOS = os.environ.get('TAREAS_DIR', os.path.join(BASE, 'datos'))
TAREAS = os.environ.get('TAREAS_FILE', os.path.join(DATOS, 'tareas-pendientes.md'))
UI = os.environ.get('TAREAS_UI', os.path.join(BASE, 'tareas-ui.html'))
DIARIO = os.environ.get('TAREAS_DIARIO', os.path.join(DATOS, 'diario.md'))
NOTAS = os.environ.get('TAREAS_NOTAS', os.path.join(DATOS, 'notas.md'))
VACACIONES = os.environ.get('TAREAS_VACACIONES', os.path.join(DATOS, 'vacaciones.json'))
CONFIG = os.environ.get('TAREAS_CONFIG', os.path.join(DATOS, 'tareas-config.json'))
ESTADO = os.environ.get('TAREAS_ESTADO', os.path.join(DATOS, 'tareas-estado.json'))
# Los avisos de escritorio solo existen en WSL (Windows); en otros sistemas se desactivan solos
AVISOS_REALES = os.environ.get('TAREAS_SIN_AVISOS') != '1' and os.path.exists('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe')
CABECERAS = {TAREAS: '# Tareas pendientes\n\n## Abiertas\n\n## Hechas\n', DIARIO: '# Diario\n', NOTAS: '# Notas\n'}


def preparar_datos():
    for ruta, cab in CABECERAS.items():
        os.makedirs(os.path.dirname(os.path.abspath(ruta)), exist_ok=True)
        if not os.path.exists(ruta):
            with open(ruta, 'w', encoding='utf-8') as f:
                f.write(cab)
HOSTS = {f'localhost:{PUERTO}', f'127.0.0.1:{PUERTO}'}
ESTATICOS = {
    '/ops.js': ('tareas-ops.js', 'application/javascript; charset=utf-8'),
    '/diario-ops.js': ('diario-ops.js', 'application/javascript; charset=utf-8'),
    '/notas-ops.js': ('notas-ops.js', 'application/javascript; charset=utf-8'),
    '/app.css': ('tareas-ui.css', 'text/css; charset=utf-8'),
    **{f'/{n}.js': (f'{n}.js', 'application/javascript; charset=utf-8')
       for n in ('app-core', 'vista-hoy', 'vista-tareas', 'vista-kanban', 'vista-calendario', 'vista-semana',
                 'vista-diario', 'vista-vacaciones', 'vista-notas', 'vista-stats', 'paleta')},
    '/favicon.ico': ('tareas-icono/icono.ico', 'image/x-icon'),
    '/icon-192.png': ('tareas-icono/icon-192.png', 'image/png'),
    '/icon-512.png': ('tareas-icono/icon-512.png', 'image/png'),
}
MANIFIESTO = {
    'name': 'Bitácora', 'short_name': 'Tareas', 'start_url': '/', 'display': 'standalone',
    'background_color': '#ffffff', 'theme_color': '#4338CA',
    'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
              {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}],
}
IMAGENES = os.path.join(os.path.dirname(os.path.realpath(TAREAS)), 'imagenes')   # junto a los ficheros de datos
IMG_TIPOS = {'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'gif': 'image/gif', 'webp': 'image/webp'}
IMG_MAX = 10 * 1024 * 1024
VERSIONES_PAGINA = []      # versiones de tareas que escribió la página (no son cambios «externos»)
BLOQUEO = threading.Lock()
RECURSOS = {'/api/tareas': TAREAS, '/api/diario': DIARIO, '/api/notas': NOTAS, '/api/vacaciones': VACACIONES}   # ficheros que lee y escribe la página


def version(ruta=None):
    ruta = ruta or TAREAS
    return str(os.stat(ruta).st_mtime_ns) if os.path.exists(ruta) else '0'


def guardar_con_copias(ruta, texto):
    """Escribe de forma atómica conservando las 3 últimas copias (.bak, .bak2, .bak3).
    Sigue los enlaces simbólicos para no romperlos (los datos viven en una carpeta de Windows)."""
    ruta = os.path.realpath(ruta)
    if os.path.exists(ruta):
        for i in (2, 1):
            a = ruta + ('.bak' if i == 1 else f'.bak{i}')
            if os.path.exists(a):
                os.replace(a, ruta + f'.bak{i + 1}')
        with open(ruta + '.bak', 'w', encoding='utf-8') as b:
            b.write(open(ruta, encoding='utf-8').read())
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(ruta), prefix='.tmp-')
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(texto)
    os.replace(tmp, ruta)
    return version(ruta)


def cargar_config():
    return core.fusionar(core.CONFIG_DEFECTO, core.cargar_json(CONFIG, {}))


def config_valida(d):
    if not isinstance(d, dict):
        return False
    hh = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
    for dia, v in (d.get('horario') or {}).items():
        if dia not in core.DIAS or not (v is None or (isinstance(v, list) and len(v) == 2 and all(isinstance(x, str) and hh.match(x) for x in v) and v[0] < v[1])):
            return False
    if not all(isinstance(x, str) and hh.match(x) for x in d.get('media_jornada', [])):
        return False
    for k in ('resumen_minutos_tras_inicio', 'cierre_minutos_antes_fin', 'cierre_semana_minutos_antes_fin'):
        if k in d and not (isinstance(d[k], int) and 0 <= d[k] <= 600):
            return False
    return True


# ------------------------------------------------------------------ hilo de avisos
def tick(estado_mem):
    cfg = cargar_config()
    if not os.path.exists(TAREAS):
        return
    texto = open(TAREAS, encoding='utf-8').read()
    tareas = core.parsear(texto)
    v = version()
    ahora = datetime.now()

    # Cambios hechos fuera de la página (normalmente, Claude)
    if estado_mem['version'] is None:
        estado_mem['instantanea'] = core.instantanea(tareas)
    elif v != estado_mem['version']:
        if v not in VERSIONES_PAGINA:
            estado_mem['cambios'] += core.detectar_cambios(estado_mem['instantanea'], tareas)
            estado_mem['ultimo_cambio'] = time.time()
        estado_mem['instantanea'] = core.instantanea(tareas)
    estado_mem['version'] = v
    if estado_mem['cambios'] and time.time() - estado_mem['ultimo_cambio'] >= float(os.environ.get('TAREAS_ESPERA_CAMBIOS', '15')):
        cambios, estado_mem['cambios'] = estado_mem['cambios'], []
        if cfg['activados'] and cfg['avisos']['cambios_claude']:
            titulo = 'Lista de tareas actualizada' if len(cambios) > 1 else 'Tarea actualizada'
            enviar(titulo, '\n'.join(cambios[:4]) + (f'\n…y {len(cambios) - 4} más' if len(cambios) > 4 else ''))

    # Avisos por horario
    estado = core.cargar_json(ESTADO, {'enviados': {}, 'recordatorios': []})
    fechas = core.fechas_diario(open(DIARIO, encoding='utf-8').read()) if os.path.exists(DIARIO) else set()
    pendientes = core.avisos_pendientes(tareas, ahora, cfg, estado, fechas)
    for a in pendientes:
        if enviar(a['titulo'], a['cuerpo']):
            core.marcar(estado, a, ahora)
        time.sleep(1)
    if pendientes:
        core.guardar_json(ESTADO, estado)


def enviar(titulo, cuerpo):
    if not AVISOS_REALES:
        print(f'[aviso simulado] {titulo}: {cuerpo}', flush=True)
        return True
    try:
        r = core.enviar_aviso(titulo, cuerpo)
        if r.returncode != 0:
            print('Fallo al enviar el aviso:', r.stderr.strip()[:300], flush=True)
        return r.returncode == 0
    except Exception as e:
        print('Fallo al enviar el aviso:', e, flush=True)
        return False


def bucle_avisos():
    if AVISOS_REALES:
        try:
            core.copiar_iconos(); core.registrar_origen()
        except Exception as e:
            print('No se pudo preparar el origen de los avisos:', e, flush=True)
    estado_mem = {'version': None, 'instantanea': {}, 'cambios': [], 'ultimo_cambio': 0}
    while True:
        try:
            tick(estado_mem)
        except Exception as e:
            print('Error en el hilo de avisos:', e, flush=True)
        time.sleep(float(os.environ.get('TAREAS_TICK', '30')))


# ------------------------------------------------------------------ HTTP
class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _ok_host(self):
        if self.headers.get('Host', '') not in HOSTS:
            self.send_error(403); return False
        o = self.headers.get('Origin')
        if o and o.replace('http://', '') not in HOSTS:
            self.send_error(403); return False
        return True

    def _enviar(self, code, cuerpo, tipo, cache='no-store'):
        self.send_response(code)
        self.send_header('Content-Type', tipo)
        self.send_header('Cache-Control', cache)
        self.send_header('Content-Length', str(len(cuerpo)))
        self.end_headers(); self.wfile.write(cuerpo)

    def _json(self, code, obj):
        self._enviar(code, json.dumps(obj).encode(), 'application/json; charset=utf-8')

    def _cuerpo_json(self):
        if 'application/json' not in self.headers.get('Content-Type', ''):
            self.send_error(400); return None
        try:
            return json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
        except Exception:
            self.send_error(400); return None

    def do_GET(self):
        if not self._ok_host(): return
        ruta = self.path.split('?')[0]
        if ruta in RECURSOS:
            f = RECURSOS[ruta]
            texto = open(f, encoding='utf-8').read() if os.path.exists(f) else ''
            return self._json(200, {'texto': texto, 'version': version(f)})
        if ruta == '/api/config':
            return self._json(200, cargar_config())
        if ruta in ('/', '/index.html'):
            return self._enviar(200, open(UI, 'rb').read(), 'text/html; charset=utf-8')
        if ruta == '/manifest.webmanifest':
            return self._enviar(200, json.dumps(MANIFIESTO).encode(), 'application/manifest+json')
        if ruta.startswith('/imagenes/'):
            nombre = os.path.basename(ruta[len('/imagenes/'):])
            ext = nombre.rsplit('.', 1)[-1].lower()
            f = os.path.join(IMAGENES, nombre)
            if not re.fullmatch(r'[\w.-]+', nombre) or ext not in IMG_TIPOS or not os.path.isfile(f):
                self.send_error(404); return
            return self._enviar(200, open(f, 'rb').read(), IMG_TIPOS[ext], 'max-age=3600')
        if ruta in ESTATICOS:
            f, tipo = ESTATICOS[ruta]
            return self._enviar(200, open(os.path.join(BASE, f), 'rb').read(), tipo, 'no-cache')
        self.send_error(404)

    def do_PUT(self):
        if not self._ok_host(): return
        d = self._cuerpo_json()
        if d is None: return
        if self.path == '/api/config':
            if not config_valida(d):
                return self._json(400, {'error': 'Ajustes no válidos'})
            nuevo = core.fusionar(core.CONFIG_DEFECTO, d)
            core.guardar_json(CONFIG, nuevo)
            return self._json(200, nuevo)
        if self.path not in RECURSOS:
            self.send_error(404); return
        f = RECURSOS[self.path]
        try:
            texto, base = d['texto'], d['base']
            assert isinstance(texto, str) and texto.strip()
        except Exception:
            self.send_error(400); return
        with BLOQUEO:
            if base != version(f):
                return self._json(409, {'error': 'El fichero ha cambiado'})
            nueva = guardar_con_copias(f, texto)
            if f == TAREAS:
                VERSIONES_PAGINA.append(nueva); del VERSIONES_PAGINA[:-20]
        self._json(200, {'version': nueva})

    def do_POST(self):
        if not self._ok_host(): return
        if self.path == '/api/imagen':      # cuerpo binario: la imagen tal cual
            ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp'}.get(
                self.headers.get('Content-Type', '').split(';')[0].strip())
            n = int(self.headers.get('Content-Length', 0) or 0)
            if not ext or n <= 0 or n > IMG_MAX:
                self.send_error(400); return
            datos = self.rfile.read(n)
            os.makedirs(IMAGENES, exist_ok=True)
            nombre = datetime.now().strftime('%Y%m%d-%H%M%S-') + os.urandom(2).hex() + '.' + ext
            with open(os.path.join(IMAGENES, nombre), 'wb') as fh:
                fh.write(datos)
            return self._json(200, {'ruta': 'imagenes/' + nombre})
        d = self._cuerpo_json()
        if d is None: return
        if self.path == '/api/aviso-prueba':
            ok = enviar('Aviso de prueba', 'Si ves este mensaje, los avisos de Bitácora funcionan.')
            return self._json(200 if ok else 500, {'enviado': ok})
        self.send_error(404)


if __name__ == '__main__':
    try:
        srv = ThreadingHTTPServer(('127.0.0.1', PUERTO), H)
    except OSError:
        print(f'El puerto {PUERTO} ya está en uso (quizá Bitácora ya está abierta: prueba http://localhost:{PUERTO}). Para usar otro puerto: python3 tareas-server.py 8800'); sys.exit(0)
    preparar_datos()
    threading.Thread(target=bucle_avisos, daemon=True).start()
    print(f'Bitácora en http://localhost:{PUERTO}  (datos en {os.path.abspath(DATOS)})', flush=True)
    if not AVISOS_REALES:
        print('Avisos de escritorio desactivados (solo disponibles en WSL con Windows).', flush=True)
    if '--no-abrir' not in sys.argv and os.environ.get('TAREAS_NO_ABRIR') != '1':
        import webbrowser
        threading.Timer(0.8, lambda: webbrowser.open(f'http://localhost:{PUERTO}')).start()
    srv.serve_forever()
