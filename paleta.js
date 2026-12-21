/* Paleta de comandos (Ctrl+K) y diálogo de captura rápida (Q). */
const PAL = { q: '', sel: 0, items: [] };
function comandos() {
  const f = FOCO.leer(), osc = document.documentElement.dataset.tema === 'oscuro';
  const enCurso = S.detalle && S.detalle !== 'nueva' ? S.tareas.find(t => t.id === S.detalle) : abiertas().find(t => t.estado === 'en curso');
  const ir_ = (k, n, tecla) => ({ k: tecla, t: 'Ir a ' + n, run: () => ir(k) });
  const l = [ir_('hoy', 'Hoy', 'G H'), ir_('tareas', 'Tareas', 'G T'), ir_('kanban', 'Tablero', 'G K'), ir_('calendario', 'Calendario', 'G C'), ir_('semana', 'Planificar semana', 'G S'), ir_('diario', 'Diario', 'G D'), ir_('notas', 'Notas de reuniones', 'G N'), ir_('stats', 'Estadísticas', 'G E'),
    { k: 'N', t: 'Nueva tarea', run: () => abrirDetalle('nueva') }, { k: 'Q', t: 'Captura rápida', run: () => abrirCaptura() },
    { k: '', t: 'Nueva entrada de diario', run: () => abrirEntrada('nueva', hoy()) }, { k: '', t: 'Nueva nota', run: () => nuevaNota() },
    { k: '', t: 'Resumen del lunes (diario)', run: () => { DI.vista = 'resumen'; DI.resumenLunes = null; ir('diario'); } },
    { k: '', t: 'Exportar el resumen del lunes a WhatsApp', run: () => { DI.vista = 'resumen'; DI.resumenLunes = null; ir('diario'); const r = resumenDe(DI.resumenLunes); copiar(DD.aWhatsApp(r.texto), 'Resumen copiado con el formato de WhatsApp'); } },
    { k: '', t: osc ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro', run: () => ACC.tema() }, { k: '', t: 'Ajustes y avisos', run: () => abrirAjustes() }, { k: '?', t: 'Ayuda y atajos', run: () => abrirAyuda() }];
  if (f) l.splice(8, 0, { k: 'F', t: 'Parar el foco y guardar el tiempo (' + f.id + ')', run: () => finalizarFoco(false) });
  else if (enCurso) l.splice(8, 0, { k: 'F', t: 'Empezar foco de 25 min en ' + enCurso.id, run: () => iniciarFoco(enCurso.id, 'p25') });
  return l;
}
function itemsPaleta(q) {
  const g = [], t = q.trim().toLowerCase();
  if (q.startsWith('+')) {
    const r = parsearCap(q.slice(1)); if (!r.desc) return [{ grupo: 'Crear', k: '+', t: 'Escribe la tarea tras el +   (d: diario · n: nota)', m: '', run: () => {} }];
    return [{ grupo: 'Crear', k: '+', t: (r.tipo === 'diario' ? 'Apuntar en el diario: ' : r.tipo === 'nota' ? 'Crear la nota: ' : 'Crear la tarea: ') + r.desc, m: resumenCaptura(r), run: () => capturar(q.slice(1)) }];
  }
  const soloCmd = q.startsWith('>'), tq = soloCmd ? q.slice(1).trim().toLowerCase() : t;
  if (!soloCmd) {
    const conc = t ? S.tareas.filter(x => x.seccion !== 'eliminadas' && (x.id.toLowerCase() === t || (x.id + ' ' + x.desc + ' ' + x.proyecto + ' ' + x.notas).toLowerCase().includes(t))).sort((a, b) => (a.seccion === 'hechas') - (b.seccion === 'hechas') || num(a) - num(b)) : paraHoy();
    conc.slice(0, 6).forEach(x => g.push({ grupo: t ? 'Tareas' : 'Para hoy', k: x.id, t: sinMd(x.desc), m: x.seccion === 'hechas' ? 'hecha' : x.estado + (x.vence ? ' · ' + dm(x.vence) : ''), run: () => { ir('tareas'); S.v.tareas.q = ''; abrirDetalle(x.id); } }));
    if (t.length >= 2) {
      DI.entradas.filter(e => (e.texto + ' ' + e.detalle + ' ' + e.proyecto).toLowerCase().includes(t)).slice(-3).reverse().forEach(e => g.push({ grupo: 'Diario y notas', k: dm(e.fecha), t: e.texto, m: 'diario', run: () => { DI.fecha = e.fecha; DI.vista = 'dia'; ir('diario'); abrirEntrada(e.id); } }));
      NT.notas.filter(n => (n.titulo + ' ' + n.cuerpo + ' ' + n.proyecto).toLowerCase().includes(t)).slice(-3).reverse().forEach(n => g.push({ grupo: 'Diario y notas', k: dm(n.fecha), t: n.titulo, m: 'nota', run: () => { NT.sel = n.id; NT.editando = false; ir('notas'); } }));
    }
  }
  comandos().filter(c => !tq || c.t.toLowerCase().includes(tq)).slice(0, soloCmd || tq ? 12 : 14).forEach(c => g.push(Object.assign({ grupo: 'Ir a y acciones', m: '' }, c)));
  return g;
}
function pintarPaleta() {
  PAL.items = itemsPaleta(PAL.q); PAL.sel = Math.min(PAL.sel, Math.max(0, PAL.items.length - 1));
  let ult = '', html = '';
  PAL.items.forEach((x, i) => { if (x.grupo !== ult) { html += '<div class="paleta-g">' + x.grupo + '</div>'; ult = x.grupo; } html += '<button type="button" class="paleta-i' + (i === PAL.sel ? ' sel' : '') + '" data-acc="pal-run" data-i="' + i + '"><span class="k">' + esc(x.k || '') + '</span><span class="t">' + esc(x.t) + '</span><span class="m">' + esc(x.m || '') + '</span></button>'; });
  $('paletaLista').innerHTML = html || '<p class="vacio">Nada coincide.</p>';
  const s = $('paletaLista').querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
}
function abrirPaleta() {
  if ($('paleta').open) return;
  PAL.q = ''; PAL.sel = 0;
  $('paleta').innerHTML = '<div class="paleta-in">' + svg('M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M20 20l-4.5-4.5', 18) + '<label for="paletaQ" class="oculto-v">Buscar o escribir un comando</label><input id="paletaQ" type="text" data-in="pal-q" placeholder="Buscar tareas, notas, diario… o ir a" autocomplete="off"><kbd>Esc</kbd></div><div class="paleta-lista" id="paletaLista"></div>' +
    '<div class="paleta-pie"><span>↑ ↓ moverse</span><span>Enter abrir</span><span>&gt; comandos</span><span>+ nueva tarea</span></div>';
  pintarPaleta(); $('paleta').showModal(); $('paletaQ').focus();
}
async function ejecutarPaleta(i) { const x = PAL.items[i]; if (!x) return; $('paleta').close(); await x.run(); }
IN['pal-q'] = el => { PAL.q = el.value; PAL.sel = 0; pintarPaleta(); };
ACC.paleta = abrirPaleta;
ACC['pal-run'] = b => ejecutarPaleta(+b.dataset.i);
$('paleta').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = PAL.items.length; if (n) { PAL.sel = (PAL.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; pintarPaleta(); } }
  else if (e.key === 'Enter') { e.preventDefault(); ejecutarPaleta(PAL.sel); }
});
$('paleta').addEventListener('click', e => { if (e.target === $('paleta')) $('paleta').close(); });

/* ---- captura rápida ---- */
function pintarCaptura() {
  const r = parsearCap($('capQ').value);
  $('capPrev').innerHTML = '<div class="t">' + (r.desc ? esc(r.desc) : '<span style="color:var(--faint);font-weight:400">Escribe la tarea…</span>') + '</div><div class="f">' + fichasCaptura(r).map(([t, c]) => '<span class="pill ' + c + '">' + esc(t) + '</span>').join('') + '</div>';
  $('capMas').hidden = r.tipo !== 'tarea';
}
function abrirCaptura(texto) {
  $('captura-d').innerHTML = '<form data-sub="cap-enviar" style="display:flex;flex-direction:column;gap:14px"><div style="display:flex;align-items:center"><h2 id="capTit" style="margin:0;flex:1">Captura rápida</h2><kbd>Q</kbd></div>' +
    '<label for="capQ" class="oculto-v">Escribe la tarea</label><input id="capQ" type="text" data-in="cap-q" autocomplete="off" placeholder="Revisar PR mañana 10:00 #web-gestion !alta cada semana" style="min-height:44px;border:1.5px solid var(--accent);box-shadow:0 0 0 3px var(--soft);font-size:14px">' +
    '<div><div style="font-size:12px;color:var(--muted);margin-bottom:6px">Se guardará así</div><div class="prev-card" id="capPrev"></div></div>' +
    '<div class="entiende"><b style="color:var(--ink2)">Entiende:</b> hoy, mañana, lunes…, 25/12, 10:00, #proyecto, !baja · !media · !alta · !crítica, cada día · cada semana · cada mes · laborables.<br>Empieza por <b style="color:var(--ink2)">d:</b> para apuntarlo en el diario, o por <b style="color:var(--ink2)">n:</b> para una nota.</div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn" id="capMas" data-acc="cap-mas">Más detalles</button><button type="submit" class="btn primario">Añadir  Enter</button></div></form>';
  if (texto) $('capQ').value = texto;
  pintarCaptura(); $('captura-d').showModal(); $('capQ').focus();
}
IN['cap-q'] = pintarCaptura;
SUB['cap-enviar'] = async () => { const v = $('capQ').value; if (!v.trim()) return; $('captura-d').close(); await capturar(v); };
ACC['cap-mas'] = () => { const r = parsearCap($('capQ').value); $('captura-d').close(); abrirDetalle('nueva', { desc: r.desc, proyecto: r.proyecto, vence: r.vence, recordar: r.recordar, repite: r.repite, urgencia: r.urgencia }); };
$('captura-d').addEventListener('click', e => { if (e.target === $('captura-d')) $('captura-d').close(); });
ACC.captura = () => abrirCaptura();
