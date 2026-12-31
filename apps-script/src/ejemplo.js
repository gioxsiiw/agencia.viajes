// ===== Datos de ejemplo =====
// Personas y reservas inventadas. Las fechas se calculan a partir de hoy y los ids empiezan con "ej-".

function datosDeEjemplo_(asesor) {
  var base = hoy_().split('-').map(Number), sec = 0;
  var dia = function (n) { return new Date(Date.UTC(base[0], base[1] - 1, base[2] + n)).toISOString().slice(0, 10); };
  var momento = function (n) { return dia(n) + 'T18:00:00.000Z'; };
  var id = function () { return 'ej-' + ('0000' + (++sec)).slice(-4); };
  var t = { proveedores: [], clientes: [], pasajeros: [], cotizaciones: [], cotizacion_servicios: [], expedientes: [], expediente_pasajeros: [], reservas: [], itinerario: [], planes: [], plan_servicios: [], pagos_cliente: [], pagos_proveedor: [] };
  var prov = {}, cli = {}, pax = {};
  // Algunos cumplen años en los próximos días para que se vea el aviso de cumpleaños.
  var nacio = function (i, j) { return (1968 + (i * 7 + j * 5) % 35) + dia(j === 0 && i % 3 === 0 ? 6 + i * 2 : 60 + i * 23 + j * 41).slice(4).replace('-02-29', '-02-28'); };

  [['aero', 'Aerolínea del Valle', 'aerolinea', 'Mesa de grupos', '55 0000 4000'],
    ['nube', 'Vuelos Nube', 'aerolinea', 'Agencias', '55 0000 8000'],
    ['playa', 'Hotel Playa Coral', 'hotel', 'Karla Ortiz', '998 000 7151'],
    ['sol', 'Operadora Mayorista Sol', 'operador', 'Jorge Luna', '33 0000 1122'],
    ['caribe', 'Traslados Caribe', 'transporte', 'Pedro Chan', '998 000 2030'],
    ['seguro', 'Seguro Viajero', 'seguro', 'Ventas', '800 000 0000'],
    ['euro', 'Circuitos Europa', 'operador', 'Ana Ruiz', '55 0000 8800']
  ].forEach(function (p) {
    prov[p[0]] = id();
    t.proveedores.push({ id: prov[p[0]], nombre: p[1], tipo: p[2], contacto: p[3], telefono: p[4], creado_en: momento(-180) });
  });

  [['gomez', 'Familia Gómez Torres', '33 0000 2210', 'gomez@example.com', 'WhatsApp', ['Martín Gómez', 'Sofía Torres', 'Emilia Gómez']],
    ['valeria', 'Valeria Castro', '33 0000 7788', 'valeria@example.com', 'Instagram', ['Valeria Castro', 'Andrés Peña']],
    ['rodolfo', 'Rodolfo Herrera', '33 0000 4455', 'rodolfo@example.com', 'Recomendación', ['Rodolfo Herrera', 'Patricia Ruiz']],
    ['lupita', 'Guadalupe Navarro', '33 0000 9090', null, 'Facebook', ['Guadalupe Navarro']],
    ['club', 'Club Deportivo Zapopan', '33 0000 1212', 'club@example.com', 'En persona', ['Ernesto Vidal']],
    ['mariana', 'Mariana Solís', '33 0000 1100', 'mariana@example.com', 'WhatsApp', ['Mariana Solís', 'Iker Solís']],
    ['javier', 'Javier Ochoa', '33 0000 6543', 'javier@example.com', 'Teléfono', ['Javier Ochoa']],
    ['renata', 'Renata Fuentes', '33 0000 3141', 'renata@example.com', 'WhatsApp', ['Renata Fuentes', 'Óscar Lira']],
    ['ibarra', 'Familia Ibarra Luna', '33 0000 5820', 'ibarra@example.com', 'Recomendación', ['Teresa Luna', 'Hugo Ibarra', 'Leo Ibarra', 'Nina Ibarra']]
  ].forEach(function (c, i) {
    cli[c[0]] = id();
    t.clientes.push({ id: cli[c[0]], nombre: c[1], telefono: c[2], correo: c[3], canal_origen: c[4], asesor_id: asesor, creado_en: momento(-150 + i * 12) });
    pax[cli[c[0]]] = c[5].map(function (nombre, j) {
      var p = id();
      t.pasajeros.push({ id: p, cliente_id: cli[c[0]], nombre: nombre, fecha_nacimiento: nacio(i, j), pasaporte_numero: 'EJ' + (3142857 + i * 97 + j), pasaporte_vence: dia(j === 0 && c[0] === 'rodolfo' ? 120 : 900 + i * 30), creado_en: momento(-150 + i * 12) });
      return p;
    });
  });

  // servicios: tipo, descripción, proveedor, día del viaje, cantidad, costo, precio
  var cotizar = function (cliente, destino, ini, fin, adultos, menores, estado, creado, servicios, notas) {
    var c = {
      id: id(), folio: 'COT-' + ('000' + (t.cotizaciones.length + 1)).slice(-4), cliente_id: cli[cliente], asesor_id: asesor, destino: destino, fecha_inicio: dia(ini), fecha_fin: dia(fin),
      adultos: adultos, menores: menores, estado: estado, version: 1, vigencia: dia(creado + 7), creado_en: momento(creado),
      notas: notas || 'Incluye los servicios de la lista.\nNo incluye propinas ni gastos personales.'
    };
    t.cotizaciones.push(c);
    c.servicios = servicios.map(function (s, orden) {
      var x = { id: id(), cotizacion_id: c.id, tipo: s[0], descripcion: s[1], proveedor_id: prov[s[2]], fecha: dia(ini + s[3]), cantidad: s[4], costo_unitario: s[5], precio_unitario: s[6], orden: orden, creado_en: momento(creado) };
      t.cotizacion_servicios.push(x);
      return x;
    });
    return c;
  };

  // reservas: estado, localizador, días al límite de pago · pagos: monto, día, método · pagosProv: índice de reserva, monto, día
  var aceptar = function (c, creado, estado, reservas, pagos, pagosProv) {
    var e = id();
    c.estado = 'aceptada';
    t.expedientes.push({
      id: e, folio: 'EXP-' + ('000' + (t.expedientes.length + 1)).slice(-4), cotizacion_id: c.id, cliente_id: c.cliente_id, asesor_id: asesor, destino: c.destino, fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin,
      estado: estado, total: suma_(c.servicios, function (s) { return s.cantidad * s.precio_unitario; }), creado_en: momento(creado)
    });
    var ids = c.servicios.map(function (s, i) {
      var r = id();
      t.reservas.push({ id: r, expediente_id: e, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, estado: reservas[i][0], localizador: reservas[i][1], fecha_limite_pago: dia(reservas[i][2]), costo: s.cantidad * s.costo_unitario, precio: s.cantidad * s.precio_unitario, comision: { hotel: .04, seguro: .1 }[s.tipo] ? Math.round(s.cantidad * s.costo_unitario * { hotel: .04, seguro: .1 }[s.tipo]) : 0, comision_fecha: s.tipo === 'hotel' && estado === 'terminado' ? c.fecha_fin : null, fecha_servicio: s.fecha, creado_en: momento(creado) });
      return r;
    });
    pax[c.cliente_id].forEach(function (p) { t.expediente_pasajeros.push({ id: id(), expediente_id: e, pasajero_id: p, creado_en: momento(creado) }); });
    pagos.forEach(function (p) { t.pagos_cliente.push({ id: id(), expediente_id: e, monto: p[0], fecha: dia(p[1]), metodo: p[2], referencia: p[2] === 'transferencia' ? 'SPEI ' + (4400 - p[1] * 3) : null, registrado_por: asesor, creado_en: momento(p[1]) }); });
    pagosProv.forEach(function (p) { t.pagos_proveedor.push({ id: id(), reserva_id: ids[p[0]], monto: p[1], fecha: dia(p[2]), metodo: 'transferencia', registrado_por: asesor, creado_en: momento(p[2]) }); });
  };

  aceptar(cotizar('gomez', 'Cancún, Quintana Roo', 9, 14, 2, 1, 'enviada', -40, [
    ['vuelo', 'Vuelo redondo GDL–CUN', 'nube', 0, 3, 3900, 4600],
    ['hotel', 'Hotel Playa Coral, 5 noches todo incluido, hab. familiar', 'playa', 0, 1, 31500, 37800],
    ['traslado', 'Traslado aeropuerto, hotel y regreso', 'caribe', 0, 1, 1400, 2100],
    ['seguro', 'Seguro de viaje nacional', 'seguro', 0, 3, 280, 450]
  ]), -35, 'confirmado', [['confirmada', 'VQ8K2M', -20], ['confirmada', 'HPC-55821', 3], ['confirmada', 'TC-1190', 5], ['pendiente', null, 6]],
  [[15000, -35, 'transferencia'], [12000, -10, 'tarjeta']], [[0, 11700, -20]]);

  aceptar(cotizar('valeria', 'Europa: Madrid, París y Roma', 45, 60, 2, 0, 'enviada', -30, [
    ['vuelo', 'Vuelo redondo GDL–MAD / FCO–GDL', 'aero', 0, 2, 21500, 24900],
    ['tour', 'Circuito de 14 días con hoteles y desayunos', 'euro', 1, 2, 38000, 44500],
    ['seguro', 'Seguro de viaje Schengen', 'seguro', 0, 2, 1500, 2200]
  ]), -28, 'confirmado', [['confirmada', 'AV5XQ7', -5], ['pendiente', null, 15], ['pendiente', null, 30]],
  [[30000, -10, 'transferencia'], [25000, -3, 'transferencia']], [[0, 43000, -5]]);

  aceptar(cotizar('rodolfo', 'Los Cabos, BCS', -2, 3, 2, 0, 'enviada', -60, [
    ['vuelo', 'Vuelo redondo GDL–SJD', 'aero', 0, 2, 4800, 5600],
    ['hotel', 'Hotel frente al mar, 5 noches plan europeo', 'sol', 0, 1, 18500, 22900],
    ['tour', 'Paseo en barco al Arco', 'sol', 2, 2, 950, 1400]
  ]), -55, 'en_viaje', [['confirmada', 'AV2PLS', -30], ['confirmada', 'OMS-77812', -10], ['confirmada', 'OMS-77813', -10]],
  [[20000, -55, 'transferencia'], [16900, -15, 'transferencia']], [[0, 9600, -30], [1, 18500, -10], [2, 1900, -10]]);

  aceptar(cotizar('club', 'Oaxaca (grupo)', 22, 26, 18, 0, 'enviada', -50, [
    ['traslado', 'Autobús de lujo GDL–OAX redondo', 'sol', 0, 1, 52000, 63000],
    ['hotel', 'Hotel en el centro, 4 noches, 9 habitaciones dobles', 'sol', 0, 9, 7600, 9200],
    ['tour', 'Tour Monte Albán y Hierve el Agua', 'sol', 1, 18, 650, 900],
    ['seguro', 'Seguro de viaje nacional', 'seguro', 0, 18, 250, 400]
  ], 'Precio por grupo de 18 personas. Incluye coordinador.'), -14, 'confirmado', [['confirmada', 'BUS-3321', -2], ['confirmada', 'OMS-80110', 4], ['pendiente', null, 10], ['pendiente', null, 15]],
  [[60000, -14, 'transferencia'], [40000, -6, 'transferencia']], [[0, 20000, -8]]);

  aceptar(cotizar('mariana', 'Puerto Vallarta, Jalisco', -40, -36, 1, 1, 'enviada', -80, [
    ['hotel', 'Hotel todo incluido, 4 noches', 'sol', 0, 1, 14200, 17500],
    ['traslado', 'Transporte terrestre redondo', 'caribe', 0, 2, 900, 1300]
  ]), -75, 'terminado', [['confirmada', 'OMS-61200', -50], ['confirmada', 'TC-0991', -45]],
  [[20100, -60, 'efectivo']], [[0, 14200, -50], [1, 1800, -45]]);


  // Viajes ya hechos: dan historia a las gráficas y a los clientes que repiten.
  aceptar(cotizar('gomez', 'Mazatlán, Sinaloa', -118, -113, 2, 1, 'enviada', -160, [
    ['hotel', 'Hotel frente al malecón, 5 noches', 'sol', 0, 1, 16800, 20900],
    ['traslado', 'Autobús GDL–MZT redondo', 'sol', 0, 3, 1100, 1500]
  ]), -152, 'terminado', [['confirmada', 'OMS-51018', -130], ['confirmada', 'BUS-2087', -130]],
  [[10000, -152, 'transferencia'], [15400, -128, 'tarjeta']], [[0, 16800, -130], [1, 3300, -130]]);

  aceptar(cotizar('renata', 'Ciudad de México', -70, -67, 2, 0, 'enviada', -128, [
    ['vuelo', 'Vuelo redondo GDL–MEX', 'nube', 0, 2, 2600, 3200],
    ['hotel', 'Hotel en Reforma, 3 noches', 'sol', 0, 1, 9800, 12400],
    ['tour', 'Teotihuacán y Xochimilco', 'sol', 1, 2, 1100, 1600]
  ]), -120, 'terminado', [['confirmada', 'VN4T7R', -100], ['confirmada', 'OMS-55340', -90], ['confirmada', 'OMS-55341', -90]],
  [[22000, -112, 'tarjeta']], [[0, 5200, -100], [1, 9800, -90], [2, 2200, -90]]);

  aceptar(cotizar('ibarra', 'Barrancas del Cobre, Chihuahua', -48, -42, 2, 2, 'enviada', -104, [
    ['vuelo', 'Vuelo redondo GDL–CUU', 'nube', 0, 4, 4300, 5100],
    ['tour', 'Tren Chepe con 5 noches de hotel', 'sol', 1, 4, 13900, 16800]
  ]), -96, 'terminado', [['confirmada', 'VN9QHD', -80], ['confirmada', 'OMS-58802', -70]],
  [[40000, -96, 'transferencia'], [47600, -72, 'transferencia']], [[0, 17200, -80], [1, 55600, -70]]);

  aceptar(cotizar('renata', 'Mérida, Yucatán', 34, 39, 2, 0, 'enviada', -22, [
    ['vuelo', 'Vuelo redondo GDL–MID', 'nube', 0, 2, 4100, 4900],
    ['hotel', 'Hotel boutique en el centro, 5 noches', 'sol', 0, 1, 13200, 16500],
    ['tour', 'Uxmal y cenotes', 'sol', 2, 2, 1300, 1900]
  ]), -18, 'confirmado', [['confirmada', 'VN2KXA', -12], ['confirmada', 'OMS-81207', 14], ['pendiente', null, 20]],
  [[15000, -18, 'efectivo']], [[0, 8200, -12]]);

  cotizar('ibarra', 'Disney Orlando, EUA', 120, 127, 2, 2, 'enviada', -5, [
    ['vuelo', 'Vuelo redondo GDL–MCO', 'nube', 0, 4, 8900, 10300],
    ['hotel', 'Hotel cerca de los parques, 7 noches', 'sol', 0, 1, 34000, 39900],
    ['tour', 'Entradas a parques, 4 días', 'sol', 1, 4, 9800, 11200]
  ]);

  cotizar('lupita', 'Nueva York, EUA', 70, 76, 1, 0, 'enviada', -4, [
    ['vuelo', 'Vuelo redondo GDL–JFK', 'aero', 0, 1, 12800, 14900],
    ['hotel', 'Hotel en Midtown, 6 noches', 'sol', 0, 1, 21000, 25500],
    ['seguro', 'Seguro de viaje internacional', 'seguro', 0, 1, 900, 1400]
  ]);
  cotizar('javier', 'Huatulco, Oaxaca', 30, 34, 2, 0, 'borrador', -1, [
    ['vuelo', 'Vuelo redondo GDL–HUX', 'nube', 0, 2, 4200, 4900],
    ['hotel', 'Hotel todo incluido, 4 noches', 'sol', 0, 1, 16000, 19200]
  ]);
  cotizar('valeria', 'Japón: Tokio y Kioto', 200, 214, 2, 0, 'rechazada', -90, [
    ['vuelo', 'Vuelo redondo GDL–NRT', 'aero', 0, 2, 32000, 36500],
    ['tour', 'Circuito Japón, 12 días', 'euro', 1, 2, 61000, 70000]
  ]);
  [[{ nombre: 'Caribe para dos', destinos: 'Cancún\nIsla Mujeres\nTulum', noches: 5, cobro: 'persona', precio: 18900, precio_menor: 12500, personas: 2, vigencia: dia(90), no_incluye: 'Propinas\nImpuesto de saneamiento ambiental, se paga en el hotel', notas: 'Aparta con 30% de anticipo.\nLiquida 15 días antes de la salida.' }, [
    ['vuelo', 'Vuelo redondo GDL–CUN', 'nube', 1, 3900, 'persona'], ['traslado', 'Traslado aeropuerto, hotel y regreso', 'caribe', 1, 1400, 'grupo'], ['hotel', 'Hotel Playa Coral, 5 noches todo incluido', 'playa', 1, 8600, 'persona'],
    ['tour', 'Catamarán a Isla Mujeres con comida', 'sol', 3, 950, 'persona'], ['tour', 'Tulum y cenote con guía', 'sol', 5, 1100, 'persona']]],
  [{ nombre: 'Oaxaca en puente', destinos: 'Oaxaca', noches: 3, cobro: 'grupo', precio: 27800, precio_menor: 0, personas: 4, vigencia: dia(45), no_incluye: 'Comidas que no se mencionan', notas: 'Precio por la familia o grupo completo, hasta 4 personas.' }, [
    ['traslado', 'Camioneta con chofer durante el viaje', 'sol', 1, 7800, 'grupo'], ['hotel', 'Hotel en el centro, 3 noches con desayuno, 2 habitaciones', 'sol', 1, 11400, 'grupo'], ['tour', 'Monte Albán y Hierve el Agua', 'sol', 2, 650, 'persona']]]
  ].forEach(function (x, i) {
    var p = x[0]; p.id = id(); p.creado_en = momento(-12 + i); t.planes.push(p);
    x[1].forEach(function (s, orden) { t.plan_servicios.push({ id: id(), plan_id: p.id, tipo: s[0], descripcion: s[1], proveedor_id: prov[s[2]], dia: s[3], costo: s[4], por: s[5], orden: orden, creado_en: p.creado_en }); });
  });
  itinerarioDeEjemplo_(t, dia, id, momento(-9));
  t.cotizaciones.forEach(function (c) { delete c.servicios; });
  return t;
}

/** El viaje a Cancún trae su itinerario completo. Los datos son inventados. */
function itinerarioDeEjemplo_(t, dia, id, creado) {
  var e = t.expedientes[0], r = t.reservas.filter(function (x) { return x.expediente_id === e.id; }), van = t.expediente_pasajeros.filter(function (x) { return x.expediente_id === e.id; });
  e.documentos = 'Identificación oficial vigente\nPase de abordar\nConfirmación del hotel\nPóliza del seguro de viaje\nActa de nacimiento de los menores';
  e.recomendaciones = 'Llega al aeropuerto dos horas antes de tu vuelo.\nUsa bloqueador biodegradable: algunos parques no permiten otro.\nEl hotel pide una tarjeta para el depósito de garantía.\nLleva repelente y zapatos para agua.';
  [{ reserva_id: r[0].id, tipo: 'vuelo', titulo: 'Vuelos Nube', numero: 'VN 2104', fecha: dia(9), hora: '07:15', fecha_fin: dia(9), hora_fin: '11:05', desde: 'GDL', hasta: 'CUN', direccion: 'Aeropuerto de Guadalajara, terminal 1', indicaciones: 'Incluye una maleta documentada de 23 kg por persona.' },
    { reserva_id: r[2].id, tipo: 'traslado', titulo: 'Traslado al hotel', fecha: dia(9), hora: '12:00', desde: 'Aeropuerto de Cancún', hasta: 'Hotel Playa Coral', direccion: 'Salida de la terminal 3, módulo de Traslados Caribe', telefono: '998 000 2030', indicaciones: 'El chofer lleva un letrero con tu apellido.' },
    { reserva_id: r[1].id, tipo: 'hotel', titulo: 'Hotel Playa Coral', fecha: dia(9), hora: '15:00', fecha_fin: dia(14), hora_fin: '12:00', direccion: 'Zona Hotelera, Cancún, Quintana Roo', telefono: '998 000 7151', indicaciones: 'Todo incluido. Habitación familiar.' },
    { tipo: 'tour', titulo: 'Paseo a Isla Mujeres', fecha: dia(11), hora: '08:30', hora_fin: '17:00', direccion: 'Lobby del hotel', indicaciones: 'Lleva traje de baño, toalla y efectivo para propinas.' },
    { tipo: 'tour', titulo: 'Clase de esnórquel', pasajero_id: van[1].pasajero_id, fecha: dia(12), hora: '10:00', hora_fin: '11:30', direccion: 'Playa del hotel, módulo de actividades' },
    { reserva_id: r[2].id, tipo: 'traslado', titulo: 'Traslado al aeropuerto', fecha: dia(14), hora: '14:00', desde: 'Hotel Playa Coral', hasta: 'Aeropuerto de Cancún', direccion: 'Entrada principal del hotel', telefono: '998 000 2030' },
    { reserva_id: r[0].id, tipo: 'vuelo', titulo: 'Vuelos Nube', fecha: dia(14), hora: '17:40', desde: 'CUN', hasta: 'GDL' },
    { reserva_id: r[3].id, tipo: 'seguro', titulo: 'Seguro de viaje nacional', numero: 'SV-0048812', telefono: '800 000 0000', fecha: dia(9), fecha_fin: dia(14) }
  ].forEach(function (p) { p.id = id(); p.expediente_id = e.id; p.creado_en = creado; t.itinerario.push(p); });
}
