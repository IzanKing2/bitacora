/* Vista «Calendario»: el mes con vencimientos, tareas planificadas, recordatorios, tareas hechas y días con diario. */
function eventosCal(f) {
  const ev = [], corto = t => esc(t.id + ' ' + sinMd(t.desc));
  S.tareas.filter(t => t.seccion === 'abiertas' && t.recordar && t.recordar.slice(0, 10) === f).sort((a, b) => a.recordar.localeCompare(b.recordar)).forEach(t => ev.push(['rec', t, esc(t.recordar.slice(11)) + ' ' + corto(t)]));
  S.tareas.filter(t => t.seccion === 'abiertas' && t.vence === f).forEach(t => ev.push(['vence', t, corto(t)]));
  S.tareas.filter(t => t.seccion === 'abiertas' && t.plan === f && t.vence !== f).forEach(t => ev.push(['plan', t, corto(t)]));
  S.tareas.filter(t => t.seccion === 'hechas' && t.hecha === f).forEach(t => ev.push(['hecha', t, corto(t)]));
  return ev.sort((a, b) => ({ vence: 0, plan: 1, rec: 2, hecha: 3 }[a[0]] - { vence: 0, plan: 1, rec: 2, hecha: 3 }[b[0]]));
}
VISTAS.calendario = {
  titulo: 'Calendario',
  navegar(n) { S.v.calendario.mes = mesSumar(S.v.calendario.mes, n); pintar(); },
  pintar() {
    const mes = S.v.calendario.mes, [y, m] = mes.split('-').map(Number), primero = mes + '-01';
    const inicio = DD.lunesDe(primero), ultimo = O.sumarDias(mes + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'), 0);
    const semanas = Math.ceil((O.diffDias(inicio, ultimo) + 1) / 7), h = hoy(), conDiario = new Set(DI.entradas.map(e => e.fecha));
    const celdas = [];
    for (let i = 0; i < semanas * 7; i++) {
      const f = O.sumarDias(inicio, i), fuera = f.slice(0, 7) !== mes, finde = i % 7 >= 5, ev = eventosCal(f), marcas = typeof marcasDia === 'function' ? marcasDia(f) : [];
      celdas.push('<div class="cal-celda' + (fuera ? ' fuera' : '') + (finde ? ' finde' : '') + (f === h ? ' hoy' : '') + marcas.map(m => ' cal-' + m[0]).join('') + '" role="button" tabindex="0" data-acc="cal-dia" data-f="' + f + '" aria-label="' + +f.slice(8, 10) + ' de ' + MESES[+f.slice(5, 7) - 1] + (ev.length ? ', ' + ev.length + ' elementos' : '') + '">' +
        '<div class="cal-num"><span>' + +f.slice(8, 10) + '</span>' + (conDiario.has(f) ? '<span class="pt" title="Hay entradas en el diario"></span>' : '') + '</div>' + marcas.map(m => '<span class="cal-marca ' + m[0] + '">' + esc(m[1]) + '</span>').join('') +
        ev.slice(0, 3).map(([k, t, tx]) => '<button type="button" class="cal-ev ' + k + '" data-acc="abrir" data-id="' + t.id + '" title="' + esc(sinMd(t.desc)) + '">' + tx + '</button>').join('') + (ev.length > 3 ? '<span class="cal-mas">+' + (ev.length - 3) + ' más</span>' : '') + '</div>');
    }
    return '<div class="vista">' + cab(cap1(MESES[m - 1]) + ' ' + y, { acciones: '<button type="button" class="btn icono" data-acc="cal-nav" data-n="-1" aria-label="Mes anterior">' + svg('M15 6l-6 6 6 6', 16) + '</button><button type="button" class="btn" data-acc="cal-hoy">Hoy</button><button type="button" class="btn icono" data-acc="cal-nav" data-n="1" aria-label="Mes siguiente">' + svg('M9 6l6 6-6 6', 16) + '</button>' }) +
      '<div class="leyenda"><span><i class="vence"></i>Vence</span><span><i class="plan"></i>Planificada</span><span><i class="rec"></i>Recordatorio</span><span><i class="hecha"></i>Hecha</span><span><i class="pt"></i>Hay diario</span></div>' +
      '<div class="cal"><div class="cal-dias">' + ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => '<div>' + d + '</div>').join('') + '</div><div class="cal-grid">' + celdas.join('') + '</div></div></div>';
  },
};
function mesSumar(mes, n) { const [y, m] = mes.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
ACC['cal-nav'] = b => VISTAS.calendario.navegar(+b.dataset.n);
ACC['cal-hoy'] = () => { S.v.calendario.mes = hoy().slice(0, 7); pintar(); };
ACC['cal-dia'] = b => { DI.fecha = b.dataset.f; DI.vista = 'dia'; localStorage.setItem('diario-vista', 'dia'); ir('diario'); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.cal-celda')) { e.preventDefault(); ACC['cal-dia'](e.target); } });
