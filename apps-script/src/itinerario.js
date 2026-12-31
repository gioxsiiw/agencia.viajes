// ===== Itinerario del viajero =====
// Este archivo va en el servidor y también en la pantalla: así la vista previa y el enlace muestran exactamente lo mismo.
var DIAS_DESPUES_ = 30; // el enlace deja de abrir estos días después del regreso

/** Una parte ligada a una reserva cancelada deja de mostrarse. El localizador siempre sale de la reserva. */
function partesDe_(tabla, expediente, pasajero) {
  var res = {};
  tabla('reservas').forEach(function (r) { if (r.expediente_id === expediente) res[r.id] = r; });
  return tabla('itinerario').filter(function (p) {
    var r = p.reserva_id && res[p.reserva_id];
    return p.expediente_id === expediente && !(r && r.estado === 'cancelada') && (pasajero === undefined || !p.pasajero_id || p.pasajero_id === pasajero);
  }).sort(function (a, b) {
    var x = (a.fecha || '9999') + (a.hora || '99'), y = (b.fecha || '9999') + (b.hora || '99');
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

/** Todo lo que recibe un viajero, y nada más: sin precios, sin notas internas y sin datos de los demás pasajeros. */
function paqueteItinerario_(tabla, lugar) {
  var uno = function (t, id) { return tabla(t).filter(function (x) { return x.id === id; })[0]; };
  var e = uno('expedientes', lugar.expediente_id), p = uno('pasajeros', lugar.pasajero_id);
  if (!e || !p) return null;
  return {
    viajero: p.nombre, folio: e.folio, destino: e.destino, fecha_inicio: e.fecha_inicio, fecha_fin: e.fecha_fin, documentos: e.documentos, recomendaciones: e.recomendaciones,
    partes: partesDe_(tabla, e.id, p.id).map(function (x) {
      var r = x.reserva_id && uno('reservas', x.reserva_id), o = { localizador: r ? r.localizador : null };
      ['tipo', 'titulo', 'numero', 'fecha', 'hora', 'fecha_fin', 'hora_fin', 'desde', 'hasta', 'direccion', 'telefono', 'indicaciones'].forEach(function (c) { o[c] = x[c]; });
      return o;
    })
  };
}
