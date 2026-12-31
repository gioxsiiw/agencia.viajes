// ===== Piezas =====
var ICO = {
  tablero: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', clientes: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.850M16 4.200a3.500 3.500 0 0 1 0 6.600',
  cotizaciones: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6', expedientes: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', reservas: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  pagos: 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01', proveedores: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2',
  vuelo: 'M10.500 13.500L3 11l1.500-1.500 7 .5L16 5.500c1-1 3-1.500 3.500-1s0 2.500-1 3.500L14 12.500l.5 7L13 21l-2.500-7.500zM10.500 13.500L6 18M3.500 17L7 20.500', hotel: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  traslado: 'M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10zM4 11h16M7 16v3M17 16v3M8 13.500h.01M16 13.500h.01', tour: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5', seguro: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
  flecha: 'M6 9l6 6 6-6', calendario: 'M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5', atras: 'M15 5l-7 7 7 7', adelante: 'M9 5l7 7-7 7',
  otro: 'M12 4l2.300 5 5.700.6-4.200 3.800 1.200 5.600-5-2.900L7 19l1.200-5.600L4 9.600 9.700 9z', alerta: 'M12 4L2.500 20h19zM12 10v4M12 17h.01', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2', bien: 'M5 13l4 4L19 7', punto: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4', mas: 'M12 5v14M5 12h14', pasaporte: 'M6 3h12v18H6zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 17h6', pastel: 'M4 20h16v-8H4zM4 15c2 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 2 2 4 0M12 12V8M12 5v.01',
  sube: 'M4 17l6-6 4 4 6-8M15 7h5v5', chat: 'M4 20l1.500-4A8 8 0 1 1 8 18.500z', tel: 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1', correo: 'M3 6h18v12H3zM3 7l9 7 9-7'
};
ICO.aerolinea = ICO.vuelo; ICO.operador = ICO.tour; ICO.transporte = ICO.traslado;
function icono(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICO[n] || ICO.otro) + '"/></svg>'; }
function redondo(n) { return '<span class="redondo">' + icono(n) + '</span>'; }
function insignia(tipo, v) { return '<span class="insignia i-' + esc(v) + '">' + esc(ETQ[tipo][v] || v) + '</span>'; }
function opciones(lista, valor, vacio) {
  var pares = Array.isArray(lista) ? lista : Object.keys(lista).map(function (k) { return [k, lista[k]]; });
  return (vacio !== undefined ? '<option value="">' + esc(vacio) + '</option>' : '') + pares.map(function (p) {
    return '<option value="' + esc(p[0]) + '"' + (p[2] ? ' data-detalle="' + esc(p[2]) + '"' : '') + (p[0] === valor ? ' selected' : '') + '>' + esc(p[1]) + '</option>';
  }).join('');
}
function campo(etq, nombre, valor, extra, clase) {
  return '<label class="campo ' + (clase || '') + '"><span>' + etq + '</span><input name="' + nombre + '" value="' + esc(valor) + '" ' + (extra || '') + '></label>';
}
function campoFecha(etq, nombre, valor, clase) { return campo(etq, nombre, valor, 'type="date"', clase); }
function campoDinero(etq, nombre, valor, extra) { return campo(etq, nombre, valor, 'type="number" step="0.01" min="0" inputmode="decimal" required ' + (extra || '')); }
function area(etq, nombre, valor) { return '<label class="campo todo"><span>' + etq + '</span><textarea name="' + nombre + '" rows="3">' + esc(valor) + '</textarea></label>'; }
function selector(etq, nombre, lista, valor, vacio, clase, extra) { return '<label class="campo ' + (clase || '') + '"><span>' + etq + '</span><select name="' + nombre + '" ' + (extra || '') + '>' + opciones(lista, valor, vacio) + '</select></label>'; }
function forma(id, accion, fijo, columnas, dentro, mas) {
  return '<form id="' + id + '" class="forma" style="--n:' + columnas + '" data-accion="' + accion + '" data-fijo="' + esc(JSON.stringify(fijo || {})) + '" ' + (mas || '') + '>' + dentro + '</form>';
}
function enviar(texto, clase) { return '<div class="todo"><button class="boton ' + (clase || '') + '">' + texto + '</button></div>'; }
function boton(texto, accion, datos, clase, mas) {
  return '<button type="button" class="' + (clase || 'boton sec') + '" data-boton="' + accion + '" data-fijo="' + esc(JSON.stringify(datos)) + '" ' + (mas || '') + '>' + texto + '</button>';
}
function ir(ruta, texto, clase, mas) { return '<a href="#' + esc(ruta) + '" data-ir="' + esc(ruta) + '" class="' + (clase || '') + '" ' + (mas || '') + '>' + texto + '</a>'; }
function abre(que, texto, clase) { return '<button type="button" class="' + (clase || 'boton') + '" data-abrir="' + esc(que) + '">' + texto + '</button>'; }
function encabezado(titulo, sub, acciones) {
  return '<div class="encabezado"><div><h1>' + titulo + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (acciones ? '<div class="acciones">' + acciones + '</div>' : '') + '</div>';
}
function tarjeta(titulo, dentro, clase, sinCuerpo, junto) { return '<section class="tarjeta ' + (clase || '') + '"><header><h2>' + titulo + '</h2>' + (junto || '') + '</header>' + (sinCuerpo ? dentro : '<div class="cuerpo">' + dentro + '</div>') + '</section>'; }
function tablaHtml(columnas, filas, vacio, clase) {
  return '<div class="tabla ' + (clase || '') + '"><table><thead><tr>' + columnas.map(function (c) { return c.charAt(0) === '>' ? '<th class="num">' + c.slice(1) + '</th>' : '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
    (filas.length ? filas.join('') : '<tr><td colspan="' + columnas.length + '" class="vacio">' + (vacio || 'Sin registros todavía.') + '</td></tr>') + '</tbody></table></div>';
}
function td(v, clase) { return '<td' + (clase ? ' class="' + clase + '"' : '') + '>' + v + '</td>'; }
function lista(filas, vacio) { return filas.length ? '<ul class="lista">' + filas.join('') + '</ul>' : '<p class="vacio">' + vacio + '</p>'; }
function cifra(titulo, valor, detalle, ruta, color) {
  valor = String(valor).replace(/\.00$/, '');
  var d = '<b class="' + (color || '') + (valor.length > 11 ? ' larga' : '') + '">' + valor + '</b><span>' + titulo + '</span>' + (detalle ? '<small>' + detalle + '</small>' : '');
  return ruta ? ir(ruta, d, 'cifra') : '<div class="cifra">' + d + '</div>';
}
function proveedores() { return tabla('proveedores').slice().sort(por('nombre')).map(function (p) { return [p.id, p.nombre, ETQ.tipo_proveedor[p.tipo]]; }); }
function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; }
function corto(n) { n = Number(n) || 0; return n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + ' M' : n >= 1000 ? '$' + Math.round(n / 1000) + ' mil' : '$' + Math.round(n); }
function pista(p) { return '<span class="pista"><i class="' + (p >= 100 ? 'lista-ok' : '') + '" style="width:' + p + '%"></i></span>'; }
function medidor(nombre, texto, p) { return '<div class="medidor"><div><span>' + nombre + '</span><span class="menor">' + texto + '</span></div>' + pista(p) + '</div>'; }
function dias(a, b) { var f = function (x) { var p = x.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }; return Math.round((f(b) - f(a)) / 864e5); }
function cuando(f) { var d = dias(hoy(), f); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d === -1 ? 'ayer' : d > 0 ? 'en ' + d + ' días' : 'hace ' + -d + ' días'; }
function rango(x) {
  if (x.fecha_inicio && x.fecha_fin) return fecha(x.fecha_inicio) + ' al ' + fecha(x.fecha_fin);
  return x.fecha_inicio ? 'Sale ' + fecha(x.fecha_inicio) + ', regreso por definir' : x.fecha_fin ? 'Regresa ' + fecha(x.fecha_fin) + ', salida por definir' : 'Fechas por definir';
}
function breve(f) { if (!f) return 'Sin fecha'; var p = f.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); }
function whats(tel) { var n = String(tel || '').split(/ext|[\/,;]/i)[0].replace(/\D/g, ''); if (n.length === 10) n = '52' + n; return n.length > 10 ? 'https://wa.me/' + n : ''; }
function contacto(x, clase) {
  var w = whats(x.telefono), c = clase || 'boton sec';
  return (w ? '<a class="' + c + '" target="_blank" rel="noopener" href="' + w + '">' + icono('chat') + 'WhatsApp</a>' : '') + (x.correo ? '<a class="' + c + '" target="_blank" rel="noopener" href="mailto:' + esc(encodeURIComponent(x.correo).replace('%40', '@')) + '">' + icono('correo') + 'Correo</a>' : '');
}

/** Barras tendidas para comparar: [nombre, valor, texto] */
function tendidas(l, vacio) {
  var m = Math.max.apply(null, l.map(function (x) { return x[1]; }).concat(1));
  return l.length ? '<ul class="tendidas">' + l.map(function (x) { return '<li><div><span>' + esc(x[0]) + '</span><span>' + x[2] + '</span></div><span class="pista"><i style="width:' + Math.max(1, x[1] / m * 100) + '%"></i></span></li>'; }).join('') + '</ul>' : '<p class="vacio">' + vacio + '</p>';
}
/** Columnas por mes. series: [{nombre, valores}] · una o dos, siempre en la misma escala. */
function columnasMes(meses, series, tips) {
  var m = Math.max.apply(null, [].concat.apply([1], series.map(function (s) { return s.valores; })));
  return '<div class="barras" role="img" aria-label="' + esc(tips.join('. ').replace(/\n/g, ', ')) + '">' + meses.map(function (mes, i) {
    return '<div data-tip="' + esc(tips[i]) + '"><div class="cols">' + series.map(function (s, k) { return '<div class="col ' + (k ? 'dos' : '') + '" style="height:' + s.valores[i] / m * 100 + '%">' + (series.length === 1 && s.valores[i] ? '<span>' + corto(s.valores[i]) + '</span>' : '') + '</div>'; }).join('') + '</div><small>' + mes.nombre + '</small></div>';
  }).join('') + '</div>';
}
function ultimosMeses(n) {
  var r = [], d = new Date();
  for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); r.push({ clave: iso(x).slice(0, 7), nombre: x.toLocaleDateString('es-MX', { month: 'short' }).replace('.', ''), largo: x.toLocaleDateString('es-MX', { month: 'long' }) }); }
  return r;
}

// ===== Lo que conviene atender =====
function vigentes() { return tabla('expedientes').filter(function (e) { return e.estado === 'confirmado' || e.estado === 'en_viaje'; }).map(verExp); }
function reservasDe(id) { return de('reservas', 'expediente_id', id).filter(function (r) { return r.estado !== 'cancelada'; }).map(verRes); }
function viajeros(id) { return de('expediente_pasajeros', 'expediente_id', id).map(function (x) { return uno('pasajeros', x.pasajero_id); }).filter(Boolean); }
function porVencer(p, e) { return p.pasaporte_vence && p.pasaporte_vence < masDias(e.fecha_fin || e.fecha_inicio || hoy(), 180); }
function masDias(f, n) { var p = f.split('-').map(Number); return iso(new Date(p[0], p[1] - 1, p[2] + n)); }

/** Revisión de un viaje: qué está listo y qué falta. */
function revision(e) {
  var r = reservasDe(e.id), ok = r.filter(function (x) { return x.estado === 'confirmada'; }).length, v = viajeros(e.id), con = v.filter(function (p) { return p.pasaporte_numero; }).length, mal = v.filter(function (p) { return porVencer(p, e); }).length;
  return [
    { t: 'Reservas confirmadas', v: ok + ' de ' + r.length, e: r.length && ok === r.length ? 'bien' : 'falta' },
    { t: 'Pagado por el cliente', v: pct(e.pagado, e.total) + '%', e: e.saldo <= 0 ? 'bien' : 'falta' },
    { t: 'Pagado a proveedores', v: pct(e.pagadoProv, e.costo) + '%', e: r.every(function (x) { return x.saldo <= 0; }) ? 'bien' : 'falta' },
    { t: 'Pasaportes', v: mal ? plural(mal, 'por vencer', 'por vencer') : con + ' de ' + v.length, e: mal ? 'falta' : v.length && con === v.length ? 'bien' : 'nada' }
  ];
}
function revisionHtml(e) { return '<ul class="revision">' + revision(e).map(function (x) { return '<li class="' + x.e + '">' + icono(x.e === 'bien' ? 'bien' : x.e === 'falta' ? 'alerta' : 'punto') + '<span>' + x.t + '</span><span>' + x.v + '</span></li>'; }).join('') + '</ul>'; }

function porHacer() {
  var h = hoy(), l = [], pon = function (nivel, destino, t, d, der, ruta, f) { l.push({ n: nivel, z: destino, t: t, d: d, r: der, a: ruta, f: f || '9999' }); };
  porPagar().forEach(function (r) {
    if (r.saldo > 0 && r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7)) pon(r.fecha_limite_pago < h ? 1 : 2, r.exp.destino, (r.fecha_limite_pago < h ? 'Pago vencido a ' : 'Pagar a ') + (r.proveedor || 'proveedor sin nombre'), r.descripcion + ', ' + r.exp.folio, dinero(r.saldo) + '<div class="' + (r.fecha_limite_pago < h ? 'rojo' : 'menor') + '">' + cuando(r.fecha_limite_pago) + '</div>', 'expediente/' + r.expediente_id, r.fecha_limite_pago);
  });
  tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).forEach(function (e) {
    if (e.saldo > 0 && e.fecha_inicio && e.fecha_inicio <= hoy(15)) pon(e.fecha_inicio <= hoy(3) ? 1 : 2, e.destino, 'Cobrar a ' + e.cliente, e.destino + ', ' + (e.fecha_inicio >= h ? 'sale ' : 'salió ') + cuando(e.fecha_inicio), dinero(e.saldo), 'expediente/' + e.id, e.fecha_inicio);
    if (e.estado !== 'confirmado' || !e.fecha_inicio) return;
    if (e.fecha_inicio >= h && e.fecha_inicio <= hoy(30)) reservasDe(e.id).forEach(function (r) { if (r.estado === 'pendiente') pon(e.fecha_inicio <= hoy(7) ? 1 : 2, e.destino, 'Confirmar ' + r.descripcion, e.cliente + ', sale ' + cuando(e.fecha_inicio), esc(r.proveedor), 'expediente/' + e.id, e.fecha_inicio); });
    viajeros(e.id).forEach(function (p) { if (porVencer(p, e)) pon(2, e.destino, 'Revisar pasaporte de ' + p.nombre, e.destino + ', sale ' + cuando(e.fecha_inicio), 'Vence ' + breve(p.pasaporte_vence), 'cliente/' + e.cliente_id, e.fecha_inicio); });
  });
  tabla('cotizaciones').forEach(function (c) {
    if (c.estado === 'enviada' && c.vigencia && c.vigencia <= hoy(4)) pon(2, c.destino, 'Dar seguimiento a ' + nombreDe('clientes', c.cliente_id), c.folio + ' ' + c.destino, dinero(verCot(c).precio) + '<div class="menor">' + (c.vigencia < h ? 'venció ' : 'vence ') + cuando(c.vigencia) + '</div>', 'cotizacion/' + c.id, c.vigencia);
    if (c.estado === 'borrador') pon(3, c.destino, 'Terminar y enviar ' + c.folio, nombreDe('clientes', c.cliente_id) + ', ' + c.destino, dinero(verCot(c).precio), 'cotizacion/' + c.id);
  });
  return l.sort(function (a, b) { return a.n - b.n || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });
}
function tareasHtml(l) { return '<ul class="tareas">' + l.map(function (x) { return '<li>' + ir(x.a, etiqueta(x.z) + '<div><b>' + esc(x.t) + '</b><span class="menor">' + esc(x.d) + '</span></div><div class="der">' + x.r + '</div>') + '</li>'; }).join('') + '</ul>'; }

/** Calendario de las próximas semanas: cada viaje ocupa sus días. */
function agenda() {
  var ini = hoy(-3), total = 63, fin = hoy(60);
  var l = vigentes().filter(function (e) { return e.fecha_inicio && e.fecha_inicio <= fin && (e.fecha_fin || e.fecha_inicio) >= ini; }).sort(por('fecha_inicio'));
  if (!l.length) return '<p class="vacio">No hay viajes en los próximos dos meses.</p>';
  var marcas = '';
  for (var i = 0; i < total; i += 7) { if (i !== 0 && Math.abs(i - 3) > 3) marcas += '<i style="left:' + i / total * 100 + '%">' + breve(masDias(ini, i)) + '</i>'; }
  marcas += '<i class="hoy" style="left:' + 3 / total * 100 + '%">Hoy</i>';
  return '<div class="agenda"><div><div class="semanas">' + marcas + '</div>' + l.map(function (e) {
    var a = Math.max(0, dias(ini, e.fecha_inicio)), b = Math.min(total, dias(ini, e.fecha_fin || e.fecha_inicio) + 1), reves = a > total * .58;
    var ancho = (b - a) / total * 100, texto = '<span><b>' + esc(e.destino.split(/[,:(]/)[0]) + '</b> ' + esc(e.cliente) + (e.estado === 'en_viaje' ? ', de viaje' : '') + '</span>';
    // La barra mide lo que dura el viaje; el nombre va del lado donde hay espacio.
    var caja = reves ? 'right:' + (100 - b / total * 100) + '%;left:0' : 'left:' + a / total * 100 + '%;right:0', zona = reves ? b / total * 100 : 100 - a / total * 100;
    return '<div class="renglon">' + ir('expediente/' + e.id, '<i style="width:' + ancho / zona * 100 + '%"></i>' + texto, (e.estado === 'en_viaje' ? 'viajando ' : '') + (reves ? 'al-reves' : ''), 'style="' + tinta(e.destino) + ';' + caja + '" data-tip="' + esc(e.folio + ' ' + e.destino + '\n' + rango(e)) + '"') + '</div>';
  }).join('') + '</div></div>';
}

function boleto(e, titulo, acciones, nivel) {
  var h = hoy(), sale = e.fecha_inicio, enViaje = e.estado === 'en_viaje' || (sale && sale <= h && e.fecha_fin >= h), d = sale ? dias(h, sale) : null;
  var cuenta = e.estado === 'cancelado' ? 'Cancelado' : e.estado === 'terminado' ? 'Terminado' : enViaje ? 'Viajando' + (e.fecha_fin ? '<small>regresa ' + cuando(e.fecha_fin) + '</small>' : '') : d == null ? 'Sin fecha' : d < 0 ? 'Ya salió' : d === 0 ? 'Sale hoy' : d + '<small>' + (d === 1 ? 'día' : 'días') + ' para salir</small>';
  return '<section class="boleto" style="' + tinta(e.destino) + '"><div class="vista">' + escena(e.destino) + '<div><p>' + titulo + '</p><h' + nivel + '>' + esc(e.destino) + '</h' + nivel + '><p>' + ir('cliente/' + e.cliente_id, esc(e.cliente)) + ', ' + plural(viajeros(e.id).length, 'pasajero', 'pasajeros') + '<br>' + rango(e) + '</p><div class="acciones">' + acciones + '</div></div></div>' +
    '<div class="talon">' + etiqueta(e.destino, 'colgada') + '<div class="cuenta"' + (/^\d/.test(cuenta) ? '' : ' style="font-size:30px"') + '>' + cuenta + '</div>' + revisionHtml(e) + '</div></section>';
}
function tarjetaViaje(e) {
  var r = reservasDe(e.id), ok = r.filter(function (x) { return x.estado === 'confirmada'; }).length;
  return ir('expediente/' + e.id, '<div class="foto">' + escena(e.destino) + etiqueta(e.destino) + '</div><div class="det"><div><h3>' + esc(e.destino) + '</h3><p>' + esc(e.cliente) + '</p><p class="menor">' + esc(e.folio) + ' ' + insignia('estado_expediente', e.estado) + '</p><p class="menor">' + fecha(e.fecha_inicio) + (e.fecha_inicio && e.estado === 'confirmado' ? ', ' + cuando(e.fecha_inicio) : '') + '</p></div>' +
    medidor('Cobrado', dinero(e.pagado) + ' de ' + dinero(e.total), pct(e.pagado, e.total)) + medidor('Reservas confirmadas', ok + ' de ' + r.length, pct(ok, r.length)) + '</div>', 'viaje', 'style="' + tinta(e.destino) + '" data-busca="' + esc(plano([e.folio, e.cliente, e.destino].join(' '))) + '"');
}

// ===== Pantallas =====
var MENU = [['tablero', 'Tablero'], ['clientes', 'Clientes'], ['cotizaciones', 'Cotizaciones'], ['expedientes', 'Expedientes'], ['reservas', 'Reservas'], ['pagos', 'Pagos'], ['finanzas', 'Finanzas'], ['recordatorios', 'Recordatorios'], ['proveedores', 'Proveedores']];
var filtros = {};

var PANTALLAS = {
  tablero: function () {
    var h = hoy(), meses = ultimosMeses(6), vendidos = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp);
    var delMes = function (m) { return vendidos.filter(function (e) { return String(local(e.creado_en)).slice(0, 7) === m; }); };
    var ventas = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.total; }); }), util = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.utilidad; }); });
    var cambio = ventas[4] > 0 ? Math.round((ventas[5] - ventas[4]) / ventas[4] * 100) : null, cobrar = porCobrar(), pagar = porPagar().filter(function (r) { return r.saldo > 0; });
    var semana = pagar.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); });
    var abiertas = tabla('cotizaciones').filter(function (c) { return c.estado === 'borrador' || c.estado === 'enviada'; }).map(verCot);
    var proxima = vigentes().filter(function (e) { return e.estado === 'confirmado' && e.fecha_inicio >= h; }).sort(por('fecha_inicio'))[0], tareas = porHacer();
    var html = encabezado('Hola' + (sinNombre() ? '' : ', ' + esc((YO.nombre || '').split(' ')[0])), new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); }) + (tareas.length ? '. Tienes ' + plural(tareas.length, 'asunto por atender', 'asuntos por atender') + '.' : tabla('clientes').length ? '. Todo está al día.' : '')).replace('class="encabezado"', 'class="encabezado saludo"');
    if (!tabla('clientes').length) return html + bienvenida();
    if (proxima) html += boleto(proxima, 'Próxima salida', ir('expediente/' + proxima.id, 'Abrir expediente ' + esc(proxima.folio), 'boton sec'), 2);
    html += '<div class="cifras">' +
      cifra('Ventas de ' + meses[5].largo, dinero(ventas[5]), cambio == null ? plural(delMes(meses[5].clave).length, 'viaje vendido', 'viajes vendidos') : '<span class="' + (cambio >= 0 ? 'sube' : 'baja') + '" style="display:inline">' + (cambio >= 0 ? '+' : '−') + Math.abs(cambio) + '%</span> contra ' + meses[4].largo, 'expedientes') +
      cifra('Utilidad de ' + meses[5].largo, dinero(util[5]), ventas[5] ? Math.round(util[5] / ventas[5] * 1000) / 10 + '% de lo vendido' : 'Sin ventas este mes', YO.rol === 'duena' ? 'finanzas' : 'expedientes') +
      cifra('Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), plural(cobrar.length, 'viaje', 'viajes') + ' con saldo', 'pagos') +
      cifra('Por pagar esta semana', dinero(suma(semana, function (r) { return r.saldo; })), 'de ' + dinero(suma(pagar, function (r) { return r.saldo; })) + ' en total', 'reservas/7') + '</div>';
    html += '<div class="rejilla r32 par separa">' + tarjeta('Por atender', tareas.length ? tareasHtml(tareas.slice(0, 8)) + (tareas.length > 8 ? '<details><summary style="padding-top:10px">Ver ' + (tareas.length - 8) + ' más</summary>' + tareasHtml(tareas.slice(8)) + '</details>' : '') : '<p class="vacio">No hay pagos, cobros ni confirmaciones urgentes.</p>', 'abierta', false, '<small>Primero lo más urgente</small>') +
      '<div class="rejilla" style="align-content:start">' + tarjeta('Cotizaciones abiertas', '<p style="font:800 25px/1.2 var(--titulo)">' + dinero(suma(abiertas, function (c) { return c.precio; })) + '</p><p class="menor" style="margin-bottom:8px">en ' + plural(abiertas.length, 'propuesta', 'propuestas') + ' sin cerrar</p>' + lista(abiertas.sort(por('creado_en', true)).slice(0, 4).map(function (c) {
        return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b><div class="menor">' + esc(c.destino) + '</div></div><div>' + insignia('estado_cotizacion', c.estado) + '</div>', 'fila') + '</li>';
      }), 'No hay propuestas abiertas.')) + cumples() + '</div></div>';
    html += tarjeta('Calendario de viajes', agenda(), 'abierta separa', false, '<small>Próximos 60 días</small>');
    var destinos = {}; vendidos.forEach(function (e) { var d = e.destino.split(/[,:(]/)[0].trim(); destinos[d] = (destinos[d] || 0) + e.total; });
    html += '<div class="rejilla r2">' + tarjeta('Ventas por mes', columnasMes(meses, [{ nombre: 'Ventas', valores: ventas }], meses.map(function (m, i) { return m.largo + '\nVentas ' + dinero(ventas[i]) + '\nUtilidad ' + dinero(util[i]); })), '', false, '<small>Últimos seis meses</small>') +
      tarjeta('Destinos más vendidos', tendidas(Object.keys(destinos).map(function (d) { return [d, destinos[d], dinero(destinos[d])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6), 'Todavía no hay ventas.')) + '</div>';
    return html;
  },

  clientes: function () {
    var h = hoy(), saldoT = 0, conViaje = 0, canales = {};
    var filas = tabla('clientes').slice().sort(por('nombre')).map(function (c) {
      var v = de('expedientes', 'cliente_id', c.id).filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp), saldo = suma(v, function (e) { return Math.max(0, e.saldo); }), total = suma(v, function (e) { return e.total; });
      var prox = v.filter(function (e) { return e.fecha_inicio >= h; }).sort(por('fecha_inicio'))[0], ult = v.filter(function (e) { return e.fecha_inicio < h; }).sort(por('fecha_inicio', true))[0];
      saldoT += saldo; if (prox) conViaje++; var k = c.canal_origen || 'Sin registrar'; canales[k] = (canales[k] || 0) + 1;
      return '<tr data-busca="' + esc(plano([c.nombre, c.telefono, c.correo].join(' '))) + '">' + td('<div class="quien"><div>' + ir('cliente/' + c.id, esc(c.nombre)) + '<div class="menor">' + esc(c.telefono || c.correo || 'Sin contacto') + '</div></div></div>') +
        td(prox ? '<div class="quien">' + etiqueta(prox.destino) + '<div>' + esc(prox.destino) + '<div class="menor">Sale ' + cuando(prox.fecha_inicio) + '</div></div></div>' : ult ? '<span class="menor">Viajó a ' + esc(ult.destino) + '</span>' : '<span class="menor">Sin viajes</span>') + td(v.length, 'num') + td(dinero(total), 'num') + td(saldo > 0 ? '<span class="ambar">' + dinero(saldo) + '</span>' : '<span class="menor">Al corriente</span>', 'num') + '</tr>';
    });
    var repiten = tabla('clientes').filter(function (c) { return de('expedientes', 'cliente_id', c.id).length > 1; }).length;
    return encabezado('Clientes', 'Quiénes son, a dónde van y cuánto deben', ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton')) +
      '<div class="cifras">' + cifra('Clientes', filas.length, plural(tabla('pasajeros').length, 'pasajero registrado', 'pasajeros registrados')) + cifra('Con viaje próximo', conViaje, pct(conViaje, filas.length) + '% de tus clientes') + cifra('Han vuelto a comprar', repiten, 'dos viajes o más') + cifra('Deben', dinero(saldoT), 'entre todos sus viajes') + '</div>' +
      '<div class="rejilla r32"><div>' + buscador('Nombre, teléfono o correo') + tablaHtml(['Cliente', 'Próximo viaje', '>Viajes', '>Ha comprado', '>Debe'], filas, 'Todavía no hay clientes.') + '</div><div class="rejilla">' +
      tarjeta('Cómo llegaron', tendidas(Object.keys(canales).map(function (k) { return [k, canales[k], plural(canales[k], 'cliente', 'clientes')]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Sin datos todavía.')) + cumples() + '</div></div>';
  },

  'cliente-nuevo': function () {
    return encabezado('Nuevo cliente', 'También queda como primer pasajero de sus viajes.') + '<div style="max-width:660px">' + tarjeta('Datos del cliente', formaCliente({}, 'crearCliente', 'Guardar cliente', 'data-despues="cliente"')) + '</div>';
  },

  cliente: function (id) {
    var c = uno('clientes', id); if (!c) return noEsta();
    var pasajeros = de('pasajeros', 'cliente_id', id).sort(por('creado_en')), h = hoy();
    var exps = de('expedientes', 'cliente_id', id).map(verExp).sort(por('fecha_inicio', true)), cots = de('cotizaciones', 'cliente_id', id).map(verCot).sort(por('creado_en', true));
    var activos = exps.filter(function (e) { return e.estado !== 'cancelado'; }), prox = activos.filter(function (e) { return e.fecha_inicio >= h; }).pop(), saldo = suma(activos, function (e) { return Math.max(0, e.saldo); });
    var filasPax = pasajeros.map(function (p) {
      var f = 'pax-' + p.id, a = ' form="' + f + '" ';
      return '<tr>' + td('<input' + a + 'name="nombre" aria-label="Nombre" required value="' + esc(p.nombre) + '" style="min-width:140px">') + td('<input' + a + 'name="fecha_nacimiento" aria-label="Nacimiento" type="date" value="' + esc(p.fecha_nacimiento) + '">') +
        td('<input' + a + 'name="pasaporte_numero" aria-label="Pasaporte" placeholder="Sin capturar" value="' + esc(p.pasaporte_numero) + '" style="min-width:104px">') + td('<input' + a + 'name="pasaporte_vence" aria-label="Vence" type="date" class="' + (p.pasaporte_vence && p.pasaporte_vence < hoy(180) ? 'rojo' : '') + '" value="' + esc(p.pasaporte_vence) + '">') +
        td(formaFila(f, 'editarPasajero', p) + boton('Quitar', 'quitarPasajero', { id: p.id }, 'liga tenue', 'data-confirma="¿Quitar a ' + esc(p.nombre) + ' de este cliente y de sus viajes?"')) + '</tr>';
    });
    return '<div class="encabezado"><div class="quien">' + '<div><h1>' + esc(c.nombre) + '</h1><p>' + [c.telefono, c.correo].filter(Boolean).map(esc).join(', ') + '</p></div></div><div class="acciones">' + contacto(c) + ir('cotizacion-nueva/' + id, icono('mas') + 'Nueva cotización', 'boton') + '</div></div>' +
      '<div class="cifras">' + cifra('Ha comprado', dinero(suma(activos, function (e) { return e.total; })), plural(activos.length, 'viaje', 'viajes')) + cifra('Debe', dinero(saldo), saldo > 0 ? 'de viajes vendidos' : 'Está al corriente', '', saldo > 0 ? 'ambar' : '') +
      cifra('Próximo viaje', prox ? esc(prox.destino.split(/[,:(]/)[0]) : 'Ninguno', prox ? 'Sale ' + cuando(prox.fecha_inicio) : 'Buen momento para proponerle uno', prox ? 'expediente/' + prox.id : '') + cifra('Llegó por', esc(c.canal_origen || 'Sin registrar'), 'Cliente desde ' + fecha(local(c.creado_en))) + '</div>' +
      '<div class="rejilla r32"><div class="rejilla">' + (exps.length ? '<section><h2 style="font-size:19px;margin-bottom:12px">Sus viajes</h2><div class="viajes">' + exps.map(tarjetaViaje).join('') + '</div></section>' : '') +
      tarjeta('Pasajeros', tablaHtml(['Nombre', 'Nacimiento', 'Pasaporte', 'Vence', ''], filasPax, 'Sin pasajeros.', 'editable') + '<div class="cuerpo"><details' + (pendientes()['pax-nuevo'] ? ' open' : '') + '><summary>Agregar pasajero</summary>' +
        forma('pax-nuevo', 'crearPasajero', { cliente_id: id }, 3, campo('Nombre', 'nombre', '', 'required', 'todo') + campoFecha('Nacimiento', 'fecha_nacimiento') + campo('Pasaporte', 'pasaporte_numero') + campoFecha('Vence', 'pasaporte_vence') + enviar('Agregar pasajero', 'sec')) + '</details>' +
        '<p class="menor" style="margin-top:10px">En rojo, los pasaportes que vencen en menos de 6 meses.</p></div>', '', true) +
      tarjeta('Cotizaciones', tablaHtml(['Folio', 'Destino', 'Estado', '>Precio', 'Fecha'], cots.map(function (q) {
        return '<tr>' + td(ir('cotizacion/' + q.id, esc(q.folio)) + (q.version > 1 ? ' <span class="menor">v' + q.version + '</span>' : ''), 'nr') + td('<div class="quien">' + etiqueta(q.destino) + esc(q.destino) + '</div>') + td(insignia('estado_cotizacion', q.estado)) + td(dinero(q.precio), 'num') + td(fecha(local(q.creado_en)), 'nr') + '</tr>';
      }), 'Sin cotizaciones.'), '', true) + '</div>' + tarjeta('Datos del cliente', formaCliente(c, 'editarCliente', 'Guardar cambios')) + '</div>';
  },

  cotizaciones: function () {
    var modo = filtros.cotizaciones || 'columnas', l = tabla('cotizaciones').map(verCot).sort(por('creado_en', true)), h = hoy();
    var de_ = function (e) { return l.filter(function (c) { return c.estado === e; }); }, total = function (x) { return suma(x, function (c) { return c.precio; }); };
    var ab = de_('borrador').concat(de_('enviada')), cerr = de_('aceptada').length + de_('rechazada').length, vend = de_('aceptada'), porv = de_('enviada').filter(function (c) { return c.vigencia && c.vigencia <= hoy(4); });
    var html = encabezado('Cotizaciones', 'De la primera propuesta al viaje vendido', ir('cotizacion-nueva', icono('mas') + 'Nueva cotización', 'boton')) +
      '<div class="cifras">' + cifra('En juego', dinero(total(ab)), plural(ab.length, 'propuesta abierta', 'propuestas abiertas')) + cifra('Se cierran', cerr ? pct(vend.length, cerr) + '%' : 'Sin datos', cerr ? vend.length + ' de ' + cerr + ' respondidas' : 'Aún no hay respuestas') +
      cifra('Margen promedio', total(vend) ? Math.round(suma(vend, function (c) { return c.margen; }) / total(vend) * 1000) / 10 + '%' : 'Sin datos', 'en las aceptadas') + cifra('Por vencer', porv.length, 'enviadas, en 4 días o menos', '', porv.length ? 'ambar' : '') + '</div>' +
      buscador('Folio, cliente o destino', fichas('cotizaciones', [['columnas', 'Por etapa'], ['tabla', 'En lista']], modo));
    if (modo === 'tabla') return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Precio', '>Margen'], l.map(function (c) {
      return '<tr data-busca="' + busca(c) + '">' + td(ir('cotizacion/' + c.id, esc(c.folio)) + (c.version > 1 ? ' <span class="menor">v' + c.version + '</span>' : ''), 'nr') + td('<div class="quien">' + esc(c.cliente) + '</div>') + td('<div class="quien">' + etiqueta(c.destino) + esc(c.destino) + '</div>') + td(fecha(c.fecha_inicio), 'nr') + td(insignia('estado_cotizacion', c.estado)) + td(dinero(c.precio), 'num') + td(dinero(c.margen) + (c.pct != null ? '<div class="menor">' + c.pct + '%</div>' : ''), 'num') + '</tr>';
    }), 'No hay cotizaciones.');
    return html + '<div class="columnas">' + [['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas']].map(function (k) {
      var x = de_(k[0]), viva = k[0] === 'borrador' || k[0] === 'enviada', muestra = viva ? x : x.slice(0, 4);
      return '<section class="columna"><header><h2>' + k[1] + ' ' + x.length + '</h2><span class="menor">' + corto(total(x)) + '</span></header><ul>' + (muestra.map(function (c) {
        return '<li data-busca="' + busca(c) + '">' + ir('cotizacion/' + c.id, '<div class="foto">' + escena(c.destino) + '</div><div class="det"><b>' + esc(c.destino) + '</b>' + esc(c.cliente) + '<div class="menor">' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + ', ' + (c.fecha_inicio ? 'sale ' + breve(c.fecha_inicio) : 'sin fecha') + '</div><div class="pie"><strong>' + dinero(c.precio) + '</strong><span class="menor">' + (c.pct != null ? c.pct + '% margen' : 'sin precio') + '</span></div>' +
          (viva && c.vigencia ? '<div class="' + (c.vigencia < h ? 'rojo' : c.vigencia <= hoy(4) ? 'ambar' : 'menor') + '">' + (c.vigencia < h ? 'Venció ' : 'Vence ') + cuando(c.vigencia) + '</div>' : '') + '</div>', 'cot') + '</li>';
      }).join('') || '<li class="vacio">Ninguna</li>') + '</ul>' + (x.length > muestra.length ? '<p class="menor" style="padding:10px 5px 0">Hay ' + (x.length - muestra.length) + ' más. Elige En lista para verlas.</p>' : '') + '</section>';
    }).join('') + '</div>';
  },

  'cotizacion-nueva': function (cliente) {
    var cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre, c.telefono || c.correo]; });
    if (!cl.length) return encabezado('Nueva cotización') + tarjeta('Primero registra un cliente', '<p style="margin-bottom:12px">Cada cotización es para un cliente.</p>' + ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton'));
    return encabezado('Nueva cotización', 'Después agregas los vuelos, hoteles y demás servicios.') + '<div style="max-width:800px">' + tarjeta('Datos del viaje',
      forma('cot-nueva', 'crearCotizacion', {}, 3, selector('Cliente', 'cliente_id', cl, cliente, 'Elige un cliente', 'todo', 'required') + camposViaje({ adultos: 2, menores: 0, vigencia: hoy(7) }) + enviar('Crear y agregar servicios'), 'data-despues="cotizacion"')) + '</div>';
  },

  cotizacion: function (id) {
    var base = uno('cotizaciones', id); if (!base) return noEsta();
    var c = verCot(base), editable = c.estado === 'borrador' || c.estado === 'enviada', provs = proveedores(), gente = c.adultos + c.menores;
    var servicios = de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')), e = de('expedientes', 'cotizacion_id', id)[0];
    var botones = ir('imprimir/' + id, 'Vista para el cliente', 'boton sec') + boton('Duplicar como nueva versión', 'duplicarCotizacion', { id: id }, null, 'data-despues="cotizacion"');
    if (c.estado === 'borrador') botones += boton('Marcar enviada', 'estadoCotizacion', { id: id, estado: 'enviada' });
    if (editable) botones += boton('Rechazada', 'estadoCotizacion', { id: id, estado: 'rechazada' }, 'boton peligro');
    if (c.estado === 'rechazada') botones += boton('Reabrir', 'estadoCotizacion', { id: id, estado: 'borrador' });
    if (editable) botones += boton('Cliente aceptó', 'aceptarCotizacion', { id: id }, 'boton', 'data-despues="expediente" data-confirma="¿El cliente aceptó? Se creará el expediente con una reserva por cada servicio."');
    if (e) botones += ir('expediente/' + e.id, 'Ver expediente ' + esc(e.folio), 'boton');
    var no = editable ? '' : ' disabled', tipos = {};
    servicios.forEach(function (s) { tipos[s.tipo] = (tipos[s.tipo] || 0) + s.cantidad * s.precio_unitario; });
    var filas = servicios.map(function (s) {
      var f = 'serv-' + s.id, a = ' form="' + f + '"' + no + ' ';
      return '<tr>' + td('<select' + a + 'name="tipo" aria-label="Tipo" style="min-width:88px">' + opciones(ETQ.tipo_servicio, s.tipo) + '</select>') + td('<input' + a + 'name="descripcion" aria-label="Descripción" required value="' + esc(s.descripcion) + '" title="' + esc(s.descripcion) + '" style="min-width:190px">') +
        td('<select' + a + 'name="proveedor_id" aria-label="Proveedor">' + opciones(provs, s.proveedor_id, 'Sin proveedor') + '</select>') + td('<input' + a + 'name="fecha" aria-label="Fecha" type="date" value="' + esc(s.fecha) + '">') +
        td('<input' + a + 'name="cantidad" aria-label="Cantidad" type="number" step="any" min="0.01" required value="' + s.cantidad + '" style="min-width:46px">') + td('<input' + a + 'name="costo_unitario" aria-label="Costo unitario" type="number" step="0.01" min="0" required value="' + s.costo_unitario + '" style="min-width:76px">') +
        td('<input' + a + 'name="precio_unitario" aria-label="Precio unitario" type="number" step="0.01" min="0" required value="' + s.precio_unitario + '" style="min-width:76px">') + td(dinero(s.cantidad * s.precio_unitario), 'num') +
        td(editable ? formaFila(f, 'editarServicio', s) + boton('Quitar', 'quitarServicio', { id: s.id }, 'liga tenue', 'data-confirma="¿Quitar este servicio de la cotización?"') : '') + '</tr>';
    });
    var html = '<section class="boleto" style="' + tinta(c.destino) + '"><div class="vista">' + escena(c.destino) + '<div><p>Cotización ' + esc(c.folio) + (c.version > 1 ? ', versión ' + c.version : '') + '</p><h1>' + esc(c.destino) + '</h1><p>Para ' + ir('cliente/' + c.cliente_id, esc(c.cliente)) + ', ' + personas(c) + '<br>' + rango(c) + '</p></div></div>' +
      '<div class="talon">' + etiqueta(c.destino, 'colgada') + '<p class="menor">Precio al cliente</p><div class="cuenta" style="font-size:32px;margin:3px 0">' + dinero(c.precio) + '</div><p class="menor">' + (gente && c.precio ? dinero(c.precio / gente) + ' por persona' : 'Agrega servicios para calcularlo') + '</p><div class="partida" style="margin:14px 0 8px" data-tip="' + esc('Costo ' + dinero(c.costo) + '\nMargen ' + dinero(c.margen)) + '">' + (c.precio > 0 ? '<i style="width:' + pct(c.costo, c.precio) + '%"></i><i class="dos" style="flex:1"></i>' : '') + '</div>' +
      '<ul class="revision" style="margin:0"><li style="grid-template-columns:1fr auto"><span>Costo con proveedores</span><span>' + dinero(c.costo) + '</span></li><li style="grid-template-columns:1fr auto"><b class="' + (c.margen < 0 ? 'rojo' : '') + '">Margen</b><span><b>' + dinero(c.margen) + '</b>' + (c.pct != null ? ' (' + c.pct + '%)' : '') + '</span></li></ul></div></section>';
    html += pasos([['Borrador', 'borrador'], ['Enviada', 'enviada'], c.estado === 'rechazada' ? ['Rechazada', 'rechazada'] : ['Aceptada', 'aceptada'], ['Viaje creado', 'viaje']], c.estado === 'aceptada' ? 'viaje' : c.estado) + '<div class="acciones separa">' + botones + '</div>';
    html += tarjeta('Servicios', tablaHtml(['Tipo', 'Descripción', 'Proveedor', 'Fecha', '>Cant.', '>Costo unit.', '>Precio unit.', '>Subtotal', ''], filas, 'Agrega el primer servicio abajo.', 'editable') + (editable ? '<div class="cuerpo">' +
      forma('serv-nuevo', 'crearServicio', { cotizacion_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'hotel') + campo('Descripción', 'descripcion', '', 'required placeholder="Hotel 5 noches, todo incluido"', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') +
        campoFecha('Fecha', 'fecha', c.fecha_inicio) + campo('Cantidad', 'cantidad', 1, 'type="number" step="any" min="0.01" required') + campoDinero('Costo unitario', 'costo_unitario', '') + campoDinero('Precio unitario', 'precio_unitario', '') + enviar(icono('mas') + 'Agregar servicio')) +
      (provs.length ? '' : '<p class="menor" style="margin-top:10px">Da de alta tus proveedores en ' + ir('proveedores', 'Proveedores') + ' para elegirlos aquí.</p>') + '</div>' : ''), 'separa', true, '<small>' + plural(servicios.length, 'servicio', 'servicios') + '</small>');
    html += '<div class="rejilla r32">' + tarjeta('Datos del viaje', editable ? forma('cot-datos', 'editarCotizacion', { id: id, v: c.actualizado_en }, 3, camposViaje(c) + enviar('Guardar datos', 'sec')) :
      '<dl class="datos"><div><dt>Fechas</dt><dd>' + rango(c) + '</dd></div><div><dt>Pasajeros</dt><dd>' + personas(c) + '</dd></div><div style="grid-column:1/-1"><dt>Notas</dt><dd style="white-space:pre-line;font-weight:400">' + esc(c.notas || 'Sin notas') + '</dd></div></dl>') +
      '<div class="rejilla">' + tarjeta('En qué se va el precio', tendidas(Object.keys(tipos).map(function (t) { return [ETQ.tipo_servicio[t], tipos[t], dinero(tipos[t])]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Todavía no hay servicios.')) + versiones(c) + '</div></div>';
    return html;
  },

  imprimir: function (id) {
    var base = uno('cotizaciones', id); if (!base) return noEsta();
    var c = verCot(base), a = uno('agencia', 'agencia') || {}, gente = c.adultos + c.menores, noches = c.fecha_inicio && c.fecha_fin ? dias(c.fecha_inicio, c.fecha_fin) : 0;
    return '<div class="no-imprimir encabezado" style="max-width:800px;margin:0 auto 14px">' + ir('cotizacion/' + id, 'Volver a la cotización') + '<button type="button" class="boton" data-imprimir>Imprimir o guardar PDF</button></div>' + (sinAgencia() ? '<p class="no-imprimir error" style="max-width:800px;margin:0 auto 14px">Esta cotización todavía dice “Mi agencia”. ' + (YO.rol === 'duena' ? 'Pon el nombre de tu agencia en ' + ir('configuracion', 'Configuración') + ' antes de mandarla.' : 'Pide a la dueña que ponga el nombre en Configuración.') + '</p>' : '') +
      '<article class="papel">' + membrete(a, '<strong>Cotización ' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + '</strong><div class="menor">' + fecha(local(c.creado_en)) + '</div>' + (c.vigencia ? '<div class="menor">Vigente hasta ' + fecha(c.vigencia) + '</div>' : '') ) +
      '<div class="portada" style="' + tinta(c.destino) + '">' + escena(c.destino) + '<h1>' + esc(c.destino) + '</h1></div><div class="int"><dl><div><dt>Preparada para</dt><dd>' + esc(c.cliente) + '</dd></div><div><dt>Salida</dt><dd>' + (c.fecha_inicio ? fecha(c.fecha_inicio) : 'Por definir') + '</dd></div><div><dt>Regreso</dt><dd>' + (c.fecha_fin ? fecha(c.fecha_fin) : 'Por definir') + (noches > 0 ? '<div class="menor" style="font-weight:400">' + plural(noches, 'noche', 'noches') + '</div>' : '') + '</dd></div><div><dt>Viajan</dt><dd>' + personas(c) + '</dd></div></dl>' +
      '<h2>Tu viaje incluye</h2>' + de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).map(function (s) {
        return '<div class="serv">' + redondo(s.tipo) + '<div><strong>' + esc(s.descripcion) + '</strong><div class="menor">' + ETQ.tipo_servicio[s.tipo] + (s.fecha ? ', ' + fecha(s.fecha) : '') + (s.cantidad !== 1 ? ', cantidad ' + s.cantidad : '') + '</div></div><div class="num">' + dinero(s.cantidad * s.precio_unitario) + '</div></div>';
      }).join('') + '<div class="total"><div>Precio total' + (gente > 1 && c.precio ? '<br>' + dinero(c.precio / gente) + ' por persona en promedio' : '') + '</div><div style="text-align:right"><b>' + dinero(c.precio) + '</b>pesos mexicanos</div></div>' + (c.notas ? '<div class="notas"><h2>Antes de reservar</h2>' + esc(c.notas) + '</div>' : '') +
      '<p class="menor" style="margin-top:22px">Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.</p></div></article>';
  },

  expedientes: function () {
    var f = filtros.expedientes || 'activos', modo = filtros.vistaExp || 'tarjetas', todos = tabla('expedientes').map(verExp), h = hoy();
    var grupo = { activos: function (e) { return e.estado === 'confirmado' || e.estado === 'en_viaje'; }, terminado: function (e) { return e.estado === 'terminado'; }, cancelado: function (e) { return e.estado === 'cancelado'; }, todos: function () { return true; } };
    var l = todos.filter(grupo[f]).sort(por('fecha_inicio', f !== 'activos')), act = todos.filter(grupo.activos), viajando = act.filter(function (e) { return e.estado === 'en_viaje'; });
    var html = encabezado('Expedientes', 'Los viajes vendidos. Se crean cuando el cliente acepta una cotización.') + '<div class="cifras">' + cifra('Viajes activos', act.length, dinero(suma(act, function (e) { return e.total; })) + ' vendidos') + cifra('Viajando ahora', viajando.length, viajando.length ? esc(viajando.map(function (e) { return e.destino.split(/[,:(]/)[0]; }).join(', ')) : 'Nadie está de viaje') +
      cifra('Salen en 30 días', act.filter(function (e) { return e.fecha_inicio >= h && e.fecha_inicio <= hoy(30); }).length, 'con reservas por revisar') + cifra('Utilidad esperada', dinero(suma(act, function (e) { return e.utilidad; })), 'de los viajes activos') + '</div>' +
      buscador('Folio, cliente o destino', fichas('expedientes', [['activos', 'Activos'], ['terminado', 'Terminados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']], f), '<span class="acciones empuja">' + fichas('vistaExp', [['tarjetas', 'Tarjetas'], ['tabla', 'Lista']], modo) + '</span>');
    if (!l.length) return html + '<p class="vacio">No hay expedientes aquí.</p>';
    if (modo === 'tarjetas') return html + '<div class="viajes">' + l.map(tarjetaViaje).join('') + '</div>';
    return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Total', '>Saldo', '>Utilidad'], l.map(function (e) {
      return '<tr data-busca="' + busca(e) + '">' + td(ir('expediente/' + e.id, esc(e.folio)), 'nr') + td('<div class="quien">' + esc(e.cliente) + '</div>') + td('<div class="quien">' + etiqueta(e.destino) + esc(e.destino) + '</div>') + td(fecha(e.fecha_inicio), 'nr') + td(insignia('estado_expediente', e.estado)) + td(dinero(e.total), 'num') + td('<span class="' + (e.saldo > 0 ? 'ambar' : '') + '">' + dinero(e.saldo) + '</span>', 'num') + td(dinero(e.utilidad), 'num') + '</tr>';
    }));
  },

  expediente: function (id) {
    var base = uno('expedientes', id); if (!base) return noEsta();
    var e = verExp(base), h = hoy(), provs = proveedores(), duena = YO.rol === 'duena', cl = uno('clientes', e.cliente_id) || {};
    var res = de('reservas', 'expediente_id', id).map(verRes).sort(por('fecha_servicio')), van = {};
    de('expediente_pasajeros', 'expediente_id', id).forEach(function (x) { van[x.pasajero_id] = 1; });
    var filas = res.map(function (r) {
      var f = 'res-' + r.id, a = ' form="' + f + '" ', vencida = r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0 && r.estado !== 'cancelada';
      return '<tr class="' + (r.estado === 'cancelada' ? 'apagada' : '') + '">' + td('<div class="quien" style="min-width:190px">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td('<select' + a + 'name="proveedor_id" aria-label="Proveedor">' + opciones(provs, r.proveedor_id, 'Sin proveedor') + '</select>') +
        td('<input' + a + 'name="localizador" aria-label="Localizador" placeholder="Clave" value="' + esc(r.localizador) + '" style="min-width:88px">') + td('<select' + a + 'name="estado" aria-label="Estado" style="min-width:104px">' + opciones(ETQ.estado_reserva, r.estado) + '</select>') +
        td('<input' + a + 'name="costo" aria-label="Costo" type="number" step="0.01" min="0" required value="' + r.costo + '" style="min-width:68px">') + td('<input' + a + 'name="fecha_servicio" aria-label="Fecha del servicio" type="date" value="' + esc(r.fecha_servicio) + '">') +
        td('<input' + a + 'name="fecha_limite_pago" aria-label="Límite de pago" type="date" class="' + (vencida ? 'rojo' : '') + '" value="' + esc(r.fecha_limite_pago) + '">') + td(r.saldo > 0 ? dinero(r.saldo) : '<span class="verde">Pagado</span>', 'num') + td(formaFila(f, 'editarReserva', r)) + '</tr>';
    });
    var html = boleto(e, 'Expediente ' + esc(e.folio) + ' ' + insignia('estado_expediente', e.estado), ir('itinerario/' + id, icono('tour') + 'Itinerario', 'boton sec') + contacto(cl) + (e.cotizacion_id ? ir('cotizacion/' + e.cotizacion_id, 'Ver cotización', 'boton sec') : ''), 1);
    html += '<div class="cifras">' + cifra('Total de la venta', dinero(e.total), tabla('perfiles').length > 1 ? 'Vendió ' + esc(nombreDe('perfiles', e.asesor_id) || 'sin asesor') : plural(res.length, 'reserva', 'reservas')) + cifra('Pagado por el cliente', dinero(e.pagado), pista(pct(e.pagado, e.total))) + cifra('Debe el cliente', dinero(e.saldo), e.saldo > 0 ? 'de ' + dinero(e.total) : 'Viaje liquidado', '', e.saldo > 0 ? 'ambar' : '') +
      cifra('Utilidad estimada', dinero(e.utilidad), 'Proveedores: ' + dinero(e.pagadoProv) + ' de ' + dinero(e.costo)) + '</div>';
    html += tarjeta('Reservas con proveedores', tablaHtml(['Servicio', 'Proveedor', 'Localizador', 'Estado', '>Costo', 'Fecha', 'Límite de pago', '>Por pagar', ''], filas, 'Sin reservas.', 'editable') + '<div class="cuerpo"><details' + (pendientes()['res-nueva'] ? ' open' : '') + '><summary>Agregar otra reserva</summary>' +
      forma('res-nueva', 'crearReserva', { expediente_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'otro') + campo('Descripción', 'descripcion', '', 'required', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') + campoDinero('Costo', 'costo', '') + campo('Precio al cliente', 'precio', '', 'type="number" step="0.01" min="0" inputmode="decimal"') + campoFecha('Fecha del servicio', 'fecha_servicio') + campoFecha('Límite de pago', 'fecha_limite_pago') + enviar('Agregar reserva', 'sec')) + '</details></div>', 'separa', true);
    if (duena) html += gananciaViaje(e, res);
    var pc = de('pagos_cliente', 'expediente_id', id).sort(por('fecha')), pp = [];
    res.forEach(function (r) { de('pagos_proveedor', 'reserva_id', r.id).forEach(function (p) { pp.push(Object.assign({ detalle: r.descripcion }, p)); }); });
    var pagables = res.filter(function (r) { return r.estado !== 'cancelada' && r.saldo > 0; }), vivas = res.filter(function (r) { return r.estado !== 'cancelada'; });
    html += '<div class="rejilla r2">' +
      tarjeta('Pagos del cliente', pagos(pc, 'quitarPagoCliente') + '<div class="arriba">' + forma('pago-cliente', 'crearPagoCliente', { expediente_id: id }, 2,
        campo('Monto', 'monto', e.saldo > 0 ? e.saldo : '', 'type="number" step="0.01" min="0.01" inputmode="decimal" required') + camposPago('Folio de transferencia, recibo') + enviar('Registrar pago'), 'data-tope="' + e.saldo + '"') + '</div>') +
      tarjeta('Pagos a proveedores', pagos(pp.sort(por('fecha')), duena && 'quitarPagoProveedor') + '<div class="arriba">' + (!duena ? '<p class="menor">Solo la dueña registra pagos a proveedores.</p>' : !pagables.length ? '<p class="menor">No queda nada por pagar a proveedores en este viaje.</p>' :
        forma('pago-proveedor', 'crearPagoProveedor', {}, 2, selector('Reserva', 'reserva_id', pagables.map(function (r) { return [r.id, r.descripcion + ' (por pagar ' + dinero(r.saldo) + ')']; }), '', undefined, 'todo', 'required') +
          campo('Monto', 'monto', '', 'type="number" step="0.01" min="0.01" inputmode="decimal" required') + camposPago('') + enviar('Registrar pago a proveedor'))) + '</div>') +
      '<div class="rejilla" style="align-content:start">' + tarjeta('Itinerario', '<div class="traer"><span>' + (partesViaje(id).length ? 'El itinerario para los viajeros ya está empezado.' : 'Arma el itinerario que recibe cada viajero.') + '</span>' + ir('itinerario/' + id, partesViaje(id).length ? 'Abrir itinerario' : 'Preparar itinerario', 'boton') + '</div>' + (vivas.length ? '<ol class="itinerario">' + vivas.map(function (r) { return '<li><time>' + breve(r.fecha_servicio) + '</time>' + redondo(r.tipo) + '<div><b>' + esc(r.descripcion) + '</b><div class="menor">' + esc(r.proveedor || 'Sin proveedor') + (r.localizador ? ', clave ' + esc(r.localizador) : '') + '</div>' + (r.estado === 'pendiente' ? '<span class="ambar">Falta confirmar</span>' : '') + '</div></li>'; }).join('') + '</ol>' : '<p class="vacio">Sin servicios todavía.</p>')) +
      tarjeta('Pasajeros', lista(de('pasajeros', 'cliente_id', e.cliente_id).sort(por('creado_en')).map(function (p) {
        return '<li><div class="fila"><label class="quien"><input type="checkbox" data-viaja="' + esc(p.id) + '" data-exp="' + esc(id) + '"' + (van[p.id] ? ' checked' : '') + '>' + '<b>' + esc(p.nombre) + '</b></label><span class="menor">' + (p.pasaporte_numero ? 'Pasaporte ' + esc(p.pasaporte_numero) + '<br><span class="' + (van[p.id] && porVencer(p, e) ? 'rojo' : '') + '">vence ' + fecha(p.pasaporte_vence) + '</span>' : 'Sin pasaporte capturado') + '</span></div></li>';
      }), 'Sin pasajeros.') + '<p class="menor" style="margin-top:10px">Marca quién viaja. Para agregar a alguien, abre la ' + ir('cliente/' + e.cliente_id, 'ficha del cliente') + '.</p>') + '</div>' +
      '<div>' + tarjeta('Estado y notas', forma('exp-datos', 'editarExpediente', { id: id, v: e.actualizado_en }, 1, selector('Estado', 'estado', ETQ.estado_expediente, e.estado) + area('Notas internas', 'notas', e.notas) + enviar('Guardar', 'sec'))) + '</div></div>';
    return html;
  },

  reservas: function (corte) {
    if (corte) { filtros.reservas = corte; }
    var f = filtros.reservas || '', h = hoy(), todas = porPagar(), deben = todas.filter(function (r) { return r.saldo > 0; }), monto = function (l) { return dinero(suma(l, function (r) { return r.saldo; })); };
    var venc = deben.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h; }), sem = deben.filter(function (r) { return r.fecha_limite_pago >= h && r.fecha_limite_pago <= hoy(7); }), sin = todas.filter(function (r) { return r.estado === 'pendiente'; });
    var l = todas.filter(function (r) { return f === 'pendiente' ? r.estado === 'pendiente' : r.saldo > 0 && (f !== '7' || (r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7))); }).sort(por('fecha_limite_pago'));
    var grupos = [['Vencidas', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0; }], ['Esta semana', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); }], ['Próximos 30 días', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(30); }], ['Más adelante', function (r) { return r.fecha_limite_pago; }], ['Sin fecha límite', function () { return true; }]], usado = {};
    var html = encabezado('Reservas', 'Lo apartado con proveedores, según cuándo hay que pagarlo') + '<div class="cifras">' + cifra('Por pagar', monto(deben), plural(deben.length, 'reserva', 'reservas')) + cifra('Vencido', monto(venc), plural(venc.length, 'reserva', 'reservas'), '', venc.length ? 'rojo' : '') + cifra('Vence en 7 días', monto(sem), plural(sem.length, 'reserva', 'reservas')) + cifra('Sin confirmar', sin.length, 'esperando clave del proveedor') + '</div>' +
      buscador('Servicio, proveedor o localizador', fichas('reservas', [['', 'Todas por pagar'], ['7', 'Vencen en 7 días'], ['pendiente', 'Sin confirmar']], f));
    var partes = grupos.map(function (g) {
      var x = l.filter(function (r) { return !usado[r.id] && g[1](r); }); x.forEach(function (r) { usado[r.id] = 1; });
      return x.length ? tarjeta(g[0], tablaHtml(['Servicio', 'Proveedor', 'Viaje', 'Localizador', 'Estado', 'Límite de pago', '>Por pagar'], x.map(function (r) {
        return '<tr data-busca="' + esc(plano([r.descripcion, r.proveedor, r.localizador, r.exp.folio, r.exp.destino].join(' '))) + '">' + td('<div class="quien">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '<div class="menor">' + breve(r.fecha_servicio) + '</div></div></div>') + td(esc(r.proveedor || 'Sin proveedor')) + td('<div class="quien">' + etiqueta(r.exp.destino) + '<div>' + ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + '<div class="menor">' + esc(r.exp.destino) + '</div></div></div>') + td(esc(r.localizador || 'Falta')) + td(insignia('estado_reserva', r.estado)) +
          td(r.fecha_limite_pago ? breve(r.fecha_limite_pago) + '<div class="' + (r.fecha_limite_pago < h && r.saldo > 0 ? 'rojo' : 'menor') + '">' + cuando(r.fecha_limite_pago) + '</div>' : 'Sin fecha', 'nr') + td(r.saldo > 0 ? '<b>' + dinero(r.saldo) + '</b>' : '<span class="verde">Pagado</span>', 'num') + '</tr>';
      })), 'separa', true, '<small>' + monto(x.filter(function (r) { return r.saldo > 0; })) + '</small>') : '';
    }).join('');
    return html + (partes || '<p class="vacio">Nada pendiente.</p>');
  },

  pagos: function () {
    var p = filtros.pagos || (filtros.pagos = { desde: hoy().slice(0, 8) + '01', hasta: hoy() });
    var dentro = function (x) { return x.fecha >= p.desde && x.fecha <= p.hasta; }, m = function (x) { return x.monto; };
    var entra = tabla('pagos_cliente').filter(dentro).sort(por('fecha', true)), sale = tabla('pagos_proveedor').filter(dentro).sort(por('fecha', true)), cobrar = porCobrar(), te = suma(entra, m), ts = suma(sale, m);
    var meses = ultimosMeses(6), en = function (t) { return meses.map(function (x) { return suma(tabla(t).filter(function (y) { return String(y.fecha).slice(0, 7) === x.clave; }), m); }); }, a = en('pagos_cliente'), b = en('pagos_proveedor'), met = {};
    entra.forEach(function (x) { met[x.metodo] = (met[x.metodo] || 0) + x.monto; });
    var h = hoy(), mes = h.slice(0, 8) + '01', antes = masDias(mes, -1), rangos = [['Este mes', mes, h], ['Mes pasado', antes.slice(0, 8) + '01', antes], ['Últimos 90 días', hoy(-89), h], ['Este año', h.slice(0, 5) + '01-01', h]];
    return encabezado('Pagos', 'Lo que entra de clientes y lo que sale a proveedores') +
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
  },

  proveedores: function () {
    var res = porPagar(), l = tabla('proveedores').map(function (p) {
      var r = res.filter(function (x) { return x.proveedor_id === p.id; });
      return Object.assign({}, p, { n: r.length, comprado: suma(r, function (x) { return x.costo; }), debe: suma(r, function (x) { return Math.max(0, x.saldo); }) });
    }).sort(function (a, b) { return b.comprado - a.comprado || (a.nombre < b.nombre ? -1 : 1); }), total = suma(l, function (p) { return p.comprado; });
    var f = filtros.proveedores || '', tipos = {}; l.forEach(function (p) { tipos[p.tipo] = 1; });
    return encabezado('Proveedores', 'Con quién compras, cuánto y qué les debes', abre('proveedor', icono('mas') + 'Nuevo proveedor')) + '<div class="cifras">' + cifra('Proveedores', l.length, plural(l.filter(function (p) { return p.n; }).length, 'con reservas', 'con reservas')) + cifra('Les has comprado', dinero(total), 'en viajes no cancelados') + cifra('Les debes', dinero(suma(l, function (p) { return p.debe; })), plural(l.filter(function (p) { return p.debe > 0; }).length, 'proveedor', 'proveedores'), 'reservas') + cifra('Principal', l[0] && l[0].comprado ? esc(l[0].nombre) : 'Sin compras', l[0] && total ? pct(l[0].comprado, total) + '% de tus compras' : '') + '</div>' +
      buscador('Nombre o contacto', fichas('proveedores', [['', 'Todos']].concat(Object.keys(ETQ.tipo_proveedor).filter(function (t) { return tipos[t]; }).map(function (t) { return [t, ETQ.tipo_proveedor[t]]; })), f)) +
      (l.length ? '<div class="provs">' + l.filter(function (p) { return !f || p.tipo === f; }).map(function (p) {
        return '<article class="prov" data-busca="' + esc(plano([p.nombre, p.contacto].join(' '))) + '"><div class="quien">' + redondo(p.tipo) + '<div><h2 style="font-size:17px">' + esc(p.nombre) + '</h2><p class="menor">' + ETQ.tipo_proveedor[p.tipo] + '</p></div></div><p>' + esc(p.contacto || 'Sin contacto') + '<br><span class="menor">' + esc([p.telefono, p.correo].filter(Boolean).join(', ') || 'Sin teléfono ni correo') + '</span></p>' +
          '<dl><div><dt>Reservas</dt><dd>' + p.n + '</dd></div><div><dt>Comprado</dt><dd>' + dinero(p.comprado) + '</dd></div><div><dt>Le debes</dt><dd class="' + (p.debe ? 'ambar' : '') + '">' + dinero(p.debe) + '</dd></div></dl><div class="acciones">' + contacto(p, 'liga') + abre('proveedor/' + p.id, 'Editar datos', 'liga') + '</div></article>';
      }).join('') + '</div>' : '<p class="vacio">Todavía no hay proveedores.</p>');
  },

  configuracion: function (cual) {
    var a = uno('agencia', 'agencia') || {}, duena = YO.rol === 'duena';
    var hojas = duena ? [['agencia', 'Agencia'], ['marca', 'Personalización'], ['equipo', 'Equipo'], ['yo', 'Mi cuenta']] : [['yo', 'Mi cuenta'], ['equipo', 'Equipo']];
    if (!hojas.some(function (x) { return x[0] === cual; })) cual = hojas[0][0];
    var html = encabezado('Configuración', '', INFO.hoja && !window.DEMOSTRACION ? '<a class="boton sec" target="_blank" rel="noopener" href="' + esc(INFO.hoja) + '">Abrir la hoja de cálculo</a>' : '') +
      '<nav class="filtros" aria-label="Configuración">' + hojas.map(function (x) { return ir('configuracion/' + x[0], x[1], 'ficha', x[0] === cual ? 'aria-current="page"' : ''); }).join('') + '</nav>';
    if (cual === 'marca') return html + pestanaMarca(a);
    if (cual === 'agencia') html += '<div class="angosta">' + tarjeta('Datos de la agencia', forma('agencia', 'editarAgencia', { v: a.actualizado_en }, 2, campo('Nombre', 'nombre', a.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', a.telefono, 'type="tel"', 'todo') + campo('Correo', 'correo', a.correo, 'type="email"', 'todo') + enviar('Guardar', 'sec')) + '<p class="menor" style="margin-top:10px">Aparecen en la cotización que ve el cliente.</p>') + '</div>';
    if (cual === 'yo') html += '<div class="angosta">' + tarjeta('Mis datos', '<div class="quien separa"><div><b>' + esc(YO.nombre) + '</b><p class="menor">' + ETQ.rol[YO.rol] + ', ' + esc(YO.correo) + '</p></div></div>' + forma('mi-nombre', 'editarMiNombre', {}, 1, campo('Nombre', 'nombre', YO.nombre, 'required', 'todo') + enviar('Guardar', 'sec')) + '<div class="arriba">' + (INFO.propietario ? '<p style="margin-bottom:12px">Aquí entras con tu cuenta de Google. Pon también una contraseña para entrar desde tu teléfono u otra computadora donde Google no te reconozca.</p>' : '') + forma('mi-clave', 'cambiarMiClave', {}, 2, campo('Nueva contraseña', 'clave', '', 'type="password" minlength="8" required autocomplete="new-password"') + campo('Repítela', 'repetir', '', 'type="password" minlength="8" required autocomplete="new-password"') + enviar(INFO.propietario ? 'Guardar contraseña' : 'Cambiar contraseña', 'sec')) + '</div>') + '</div>';
    if (cual === 'equipo') html += tarjeta('Equipo', tablaHtml(['Persona', 'Rol', '>Viajes vendidos', '>Ventas', 'Acceso', ''], tabla('perfiles').slice().sort(por('nombre')).map(function (u) {
      var v = de('expedientes', 'asesor_id', u.id).filter(function (e) { return e.estado !== 'cancelado'; });
      return '<tr>' + td('<div class="quien"><div><b>' + esc(u.nombre) + '</b><div class="menor">' + esc(u.correo) + '</div></div></div>') + td(ETQ.rol[u.rol]) + td(v.length, 'num') + td(dinero(suma(v, function (e) { return e.total; })), 'num') + td(u.activo ? 'Activo' : '<span class="rojo">Sin acceso</span>') + td(!duena || u.id === YO.id ? '' :
        boton(u.rol === 'duena' ? 'Hacer asesor' : 'Hacer dueña', 'editarUsuario', { id: u.id, rol: u.rol === 'duena' ? 'asesor' : 'duena', activo: u.activo }, 'liga', u.rol === 'duena' ? '' : 'data-confirma="Como dueña podrá registrar pagos a proveedores y administrar usuarios. ¿Continuar?"') +
        boton('Nueva contraseña', 'claveNueva', { id: u.id }, 'liga', 'data-confirma="La contraseña actual de ' + esc(u.nombre) + ' dejará de servir. ¿Continuar?"') +
        boton(u.activo ? 'Quitar acceso' : 'Dar acceso', 'editarUsuario', { id: u.id, rol: u.rol, activo: !u.activo }, 'liga tenue'), 'nr num') + '</tr>';
    })) + (duena ? '<div class="cuerpo">' + forma('usuario-nuevo', 'crearUsuario', {}, 3, campo('Nombre', 'nombre', '', 'required') + campo('Correo', 'correo', '', 'type="email" required') + selector('Rol', 'rol', ETQ.rol, 'asesor') + enviar(icono('mas') + 'Agregar usuario', 'sec')) + '<p class="menor" style="margin-top:10px">Te mostraremos una contraseña temporal para que se la des.</p></div>' : ''), '', true);
    if (cual === 'agencia' && INFO.ejemplo) html += '<div class="angosta" style="margin-top:18px">' + tarjeta('Datos de ejemplo', '<p style="margin-bottom:12px;max-width:75ch">Cuando quieras empezar con tu información real, quita los clientes, viajes y pagos de ejemplo. Lo que hayas capturado con clientes tuyos se conserva.</p>' +
      forma('borrar-ejemplo', 'borrarEjemplo', {}, 2, campo('Escribe BORRAR para confirmar', 'confirmacion', '', 'required autocomplete="off"') + '<div class="todo"><button class="boton peligro">Quitar datos de ejemplo</button></div>')) + '</div>';
    return html;
  }
};

/** Formularios que se abren en una ventana encima de la pantalla. */
var VENTANAS = {
  proveedor: function (id) {
    var p = id ? uno('proveedores', id) || {} : {};
    return '<h2>' + (id ? 'Editar proveedor' : 'Nuevo proveedor') + '</h2>' + forma('prov-datos', id ? 'editarProveedor' : 'crearProveedor', id ? { id: id, v: p.actualizado_en } : {}, 2, campo('Nombre', 'nombre', p.nombre, 'required', 'todo') + selector('Tipo', 'tipo', ETQ.tipo_proveedor, p.tipo || 'hotel') + campo('Contacto', 'contacto', p.contacto) + campo('Teléfono', 'telefono', p.telefono, 'type="tel"') + campo('Correo', 'correo', p.correo, 'type="email"', 'todo') +
      '<div class="todo acciones"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton">Guardar proveedor</button></div>');
  }
};

function busca(x) { return esc(plano([x.folio, x.cliente, x.destino].join(' '))); }
function pasos(l, actual) {
  var i = l.findIndex(function (p) { return p[1] === actual; });
  return '<ol class="pasos">' + l.map(function (p, k) { var hecho = k < i || actual === 'viaje'; return '<li class="' + (p[1] === 'rechazada' ? 'mal' : hecho ? 'hecho' : k === i ? 'ahora' : '') + '"' + (k === i ? ' aria-current="step"' : '') + '><i>' + (hecho ? icono('bien') : '') + '</i>' + p[0] + '</li>'; }).join('') + '</ol>';
}
function versiones(c) {
  var raiz = c.cotizacion_origen_id || c.id, l = tabla('cotizaciones').filter(function (x) { return x.id === raiz || x.cotizacion_origen_id === raiz; }).map(verCot).sort(por('version'));
  return l.length < 2 ? '' : tarjeta('Versiones de esta propuesta', lista(l.map(function (x) { return '<li>' + ir('cotizacion/' + x.id, '<div><b>Versión ' + x.version + '</b><div class="menor">' + esc(x.folio) + (x.id === c.id ? ', la que estás viendo' : '') + '</div></div><div>' + dinero(x.precio) + '</div>', 'fila') + '</li>'; }), ''));
}
/** Cumpleaños de clientes y pasajeros en los próximos 30 días. */
function cumples() {
  var h = hoy(), vistos = {}, l = [];
  tabla('clientes').map(function (c) { return [c.nombre, c.fecha_nacimiento, c.id]; }).concat(tabla('pasajeros').map(function (p) { return [p.nombre, p.fecha_nacimiento, p.cliente_id]; })).forEach(function (x) {
    if (!x[1] || vistos[x[0] + x[2]]) return; vistos[x[0] + x[2]] = 1;
    var f = h.slice(0, 4) + x[1].slice(4); if (f < h) f = Number(h.slice(0, 4)) + 1 + x[1].slice(4);
    if (f <= hoy(30)) l.push({ n: x[0], f: f, c: x[2] });
  });
  return l.length ? tarjeta('Cumpleaños cercanos', lista(l.sort(por('f')).slice(0, 5).map(function (x) { return '<li>' + ir('cliente/' + x.c, '<div class="quien"><b>' + esc(x.n) + '</b></div><div class="menor">' + breve(x.f) + '</div>', 'fila') + '</li>'; }), '')) : '';
}
/** Recién instalado: la agencia y la dueña todavía llevan los nombres que puso el sistema. */
function sinAgencia() { return (uno('agencia', 'agencia') || {}).nombre === 'Mi agencia'; }
function sinNombre() { return YO.nombre === String(YO.correo).split('@')[0]; }
function bienvenida() {
  var duena = YO.rol === 'duena', falta = duena && sinAgencia(), ejemplo = duena ? boton('Ver con datos de ejemplo', 'cargarEjemplo', {}) : '';
  var listo = falta ? ['Ponle el nombre de tu agencia', 'Va en la cotización que recibe el cliente, junto con tu teléfono y correo.', ir('configuracion', 'Poner mis datos', 'boton') + ir('cliente-nuevo', 'Primer cliente', 'boton sec')] :
    ['Empieza con tu primer cliente', duena ? 'También puedes ver cada pantalla con datos de ejemplo y quitarlos después.' : 'Después podrás hacerle su primera cotización.', ir('cliente-nuevo', icono('mas') + 'Primer cliente', 'boton') + ejemplo];
  return '<section class="boleto" style="' + tinta('') + '"><div class="vista">' + escena('') + '<div><p>Tu sistema está listo</p><h2>' + listo[0] + '</h2><p>' + listo[1] + '</p><div class="acciones">' + listo[2] + '</div></div></div>' +
    '<div class="talon"><b style="font:700 18px var(--titulo)">Así funciona</b><ul class="revision"><li>' + icono('clientes') + '<span>Registra al cliente y a quienes viajan</span></li><li>' + icono('cotizaciones') + '<span>Arma la cotización con costo y precio</span></li><li>' + icono('expedientes') + '<span>Si acepta, se crea su viaje</span></li><li>' + icono('pagos') + '<span>Registra pagos y confirma reservas</span></li></ul></div></section>';
}
function noEsta() { return encabezado('No se encontró') + '<p>Puede que alguien lo haya quitado. ' + ir('tablero', 'Volver al tablero') + '</p>'; }
function personas(c) { return plural(c.adultos, 'adulto', 'adultos') + (c.menores ? ' y ' + plural(c.menores, 'menor', 'menores') : ''); }
function camposViaje(c) {
  return campo('Destino', 'destino', c.destino, 'required') + campoFecha('Salida', 'fecha_inicio', c.fecha_inicio) + campoFecha('Regreso', 'fecha_fin', c.fecha_fin) + campo('Adultos', 'adultos', c.adultos, 'type="number" min="0" step="1" required') +
    campo('Menores', 'menores', c.menores, 'type="number" min="0" step="1" required') + campoFecha('Vigencia', 'vigencia', c.vigencia) + area('Notas para el cliente', 'notas', c.notas);
}
function camposPago(ejemplo) { return campoFecha('Fecha', 'fecha', hoy()) + selector('Método', 'metodo', ETQ.metodo_pago, 'transferencia') + campo('Referencia', 'referencia', '', 'placeholder="' + ejemplo + '"'); }
function formaCliente(c, accion, texto, mas) {
  var canales = CANALES.concat(c.canal_origen && CANALES.indexOf(c.canal_origen) < 0 ? [c.canal_origen] : []).map(function (x) { return [x, x]; });
  return forma('cliente-datos', accion, c.id ? { id: c.id, v: c.actualizado_en } : {}, 2, campo('Nombre', 'nombre', c.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', c.telefono, 'type="tel"', 'todo') + campo('Correo', 'correo', c.correo, 'type="email"', 'todo') +
    campoFecha('Nacimiento', 'fecha_nacimiento', c.fecha_nacimiento) + selector('Llegó por', 'canal_origen', canales, c.canal_origen, 'Sin registrar') + area('Notas', 'notas', c.notas) + enviar(texto), mas);
}
function formaFila(id, accion, d) { return '<form id="' + id + '" data-accion="' + accion + '" data-fijo="' + esc(JSON.stringify({ id: d.id, v: d.actualizado_en })) + '" style="display:inline"><button class="liga guardar">Guardar</button></form>'; }
function pagos(l, quitar) {
  return lista(l.map(function (p) {
    return '<li><div class="fila"><div class="quien">' + redondo('pagos') + '<div><b>' + dinero(p.monto) + '</b><div class="menor">' + [fecha(p.fecha), ETQ.metodo_pago[p.metodo], p.referencia, p.detalle].filter(Boolean).map(esc).join(', ') + '</div></div></div>' +
      (quitar ? boton('Quitar', quitar, { id: p.id }, 'liga tenue', 'data-confirma="¿Quitar este pago de ' + dinero(p.monto) + '?"') : '<span></span>') + '</div></li>';
  }), 'Sin pagos registrados.');
}
function fichas(pantalla, pares, actual) {
  return pares.map(function (p) { return '<button type="button" class="ficha" data-filtro="' + pantalla + '" data-valor="' + p[0] + '" aria-pressed="' + (actual === p[0]) + '">' + p[1] + '</button>'; }).join('');
}
function buscador(texto, antes, final) { return '<div class="filtros">' + (antes || '') + '<input type="search" class="suelto" id="buscar" aria-label="Filtrar" placeholder="' + texto + '" style="flex:1;min-width:190px;max-width:300px">' + (final || '') + '</div>'; }

/** Buscador general de la barra superior. */
function hallar(q) {
  q = plano(q); if (q.length < 2) return '';
  var tiene = function () { return plano([].slice.call(arguments).join(' ')).indexOf(q) >= 0; }, r = [];
  tabla('clientes').forEach(function (c) { if (tiene(c.nombre, c.telefono, c.correo)) r.push(['cliente/' + c.id, 'clientes', c.nombre, c.telefono || 'Cliente']); });
  tabla('expedientes').forEach(function (e) { var n = nombreDe('clientes', e.cliente_id); if (tiene(e.folio, e.destino, n)) r.push(['expediente/' + e.id, 'expedientes', e.folio + ' ' + e.destino, n]); });
  tabla('cotizaciones').forEach(function (c) { var n = nombreDe('clientes', c.cliente_id); if (tiene(c.folio, c.destino, n)) r.push(['cotizacion/' + c.id, 'cotizaciones', c.folio + ' ' + c.destino, n]); });
  tabla('reservas').forEach(function (x) { if (x.localizador && tiene(x.localizador)) r.push(['expediente/' + x.expediente_id, x.tipo, x.localizador, x.descripcion]); });
  return r.length ? r.slice(0, 8).map(function (x) { return ir(x[0], redondo(x[1]) + '<div><b>' + esc(x[2]) + '</b><div class="menor">' + esc(x[3]) + '</div></div>'); }).join('') : '<p>No hay nada con ese nombre, folio o clave.</p>';
}
