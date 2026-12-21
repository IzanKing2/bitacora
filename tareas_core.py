"""Núcleo de la lista de tareas: lectura del .md, avisos de horario y envío de avisos a Windows.
Lo usa tareas-server.py. La lógica de avisos es pura (sin reloj ni disco) para poder probarla."""
import base64, copy, json, os, re, subprocess, shutil
from datetime import datetime, timedelta
from xml.sax.saxutils import escape

AQUI = os.path.dirname(os.path.abspath(__file__))
DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']
AUMID = 'Tareas.Gestor'
URL = 'http://localhost:8765'

CONFIG_DEFECTO = {
    'activados': True,
    'horario': {  # [inicio, fin]; None = sin jornada, sin avisos por hora
        'lun': ['07:30', '14:30'], 'mar': ['07:30', '14:30'], 'mie': ['07:30', '14:30'],
        'jue': ['07:30', '19:00'], 'vie': ['07:30', '14:30'], 'sab': None, 'dom': None,
    },
    'avisos': {'resumen': True, 'media_jornada': True, 'cierre': True, 'cierre_semana': True,
               'recordatorios': True, 'cambios_claude': True, 'diario_cierre': True, 'diario_lunes': True},
    'diario_lunes_minutos_tras_inicio': 30,
    'resumen_minutos_tras_inicio': 15,
    'media_jornada': ['11:00', '16:30'],
    'cierre_minutos_antes_fin': 30,
    'cierre_semana_dia': 'vie',
    'cierre_semana_minutos_antes_fin': 60,
}


def fusionar(base, extra):
    out = copy.deepcopy(base)
    for k, v in (extra or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = fusionar(out[k], v)
        elif k in out:
            out[k] = v
    return out


# ------------------------------------------------------------------ lectura del .md
def parsear_cabecera(linea):
    m = re.match(r'^- \*\*(\w+)\*\* · `([^`]+)`(?: \(([^)]*)\))?(?: · |$)(.*)$', linea)
    if not m:
        return None
    t = {'id': m.group(1), 'estado': m.group(2), 'etiqueta': m.group(3) or '',
         'alta': '', 'hecha': '', 'eliminada': '', 'vence': '', 'recordar': '',
         'plan': '', 'repite': '', 'tiempo': 0}
    r = m.group(4)
    while True:
        k = re.match(r'^(alta|hecha|vence|eliminada) (\d{4}-\d{2}-\d{2})(?: · |$)', r)
        if k:
            t[k.group(1)] = k.group(2); r = r[k.end():]; continue
        k = re.match(r'^recordar (\d{4}-\d{2}-\d{2} \d{2}:\d{2})(?: · |$)', r)
        if k:
            t['recordar'] = k.group(1); r = r[k.end():]; continue
        k = re.match(r'^plan (\d{4}-\d{2}-\d{2})(?: · |$)', r)
        if k:
            t['plan'] = k.group(1); r = r[k.end():]; continue
        k = re.match(r'^repite (diaria|laborables|semanal|mensual)(?: · |$)', r)
        if k:
            t['repite'] = k.group(1); r = r[k.end():]; continue
        k = re.match(r'^tiempo (\d+)m(?: · |$)', r)
        if k:
            t['tiempo'] = int(k.group(1)); r = r[k.end():]; continue
        k = re.match(r'^(\d{4}-\d{2}-\d{2})(?: · |$)', r)  # formato antiguo
        if k:
            t['hecha' if t['estado'] == 'hecha' else 'alta'] = k.group(1); r = r[k.end():]; continue
        break
    t['desc'] = r
    return t


def parsear(texto):
    tareas, seccion, proyecto = [], '', ''
    for l in texto.splitlines():
        if l.startswith('## '):
            low = l.lower()
            seccion = 'abiertas' if 'abiertas' in low else 'hechas' if 'hechas' in low else 'eliminadas' if 'eliminadas' in low else 'otra'
            proyecto = ''
            continue
        if l.startswith('### '):
            proyecto = l[4:].strip(); continue
        t = parsear_cabecera(l)
        if t and seccion in ('abiertas', 'hechas', 'eliminadas'):
            t['proyecto'] = proyecto; t['seccion'] = seccion
            tareas.append(t)
    return tareas


def detectar_cambios(previas, nuevas):
    """previas: {id: (estado, desc, seccion)}. Devuelve lista de textos de lo que cambió."""
    out = []
    for t in nuevas:
        antes = previas.get(t['id'])
        if antes is None:
            out.append(f"Nueva {t['id']}: {corto(t['desc'])}")
        elif antes[2] != t['seccion'] and t['seccion'] == 'eliminadas':
            out.append(f"{t['id']} eliminada")
        elif antes[0] != t['estado']:
            out.append(f"{t['id']} ahora «{t['estado']}»")
        elif antes[1] != t['desc']:
            out.append(f"{t['id']} editada: {corto(t['desc'])}")
    return out


def instantanea(tareas):
    return {t['id']: (t['estado'], t['desc'], t['seccion']) for t in tareas}


# ------------------------------------------------------------------ lectura del diario
def fechas_diario(texto):
    """Fechas (AAAA-MM-DD) que tienen al menos una entrada en diario.md."""
    fechas, fecha = set(), ''
    for l in texto.splitlines():
        m = re.match(r'^## (\d{4}-\d{2}-\d{2})(?: · .*)?$', l)
        if m:
            fecha = m.group(1); continue
        if fecha and re.match(r'^- (?:\d{2}:\d{2} · )?(hecho|comentar|bloqueo|idea|decision)(?: · \[[^\]]*\])? · .+', l):
            fechas.add(fecha)
    return fechas


# ------------------------------------------------------------------ avisos por horario
def corto(s, n=70):
    s = re.sub(r'\*\*|`', '', s).strip()   # sin marcas de negrita ni de código en los avisos
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'


def pl(n, uno, varios):
    return f'{n} {uno if n == 1 else varios}'


def hm(fecha, texto):
    h, m = texto.split(':')
    return fecha.replace(hour=int(h), minute=int(m), second=0, microsecond=0)


def jornada(config, ahora):
    h = config['horario'].get(DIAS[ahora.weekday()])
    if not h:
        return None
    return hm(ahora, h[0]), hm(ahora, h[1])


def avisos_pendientes(tareas, ahora, config, estado, diario_fechas=None):
    """Devuelve [{'clave', 'ambito' ('dia'|'recordatorio'), 'titulo', 'cuerpo'}] que toca enviar ahora."""
    if not config.get('activados', True):
        return []
    on = config['avisos']
    hoy = ahora.date().isoformat()
    enviados = set(estado.get('enviados', {}).get(hoy, []))
    rec_enviados = set(estado.get('recordatorios', []))
    j = jornada(config, ahora)
    out = []
    if j is None:
        return out
    ini, fin = j
    en_horario = ini <= ahora <= fin

    abiertas = [t for t in tareas if t['seccion'] == 'abiertas']
    vencidas = [t for t in abiertas if t['vence'] and t['vence'] < hoy]
    hoy_t = [t for t in abiertas if t['vence'] == hoy]
    manana = (ahora.date() + timedelta(days=1)).isoformat()
    man_t = [t for t in abiertas if t['vence'] == manana]
    bloqueadas = [t for t in abiertas if t['estado'] == 'bloqueada']
    sin_fecha = [t for t in abiertas if not t['vence']]

    def lista(ts, n=2):
        return '\n'.join(f"{t['id']} · {corto(t['desc'], 60)}" for t in ts[:n]) + (f'\n…y {len(ts) - n} más' if len(ts) > n else '')

    def partes(*pares):
        return ' · '.join(txt for n, txt in pares if n)

    def pend_texto():
        return partes((len(vencidas), pl(len(vencidas), 'vencida', 'vencidas')),
                      (len(hoy_t), pl(len(hoy_t), 'vence hoy', 'vencen hoy')),
                      (len(bloqueadas), pl(len(bloqueadas), 'bloqueada', 'bloqueadas')))

    def agregar(clave, titulo, cuerpo, ambito='dia'):
        if clave not in enviados:
            out.append({'clave': clave, 'ambito': ambito, 'titulo': titulo, 'cuerpo': cuerpo})

    # 1. Resumen de inicio
    t_res = ini + timedelta(minutes=config['resumen_minutos_tras_inicio'])
    if on['resumen'] and abiertas and t_res <= ahora <= fin:
        cab = partes((len(abiertas), pl(len(abiertas), 'abierta', 'abiertas')),
                     (len(hoy_t), pl(len(hoy_t), 'vence hoy', 'vencen hoy')),
                     (len(vencidas), pl(len(vencidas), 'vencida', 'vencidas')),
                     (len(man_t), pl(len(man_t), 'vence mañana', 'vencen mañana')),
                     (len(bloqueadas), pl(len(bloqueadas), 'bloqueada', 'bloqueadas')))
        urgentes = vencidas + hoy_t + man_t
        agregar('resumen', 'Resumen del día', cab + ('\n' + lista(urgentes) if urgentes else ''))

    # 2. Media jornada: solo si hay algo que vence hoy
    if on['media_jornada'] and hoy_t:
        limite = fin - timedelta(minutes=config['cierre_minutos_antes_fin'])
        for hh in config['media_jornada']:
            t = hm(ahora, hh)
            if ini < t < limite and t <= ahora < t + timedelta(minutes=60):
                agregar(f'media-{hh}', 'Vence hoy', lista(hoy_t, 3))

    # 3. Antes de terminar
    t_cierre = fin - timedelta(minutes=config['cierre_minutos_antes_fin'])
    if on['cierre'] and t_cierre <= ahora <= fin and (vencidas or hoy_t or bloqueadas):
        agregar('cierre', 'Antes de terminar', pend_texto() + '\n' + lista(vencidas + hoy_t + bloqueadas))

    # 4. Cierre de semana
    t_sem = fin - timedelta(minutes=config['cierre_semana_minutos_antes_fin'])
    if on['cierre_semana'] and DIAS[ahora.weekday()] == config['cierre_semana_dia'] and t_sem <= ahora <= fin and (sin_fecha or bloqueadas):
        agregar('cierre-semana', 'Cierre de semana',
                partes((len(sin_fecha), pl(len(sin_fecha), 'sin fecha', 'sin fecha')), (len(bloqueadas), pl(len(bloqueadas), 'bloqueada', 'bloqueadas')))
                + '. Buen momento para planificar el lunes.')

    # 4b. Diario (solo si se conocen sus fechas)
    if diario_fechas is not None:
        if on['diario_cierre'] and t_cierre <= ahora <= fin and hoy not in diario_fechas:
            agregar('diario-cierre', 'Diario', 'Hoy no has apuntado nada en el diario. Un minuto para anotar lo que has hecho.')
        t_lunes = ini + timedelta(minutes=config['diario_lunes_minutos_tras_inicio'])
        if on['diario_lunes'] and ahora.weekday() == 0 and t_lunes <= ahora <= fin:
            lunes_ant = (ahora - timedelta(days=7)).date()
            semana = {(lunes_ant + timedelta(days=i)).isoformat() for i in range(7)}
            n = len(semana & diario_fechas)
            agregar('diario-lunes', 'Resumen para la reunión',
                    f'La semana pasada tienes entradas en {pl(n, "día", "días")}. Abre Diario → Resumen y revisa los apuntes.'
                    if n else 'No hay entradas de la semana pasada en el diario. Puedes completarlas antes de la reunión.')

    # 5. Recordatorios por tarea: solo en horario laboral; los atrasados se avisan al empezar la jornada
    if on['recordatorios'] and en_horario:
        for t in abiertas:
            if not t['recordar']:
                continue
            clave = f"rec-{t['id']}-{t['recordar']}"
            try:
                r = datetime.strptime(t['recordar'], '%Y-%m-%d %H:%M')
            except ValueError:
                continue
            if clave in rec_enviados or r > ahora or ahora - r > timedelta(days=3):
                continue
            retraso = ' (retrasado)' if ahora - r > timedelta(minutes=10) else ''
            out.append({'clave': clave, 'ambito': 'recordatorio', 'titulo': 'Recordatorio' + retraso,
                        'cuerpo': f"{t['id']} · {corto(t['desc'], 110)}"})
    return out


# ------------------------------------------------------------------ estado de avisos enviados
def cargar_json(ruta, defecto):
    try:
        with open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return copy.deepcopy(defecto)


def guardar_json(ruta, datos):
    tmp = ruta + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)
    os.replace(tmp, ruta)


def marcar(estado, aviso, ahora):
    if aviso['ambito'] == 'recordatorio':
        estado.setdefault('recordatorios', []).append(aviso['clave'])
        estado['recordatorios'] = estado['recordatorios'][-200:]
    else:
        estado.setdefault('enviados', {}).setdefault(ahora.date().isoformat(), []).append(aviso['clave'])
        limite = (ahora - timedelta(days=14)).date().isoformat()
        estado['enviados'] = {d: v for d, v in estado['enviados'].items() if d >= limite}


# ------------------------------------------------------------------ Windows (toast)
# Usuario de Windows: variable TAREAS_WIN_USER (por defecto, el usuario de WSL)
WIN_USER = os.environ.get('TAREAS_WIN_USER', os.environ.get('USER', 'usuario'))
WIN_DIR_WSL = f'/mnt/c/Users/{WIN_USER}/AppData/Local/Tareas'
WIN_DIR = rf'C:\Users\{WIN_USER}\AppData\Local\Tareas'


# Ruta completa: al arrancar con Windows el PATH de WSL puede no incluir las carpetas de Windows.
POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe'
if not os.path.exists(POWERSHELL):
    POWERSHELL = 'powershell.exe'


def _ps(script):
    codif = base64.b64encode(script.encode('utf-16-le')).decode()
    return subprocess.run([POWERSHELL, '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', codif],
                          capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=30)


def copiar_iconos():
    os.makedirs(WIN_DIR_WSL, exist_ok=True)
    for f in ('icono.ico', 'icon-96.png'):
        shutil.copyfile(os.path.join(AQUI, 'tareas-icono', f), os.path.join(WIN_DIR_WSL, f))


def registrar_origen():
    """Da nombre e icono a los avisos («Mis tareas»). Idempotente y reversible borrando la clave."""
    return _ps(
        f"$k='HKCU:\\Software\\Classes\\AppUserModelId\\{AUMID}'; New-Item -Path $k -Force | Out-Null; "
        f"Set-ItemProperty -Path $k -Name DisplayName -Value 'Mis tareas'; "
        f"Set-ItemProperty -Path $k -Name IconUri -Value '{WIN_DIR}\\icon-96.png'; "
        f"Set-ItemProperty -Path $k -Name ShowInSettings -Value 1 -Type DWord")


def enviar_aviso(titulo, cuerpo):
    q = lambda s: escape(s).replace("'", "''")   # XML + comilla simple de PowerShell
    xml = (f'<toast activationType="protocol" launch="{URL}"><visual><binding template="ToastGeneric">'
           f'<text>{q(titulo)}</text><text>{q(cuerpo)}</text>'
           f'<image placement="appLogoOverride" src="file:///C:/Users/{WIN_USER}/AppData/Local/Tareas/icon-96.png"/>'
           f'</binding></visual></toast>')
    return _ps(
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; "
        f"$x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml('{xml}'); "
        f"[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{AUMID}').Show("
        "(New-Object Windows.UI.Notifications.ToastNotification $x))")
