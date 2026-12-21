/* Operaciones puras sobre tareas-pendientes.md. Las usa la página (/ops.js) y las pruebas con Node.
   Cada operación recibe el texto actual y devuelve el nuevo. Un cambio nulo devuelve el texto idéntico. */
(function (raiz) {
  'use strict';

  const hoy = () => new Date().toLocaleDateString('sv');
  const SIN_PROYECTO = 'Sin proyecto';

  function seccionDe(l) {
    if (!/^## /.test(l)) return '';
    return /abiertas/i.test(l) ? 'abiertas' : /hechas/i.test(l) ? 'hechas' : /eliminadas/i.test(l) ? 'eliminadas' : 'otra';
  }

  function aLineas(txt) {
    const l = txt.split(/\r?\n/);
    if (l.length && l[l.length - 1] === '') l.pop();
    return l;
  }

  /* ---- etiquetas: «urgencia alta, no obligatoria» (separadas por comas) ---- */
  const URGENCIAS = ['baja', 'media', 'alta', 'crítica'];
  function etiquetas(et) {
    const partes = String(et || '').split(',').map(s => s.trim()).filter(Boolean), r = { urgencia: '', noObl: false, otras: [] };
    partes.forEach(p => {
      const m = /^urgencia (baja|media|alta|crítica)$/i.exec(p);
      if (m) r.urgencia = m[1].toLowerCase(); else if (/^no obligatoria$/i.test(p)) r.noObl = true; else r.otras.push(p);
    });
    return r;
  }
  function armarEtiqueta(e) {
    return [e.urgencia ? 'urgencia ' + e.urgencia : '', e.noObl ? 'no obligatoria' : '', ...(e.otras || [])].filter(Boolean).join(', ');
  }

  /* ---- ticket pegado (correo del sistema de gestión) ---- */
  function parsearTicket(texto) {
    const campo = nombre => { const m = new RegExp('^\\s*(?:' + nombre + ')\\s*:\\s*(.*)$', 'im').exec(texto); return m ? m[1].trim() : ''; };
    const id = campo('ID'), titulo = campo('Título|Titulo'), desc = campo('Descripción|Descripcion'), tablero = campo('Tablero'), nivel = campo('Nivel de urgencia|Urgencia').toLowerCase();
    const f = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(campo('Fecha límite|Fecha limite|Vencimiento'));
    const urgencia = /cr[ií]tic|urgent|muy alt/.test(nivel) ? 'crítica' : /alt/.test(nivel) ? 'alta' : /med|norm/.test(nivel) ? 'media' : /baj/.test(nivel) ? 'baja' : '';
    // El gestor del ticket (persona) no se copia a propósito: la lista no guarda datos de terceros.
    return { ticket: id, titulo, descripcion: desc, tablero, urgencia, vence: f ? f[3] + '-' + f[2].padStart(2, '0') + '-' + f[1].padStart(2, '0') : '' };
  }

  /* ---- cabecera de una tarea ---- */
  function parsearCabecera(l) {
    const m = /^- \*\*(\w+)\*\* · `([^`]+)`(?: \(([^)]*)\))?(?: · |$)(.*)$/.exec(l);
    if (!m) return null;
    const t = { id: m[1], estado: m[2], etiqueta: m[3] || '', alta: '', hecha: '', eliminada: '', vence: '', recordar: '', plan: '', repite: '', tiempo: 0 };
    let r = m[4];
    for (;;) {
      let k = /^(alta|hecha|vence|eliminada) (\d{4}-\d{2}-\d{2})(?: · |$)/.exec(r);
      if (k) { t[k[1]] = k[2]; r = r.slice(k[0].length); continue; }
      k = /^recordar (\d{4}-\d{2}-\d{2} \d{2}:\d{2})(?: · |$)/.exec(r);
      if (k) { t.recordar = k[1]; r = r.slice(k[0].length); continue; }
      k = /^plan (\d{4}-\d{2}-\d{2})(?: · |$)/.exec(r);
      if (k) { t.plan = k[1]; r = r.slice(k[0].length); continue; }
      k = /^repite (diaria|laborables|semanal|mensual)(?: · |$)/.exec(r);
      if (k) { t.repite = k[1]; r = r.slice(k[0].length); continue; }
      k = /^tiempo (\d+)m(?: · |$)/.exec(r);
      if (k) { t.tiempo = parseInt(k[1], 10); r = r.slice(k[0].length); continue; }
      k = /^(\d{4}-\d{2}-\d{2})(?: · |$)/.exec(r);   // formato antiguo: fecha sin etiqueta
      if (k) { if (t.estado === 'hecha') t.hecha = k[1]; else t.alta = k[1]; r = r.slice(k[0].length); continue; }
      break;
    }
    t.desc = r;
    return t;
  }

  function cabecera(t) {
    const p = [];
    if (t.eliminada) p.push('eliminada ' + t.eliminada);
    if (t.alta) p.push('alta ' + t.alta);
    if (t.hecha) p.push('hecha ' + t.hecha);
    if (t.vence) p.push('vence ' + t.vence);
    if (t.recordar) p.push('recordar ' + t.recordar);
    if (t.plan) p.push('plan ' + t.plan);
    if (t.repite) p.push('repite ' + t.repite);
    if (t.tiempo) p.push('tiempo ' + t.tiempo + 'm');
    return '- **' + t.id + '** · `' + t.estado + '`' + (t.etiqueta ? ' (' + t.etiqueta + ')' : '') +
      (p.length ? ' · ' + p.join(' · ') : '') + ' · ' + t.desc;
  }

  const RE_SUB = /^- \[( |x|X)\] (.*)$/;
  function lineasNotas(notas) {
    return String(notas || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
      .map((s, i) => '  ' + (i === 0 && !RE_SUB.test(s) ? 'Notas: ' : '') + s);
  }
  /* Las subtareas viven en las notas como «- [ ] texto» / «- [x] texto» (Markdown normal). */
  function separarNotas(notas) {
    const libres = [], subs = [];
    String(notas || '').split(/\r?\n/).forEach(l => {
      const m = RE_SUB.exec(l.trim());
      if (m) subs.push({ hecha: m[1] !== ' ', texto: m[2] }); else libres.push(l);
    });
    return { texto: libres.join('\n').trim(), subs };
  }
  function unirNotas(texto, subs) {
    return [String(texto || '').trim(), ...(subs || []).filter(s => String(s.texto || '').trim())
      .map(s => '- [' + (s.hecha ? 'x' : ' ') + '] ' + String(s.texto).replace(/\s*\n\s*/g, ' ').trim())].filter(Boolean).join('\n');
  }
  const progreso = t => { const s = separarNotas(t.notas).subs; return { hechas: s.filter(x => x.hecha).length, total: s.length }; };

  /* ---- lectura ---- */
  function parsear(txt) {
    const lineas = aLineas(txt), out = [];
    let seccion = '', proyecto = '';
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i];
      if (/^## /.test(l)) { seccion = seccionDe(l); proyecto = ''; continue; }
      if (/^### /.test(l)) { proyecto = l.slice(4).trim(); continue; }
      const t = parsearCabecera(l);
      if (!t || !seccion || seccion === 'otra') continue;
      let fin = i + 1; const bloque = [];
      while (fin < lineas.length && /^ {2,}\S/.test(lineas[fin])) { bloque.push(lineas[fin]); fin++; }
      t.notas = bloque.map((s, k) => s.trim().replace(k === 0 ? /^Notas:\s*/ : /^$/, '')).join('\n');
      t.bloque = bloque;
      t.proyecto = proyecto; t.seccion = seccion; t.ini = i; t.fin = fin;
      out.push(t);
      i = fin - 1;
    }
    return out;
  }

  /* ---- edición de líneas ---- */
  function rangoSeccion(lineas, nombre) {
    const ini = lineas.findIndex(l => seccionDe(l) === nombre);
    if (ini < 0) return null;
    let fin = ini + 1;
    while (fin < lineas.length && !/^## /.test(lineas[fin])) fin++;
    return [ini, fin];
  }
  function asegurarSeccion(lineas, nombre) {
    const r = rangoSeccion(lineas, nombre);
    if (r) return r;
    const orden = ['abiertas', 'hechas', 'eliminadas'];
    let at = lineas.length;
    for (const sig of orden.slice(orden.indexOf(nombre) + 1)) {
      const rr = rangoSeccion(lineas, sig);
      if (rr) { at = rr[0]; break; }
    }
    lineas.splice(at, 0, '## ' + { abiertas: 'Abiertas', hechas: 'Hechas', eliminadas: 'Eliminadas' }[nombre], '');
    return rangoSeccion(lineas, nombre);
  }
  function colocar(lineas, seccion, proyecto, bloque) {
    const nombre = proyecto || SIN_PROYECTO;
    const [ini, fin] = asegurarSeccion(lineas, seccion);
    let h = -1;
    for (let i = ini + 1; i < fin; i++) if (lineas[i].trim() === '### ' + nombre) { h = i; break; }
    if (h >= 0) {
      let j = h + 1;
      while (j < fin && !/^#{2,3} /.test(lineas[j])) j++;
      while (j > h + 1 && lineas[j - 1].trim() === '') j--;
      lineas.splice(j, 0, ...bloque);
    } else {
      let j = fin;
      while (j > ini + 1 && lineas[j - 1].trim() === '') j--;
      lineas.splice(j, 0, '', '### ' + nombre, ...bloque);
    }
  }
  function normalizar(lineas) {
    for (let i = lineas.length - 1; i >= 0; i--) {   // quita proyectos sin tareas
      if (!/^### /.test(lineas[i])) continue;
      let j = i + 1;
      while (j < lineas.length && lineas[j].trim() === '') j++;
      if (j >= lineas.length || /^#{2,3} /.test(lineas[j])) lineas.splice(i, j - i);
    }
    const out = [];
    for (const l of lineas) {
      if (l.trim() === '' && (!out.length || out[out.length - 1].trim() === '')) continue;
      if (/^#{2,3} /.test(l) && out.length && out[out.length - 1].trim() !== '') out.push('');
      out.push(l);
    }
    while (out.length && out[out.length - 1].trim() === '') out.pop();
    return out;
  }
  const unir = lineas => normalizar(lineas).join('\n') + '\n';
  const buscar = (txt, id) => {
    const t = parsear(txt).find(x => x.id === id);
    if (!t) throw new Error('No encuentro la tarea ' + id + '. Puede que se haya cambiado el fichero.');
    return t;
  };
  const unaLinea = s => String(s || '').replace(/\s*\n\s*/g, ' ').trim();
  const seccionDestino = t => t.seccion === 'eliminadas' ? 'eliminadas' : t.estado === 'hecha' ? 'hechas' : 'abiertas';

  /* ---- operaciones ---- */
  function opAnadir(txt, d) {
    const lineas = aLineas(txt);
    const n = Math.max(0, ...parsear(txt).map(t => parseInt(t.id.replace(/\D/g, ''), 10) || 0)) + 1;
    const estado = d.estado || 'pendiente';
    const t = { id: 'T' + n, estado, etiqueta: d.etiqueta !== undefined ? d.etiqueta : armarEtiqueta({ urgencia: d.urgencia || '', noObl: !!d.noObl }), alta: hoy(), hecha: estado === 'hecha' ? hoy() : '',
      eliminada: '', vence: d.vence || '', recordar: d.recordar || '', plan: d.plan || '', repite: d.repite || '', tiempo: d.tiempo || 0, desc: unaLinea(d.desc), proyecto: unaLinea(d.proyecto) };
    if (!t.desc) throw new Error('La tarea necesita una descripción.');
    colocar(lineas, estado === 'hecha' ? 'hechas' : 'abiertas', t.proyecto, [cabecera(t), ...lineasNotas(d.notas)]);
    return unir(lineas);
  }

  function opEditar(txt, id, c) {
    const t = buscar(txt, id), n = Object.assign({}, t);
    if (c.desc !== undefined) n.desc = unaLinea(c.desc) || t.desc;
    if (c.proyecto !== undefined) n.proyecto = unaLinea(c.proyecto);
    if (c.estado !== undefined && c.estado !== t.estado) {
      n.estado = c.estado;
      if (c.estado === 'hecha') n.hecha = hoy(); else n.hecha = '';
    }
    if (c.noObl !== undefined || c.urgencia !== undefined) {
      const e = etiquetas(t.etiqueta);
      if (c.noObl !== undefined) e.noObl = !!c.noObl;
      if (c.urgencia !== undefined) e.urgencia = URGENCIAS.includes(c.urgencia) ? c.urgencia : '';
      n.etiqueta = armarEtiqueta(e);
    }
    if (c.vence !== undefined) n.vence = c.vence;
    if (c.recordar !== undefined) n.recordar = c.recordar;
    if (c.plan !== undefined) n.plan = c.plan;
    if (c.repite !== undefined) n.repite = c.repite;
    if (c.tiempo !== undefined) n.tiempo = c.tiempo;
    const bloqueNuevo = c.notas !== undefined ? lineasNotas(c.notas) : t.bloque;
    const bloque = [cabecera(n), ...bloqueNuevo];
    const mismoSitio = seccionDestino(n) === t.seccion && (n.proyecto || SIN_PROYECTO) === (t.proyecto || SIN_PROYECTO);
    const lineas = aLineas(txt);
    if (mismoSitio) {
      const antes = lineas.slice(t.ini, t.fin).join('\n');
      if (antes === bloque.join('\n')) return txt;
      lineas.splice(t.ini, t.fin - t.ini, ...bloque);
    } else {
      lineas.splice(t.ini, t.fin - t.ini);
      colocar(lineas, seccionDestino(n), n.proyecto, bloque);
    }
    return unir(lineas);
  }
  const opCambiarEstado = (txt, id, estado) => opEditar(txt, id, { estado });

  function opEliminar(txt, id) {
    const t = buscar(txt, id);
    if (t.seccion === 'eliminadas') return txt;
    const lineas = aLineas(txt);
    lineas.splice(t.ini, t.fin - t.ini);
    colocar(lineas, 'eliminadas', t.proyecto, [cabecera(Object.assign({}, t, { eliminada: hoy() })), ...t.bloque]);
    return unir(lineas);
  }
  function opRestaurar(txt, id) {
    const t = buscar(txt, id);
    if (t.seccion !== 'eliminadas') return txt;
    const n = Object.assign({}, t, { eliminada: '' });
    const lineas = aLineas(txt);
    lineas.splice(t.ini, t.fin - t.ini);
    colocar(lineas, n.estado === 'hecha' ? 'hechas' : 'abiertas', n.proyecto, [cabecera(n), ...t.bloque]);
    return unir(lineas);
  }
  function opBorrarDefinitivo(txt, id) {
    const t = buscar(txt, id);
    if (t.seccion !== 'eliminadas') throw new Error('Solo se borra definitivamente desde la papelera.');
    const lineas = aLineas(txt);
    lineas.splice(t.ini, t.fin - t.ini);
    return unir(lineas);
  }
  function opVaciarPapelera(txt) {
    const lineas = aLineas(txt), r = rangoSeccion(lineas, 'eliminadas');
    if (!r) return txt;
    lineas.splice(r[0], r[1] - r[0]);
    return unir(lineas);
  }

  /* ---- fechas y repetición ---- */
  const aF = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
  const dF = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const sumarDias = (f, n) => { const d = aF(f); d.setDate(d.getDate() + n); return dF(d); };
  const diffDias = (a, b) => Math.round((aF(b) - aF(a)) / 86400000);
  function siguienteFecha(f, repite) {
    const d = aF(f);
    if (repite === 'diaria') d.setDate(d.getDate() + 1);
    else if (repite === 'laborables') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
    else if (repite === 'semanal') d.setDate(d.getDate() + 7);
    else if (repite === 'mensual') { const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    return dF(d);
  }
  function siguienteTarea(t) {
    const base = t.vence || t.plan || hoy();
    let n = siguienteFecha(base, t.repite);
    for (let g = 0; n < hoy() && g < 400; g++) n = siguienteFecha(n, t.repite);
    const delta = diffDias(base, n), mover = f => f ? sumarDias(f, delta) : '';
    const sep = separarNotas(t.notas);
    return { desc: t.desc, proyecto: t.proyecto, etiqueta: t.etiqueta, repite: t.repite,
      vence: t.vence ? n : (t.plan ? '' : n), plan: mover(t.plan), recordar: t.recordar ? mover(t.recordar.slice(0, 10)) + t.recordar.slice(10) : '',
      notas: unirNotas(sep.texto, sep.subs.map(s => ({ hecha: false, texto: s.texto }))) };
  }
  /* Completa una tarea; si se repite, deja ya creada la siguiente. */
  function opCompletar(txt, id) {
    const t = buscar(txt, id);
    if (t.estado === 'hecha') return txt;
    let out = opEditar(txt, id, { estado: 'hecha', repite: '' });
    if (t.repite) out = opAnadir(out, siguienteTarea(t));
    return out;
  }
  function opSumarTiempo(txt, id, min) { return opEditar(txt, id, { tiempo: (buscar(txt, id).tiempo || 0) + Math.max(0, Math.round(min)) }); }

  /* ---- captura rápida: «revisar PR mañana 10:00 #web-gestion !alta cada semana» ---- */
  const DIAS_SEM = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5, sabado: 6, sábado: 6 };
  function parsearCaptura(texto, o) {
    o = o || {};
    const H = o.hoy || hoy();
    let t = String(texto || '').trim(), m;
    const r = { tipo: 'tarea', subtipo: 'hecho', desc: '', proyecto: '', urgencia: '', vence: '', recordar: '', plan: '', repite: '', hora: '', fecha: '' };
    if ((m = /^(?:d|diario)\s*:\s*/i.exec(t))) { r.tipo = 'diario'; t = t.slice(m[0].length); }
    else if ((m = /^(?:n|nota)\s*:\s*/i.exec(t))) { r.tipo = 'nota'; t = t.slice(m[0].length); }
    if (r.tipo === 'diario' && (m = /^(hecho|comentar|bloqueo|idea|decisi[oó]n|decision)\s+/i.exec(t))) { r.subtipo = m[1].toLowerCase().replace('ó', 'o'); t = t.slice(m[0].length); }
    let s = ' ' + t + ' ';
    const quitar = re => { const x = re.exec(s); if (x) s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); return x; };
    if ((m = quitar(/\s#([\wáéíóúñÁÉÍÓÚÑ.-]+)(?=\s)/))) {
      const nombre = m[1], conocido = (o.proyectos || []).find(p => p.toLowerCase().replace(/\s+/g, '-') === nombre.toLowerCase() || p.toLowerCase() === nombre.toLowerCase());
      r.proyecto = conocido || nombre;
    }
    if ((m = quitar(/\s!(baja|media|alta|cr[ií]tica)(?=\s)/i))) r.urgencia = m[1].toLowerCase().replace('critica', 'crítica');
    if ((m = quitar(/\s(?:cada|todos los)\s+(d[ií]as?\s+laborables?|d[ií]as?|semanas?|mes(?:es)?|laborables?)(?=\s)/i))) {
      const x = m[1].toLowerCase(); r.repite = /laborable/.test(x) ? 'laborables' : /^d/.test(x) ? 'diaria' : /^s/.test(x) ? 'semanal' : 'mensual';
    }
    if ((m = quitar(/\s(?:a las\s+)?(\d{1,2}):(\d{2})(?=\s)/i)) && +m[1] < 24 && +m[2] < 60) r.hora = m[1].padStart(2, '0') + ':' + m[2];
    else if ((m = quitar(/\sa las\s+(\d{1,2})(?:h)?(?=\s)/i)) || (m = quitar(/\s(\d{1,2})h(?=\s)/i))) r.hora = String(m[1]).padStart(2, '0') + ':00';
    if ((m = quitar(/\spasado\s+ma[nñ]ana(?=\s)/i))) r.fecha = sumarDias(H, 2);
    else if ((m = quitar(/\sma[nñ]ana(?=\s)/i))) r.fecha = sumarDias(H, 1);
    else if ((m = quitar(/\shoy(?=\s)/i))) r.fecha = H;
    else if ((m = quitar(/\s(?:el\s+|este\s+|pr[oó]ximo\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=\s)/i))) {
      const objetivo = DIAS_SEM[m[1].toLowerCase()], hoyD = aF(H).getDay();
      r.fecha = sumarDias(H, ((objetivo - hoyD + 6) % 7) + 1);
    } else if ((m = quitar(/\s(\d{4})-(\d{2})-(\d{2})(?=\s)/))) r.fecha = m[1] + '-' + m[2] + '-' + m[3];
    else if ((m = quitar(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/))) {
      let y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +H.slice(0, 4);
      let f = y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
      if (!m[3] && f < H) f = (y + 1) + f.slice(4);
      r.fecha = f;
    }
    r.desc = s.replace(/\s+/g, ' ').trim();
    if (r.desc) r.desc = r.desc.charAt(0).toUpperCase() + r.desc.slice(1);
    if (r.tipo === 'tarea') {
      if (r.fecha) { r.vence = r.fecha; if (r.hora) r.recordar = r.fecha + ' ' + r.hora; }
      else if (r.hora) r.recordar = H + ' ' + r.hora;
    }
    return r;
  }

  const api = { URGENCIAS, separarNotas, unirNotas, progreso, sumarDias, diffDias, siguienteFecha, opCompletar, opSumarTiempo, parsearCaptura, etiquetas, armarEtiqueta, parsearTicket, parsear, parsearCabecera, cabecera, lineasNotas, opAnadir, opEditar, opCambiarEstado, opEliminar, opRestaurar, opBorrarDefinitivo, opVaciarPapelera, hoy, SIN_PROYECTO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.TareasOps = api;
})(typeof window !== 'undefined' ? window : globalThis);
