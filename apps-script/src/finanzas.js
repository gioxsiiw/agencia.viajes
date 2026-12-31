// ===== Finanzas: cuánto ganó de verdad la agencia (solo la dueña) =====
/** Comisión que el proveedor ya debe a la agencia y todavía no llega. */
function comisionesPorCobrar() { return porPagar().filter(function (r) { return r.comision > 0 && !r.comision_fecha; }); }
function margen(utilidad, venta) { return venta > 0 ? Math.round(utilidad / venta * 1000) / 10 + '%' : 'Sin venta'; }
function monto(n) { return '<span class="' + (n < 0 ? 'rojo' : '') + '">' + dinero(n) + '</span>'; }
function totales(viajes) {
  var s = function (c) { return suma(viajes, function (e) { return e[c]; }); }, r = { venta: s('total'), costo: s('costo'), comision: s('comision'), utilidad: s('utilidad') };
  r.caja = r2(s('pagado') + suma(viajes, function (e) { return suma(reservasDe(e.id), function (x) { return x.comision_fecha ? x.comision : 0; }); }) - s('pagadoProv'));
  return r;
}

/** Finanzas tiene dos pestañas: lo que se ganó y el dinero que entra y sale. */
function cabezaFinanzas(cual) {
  return encabezado('Finanzas', cual === 'pagos' ? 'Lo que entra de clientes y lo que sale a proveedores' : 'Lo que ganó la agencia, no solo lo que vendió') +
    '<nav class="filtros pestanas" aria-label="Finanzas">' + [['finanzas', 'Ganancias', 'ganancias'], ['finanzas/pagos', 'Pagos', 'pagos']].map(function (x) { return ir(x[0], x[1], 'ficha', x[2] === cual ? 'aria-current="page"' : ''); }).join('') + '</nav>';
}
PANTALLAS.finanzas = function (cual) {
  if (YO.rol !== 'duena') return encabezado('Finanzas') + '<p>Este panel es solo para la dueña. El pago de un cliente se registra en su expediente.</p>';
  if (cual === 'pagos') return panelPagos();
  var h = hoy(), p = filtros.finanzas || (filtros.finanzas = { desde: h.slice(0, 5) + '01-01', hasta: h.slice(0, 5) + '12-31' }), base = filtros.finBase || 'venta', modo = filtros.finDetalle || 'viajes';
  var cuandoFue = function (e) { return base === 'venta' ? local(e.creado_en) : e.fecha_inicio; };
  var todos = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp), en = todos.filter(function (e) { var f = cuandoFue(e); return f && f >= p.desde && f <= p.hasta; }), t = totales(en);
  var reservas = [].concat.apply([], en.map(function (e) { return reservasDe(e.id); })), mes = h.slice(0, 8) + '01', antes = masDias(mes, -1), sig = masDias(mes, 32).slice(0, 8) + '01', ano = h.slice(0, 4);
  var rangos = [['Este mes', mes, masDias(sig, -1)], ['Mes pasado', antes.slice(0, 8) + '01', antes], ['Este año', ano + '-01-01', ano + '-12-31'], ['Año pasado', ano - 1 + '-01-01', ano - 1 + '-12-31']];
  var html = cabezaFinanzas('ganancias') +
    '<div class="filtros periodo">' + rangos.map(function (r) { return '<button type="button" class="ficha" data-rango="finanzas" data-desde="' + r[1] + '" data-hasta="' + r[2] + '" aria-pressed="' + (p.desde === r[1] && p.hasta === r[2]) + '">' + r[0] + '</button>'; }).join('') + '<span class="acciones empuja"><label>Desde <input type="date" class="suelto" data-rango="finanzas" data-periodo="desde" value="' + esc(p.desde) + '"></label><label>Hasta <input type="date" class="suelto" data-rango="finanzas" data-periodo="hasta" value="' + esc(p.hasta) + '"></label></span></div>' +
    '<div class="filtros">' + fichas('finBase', [['venta', 'Según cuándo se vendió'], ['viaje', 'Según cuándo viajan']], base) + '</div>';
  html += '<div class="cifras">' + cifra('Vendido', dinero(t.venta), plural(en.length, 'viaje', 'viajes')) + cifra('Costo de proveedores', dinero(t.costo), t.venta ? margen(t.costo, t.venta) + ' de lo vendido' : '') + cifra('Comisiones de proveedores', dinero(t.comision), 'Lo que ellos te pagan') + cifra('Utilidad', dinero(t.utilidad), t.venta ? margen(t.utilidad, t.venta) + ' de lo vendido' : 'Sin ventas en el periodo', '', t.utilidad < 0 ? 'rojo' : 'verde') + '</div>';

  // Lo pendiente no depende del periodo: es lo que falta hoy.
  var cobrar = porCobrar(), pagar = porPagar().filter(function (r) { return r.saldo > 0; }), com = comisionesPorCobrar(), sc = suma(cobrar, function (e) { return e.saldo; }), sp = suma(pagar, function (r) { return r.saldo; }), sk = suma(com, function (r) { return r.comision; });
  var pend = function (ruta, ico, nombre, detalle, valor) { return '<li>' + ir(ruta, '<div class="quien">' + redondo(ico) + '<div><b>' + nombre + '</b><div class="menor">' + detalle + '</div></div></div><b>' + dinero(valor) + '</b>', 'fila') + '</li>'; };
  var meses = ultimosMeses(12), porMes = meses.map(function (m) { var l = todos.filter(function (e) { return String(cuandoFue(e)).slice(0, 7) === m.clave; }), x = totales(l); x.n = l.length; return x; }), seis = meses.slice(6), ult = porMes.slice(6);
  html += '<div class="rejilla r32 par separa">' + tarjeta('Venta y utilidad por mes', columnasMes(seis, [{ nombre: 'Venta', valores: ult.map(function (x) { return x.venta; }) }, { nombre: 'Utilidad', valores: ult.map(function (x) { return Math.max(0, x.utilidad); }) }], seis.map(function (m, i) { return m.largo + '\nVenta ' + dinero(ult[i].venta) + '\nUtilidad ' + dinero(ult[i].utilidad) + '\nMargen ' + margen(ult[i].utilidad, ult[i].venta); })), '', false, '<span class="leyenda"><span><i></i>Venta</span><span><i class="dos"></i>Utilidad</span></span>') +
    tarjeta('Pagos pendientes', '<ul class="lista">' + pend('finanzas/pagos', 'clientes', 'Te deben los clientes', plural(cobrar.length, 'viaje con saldo', 'viajes con saldo'), sc) + pend('reservas', 'proveedores', 'Debes a proveedores', plural(pagar.length, 'reserva por pagar', 'reservas por pagar'), sp) +
      '<li><div class="fila"><div class="quien">' + redondo('pagos') + '<div><b>Comisiones por recibir</b><div class="menor">' + plural(com.length, 'reserva', 'reservas') + '</div></div></div><b>' + dinero(sk) + '</b></div></li></ul><div class="arriba fila"><b>' + (sc + sk >= sp ? 'Quedaría a tu favor' : 'Sale de lo que ya cobraste') + '</b><b class="grande">' + dinero(Math.abs(r2(sc + sk - sp))) + '</b></div>') + '</div>';

  // Detalle del periodo
  var flojas = reservas.filter(function (r) { return r.precio > 0 && r.utilidad < 0; }), sinPrecio = reservas.filter(function (r) { return !r.precio && r.costo > 0; });
  html += (flojas.length || sinPrecio.length ? '<div class="traer revisar-fin">' + icono('alerta') + '<span>' + [flojas.length && plural(flojas.length, 'reserva te deja pérdida', 'reservas te dejan pérdida'), sinPrecio.length && plural(sinPrecio.length, 'reserva no tiene precio de venta', 'reservas no tienen precio de venta')].filter(Boolean).join(' y ') + '. Búscalas en rojo en la utilidad por reservación.</span></div>' : '');
  var filas = modo === 'viajes' ? en.slice().sort(por('utilidad', true)).map(function (e) {
    return '<tr data-busca="' + busca(e) + '">' + td('<div class="quien">' + etiqueta(e.destino) + '<div>' + ir('expediente/' + e.id, esc(e.destino)) + '<div class="menor">' + esc(e.folio) + ', ' + esc(e.cliente) + '</div></div></div>') + td(breve(cuandoFue(e)), 'nr') + td(dinero(e.total), 'num') + td(dinero(e.costo), 'num') + td(dinero(e.comision), 'num') + td('<b>' + monto(e.utilidad) + '</b>', 'num') + td(margen(e.utilidad, e.total), 'num') + '</tr>';
  }) : reservas.slice().sort(por('utilidad')).map(function (r) {
    return '<tr data-busca="' + esc(plano([r.descripcion, r.proveedor, r.exp.folio, r.exp.destino].join(' '))) + '">' + td('<div class="quien">' + redondo(r.tipo) + '<div><b>' + esc(r.descripcion) + '</b><div class="menor">' + ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + ', ' + esc(r.proveedor || 'Sin proveedor') + '</div></div></div>') + td(breve(cuandoFue(r.exp)), 'nr') + td(r.precio ? dinero(r.precio) : '<span class="rojo">Sin precio</span>', 'num') + td(dinero(r.costo), 'num') + td(dinero(r.comision), 'num') + td('<b>' + monto(r.utilidad) + '</b>', 'num') + td(margen(r.utilidad, r.precio), 'num') + td(abre('ganancia/' + r.id, 'Editar', 'liga')) + '</tr>';
  });
  html += tarjeta('Dónde ganaste', buscador(modo === 'viajes' ? 'Folio, cliente o destino' : 'Servicio, proveedor o destino', fichas('finDetalle', [['viajes', 'Por viaje'], ['reservas', 'Por reservación']], modo)) + tablaHtml([modo === 'viajes' ? 'Viaje' : 'Reservación', base === 'venta' ? 'Venta' : 'Salida', '>Precio', '>Costo', '>Comisión', '>Utilidad', '>Margen'].concat(modo === 'viajes' ? [] : ['']), filas, 'Sin ventas en el periodo.'), 'abierta separa', true);

  var junta = function (clave) { var o = {}; reservas.forEach(function (r) { var k = clave(r); o[k] = r2((o[k] || 0) + r.utilidad); }); return Object.keys(o).map(function (k) { return [k, o[k], monto(o[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 7); };
  html += '<div class="rejilla r2 separa">' + tarjeta('Utilidad por tipo de servicio', tendidas(junta(function (r) { return ETQ.tipo_servicio[r.tipo]; }), 'Sin reservas en el periodo.')) + tarjeta('Utilidad por proveedor', tendidas(junta(function (r) { return r.proveedor || 'Sin proveedor'; }), 'Sin reservas en el periodo.')) + '</div>';
  html += tarjeta('Rentabilidad mensual', tablaHtml(['Mes', '>Viajes', '>Venta', '>Costo', '>Comisiones', '>Utilidad', '>Margen'], meses.map(function (m, i) {
    var x = porMes[i]; return x.n ? '<tr>' + td(m.largo.charAt(0).toUpperCase() + m.largo.slice(1) + ' ' + m.clave.slice(0, 4)) + td(x.n, 'num') + td(dinero(x.venta), 'num') + td(dinero(x.costo), 'num') + td(dinero(x.comision), 'num') + td('<b>' + monto(x.utilidad) + '</b>', 'num') + td(margen(x.utilidad, x.venta), 'num') + '</tr>' : '';
  }).filter(Boolean).reverse(), 'Todavía no hay ventas.'), '', true, '<small>Últimos doce meses</small>');

  // Lo cancelado no suma en la utilidad, pero el dinero que ya se movió no debe perderse de vista.
  var movido = tabla('expedientes').filter(function (e) { return e.estado === 'cancelado'; }).map(verExp).map(function (e) { return { a: 'expediente/' + e.id, t: e.folio + ', ' + e.destino, entro: e.pagado, salio: e.pagadoProv }; })
    .concat(tabla('reservas').filter(function (r) { var e = uno('expedientes', r.expediente_id); return e && e.estado !== 'cancelado' && r.estado === 'cancelada'; }).map(verRes).map(function (r) { return { a: 'expediente/' + r.expediente_id, t: r.descripcion + ', ' + r.exp.folio, entro: 0, salio: r.pagado }; })).filter(function (x) { return x.entro || x.salio; });
  if (movido.length) html += '<div class="arriba-suelta">' + tarjeta('Cancelaciones con dinero de por medio', '<p class="menor">No cuentan en la utilidad. Si devuelves o te devuelven el dinero, quita ese pago en el expediente.</p>' + lista(movido.map(function (x) { return '<li>' + ir(x.a, '<div><b>' + esc(x.t) + '</b></div><div class="menor">' + [x.entro && 'Cobraste ' + dinero(x.entro), x.salio && 'Pagaste ' + dinero(x.salio)].filter(Boolean).join('<br>') + '</div>', 'fila') + '</li>'; }), '')) + '</div>';
  return html + '<p class="menor nota-fin">La utilidad es precio de venta, menos costo del proveedor, más la comisión que te paga. No descuenta gastos de la oficina, comisiones del banco ni impuestos. De los viajes de este periodo ya tienes en caja ' + dinero(t.caja) + '.</p>';
};

VENTANAS.ganancia = function (id) {
  var r = verRes(uno('reservas', id) || {});
  return '<h2>Precio, costo y comisión</h2><p style="margin-bottom:14px">' + esc(r.descripcion) + '</p>' + forma('ganancia-datos', 'editarGanancia', { id: id, v: r.actualizado_en }, 2, campoDinero('Precio de venta al cliente', 'precio', r.precio) + campoDinero('Costo del proveedor', 'costo', r.costo) + campoDinero('Comisión que te paga el proveedor', 'comision', r.comision) + campoFecha('Fecha en que la recibiste', 'comision_fecha', r.comision_fecha) +
    '<p class="menor todo">Si pagas al proveedor el precio ya con descuento, pon ese costo y deja la comisión en 0, para no contarla dos veces. Al cambiar el precio cambia también el total que debe el cliente.</p><div class="todo acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton">Guardar</button></div>');
};

/** En el expediente: qué deja cada reserva. */
function gananciaViaje(e, res) {
  var vivas = res.filter(function (r) { return r.estado !== 'cancelada'; }), resto = r2(e.total - suma(vivas, function (r) { return r.precio; }));
  return tarjeta('Utilidad por reserva', tablaHtml(['Servicio', '>Precio', '>Costo', '>Comisión del proveedor', '>Utilidad', '>Margen', ''], vivas.map(function (r) {
    return '<tr>' + td('<div class="quien">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td(r.precio ? dinero(r.precio) : '<span class="rojo">Sin precio</span>', 'num') + td(dinero(r.costo), 'num') + td(r.comision ? dinero(r.comision) + '<div class="menor">' + (r.comision_fecha ? 'Recibida ' + breve(r.comision_fecha) : '<span class="ambar">Por recibir</span>') + '</div>' : dinero(0), 'num') + td('<b>' + monto(r.utilidad) + '</b>', 'num') + td(margen(r.utilidad, r.precio), 'num') + td(abre('ganancia/' + r.id, 'Editar', 'liga')) + '</tr>';
  }).concat(resto ? ['<tr>' + td('Diferencia con el total de la venta') + td(dinero(resto), 'num') + td('') + td('') + td(monto(resto), 'num') + td('') + td('') + '</tr>'] : []), 'Sin reservas.'), 'separa', true, '<small>Utilidad del viaje: ' + dinero(e.utilidad) + '</small>');
}

/** Pestaña Pagos. */
function panelPagos() {
  var p = filtros.pagos || (filtros.pagos = { desde: hoy().slice(0, 8) + '01', hasta: hoy() });
  var dentro = function (x) { return x.fecha >= p.desde && x.fecha <= p.hasta; }, m = function (x) { return x.monto; };
  var entra = tabla('pagos_cliente').filter(dentro).sort(por('fecha', true)), sale = tabla('pagos_proveedor').filter(dentro).sort(por('fecha', true)), cobrar = porCobrar(), te = suma(entra, m), ts = suma(sale, m);
  var meses = ultimosMeses(6), en = function (t) { return meses.map(function (x) { return suma(tabla(t).filter(function (y) { return String(y.fecha).slice(0, 7) === x.clave; }), m); }); }, a = en('pagos_cliente'), b = en('pagos_proveedor'), met = {};
  entra.forEach(function (x) { met[x.metodo] = (met[x.metodo] || 0) + x.monto; });
  var h = hoy(), mes = h.slice(0, 8) + '01', antes = masDias(mes, -1), rangos = [['Este mes', mes, h], ['Mes pasado', antes.slice(0, 8) + '01', antes], ['Últimos 90 días', hoy(-89), h], ['Este año', h.slice(0, 5) + '01-01', h]];
  return cabezaFinanzas('pagos') +
    '<div class="filtros periodo">' + rangos.map(function (r) { return '<button type="button" class="ficha" data-desde="' + r[1] + '" data-hasta="' + r[2] + '" aria-pressed="' + (p.desde === r[1] && p.hasta === r[2]) + '">' + r[0] + '</button>'; }).join('') + '<span class="acciones empuja"><label>Desde <input type="date" class="suelto" data-periodo="desde" value="' + esc(p.desde) + '"></label><label>Hasta <input type="date" class="suelto" data-periodo="hasta" value="' + esc(p.hasta) + '"></label></span></div>' +
    '<div class="cifras">' + cifra('Entró de clientes', dinero(te), plural(entra.length, 'pago', 'pagos') + ' en el periodo', '', 'verde') + cifra('Salió a proveedores', dinero(ts), plural(sale.length, 'pago', 'pagos') + ' en el periodo') + cifra('Diferencia', dinero(te - ts), te >= ts ? 'Entró más de lo que salió' : 'Salió más de lo que entró', '', te < ts ? 'rojo' : '') + cifra('Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), 'de todos los viajes') + '</div>' +
    '<div class="rejilla r32 par separa">' + tarjeta('Entradas y salidas', columnasMes(meses, [{ nombre: 'Entró', valores: a }, { nombre: 'Salió', valores: b }], meses.map(function (x, i) { return x.largo + '\nEntró ' + dinero(a[i]) + '\nSalió ' + dinero(b[i]); })), '', false, '<span class="leyenda"><span><i></i>Entró</span><span><i class="dos"></i>Salió</span></span>') +
    tarjeta('Cómo pagan los clientes', tendidas(Object.keys(met).map(function (k) { return [ETQ.metodo_pago[k], met[k], dinero(met[k])]; }).sort(function (x, y) { return y[1] - x[1]; }), 'Sin pagos en el periodo.')) + '</div>' +
    tarjeta('Saldos por cobrar', tablaHtml(['Cliente', 'Viaje', 'Salida', 'Avance', '>Total', '>Debe', ''], cobrar.map(function (e) {
      var c = uno('clientes', e.cliente_id) || {};
      return '<tr>' + td('<div class="quien"><b>' + esc(e.cliente) + '</b></div>') + td('<div class="quien">' + etiqueta(e.destino) + '<div>' + ir('expediente/' + e.id, esc(e.folio)) + '<div class="menor">' + esc(e.destino) + '</div></div></div>') + td(breve(e.fecha_inicio) + (e.fecha_inicio ? '<div class="menor">' + cuando(e.fecha_inicio) + '</div>' : ''), 'nr') + td('<div style="min-width:90px">' + pista(pct(e.pagado, e.total)) + '<span class="menor">' + pct(e.pagado, e.total) + '%</span></div>') + td(dinero(e.total), 'num') + td('<span class="ambar">' + dinero(e.saldo) + '</span>', 'num') + td(whats(c.telefono) ? botonRecuerda({ c: c, tipo: 'cobro', clave: 'cobro:' + e.id, texto: textoCobro(e) }, 'liga', 'Recordar por WhatsApp') : '', 'nr') + '</tr>';
    }), 'Nadie debe nada.'), 'separa', true) + '<div class="rejilla r2">' +
    tarjeta('Pagos de clientes', tablaHtml(['Fecha', 'Cliente', 'Método', '>Monto'], entra.map(function (x) {
      var e = uno('expedientes', x.expediente_id) || {};
      return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('clientes', e.cliente_id)) + '<div class="menor">' + ir('expediente/' + x.expediente_id, esc(e.folio)) + ' ' + esc(x.referencia) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num verde') + '</tr>';
    }), 'Sin pagos en el periodo.'), '', true) +
    tarjeta('Pagos a proveedores', tablaHtml(['Fecha', 'Proveedor', 'Método', '>Monto'], sale.map(function (x) {
      var r = uno('reservas', x.reserva_id) || {}, e = uno('expedientes', r.expediente_id) || {};
      return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('proveedores', r.proveedor_id) || 'Sin proveedor') + '<div class="menor">' + ir('expediente/' + e.id, esc(e.folio)) + ' ' + esc(r.descripcion) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num') + '</tr>';
    }), 'Sin pagos en el periodo.'), '', true) + '</div>';
}
// Una dirección guardada de la versión anterior sigue abriendo.
PANTALLAS.pagos = function () { return PANTALLAS.finanzas('pagos'); };
