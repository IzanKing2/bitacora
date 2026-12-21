/* Vista «Estadísticas»: tareas hechas, tiempo de foco y constancia del diario (gráficas HTML/CSS sin librerías). */
const minTxt = m => m ? Math.floor(m / 60) + ' h ' + (m % 60) + ' m' : '';
const decimal = n => String(Math.round(n * 10) / 10).replace('.', ',');
function datosStats() {
  const N = S.v.stats.semanas, h = hoy(), lunAct = DD.lunesDe(h), ini = O.sumarDias(lunAct, -7 * (N - 1));
  const hechas = S.tareas.filter(t => t.seccion === 'hechas' && t.hecha && t.hecha >= ini);
  const semanas = Array.from({ length: N }, (_, i) => { const l = O.sumarDias(ini, 7 * i), n = hechas.filter(t => t.hecha >= l && t.hecha <= O.sumarDias(l, 6)).length; return { l, n, parcial: i === N - 1 }; });
  const proy = {}; hechas.forEach(t => { proy[proyectoDe(t)] = (proy[proyectoDe(t)] || 0) + 1; });
  const proyectos = Object.entries(proy).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const log = focoLog(), foco = [0, 1, 2, 3, 4].map(i => { const f = O.sumarDias(lunAct, i); return { f, m: log[f] || 0 }; });
  const conDiario = new Set(DI.entradas.map(e => e.fecha)), entradasPorDia = {}; DI.entradas.forEach(e => { entradasPorDia[e.fecha] = (entradasPorDia[e.fecha] || 0) + 1; });
  const celdas = []; let laborables = 0, conEntradas = 0;
  semanas.forEach(s => { for (let j = 0; j < 5; j++) { const f = O.sumarDias(s.l, j), futuro = f > h, v = entradasPorDia[f] || 0; celdas.push({ f, v, futuro }); if (!futuro) { laborables++; if (conDiario.has(f)) conEntradas++; } } });
  const mes = h.slice(0, 7), mesAnt = mesSumar(mes, -1), delMes = S.tareas.filter(t => t.seccion === 'hechas' && t.hecha && t.hecha.slice(0, 7) === mes).length, delAnt = S.tareas.filter(t => t.seccion === 'hechas' && t.hecha && t.hecha.slice(0, 7) === mesAnt).length;
  const conVence = hechas.filter(t => t.vence), aTiempo = conVence.filter(t => t.hecha <= t.vence).length;
  const focoSem = foco.reduce((s, x) => s + x.m, 0), completas = semanas.slice(0, -1), media = completas.length ? completas.reduce((s, x) => s + x.n, 0) / completas.length : 0;
  return { N, semanas, proyectos, foco, focoSem, celdas, laborables, conEntradas, delMes, delAnt, mesAnt, aTiempo, conVence: conVence.length, media, nombreAnt: MESES[+mesAnt.slice(5) - 1] };
}
VISTAS.stats = {
  titulo: 'Estadísticas',
  pintar() {
    const d = datosStats(), c = S.v.stats, N = d.N;
    const kpis = [
      ['Hechas este mes', d.delMes, (d.delMes - d.delAnt >= 0 ? '+' : '') + (d.delMes - d.delAnt) + ' respecto a ' + d.nombreAnt],
      ['Tiempo de foco', d.focoSem ? minTxt(d.focoSem) : '0 min', 'esta semana'],
      ['Días con diario', d.conEntradas + ' de ' + d.laborables, 'últimas ' + N + ' semanas'],
      ['A tiempo', d.conVence ? Math.round(d.aTiempo / d.conVence * 100) + ' %' : '—', 'hechas antes de vencer'],
    ].map(([n, v, s]) => '<div class="tarjeta kpi"><div class="t">' + n + '</div><div class="n" style="font-size:28px">' + v + '</div><div class="s">' + s + '</div></div>').join('');
    const max = Math.max(5, Math.ceil(Math.max(...d.semanas.map(s => s.n)) / 5) * 5), cada = N > 12 ? 4 : 1;
    const barras = d.semanas.map(s => '<div class="barra' + (s.parcial ? ' parcial' : '') + '" title="Semana del ' + DD.dm(s.l) + ': ' + s.n + ' hechas' + (s.parcial ? ' (en curso)' : '') + '"><span class="e">' + (N <= 12 && s.n ? s.n : '') + '</span><div class="r" style="height:' + (s.n / max * 100) + '%"></div></div>').join('');
    const ejex = d.semanas.map((s, i) => '<span>' + (i % cada === 0 || i === N - 1 ? +s.l.slice(8) + ' ' + MES_CORTO(s.l) : '') + '</span>').join('');
    const maxP = Math.max(1, ...d.proyectos.map(p => p[1])), maxF = Math.max(60, ...d.foco.map(x => x.m));
    const proy = d.proyectos.length ? d.proyectos.map(([p, n]) => '<div class="h-proy" title="' + esc(p) + ': ' + n + ' tareas hechas"><div class="l"><span>' + esc(p) + '</span><span>' + n + '</span></div><div class="b"><i style="width:' + Math.round(n / maxP * 100) + '%"></i></div></div>').join('') : '<p class="nota-t">Aún no hay tareas hechas en este periodo.</p>';
    const foco = '<div class="barras peq">' + d.foco.map(x => '<div class="barra" title="' + diaCorto(x.f) + ': ' + x.m + ' minutos"><span class="e">' + minTxt(x.m) + '</span><div class="r" style="width:50%;height:' + (x.m / maxF * 80) + '%"></div></div>').join('') + '</div><div class="ejex">' + d.foco.map(x => '<span>' + diaCorto(x.f) + '</span>').join('') + '</div>';
    const niv = v => v >= 4 ? 'var(--h4)' : v === 3 ? 'var(--h3)' : v === 2 ? 'var(--h2)' : v === 1 ? 'var(--h1)' : 'var(--h0)';
    const heat = '<div class="heat" style="' + (N <= 8 ? 'grid-template-columns:repeat(' + N * 5 + ',minmax(0,1fr))' : 'grid-auto-flow:column;grid-template-rows:repeat(5,1fr);grid-template-columns:repeat(' + N + ',minmax(0,1fr))') + '">' +
      d.celdas.map(x => '<div title="' + fechaLarga(x.f) + ': ' + x.v + (x.v === 1 ? ' entrada' : ' entradas') + '" style="background:' + niv(x.v) + (x.futuro ? ';opacity:.35' : '') + '"></div>').join('') + '</div>' +
      '<div class="heat-leyenda"><span>0</span>' + [0, 1, 2, 3, 4].map(v => '<i style="background:' + niv(v) + '"></i>').join('') + '<span>4 o más</span></div>';
    const tabla = '<div class="graf-fila"><div class="graf tarjeta"><h2>Tareas hechas por semana</h2><table class="tabla"><tr><th>Semana del</th><th>Hechas</th></tr>' + d.semanas.map(s => '<tr><td>' + DD.dm(s.l) + (s.parcial ? ' (en curso)' : '') + '</td><td>' + s.n + '</td></tr>').join('') + '</table></div>' +
      '<div class="graf tarjeta"><h2>Por proyecto</h2><table class="tabla"><tr><th>Proyecto</th><th>Hechas</th></tr>' + d.proyectos.map(([p, n]) => '<tr><td>' + esc(p) + '</td><td>' + n + '</td></tr>').join('') + '</table><h2 style="margin-top:16px">Foco esta semana</h2><table class="tabla"><tr><th>Día</th><th>Minutos</th></tr>' + d.foco.map(x => '<tr><td>' + nombreDia(x.f) + '</td><td>' + x.m + '</td></tr>').join('') + '</table></div></div>';
    const graficas = '<div class="graf-fila"><section class="tarjeta graf g3"><h2>Tareas hechas por semana</h2><p class="s">Últimas ' + N + ' semanas · media ' + decimal(d.media) + '</p><div style="display:flex;gap:10px"><div class="eje-y"><span>' + max + '</span><span>' + Math.round(max / 2) + '</span><span>0</span></div><div style="flex:1;min-width:0"><div class="barras">' + barras + '</div><div class="ejex">' + ejex + '</div></div></div></section>' +
      '<section class="tarjeta graf g2"><h2>Hechas por proyecto</h2><p class="s">Últimas ' + N + ' semanas</p>' + proy + '<h2 style="margin-top:18px">Tiempo de foco</h2><p class="s" style="margin-bottom:10px">Esta semana, por día · se guarda en este navegador</p>' + foco + '</section></div>' +
      '<section class="tarjeta graf"><h2>Constancia del diario</h2><p class="s">Entradas por día laborable · más oscuro, más entradas</p>' + heat + '</section>';
    return '<div class="vista">' + cab('Estadísticas', { acciones: '<div class="seg" role="group" aria-label="Periodo">' + [[4, '4 semanas'], [8, '8 semanas'], [52, 'Año']].map(([n, t]) => '<button type="button" data-acc="st-per" data-n="' + n + '" aria-pressed="' + (N === n) + '">' + t + '</button>').join('') + '</div><button type="button" class="btn" data-acc="st-tabla">' + (c.tabla ? 'Ver gráficas' : 'Ver como tabla') + '</button>' }) +
      '<div class="kpis">' + kpis + '</div>' + (c.tabla ? tabla : graficas) + '</div>';
  },
};
const MES_CORTO = f => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+f.slice(5, 7) - 1];
ACC['st-per'] = b => { S.v.stats.semanas = +b.dataset.n; pintar(); };
ACC['st-tabla'] = () => { S.v.stats.tabla = !S.v.stats.tabla; pintar(); };
