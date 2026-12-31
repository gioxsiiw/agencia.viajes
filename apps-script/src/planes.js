// ===== Planes de viaje: paquetes con precio fijo para ofrecer a varios clientes =====
var COBRO = { persona: 'Por persona', grupo: 'Por todo el grupo' };
function serviciosPlan(id) { return de('plan_servicios', 'plan_id', id).sort(function (a, b) { return a.dia - b.dia || a.orden - b.orden; }); }
function destinosDe(p) { var l = renglones(p.destinos); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || ''; }
function duracion(p) { return p.noches ? plural(p.noches + 1, 'día', 'días') + ' y ' + plural(p.noches, 'noche', 'noches') : '1 día'; }
function vencido(p) { return !!p.vigencia && p.vigencia < hoy(); }
/** Las cuentas del plan completo, para el número de personas con que se calculó. */
function cuentasPlan(p) {
  var costo = suma(serviciosPlan(p.id), function (s) { return (s.costo || 0) * (s.por === 'persona' ? p.personas : 1); }), venta = p.cobro === 'grupo' ? p.precio : r2(p.precio * p.personas);
  return { costo: costo, venta: venta, utilidad: r2(venta - costo) };
}

PANTALLAS.planes = function () {
  var duena = YO.rol === 'duena', f = filtros.planes || 'activos', todos = tabla('planes').slice().sort(por('creado_en', true)), l = todos.filter(function (p) { return f === 'archivados' ? p.archivado : !p.archivado; });
  var vendidas = tabla('cotizaciones').filter(function (c) { return c.plan_id && c.estado === 'aceptada'; }), hechas = tabla('cotizaciones').filter(function (c) { return c.plan_id; }), act = todos.filter(function (p) { return !p.archivado; });
  return encabezado('Planes', 'Paquetes con precio fijo, listos para ofrecer', duena ? ir('plan-nuevo', icono('mas') + 'Nuevo plan', 'boton') : '') +
    '<div class="cifras">' + cifra('Planes activos', act.length, plural(act.filter(function (p) { return !vencido(p); }).length, 'vigente', 'vigentes')) + cifra('Cotizaciones hechas', hechas.length, 'a partir de un plan') + cifra('Viajes vendidos', vendidas.length, 'de esas cotizaciones') + cifra('Vencidos', act.filter(vencido).length, 'cambia su vigencia o archívalos', '', act.some(vencido) ? 'ambar' : '') + '</div>' +
    buscador('Nombre o destino', fichas('planes', [['activos', 'Activos'], ['archivados', 'Archivados']], f)) +
    (l.length ? '<div class="viajes">' + l.map(function (p) {
      var n = serviciosPlan(p.id).length;
      return ir('plan/' + p.id, '<div class="foto">' + escena(p.destinos) + etiqueta(p.destinos) + '</div><div class="det"><div><h3>' + esc(p.nombre) + '</h3><p>' + esc(destinosDe(p)) + '</p><p class="menor">' + duracion(p) + ', ' + plural(n, 'servicio', 'servicios') + '</p></div><div class="precio-plan"><b>' + dinero(p.precio).replace(/\.00$/, '') + '</b><span class="menor">' + (p.cobro === 'grupo' ? 'hasta ' + plural(p.personas, 'persona', 'personas') : 'por persona') + '</span></div>' +
        (p.vigencia ? '<p class="' + (vencido(p) ? 'rojo' : 'menor') + '">' + (vencido(p) ? 'Venció ' : 'Vigente hasta ') + fecha(p.vigencia) + '</p>' : '') + '</div>', 'viaje', 'style="' + tinta(p.destinos) + '" data-busca="' + esc(plano(p.nombre + ' ' + p.destinos)) + '"');
    }).join('') + '</div>' : '<p class="vacio">' + (f === 'archivados' ? 'No hay planes archivados.' : duena ? 'Crea tu primer plan. También puedes abrir una cotización que te gustó y presionar Guardar como plan.' : 'La dueña todavía no crea planes.') + '</p>');
};

function camposPlan(p) {
  return campo('Nombre del plan', 'nombre', p.nombre, 'required maxlength="300" placeholder="Caribe para dos"', 'todo') + area('Destinos, uno por renglón', 'destinos', p.destinos).replace('<textarea', '<textarea required') + campo('Noches', 'noches', p.noches, 'type="number" min="0" max="365" step="1" required') + campoFecha('Vigente hasta', 'vigencia', p.vigencia) +
    selector('El precio es', 'cobro', COBRO, p.cobro || 'persona') + campo('Personas', 'personas', p.personas || 2, 'type="number" min="1" step="1" required') + campoDinero('Precio fijo', 'precio', p.precio || '') + campo('Precio por menor', 'precio_menor', p.precio_menor || '', 'type="number" step="0.01" min="0" inputmode="decimal" placeholder="Igual que adulto"') +
    '<p class="menor todo">Si el precio es por persona, Personas sirve para calcular tu utilidad. Si es por grupo, es el máximo que puede viajar.</p>' + area('Qué no incluye, uno por renglón', 'no_incluye', p.no_incluye) + area('Condiciones para el cliente', 'notas', p.notas);
}

PANTALLAS['plan-nuevo'] = function () {
  if (YO.rol !== 'duena') return encabezado('Planes') + '<p>Solo la dueña crea planes.</p>';
  var otros = tabla('planes').slice().sort(por('nombre'));
  return encabezado('Nuevo plan', 'Después agregas hotel, transporte y actividades.') + '<div class="rejilla r32"><div>' + tarjeta('Datos del plan', forma('plan-nuevo', 'crearPlan', {}, 2, camposPlan({ noches: 3 }) + enviar('Crear y agregar servicios'), 'data-despues="plan"')) + '</div><div>' +
    tarjeta('Partir de uno guardado', '<p class="menor" style="margin-bottom:8px">Se hace una copia y el original no cambia.</p>' + lista(otros.map(function (p) { return '<li><div class="fila"><div><b>' + esc(p.nombre) + '</b><div class="menor">' + duracion(p) + ', ' + dinero(p.precio) + '</div></div>' + boton('Usar copia', 'duplicarPlan', { id: p.id }, 'boton sec', 'data-despues="plan"') + '</div></li>'; }), 'Todavía no hay planes guardados.')) + '</div></div>';
};

PANTALLAS.plan = function (id) {
  var p = uno('planes', id); if (!p) return noEsta();
  var duena = YO.rol === 'duena', l = serviciosPlan(id), q = cuentasPlan(p), hechas = tabla('cotizaciones').filter(function (c) { return c.plan_id === id; }).map(verCot).sort(por('creado_en', true)), porDia = {};
  l.forEach(function (s) { (porDia[s.dia] = porDia[s.dia] || []).push(s); });
  var botones = (l.length && !p.archivado && !vencido(p) ? abre('cotizarPlan/' + id, icono('mas') + 'Cotizar a un cliente') : '') + (l.length ? botonPdf('plan:' + id, 'PDF para el cliente', 'boton sec') : '') +
    (duena ? boton('Duplicar', 'duplicarPlan', { id: id }, null, 'data-despues="plan"') + boton(p.archivado ? 'Volver a ofrecer' : 'Archivar', 'archivarPlan', { id: id, archivado: !p.archivado }) : '');
  var html = '<section class="boleto" style="' + tinta(p.destinos) + '"><div class="vista">' + escena(p.destinos) + '<div><p>Plan de viaje' + (p.archivado ? ', archivado' : '') + '</p><h1>' + esc(p.nombre) + '</h1><p>' + esc(destinosDe(p)) + '<br>' + duracion(p) + '</p></div></div><div class="talon">' + etiqueta(p.destinos, 'colgada') + '<p class="menor">' + (p.cobro === 'grupo' ? 'Precio del grupo' : 'Precio por persona') + '</p><div class="cuenta" style="font-size:32px;margin:3px 0">' + dinero(p.precio) + '</div><p class="menor">' +
    [p.cobro === 'grupo' ? 'hasta ' + plural(p.personas, 'persona', 'personas') : p.precio_menor ? 'Menores ' + dinero(p.precio_menor) : '', p.vigencia ? '<span class="' + (vencido(p) ? 'rojo' : '') + '">' + (vencido(p) ? 'Venció ' : 'Vigente hasta ') + fecha(p.vigencia) + '</span>' : ''].filter(Boolean).join('<br>') + '</p>' +
    (duena ? '<ul class="revision" style="margin:12px 0 0"><li style="grid-template-columns:1fr auto"><span>Costo para ' + plural(p.personas, 'persona', 'personas') + '</span><span>' + dinero(q.costo) + '</span></li><li style="grid-template-columns:1fr auto"><b>Utilidad</b><span><b class="' + (q.utilidad < 0 ? 'rojo' : '') + '">' + dinero(q.utilidad) + '</b> (' + margen(q.utilidad, q.venta) + ')</span></li></ul>' : '') + '</div></section><div class="acciones separa">' + botones + '</div>';
  html += '<div class="rejilla r32"><div class="rejilla" style="align-content:start">' + tarjeta('Qué incluye', Object.keys(porDia).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
    return '<h3 class="fecha-parte">Día ' + n + '</h3><ol class="partes de-plan">' + porDia[n].map(function (s) {
      return '<li>' + redondo(s.tipo) + '<div><b>' + esc(s.descripcion) + '</b><div class="menor">' + [ETQ.tipo_servicio[s.tipo], esc(nombreDe('proveedores', s.proveedor_id)), duena ? 'costo ' + dinero(s.costo) + (s.por === 'persona' ? ' por persona' : ' por el grupo') : ''].filter(Boolean).join(', ') + '</div></div>' +
        (duena ? '<div class="acciones">' + abre('servicioPlan/' + s.id, 'Editar', 'liga') + boton('Quitar', 'quitarServicioPlan', { id: s.id }, 'liga tenue', 'data-confirma="¿Quitar este servicio del plan?"') + '</div>' : '') + '</li>';
    }).join('') + '</ol>';
  }).join('') + (l.length ? '' : '<p class="vacio">Agrega lo que incluye: hospedaje, transporte y actividades.</p>') + (duena ? '<div class="arriba"><p class="menor">Agregar</p><div class="acciones">' + ['hotel', 'vuelo', 'traslado', 'tour', 'seguro', 'otro'].map(function (t) { return abre('servicioPlan/' + id + ':' + t, icono(t) + PARTE[t], 'boton sec'); }).join('') + '</div></div>' : '')) +
    tarjeta('Cotizaciones de este plan', lista(hechas.map(function (c) { return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b><div class="menor">' + esc(c.folio) + ', ' + (c.fecha_inicio ? 'sale ' + breve(c.fecha_inicio) : 'sin fecha') + '</div></div><div>' + dinero(c.precio) + '<br>' + insignia('estado_cotizacion', c.estado) + '</div>', 'fila') + '</li>'; }), 'Todavía no lo has cotizado a nadie.')) + '</div><div>' +
    tarjeta('Datos del plan', duena ? forma('plan-datos', 'editarPlan', { id: id, v: p.actualizado_en }, 2, camposPlan(p) + enviar('Guardar datos', 'sec')) + '<div class="arriba">' + boton('Eliminar plan', 'quitarPlan', { id: id }, 'liga tenue', 'data-confirma="Se borra el plan y no se puede recuperar. Las cotizaciones que ya hiciste con él se quedan. ¿Eliminarlo?" data-despues="planes"') + '</div>' :
      '<dl class="datos"><div style="grid-column:1/-1"><dt>No incluye</dt><dd style="white-space:pre-line;font-weight:400">' + esc(p.no_incluye || 'Sin especificar') + '</dd></div><div style="grid-column:1/-1"><dt>Condiciones</dt><dd style="white-space:pre-line;font-weight:400">' + esc(p.notas || 'Sin condiciones') + '</dd></div></dl>') + '</div></div>';
  return html;
};

VENTANAS.servicioPlan = function (cual) {
  var nuevo = cual.indexOf(':') >= 0, k = cual.split(':'), s = nuevo ? { tipo: k[1], dia: 1, por: 'persona' } : uno('plan_servicios', cual) || {}, p = uno('planes', nuevo ? k[0] : s.plan_id) || {}, dias_ = [];
  for (var i = 1; i <= (p.noches || 0) + 1; i++) dias_.push([String(i), 'Día ' + i]);
  return '<h2>' + (nuevo ? 'Agregar: ' : 'Editar: ') + PARTE[s.tipo].toLowerCase() + '</h2>' + forma('servicio-plan', nuevo ? 'crearServicioPlan' : 'editarServicioPlan', nuevo ? { plan_id: p.id, tipo: s.tipo } : { id: s.id, tipo: s.tipo, v: s.actualizado_en }, 2,
    campo('Descripción', 'descripcion', s.descripcion, 'required maxlength="300" placeholder="' + ({ hotel: 'Hotel, 5 noches todo incluido', vuelo: 'Vuelo redondo GDL–CUN', traslado: 'Traslado aeropuerto y hotel', tour: 'Paseo con guía y comida' }[s.tipo] || '') + '"', 'todo') + selector('Proveedor', 'proveedor_id', proveedores(), s.proveedor_id, 'Sin proveedor') + selector('Día del viaje', 'dia', dias_, String(s.dia)) + campoDinero('Tu costo', 'costo', s.costo) + selector('Ese costo es', 'por', COBRO, s.por) +
    '<p class="menor todo">El cliente no ve el costo.</p><div class="todo acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton">Guardar</button></div>');
};
VENTANAS.cotizarPlan = function (id) {
  var p = uno('planes', id) || {}, cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre, c.telefono || c.correo]; });
  if (!cl.length) return '<h2>Primero registra un cliente</h2><p style="margin-bottom:14px">La cotización sale a su nombre.</p><div class="acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button>' + ir('cliente-nuevo', 'Nuevo cliente', 'boton', 'data-cerrar') + '</div>';
  var vence = hoy(7); if (p.vigencia && p.vigencia < vence) vence = p.vigencia;
  return '<h2>Cotizar ' + esc(p.nombre) + '</h2>' + forma('plan-cotiza', 'cotizarPlan', { id: id }, 2, selector('Cliente', 'cliente_id', cl, '', 'Elige un cliente', 'todo', 'required') + campoFecha('Salida', 'fecha_inicio') + campoFecha('Vigencia', 'vigencia', vence) + campo('Adultos', 'adultos', p.personas, 'type="number" min="0" step="1" required') + campo('Menores', 'menores', 0, 'type="number" min="0" step="1" required') +
    '<p class="menor todo">' + (p.cobro === 'grupo' ? dinero(p.precio) + ' por el grupo, hasta ' + plural(p.personas, 'persona', 'personas') + '.' : dinero(p.precio) + ' por persona' + (p.precio_menor ? ' y ' + dinero(p.precio_menor) + ' por menor' : '') + '. El total se calcula solo.') + ' El regreso se pone según las noches del plan.</p><div class="todo acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton">Crear cotización</button></div>', 'data-despues="cotizacion"');
};
