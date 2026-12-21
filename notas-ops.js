/* Operaciones puras sobre notas.md (notas de reuniones y apuntes). La usa la página (/notas-ops.js) y las pruebas con Node.
   Formato: «## AAAA-MM-DD · Título», una línea opcional «Proyecto: …» y el cuerpo en Markdown. */
(function (raiz) {
  'use strict';

  const RE_NOTA = /^## (\d{4}-\d{2}-\d{2}) · (.+)$/;
  const hoy = () => new Date().toLocaleDateString('sv');
  const unaLinea = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();

  function aLineas(txt) {
    const l = String(txt || '').split(/\r?\n/);
    if (l.length && l[l.length - 1] === '') l.pop();
    return l;
  }

  function parsearNotas(txt) {
    const lineas = aLineas(txt), notas = [], cab = [], cuenta = {};
    let cur = null;
    const cerrar = () => {
      if (!cur) return;
      let c = cur.lineas;
      const m = c.length && /^Proyecto:\s*(.*)$/.exec(c[0]);
      if (m) { cur.proyecto = m[1].trim(); c = c.slice(1); }
      while (c.length && !c[0].trim()) c = c.slice(1);
      while (c.length && !c[c.length - 1].trim()) c = c.slice(0, -1);
      cur.cuerpo = c.join('\n'); delete cur.lineas; notas.push(cur);
    };
    for (const l of lineas) {
      const m = RE_NOTA.exec(l);
      if (m) {
        cerrar();
        const n = cuenta[m[1]] = (cuenta[m[1]] ?? -1) + 1;
        cur = { id: m[1] + '#' + n, fecha: m[1], titulo: m[2].trim(), proyecto: '', lineas: [] };
      } else if (cur) cur.lineas.push(l); else cab.push(l);
    }
    cerrar();
    notas.cabecera = cab;
    return notas;
  }

  function serializar(notas, cabecera) {
    let cab = (cabecera || []).slice();
    while (cab.length && !cab[cab.length - 1].trim()) cab.pop();
    if (!cab.some(l => /^# /.test(l))) cab = ['# Notas', ...cab];
    const out = [...cab, ''];
    notas.forEach(n => {
      out.push('## ' + n.fecha + ' · ' + unaLinea(n.titulo));
      if (n.proyecto) out.push('Proyecto: ' + unaLinea(n.proyecto));
      String(n.cuerpo || '').split(/\r?\n/).forEach(l => out.push(/^## /.test(l) ? '#' + l : l));
      out.push('');
    });
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return out.join('\n') + '\n';
  }

  const ordenar = notas => notas.map((n, i) => [n, i]).sort((a, b) => a[0].fecha < b[0].fecha ? -1 : a[0].fecha > b[0].fecha ? 1 : a[1] - b[1]).map(x => x[0]);
  const limpiar = n => ({ fecha: /^\d{4}-\d{2}-\d{2}$/.test(n.fecha) ? n.fecha : hoy(), titulo: unaLinea(n.titulo) || 'Sin título', proyecto: unaLinea(n.proyecto), cuerpo: String(n.cuerpo || '').replace(/\s+$/, '') });

  function opAnadirNota(txt, d) {
    const notas = parsearNotas(txt), cab = notas.cabecera;
    notas.push(limpiar(d));
    return serializar(ordenar(notas), cab);
  }
  function opEditarNota(txt, id, c) {
    const notas = parsearNotas(txt), cab = notas.cabecera, i = notas.findIndex(n => n.id === id);
    if (i < 0) throw new Error('No encuentro la nota ' + id + '. Puede que se haya cambiado el fichero.');
    const nueva = limpiar(Object.assign({}, notas[i], c));
    if (nueva.fecha === notas[i].fecha) notas[i] = nueva; else { notas.splice(i, 1); notas.push(nueva); }
    const sal = serializar(ordenar(notas), cab);
    return sal === serializar(ordenar(parsearNotas(txt)), cab) ? txt : sal;
  }
  function opEliminarNota(txt, id) {
    const notas = parsearNotas(txt), cab = notas.cabecera, i = notas.findIndex(n => n.id === id);
    if (i < 0) throw new Error('No encuentro la nota ' + id + '. Puede que se haya cambiado el fichero.');
    notas.splice(i, 1);
    return serializar(notas, cab);
  }

  const api = { parsearNotas, opAnadirNota, opEditarNota, opEliminarNota, hoy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.NotasOps = api;
})(typeof window !== 'undefined' ? window : globalThis);
