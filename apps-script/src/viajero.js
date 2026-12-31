// ===== Itinerario: lo que ve el viajero y dónde lo arma la agencia =====
var PARTE = { vuelo: 'Vuelo', hotel: 'Hospedaje', traslado: 'Traslado', tour: 'Actividad', seguro: 'Seguro', otro: 'Otro' };
/** Qué se pregunta de cada tipo. inicio y fin llevan [etiqueta, fecha, hora]. */
var CAMPOS_PARTE = {
  vuelo: { titulo: 'Aerolínea', numero: 'Número de vuelo', desde: 'Sale de', hasta: 'Llega a', inicio: ['Salida', 1, 1], fin: ['Llegada', 1, 1], direccion: 'Terminal o aeropuerto', pide: ['fecha', 'hora', 'hora_fin', 'numero', 'desde', 'hasta'] },
  hotel: { titulo: 'Hotel', inicio: ['Entrada', 1, 1], fin: ['Salida', 1, 1], direccion: 'Dirección', telefono: 'Teléfono del hotel', pide: ['fecha', 'fecha_fin', 'hora', 'direccion'] },
  traslado: { titulo: 'Nombre del traslado', desde: 'Te recogen en', hasta: 'Te llevan a', inicio: ['Recogida', 1, 1], direccion: 'Punto de encuentro', telefono: 'Teléfono del transporte', pide: ['fecha', 'hora', 'direccion', 'telefono'] },
  tour: { titulo: 'Actividad', inicio: ['Empieza', 1, 1], fin: ['Termina', 0, 1], direccion: 'Punto de encuentro', telefono: 'Teléfono', pide: ['fecha', 'hora', 'direccion'] },
  seguro: { titulo: 'Seguro', numero: 'Número de póliza', inicio: ['Desde', 1, 0], fin: ['Hasta', 1, 0], telefono: 'Teléfono de asistencia', pide: ['numero', 'telefono'] },
  otro: { titulo: 'Qué es', inicio: ['Empieza', 1, 1], fin: ['Termina', 0, 1], direccion: 'Dirección', telefono: 'Teléfono', pide: ['fecha', 'hora'] }
};
var FALTA = { fecha: 'fecha', hora: 'hora', hora_fin: 'hora de llegada', fecha_fin: 'día de salida', numero: 'número', desde: 'origen', hasta: 'destino', direccion: 'dirección', telefono: 'teléfono' };
var DOCS = ['Pasaporte vigente', 'Identificación oficial', 'Visa o permiso de entrada', 'Pase de abordar', 'Póliza del seguro de viaje', 'Confirmación del hotel', 'Permiso de salida para menores'];

function loQueFalta(p) { return CAMPOS_PARTE[p.tipo].pide.filter(function (c) { return !p[c]; }).map(function (c) { return p.tipo === 'traslado' && c === 'direccion' ? 'punto de encuentro' : FALTA[c]; }); }
function renglones(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*[-•*]\s+/, '').trim(); }).filter(Boolean); }
function diaLargo(f) { var p = f.split('-').map(Number), t = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return t.charAt(0).toUpperCase() + t.slice(1); }
function mapa(d) { return '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=' + esc(encodeURIComponent(d)) + '">Abrir en el mapa</a>'; }
function llamable(t) { var n = String(t).split(/ext|[\/,;]/i)[0].replace(/[^\d+]/g, ''); return n.length > 6 ? '<a href="tel:' + esc(n) + '">' + esc(t) + '</a>' : esc(t); }

/** Cada parte en su día. El hospedaje sale dos veces: al entrar y al salir. */
function porDias(partes) {
  var dias = {}, sin = [], pon = function (f, hora, clase, p) { (dias[f] = dias[f] || []).push({ hora: hora, clase: clase, p: p }); };
  partes.forEach(function (p) {
    if (p.tipo === 'seguro') return;
    if (!p.fecha) { sin.push({ p: p }); return; }
    pon(p.fecha, p.hora, p.tipo === 'hotel' ? 'entrada' : '', p);
    if (p.tipo === 'hotel' && p.fecha_fin && p.fecha_fin > p.fecha) pon(p.fecha_fin, p.hora_fin, 'salida', p);
  });
  return { dias: Object.keys(dias).sort().map(function (f) { return { f: f, l: dias[f].sort(function (a, b) { return (a.hora || '99') < (b.hora || '99') ? -1 : (a.hora || '99') > (b.hora || '99') ? 1 : 0; }) }; }), sin: sin };
}

function dato(nombre, valor) { return valor ? '<div><dt>' + nombre + '</dt><dd>' + valor + '</dd></div>' : ''; }
function eventoHtml(x) {
  var p = x.p, vuelo = p.tipo === 'vuelo', sale = x.clase === 'salida';
  if (sale) return '<li>' + horaHtml(x.hora) + redondo('hotel') + '<div><h4>Salida de ' + esc(p.titulo) + '</h4></div></li>';
  var otroDia = p.fecha_fin && p.fecha_fin !== p.fecha ? '<small>' + breve(p.fecha_fin) + '</small>' : '';
  var ruta = vuelo && (p.desde || p.hasta) ? '<div class="pase"><div><b>' + esc(p.desde || 'Por definir') + '</b><span>' + (p.hora || 'Hora por definir') + '</span></div>' + icono('vuelo') + '<div><b>' + esc(p.hasta || 'Por definir') + '</b><span>' + (p.hora_fin || 'Hora por definir') + otroDia + '</span></div></div>' :
    p.desde || p.hasta ? '<p>' + [p.desde && 'De ' + esc(p.desde), p.hasta && (p.desde ? 'a ' : 'A ') + esc(p.hasta)].filter(Boolean).join(' ') + '</p>' : '';
  var datos = dato(vuelo ? 'Vuelo' : 'Número', esc(p.numero)) + dato('Clave de reservación', p.localizador ? '<span class="clave-res">' + esc(p.localizador) + '</span>' : '') +
    dato('Termina', p.tipo !== 'hotel' && !vuelo ? p.hora_fin : '') + dato('Te quedas hasta', p.tipo === 'hotel' && p.fecha_fin ? fecha(p.fecha_fin) : '') + dato('Teléfono', p.telefono ? llamable(p.telefono) : '');
  return '<li>' + horaHtml(x.hora) + redondo(p.tipo) + '<div><h4>' + (x.clase === 'entrada' ? 'Llegada a ' : '') + esc(p.titulo) + '</h4>' + ruta + (datos ? '<dl>' + datos + '</dl>' : '') +
    (p.direccion ? '<p class="donde">' + esc(p.direccion) + '<span class="no-imprimir"><br>' + mapa(p.direccion) + '</span></p>' : '') + (p.indicaciones ? '<p class="indica">' + esc(p.indicaciones) + '</p>' : '') + '</div></li>';
}
function horaHtml(h) { return '<time>' + (h || '<span class="menor">Hora por definir</span>') + '</time>'; }

/** La hoja del viajero. d es lo que arma paqueteItinerario_ en itinerario.js. */
function hojaViajero(d, a) {
  var g = porDias(d.partes), h = hoy(), ini = d.fecha_inicio || (g.dias[0] || {}).f, seguros = d.partes.filter(function (p) { return p.tipo === 'seguro'; });
  var cuarto = function (f) { return d.partes.filter(function (p) { return p.tipo === 'hotel' && p.fecha && p.fecha <= f && p.fecha_fin > f; }).map(function (p) { return p.titulo; })[0]; };
  var faltan = d.fecha_inicio ? dias(h, d.fecha_inicio) : null, noches = d.fecha_inicio && d.fecha_fin ? dias(d.fecha_inicio, d.fecha_fin) : 0;
  var cuenta = faltan == null ? '' : faltan > 1 ? 'Faltan ' + faltan + ' días' : faltan === 1 ? 'Sales mañana' : faltan === 0 ? 'Sales hoy' : d.fecha_fin && d.fecha_fin >= h ? 'Ya estás de viaje' : '';
  var cuerpo = g.dias.map(function (x, i) {
    var antes = i && g.dias[i - 1].f, hueco = antes ? dias(antes, x.f) - 1 : 0, libre = '';
    if (hueco > 0) { var c = cuarto(masDias(antes, 1)); libre = '<p class="libre">' + (hueco === 1 ? breve(masDias(antes, 1)) : breve(masDias(antes, 1)) + ' al ' + breve(masDias(x.f, -1))) + ': ' + (hueco === 1 ? 'día libre' : 'días libres') + (c ? ', te hospedas en ' + esc(c) : '') + '</p>'; }
    var n = ini ? dias(ini, x.f) + 1 : 0;
    return libre + '<section class="dia' + (x.f === h ? ' es-hoy' : '') + '"><header><h3>' + diaLargo(x.f) + '</h3><span>' + (x.f === h ? 'Hoy' : n > 0 ? 'Día ' + n : '') + '</span></header><ol>' + x.l.map(eventoHtml).join('') + '</ol></section>';
  }).join('') + (g.sin.length ? '<section class="dia"><header><h3>Fecha por definir</h3></header><ol>' + g.sin.map(eventoHtml).join('') + '</ol></section>' : '');
  var docs = renglones(d.documentos), tips = renglones(d.recomendaciones), w = whats(a.telefono);
  return '<article class="papel viajero" style="' + tinta(d.destino) + '">' + membrete(a, '<strong>Itinerario de viaje</strong><div class="menor">' + esc(d.folio) + '</div>') +
    '<div class="portada">' + escena(d.destino) + '<h1>' + esc(d.destino) + '</h1></div><div class="int"><dl class="resumen">' + dato('Viajero', esc(d.viajero)) + dato('Salida', d.fecha_inicio ? fecha(d.fecha_inicio) : 'Por definir') + dato('Regreso', d.fecha_fin ? fecha(d.fecha_fin) + (noches > 0 ? '<div class="menor">' + plural(noches, 'noche', 'noches') + '</div>' : '') : 'Por definir') + dato('Tu viaje', cuenta).replace('<div>', '<div class="no-imprimir">') + '</dl>' +
    '<h2>Día por día</h2>' + (cuerpo || '<p class="vacio">Tu agencia todavía está preparando los detalles.</p>') + (d.partes.some(function (p) { return p.tipo === 'vuelo' && p.hora; }) ? '<p class="menor">Los horarios están en la hora local de cada ciudad.</p>' : '') +
    (seguros.length ? '<section class="bloque"><h2>Seguro de viaje</h2>' + seguros.map(function (p) { return '<div class="serv">' + redondo('seguro') + '<div><strong>' + esc(p.titulo) + '</strong><dl>' + dato('Póliza', esc(p.numero || p.localizador)) + dato('Asistencia', p.telefono ? llamable(p.telefono) : '') + dato('Vigencia', p.fecha && p.fecha_fin ? breve(p.fecha) + ' al ' + breve(p.fecha_fin) : '') + '</dl>' + (p.indicaciones ? '<p class="indica">' + esc(p.indicaciones) + '</p>' : '') + '</div></div>'; }).join('') + '</section>' : '') +
    (docs.length ? '<section class="bloque"><h2>Documentos que debes llevar</h2><ul class="llevar">' + docs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : '') +
    (tips.length ? '<section class="bloque"><h2>Recomendaciones</h2><ul class="consejos">' + tips.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : '') +
    (a.telefono || a.correo ? '<section class="bloque ayuda"><h2>¿Necesitas ayuda?</h2><p>Escribe o llama a ' + esc(a.nombre) + '.</p><p>' + [a.telefono && llamable(a.telefono), a.correo && esc(a.correo)].filter(Boolean).join('<br>') + '</p>' + (w ? '<a class="boton no-imprimir" target="_blank" rel="noopener" href="' + w + '">' + icono('chat') + 'WhatsApp</a>' : '') + '</section>' : '') + '</div></article>';
}
function nombrePdf(d) { return 'Itinerario ' + d.destino.split(/[,:(]/)[0].trim() + ', ' + d.viajero; }

/** Página que abre el enlace. Aquí no arranca el sistema ni se pide sesión. */
function abrirViajero() {
  var d = VIAJERO, a = Object.assign({ nombre: 'Tu agencia de viajes' }, MARCA || {}, d.agencia || {});
  aplicarMarca(a);
  if (d.cerrado) {
    $('#app').innerHTML = '<main class="entrada"><div class="vista">' + escena('') + '</div><div class="cuerpo">' + logoHtml(a) + '<h1>' + (d.fallo ? 'No se pudo abrir tu itinerario' : 'Este enlace ya no está disponible') + '</h1><p>' + (d.fallo ? 'Intenta de nuevo en un momento.' : 'Pide a ' + esc(a.nombre) + ' el enlace más reciente de tu viaje.') + '</p><p>' + [a.telefono && llamable(a.telefono), a.correo && esc(a.correo)].filter(Boolean).join('<br>') + '</p></div></main>';
    return;
  }
  $('#app').innerHTML = '<main class="hoja-publica"><div class="no-imprimir barra-viajero"><span>Guárdalo para tenerlo sin internet.</span><button type="button" class="boton" data-imprimir="' + esc(nombrePdf(d)) + '">Guardar PDF</button></div>' + hojaViajero(d, a) + '</main>';
}

// ===== Lado de la agencia =====
function partesViaje(id) { return partesDe_(tabla, id); }
function enlaceDe(x) { return (INFO.direccion || 'https://script.google.com/macros/s/tu-sistema/exec') + '?i=' + x.enlace; }
function parteCorta(p) { return p.tipo === 'vuelo' ? [p.titulo, p.numero].filter(Boolean).join(' ') + (p.desde && p.hasta ? ', ' + p.desde + ' a ' + p.hasta : '') : p.titulo; }

PANTALLAS.itinerario = function (id) {
  var e = uno('expedientes', id); if (!e) return noEsta();
  var partes = partesViaje(id), van = de('expediente_pasajeros', 'expediente_id', id), cl = uno('clientes', e.cliente_id) || {}, ligadas = {};
  tabla('itinerario').forEach(function (p) { if (p.reserva_id) ligadas[p.reserva_id] = 1; });
  var sueltas = reservasDe(id).filter(function (r) { return !ligadas[r.id]; }), viaja = {}, huecos = partes.filter(function (p) { return loQueFalta(p).length; }).length;
  van.forEach(function (x) { viaja[x.pasajero_id] = 1; });
  var fila = function (p) {
    var f = loQueFalta(p), r = p.reserva_id && uno('reservas', p.reserva_id);
    return '<li>' + (p.tipo === 'seguro' ? '<time></time>' : horaHtml(p.hora)) + redondo(p.tipo) + '<div><b>' + esc(parteCorta(p)) + '</b><div class="menor">' + [p.tipo === 'hotel' && p.fecha_fin ? 'Hasta el ' + breve(p.fecha_fin) : '', r && r.localizador ? 'Clave ' + esc(r.localizador) : '', p.direccion ? esc(p.direccion) : ''].filter(Boolean).join(', ') + '</div>' +
      (p.pasajero_id ? '<div class="menor">' + (viaja[p.pasajero_id] ? 'Solo para ' + esc(nombreDe('pasajeros', p.pasajero_id)) : '<span class="rojo">Es para alguien que ya no viaja: nadie la ve</span>') + '</div>' : '') + (f.length ? '<div class="ambar">Falta ' + f.join(', ') + '</div>' : '') + '</div>' +
      '<div class="acciones">' + abre('parte/' + p.id, 'Editar', 'liga') + boton('Quitar', 'quitarParte', { id: p.id }, 'liga tenue', 'data-confirma="¿Quitar ' + esc(esc(parteCorta(p))) + ' del itinerario? La reserva no cambia."') + '</div></li>';
  };
  var dias_ = {}, orden = [];
  partes.forEach(function (p) { var k = p.fecha || ''; if (!dias_[k]) { dias_[k] = []; orden.push(k); } dias_[k].push(p); });
  var html = encabezado('Itinerario, ' + esc(e.destino), ir('expediente/' + id, 'Expediente ' + esc(e.folio)) + ', ' + rango(e), van.length ? ir('viajero/' + van[0].id, 'Ver como viajero', 'boton sec') : '');
  html += '<div class="cifras">' + cifra('Partes del itinerario', partes.length, partes.length ? '' : 'Tráelas de las reservas') + cifra('Con datos por completar', huecos, huecos ? 'El viajero vería “por definir”' : partes.length ? 'Todo completo' : '', '', huecos ? 'ambar' : '') + cifra('Viajeros', van.length, 'Se eligen en el expediente') + cifra('Enlaces activos', van.filter(function (x) { return x.enlace; }).length, 'Dejan de abrir ' + DIAS_DESPUES_ + ' días después del regreso') + '</div>';
  html += '<div class="rejilla r32"><div class="rejilla" style="align-content:start">' +
    tarjeta('Día por día', (sueltas.length ? '<div class="traer"><span>' + (sueltas.length === 1 ? 'Hay 1 reserva que no está en el itinerario.' : 'Hay ' + sueltas.length + ' reservas que no están en el itinerario.') + '</span>' + boton('Traer de las reservas', 'armarItinerario', { expediente_id: id }, 'boton') + '</div>' : '') +
      (orden.map(function (k) { return '<h3 class="fecha-parte">' + (k ? diaLargo(k) : 'Sin fecha') + '</h3><ol class="partes">' + dias_[k].map(fila).join('') + '</ol>'; }).join('') || (sueltas.length ? '' : '<p class="vacio">Agrega el primer vuelo, hotel o actividad.</p>')) +
      '<div class="arriba"><p class="menor">Agregar</p><div class="acciones">' + Object.keys(PARTE).map(function (t) { return abre('parte/' + id + ':' + t, icono(t) + PARTE[t], 'boton sec'); }).join('') + '</div></div>') +
    tarjeta('Documentos y recomendaciones', forma('avisos-viaje', 'editarAvisosViaje', { id: id, v: e.actualizado_en }, 1,
      area('Documentos que debe llevar, uno por renglón', 'documentos', e.documentos) + '<div class="sugeridos todo">' + DOCS.map(function (x) { return '<button type="button" data-suma="' + esc(x) + '">' + icono('mas') + esc(x) + '</button>'; }).join('') + '</div>' +
      area('Recomendaciones, una por renglón', 'recomendaciones', e.recomendaciones) + '<p class="menor todo">Lo ven todos los viajeros. No escribas aquí números de pasaporte ni datos de una sola persona.</p>' + enviar('Guardar textos', 'sec'))) + '</div>' +
    '<div>' + tarjeta('Enlaces para los viajeros', '<p class="menor">Cada enlace abre sin cuenta ni contraseña. Quien lo tenga puede ver ese itinerario, así que mándalo solo a su viajero.</p>' + lista(van.map(function (x) {
      var p = uno('pasajeros', x.pasajero_id) || {}, url = x.enlace && enlaceDe(x), tel = whats(cl.telefono);
      return '<li class="enlace"><div class="fila"><b>' + esc(p.nombre) + '</b>' + ir('viajero/' + x.id, 'Ver y guardar PDF') + '</div>' + (x.enlace ? '<input class="suelto" readonly aria-label="Enlace de ' + esc(p.nombre) + '" value="' + esc(url) + '"><div class="acciones"><button type="button" class="boton" data-copia="' + esc(url) + '">Copiar enlace</button><a class="boton sec" target="_blank" rel="noopener" href="' + (tel || 'https://wa.me/') + '?text=' + esc(encodeURIComponent('Hola, este es el itinerario de ' + p.nombre + ' para su viaje a ' + e.destino + ':\n' + url)) + '">' + icono('chat') + 'WhatsApp</a>' +
        boton('Desactivar', 'enlaceViajero', { id: x.id, activo: false }, 'liga tenue', 'data-confirma="El enlace de ' + esc(esc(p.nombre)) + ' dejará de abrir. Después puedes crear uno nuevo."') + '</div>' : boton('Crear enlace', 'enlaceViajero', { id: x.id, activo: true })) + '</li>';
    }), 'Marca quién viaja en el expediente.') + (e.estado === 'cancelado' ? '<p class="rojo">El viaje está cancelado: los enlaces no abren.</p>' : '')) + '</div></div>';
  return html;
};

PANTALLAS.viajero = function (id) {
  var x = uno('expediente_pasajeros', id), d = x && paqueteItinerario_(tabla, x); if (!d) return noEsta();
  return '<div class="no-imprimir encabezado" style="max-width:800px;margin:0 auto 14px">' + ir('itinerario/' + x.expediente_id, 'Volver al itinerario') + '<button type="button" class="boton" data-imprimir="' + esc(nombrePdf(d)) + '">Guardar PDF</button></div>' + hojaViajero(d, marca());
};

VENTANAS.parte = function (cual) {
  var nueva = cual.indexOf(':') >= 0, trozos = cual.split(':'), p = nueva ? { tipo: trozos[1] } : uno('itinerario', cual) || { tipo: 'otro' }, exp = nueva ? trozos[0] : p.expediente_id, c = CAMPOS_PARTE[p.tipo];
  var t = function (k, extra, clase) { return c[k] ? campo(c[k], k, p[k], extra, clase) : ''; };
  var momento = function (m, sufijo) { return m ? (m[1] ? campoFecha(m[0], 'fecha' + sufijo, p['fecha' + sufijo] || (nueva && !sufijo ? (uno('expedientes', exp) || {}).fecha_inicio : '')) : '') + (m[2] ? campo(m[1] ? 'Hora' : m[0], 'hora' + sufijo, p['hora' + sufijo], 'type="time" aria-label="' + m[0] + ', hora"') : '') : ''; };
  var res = reservasDe(exp).filter(function (r) { return r.tipo === p.tipo; }).map(function (r) { return [r.id, r.descripcion + (r.localizador ? ' (' + r.localizador + ')' : '')]; }), van = viajeros(exp).map(function (x) { return [x.id, x.nombre]; });
  return '<h2>' + (nueva ? 'Agregar: ' : 'Editar: ') + PARTE[p.tipo].toLowerCase() + '</h2>' + forma('parte-datos', nueva ? 'crearParte' : 'editarParte', nueva ? { expediente_id: exp, tipo: p.tipo } : { id: p.id, tipo: p.tipo, v: p.actualizado_en }, 2,
    t('titulo', 'required maxlength="300"', c.numero ? '' : 'todo') + t('numero') + t('desde', p.tipo === 'vuelo' ? 'placeholder="GDL"' : '') + t('hasta', p.tipo === 'vuelo' ? 'placeholder="CUN"' : '') + momento(c.inicio, '') + momento(c.fin, '_fin') + t('direccion', '', 'todo') + t('telefono', 'type="tel"', 'todo') + area('Indicaciones para el viajero', 'indicaciones', p.indicaciones) +
    (res.length ? selector('Reserva', 'reserva_id', res, p.reserva_id, 'Sin reserva') : '') + (van.length > 1 ? selector('Quién la ve', 'pasajero_id', van, p.pasajero_id, 'Todos los viajeros') : '') +
    '<div class="todo acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton">Guardar</button></div>');
};

function copiar(texto) {
  var aMano = function () {
    var t = document.createElement('textarea'); t.value = texto; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
    var bien = false; try { bien = document.execCommand('copy'); } catch (e) {} t.remove(); return bien;
  };
  // Dentro de la página de Google el navegador puede negar el portapapeles moderno.
  var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(texto).then(function () { return true; }, aMano) : Promise.resolve(aMano());
  p.then(function (bien) { globo(bien ? 'Enlace copiado' : 'No se pudo copiar. Selecciona el enlace y cópialo a mano.', !bien); });
}
document.addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-copia],[data-suma]'); if (!b) return;
  if (b.dataset.copia) { if (window.DEMOSTRACION) globo('En tu sistema aquí se copia el enlace del viajero.'); else copiar(b.dataset.copia); return; }
  var t = b.form.elements.documentos;
  if (renglones(t.value).indexOf(b.dataset.suma) >= 0) return;
  t.value = t.value.replace(/\s+$/, '') + (t.value.trim() ? '\n' : '') + b.dataset.suma;
  t.dispatchEvent(new Event('input', { bubbles: true }));
});
