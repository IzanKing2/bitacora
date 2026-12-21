/* Vista «Hoy»: captura rápida, contadores, lo de hoy, próximos días y panel lateral. */
const HINT_CAPTURA = 'mañana · 10:00 · #proyecto · !alta';

function metaTarea(t) {
  const f = fechaTarea(t), p = O.progreso(t), m = ['<span>' + esc(t.id) + '</span>', '<span>' + esc(proyectoDe(t)) + '</span>'];
  if (f) m.push('<b class="' + f.clase + '">' + f.texto + '</b>');
  if (p.total) m.push('<span>Subtareas ' + p.hechas + '/' + p.total + '</span>');
  if (t.tiempo) m.push('<span>' + fmtMin(t.tiempo) + '</span>');
  if (t.repite) m.push('<span>Se repite ' + REPITE_TXT[t.repite] + '</span>');
  return m.join('');
}
function filaTareaGrande(t) {
  const hecha = t.estado === 'hecha';
  return '<div class="fila-t" data-id="' + t.id + '"><button type="button" class="circulo' + (hecha ? ' hecho' : '') + '" data-acc="' + (hecha ? 'reabrir' : 'completar') + '" data-id="' + t.id + '" aria-label="' + (hecha ? 'Reabrir ' : 'Completar ') + t.id + '">' + (hecha ? '✓' : '') + '</button>' +
    '<button type="button" class="cuerpo" data-acc="abrir" data-id="' + t.id + '"><div class="texto' + (hecha ? ' hecha-txt' : '') + '">' + fmt(t.desc) + '</div><div class="meta">' + metaTarea(t) + '</div></button>' + pillUrg(urgDe(t)) + pillEstado(t.estado) + '</div>';
}
function diasProximos(n) {
  const out = []; let f = O.sumarDias(hoy(), 1);
  while (out.length < n) { const d = DD.aFecha(f).getDay(); if (d !== 0 && d !== 6) out.push(f); f = O.sumarDias(f, 1); }
  return out;
}
function eventosDia(f) {
  const ab = abiertas(), corto = t => t.id + ' ' + recorta(sinMd(t.desc), 34), it = [];
  ab.filter(t => t.recordar && t.recordar.slice(0, 10) === f).sort((a, b) => a.recordar.localeCompare(b.recordar)).forEach(t => it.push(t.recordar.slice(11) + ' · ' + corto(t)));
  ab.filter(t => t.vence === f).forEach(t => it.push('Vence · ' + corto(t)));
  ab.filter(t => t.plan === f && t.vence !== f).forEach(t => it.push('Plan · ' + corto(t)));
  return it;
}

VISTAS.hoy = {
  titulo: 'Hoy',
  pintar() {
    const h = hoy(), ab = abiertas(), lista = paraHoy(), venc = ab.filter(t => t.vence && t.vence < h);
    const lunes = DD.lunesDe(h), hechas = S.tareas.filter(t => t.seccion === 'hechas' && t.hecha);
    const hSem = hechas.filter(t => t.hecha >= lunes).length, hAnt = hechas.filter(t => t.hecha >= O.sumarDias(lunes, -7) && t.hecha < lunes).length;
    const vencenN = lista.filter(t => t.vence && t.vence <= h).length, curso = ab.filter(t => t.estado === 'en curso'), tiempo = curso.reduce((s, t) => s + (t.tiempo || 0), 0);
    const kpis = [
      ['Vencidas', venc.length, venc.length ? 'desde el ' + dm(venc.map(t => t.vence).sort()[0]) : 'nada atrasado', 'rojo'],
      ['Para hoy', lista.length, vencenN + (vencenN === 1 ? ' vence' : ' vencen') + ' · ' + (lista.length - vencenN) + ' planificada' + (lista.length - vencenN === 1 ? '' : 's'), 'ambar'],
      ['En curso', curso.length, tiempo ? fmtMin(tiempo) + ' de foco acumulado' : 'sin tiempo registrado', 'azul'],
      ['Hechas esta semana', hSem, 'la semana pasada: ' + hAnt, 'verde'],
    ].map(([n, v, s, c]) => '<div class="tarjeta kpi"><div class="t"><i style="background:var(--k-' + c + ')"></i>' + n + '</div><div class="n">' + v + '</div><div class="s">' + s + '</div></div>').join('');
    const prox = diasProximos(5).map(f => '<div class="prox-dia"><div class="d">' + diaCorto(f) + '</div><div class="n">' + +f.slice(8, 10) + '</div>' + eventosDia(f).slice(0, 3).map(i => '<div class="i">' + esc(i) + '</div>').join('') + '</div>').join('');
    const recs = ab.filter(t => t.recordar && t.recordar.slice(0, 10) === h).sort((a, b) => a.recordar.localeCompare(b.recordar));
    const ahora = ahoraHM(), delDia = DI.entradas.filter(e => e.fecha === h).sort((a, b) => (a.hora || '').localeCompare(b.hora || '')).slice(-4);
    const tipos = Object.entries(DD.TIPOS).map(([k, v]) => '<option value="' + k + '"' + (k === DI.ultimoTipo ? ' selected' : '') + '>' + esc(TIPO_CORTO[k]) + '</option>').join('');
    const abiertasCB = ab.filter(t => t.estado === 'en curso' || t.estado === 'bloqueada').sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || num(a) - num(b));
    return '<div class="vista ancha">' + cab('Hoy', { sup: nombreDia(h) + ', ' + DD.dm(h) }) +
      '<form class="captura" data-sub="captura-hoy" autocomplete="off">' + svg('M12 5v14M5 12h14', 18, 'style="color:var(--link);flex:none"') + '<label for="captura" class="oculto-v">Captura rápida</label>' +
      '<input id="captura" type="text" data-in="captura-prev" placeholder="Revisar PR mañana 10:00 #web-gestion !alta   ·   d: para apuntar en el diario"><span class="prev" id="capturaPrev">' + HINT_CAPTURA + '</span><button type="submit" class="btn primario">Añadir</button></form>' +
      '<div class="kpis">' + kpis + '</div>' +
      '<div class="dos-col"><section class="col-princ"><div><div class="sec-t"><h2>Para hoy</h2><span>vence hoy, vencidas y planificadas para hoy</span></div>' +
      (lista.length ? lista.map(filaTareaGrande).join('') : '<p class="vacio">Nada para hoy. Pulsa Q para capturar algo o planifica la semana.</p>') + '</div>' +
      '<div><div class="sec-t"><h2>Próximos 7 días</h2></div><div class="prox">' + prox + '</div></div></section>' +
      '<aside class="col-lat"><div class="tarjeta"><h2>Recordatorios de hoy</h2>' +
      (recs.length ? recs.map(t => '<div class="lat-fila"><span class="h" style="color:' + (t.recordar.slice(11) <= ahora ? 'var(--faint)' : 'var(--indigo-t)') + '">' + t.recordar.slice(11) + '</span><button type="button" class="txt" data-acc="abrir" data-id="' + t.id + '">' + esc(t.id) + ' · ' + esc(sinMd(t.desc)) + '</button></div>').join('') : '<p class="nota-t">Sin recordatorios para hoy.</p>') + '</div>' +
      '<div class="tarjeta"><div class="sec-t" style="margin-bottom:8px"><h2 style="margin:0;flex:1">Diario de hoy</h2><button type="button" class="btn peq" style="border:0;color:var(--link)" data-acc="ir" data-v="diario">Ver semana</button></div>' +
      '<form class="mini-form" data-sub="diario-hoy"><label for="tipoD" class="oculto-v">Tipo</label><select id="tipoD" name="tipo">' + tipos + '</select><label for="textoD" class="oculto-v">Apuntar en el diario</label><input id="textoD" name="texto" type="text" placeholder="Apuntar…" autocomplete="off"></form>' +
      delDia.map(e => '<div class="ent-mini"><div class="c"><span class="pill t-' + e.tipo + '">' + TIPO_CORTO[e.tipo] + '</span>' + esc([e.hora, e.proyecto].filter(Boolean).join(' · ')) + '</div><div class="x">' + esc(e.texto) + '</div></div>').join('') + '</div>' +
      '<div class="tarjeta"><h2>En curso y bloqueadas</h2>' +
      (abiertasCB.length ? abiertasCB.map(t => { const p = O.progreso(t); return '<div class="lat-fila"><i class="punto" style="background:var(--k-' + (t.estado === 'en curso' ? 'azul' : 'rojo') + ')"></i><button type="button" class="txt" data-acc="abrir" data-id="' + t.id + '">' + esc(t.id) + ' · ' + esc(recorta(sinMd(t.desc), 48)) + '</button><span class="m">' + (p.total ? p.hechas + '/' + p.total : 'desde ' + dm(t.alta)) + '</span></div>'; }).join('') : '<p class="nota-t">Nada en curso ni bloqueado.</p>') + '</div></aside></div></div>';
  },
};
IN['captura-prev'] = el => { const r = parsearCap(el.value); $('capturaPrev').textContent = el.value.trim() ? (resumenCaptura(r) || 'Tarea') : HINT_CAPTURA; };
SUB['captura-hoy'] = async () => {
  const i = $('captura'); if (!i.value.trim()) return;
  if (await capturar(i.value)) { const n = $('captura'); if (n) { n.value = ''; $('capturaPrev').textContent = HINT_CAPTURA; n.focus(); } }
};
SUB['diario-hoy'] = async f => {
  const tipo = f.tipo.value, texto = f.texto.value.trim(); if (!texto) return;
  DI.ultimoTipo = tipo; localStorage.setItem('diario-tipo', tipo);
  if (await modificarDiario(t => DD.opAnadirEntrada(t, { fecha: hoy(), hora: ahoraHM(), tipo, proyecto: DI.ultimoProy, texto }))) { const i = $('textoD'); if (i) { i.value = ''; i.focus(); } }
};
