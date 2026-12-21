/* Vista «Notas de reuniones»: lista + nota con vista previa Markdown; las acciones sin tarea se pueden convertir en tareas. */
function mdNota(texto) {
  const out = []; let lista = '';
  const cerrar = () => { if (lista) { out.push('</' + lista + '>'); lista = ''; } };
  const abrirL = t => { if (lista !== t) { cerrar(); out.push('<' + t + '>'); lista = t; } };
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\b(T\d+)\b/g, m => S.tareas.some(t => t.id === m) ? '<button type="button" class="lk-t" data-acc="abrir" data-id="' + m + '">' + m + '</button>' : m);
  String(texto || '').split('\n').forEach((l, i) => {
    let m;
    if (!l.trim()) return cerrar();
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { cerrar(); const h = m[1].length >= 3 ? 'h3' : 'h2'; out.push('<' + h + '>' + inline(m[2]) + '</' + h + '>'); }
    else if ((m = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(l))) { abrirL('ul'); const hecho = m[1] !== ' '; out.push('<li class="chk' + (hecho ? ' hecha' : '') + '"><input type="checkbox" data-ch="nota-chk" data-l="' + i + '"' + (hecho ? ' checked' : '') + ' aria-label="Marcar"><span>' + inline(m[2]) + '</span></li>'); }
    else if ((m = /^\s*[-*]\s+(.*)$/.exec(l))) { abrirL('ul'); out.push('<li>' + inline(m[1]) + '</li>'); }
    else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { abrirL('ol'); out.push('<li>' + inline(m[1]) + '</li>'); }
    else { cerrar(); out.push('<p>' + inline(l) + '</p>'); }
  });
  cerrar(); return out.join('');
}
const notaSel = () => NT.notas.find(n => n.id === NT.sel);
const accionesSinTarea = n => n.cuerpo.split('\n').map((l, i) => [l, i]).filter(([l]) => /^\s*[-*]\s+\[ \]\s+/.test(l) && !/\bT\d+\b/.test(l));
const extracto = n => sinMd(n.cuerpo.replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+(\[[ xX]\]\s+)?/gm, '').replace(/\s+/g, ' ')).slice(0, 72);

VISTAS.notas = {
  titulo: 'Notas',
  nueva: () => nuevaNota(),
  pintar() {
    const q = NT.q.trim().toLowerCase(), lista = NT.notas.slice().reverse().filter(n => !q || (n.titulo + ' ' + n.cuerpo + ' ' + n.proyecto).toLowerCase().includes(q));
    if (!notaSel() && lista.length) NT.sel = lista[0].id;
    const n = notaSel();
    const items = lista.map(x => '<button type="button" class="nota-item' + (x.id === NT.sel ? ' sel' : '') + '" data-acc="nota-sel" data-id="' + esc(x.id) + '"><b>' + esc(x.titulo) + '</b><span class="m">' + dm(x.fecha) + (x.proyecto ? ' · ' + esc(x.proyecto) : '') + '</span><span class="e">' + esc(extracto(x)) + '</span></button>').join('');
    return '<div class="notas-w"><section class="notas-lista" aria-label="Lista de notas"><div class="sec-t" style="margin:0"><button type="button" class="btn icono menu-btn" data-acc="menu" aria-label="Abrir el menú">☰</button><h1>Notas</h1><button type="button" class="btn primario" data-acc="nota-nueva">Nueva</button></div>' +
      '<label class="oculto-v" for="buscarN">Buscar en las notas</label><input id="buscarN" type="search" data-buscar data-in="nota-q" placeholder="Buscar en las notas…" autocomplete="off" value="' + esc(NT.q) + '">' + (items || '<p class="vacio">' + (q ? 'Ninguna nota coincide.' : 'Todavía no hay notas.') + '</p>') + '</section>' +
      (n ? articuloNota(n) : '<article class="nota-art"><p class="vacio">Crea una nota para apuntar una reunión.</p></article>') + '</div>';
  },
};
function articuloNota(n) {
  const modo = '<div class="seg" role="group" aria-label="Modo del editor"><button type="button" data-acc="nota-modo" data-m="editar" aria-pressed="' + NT.editando + '">Editar</button><button type="button" data-acc="nota-modo" data-m="ver" aria-pressed="' + !NT.editando + '">Vista previa</button></div>';
  if (NT.editando) {
    const b = NT.borrador;
    return '<article class="nota-art"><div class="meta"><span style="flex:1">Editando · usa Markdown (# títulos, - listas, - [ ] acciones, T9 enlaza una tarea)</span>' + modo + '</div><div class="nota-ed">' +
      '<div class="det-grid"><div class="campo ancho"><label for="nTitulo">Título</label><input id="nTitulo" type="text" data-in="nota-ed" data-k="titulo" value="' + esc(b.titulo) + '"></div><div class="campo"><label for="nFecha">Día</label><input id="nFecha" type="date" data-in="nota-ed" data-k="fecha" value="' + esc(b.fecha) + '"></div>' +
      '<div class="campo"><label for="nProy">Proyecto</label><input id="nProy" type="text" list="lProyD" data-in="nota-ed" data-k="proyecto" value="' + esc(b.proyecto) + '"></div></div><datalist id="lProyD">' + listaProyectos().map(p => '<option value="' + esc(p) + '">').join('') + '</datalist>' +
      '<div class="campo"><label for="nCuerpo">Nota</label><textarea id="nCuerpo" data-in="nota-ed" data-k="cuerpo">' + esc(b.cuerpo) + '</textarea></div>' +
      '<div class="det-acc"><button type="button" class="btn primario" data-acc="nota-guardar">Guardar</button><button type="button" class="btn" data-acc="nota-cancelar">Cancelar</button><button type="button" class="btn peligro" data-acc="nota-eliminar">Eliminar</button></div></div></article>';
  }
  const enlaces = [...new Set((n.cuerpo.match(/\bT\d+\b/g) || []))].filter(id => S.tareas.some(t => t.id === id)), sin = accionesSinTarea(n);
  return '<article class="nota-art"><div class="meta"><span style="flex:1">' + nombreDia(n.fecha) + ' ' + DD.dm(n.fecha) + (n.proyecto ? ' · ' + esc(n.proyecto) : '') + '</span>' + modo + '</div><h2>' + esc(n.titulo) + '</h2>' +
    (enlaces.length || n.proyecto ? '<div class="chips">' + (n.proyecto ? '<span class="pill acento">' + esc(n.proyecto) + '</span>' : '') + enlaces.map(id => '<button type="button" class="pill acento" data-acc="abrir" data-id="' + id + '" style="border:0">Enlaza ' + id + '</button>').join('') + '</div>' : '') +
    '<div class="md">' + (n.cuerpo.trim() ? mdNota(n.cuerpo) : '<p class="nota-t">Nota vacía. Pulsa «Editar» para escribir.</p>') + '</div>' +
    (sin.length ? '<div class="banner-acc"><span>' + sin.length + (sin.length === 1 ? ' acción sin tarea' : ' acciones sin tarea') + '. Conviértelas en tareas' + (n.proyecto ? ' de ' + esc(n.proyecto) : '') + ' con un clic.</span><button type="button" class="btn primario" data-acc="nota-crear">Crear ' + sin.length + (sin.length === 1 ? ' tarea' : ' tareas') + '</button></div>' : '') + '</article>';
}
IN['nota-q'] = el => { NT.q = el.value; pintar(); };
IN['nota-ed'] = el => { NT.borrador[el.dataset.k] = el.value; };
ACC['nota-sel'] = b => { NT.sel = b.dataset.id; NT.editando = false; document.body.classList.remove('menu-abierto'); pintar(); };
ACC['nota-modo'] = b => { if (b.dataset.m === 'editar' && !NT.editando) { const n = notaSel(); if (!n) return; NT.editando = true; NT.borrador = { fecha: n.fecha, titulo: n.titulo, proyecto: n.proyecto, cuerpo: n.cuerpo }; } else if (b.dataset.m === 'ver') NT.editando = false; pintar(); };
ACC['nota-cancelar'] = async () => { const n = notaSel(); NT.editando = false; if (n && NT.recien === n.id) { NT.recien = null; await modificarNotas(t => NN.opEliminarNota(t, n.id)); } pintar(); };
ACC['nota-guardar'] = async () => {
  const n = notaSel(), b = NT.borrador; if (!n) return;
  if (!String(b.titulo).trim()) { error('La nota necesita un título.'); return; }
  if (await modificarNotas(t => NN.opEditarNota(t, n.id, b))) {
    const nueva = NT.notas.filter(x => x.fecha === b.fecha && x.titulo === b.titulo.trim()).pop(); if (nueva) NT.sel = nueva.id;
    NT.editando = false; NT.recien = null; pintar(); aviso('Nota guardada');
  }
};
ACC['nota-eliminar'] = async () => {
  const n = notaSel(); if (!n || !confirm('¿Eliminar la nota «' + n.titulo + '»?')) return;
  const copia = { fecha: n.fecha, titulo: n.titulo, proyecto: n.proyecto, cuerpo: n.cuerpo };
  if (await modificarNotas(t => NN.opEliminarNota(t, n.id))) { NT.editando = false; NT.sel = null; pintar(); aviso('Nota eliminada', { texto: 'Deshacer', fn: () => modificarNotas(t => NN.opAnadirNota(t, copia)) }); }
};
async function nuevaNota() {
  if (S.vista !== 'notas') ir('notas');
  const titulo = 'Nueva nota';
  if (await modificarNotas(t => NN.opAnadirNota(t, { fecha: hoy(), titulo, proyecto: S.v.tareas.proy || '', cuerpo: '### Temas\n- \n\n### Decisiones\n- \n\n### Acciones\n- [ ] ' }))) {
    const n = NT.notas.filter(x => x.fecha === hoy() && x.titulo === titulo).pop(); if (!n) return;
    NT.sel = n.id; NT.recien = n.id; NT.editando = true; NT.borrador = { fecha: n.fecha, titulo: n.titulo, proyecto: n.proyecto, cuerpo: n.cuerpo }; pintar();
    const i = $('nTitulo'); if (i) { i.focus(); i.select(); }
  }
}
ACC['nota-nueva'] = nuevaNota;
CH['nota-chk'] = async el => {
  const n = notaSel(), l = +el.dataset.l; if (!n) return;
  const lineas = n.cuerpo.split('\n'); lineas[l] = lineas[l].replace(/\[( |x|X)\]/, el.checked ? '[x]' : '[ ]');
  await modificarNotas(t => NN.opEditarNota(t, n.id, { cuerpo: lineas.join('\n') }));
};
ACC['nota-crear'] = async () => {
  const n = notaSel(); if (!n) return;
  const acciones = accionesSinTarea(n), ids = [];
  const ok = await modificar(txt => {
    ids.length = 0; let x = txt;
    acciones.forEach(([l]) => {
      const desc = l.replace(/^\s*[-*]\s+\[ \]\s+/, '').trim(); if (!desc) { ids.push(''); return; }
      const mayor = Math.max(0, ...O.parsear(x).map(t => parseInt(t.id.replace(/\D/g, ''), 10) || 0));
      x = O.opAnadir(x, { desc, proyecto: n.proyecto, notas: 'Origen: nota «' + n.titulo + '» del ' + dm(n.fecha) + '.' }); ids.push('T' + (mayor + 1));
    });
    return x;
  });
  if (!ok) return;
  const lineas = n.cuerpo.split('\n'); acciones.forEach(([l, i], k) => { if (ids[k]) lineas[i] = l.replace(/\s*$/, '') + ' (' + ids[k] + ')'; });
  if (await modificarNotas(t => NN.opEditarNota(t, n.id, { cuerpo: lineas.join('\n') }))) aviso(ids.filter(Boolean).length + ' tareas creadas');
};
