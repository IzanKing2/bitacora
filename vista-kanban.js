/* Vista «Tablero»: una columna por estado; arrastrar una tarjeta cambia su estado. */
const COLS_K = [['pendiente', 'Pendiente', 'ambar'], ['en curso', 'En curso', 'azul'], ['bloqueada', 'Bloqueada', 'rojo'], ['hecha', 'Hecha', 'verde']];
function tarjetaK(t) {
  const f = fechaTarea(t), p = O.progreso(t), u = urgDe(t);
  return '<article class="tarjeta-k" draggable="true" data-drag="' + t.id + '" data-id="' + t.id + '"><div class="c"><b>' + esc(t.id) + '</b><i style="background:' + colorProy(proyectoDe(t)) + '"></i><span class="p">' + esc(proyectoDe(t)) + '</span>' +
    (u && t.estado !== 'hecha' ? '<span class="pill u-' + (u === 'crítica' ? 'critica' : u) + '">' + cap1(u) + '</span>' : '') + '</div>' +
    '<button type="button" class="x" data-acc="abrir" data-id="' + t.id + '" style="background:none;border:0;padding:0;text-align:left;width:100%;display:block">' + fmt(t.desc) + '</button>' +
    '<div class="p2">' + (f ? '<b class="' + f.clase + '">' + f.texto.replace('Vencida el ', 'Vencida ').replace('Vence el ', 'Vence ').replace('Hecha el ', 'Hecha ') + '</b>' : '<span>Sin fecha</span>') + '<span class="e"></span><span>' + (p.total ? p.hechas + '/' + p.total : t.repite ? 'Se repite' : '') + '</span></div></article>';
}
VISTAS.kanban = {
  titulo: 'Tablero',
  nueva: () => abrirDetalle('nueva'),
  pintar() {
    const c = S.v.kanban, filtro = t => !c.proy || proyectoDe(t) === c.proy;
    const abiertasF = abiertas().filter(filtro), hechasF = S.tareas.filter(t => t.seccion === 'hechas' && filtro(t)).sort((a, b) => (b.hecha || '').localeCompare(a.hecha || '') || num(b) - num(a));
    const cols = COLS_K.map(([e, n, color]) => {
      let l = e === 'hecha' ? hechasF.slice(0, 8) : abiertasF.filter(t => t.estado === e).sort((a, b) => (a.vence || a.plan || '9999').localeCompare(b.vence || b.plan || '9999') || num(a) - num(b));
      const total = e === 'hecha' ? hechasF.length : l.length;
      return '<section class="col-k" aria-label="' + n + '" data-drop="kanban" data-e="' + e + '"><div class="col-k-h"><i style="background:var(--k-' + color + ')"></i><h2>' + n + '</h2><span>' + total + '</span></div>' + l.map(tarjetaK).join('') +
        (e === 'hecha' && total > l.length ? '<p class="nota-t" style="text-align:center">y ' + (total - l.length) + ' más en Tareas → Hechas</p>' : '') +
        (e === 'hecha' ? '' : '<button type="button" class="anadir-k" data-acc="k-nueva" data-e="' + e + '">+ Añadir</button>') + '</section>';
    }).join('');
    const proys = ['', ...listaProyectos()];
    return '<div class="vista">' + cab('Tablero', { acciones: '<label for="proyK" style="font-size:13px;color:var(--muted)">Proyecto</label><select id="proyK" data-ch="k-proy" style="width:auto"><option value="">Todos</option>' + proys.slice(1).map(p => '<option' + (c.proy === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select><button type="button" class="btn primario" data-acc="nueva">Nueva tarea  N</button>' }) +
      '<p class="nota-t">Arrastra una tarjeta a otra columna para cambiar su estado.</p><div class="tablero-w"><div class="tablero">' + cols + '</div></div></div>';
  },
};
CH['k-proy'] = el => { S.v.kanban.proy = el.value; pintar(); };
ACC['k-nueva'] = b => abrirDetalle('nueva', { estado: b.dataset.e, proyecto: S.v.kanban.proy });
DROP.kanban = (id, d) => { const t = S.tareas.find(x => x.id === id); if (!t || t.estado === d.e) return; d.e === 'pendiente' && t.estado === 'hecha' ? modificar(x => O.opEditar(x, id, { estado: 'pendiente' })) : cambiarEstado(id, d.e); };
