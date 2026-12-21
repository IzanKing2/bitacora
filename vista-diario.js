/* Vista «Diario»: semana, día, resumen del lunes y búsqueda; panel de una entrada y exportación. */
const TIPO_CORTO = { hecho: 'Hecho', comentar: 'Para comentar', bloqueo: 'Bloqueo', idea: 'Idea', decision: 'Decisión' };
const porHora = (a, b) => (a.hora || '').localeCompare(b.hora || '');
const proyectosDiario = () => listaProyectos();

function chipsTareasDia(f) {
  const ab = abiertas(), l = [];
  ab.filter(t => t.vence === f).forEach(t => l.push(['Vence', t]));
  ab.filter(t => t.recordar && t.recordar.slice(0, 10) === f).forEach(t => l.push(['Recordatorio ' + t.recordar.slice(11), t]));
  S.tareas.filter(t => t.seccion === 'hechas' && t.hecha === f).forEach(t => l.push(['Hecha', t]));
  return l.length ? '<div class="chips-t">' + l.map(([e, t]) => '<button type="button" class="chip-t" data-acc="ir-tarea" data-id="' + t.id + '" title="Abrir la tarea">' + esc(e + ' · ' + t.id + ' ' + recorta(sinMd(t.desc), 48)) + '</button>').join('') + '</div>' : '';
}
function filaEntrada(e) {
  return '<button type="button" class="fila-d" data-acc="abrir-entrada" data-id="' + esc(e.id) + '"><span class="h">' + (e.hora || '—') + '</span><span class="m"><span class="c"><span class="pill t-' + e.tipo + '">' + TIPO_CORTO[e.tipo] + '</span>' + (e.proyecto ? esc(e.proyecto) : '') + '</span><span class="x">' + esc(e.texto) + '</span>' + (e.detalle ? '<span class="det">' + esc(e.detalle) + '</span>' : '') + '</span></button>';
}
function formRapido(f) {
  const tipos = Object.entries(TIPO_CORTO).map(([k, v]) => '<option value="' + k + '"' + (k === DI.ultimoTipo ? ' selected' : '') + '>' + v + '</option>').join('');
  return '<form class="qa" data-sub="d-rapido" data-fecha="' + f + '"><select name="tipo" aria-label="Tipo de entrada">' + tipos + '</select><input name="proyecto" list="lProyD" placeholder="Proyecto" aria-label="Proyecto" value="' + esc(DI.ultimoProy) + '">' +
    '<input class="qa-texto" name="texto" id="qa-' + f + '" required placeholder="Apuntar…" aria-label="Apuntar en ' + DD.diaSemana(f) + '" value="' + esc(DI.borradores[f] || '') + '" autocomplete="off"><button class="btn primario" type="submit" aria-label="Añadir entrada">+</button></form>';
}
function bloqueDia(f) {
  const es = DI.entradas.filter(e => e.fecha === f && (!DI.tipoF || e.tipo === DI.tipoF)).sort(porHora), esHoy = f === hoy(), activo = f === DI.fecha;
  return '<section class="d-dia' + (esHoy ? ' es-hoy' : '') + (activo ? ' activo' : '') + '" aria-label="' + nombreDia(f) + ' ' + DD.dm(f) + '"><div class="d-fecha"><b>' + +f.slice(8, 10) + '</b><span class="n">' + nombreDia(f) + '</span><small>' + MESES[+f.slice(5, 7) - 1] + (esHoy ? ' · hoy' : '') + '</small></div><div class="d-cuerpo">' +
    (activo ? formRapido(f) : '<div><button type="button" class="btn peq" data-acc="d-activo" data-f="' + f + '">+ Apuntar en este día</button></div>') +
    (es.length ? es.map(filaEntrada).join('') : '<p class="d-vacio">Sin entradas</p>') + chipsTareasDia(f) + '</div></section>';
}
const barraExport = ambito => '<button type="button" class="btn peq" data-acc="exp" data-fmt="copiar" data-ambito="' + ambito + '">Copiar para WhatsApp</button><button type="button" class="btn peq" data-acc="exp" data-fmt="pdf" data-ambito="' + ambito + '">PDF</button>';
const navBtn = (n, aria) => '<button type="button" class="btn icono" data-acc="d-nav" data-n="' + n + '" aria-label="' + aria + '">' + (n < 0 ? '‹' : '›') + '</button>';

function vistaSemana() {
  const lun = DD.lunesDe(DI.fecha), todos = DD.semana(DI.fecha), conAlgo = f => DI.entradas.some(e => e.fecha === f) || chipsTareasDia(f) !== '';
  const visibles = todos.filter((f, i) => i < 5 || DI.finde || conAlgo(f));
  const enSemana = DI.entradas.filter(e => e.fecha >= todos[0] && e.fecha <= todos[6]);
  const badges = Object.entries(TIPO_CORTO).map(([k, n]) => { const c = enSemana.filter(e => e.tipo === k).length; return c || DI.tipoF === k ? '<button type="button" class="pill t-' + k + '" data-acc="d-filtro" data-t="' + k + '" aria-pressed="' + (DI.tipoF === k) + '" title="Filtrar por este tipo">' + n + ' ' + c + '</button>' : ''; }).join('');
  return '<div class="d-nav">' + navBtn(-7, 'Semana anterior') + '<b>' + rangoCorto(lun, todos[6]) + '</b>' + navBtn(7, 'Semana siguiente') + '<button type="button" class="btn peq" data-acc="d-hoy">Hoy</button>' +
    '<label class="check" style="margin-left:6px"><input type="checkbox" id="dFinde" data-ch="d-finde"' + (DI.finde ? ' checked' : '') + '> Fin de semana</label><span class="badges">' + (badges ? 'Filtrar: ' + badges : '') + '</span></div><div class="d-semana">' + visibles.map(bloqueDia).join('') + '</div>';
}
function vistaDia() {
  return '<div class="d-nav">' + navBtn(-1, 'Día anterior') + '<b>' + nombreDia(DI.fecha) + ' ' + DD.dm(DI.fecha) + '</b>' + navBtn(1, 'Día siguiente') + '<button type="button" class="btn peq" data-acc="d-hoy">Hoy</button>' +
    '<label class="oculto-v" for="dFecha">Ir a la fecha</label><input type="date" id="dFecha" data-ch="d-fecha" value="' + DI.fecha + '" style="width:auto"></div><div class="d-semana">' + bloqueDia(DI.fecha) + '</div>';
}
function resumenDe(lunes) {
  const borrador = localStorage.getItem('diario-resumen-' + lunes);
  if (borrador !== null) return { texto: borrador, editado: true };
  return { texto: DD.generarResumen({ entradas: DI.entradas, tareas: S.tareas, desde: lunes, hasta: DD.sumarDias(lunes, 6) }), editado: false };
}
function vistaResumen() {
  const lunes = DI.resumenLunes || DD.sumarDias(DD.lunesDe(hoy()), -7); DI.resumenLunes = lunes;
  const r = resumenDe(lunes);
  return '<div class="d-nav">' + navBtn(-7, 'Semana anterior') + '<b>Resumen ' + rangoCorto(lunes, DD.sumarDias(lunes, 6)) + '</b>' + navBtn(7, 'Semana siguiente') + '<button type="button" class="btn peq" data-acc="d-hoy">Semana pasada</button></div>' +
    '<p class="nota-t" id="notaResumen"><span>' + (r.editado ? 'Has retocado este texto a mano; se conserva como borrador. ' : 'Se genera solo con el diario y la lista de tareas; puedes retocarlo antes de exportar. ') + '</span><button type="button" class="btn peq" data-acc="regenerar">Regenerar</button></p>' +
    '<label class="oculto-v" for="resumenTxt">Texto del resumen</label><textarea id="resumenTxt" class="resumen-txt" data-in="resumen">' + esc(r.texto) + '</textarea>';
}
function resultadosBuscar() {
  const q = DI.q.trim().toLowerCase();
  const l = DI.entradas.filter(e => (!DI.tipoF || e.tipo === DI.tipoF) && (!DI.proyF || e.proyecto === DI.proyF) && (!q || (e.texto + ' ' + e.detalle + ' ' + e.proyecto).toLowerCase().includes(q))).sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : porHora(a, b));
  if (!l.length) return '<p class="vacio">No hay entradas con ese filtro.</p>';
  return [...new Set(l.map(e => e.fecha))].map(f => '<div class="res-fecha">' + nombreDia(f) + ' ' + DD.dm(f) + ' de ' + f.slice(0, 4) + '</div><div class="lista-e">' + l.filter(e => e.fecha === f).map(filaEntrada).join('') + '</div>').join('');
}
function vistaBuscar() {
  const tipos = '<option value="">Todos los tipos</option>' + Object.entries(TIPO_CORTO).map(([k, v]) => '<option value="' + k + '"' + (DI.tipoF === k ? ' selected' : '') + '>' + v + '</option>').join('');
  const proy = '<option value="">Todos los proyectos</option>' + proyectosDiario().map(p => '<option' + (DI.proyF === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('');
  return '<div class="filtros"><label class="oculto-v" for="dQ">Texto</label><input type="search" id="dQ" data-buscar data-in="d-q" placeholder="Buscar texto…" value="' + esc(DI.q) + '"><select id="dTipoF" data-ch="d-tipof" aria-label="Tipo">' + tipos + '</select><select id="dProyF" data-ch="d-proyf" aria-label="Proyecto">' + proy + '</select></div><div id="dResultados">' + resultadosBuscar() + '</div>';
}
VISTAS.diario = {
  titulo: 'Diario',
  nueva: () => abrirEntrada('nueva', DI.vista === 'dia' ? DI.fecha : hoy()),
  navegar(n) { if (DI.vista === 'resumen') DI.resumenLunes = DD.sumarDias(DI.resumenLunes, 7 * n); else DI.fecha = DD.sumarDias(DI.fecha, DI.vista === 'dia' ? n : 7 * n); pintar(); },
  pintar() {
    const vistas = { semana: vistaSemana, dia: vistaDia, resumen: vistaResumen, buscar: vistaBuscar }, v = vistas[DI.vista] ? DI.vista : 'semana';
    const seg = '<div class="seg" role="group" aria-label="Vista del diario">' + [['semana', 'Semana'], ['dia', 'Día'], ['resumen', 'Resumen del lunes'], ['buscar', 'Buscar']].map(([k, n]) => '<button type="button" data-acc="d-vista" data-v="' + k + '" aria-pressed="' + (v === k) + '">' + n + '</button>').join('') + '</div>';
    return '<div class="vista">' + cab('Diario', { acciones: seg + '<span class="espaciador"></span>' + (v === 'buscar' ? '' : barraExport(v === 'semana' ? 'semana' : v === 'dia' ? 'dia' : 'resumen')) }) +
      '<datalist id="lProyD">' + proyectosDiario().map(p => '<option value="' + esc(p) + '">').join('') + '</datalist>' + vistas[v]() + '</div>';
  },
};
ACC['d-vista'] = b => { DI.vista = b.dataset.v; localStorage.setItem('diario-vista', DI.vista); pintar(); };
ACC['d-nav'] = b => { const n = +b.dataset.n; if (DI.vista === 'resumen') DI.resumenLunes = DD.sumarDias(DI.resumenLunes, n); else DI.fecha = DD.sumarDias(DI.fecha, n); pintar(); };
ACC['d-hoy'] = () => { DI.fecha = hoy(); DI.resumenLunes = null; pintar(); };
ACC['d-activo'] = b => { DI.fecha = b.dataset.f; pintar(); const i = $('qa-' + DI.fecha); if (i) i.focus(); };
ACC['d-filtro'] = b => { DI.tipoF = DI.tipoF === b.dataset.t ? '' : b.dataset.t; pintar(); };
ACC['ir-tarea'] = b => { ir('tareas'); abrirDetalle(b.dataset.id); };
ACC.regenerar = () => { localStorage.removeItem('diario-resumen-' + DI.resumenLunes); pintar(); aviso('Resumen regenerado'); };
ACC['abrir-entrada'] = b => abrirEntrada(b.dataset.id);
ACC['guardar-entrada'] = () => guardarEntrada();
ACC['eliminar-entrada'] = () => eliminarEntrada(DI.entrada);
CH['d-finde'] = el => { DI.finde = el.checked; pintar(); };
CH['d-fecha'] = el => { if (el.value) { DI.fecha = el.value; pintar(); } };
CH['d-tipof'] = el => { DI.tipoF = el.value; $('dResultados').innerHTML = resultadosBuscar(); };
CH['d-proyf'] = el => { DI.proyF = el.value; $('dResultados').innerHTML = resultadosBuscar(); };
IN['d-q'] = el => { DI.q = el.value; $('dResultados').innerHTML = resultadosBuscar(); };
IN.resumen = el => { localStorage.setItem('diario-resumen-' + DI.resumenLunes, el.value); const n = $('notaResumen'); if (n) n.firstChild.textContent = 'Has retocado este texto a mano; se conserva como borrador. '; };
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('qa-texto')) DI.borradores[e.target.closest('form').dataset.fecha] = e.target.value; });
SUB['d-rapido'] = async f => {
  const fecha = f.dataset.fecha, v = new FormData(f), e = { fecha, hora: fecha === hoy() ? ahoraHM() : '', tipo: v.get('tipo'), proyecto: v.get('proyecto'), texto: v.get('texto') };
  if (!String(e.texto).trim()) return;
  delete DI.borradores[fecha]; DI.ultimoTipo = e.tipo; DI.ultimoProy = e.proyecto || ''; localStorage.setItem('diario-tipo', e.tipo); localStorage.setItem('diario-proy', DI.ultimoProy);
  if (await modificarDiario(t => DD.opAnadirEntrada(t, e))) { const i = $('qa-' + fecha); if (i) { i.value = ''; i.focus(); } }
};

/* panel de una entrada */
function abrirEntrada(id, fecha) {
  const nueva = id === 'nueva', f0 = fecha || hoy();
  const e = nueva ? { fecha: f0, hora: f0 === hoy() ? ahoraHM() : '', tipo: DI.ultimoTipo, proyecto: DI.ultimoProy, texto: '', detalle: '' } : DI.entradas.find(x => x.id === id);
  if (!e) return;
  S.detalle = null; DI.entrada = id;
  abrirPanel('<div class="det-cab"><span style="flex:1">' + (nueva ? 'Nueva entrada' : 'Entrada del ' + esc(DD.dm(e.fecha))) + '</span><button type="button" class="btn icono" data-acc="cerrar" aria-label="Cerrar el panel">' + svg('M6 6l12 12M18 6L6 18', 16) + '</button></div>' +
    '<div class="campo"><label for="eTexto" class="oculto-v" id="detTitulo">Qué has hecho o quieres apuntar</label><textarea id="eTexto" class="det-titulo" required placeholder="Qué has hecho o quieres apuntar">' + esc(e.texto) + '</textarea></div>' +
    '<div class="det-grid"><div class="campo"><label for="eTipo">Tipo</label><select id="eTipo">' + Object.entries(DD.TIPOS).map(([k, v]) => '<option value="' + k + '"' + (k === e.tipo ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></div>' +
    '<div class="campo"><label for="eProy">Proyecto</label><input id="eProy" type="text" list="lProyD" value="' + esc(e.proyecto) + '" placeholder="Proyecto"></div>' +
    '<div class="campo"><label for="eFecha">Día</label><input id="eFecha" type="date" value="' + e.fecha + '"></div><div class="campo"><label for="eHora">Hora (opcional)</label><input id="eHora" type="time" value="' + e.hora + '"></div></div>' +
    '<div class="campo"><label for="eDet">Detalle (opcional)</label><textarea id="eDet" style="min-height:130px">' + esc(e.detalle) + '</textarea></div>' +
    '<div class="det-acc"><button type="button" class="btn primario" data-acc="guardar-entrada">' + (nueva ? 'Añadir' : 'Guardar') + '  Ctrl+Enter</button>' + (nueva ? '' : '<button type="button" class="btn peligro" data-acc="eliminar-entrada">Eliminar</button>') + '</div><datalist id="lProyD2"></datalist>', 'eTexto');
}
async function guardarEntrada() {
  const f = { fecha: $('eFecha').value, hora: $('eHora').value, tipo: $('eTipo').value, proyecto: $('eProy').value, texto: $('eTexto').value, detalle: $('eDet').value };
  if (!f.texto.trim()) { error('La entrada necesita un texto.'); $('eTexto').focus(); return; }
  if (!f.fecha) { error('Elige un día.'); return; }
  const id = DI.entrada;
  const ok = id === 'nueva' ? await modificarDiario(t => DD.opAnadirEntrada(t, f)) : await modificarDiario(t => DD.opEditarEntrada(t, id, f));
  if (ok) { DI.ultimoTipo = f.tipo; DI.ultimoProy = f.proyecto; localStorage.setItem('diario-tipo', f.tipo); localStorage.setItem('diario-proy', f.proyecto); cerrarDetalle(); aviso(id === 'nueva' ? 'Entrada añadida' : 'Cambios guardados'); }
}
async function eliminarEntrada(id) {
  const e = DI.entradas.find(x => x.id === id); if (!e) return;
  if (await modificarDiario(t => DD.opEliminarEntrada(t, id))) { cerrarDetalle(); aviso('Entrada eliminada', { texto: 'Deshacer', fn: () => modificarDiario(t => DD.opAnadirEntrada(t, e)) }); }
}

/* exportar */
function textoExport(ambito) {
  if (ambito === 'resumen') return $('resumenTxt').value;
  const lunes = DD.lunesDe(DI.fecha), desde = ambito === 'dia' ? DI.fecha : lunes, hasta = ambito === 'dia' ? DI.fecha : DD.sumarDias(lunes, 6);
  return DD.diarioAMarkdown({ entradas: DI.entradas, tareas: S.tareas, desde, hasta });
}
const copiar = (txt, ok) => navigator.clipboard.writeText(txt).then(() => aviso(ok), () => aviso('No se pudo copiar. Selecciona el texto y cópialo a mano.'));
ACC.exp = b => {
  const md = textoExport(b.dataset.ambito), fmtx = b.dataset.fmt;
  if (fmtx === 'copiar') return copiar(DD.aWhatsApp(md), 'Copiado con el formato de WhatsApp');
  if (fmtx === 'pdf') { $('impresion').innerHTML = DD.mdAHtml(md); document.body.classList.add('imprimiendo'); setTimeout(() => window.print(), 80); }
};
