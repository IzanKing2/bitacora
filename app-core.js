/* Mis tareas — núcleo: estado, API, rutas, temporizador de foco, captura rápida y eventos.
   Las vistas (vista-*.js) se registran en VISTAS y sus acciones en ACC / IN / CH / SUB / DROP. */
const O = TareasOps, DD = DiarioOps, NN = NotasOps;
const $ = id => document.getElementById(id);
const VISTAS = {}, ACC = {}, IN = {}, CH = {}, SUB = {}, DROP = {};
const DIAS_NOMBRE = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ORDEN_ESTADO = { 'en curso': 0, 'bloqueada': 1, 'pendiente': 2, 'hecha': 3 };
const URG_ORD = { '': 0, baja: 1, media: 2, alta: 3, 'crítica': 4 };
const ICONOS = {
  hoy: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
  tareas: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', kanban: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', semana: 'M4 5h16v14H4zM9.3 5v14M14.7 5v14',
  diario: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', notas: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', stats: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  ajustes: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  luna: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', sol: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2', ayuda: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
};
const NAV = [['hoy', 'Hoy'], ['tareas', 'Tareas'], ['kanban', 'Tablero'], ['calendario', 'Calendario'], ['semana', 'Planificar semana'], ['diario', 'Diario'], ['notas', 'Notas de reuniones'], ['stats', 'Estadísticas']];

const S = { vista: localStorage.getItem('vista') || 'hoy', texto: '', version: '', tareas: [], detalle: null, ocupado: false, sinConexion: false,
  v: { tareas: { ambito: 'abiertas', proy: '', estados: new Set(), urgAlta: false, q: '', orden: 'defecto' }, kanban: { proy: '' }, calendario: { mes: O.hoy().slice(0, 7) }, semana: { lunes: '' }, stats: { semanas: 8, tabla: false } } };
const DI = { texto: '', version: '', entradas: [], vista: localStorage.getItem('diario-vista') || 'semana', fecha: DD.hoy(), resumenLunes: null, q: '', tipoF: '', proyF: '', finde: false,
  borradores: {}, ultimoTipo: localStorage.getItem('diario-tipo') || 'hecho', ultimoProy: localStorage.getItem('diario-proy') || '', entrada: null };
const NT = { texto: '', version: '', notas: [], sel: null, editando: false, q: '' };

/* ---------- utilidades ---------- */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
const sinMd = s => String(s || '').replace(/\*\*|`/g, '');
const dm = f => f ? f.slice(8, 10) + '/' + f.slice(5, 7) : '';
const hoy = () => O.hoy();
const dias = f => O.diffDias(hoy(), f);
const proyectoDe = t => t.proyecto || O.SIN_PROYECTO;
const ahoraHM = () => new Date().toTimeString().slice(0, 5);
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const nombreDia = f => cap1(DD.diaSemana(f));
const diaCorto = f => cap1(DD.diaCorto(f));
const recorta = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const rangoCorto = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + ' – ' + DD.dm(b) : DD.dm(a) + ' – ' + DD.dm(b);
const fechaLarga = f => diaCorto(f) + ' ' + dm(f);
const fmtMin = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
const num = t => parseInt(t.id.replace(/\D/g, ''), 10) || 0;
const svg = (d, w = 17, extra = '') => '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' + extra + '><path d="' + d + '"></path></svg>';
const PALETA_P = [['#4F46E5', '#818CF8'], ['#0D9488', '#2DD4BF'], ['#D97706', '#FBBF24'], ['#DB2777', '#F472B6'], ['#2563EB', '#60A5FA'], ['#7C3AED', '#A78BFA'], ['#059669', '#34D399'], ['#E11D48', '#FB7185']];
const colorProy = p => { let h = 0; for (const c of String(p)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETA_P[h % PALETA_P.length][document.documentElement.dataset.tema === 'oscuro' ? 1 : 0]; };
const pillEstado = e => '<span class="pill e-' + e.replace(' ', '-') + '">' + esc(e) + '</span>';
const pillUrg = u => u ? '<span class="pill u-' + (u === 'crítica' ? 'critica' : u) + '">' + cap1(u) + '</span>' : '';
const urgDe = t => O.etiquetas(t.etiqueta).urgencia;
function error(m) { const e = $('error'); e.textContent = m || ''; e.hidden = !m; }
function aviso(texto, accion) {
  const d = document.createElement('div'); d.className = 'toast';
  d.innerHTML = '<span>' + esc(texto) + '</span>' + (accion ? '<button type="button">' + esc(accion.texto) + '</button>' : '');
  if (accion) d.querySelector('button').addEventListener('click', () => { d.remove(); accion.fn(); });
  $('avisos').appendChild(d); setTimeout(() => d.remove(), accion ? 8000 : 3000);
}
function listaProyectos() {
  const ab = S.tareas.filter(t => t.seccion === 'abiertas').map(proyectoDe);
  return [...new Set([...ab, ...S.tareas.map(proyectoDe), ...DI.entradas.map(e => e.proyecto), ...NT.notas.map(n => n.proyecto)])].filter(p => p && p !== O.SIN_PROYECTO);
}
const abiertas = () => S.tareas.filter(t => t.seccion === 'abiertas');
/* Tareas para hoy: vencidas, que vencen hoy o planificadas para hoy (o antes) */
function paraHoy() {
  const h = hoy();
  return abiertas().filter(t => (t.vence && t.vence <= h) || (t.plan && t.plan <= h))
    .sort((a, b) => (a.vence && a.vence < h ? 0 : 1) - (b.vence && b.vence < h ? 0 : 1) || (a.vence || a.plan) .localeCompare(b.vence || b.plan) || ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || num(a) - num(b));
}
/* Texto y color de la fecha que más importa de una tarea */
function fechaTarea(t) {
  if (t.estado === 'hecha') return t.hecha ? { texto: 'Hecha el ' + dm(t.hecha), clase: 'venc-verde' } : null;
  if (t.vence) { const d = dias(t.vence); return d < 0 ? { texto: 'Vencida el ' + dm(t.vence), clase: 'venc-rojo' } : d === 0 ? { texto: 'Vence hoy', clase: 'venc-ambar' } : { texto: 'Vence el ' + dm(t.vence), clase: '' }; }
  if (t.plan) return t.plan === hoy() ? { texto: 'Planificada hoy', clase: 'venc-indigo' } : { texto: 'Plan ' + dm(t.plan), clase: 'venc-indigo' };
  return null;
}
const REPITE_TXT = { diaria: 'cada día', laborables: 'cada día laborable', semanal: 'cada semana', mensual: 'cada mes' };

/* ---------- servidor ---------- */
async function api(metodo, ruta, cuerpo) {
  const r = await fetch(ruta, { method: metodo, cache: 'no-store', headers: cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined });
  if (r.status === 409) { const e = new Error('conflicto'); e.conflicto = true; throw e; }
  if (!r.ok) throw new Error('El servidor respondió ' + r.status);
  return r.json();
}
async function leer(forzar) {
  const d = await api('GET', '/api/tareas');
  if (!forzar && d.version === S.version) return;
  S.version = d.version; S.texto = d.texto; S.tareas = O.parsear(d.texto);
  if (S.detalle && S.detalle !== 'nueva' && !S.tareas.some(t => t.id === S.detalle)) cerrarDetalle();
  pintar();
}
async function leerDiario(forzar) {
  const d = await api('GET', '/api/diario');
  if (!forzar && d.version === DI.version) return;
  DI.version = d.version; DI.texto = d.texto; DI.entradas = DD.parsearDiario(d.texto); pintar();
}
async function leerNotas(forzar) {
  const d = await api('GET', '/api/notas');
  if (!forzar && d.version === NT.version) return;
  NT.version = d.version; NT.texto = d.texto; NT.notas = NN.parsearNotas(d.texto);
  if (NT.sel && !NT.notas.some(n => n.id === NT.sel)) NT.sel = null;
  pintar();
}
const LECT = { '/api/tareas': leer, '/api/diario': leerDiario, '/api/notas': leerNotas };
async function guardarOp(recurso, op) {
  if (S.ocupado) return false; S.ocupado = true; error('');
  try {
    for (let i = 0; i < 3; i++) {   // siempre sobre lo último guardado; si cambió a la vez, reintenta
      const d = await api('GET', recurso), nuevo = op(d.texto);
      if (nuevo === d.texto) break;
      try { await api('PUT', recurso, { texto: nuevo, base: d.version }); break; }
      catch (e) { if (!e.conflicto || i === 2) throw e; }
    }
    S.ocupado = false; await LECT[recurso](true); return true;
  } catch (e) { S.ocupado = false; error('No se pudo guardar: ' + (e.message || e)); return false; }
}
const modificar = op => guardarOp('/api/tareas', op);
const modificarDiario = op => guardarOp('/api/diario', op);
const modificarNotas = op => guardarOp('/api/notas', op);

/* ---------- tareas: acciones comunes ---------- */
async function completar(id) {
  const t = S.tareas.find(x => x.id === id), previo = t ? t.estado : 'pendiente';
  if (await modificar(x => O.opCompletar(x, id))) aviso(id + ' completada' + (t && t.repite ? ' · siguiente creada' : ''), t && t.repite ? null : { texto: 'Deshacer', fn: () => modificar(x => O.opEditar(x, id, { estado: previo })) });
}
async function eliminar(id) {
  if (await modificar(x => O.opEliminar(x, id))) { cerrarDetalle(); aviso(id + ' eliminada', { texto: 'Deshacer', fn: () => modificar(x => O.opRestaurar(x, id)) }); }
}
async function cambiarEstado(id, estado) {
  if (estado === 'hecha') return completar(id);
  return modificar(x => O.opEditar(x, id, { estado }));
}

/* ---------- captura rápida ---------- */
function fichasCaptura(r) {
  const f = [];
  if (r.tipo === 'diario') f.push(['Diario · ' + DD.TIPOS[r.subtipo === 'decision' ? 'decision' : r.subtipo].split(' ')[0], 'acento']);
  if (r.tipo === 'nota') f.push(['Nota', 'acento']);
  if (r.vence) f.push(['Vence ' + fechaLarga(r.vence), 'e-pendiente']);
  if (r.recordar) f.push(['Recordar ' + dm(r.recordar.slice(0, 10)) + ' · ' + r.recordar.slice(11), 'neutra']);
  if (r.fecha && r.tipo !== 'tarea') f.push([fechaLarga(r.fecha), 'neutra']);
  if (r.hora && r.tipo === 'diario') f.push([r.hora, 'neutra']);
  if (r.proyecto) f.push([r.proyecto, 'acento']);
  if (r.urgencia) f.push(['Urgencia ' + r.urgencia, 'u-' + (r.urgencia === 'crítica' ? 'critica' : r.urgencia)]);
  if (r.repite) f.push(['Se repite ' + REPITE_TXT[r.repite], 'e-en-curso']);
  return f;
}
const parsearCap = texto => O.parsearCaptura(texto, { proyectos: listaProyectos() });
const resumenCaptura = r => fichasCaptura(r).map(x => x[0]).join(' · ');
async function capturar(texto) {
  const r = parsearCap(texto);
  if (!r.desc) return false;
  let ok;
  if (r.tipo === 'diario') ok = await modificarDiario(t => DD.opAnadirEntrada(t, { fecha: r.fecha || hoy(), hora: r.hora || ((r.fecha || hoy()) === hoy() ? ahoraHM() : ''), tipo: r.subtipo, proyecto: r.proyecto, texto: r.desc }));
  else if (r.tipo === 'nota') ok = await modificarNotas(t => NN.opAnadirNota(t, { fecha: r.fecha || hoy(), titulo: r.desc, proyecto: r.proyecto, cuerpo: '' }));
  else ok = await modificar(t => O.opAnadir(t, { desc: r.desc, proyecto: r.proyecto, urgencia: r.urgencia, vence: r.vence, recordar: r.recordar, repite: r.repite }));
  if (ok) aviso(r.tipo === 'diario' ? 'Entrada añadida al diario' : r.tipo === 'nota' ? 'Nota creada' : 'Tarea añadida');
  return ok;
}

/* ---------- temporizador de foco ---------- */
const FOCO = { leer() { try { return JSON.parse(localStorage.getItem('foco') || 'null'); } catch (e) { return null; } }, guardar(f) { f ? localStorage.setItem('foco', JSON.stringify(f)) : localStorage.removeItem('foco'); } };
const focoSeg = f => f ? Math.floor((f.acum || 0) + (f.desde ? (Date.now() - f.desde) / 1000 : 0)) : 0;
const POMODORO = 25 * 60;
function relojFoco(f) {
  const s = f.modo === 'p25' ? Math.max(0, POMODORO - focoSeg(f)) : focoSeg(f), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
}
const focoLog = () => { try { return JSON.parse(localStorage.getItem('foco-log') || '{}'); } catch (e) { return {}; } };
function pildoraFoco() {
  const f = FOCO.leer(); if (!f) return '';
  return '<div class="foco-pildora" role="timer">' + svg('M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l2.5 2M10 2h4', 15) + '<span>Foco · ' + esc(f.id) + '</span><span class="reloj foco-t">' + relojFoco(f) + '</span>' +
    (f.desde ? '<button type="button" data-acc="foco-pausa" aria-label="Pausar el temporizador"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg></button>'
      : '<button type="button" data-acc="foco-reanudar" aria-label="Reanudar el temporizador"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg></button>') +
    '<button type="button" class="parar" data-acc="foco-fin" aria-label="Terminar y guardar el tiempo"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"></rect></svg></button></div>';
}
function refrescarFoco() { pintar(); if (typeof actualizarBloqueFoco === 'function') actualizarBloqueFoco(); }
async function finalizarFoco(auto) {
  const f = FOCO.leer(); if (!f) return;
  let seg = focoSeg(f); if (f.modo === 'p25') seg = Math.min(seg, POMODORO);
  const min = Math.round(seg / 60); FOCO.guardar(null);
  const t = S.tareas.find(x => x.id === f.id);
  if (min < 1) { aviso('Menos de un minuto: no se suma tiempo'); refrescarFoco(); return; }
  const log = focoLog(), h = hoy(); log[h] = (log[h] || 0) + min; localStorage.setItem('foco-log', JSON.stringify(log));
  const ok = await modificar(x => O.opSumarTiempo(x, f.id, min));
  refrescarFoco();
  if (ok) aviso((auto ? 'Pomodoro terminado: ' : 'Foco guardado: ') + fmtMin(min) + ' en ' + f.id, { texto: 'Apuntar en el diario', fn: () =>
    modificarDiario(x => DD.opAnadirEntrada(x, { fecha: hoy(), hora: ahoraHM(), tipo: 'hecho', proyecto: t ? t.proyecto : '', texto: 'Foco ' + fmtMin(min) + ' en ' + f.id + (t ? ' · ' + sinMd(t.desc).slice(0, 70) : '') })) });
}
function iniciarFoco(id, modo) {
  const f = FOCO.leer(); if (f && f.id !== id) finalizarFoco();
  FOCO.guardar({ id, modo: modo || 'p25', acum: 0, desde: Date.now() }); refrescarFoco();
}
ACC['foco-ini'] = b => iniciarFoco(b.dataset.id, b.dataset.modo);
ACC['foco-pausa'] = () => { const f = FOCO.leer(); if (!f) return; f.acum = focoSeg(f); f.desde = 0; FOCO.guardar(f); refrescarFoco(); };
ACC['foco-reanudar'] = () => { const f = FOCO.leer(); if (!f) return; f.desde = Date.now(); FOCO.guardar(f); refrescarFoco(); };
ACC['foco-fin'] = () => finalizarFoco(false);
setInterval(() => {
  const f = FOCO.leer(); if (!f) return;
  document.querySelectorAll('.foco-t').forEach(e => { e.textContent = relojFoco(f); });
  if (f.modo === 'p25' && f.desde && focoSeg(f) >= POMODORO) finalizarFoco(true);
}, 1000);

/* ---------- cabecera de vista y barra lateral ---------- */
function cab(titulo, o = {}) {
  return '<header class="cab"><button type="button" class="btn icono menu-btn" data-acc="menu" aria-label="Abrir el menú">☰</button><div class="cab-t">' + (o.sup ? '<p class="sup">' + o.sup + '</p>' : '') + '<h1>' + esc(titulo) + '</h1>' + (o.sub ? '<p class="sub">' + o.sub + '</p>' : '') + '</div>' + pildoraFoco() + (o.acciones || '') + '</header>';
}
function pintarLateral() {
  const cuentas = { hoy: paraHoy().length, tareas: abiertas().length, notas: NT.notas.length };
  const items = NAV.map(([k, n]) => '<button type="button" class="nav-item" data-acc="ir" data-v="' + k + '"' + (S.vista === k && !(k === 'tareas' && S.v.tareas.proy) ? ' aria-current="page"' : '') + '>' + svg(ICONOS[k]) + '<span class="t">' + n + '</span>' + (cuentas[k] ? '<span class="n">' + cuentas[k] + '</span>' : '') + '</button>').join('');
  const ab = abiertas(), proys = [...new Set(ab.map(proyectoDe))];
  const proyHtml = proys.length ? '<div class="nav-sep">Proyectos</div>' + proys.map(p => '<button type="button" class="nav-item nav-proy" data-acc="ir-proy" data-p="' + esc(p) + '"' + (S.vista === 'tareas' && S.v.tareas.proy === p ? ' aria-current="page"' : '') + '><i style="background:' + colorProy(p) + '"></i><span class="t">' + esc(p) + '</span><span class="n">' + ab.filter(t => proyectoDe(t) === p).length + '</span></button>').join('') : '';
  const osc = document.documentElement.dataset.tema === 'oscuro';
  $('lateral').innerHTML = '<div class="marca"><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l4 4 10-10"></path></svg></i>Mis tareas</div>' +
    '<button type="button" class="buscador-btn" data-acc="paleta">' + svg('M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M20 20l-4.5-4.5', 15) + '<span>Buscar o ir a…</span><kbd>Ctrl K</kbd></button>' + items + proyHtml +
    '<div class="nav-pie"><button type="button" class="nav-item" data-acc="ajustes">' + svg(ICONOS.ajustes, 16) + '<span class="t">Ajustes y avisos</span></button>' +
    '<button type="button" class="nav-item" data-acc="tema">' + svg(osc ? ICONOS.sol : ICONOS.luna, 16) + '<span class="t">' + (osc ? 'Tema claro' : 'Tema oscuro') + '</span></button>' +
    '<button type="button" class="nav-item" data-acc="ayuda">' + svg(ICONOS.ayuda, 16) + '<span class="t">Ayuda y atajos</span></button></div>';
}

/* ---------- pintar ---------- */
function marcarSel() { document.querySelectorAll('.fila-t, .fila-l').forEach(e => e.classList.toggle('sel', !!S.detalle && e.dataset.id === S.detalle)); }
function pintar() {
  const a = document.activeElement, foco = a && a.id && $('main').contains(a) ? { id: a.id, v: a.value, s: a.selectionStart, e: a.selectionEnd } : null;
  const v = VISTAS[S.vista] || VISTAS.hoy;
  pintarLateral();
  $('vista-w').innerHTML = v.pintar();
  document.title = v.titulo + ' · Mis tareas';
  marcarSel();
  if (foco && $(foco.id)) { const e = $(foco.id); if (e.type !== 'checkbox' && foco.v !== undefined && e.value !== foco.v) e.value = foco.v; e.focus(); try { e.setSelectionRange(foco.s, foco.e); } catch (x) { /* no aplica */ } }
}
function ir(vista, o = {}) {
  S.vista = vista; localStorage.setItem('vista', vista); history.replaceState(null, '', '#' + vista);
  if (vista === 'tareas') S.v.tareas.proy = o.proy || '';
  cerrarMenu(); cerrarDetalle(); pintar(); $('main').scrollTop = 0;
}
function cerrarMenu() { document.body.classList.remove('menu-abierto'); if (!S.detalle && !DI.entrada) $('velo').hidden = true; }
function cerrarDetalle() { S.detalle = null; DI.entrada = null; $('detalle').hidden = true; $('velo').hidden = true; document.body.classList.remove('con-detalle'); marcarSel(); }
function abrirPanel(html, foco) {
  $('detalle').innerHTML = html; $('detalle').hidden = false; document.body.classList.add('con-detalle');
  $('velo').hidden = window.innerWidth >= 1200; if (foco && $(foco)) $(foco).focus(); $('detalle').scrollTop = 0; marcarSel();
}

/* ---------- ajustes y ayuda ---------- */
const DIAS_CFG = [['lun', 'Lunes'], ['mar', 'Martes'], ['mie', 'Miércoles'], ['jue', 'Jueves'], ['vie', 'Viernes'], ['sab', 'Sábado'], ['dom', 'Domingo']];
async function abrirAjustes() {
  let c; try { c = await api('GET', '/api/config'); } catch (e) { error('No se pudieron cargar los ajustes: ' + e.message); return; }
  const av = c.avisos, ch = (id, v, txt) => '<label class="check"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + txt + '</label>';
  $('ajustes').innerHTML = '<h2 id="ajTit">Ajustes y avisos de Windows</h2>' + ch('aActivados', c.activados, 'Avisos activados') +
    '<h3 style="font-size:14px;margin:14px 0 6px">Horario laboral</h3><div class="horario">' +
    DIAS_CFG.map(([k, n]) => { const h = c.horario[k]; return '<span>' + n + '</span><input type="checkbox" id="h-' + k + '" aria-label="Trabaja el ' + n + '"' + (h ? ' checked' : '') + '><input type="time" id="hi-' + k + '" aria-label="Inicio del ' + n + '" value="' + (h ? h[0] : '07:30') + '"><input type="time" id="hf-' + k + '" aria-label="Fin del ' + n + '" value="' + (h ? h[1] : '14:30') + '">'; }).join('') + '</div>' +
    '<h3 style="font-size:14px;margin:14px 0 2px">Qué avisar</h3>' +
    ch('aResumen', av.resumen, 'Resumen al empezar la jornada') + ch('aMedia', av.media_jornada, 'Lo que vence hoy, a media jornada') + ch('aCierre', av.cierre, 'Antes de terminar la jornada') + ch('aSemana', av.cierre_semana, 'Cierre de semana (viernes)') +
    ch('aRec', av.recordatorios, 'Recordatorios de cada tarea') + ch('aCambios', av.cambios_claude, 'Cuando Claude apunte o cambie tareas') +
    ch('aDCierre', av.diario_cierre, 'Diario: al cerrar la jornada, si hoy no hay entradas') + ch('aDLunes', av.diario_lunes, 'Diario: el lunes, preparar el resumen de la reunión') +
    '<div class="det-acc" style="margin-top:14px"><button type="button" class="btn primario" data-acc="guardar-ajustes">Guardar</button><button type="button" class="btn" data-acc="aviso-prueba">Enviar aviso de prueba</button><button type="button" class="btn" data-acc="cerrar-dialogo" data-d="ajustes">Cerrar</button></div>';
  $('ajustes').showModal();
}
ACC.ajustes = abrirAjustes;
ACC['guardar-ajustes'] = async () => {
  const c = await api('GET', '/api/config');
  c.activados = $('aActivados').checked; c.horario = {}; DIAS_CFG.forEach(([k]) => { c.horario[k] = $('h-' + k).checked ? [$('hi-' + k).value, $('hf-' + k).value] : null; });
  Object.assign(c.avisos, { resumen: $('aResumen').checked, media_jornada: $('aMedia').checked, cierre: $('aCierre').checked, cierre_semana: $('aSemana').checked, recordatorios: $('aRec').checked, cambios_claude: $('aCambios').checked, diario_cierre: $('aDCierre').checked, diario_lunes: $('aDLunes').checked });
  try { await api('PUT', '/api/config', c); $('ajustes').close(); aviso('Ajustes guardados'); }
  catch (e) { $('ajustes').close(); error('No se pudieron guardar los ajustes. Revisa que la hora de inicio sea anterior a la de fin.'); }
};
ACC['aviso-prueba'] = async () => { try { await api('POST', '/api/aviso-prueba', {}); aviso('Aviso de prueba enviado'); } catch (x) { aviso('No se pudo enviar el aviso de prueba'); } };
function abrirAyuda() {
  const fila = (k, t) => '<tr><td>' + k + '</td><td>' + t + '</td></tr>';
  $('ayuda').innerHTML = '<h2 id="ayudaTit">Ayuda y atajos</h2><table class="atajos">' +
    fila('<kbd>Ctrl</kbd> + <kbd>K</kbd>', 'Buscar o ir a cualquier sitio (empieza por <kbd>&gt;</kbd> para comandos)') + fila('<kbd>Q</kbd>', 'Captura rápida de una tarea, apunte de diario (<kbd>d:</kbd>) o nota (<kbd>n:</kbd>)') +
    fila('<kbd>N</kbd>', 'Nueva tarea, entrada o nota, según la vista') + fila('<kbd>G</kbd> luego <kbd>H</kbd> <kbd>T</kbd> <kbd>K</kbd> <kbd>C</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>N</kbd> <kbd>E</kbd>', 'Ir a Hoy, Tareas, Tablero, Calendario, Semana, Diario, Notas, Estadísticas') +
    fila('<kbd>F</kbd>', 'Empezar o parar un foco de 25 min en la tarea abierta') + fila('<kbd>[</kbd> <kbd>]</kbd>', 'Periodo anterior y siguiente (calendario, semana, diario)') +
    fila('<kbd>/</kbd>', 'Buscar') + fila('<kbd>Esc</kbd>', 'Cerrar el panel') + fila('<kbd>Ctrl</kbd> + <kbd>Enter</kbd>', 'Guardar en el panel') + fila('<kbd>?</kbd>', 'Esta ayuda') + '</table>' +
    '<p><b>Captura rápida:</b> «Revisar PR mañana 10:00 #web-gestion !alta cada semana». Entiende hoy, mañana, lunes…, 25/12, 10:00, #proyecto, !baja/media/alta/crítica y cada día/semana/mes.</p>' +
    '<p>Los avisos de Windows los envía el servidor local aunque esta ventana esté cerrada. Se configuran en «Ajustes y avisos».</p>' +
    '<p><b>Parar el servidor:</b> Administrador de tareas → proceso <code>python3</code> (o <code>wsl.exe</code>).</p>' +
    '<p><b>Quitar el arranque con Windows:</b> borra <code>Tareas-servidor.vbs</code> de la carpeta Inicio (Win+R → <code>shell:startup</code>).</p>' +
    '<div class="det-acc"><button type="button" class="btn primario" data-acc="cerrar-dialogo" data-d="ayuda">Entendido</button></div>';
  $('ayuda').showModal();
}
ACC.ayuda = abrirAyuda;
ACC['cerrar-dialogo'] = b => $(b.dataset.d).close();

/* ---------- acciones y eventos globales ---------- */
ACC.ir = b => ir(b.dataset.v);
ACC['ir-proy'] = b => ir('tareas', { proy: b.dataset.p });
ACC.menu = () => { document.body.classList.add('menu-abierto'); $('velo').hidden = false; };
ACC.tema = () => { const t = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro'; document.documentElement.dataset.tema = t; localStorage.setItem('tareas-tema', t); pintar(); };
ACC.cerrar = () => cerrarDetalle();
ACC.completar = b => completar(b.dataset.id);
ACC.reabrir = b => modificar(x => O.opEditar(x, b.dataset.id, { estado: 'pendiente' }));

document.addEventListener('click', e => {
  const b = e.target.closest('[data-acc]'); if (!b) return;
  const f = ACC[b.dataset.acc]; if (f) f(b, e);
});
document.addEventListener('input', e => { const b = e.target.closest('[data-in]'); if (b && IN[b.dataset.in]) IN[b.dataset.in](b, e); });
document.addEventListener('change', e => { const b = e.target.closest('[data-ch]'); if (b && CH[b.dataset.ch]) CH[b.dataset.ch](b, e); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-sub]'); if (f && SUB[f.dataset.sub]) { e.preventDefault(); SUB[f.dataset.sub](f, e); } });
$('velo').addEventListener('click', () => { cerrarDetalle(); cerrarMenu(); });
window.addEventListener('afterprint', () => document.body.classList.remove('imprimiendo'));

/* arrastrar y soltar (tablero y planificación) */
document.addEventListener('dragstart', e => { const d = e.target.closest('[data-drag]'); if (!d) return; e.dataTransfer.setData('text/plain', d.dataset.drag); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => d.classList.add('arrastrando'), 0); });
document.addEventListener('dragend', () => document.querySelectorAll('.arrastrando, .sobre').forEach(e => e.classList.remove('arrastrando', 'sobre')));
document.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (!z) return; e.preventDefault(); document.querySelectorAll('.sobre').forEach(x => x !== z && x.classList.remove('sobre')); z.classList.add('sobre'); });
document.addEventListener('drop', e => {
  const z = e.target.closest('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('sobre');
  const id = e.dataTransfer.getData('text/plain'); if (id && DROP[z.dataset.drop]) DROP[z.dataset.drop](id, z.dataset);
});

/* atajos de teclado */
let esperaG = 0;
document.addEventListener('keydown', e => {
  const dialogo = document.querySelector('dialog[open]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirPaleta(); return; }
  if (e.key === 'Escape') { if (!dialogo) { if (!$('detalle').hidden) cerrarDetalle(); cerrarMenu(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !$('detalle').hidden) { e.preventDefault(); DI.entrada ? guardarEntrada() : guardarDetalle(); return; }
  const campo = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (campo || e.ctrlKey || e.metaKey || e.altKey || dialogo) return;
  const k = e.key.toLowerCase();
  if (esperaG && Date.now() - esperaG < 1200) {
    esperaG = 0; const m = { h: 'hoy', t: 'tareas', k: 'kanban', c: 'calendario', s: 'semana', d: 'diario', n: 'notas', e: 'stats' }[k];
    if (m) { e.preventDefault(); ir(m); return; }
  }
  if (k === 'g') { esperaG = Date.now(); return; }
  if (k === 'q') { e.preventDefault(); abrirCaptura(); }
  else if (k === 'n') { e.preventDefault(); const v = VISTAS[S.vista]; v.nueva ? v.nueva() : abrirDetalle('nueva'); }
  else if (k === 'f') { e.preventDefault(); const f = FOCO.leer(); if (f) finalizarFoco(false); else { const id = S.detalle && S.detalle !== 'nueva' ? S.detalle : (abiertas().find(t => t.estado === 'en curso') || {}).id; id ? iniciarFoco(id, 'p25') : aviso('Abre una tarea para empezar un foco'); } }
  else if (e.key === '[' || e.key === ']') { const v = VISTAS[S.vista]; if (v.navegar) { e.preventDefault(); v.navegar(e.key === '[' ? -1 : 1); } }
  else if (e.key === '/') { e.preventDefault(); const q = document.querySelector('[data-buscar]'); q ? q.focus() : abrirPaleta(); }
  else if (e.key === '?') { e.preventDefault(); abrirAyuda(); }
});

/* ---------- arranque ---------- */
async function sondear() {
  if (S.ocupado) return;
  try { await leer(false); await leerDiario(false); await leerNotas(false); if (S.sinConexion) { S.sinConexion = false; error(''); } }
  catch (e) { S.sinConexion = true; error('Sin conexión con la lista. Se reintentará sola; si sigue así, vuelve a abrir «Tareas» desde el escritorio.'); }
}
function arrancar() {
  const [hv, hid] = location.hash.slice(1).split('/');
  if (VISTAS[hv]) S.vista = hv;
  if (!VISTAS[S.vista]) S.vista = 'hoy';
  pintar(); setInterval(sondear, 2500); window.addEventListener('focus', sondear);
  sondear().then(() => { if (/^T\d+$/.test(hid || '')) abrirDetalle(hid); });
}
