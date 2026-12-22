/* Vista «Vacaciones»: periodos, festivos, saldo de días y puentes. Datos en vacaciones.json.
   Se registra sola (menú, atajo de calendario y sondeo): si el servidor aún no la sirve, el resto de la página no cambia. */
const VA = { version: '', datos: { diasAnuales: {}, periodos: [], festivos: [] }, anio: 0, form: { id: '', inicio: '', fin: '', estado: 'borrador', nota: '' } };
const VA_ESTADOS = { borrador: 'Borrador (sin pedir)', pendiente: 'Pendiente de validar', validada: 'Validada', rechazada: 'Rechazada' };
const vaSuma = (f, n) => O.sumarDias(f, n);
const vaFinde = f => [0, 6].includes(new Date(f + 'T12:00:00').getDay());
const vaFestivo = f => VA.datos.festivos.find(x => x.fecha === f);
const vaActivos = salvo => VA.datos.periodos.filter(p => p.estado !== 'rechazada' && p.id !== salvo);
const vaPeriodo = (f, salvo) => vaActivos(salvo).find(p => p.inicio <= f && f <= p.fin);
const vaLaborable = f => !vaFinde(f) && !vaFestivo(f);
function vaRango(a, b) { const r = []; for (let f = a; f <= b && r.length < 400; f = vaSuma(f, 1)) r.push(f); return r; }
const vaDias = (a, b) => vaRango(a, b).filter(vaLaborable).length;
/* Días seguidos sin trabajar que rodean un periodo (findes, festivos y otros periodos) */
function vaDescanso(a, b, salvo) {
  const libre = f => !vaLaborable(f) || !!vaPeriodo(f, salvo);
  let i = a, j = b;
  while (libre(vaSuma(i, -1))) i = vaSuma(i, -1);
  while (libre(vaSuma(j, 1))) j = vaSuma(j, 1);
  return { desde: i, hasta: j, dias: vaRango(i, j).length };
}
/* Huecos de 1 o 2 laborables entre días libres en los que hay algún festivo o vacaciones */
function vaPuentes(anio) {
  const libre = f => !vaLaborable(f) || !!vaPeriodo(f), especial = f => !!vaFestivo(f) || !!vaPeriodo(f), res = [];
  for (let f = anio + '-01-01'; f <= anio + '-12-31'; f = vaSuma(f, 1)) {
    if (libre(f) || !libre(vaSuma(f, -1))) continue;
    const hueco = [f];
    if (!libre(vaSuma(f, 1))) hueco.push(vaSuma(f, 1));
    const fin = hueco[hueco.length - 1];
    if (!libre(vaSuma(fin, 1))) continue;
    const d = vaDescanso(f, fin);
    if (vaRango(d.desde, d.hasta).some(especial)) res.push({ inicio: f, fin, pide: hueco.length, total: d.dias, desde: d.desde, hasta: d.hasta });
  }
  return res;
}
const vaTexto = (a, b) => a === b ? fechaLarga(a) : fechaLarga(a) + ' – ' + fechaLarga(b);
const vaPl = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

/* Marcas de un día para el calendario del mes */
function marcasDia(f) {
  const res = [], fe = vaFestivo(f), p = vaPeriodo(f);
  if (fe) res.push(['festivo', fe.nombre]);
  if (p && vaLaborable(f)) res.push(['vac-' + p.estado, p.estado === 'validada' ? 'Vacaciones' : p.estado === 'borrador' ? 'Vacaciones (borrador)' : 'Vacaciones (pendiente)']);
  return res;
}

function vaMes(anio, m) {
  const primero = anio + '-' + String(m).padStart(2, '0') + '-01', inicio = DD.lunesDe(primero), n = new Date(anio, m, 0).getDate(), fuera = O.diffDias(inicio, primero);
  let c = '<span></span>'.repeat(fuera);
  for (let d = 1; d <= n; d++) {
    const f = primero.slice(0, 8) + String(d).padStart(2, '0'), fe = vaFestivo(f), p = vaPeriodo(f), sel = VA.form.inicio && f >= VA.form.inicio && f <= (VA.form.fin || VA.form.inicio);
    const clases = ['va-d', vaFinde(f) ? 'finde' : '', p ? 'v-' + p.estado : '', fe ? 'festivo' : '', sel ? 'sel' : '', f === hoy() ? 'hoy' : ''].filter(Boolean).join(' ');
    const titulo = [fechaLarga(f), fe ? fe.nombre : '', p ? 'Vacaciones: ' + VA_ESTADOS[p.estado] : ''].filter(Boolean).join(' · ');
    c += '<button type="button" class="' + clases + '" data-acc="va-dia" data-f="' + f + '" title="' + esc(titulo) + '" aria-label="' + esc(titulo) + '">' + d + '</button>';
  }
  return '<section class="va-mes"><h3>' + cap1(MESES[m - 1]) + '</h3><div class="va-grid">' + ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => '<b>' + x + '</b>').join('') + c + '</div></section>';
}
function vaPrevia() {
  const f = VA.form; if (!f.inicio) return '<p class="nota-t">Pulsa un día del calendario y luego otro para marcar el periodo, o escribe las fechas.</p>';
  const fin = f.fin || f.inicio;
  if (fin < f.inicio) return '<p class="va-mal">El fin es anterior al inicio.</p>';
  const d = vaDias(f.inicio, fin), t = vaDescanso(f.inicio, fin, f.id), solapa = vaActivos(f.id).filter(p => p.inicio <= fin && p.fin >= f.inicio);
  return '<p><b>' + vaPl(d, 'día laborable', 'días laborables') + '</b> · descansas <b>' + vaPl(t.dias, 'día seguido', 'días seguidos') + '</b> (' + esc(vaTexto(t.desde, t.hasta)) + ')</p>' +
    (d ? '' : '<p class="va-mal">No hay ningún día laborable en ese periodo.</p>') +
    solapa.map(p => '<p class="va-mal">Se solapa con ' + esc(vaTexto(p.inicio, p.fin)) + '.</p>').join('');
}
VISTAS.vacaciones = {
  titulo: 'Vacaciones',
  navegar(n) { VA.anio += n; pintar(); },
  nueva() { vaLimpiar(); pintar(); $('vaIni').focus(); },
  pintar() {
    if (!VA.version) return '<div class="vista">' + cab('Vacaciones') + '<p class="nota-t">Cargando…</p></div>';
    if (!VA.anio) { const prox = VA.datos.periodos.filter(p => p.fin >= hoy()).map(p => p.inicio).sort()[0]; VA.anio = +(prox || hoy()).slice(0, 4); }
    const a = VA.anio, lista = VA.datos.periodos.filter(p => p.inicio.startsWith(a + '-')).sort((x, y) => x.inicio.localeCompare(y.inicio));
    const suma = e => lista.filter(p => p.estado === e).reduce((s, p) => s + vaDias(p.inicio, p.fin), 0);
    const total = VA.datos.diasAnuales[a], usados = suma('validada') + suma('pendiente') + suma('borrador');
    const caja = (n, t, cl = '') => '<div class="va-kpi ' + cl + '"><b>' + n + '</b><span>' + t + '</span></div>';
    const form = VA.form, puentes = vaPuentes(a).filter(p => p.fin >= hoy()), sinDatos = !VA.datos.festivos.some(f => f.fecha.startsWith(a + '-'));
    return '<div class="vista">' + cab('Vacaciones ' + a, { sub: 'Días laborables sin contar fines de semana ni festivos', acciones:
        '<button type="button" class="btn icono" data-acc="va-anio" data-n="-1" aria-label="Año anterior">' + svg('M15 6l-6 6 6 6', 16) + '</button><button type="button" class="btn icono" data-acc="va-anio" data-n="1" aria-label="Año siguiente">' + svg('M9 6l6 6-6 6', 16) + '</button>' }) +
      (sinDatos ? '<p class="va-mal">No hay festivos cargados para ' + a + ': el cálculo solo descuenta fines de semana.</p>' : '') +
      '<div class="va-kpis"><label class="va-kpi"><input type="number" min="0" max="60" id="vaTotal" data-ch="va-total" value="' + (total ?? '') + '" placeholder="?"><span>Días que te tocan</span></label>' +
      caja(suma('validada'), 'Validados', 'ok') + caja(suma('pendiente'), 'Pendientes', 'pend') + caja(suma('borrador'), 'En borrador') +
      caja(total == null ? '—' : total - usados, total == null ? 'Pon tus días para ver el saldo' : 'Te quedan', total != null && total - usados < 0 ? 'mal' : '') + '</div>' +
      '<div class="leyenda"><span><i class="va-l festivo"></i>Festivo</span><span><i class="va-l v-validada"></i>Validada</span><span><i class="va-l v-pendiente"></i>Pendiente</span><span><i class="va-l v-borrador"></i>Borrador</span></div>' +
      '<div class="va-anual">' + Array.from({ length: 12 }, (_, i) => vaMes(a, i + 1)).join('') + '</div>' +
      '<div class="va-cols"><section class="tarjeta"><h2>' + (form.id ? 'Editar periodo' : 'Nuevo periodo') + '</h2><form data-sub="va-guardar" class="va-form">' +
        '<div class="campo"><label for="vaIni">Desde</label><input type="date" id="vaIni" data-in="va-campo" data-c="inicio" value="' + form.inicio + '" required></div>' +
        '<div class="campo"><label for="vaFin">Hasta</label><input type="date" id="vaFin" data-in="va-campo" data-c="fin" value="' + form.fin + '"></div>' +
        '<div class="campo"><label for="vaEst">Estado</label><select id="vaEst" data-in="va-campo" data-c="estado">' + Object.entries(VA_ESTADOS).map(([k, n]) => '<option value="' + k + '"' + (form.estado === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div>' +
        '<div class="campo"><label for="vaNota">Nota</label><input type="text" id="vaNota" data-in="va-campo" data-c="nota" value="' + esc(form.nota) + '"></div>' +
        '<div id="vaPrevia" class="va-previa">' + vaPrevia() + '</div>' +
        '<div class="det-acc"><button type="submit" class="btn primario">Guardar</button><button type="button" class="btn" data-acc="va-limpiar">Limpiar</button></div></form></section>' +
      '<section class="tarjeta"><h2>Puentes posibles</h2>' + (puentes.length ? puentes.map(p => '<div class="va-fila"><div><b>Pide ' + esc(vaTexto(p.inicio, p.fin)) + '</b><span>' + vaPl(p.pide, 'día', 'días') + ' → ' + p.total + ' seguidos (' + esc(vaTexto(p.desde, p.hasta)) + ')</span></div><button type="button" class="btn peq" data-acc="va-puente" data-i="' + p.inicio + '" data-f="' + p.fin + '">Preparar</button></div>').join('') : '<p class="nota-t">No quedan huecos de 1 o 2 días.</p>') + '</section></div>' +
      '<section class="tarjeta"><h2>Mis periodos</h2>' + (lista.length ? lista.map(p => { const t = vaDescanso(p.inicio, p.fin, p.id); return '<div class="va-fila' + (p.estado === 'rechazada' ? ' rechazada' : '') + '"><i class="va-l v-' + p.estado + '"></i><div><b>' + esc(vaTexto(p.inicio, p.fin)) + '</b><span>' + vaPl(vaDias(p.inicio, p.fin), 'día laborable', 'días laborables') + ' · ' + t.dias + ' seguidos' + (p.nota ? ' · ' + esc(p.nota) : '') + '</span></div>' +
        '<select data-ch="va-estado" data-id="' + p.id + '" aria-label="Estado">' + Object.entries(VA_ESTADOS).map(([k, n]) => '<option value="' + k + '"' + (p.estado === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
        '<button type="button" class="btn peq" data-acc="va-editar" data-id="' + p.id + '">Editar</button><button type="button" class="btn peq peligro" data-acc="va-borrar" data-id="' + p.id + '">Borrar</button></div>'; }).join('') : '<p class="nota-t">Sin periodos este año.</p>') +
      '<p class="nota-t">Esto es solo tu planificación: no modifica ninguna solicitud oficial ni otros calendarios.</p></section></div>';
  },
};

async function leerVac(forzar) {
  const d = await api('GET', '/api/vacaciones');
  if (!forzar && d.version === VA.version) return;
  VA.version = d.version;
  if (d.texto) VA.datos = Object.assign({ diasAnuales: {}, periodos: [], festivos: [] }, JSON.parse(d.texto));
  pintar();
}
LECT['/api/vacaciones'] = leerVac;
const modificarVac = fn => guardarOp('/api/vacaciones', t => { const d = Object.assign({ diasAnuales: {}, periodos: [], festivos: [], borrados: [] }, t ? JSON.parse(t) : {}); fn(d); return JSON.stringify(d, null, 2) + '\n'; });
function vaLimpiar() { VA.form = { id: '', inicio: '', fin: '', estado: 'borrador', nota: '' }; }

IN['va-campo'] = el => { VA.form[el.dataset.c] = el.value; $('vaPrevia').innerHTML = vaPrevia(); };
CH['va-total'] = el => modificarVac(d => { if (el.value === '') delete d.diasAnuales[VA.anio]; else d.diasAnuales[VA.anio] = +el.value; });
CH['va-estado'] = el => modificarVac(d => { const p = d.periodos.find(x => x.id === el.dataset.id); if (p) p.estado = el.value; });
ACC['va-anio'] = b => VISTAS.vacaciones.navegar(+b.dataset.n);
ACC['va-limpiar'] = () => { vaLimpiar(); pintar(); };
ACC['va-dia'] = b => {          // 1er clic: inicio · 2º: fin · sobre un periodo guardado: editarlo
  const f = b.dataset.f, x = VA.form;
  if (x.inicio && !x.fin && f >= x.inicio) x.fin = f;
  else if (!x.id && vaPeriodo(f)) VA.form = Object.assign({ nota: '' }, vaPeriodo(f));
  else { x.inicio = f; x.fin = ''; }
  pintar();
};
ACC['va-puente'] = b => { VA.form = { id: '', inicio: b.dataset.i, fin: b.dataset.f, estado: 'borrador', nota: 'Puente' }; pintar(); $('vaIni').scrollIntoView({ block: 'center' }); };
ACC['va-editar'] = b => { VA.form = Object.assign({ nota: '' }, VA.datos.periodos.find(p => p.id === b.dataset.id)); pintar(); $('vaIni').scrollIntoView({ block: 'center' }); };
ACC['va-borrar'] = async b => {
  const p = VA.datos.periodos.find(x => x.id === b.dataset.id); if (!p) return;
  if (await modificarVac(d => { d.periodos = d.periodos.filter(x => x.id !== p.id); if (p.gcal) d.borrados.push(p.gcal); })) {
    if (VA.form.id === p.id) vaLimpiar();
    aviso('Periodo borrado', { texto: 'Deshacer', fn: () => modificarVac(d => { d.periodos.push(p); d.borrados = d.borrados.filter(x => x !== p.gcal); }) });
  }
};
SUB['va-guardar'] = async () => {
  const x = VA.form, fin = x.fin || x.inicio;
  if (!x.inicio || fin < x.inicio) { aviso('Revisa las fechas'); return; }
  if (vaActivos(x.id).some(p => p.inicio <= fin && p.fin >= x.inicio) && x.estado !== 'rechazada') { aviso('Se solapa con otro periodo'); return; }
  const id = x.id || 'v' + Date.now().toString(36);
  if (await modificarVac(d => { const previo = d.periodos.find(p => p.id === id) || {}; d.periodos = d.periodos.filter(p => p.id !== id); d.periodos.push(Object.assign(previo, { id, inicio: x.inicio, fin, estado: x.estado, nota: x.nota.trim() })); })) {
    VA.anio = +x.inicio.slice(0, 4); vaLimpiar(); pintar(); aviso('Vacaciones guardadas');
  }
};

ICONOS.vacaciones = 'M12 12v9M4 12a8 8 0 0 1 16 0zM8 21h8';
NAV.splice(NAV.findIndex(n => n[0] === 'calendario') + 1, 0, ['vacaciones', 'Vacaciones']);
const vaSondear = () => S.ocupado || leerVac(false).catch(() => {});
setInterval(vaSondear, 2500); setTimeout(vaSondear, 0);
