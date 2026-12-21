/* Operaciones puras sobre diario.md y generación del resumen semanal.
   Las usa la página (/diario-ops.js) y las pruebas con Node. Cada operación recibe el texto actual y devuelve el nuevo.
   Un cambio nulo devuelve el texto idéntico. */
(function (raiz) {
  'use strict';

  const TIPOS = { hecho: 'Hecho', comentar: 'Para comentar', bloqueo: 'Bloqueo o problema', idea: 'Idea o propuesta', decision: 'Decisión' };
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];       // getDay()
  const DIAS_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const SIN_PROYECTO = 'Sin proyecto';

  /* ---------- fechas (cadenas AAAA-MM-DD, sin zonas horarias) ---------- */
  const aFecha = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
  const deFecha = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const hoy = () => new Date().toLocaleDateString('sv');
  const sumarDias = (f, n) => { const d = aFecha(f); d.setDate(d.getDate() + n); return deFecha(d); };
  const diaSemana = f => DIAS[aFecha(f).getDay()];
  const diaCorto = f => DIAS_CORTO[aFecha(f).getDay()];
  const lunesDe = f => { const d = aFecha(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return deFecha(d); };
  const semana = f => { const l = lunesDe(f); return [0, 1, 2, 3, 4, 5, 6].map(i => sumarDias(l, i)); };
  const dm = f => +f.slice(8, 10) + ' de ' + MESES[+f.slice(5, 7) - 1];
  function rango(desde, hasta) {
    const a = aFecha(desde), b = aFecha(hasta), anio = ' de ' + b.getFullYear();
    if (desde === hasta) return dm(desde) + anio;
    if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return 'del ' + a.getDate() + ' al ' + b.getDate() + ' de ' + MESES[b.getMonth()] + anio;
    return 'del ' + dm(desde) + ' al ' + dm(hasta) + anio;
  }

  /* ---------- lectura ---------- */
  function aLineas(txt) {
    const l = String(txt || '').split(/\r?\n/);
    if (l.length && l[l.length - 1] === '') l.pop();
    return l;
  }
  const RE_DIA = /^## (\d{4}-\d{2}-\d{2})(?: · .*)?$/;
  const RE_ENTRADA = /^- (?:(\d{2}:\d{2}) · )?(hecho|comentar|bloqueo|idea|decision)(?: · \[([^\]]*)\])? · (.*)$/;

  function parsearDiario(txt) {
    const lineas = aLineas(txt), out = [];
    let fecha = '', n = 0;
    for (let i = 0; i < lineas.length; i++) {
      const d = RE_DIA.exec(lineas[i]);
      if (d) { fecha = d[1]; n = 0; continue; }
      const m = RE_ENTRADA.exec(lineas[i]);
      if (!m || !fecha) continue;
      let fin = i + 1; const bloque = [];
      while (fin < lineas.length && /^ {2,}\S/.test(lineas[fin])) { bloque.push(lineas[fin]); fin++; }
      out.push({ id: fecha + '#' + n++, fecha, hora: m[1] || '', tipo: m[2], proyecto: m[3] || '', texto: m[4], detalle: bloque.map(s => s.trim()).join('\n'), bloque, ini: i, fin });
      i = fin - 1;
    }
    return out;
  }

  /* ---------- edición de líneas ---------- */
  const unaLinea = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
  function lineasEntrada(e) {
    const cab = '- ' + (e.hora ? e.hora + ' · ' : '') + e.tipo + (e.proyecto ? ' · [' + e.proyecto + ']' : '') + ' · ' + e.texto;
    const det = String(e.detalle || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => '  ' + s);
    return [cab, ...det];
  }
  function normalizar(lineas) {
    for (let i = lineas.length - 1; i >= 0; i--) {     // quita días sin entradas
      if (!RE_DIA.test(lineas[i])) continue;
      let j = i + 1;
      while (j < lineas.length && lineas[j].trim() === '') j++;
      if (j >= lineas.length || /^## /.test(lineas[j])) lineas.splice(i, j - i);
    }
    const out = [];
    for (const l of lineas) {
      if (l.trim() === '' && (!out.length || out[out.length - 1].trim() === '')) continue;
      if (/^## /.test(l) && out.length && out[out.length - 1].trim() !== '') out.push('');
      out.push(l);
    }
    while (out.length && out[out.length - 1].trim() === '') out.pop();
    return out;
  }
  const unir = lineas => normalizar(lineas).join('\n') + '\n';

  function colocar(lineas, fecha, bloque) {
    if (!lineas.some(l => /^# /.test(l))) lineas.unshift('# Diario', '');
    const dias = []; lineas.forEach((l, i) => { const m = RE_DIA.exec(l); if (m) dias.push([m[1], i]); });
    const existente = dias.find(d => d[0] === fecha);
    if (existente) {
      let j = existente[1] + 1;
      while (j < lineas.length && !/^## /.test(lineas[j])) j++;
      while (j > existente[1] + 1 && lineas[j - 1].trim() === '') j--;
      lineas.splice(j, 0, ...bloque);
      return;
    }
    const sig = dias.find(d => d[0] > fecha);
    const nuevo = ['## ' + fecha + ' · ' + diaSemana(fecha), ...bloque, ''];
    if (sig) lineas.splice(sig[1], 0, ...nuevo); else { while (lineas.length && lineas[lineas.length - 1].trim() === '') lineas.pop(); lineas.push('', ...nuevo); }
  }
  const buscar = (txt, id) => {
    const e = parsearDiario(txt).find(x => x.id === id);
    if (!e) throw new Error('No encuentro la entrada ' + id + '. Puede que se haya cambiado el fichero.');
    return e;
  };
  const limpiar = e => ({ fecha: e.fecha, hora: e.hora || '', tipo: TIPOS[e.tipo] ? e.tipo : 'hecho', proyecto: unaLinea(e.proyecto), texto: unaLinea(e.texto), detalle: e.detalle || '' });

  /* ---------- operaciones ---------- */
  function opAnadirEntrada(txt, d) {
    const e = limpiar(d);
    if (!e.texto) throw new Error('La entrada necesita un texto.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) throw new Error('La entrada necesita una fecha.');
    const lineas = aLineas(txt);
    colocar(lineas, e.fecha, lineasEntrada(e));
    return unir(lineas);
  }
  function opEditarEntrada(txt, id, c) {
    const a = buscar(txt, id);
    const n = limpiar(Object.assign({}, a, c));
    if (!n.texto) n.texto = a.texto;
    const lineas = aLineas(txt);
    if (n.fecha === a.fecha) {
      const nuevo = lineasEntrada(n);
      if (lineas.slice(a.ini, a.fin).join('\n') === nuevo.join('\n')) return txt;
      lineas.splice(a.ini, a.fin - a.ini, ...nuevo);
    } else {
      lineas.splice(a.ini, a.fin - a.ini);
      colocar(lineas, n.fecha, lineasEntrada(n));
    }
    return unir(lineas);
  }
  function opEliminarEntrada(txt, id) {
    const a = buscar(txt, id), lineas = aLineas(txt);
    lineas.splice(a.ini, a.fin - a.ini);
    return unir(lineas);
  }

  /* ---------- texto: resumen y diario por semana ---------- */
  const limpiarMd = s => String(s || '').replace(/\*\*|`/g, '').trim();
  const corto = (s, n) => { s = limpiarMd(s); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
  const sufijo = e => (e.proyecto ? ' [' + e.proyecto + ']' : '');

  function generarResumen(o) {
    const { entradas, tareas = [], desde, hasta } = o;
    const en = entradas.filter(e => e.fecha >= desde && e.fecha <= hasta);
    const ord = (a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.hora || '').localeCompare(b.hora || '');
    const de = t => en.filter(e => e.tipo === t).sort(ord);
    const txt = [];
    const bloque = (titulo, lineas) => { if (lineas.length) txt.push('**' + titulo + '**', ...lineas, ''); };
    const item = e => '- ' + e.texto + ' (' + diaCorto(e.fecha) + ')';

    txt.push('**Resumen de la semana ' + rango(desde, hasta) + '**', '');
    bloque('Para comentar', de('comentar').map(e => '- ' + e.texto + sufijo(e) + ' (' + diaCorto(e.fecha) + ')'));

    const hechos = de('hecho');
    if (hechos.length) {
      txt.push('**Hecho**');
      const proyectos = [...new Set(hechos.map(e => e.proyecto || SIN_PROYECTO))];
      proyectos.forEach(p => { if (proyectos.length > 1 || p !== SIN_PROYECTO) txt.push('_' + p + '_'); hechos.filter(e => (e.proyecto || SIN_PROYECTO) === p).forEach(e => txt.push(item(e))); });
      txt.push('');
    }
    bloque('Bloqueos o problemas', de('bloqueo').map(e => '- ' + e.texto + sufijo(e) + ' (' + diaCorto(e.fecha) + ')'));
    bloque('Ideas y propuestas', de('idea').map(e => '- ' + e.texto + sufijo(e) + ' (' + diaCorto(e.fecha) + ')'));
    bloque('Decisiones', de('decision').map(e => '- ' + e.texto + sufijo(e) + ' (' + diaCorto(e.fecha) + ')'));

    const diarioTxt = en.map(e => e.texto).join(' ');
    const hechas = tareas.filter(t => t.hecha && t.hecha >= desde && t.hecha <= hasta && t.seccion !== 'eliminadas')
      .filter(t => !new RegExp('\\b' + t.id + '\\b').test(diarioTxt) && !diarioTxt.includes(corto(t.desc, 60)))
      .sort((a, b) => a.hecha < b.hecha ? -1 : 1);
    bloque('Tareas completadas', hechas.map(t => '- ' + t.id + ' · ' + corto(t.desc, 110) + ' (' + diaCorto(t.hecha) + ')'));

    const orden = { bloqueada: 0, 'en curso': 1, pendiente: 2 };
    const abiertas = tareas.filter(t => t.seccion === 'abiertas').sort((a, b) => (orden[a.estado] ?? 3) - (orden[b.estado] ?? 3) || a.id.localeCompare(b.id, undefined, { numeric: true }));
    bloque('Pendientes y bloqueadas ahora', abiertas.map(t => '- ' + t.id + ' · ' + corto(t.desc, 110) + ' — ' + t.estado + ((/urgencia (baja|media|alta|crítica)/.exec(t.etiqueta || '') || [])[0] ? ', ' + /urgencia (baja|media|alta|crítica)/.exec(t.etiqueta)[0] : '') + (t.vence ? ', vence el ' + dm(t.vence) : '')));

    if (txt.length === 2) txt.push('_No hay entradas en el diario esta semana._', '');
    return txt.join('\n').replace(/\n+$/, '\n');
  }

  function diarioAMarkdown(o) {
    const { entradas, tareas = [], desde, hasta } = o;
    const out = ['**Diario ' + rango(desde, hasta) + '**', ''];
    let hubo = false;
    for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
      const del = entradas.filter(e => e.fecha === f).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
      const hechas = tareas.filter(t => t.hecha === f && t.seccion !== 'eliminadas');
      if (!del.length && !hechas.length) continue;
      hubo = true;
      out.push('**' + diaSemana(f).charAt(0).toUpperCase() + diaSemana(f).slice(1) + ' ' + dm(f) + '**');
      del.forEach(e => { out.push('- ' + (e.hora ? e.hora + ' · ' : '') + TIPOS[e.tipo] + sufijo(e) + ': ' + e.texto); if (e.detalle) e.detalle.split('\n').forEach(l => out.push('  ' + l)); });
      hechas.forEach(t => out.push('- Tarea completada: ' + t.id + ' · ' + corto(t.desc, 110)));
      out.push('');
    }
    if (!hubo) out.push('_No hay entradas en este periodo._', '');
    return out.join('\n').replace(/\n+$/, '\n');
  }

  const aWhatsApp = md => md.replace(/\*\*(.+?)\*\*/g, '*$1*');
  const aTextoPlano = md => md.replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:)])/gm, '$1$2');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:)])/g, '$1<i>$2</i>');
  function mdAHtml(md) {
    const out = []; let lista = false;
    const cerrar = () => { if (lista) { out.push('</ul>'); lista = false; } };
    md.split('\n').forEach(l => {
      if (!l.trim()) return cerrar();
      let m;
      if ((m = /^\*\*(.+)\*\*$/.exec(l))) { cerrar(); out.push((out.length ? '<h2>' : '<h1>') + esc(m[1]) + (out.length ? '</h2>' : '</h1>')); }
      else if ((m = /^_(.+)_$/.exec(l))) { cerrar(); out.push('<h3>' + esc(m[1]) + '</h3>'); }
      else if ((m = /^- (.*)$/.exec(l))) { if (!lista) { out.push('<ul>'); lista = true; } out.push('<li>' + inline(m[1])); }
      else if (/^ {2,}\S/.test(l) && lista) out.push('<br><small>' + inline(l.trim()) + '</small>');
      else { cerrar(); out.push('<p>' + inline(l) + '</p>'); }
    });
    cerrar();
    return out.join('\n');
  }

  const api = { TIPOS, DIAS, SIN_PROYECTO, hoy, aFecha, deFecha, sumarDias, diaSemana, diaCorto, lunesDe, semana, dm, rango, parsearDiario, opAnadirEntrada, opEditarEntrada, opEliminarEntrada, generarResumen, diarioAMarkdown, aWhatsApp, aTextoPlano, mdAHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.DiarioOps = api;
})(typeof window !== 'undefined' ? window : globalThis);
