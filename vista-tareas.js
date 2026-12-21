/* Vista «Tareas» (lista agrupada por proyecto) y panel de detalle de una tarea. */
function tareasVisibles() {
  const c = S.v.tareas, q = c.q.trim().toLowerCase();
  let l = S.tareas.filter(t => t.seccion === (c.ambito === 'hechas' ? 'hechas' : c.ambito === 'papelera' ? 'eliminadas' : 'abiertas'));
  if (c.proy) l = l.filter(t => proyectoDe(t) === c.proy);
  if (c.ambito === 'abiertas') {
    if (c.estados.size) l = l.filter(t => c.estados.has(t.estado));
    if (c.urgAlta) l = l.filter(t => URG_ORD[urgDe(t)] >= 3);
  }
  if (q) l = l.filter(t => (t.desc + ' ' + t.notas + ' ' + t.id + ' ' + proyectoDe(t)).toLowerCase().includes(q));
  const porVence = (a, b) => (a.vence || a.plan || '9999').localeCompare(b.vence || b.plan || '9999');
  const cmp = {
    defecto: (a, b) => (c.ambito === 'hechas' ? (b.hecha || '').localeCompare(a.hecha || '') : 0) || (c.ambito === 'abiertas' ? porVence(a, b) || ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] : 0) || num(a) - num(b),
    urgencia: (a, b) => URG_ORD[urgDe(b)] - URG_ORD[urgDe(a)] || porVence(a, b) || num(a) - num(b),
    id: (a, b) => num(a) - num(b), estado: (a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || num(a) - num(b),
  }[c.orden];
  return l.sort(cmp);
}
function filaLista(t) {
  const papelera = t.seccion === 'eliminadas', hecha = t.estado === 'hecha', f = fechaTarea(t), p = O.progreso(t);
  const sub = p.total ? p.hechas + '/' + p.total : t.repite ? 'Cada ' + { diaria: 'día', laborables: 'laborable', semanal: 'semana', mensual: 'mes' }[t.repite] : '';
  const circ = papelera ? '<button type="button" class="circulo peq" data-acc="restaurar" data-id="' + t.id + '" aria-label="Restaurar ' + t.id + '" title="Restaurar" style="color:var(--muted)">↺</button>'
    : '<button type="button" class="circulo peq' + (hecha ? ' hecho' : '') + '" data-acc="' + (hecha ? 'reabrir' : 'completar') + '" data-id="' + t.id + '" aria-label="' + (hecha ? 'Reabrir ' : 'Completar ') + t.id + '">' + (hecha ? '✓' : '') + '</button>';
  return '<div class="fila-l" data-id="' + t.id + '">' + circ + '<span class="id">' + esc(t.id) + '</span><button type="button" class="cuerpo' + (hecha ? ' hecha-txt' : '') + '" data-acc="abrir" data-id="' + t.id + '">' + fmt(t.desc) + '</button>' +
    '<span class="sub">' + sub + '</span>' + (f ? '<span class="fecha ' + f.clase + '">' + (f.texto.replace('Vencida el ', 'Vencida ').replace('Vence el ', '').replace('Vence hoy', 'Hoy').replace('Planificada hoy', 'Plan hoy').replace('Hecha el ', '')) + '</span>' : '') +
    (papelera ? '<button type="button" class="btn peq peligro" data-acc="borrar-def" data-id="' + t.id + '">Borrar</button>' : pillEstado(t.estado)) + '</div>';
}
VISTAS.tareas = {
  titulo: 'Tareas',
  nueva: () => abrirDetalle('nueva'),
  pintar() {
    const c = S.v.tareas, l = tareasVisibles(), abierto = c.ambito === 'abiertas';
    const chip = (a, n, on) => '<button type="button" class="chip-f" data-acc="' + a + '" aria-pressed="' + on + '">' + n + '</button>';
    const chips = abierto ? chip('chip-todas', 'Todas', !c.estados.size && !c.urgAlta) + ['pendiente', 'en curso', 'bloqueada'].map(e => '<button type="button" class="chip-f" data-acc="chip-estado" data-e="' + e + '" aria-pressed="' + c.estados.has(e) + '">' + cap1(e) + '</button>').join('') + chip('chip-urg', 'Urgencia alta', c.urgAlta) : '';
    const seg = '<div class="seg" role="group" aria-label="Qué ver">' + [['abiertas', 'Abiertas'], ['hechas', 'Hechas (' + S.tareas.filter(t => t.seccion === 'hechas').length + ')'], ['papelera', 'Papelera (' + S.tareas.filter(t => t.seccion === 'eliminadas').length + ')']].map(([k, n]) => '<button type="button" data-acc="ambito" data-a="' + k + '" aria-pressed="' + (c.ambito === k) + '">' + n + '</button>').join('') + '</div>';
    const grupos = [...new Set(l.map(proyectoDe))];
    const cuerpo = l.length ? grupos.map(p => { const ts = l.filter(t => proyectoDe(t) === p); return '<h2 class="grupo-h">' + esc(p) + ' · ' + ts.length + '</h2>' + ts.map(filaLista).join(''); }).join('')
      : '<p class="vacio">' + (c.q ? 'No hay tareas con esa búsqueda.' : c.ambito === 'papelera' ? 'La papelera está vacía.' : c.ambito === 'hechas' ? 'Todavía no hay tareas hechas.' : 'No hay tareas. Pulsa «Nueva tarea» o la tecla N.') + '</p>';
    return '<div class="vista">' + cab(c.proy || 'Tareas', { acciones: '<label for="q" class="oculto-v">Buscar tarea</label><input id="q" class="buscar" type="search" data-buscar data-in="tareas-q" placeholder="Buscar…  /" autocomplete="off" value="' + esc(c.q) + '"><button type="button" class="btn primario" data-acc="nueva">Nueva tarea  N</button>' }) +
      '<div class="chips">' + chips + '<span class="espaciador"></span>' + seg +
      (abierto ? '<label class="orden" for="orden">Ordenar</label><select id="orden" data-ch="orden" style="width:auto;min-height:32px;font-size:12px">' + [['defecto', 'Vencimiento'], ['urgencia', 'Urgencia'], ['estado', 'Estado'], ['id', 'Número']].map(([k, n]) => '<option value="' + k + '"' + (c.orden === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' : '') + '</div>' +
      (c.ambito === 'papelera' && l.length ? '<div><button type="button" class="btn peligro peq" data-acc="vaciar">Vaciar papelera</button></div>' : '') + cuerpo + '</div>';
  },
};
IN['tareas-q'] = el => { S.v.tareas.q = el.value; pintar(); };
CH.orden = el => { S.v.tareas.orden = el.value; pintar(); };
ACC.nueva = () => abrirDetalle('nueva');
ACC.ambito = b => { S.v.tareas.ambito = b.dataset.a; pintar(); };
ACC['chip-todas'] = () => { S.v.tareas.estados.clear(); S.v.tareas.urgAlta = false; pintar(); };
ACC['chip-estado'] = b => { const s = S.v.tareas.estados; s.has(b.dataset.e) ? s.delete(b.dataset.e) : s.add(b.dataset.e); pintar(); };
ACC['chip-urg'] = () => { S.v.tareas.urgAlta = !S.v.tareas.urgAlta; pintar(); };
ACC.restaurar = async b => { if (await modificar(x => O.opRestaurar(x, b.dataset.id))) aviso(b.dataset.id + ' restaurada'); };
ACC['borrar-def'] = b => { if (confirm('¿Borrar ' + b.dataset.id + ' definitivamente? No se podrá recuperar.')) modificar(x => O.opBorrarDefinitivo(x, b.dataset.id)); };
ACC.vaciar = () => { if (confirm('¿Vaciar la papelera? Se borrarán definitivamente todas sus tareas.')) modificar(x => O.opVaciarPapelera(x)); };
ACC.abrir = b => abrirDetalle(b.dataset.id);

/* ---------- panel de detalle ---------- */
function htmlBloqueFoco(t) {
  const f = FOCO.leer(), icono = svg('M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-8M12 9v4l2.5 2M10 2h4', 20);
  const dedic = t.tiempo ? 'Llevas ' + fmtMin(t.tiempo) + ' en esta tarea' : 'Sin tiempo registrado todavía';
  if (f && f.id === t.id) return icono + '<div class="x"><b>Foco: <span class="foco-t">' + relojFoco(f) + '</span>' + (f.modo === 'p25' ? ' de 25:00' : '') + '</b><small>' + dedic + '</small></div>' +
    (f.desde ? '<button type="button" class="btn peq" data-acc="foco-pausa">Pausar</button>' : '<button type="button" class="btn peq" data-acc="foco-reanudar">Reanudar</button>') + '<button type="button" class="btn peq" data-acc="foco-fin">Terminar</button>';
  return icono + '<div class="x"><b>Temporizador de foco</b><small>' + dedic + '</small></div><button type="button" class="btn peq" data-acc="foco-ini" data-id="' + t.id + '" data-modo="p25">Foco 25 min</button><button type="button" class="btn peq" data-acc="foco-ini" data-id="' + t.id + '" data-modo="cron">Cronómetro</button>';
}
function actualizarBloqueFoco() {
  const e = $('focoBloque'), t = S.detalle && S.detalle !== 'nueva' && S.tareas.find(x => x.id === S.detalle);
  if (e && t) e.innerHTML = htmlBloqueFoco(t);
}
function htmlSubs(subs) {
  const p = subs.filter(s => s.hecha).length;
  return '<div class="subs-cab"><h3>Subtareas</h3><span>' + (subs.length ? p + ' de ' + subs.length : 'Ninguna') + '</span></div>' + (subs.length ? '<div class="barra-p"><i style="width:' + Math.round(p / subs.length * 100) + '%"></i></div>' : '') +
    subs.map((s, i) => '<div class="sub-fila' + (s.hecha ? ' hecha' : '') + '"><input type="checkbox" data-ch="sub-chk" aria-label="Subtarea hecha"' + (s.hecha ? ' checked' : '') + '><input type="text" class="sub-txt" value="' + esc(s.texto) + '" aria-label="Subtarea ' + (i + 1) + '"><button type="button" class="quitar" data-acc="sub-quitar" data-i="' + i + '" aria-label="Quitar la subtarea">×</button></div>').join('') +
    '<label for="nuevaSub" class="oculto-v">Nueva subtarea</label><input id="nuevaSub" class="nueva-sub" type="text" placeholder="+ Añadir subtarea" autocomplete="off">';
}
const leerSubs = () => [...document.querySelectorAll('#subs .sub-fila')].map(r => ({ hecha: r.querySelector('input[type=checkbox]').checked, texto: r.querySelector('.sub-txt').value }));
const pintarSubs = subs => { $('subs').innerHTML = htmlSubs(subs); };
CH['sub-chk'] = () => pintarSubs(leerSubs());
ACC['sub-quitar'] = b => { const s = leerSubs(); s.splice(+b.dataset.i, 1); pintarSubs(s); };
document.addEventListener('keydown', e => {
  if (e.target.id === 'nuevaSub' && e.key === 'Enter') { e.preventDefault(); const v = e.target.value.trim(); if (!v) return; const s = leerSubs(); s.push({ hecha: false, texto: v }); pintarSubs(s); $('nuevaSub').focus(); }
});

function abrirDetalle(id, pre) {
  const nueva = id === 'nueva';
  const t = nueva ? Object.assign({ id: '', estado: 'pendiente', etiqueta: '', vence: '', recordar: '', plan: '', repite: '', tiempo: 0, desc: '', notas: '', proyecto: S.vista === 'tareas' && S.v.tareas.proy ? S.v.tareas.proy : '', seccion: 'abiertas' }, pre || {}) : S.tareas.find(x => x.id === id);
  if (!t) return;
  DI.entrada = null; S.detalle = id;
  const proyectos = listaProyectos(), papelera = t.seccion === 'eliminadas', et = O.etiquetas(t.etiqueta), urg = pre && pre.urgencia ? pre.urgencia : et.urgencia, sep = O.separarNotas(t.notas);
  const campo = (et2, h, ancho) => '<div class="campo' + (ancho ? ' ancho' : '') + '">' + h + '</div>';
  const sel = (idc, label, opts, val) => campo('', '<label for="' + idc + '">' + label + '</label><select id="' + idc + '">' + opts.map(([k, n]) => '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>');
  const html = '<div class="det-cab"><span style="flex:1">' + (nueva ? 'Nueva tarea' : esc(t.id) + (t.proyecto ? ' · ' + esc(t.proyecto) : '') + (papelera ? ' · en la papelera' : '')) + '</span><button type="button" class="btn icono" data-acc="cerrar" aria-label="Cerrar el panel">' + svg('M6 6l12 12M18 6L6 18', 16) + '</button></div>' +
    (nueva ? '<details class="ticket"><summary>¿Viene de un ticket? Pégalo aquí</summary><label class="oculto-v" for="fTicket">Texto del ticket</label><textarea id="fTicket" placeholder="Pega el correo del ticket (ID, Título, Descripción, Fecha límite, Nivel de urgencia, Tablero)"></textarea><button type="button" class="btn peq" data-acc="ticket">Rellenar desde el ticket</button></details>' : '') +
    '<div class="campo"><label for="fDesc" class="oculto-v" id="detTitulo">Tarea</label><textarea id="fDesc" class="det-titulo" required placeholder="¿Qué hay que hacer?">' + esc(t.desc) + '</textarea></div>' +
    '<div class="det-grid">' + sel('fEstado', 'Estado', ['pendiente', 'en curso', 'bloqueada', 'hecha'].map(e => [e, cap1(e)]), t.estado) +
    sel('fUrg', 'Urgencia', [['', 'Sin urgencia'], ...O.URGENCIAS.map(u => [u, cap1(u)])], urg) +
    campo('', '<label for="fVence">Fecha límite</label><input id="fVence" type="date" value="' + esc(t.vence) + '">') + campo('', '<label for="fPlan">Planificada para</label><input id="fPlan" type="date" value="' + esc(t.plan) + '">') +
    campo('', '<label for="fRec">Recordatorio (aviso en Windows)</label><input id="fRec" type="datetime-local" value="' + esc(t.recordar.replace(' ', 'T')) + '">') +
    sel('fRepite', 'Se repite', [['', 'No se repite'], ['diaria', 'Cada día'], ['laborables', 'Cada día laborable'], ['semanal', 'Cada semana'], ['mensual', 'Cada mes']], t.repite) +
    campo('', '<label for="fProyecto">Proyecto</label><input id="fProyecto" type="text" list="lProyectos" value="' + esc(t.proyecto) + '" placeholder="Proyecto"><datalist id="lProyectos">' + proyectos.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist>') +
    campo('', '<span class="et">&nbsp;</span><label class="check"><input id="fObl" type="checkbox"' + (et.noObl ? ' checked' : '') + '> No obligatoria</label>') + '</div>' +
    (nueva || papelera ? '' : '<div class="foco-bloque" id="focoBloque">' + htmlBloqueFoco(t) + '</div>') +
    '<div id="subs">' + htmlSubs(sep.subs) + '</div>' +
    '<div class="campo"><label for="fNotas" class="oculto-v">Notas</label><div class="subs-cab"><h3>Notas</h3></div><textarea id="fNotas" style="min-height:96px">' + esc(sep.texto) + '</textarea>' +
    '<div style="margin-top:6px"><label class="btn peq" for="fImg" style="cursor:pointer">📎 Añadir imagen</label><input id="fImg" type="file" accept="image/*" multiple hidden> <span style="font-size:12px;color:var(--muted)">o pega una captura con Ctrl+V dentro de las notas</span></div><div id="fMiniaturas"></div></div>' +
    '<div class="det-acc"><button type="button" class="btn primario" data-acc="guardar">' + (nueva ? 'Añadir' : 'Guardar') + '  Ctrl+Enter</button>' +
    (nueva || papelera ? '' : t.estado === 'hecha' ? '<button type="button" class="btn" data-acc="reabrir-det">Reabrir</button>' : '<button type="button" class="btn" data-acc="completar-det">Completar</button>') +
    (nueva ? '' : papelera ? '<button type="button" class="btn" data-acc="restaurar-det">Restaurar</button>' : '<button type="button" class="btn peligro" data-acc="eliminar-det">Eliminar</button>') + '</div>';
  abrirPanel(html, 'fDesc'); miniaturas();
}
ACC.guardar = () => guardarDetalle();
ACC['completar-det'] = () => { const i = S.detalle; cerrarDetalle(); completar(i); };
ACC['reabrir-det'] = () => { const i = S.detalle; cerrarDetalle(); modificar(x => O.opEditar(x, i, { estado: 'pendiente' })); };
ACC['eliminar-det'] = () => eliminar(S.detalle);
ACC['restaurar-det'] = () => { const i = S.detalle; cerrarDetalle(); modificar(x => O.opRestaurar(x, i)); };

function leerForm() {
  return { desc: $('fDesc').value, proyecto: $('fProyecto').value, estado: $('fEstado').value, vence: $('fVence').value, plan: $('fPlan').value, recordar: $('fRec').value.replace('T', ' '), repite: $('fRepite').value,
    noObl: $('fObl').checked, urgencia: $('fUrg').value, notas: O.unirNotas($('fNotas').value, leerSubs()) };
}
async function guardarDetalle() {
  const f = leerForm();
  if (!f.desc.trim()) { error('La tarea necesita una descripción.'); $('fDesc').focus(); return; }
  const id = S.detalle, previo = id !== 'nueva' ? S.tareas.find(t => t.id === id) : null;
  let ok;
  if (id === 'nueva') ok = await modificar(t => O.opAnadir(t, f));
  else ok = await modificar(t => {
    const { estado, ...c } = f;
    if (estado === 'hecha' && previo && previo.estado !== 'hecha') return O.opCompletar(O.opEditar(t, id, c), id);
    return O.opEditar(t, id, Object.assign(c, { estado }));
  });
  if (ok) { cerrarDetalle(); aviso(id === 'nueva' ? 'Tarea añadida' : 'Cambios guardados'); }
}
function rellenarDesdeTicket() {
  const k = O.parsearTicket($('fTicket').value);
  if (!k.ticket && !k.titulo && !k.descripcion) { error('No reconozco el ticket. Debe tener líneas como «ID:», «Título:» y «Descripción:».'); return; }
  error('');
  const titulo = k.titulo || (k.descripcion || '').slice(0, 80);
  $('fDesc').value = '**' + titulo + '**' + (k.ticket || k.tablero ? ' (' + [k.ticket ? 'ticket ' + k.ticket : '', k.tablero ? 'tablero ' + k.tablero : ''].filter(Boolean).join(', ') + ')' : '') + (k.titulo && k.descripcion ? ': ' + k.descripcion : '');
  if (k.vence) $('fVence').value = k.vence;
  if (k.urgencia) $('fUrg').value = k.urgencia;
  $('fNotas').value = 'Origen: ' + (k.ticket ? 'ticket ' + k.ticket : 'ticket') + (k.tablero ? ', tablero ' + k.tablero : '') + (k.vence ? ', fecha límite ' + k.vence.split('-').reverse().join('/') : '') + '.';
  aviso('Ticket cargado: revisa y pulsa Añadir');
}
ACC.ticket = rellenarDesdeTicket;

/* imágenes en las notas: se guardan en «imagenes» y se citan como «[imagen: imagenes/archivo.png]» */
function miniaturas() {
  const caja = $('fMiniaturas'), n = $('fNotas'); if (!caja || !n) return;
  caja.innerHTML = [...n.value.matchAll(/\[imagen: (imagenes\/[\w.-]+)\]/g)].map(m => '<a href="/' + esc(m[1]) + '" target="_blank" rel="noopener"><img src="/' + esc(m[1]) + '" alt=""></a>').join('');
}
async function subirImagenes(archivos) {
  const n = $('fNotas');
  for (const f of archivos) {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) { error('Solo se admiten imágenes PNG, JPG, GIF o WebP.'); continue; }
    if (f.size > 10 * 1024 * 1024) { error('La imagen supera los 10 MB.'); continue; }
    try {
      const r = await fetch('/api/imagen', { method: 'POST', headers: { 'Content-Type': f.type }, body: f });
      if (!r.ok) throw new Error();
      const { ruta } = await r.json();
      n.value = (n.value.trim() ? n.value.replace(/\s+$/, '') + '\n' : '') + '[imagen: ' + ruta + ']'; error('');
    } catch (e) { error('No se pudo subir la imagen.'); }
  }
  miniaturas();
}
document.addEventListener('change', e => { if (e.target.id === 'fImg') { subirImagenes([...e.target.files]); e.target.value = ''; } });
document.addEventListener('paste', e => {
  if (!e.target || e.target.id !== 'fNotas') return;
  const imgs = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => f.type.startsWith('image/'));
  if (imgs.length) { e.preventDefault(); subirImagenes(imgs); }
});
document.addEventListener('input', e => { if (e.target.id === 'fNotas') miniaturas(); });
