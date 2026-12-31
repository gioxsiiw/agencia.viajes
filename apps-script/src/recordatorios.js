// ===== Recordatorios: el sistema dice a quién toca y escribe el mensaje; la dueña lo envía desde su WhatsApp =====
var RECUERDA = {
  cobro: ['Cobro', 'pagos'], cotizacion: ['Cotización', 'cotizaciones'], viaje: ['Próximo viaje', 'vuelo'], pasaporte: ['Pasaporte', 'pasaporte'], regreso: ['Regreso', 'sube'], cumple: ['Cumpleaños', 'pastel']
};
/** Días que deben pasar para volver a sugerir el mismo. Los demás salen una sola vez. */
var REPITE = { cobro: 7, pasaporte: 30 };

/** A una persona se le habla por su nombre de pila; a una familia o empresa, por el nombre completo. */
function saludo(c) { return 'Hola, ' + (de('pasajeros', 'cliente_id', c.id).some(function (p) { return p.nombre === c.nombre; }) ? c.nombre.split(' ')[0] : c.nombre) + '.'; }
function firma() { return sinAgencia() ? '' : '\n' + marca().nombre; }
function anotado(clave, tipo) {
  var l = de('recordatorios', 'clave', clave);
  return l.some(function (x) { return !REPITE[tipo] || dias(local(x.creado_en), hoy()) < REPITE[tipo]; });
}
function textoCobro(e) {
  var c = uno('clientes', e.cliente_id) || { nombre: e.cliente };
  return saludo(c) + ' Te recuerdo que queda un saldo de ' + dinero(e.saldo) + ' de tu viaje a ' + e.destino + (e.fecha_inicio >= hoy() ? ', que sale el ' + fecha(e.fecha_inicio) : '') + '. Si ya hiciste el pago, mándame el comprobante para registrarlo. Gracias.' + firma();
}
/** Solo se manda el enlace del propio cliente: el de otro viajero es privado de esa persona. */
function enlacePropio(e, c) {
  var x = INFO.direccion && de('expediente_pasajeros', 'expediente_id', e.id).filter(function (v) { return v.enlace && nombreDe('pasajeros', v.pasajero_id) === c.nombre; })[0];
  return x ? '\nAquí está tu itinerario: ' + enlaceDe(x) : '';
}

function recordatorios() {
  var h = hoy(), l = [], pon = function (tipo, ref, c, motivo, texto, ruta, f) { var k = tipo + ':' + ref; if (c && !anotado(k, tipo)) l.push({ tipo: tipo, clave: k, c: c, motivo: motivo, texto: texto + firma(), ruta: ruta, f: f }); };
  tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).forEach(function (e) {
    var c = uno('clientes', e.cliente_id), faltan = e.fecha_inicio ? dias(h, e.fecha_inicio) : null, volvio = e.fecha_fin ? dias(e.fecha_fin, h) : null; if (!c) return;
    if (e.saldo > 0 && faltan != null && faltan <= 30) l = l.concat(anotado('cobro:' + e.id, 'cobro') ? [] : [{ tipo: 'cobro', clave: 'cobro:' + e.id, c: c, motivo: 'Debe ' + dinero(e.saldo) + ' de ' + e.destino + ', ' + (faltan >= 0 ? 'sale ' : 'salió ') + cuando(e.fecha_inicio), texto: textoCobro(e), ruta: 'expediente/' + e.id, f: e.fecha_inicio }]);
    if (faltan != null && faltan >= 0 && e.estado === 'confirmado') {
      if (faltan <= 5) pon('viaje', e.id, c, e.destino + ', sale ' + cuando(e.fecha_inicio), saludo(c) + ' Tu viaje a ' + e.destino + ' sale ' + (faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : 'el ' + diaLargo(e.fecha_inicio).toLowerCase()) + '.' + (renglones(e.documentos).length ? '\nNo olvides llevar:\n' + renglones(e.documentos).map(function (x) { return '- ' + x; }).join('\n') : ' Revisa tus documentos y horarios con tiempo.') + enlacePropio(e, c) + '\nCualquier duda, aquí estoy. ¡Buen viaje!', 'expediente/' + e.id, e.fecha_inicio);
      viajeros(e.id).forEach(function (p) { if (porVencer(p, e)) pon('pasaporte', e.id + ':' + p.id, c, 'El de ' + p.nombre + ' vence el ' + fecha(p.pasaporte_vence), saludo(c) + ' El pasaporte de ' + p.nombre + ' vence el ' + fecha(p.pasaporte_vence) + '. Algunos destinos piden seis meses de vigencia, así que conviene revisarlo antes del viaje a ' + e.destino + '. ¿Lo vemos?', 'cliente/' + c.id, p.pasaporte_vence); });
    }
    if (volvio != null && volvio >= 1 && volvio <= 10) pon('regreso', e.id, c, 'Volvió de ' + e.destino + ' ' + cuando(e.fecha_fin), saludo(c) + ' ¿Cómo les fue en ' + e.destino + '? Me encantaría saber qué les gustó y qué podemos mejorar. ¡Gracias por viajar con nosotros!', 'expediente/' + e.id, e.fecha_fin);
  });
  tabla('cotizaciones').forEach(function (q) {
    var c = uno('clientes', q.cliente_id), d = q.vigencia ? dias(h, q.vigencia) : null; if (!c || q.estado !== 'enviada' || d == null || d > 3 || d < -10) return;
    pon('cotizacion', q.id, c, q.folio + ' a ' + q.destino + (d >= 0 ? ' vence ' : ' venció ') + cuando(q.vigencia), saludo(c) + (d >= 0 ? ' La cotización de tu viaje a ' + q.destino + ' por ' + dinero(verCot(q).precio) + ' está vigente hasta el ' + fecha(q.vigencia) + '. ¿Quieres que la apartemos o le cambiamos algo?' : ' La cotización de tu viaje a ' + q.destino + ' ya venció. Si todavía te interesa, reviso precios y te mando una nueva.'), 'cotizacion/' + q.id, q.vigencia);
  });
  tabla('pasajeros').forEach(function (p) {
    if (!p.fecha_nacimiento || p.fecha_nacimiento.slice(5) !== h.slice(5)) return;
    var c = uno('clientes', p.cliente_id); if (!c) return;
    pon('cumple', p.id + ':' + h.slice(0, 4), c, p.nombre + ' cumple años hoy', p.nombre === c.nombre ? '¡Feliz cumpleaños, ' + p.nombre.split(' ')[0] + '! Que tengas un gran día y muchos viajes más.' : saludo(c) + ' Hoy es el cumpleaños de ' + p.nombre + '. ¡Muchas felicidades de nuestra parte!', 'cliente/' + c.id, h);
  });
  var orden = Object.keys(RECUERDA);
  return l.sort(function (a, b) { return orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });
}
function ligaWhats(c, texto) { var w = whats(c.telefono); return w ? w + '?text=' + encodeURIComponent(texto) : ''; }
function botonRecuerda(x, clase, nombre) { return '<a class="' + clase + '" target="_blank" rel="noopener" href="' + esc(ligaWhats(x.c, x.texto)) + '" data-recuerda="' + esc(JSON.stringify({ clave: x.clave, tipo: x.tipo, cliente_id: x.c.id })) + '">' + nombre + '</a>'; }

PANTALLAS.recordatorios = function () {
  var f = filtros.recordatorios || '', l = recordatorios(), cuenta = {}, h = hoy();
  l.forEach(function (x) { cuenta[x.tipo] = (cuenta[x.tipo] || 0) + 1; });
  if (f && !cuenta[f]) f = filtros.recordatorios = '';
  var hechos = tabla('recordatorios').filter(function (x) { return dias(local(x.creado_en), h) <= 30; }).sort(por('creado_en', true)), semana = hechos.filter(function (x) { return x.estado === 'enviado' && dias(local(x.creado_en), h) < 7; }).length;
  var html = encabezado('Recordatorios', 'El mensaje ya está escrito. Se abre en tu WhatsApp, lo revisas y lo envías.') +
    '<div class="cifras">' + cifra('Por enviar', l.length, l.length ? '' : 'No hay nada pendiente') + cifra('De cobro', cuenta.cobro || 0, 'Clientes con saldo y viaje cercano') + cifra('Sin teléfono', l.filter(function (x) { return !whats(x.c.telefono); }).length, 'Complétalo en su ficha') + cifra('Abiertos en WhatsApp', semana, 'en los últimos 7 días') + '</div>' +
    (l.length ? '<div class="filtros">' + fichas('recordatorios', [['', 'Todos']].concat(Object.keys(RECUERDA).filter(function (t) { return cuenta[t]; }).map(function (t) { return [t, RECUERDA[t][0]]; })), f) + '</div>' : '');
  html += '<div class="rejilla r32"><div>' + (l.filter(function (x) { return !f || x.tipo === f; }).map(function (x) {
    return '<article class="recado"><header>' + redondo(RECUERDA[x.tipo][1]) + '<div><h2>' + ir('cliente/' + x.c.id, esc(x.c.nombre)) + '</h2><p>' + ir(x.ruta, esc(x.motivo)) + '</p></div></header><p class="burbuja">' + esc(x.texto) + '</p><div class="acciones">' +
      (whats(x.c.telefono) ? botonRecuerda(x, 'boton', icono('chat') + 'Abrir en WhatsApp') : '<span class="ambar">Falta su teléfono.</span>' + ir('cliente/' + x.c.id, 'Abrir su ficha')) + boton('Omitir', 'anotarRecordatorio', { clave: x.clave, tipo: x.tipo, cliente_id: x.c.id, estado: 'omitido' }, 'liga tenue') + '</div></article>';
  }).join('') || '<p class="vacio">Todo está al día. Aquí aparecen los saldos por cobrar, las cotizaciones por vencer, los viajes cercanos, los pasaportes por vencer, los regresos y los cumpleaños.</p>') + '</div>' +
    '<div>' + tarjeta('Últimos 30 días', lista(hechos.slice(0, 15).map(function (x) {
      return '<li><div class="fila"><div><b>' + esc(nombreDe('clientes', x.cliente_id) || 'Cliente') + '</b><div class="menor">' + RECUERDA[x.tipo][0] + ', ' + (x.estado === 'omitido' ? 'omitido ' : 'abierto en WhatsApp ') + cuando(local(x.creado_en)) + '</div></div>' + boton('Regresar', 'quitarRecordatorio', { id: x.id }, 'liga') + '</div></li>';
    }), 'Todavía no hay ninguno.') + '<p class="menor" style="margin-top:12px">WhatsApp no le avisa al sistema si el mensaje se envió. Si no lo mandaste, presiona Regresar.</p><p class="menor" style="margin-top:8px">Los cobros se vuelven a sugerir cada ' + REPITE.cobro + ' días y los pasaportes cada ' + REPITE.pasaporte + '. Los demás salen una vez.</p>') + '</div></div>';
  return html;
};

document.addEventListener('click', function (ev) {
  var a = ev.target.closest('[data-recuerda]'); if (!a) return;
  if (window.DEMOSTRACION) { ev.preventDefault(); globo('En tu sistema aquí se abre WhatsApp con el mensaje.'); }
  var datos = JSON.parse(a.dataset.recuerda); datos.estado = 'enviado';
  // Se espera un momento para que el navegador alcance a abrir WhatsApp antes de volver a dibujar.
  setTimeout(function () { guardar('anotarRecordatorio', datos).then(function (r) { if (r) dibujar(); }); }, 300);
});
