/* Vista «Planificar semana»: reparte las tareas abiertas por día (campo «plan»). */
const lunesSemana = () => S.v.semana.lunes || DD.lunesDe(hoy());
function tarjetaS(t) {
  return '<article class="sem-t" draggable="true" data-drag="' + t.id + '"><div class="c"><span>' + esc(t.id) + '</span><span class="p">' + esc(proyectoDe(t)) + '</span>' +
    (t.vence && !t.plan ? '<b class="' + (fechaTarea(t) || {}).clase + '">' + (dias(t.vence) < 0 ? 'vencida ' : 'vence ') + dm(t.vence) + '</b>' : '') + '</div>' +
    '<button type="button" class="x" data-acc="abrir" data-id="' + t.id + '" style="background:none;border:0;padding:0;text-align:left;width:100%;display:block">' + fmt(t.desc) + '</button></article>';
}
VISTAS.semana = {
  titulo: 'Planificar semana',
  navegar(n) { S.v.semana.lunes = O.sumarDias(lunesSemana(), 7 * n); pintar(); },
  pintar() {
    const l = lunesSemana(), dom = O.sumarDias(l, 6), h = hoy(), ab = abiertas();
    const rango = rangoCorto(l, dom);
    const sin = ab.filter(t => !t.plan).sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999') || num(a) - num(b));
    const dias7 = [0, 1, 2, 3, 4, 5, 6].map(i => O.sumarDias(l, i)).filter((f, i) => i < 5 || ab.some(t => t.plan === f));
    const cols = dias7.map(f => {
      const ts = ab.filter(t => t.plan === f), evs = [];
      ab.filter(t => t.recordar && t.recordar.slice(0, 10) === f).sort((a, b) => a.recordar.localeCompare(b.recordar)).forEach(t => evs.push(t.recordar.slice(11) + ' · Recordatorio ' + t.id));
      ab.filter(t => t.vence === f && t.plan !== f).forEach(t => evs.push('Vence · ' + t.id + ' ' + recorta(sinMd(t.desc), 30)));
      const n = ts.length, finde = DD.aFecha(f).getDay() % 6 === 0;
      return '<section class="sem-col' + (f === h ? ' es-hoy' : '') + '" aria-label="' + nombreDia(f) + '" data-drop="plan" data-f="' + f + '"><div class="sem-col-h"><span class="d">' + diaCorto(f) + '</span><span class="n">' + +f.slice(8) + '</span><span class="c">' + (n ? n + (n === 1 ? ' tarea' : ' tareas') : finde ? 'Fin de semana' : 'Libre') + '</span></div>' +
        '<div class="barra-p" style="margin:0"><i style="width:' + Math.min(100, n * 25) + '%;' + (n >= 4 ? 'background:var(--k-ambar)' : '') + '"></i></div>' +
        evs.slice(0, 3).map(e => '<div class="sem-ev">' + esc(e) + '</div>').join('') + ts.map(tarjetaS).join('') + '<div class="suelta">Suelta aquí</div></section>';
    }).join('');
    const hechasAnt = S.tareas.filter(t => t.seccion === 'hechas' && t.hecha >= O.sumarDias(l, -7) && t.hecha < l).length, bloq = ab.filter(t => t.estado === 'bloqueada');
    return '<div class="vista">' + cab('Planificar la semana', { sub: rango + ' · arrastra cada tarea al día en que piensas hacerla', acciones: '<button type="button" class="btn" data-acc="sem-nav" data-n="-1">‹ Anterior</button><button type="button" class="btn" data-acc="sem-hoy">Esta semana</button><button type="button" class="btn" data-acc="sem-nav" data-n="1">Siguiente ›</button>' }) +
      '<div class="sem"><aside class="sem-sin" aria-label="Sin planificar" data-drop="plan" data-f=""><div style="display:flex;align-items:center"><h2>Sin planificar</h2><span class="n">' + sin.length + '</span></div><p class="nota">Abiertas sin día asignado. Primero las que vencen antes.</p>' +
      (sin.length ? sin.map(tarjetaS).join('') : '<p class="nota-t">Todo está planificado.</p>') +
      '<div class="pie">' + (bloq.length ? '<b style="color:var(--bloq-ink)">' + bloq.length + (bloq.length === 1 ? ' bloqueada' : ' bloqueadas') + '</b> · ' + bloq.map(t => t.id).join(', ') + ' <br>' : '') + '<b style="color:var(--ink2)">Hechas la semana pasada:</b> ' + hechasAnt + '</div></aside>' +
      '<div class="sem-dias-w"><div class="sem-dias" style="--cols:' + dias7.length + '">' + cols + '</div></div></div></div>';
  },
};
ACC['sem-nav'] = b => VISTAS.semana.navegar(+b.dataset.n);
ACC['sem-hoy'] = () => { S.v.semana.lunes = ''; pintar(); };
DROP.plan = (id, d) => { const t = S.tareas.find(x => x.id === id); if (!t || (t.plan || '') === d.f) return; modificar(x => O.opEditar(x, id, { plan: d.f })).then(ok => ok && aviso(id + (d.f ? ' planificada para el ' + fechaLarga(d.f) : ' sin planificar'))); };
