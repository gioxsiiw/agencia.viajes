// Archivo generado. No lo edites aquí: los cambios se hacen en apps-script/src del repositorio.
/**
 * Sistema para agencia de viajes: Google Apps Script + Google Sheets.
 *
 * - La base de datos es una hoja de cálculo privada que el sistema crea solo la primera vez.
 * - La app web se publica con "Ejecutar como: yo". Nadie más necesita acceso a la hoja.
 * - Desde el navegador solo se pueden llamar doGet y api. Todo lo demás termina en "_",
 *   y Apps Script no expone esas funciones.
 */

var ZONA_ = 'America/Mexico_City';
var NOMBRE_BASE_ = 'Agencia de viajes - Base de datos';
var SESION_SEG_ = 21600; // 6 horas, el máximo de CacheService
var VUELTAS_CLAVE_ = 400;

// Tipos de columna: t = texto (también fechas AAAA-MM-DD), n = número, b = sí/no
var COMUN_ = { creado_en: 't', actualizado_en: 't' };
var TABLAS_ = {
  agencia: { id: 't', nombre: 't', telefono: 't', correo: 't' },
  perfiles: { id: 't', nombre: 't', correo: 't', rol: 't', activo: 'b' },
  clientes: { id: 't', nombre: 't', telefono: 't', correo: 't', fecha_nacimiento: 't', canal_origen: 't', asesor_id: 't', notas: 't' },
  pasajeros: { id: 't', cliente_id: 't', nombre: 't', fecha_nacimiento: 't', pasaporte_numero: 't', pasaporte_vence: 't' },
  proveedores: { id: 't', nombre: 't', tipo: 't', contacto: 't', telefono: 't', correo: 't' },
  cotizaciones: { id: 't', folio: 't', cliente_id: 't', asesor_id: 't', destino: 't', fecha_inicio: 't', fecha_fin: 't', adultos: 'n', menores: 'n', estado: 't', version: 'n', cotizacion_origen_id: 't', vigencia: 't', notas: 't' },
  cotizacion_servicios: { id: 't', cotizacion_id: 't', tipo: 't', descripcion: 't', proveedor_id: 't', fecha: 't', cantidad: 'n', costo_unitario: 'n', precio_unitario: 'n', orden: 'n' },
  expedientes: { id: 't', folio: 't', cotizacion_id: 't', cliente_id: 't', asesor_id: 't', destino: 't', fecha_inicio: 't', fecha_fin: 't', estado: 't', total: 'n', notas: 't' },
  expediente_pasajeros: { id: 't', expediente_id: 't', pasajero_id: 't' },
  reservas: { id: 't', expediente_id: 't', tipo: 't', descripcion: 't', proveedor_id: 't', localizador: 't', estado: 't', costo: 'n', fecha_servicio: 't', fecha_limite_pago: 't' },
  pagos_cliente: { id: 't', expediente_id: 't', monto: 'n', fecha: 't', metodo: 't', referencia: 't', registrado_por: 't' },
  pagos_proveedor: { id: 't', reserva_id: 't', monto: 'n', fecha: 't', metodo: 't', referencia: 't', registrado_por: 't' }
};
Object.keys(TABLAS_).forEach(function (t) {
  Object.keys(COMUN_).forEach(function (c) { TABLAS_[t][c] = COMUN_[c]; });
});

var OPCIONES_ = {
  tipo_servicio: ['vuelo', 'hotel', 'traslado', 'tour', 'seguro', 'otro'],
  tipo_proveedor: ['aerolinea', 'hotel', 'operador', 'transporte', 'seguro', 'otro'],
  estado_expediente: ['confirmado', 'en_viaje', 'terminado', 'cancelado'],
  estado_reserva: ['pendiente', 'confirmada', 'cancelada'],
  metodo_pago: ['efectivo', 'transferencia', 'tarjeta', 'otro'],
  rol: ['duena', 'asesor']
};

// ===== Entradas públicas =====

function doGet() {
  return HtmlService.createHtmlOutput(INTERFAZ_)
    .setTitle('Agencia de viajes')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Única puerta de datos. Recibe {token, accion, datos} y devuelve texto JSON. */
function api(peticion) {
  try {
    CTX_ = nuevoContexto_();
    peticion = peticion || {};
    var nombre = String(peticion.accion || '');
    var datos = peticion.datos || {};
    if (nombre === 'inicio' || nombre === 'entrar') prepararBase_();
    if (nombre === 'entrar') return JSON.stringify(entrar_(datos));

    var perfil = identificar_(peticion.token);
    if (!perfil) falla_('Escribe tu correo y contraseña para entrar.', 'sesion');
    CTX_.perfil = perfil;
    if (nombre === 'inicio') return JSON.stringify(paqueteInicial_());
    if (nombre === 'salir') { cerrarSesion_(peticion.token); return JSON.stringify({ ok: true }); }

    if (!Object.prototype.hasOwnProperty.call(ACCIONES_, nombre)) falla_('Acción desconocida.');
    var accion = ACCIONES_[nombre];
    if (accion.duena && perfil.rol !== 'duena') falla_(accion.duena);

    var resultado = conCandado_(function () {
      var r = accion.hacer(datos) || {};
      SpreadsheetApp.flush();
      return r;
    });
    return JSON.stringify({ ok: true, resultado: resultado, cambios: CTX_.cambios });
  } catch (e) {
    if (e && e.esperado) return JSON.stringify({ ok: false, error: e.message, codigo: e.codigo });
    console.error(e && e.stack || e);
    return JSON.stringify({ ok: false, codigo: 'interno', error: 'Algo falló al guardar o leer la hoja. Intenta de nuevo en un momento.' });
  }
}

// ===== Contexto, errores y candado =====

var CTX_ = nuevoContexto_();
function nuevoContexto_() { return { libro: null, memoria: {}, cambios: {}, perfil: null }; }

function falla_(mensaje, codigo) {
  var e = new Error(mensaje);
  e.esperado = true;
  e.codigo = codigo || 'validacion';
  throw e;
}

/** Un solo guardado a la vez: evita folios repetidos y cambios encimados. */
function conCandado_(hacer) {
  var candado = LockService.getScriptLock();
  if (!candado.tryLock(20000)) falla_('Hay otro guardado en curso. Intenta de nuevo.', 'ocupado');
  try {
    CTX_.memoria = {}; // lo leído antes de tener el candado pudo cambiar
    return hacer();
  } finally {
    candado.releaseLock();
  }
}

// ===== Base de datos en Sheets =====

function propiedades_() { return PropertiesService.getScriptProperties(); }

function prepararBase_() {
  if (propiedades_().getProperty('BASE_ID')) return;
  if (!esPropietario_()) falla_('El sistema todavía no está listo. Ábrelo primero con la cuenta de Google que lo publicó.', 'sin_instalar');
  conCandado_(function () {
    if (propiedades_().getProperty('BASE_ID')) return;
    var libro = SpreadsheetApp.create(NOMBRE_BASE_);
    var vacia = libro.getSheets()[0];
    Object.keys(TABLAS_).forEach(function (t) { crearHoja_(libro, t); });
    libro.deleteSheet(vacia);
    CTX_.libro = libro;
    var correo = correoPropietario_();
    insertar_('agencia', [{ id: 'agencia', nombre: 'Mi agencia', correo: correo }]);
    insertar_('perfiles', [{ nombre: correo.split('@')[0], correo: correo, rol: 'duena', activo: true }]);
    SpreadsheetApp.flush();
    propiedades_().setProperty('SECRETO', Utilities.getUuid() + Utilities.getUuid());
    // Al final: si algo falla antes, la siguiente visita vuelve a intentarlo completo.
    propiedades_().setProperty('BASE_ID', libro.getId());
  });
}

function crearHoja_(libro, tabla) {
  var columnas = Object.keys(TABLAS_[tabla]);
  var hoja = libro.insertSheet(tabla);
  columnas.forEach(function (c, i) {
    var tipo = TABLAS_[tabla][c];
    // Texto plano: así Sheets no convierte teléfonos ni fechas por su cuenta.
    if (tipo === 't') hoja.getRange(1, i + 1, hoja.getMaxRows(), 1).setNumberFormat('@');
  });
  hoja.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold').setBackground('#d7f1ec');
  hoja.setFrozenRows(1);
  hoja.protect().setDescription('La llena el sistema').setWarningOnly(true);
}

function libro_() {
  if (!CTX_.libro) CTX_.libro = SpreadsheetApp.openById(propiedades_().getProperty('BASE_ID'));
  return CTX_.libro;
}

function hoja_(tabla) {
  var h = libro_().getSheetByName(tabla);
  if (!h) falla_('Falta la hoja "' + tabla + '" en la base de datos. Recupérala desde el historial de versiones.', 'interno');
  return h;
}

/** Lee una hoja completa. Usa los títulos, así que mover columnas a mano no rompe nada. */
function leer_(tabla) {
  if (CTX_.memoria[tabla]) return CTX_.memoria[tabla];
  var hoja = hoja_(tabla);
  var valores = hoja.getDataRange().getValues();
  var titulos = valores[0].map(String);
  Object.keys(TABLAS_[tabla]).forEach(function (c) {
    if (titulos.indexOf(c) < 0) falla_('Falta la columna "' + c + '" en la hoja "' + tabla + '".', 'interno');
  });
  var filas = [];
  for (var i = 1; i < valores.length; i++) {
    var o = {};
    titulos.forEach(function (c, j) { if (TABLAS_[tabla][c]) o[c] = desdeCelda_(valores[i][j], TABLAS_[tabla][c]); });
    if (o.id) filas.push({ numero: i + 1, dato: o });
  }
  return (CTX_.memoria[tabla] = { titulos: titulos, filas: filas, ultima: valores.length });
}

function desdeCelda_(v, tipo) {
  if (tipo === 'n') return Number(v) || 0;
  if (tipo === 'b') return v === true || String(v).toUpperCase() === 'TRUE' || String(v).toUpperCase() === 'VERDADERO';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, libro_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  v = String(v == null ? '' : v);
  if (/^ [=+\-@]/.test(v)) v = v.slice(1);
  return v === '' ? null : v;
}

function haciaCelda_(v, tipo) {
  if (tipo === 'n') return Number(v) || 0;
  if (tipo === 'b') return !!v;
  v = v == null ? '' : String(v);
  // Un texto que empieza con "=" se volvería fórmula: el espacio lo impide.
  return /^[=+\-@]/.test(v) ? ' ' + v : v;
}

function aFila_(tabla, titulos, dato) {
  return titulos.map(function (c) { return TABLAS_[tabla][c] ? haciaCelda_(dato[c], TABLAS_[tabla][c]) : ''; });
}

function todas_(tabla) { return leer_(tabla).filas.map(function (f) { return f.dato; }); }

function donde_(tabla, campo, valor) { return todas_(tabla).filter(function (d) { return d[campo] === valor; }); }

function buscar_(tabla, id, nombre) {
  var d = todas_(tabla).filter(function (x) { return x.id === id; })[0];
  if (!d && nombre) falla_('No se encontró ' + nombre + '. Actualiza la página.', 'no_existe');
  return d || null;
}

function anotar_(tabla, tipo, valores) {
  var c = CTX_.cambios[tabla] = CTX_.cambios[tabla] || { poner: [], quitar: [] };
  c[tipo] = c[tipo].concat(valores);
}

function insertar_(tabla, datos) {
  if (!datos.length) return [];
  var t = leer_(tabla), hoja = hoja_(tabla), ahora = new Date().toISOString();
  var completos = datos.map(function (d) {
    var o = {};
    Object.keys(TABLAS_[tabla]).forEach(function (c) { o[c] = d[c] === undefined || d[c] === '' ? null : d[c]; });
    o.id = o.id || Utilities.getUuid();
    o.creado_en = o.creado_en || ahora;
    o.actualizado_en = ahora;
    return o;
  });
  var inicio = t.ultima + 1, faltan = t.ultima + completos.length - hoja.getMaxRows();
  if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan + 200);
  hoja.getRange(inicio, 1, completos.length, t.titulos.length)
    .setValues(completos.map(function (o) { return aFila_(tabla, t.titulos, o); }));
  completos.forEach(function (o, i) { t.filas.push({ numero: inicio + i, dato: o }); });
  t.ultima += completos.length;
  anotar_(tabla, 'poner', completos);
  return completos;
}

/** Cambia una fila. Si trae v (última versión vista) y alguien más ya la cambió, se detiene. */
function editar_(tabla, id, cambios, v) {
  var t = leer_(tabla);
  var fila = t.filas.filter(function (f) { return f.dato.id === id; })[0];
  if (!fila) falla_('Ese registro ya no existe. Actualiza la página.', 'no_existe');
  if (v && fila.dato.actualizado_en !== v) falla_('Otra persona cambió este registro mientras lo editabas. Ya cargamos lo más reciente: revisa y guarda de nuevo.', 'conflicto');
  Object.keys(cambios).forEach(function (c) { fila.dato[c] = cambios[c] === '' ? null : cambios[c]; });
  var ahora = new Date().toISOString();
  // La marca debe avanzar siempre, aunque dos cambios caigan en el mismo milisegundo.
  if (fila.dato.actualizado_en && ahora <= fila.dato.actualizado_en) ahora = new Date(new Date(fila.dato.actualizado_en).getTime() + 1).toISOString();
  fila.dato.actualizado_en = ahora;
  hoja_(tabla).getRange(fila.numero, 1, 1, t.titulos.length).setValues([aFila_(tabla, t.titulos, fila.dato)]);
  anotar_(tabla, 'poner', [fila.dato]);
  return fila.dato;
}

function borrar_(tabla, ids) {
  var hoja = hoja_(tabla);
  var filas = leer_(tabla).filas.filter(function (f) { return ids.indexOf(f.dato.id) >= 0; });
  // De abajo hacia arriba para que los números de fila sigan siendo válidos, y por bloques para que sea rápido.
  filas.sort(function (a, b) { return b.numero - a.numero; });
  for (var i = 0; i < filas.length;) {
    var j = i;
    while (j + 1 < filas.length && filas[j + 1].numero === filas[j].numero - 1) j++;
    var desde = filas[j].numero, cuantas = j - i + 1;
    // Sheets no permite dejar una hoja sin filas debajo de los títulos.
    if (hoja.getMaxRows() - cuantas < 2) hoja.insertRowsAfter(hoja.getMaxRows(), 200);
    hoja.deleteRows(desde, cuantas);
    i = j + 1;
  }
  delete CTX_.memoria[tabla];
  anotar_(tabla, 'quitar', filas.map(function (f) { return f.dato.id; }));
}

function siguienteFolio_(tabla, prefijo) {
  var mayor = todas_(tabla).reduce(function (m, d) {
    var n = Number(String(d.folio || '').replace(prefijo + '-', ''));
    return n > m ? n : m;
  }, 0);
  return prefijo + '-' + ('000' + (mayor + 1)).slice(-Math.max(4, String(mayor + 1).length));
}

// ===== Acceso =====

function correoPropietario_() { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); }

/** Quien publicó la app entra sin contraseña: Google confirma su identidad. */
function esPropietario_() {
  var activo = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return !!activo && activo === correoPropietario_();
}

function identificar_(token) {
  if (!propiedades_().getProperty('BASE_ID')) return null;
  if (token) {
    var guardada = CacheService.getScriptCache().get(llaveSesion_(token));
    if (guardada) {
      var s = JSON.parse(guardada), p = buscar_('perfiles', s.id);
      if (p && p.activo && s.sello === selloClave_(p.id)) {
        CacheService.getScriptCache().put(llaveSesion_(token), guardada, SESION_SEG_);
        return p;
      }
    }
  }
  if (esPropietario_()) {
    var correo = correoPropietario_();
    return todas_('perfiles').filter(function (x) { return x.activo && String(x.correo).toLowerCase() === correo; })[0] || null;
  }
  return null;
}

function entrar_(d) {
  var correo = String(d.correo || '').trim().toLowerCase().slice(0, 200);
  var cache = CacheService.getScriptCache(), llave = 'intentos_' + huella_(correo);
  var intentos = Number(cache.get(llave)) || 0;
  if (intentos >= 5) falla_('Demasiados intentos. Espera 15 minutos o pide a la dueña una contraseña nueva.', 'sesion');
  var p = todas_('perfiles').filter(function (x) { return x.activo && String(x.correo).toLowerCase() === correo; })[0];
  var guardada = p && propiedades_().getProperty('CLAVE_' + p.id);
  var partes = String(guardada || 'x:x').split(':');
  // Se calcula también cuando el correo no existe, para no revelar qué correos están dados de alta.
  var calculada = derivar_(String(d.clave || ''), partes[0]);
  if (!guardada || calculada !== partes[1]) {
    cache.put(llave, String(intentos + 1), 900);
    falla_('Correo o contraseña incorrectos.', 'sesion');
  }
  cache.remove(llave);
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put(llaveSesion_(token), JSON.stringify({ id: p.id, sello: selloClave_(p.id) }), SESION_SEG_);
  CTX_.perfil = p;
  var paquete = paqueteInicial_();
  paquete.token = token;
  return paquete;
}

function cerrarSesion_(token) { if (token) CacheService.getScriptCache().remove(llaveSesion_(token)); }

function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function huella_(texto) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)); }
function llaveSesion_(token) { return 'sesion_' + huella_(String(token)); }
function selloClave_(id) { return huella_(propiedades_().getProperty('CLAVE_' + id) || 'sin-clave').slice(0, 16); }

/** Las contraseñas se guardan cifradas en un sentido y fuera de la hoja. */
function derivar_(clave, sal) {
  var secreto = propiedades_().getProperty('SECRETO');
  var h = sal + ':' + clave;
  for (var i = 0; i < VUELTAS_CLAVE_; i++) h = hex_(Utilities.computeHmacSha256Signature(h, secreto, Utilities.Charset.UTF_8));
  return h;
}

function ponerClave_(id, clave) {
  var sal = Utilities.getUuid();
  propiedades_().setProperty('CLAVE_' + id, sal + ':' + derivar_(clave, sal));
}

function claveTemporal_() {
  var letras = 'abcdefghjkmnpqrstuvwxyz23456789', bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8);
  var s = '';
  for (var i = 0; i < 12; i++) s += letras.charAt((bytes[i] & 255) % letras.length) + (i === 3 || i === 7 ? '-' : '');
  return s;
}

function paqueteInicial_() {
  var datos = {};
  Object.keys(TABLAS_).forEach(function (t) { datos[t] = todas_(t); });
  var r = { ok: true, perfil_id: CTX_.perfil.id, propietario: esPropietario_(), ejemplo: propiedades_().getProperty('EJEMPLO') === '1', datos: datos };
  if (r.propietario && CTX_.perfil.rol === 'duena') r.hoja = libro_().getUrl();
  return r;
}

// ===== Validación =====

function texto_(d, campo, nombre, obligatorio, max) {
  var s = String(d[campo] == null ? '' : d[campo]).trim();
  if (!s && obligatorio) falla_('Falta ' + nombre + '.');
  if (s.length > (max || 300)) falla_('Es demasiado largo: ' + nombre + '.');
  return s || null;
}

function correo_(d, obligatorio) {
  var s = texto_(d, 'correo', 'el correo', obligatorio, 200);
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) falla_('El correo no parece válido.');
  return s;
}

function fecha_(d, campo, nombre) {
  var s = texto_(d, campo, nombre);
  if (!s) return null;
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s), f = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!m || f.toISOString().slice(0, 10) !== s) falla_('Revisa la fecha: ' + nombre + '.');
  return s;
}

function numero_(d, campo, nombre, minimo, entero) {
  var bruto = String(d[campo] == null ? '' : d[campo]).replace(/,/g, '').trim();
  var n = Number(bruto);
  if (bruto === '' || !isFinite(n)) falla_('Falta ' + nombre + '.');
  if (n < minimo) falla_('Revisa ' + nombre + ': el mínimo es ' + minimo + '.');
  if (n > 1e9) falla_('Revisa ' + nombre + ': es demasiado grande.');
  return entero ? Math.round(n) : redondear_(n);
}

function opcion_(d, campo, lista, defecto) {
  var s = d[campo] || defecto;
  if (OPCIONES_[lista].indexOf(s) < 0) falla_('Opción no válida en ' + campo + '.');
  return s;
}

function proveedor_(d) { return d.proveedor_id ? buscar_('proveedores', String(d.proveedor_id), 'el proveedor').id : null; }
function redondear_(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
function hoy_() { return Utilities.formatDate(new Date(), ZONA_, 'yyyy-MM-dd'); }
function suma_(lista, valor) { return redondear_(lista.reduce(function (s, x) { return s + valor(x); }, 0)); }

function datosCliente_(d) {
  return {
    nombre: texto_(d, 'nombre', 'el nombre', true), telefono: texto_(d, 'telefono', 'el teléfono'), correo: correo_(d),
    fecha_nacimiento: fecha_(d, 'fecha_nacimiento', 'nacimiento'), canal_origen: texto_(d, 'canal_origen', 'el canal'), notas: texto_(d, 'notas', 'las notas', false, 5000)
  };
}

function datosCotizacion_(d) {
  var r = {
    destino: texto_(d, 'destino', 'el destino', true), fecha_inicio: fecha_(d, 'fecha_inicio', 'salida'), fecha_fin: fecha_(d, 'fecha_fin', 'regreso'),
    adultos: numero_(d, 'adultos', 'adultos', 0, true), menores: numero_(d, 'menores', 'menores', 0, true),
    vigencia: fecha_(d, 'vigencia', 'vigencia'), notas: texto_(d, 'notas', 'las notas', false, 5000)
  };
  if (r.fecha_inicio && r.fecha_fin && r.fecha_fin < r.fecha_inicio) falla_('El regreso no puede ser antes de la salida.');
  if (r.adultos + r.menores < 1) falla_('Debe viajar al menos una persona.');
  return r;
}

function datosServicio_(d) {
  return {
    tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), descripcion: texto_(d, 'descripcion', 'la descripción', true), proveedor_id: proveedor_(d),
    fecha: fecha_(d, 'fecha', 'fecha del servicio'), cantidad: numero_(d, 'cantidad', 'la cantidad', 0.01),
    costo_unitario: numero_(d, 'costo_unitario', 'el costo', 0), precio_unitario: numero_(d, 'precio_unitario', 'el precio', 0)
  };
}

function datosPago_(d) {
  return {
    monto: numero_(d, 'monto', 'el monto', 0.01), fecha: fecha_(d, 'fecha', 'fecha del pago') || hoy_(),
    metodo: opcion_(d, 'metodo', 'metodo_pago', 'transferencia'), referencia: texto_(d, 'referencia', 'la referencia'), registrado_por: CTX_.perfil.id
  };
}

function cotizacionEditable_(id) {
  var c = buscar_('cotizaciones', id, 'la cotización');
  if (c.estado !== 'borrador' && c.estado !== 'enviada') falla_('Esta cotización ya está ' + c.estado + '. Duplícala para hacer cambios.');
  return c;
}

function servicioEditable_(id) {
  var s = buscar_('cotizacion_servicios', id, 'el servicio');
  cotizacionEditable_(s.cotizacion_id);
  return s;
}

// ===== Acciones =====

var SOLO_DUENA_PAGOS_ = 'Solo la dueña puede registrar o quitar pagos a proveedores.';
var SOLO_DUENA_ = 'Solo la dueña puede hacer este cambio.';

var ACCIONES_ = {
  crearCliente: { hacer: function (d) {
    var datos = datosCliente_(d);
    datos.asesor_id = CTX_.perfil.id;
    var c = insertar_('clientes', [datos])[0];
    // El cliente también viaja: queda como primer pasajero.
    insertar_('pasajeros', [{ cliente_id: c.id, nombre: c.nombre, fecha_nacimiento: c.fecha_nacimiento }]);
    return { id: c.id };
  } },
  editarCliente: { hacer: function (d) { editar_('clientes', d.id, datosCliente_(d), d.v); } },

  crearPasajero: { hacer: function (d) {
    buscar_('clientes', d.cliente_id, 'el cliente');
    insertar_('pasajeros', [{ cliente_id: d.cliente_id, nombre: texto_(d, 'nombre', 'el nombre', true), fecha_nacimiento: fecha_(d, 'fecha_nacimiento', 'nacimiento'), pasaporte_numero: texto_(d, 'pasaporte_numero', 'el pasaporte', false, 40), pasaporte_vence: fecha_(d, 'pasaporte_vence', 'vencimiento del pasaporte') }]);
  } },
  editarPasajero: { hacer: function (d) {
    editar_('pasajeros', d.id, { nombre: texto_(d, 'nombre', 'el nombre', true), fecha_nacimiento: fecha_(d, 'fecha_nacimiento', 'nacimiento'), pasaporte_numero: texto_(d, 'pasaporte_numero', 'el pasaporte', false, 40), pasaporte_vence: fecha_(d, 'pasaporte_vence', 'vencimiento del pasaporte') }, d.v);
  } },
  quitarPasajero: { hacer: function (d) {
    buscar_('pasajeros', d.id, 'el pasajero');
    borrar_('expediente_pasajeros', donde_('expediente_pasajeros', 'pasajero_id', d.id).map(function (x) { return x.id; }));
    borrar_('pasajeros', [d.id]);
  } },
  ponerPasajeroEnViaje: { hacer: function (d) {
    var e = buscar_('expedientes', d.expediente_id, 'el expediente'), p = buscar_('pasajeros', d.pasajero_id, 'el pasajero');
    if (p.cliente_id !== e.cliente_id) falla_('Ese pasajero es de otro cliente.');
    var ya = donde_('expediente_pasajeros', 'expediente_id', e.id).filter(function (x) { return x.pasajero_id === p.id; });
    if (d.viaja && !ya.length) insertar_('expediente_pasajeros', [{ expediente_id: e.id, pasajero_id: p.id }]);
    if (!d.viaja && ya.length) borrar_('expediente_pasajeros', ya.map(function (x) { return x.id; }));
  } },

  crearProveedor: { hacer: function (d) { return { id: insertar_('proveedores', [datosProveedor_(d)])[0].id }; } },
  editarProveedor: { hacer: function (d) { editar_('proveedores', d.id, datosProveedor_(d), d.v); } },

  crearCotizacion: { hacer: function (d) {
    var datos = datosCotizacion_(d);
    datos.cliente_id = buscar_('clientes', d.cliente_id, 'el cliente').id;
    datos.asesor_id = CTX_.perfil.id;
    datos.estado = 'borrador';
    datos.version = 1;
    datos.folio = siguienteFolio_('cotizaciones', 'COT');
    return { id: insertar_('cotizaciones', [datos])[0].id };
  } },
  editarCotizacion: { hacer: function (d) { cotizacionEditable_(d.id); editar_('cotizaciones', d.id, datosCotizacion_(d), d.v); } },
  estadoCotizacion: { hacer: function (d) {
    var c = buscar_('cotizaciones', d.id, 'la cotización');
    var pasos = { borrador: ['enviada', 'rechazada'], enviada: ['rechazada'], rechazada: ['borrador'], aceptada: [] };
    if (pasos[c.estado].indexOf(d.estado) < 0) falla_('Una cotización ' + c.estado + ' no puede pasar a ' + d.estado + '. Actualiza la página.');
    editar_('cotizaciones', c.id, { estado: d.estado });
  } },
  duplicarCotizacion: { hacer: function (d) {
    var c = buscar_('cotizaciones', d.id, 'la cotización'), raiz = c.cotizacion_origen_id || c.id;
    var version = todas_('cotizaciones').reduce(function (m, x) { return x.id === raiz || x.cotizacion_origen_id === raiz ? Math.max(m, x.version) : m; }, 1) + 1;
    var nueva = insertar_('cotizaciones', [{
      folio: siguienteFolio_('cotizaciones', 'COT'), cliente_id: c.cliente_id, asesor_id: CTX_.perfil.id, destino: c.destino, fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin,
      adultos: c.adultos, menores: c.menores, estado: 'borrador', version: version, cotizacion_origen_id: raiz, vigencia: c.vigencia, notas: c.notas
    }])[0];
    insertar_('cotizacion_servicios', donde_('cotizacion_servicios', 'cotizacion_id', c.id).map(function (s) {
      return { cotizacion_id: nueva.id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, fecha: s.fecha, cantidad: s.cantidad, costo_unitario: s.costo_unitario, precio_unitario: s.precio_unitario, orden: s.orden };
    }));
    return { id: nueva.id };
  } },
  aceptarCotizacion: { hacer: function (d) {
    var c = buscar_('cotizaciones', d.id, 'la cotización');
    var ya = donde_('expedientes', 'cotizacion_id', c.id)[0];
    if (ya) {
      if (c.estado !== 'aceptada') editar_('cotizaciones', c.id, { estado: 'aceptada' });
      return { id: ya.id };
    }
    cotizacionEditable_(c.id);
    var servicios = donde_('cotizacion_servicios', 'cotizacion_id', c.id).sort(function (a, b) { return a.orden - b.orden; });
    if (!servicios.length) falla_('Agrega al menos un servicio antes de aceptar la cotización.');
    var id = Utilities.getUuid();
    // El expediente se escribe después de sus partes: si algo se corta, se puede volver a aceptar sin dejarlo a medias.
    insertar_('reservas', servicios.map(function (s) {
      return { expediente_id: id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, estado: 'pendiente', costo: redondear_(s.cantidad * s.costo_unitario), fecha_servicio: s.fecha };
    }));
    insertar_('expediente_pasajeros', donde_('pasajeros', 'cliente_id', c.cliente_id).map(function (p) { return { expediente_id: id, pasajero_id: p.id }; }));
    insertar_('expedientes', [{
      id: id, folio: siguienteFolio_('expedientes', 'EXP'), cotizacion_id: c.id, cliente_id: c.cliente_id, asesor_id: c.asesor_id, destino: c.destino,
      fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin, estado: 'confirmado', total: suma_(servicios, function (s) { return redondear_(s.cantidad * s.precio_unitario); }), notas: c.notas
    }]);
    editar_('cotizaciones', c.id, { estado: 'aceptada' });
    return { id: id };
  } },

  crearServicio: { hacer: function (d) {
    var c = cotizacionEditable_(d.cotizacion_id), datos = datosServicio_(d);
    datos.cotizacion_id = c.id;
    datos.orden = donde_('cotizacion_servicios', 'cotizacion_id', c.id).reduce(function (m, s) { return Math.max(m, s.orden + 1); }, 0);
    insertar_('cotizacion_servicios', [datos]);
  } },
  editarServicio: { hacer: function (d) { servicioEditable_(d.id); editar_('cotizacion_servicios', d.id, datosServicio_(d), d.v); } },
  quitarServicio: { hacer: function (d) { servicioEditable_(d.id); borrar_('cotizacion_servicios', [d.id]); } },

  editarExpediente: { hacer: function (d) {
    editar_('expedientes', d.id, { estado: opcion_(d, 'estado', 'estado_expediente'), notas: texto_(d, 'notas', 'las notas', false, 5000) }, d.v);
  } },
  crearReserva: { hacer: function (d) {
    var e = buscar_('expedientes', d.expediente_id, 'el expediente');
    insertar_('reservas', [{
      expediente_id: e.id, tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), descripcion: texto_(d, 'descripcion', 'la descripción', true), proveedor_id: proveedor_(d),
      estado: 'pendiente', costo: numero_(d, 'costo', 'el costo', 0), fecha_servicio: fecha_(d, 'fecha_servicio', 'fecha del servicio'), fecha_limite_pago: fecha_(d, 'fecha_limite_pago', 'límite de pago')
    }]);
  } },
  editarReserva: { hacer: function (d) {
    editar_('reservas', d.id, {
      proveedor_id: proveedor_(d), localizador: texto_(d, 'localizador', 'el localizador', false, 60), estado: opcion_(d, 'estado', 'estado_reserva'),
      costo: numero_(d, 'costo', 'el costo', 0), fecha_servicio: fecha_(d, 'fecha_servicio', 'fecha del servicio'), fecha_limite_pago: fecha_(d, 'fecha_limite_pago', 'límite de pago')
    }, d.v);
  } },

  crearPagoCliente: { hacer: function (d) {
    var p = datosPago_(d);
    p.expediente_id = buscar_('expedientes', d.expediente_id, 'el expediente').id;
    insertar_('pagos_cliente', [p]);
  } },
  quitarPagoCliente: { hacer: function (d) { buscar_('pagos_cliente', d.id, 'el pago'); borrar_('pagos_cliente', [d.id]); } },
  crearPagoProveedor: { duena: SOLO_DUENA_PAGOS_, hacer: function (d) {
    var p = datosPago_(d);
    p.reserva_id = buscar_('reservas', d.reserva_id, 'la reserva').id;
    insertar_('pagos_proveedor', [p]);
  } },
  quitarPagoProveedor: { duena: SOLO_DUENA_PAGOS_, hacer: function (d) { buscar_('pagos_proveedor', d.id, 'el pago'); borrar_('pagos_proveedor', [d.id]); } },

  editarAgencia: { duena: SOLO_DUENA_, hacer: function (d) {
    editar_('agencia', 'agencia', { nombre: texto_(d, 'nombre', 'el nombre', true, 100), telefono: texto_(d, 'telefono', 'el teléfono'), correo: correo_(d) }, d.v);
  } },
  editarMiNombre: { hacer: function (d) { editar_('perfiles', CTX_.perfil.id, { nombre: texto_(d, 'nombre', 'el nombre', true, 100) }); } },
  cambiarMiClave: { hacer: function (d) {
    var clave = String(d.clave || '');
    if (clave.length < 8) falla_('La contraseña debe tener al menos 8 caracteres.');
    if (clave !== d.repetir) falla_('Las contraseñas no son iguales.');
    ponerClave_(CTX_.perfil.id, clave);
    return { volver_a_entrar: !esPropietario_() };
  } },
  crearUsuario: { duena: SOLO_DUENA_, hacer: function (d) {
    var correo = correo_(d, true).toLowerCase();
    if (todas_('perfiles').some(function (p) { return String(p.correo).toLowerCase() === correo; })) falla_('Ya hay un usuario con ese correo.');
    var clave = claveTemporal_();
    var u = insertar_('perfiles', [{ nombre: texto_(d, 'nombre', 'el nombre', true, 100), correo: correo, rol: opcion_(d, 'rol', 'rol', 'asesor'), activo: true }])[0];
    ponerClave_(u.id, clave);
    return { clave: clave, correo: correo };
  } },
  editarUsuario: { duena: SOLO_DUENA_, hacer: function (d) {
    var u = buscar_('perfiles', d.id, 'el usuario'), activo = d.activo === true || d.activo === 'si', rol = opcion_(d, 'rol', 'rol');
    if (String(u.correo).toLowerCase() === correoPropietario_() && (!activo || rol !== 'duena')) falla_('La cuenta que publicó el sistema siempre es dueña.');
    if (u.id === CTX_.perfil.id && (!activo || rol !== 'duena')) falla_('No puedes quitarte tu propio acceso de dueña.');
    editar_('perfiles', u.id, { rol: rol, activo: activo });
  } },
  claveNueva: { duena: SOLO_DUENA_, hacer: function (d) {
    var u = buscar_('perfiles', d.id, 'el usuario'), clave = claveTemporal_();
    ponerClave_(u.id, clave);
    CacheService.getScriptCache().remove('intentos_' + huella_(String(u.correo).toLowerCase()));
    return { clave: clave, correo: u.correo };
  } },

  cargarEjemplo: { duena: SOLO_DUENA_, hacer: function () {
    if (todas_('clientes').length || todas_('proveedores').length) falla_('Los datos de ejemplo solo se cargan cuando el sistema está vacío.');
    propiedades_().setProperty('EJEMPLO', '1');
    var datos = datosDeEjemplo_(CTX_.perfil.id);
    Object.keys(datos).forEach(function (t) { insertar_(t, datos[t]); });
    return { recargar: true };
  } },
  borrarEjemplo: { duena: SOLO_DUENA_, hacer: function (d) {
    if (propiedades_().getProperty('EJEMPLO') !== '1') falla_('No hay datos de ejemplo cargados.');
    if (String(d.confirmacion || '').trim().toUpperCase() !== 'BORRAR') falla_('Escribe BORRAR para confirmar.');
    // Solo se borra lo del ejemplo; lo que la agencia capturó por su cuenta se queda, salvo lo que cuelga del ejemplo.
    var esEj = function (id) { return /^ej-/.test(String(id || '')); };
    var clientes = {}, expedientes = {}, reservas = {}, cotizaciones = {}, pasajeros = {};
    var quitar = function (tabla, condicion, marcados) {
      var ids = todas_(tabla).filter(condicion).map(function (x) { if (marcados) marcados[x.id] = 1; return x.id; });
      return function () { borrar_(tabla, ids); };
    };
    var pasos = [
      quitar('clientes', function (x) { return esEj(x.id); }, clientes),
      quitar('pasajeros', function (x) { return clientes[x.cliente_id]; }, pasajeros),
      quitar('cotizaciones', function (x) { return clientes[x.cliente_id]; }, cotizaciones),
      quitar('cotizacion_servicios', function (x) { return cotizaciones[x.cotizacion_id]; }),
      quitar('expedientes', function (x) { return clientes[x.cliente_id]; }, expedientes),
      quitar('expediente_pasajeros', function (x) { return expedientes[x.expediente_id]; }),
      quitar('reservas', function (x) { return expedientes[x.expediente_id]; }, reservas),
      quitar('pagos_cliente', function (x) { return expedientes[x.expediente_id]; }),
      quitar('pagos_proveedor', function (x) { return reservas[x.reserva_id]; })
    ];
    pasos.reverse().forEach(function (p) { p(); });
    var usados = {};
    todas_('reservas').concat(todas_('cotizacion_servicios')).forEach(function (x) { usados[x.proveedor_id] = 1; });
    quitar('proveedores', function (x) { return esEj(x.id) && !usados[x.id]; })();
    propiedades_().deleteProperty('EJEMPLO');
    return { recargar: true };
  } }
};

function datosProveedor_(d) {
  return { nombre: texto_(d, 'nombre', 'el nombre', true), tipo: opcion_(d, 'tipo', 'tipo_proveedor', 'otro'), contacto: texto_(d, 'contacto', 'el contacto'), telefono: texto_(d, 'telefono', 'el teléfono'), correo: correo_(d) };
}

// ===== Datos de ejemplo =====
// Personas y reservas inventadas. Las fechas se calculan a partir de hoy y los ids empiezan con "ej-".

function datosDeEjemplo_(asesor) {
  var base = hoy_().split('-').map(Number), sec = 0;
  var dia = function (n) { return new Date(Date.UTC(base[0], base[1] - 1, base[2] + n)).toISOString().slice(0, 10); };
  var momento = function (n) { return dia(n) + 'T18:00:00.000Z'; };
  var id = function () { return 'ej-' + ('0000' + (++sec)).slice(-4); };
  var t = { proveedores: [], clientes: [], pasajeros: [], cotizaciones: [], cotizacion_servicios: [], expedientes: [], expediente_pasajeros: [], reservas: [], pagos_cliente: [], pagos_proveedor: [] };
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
      t.reservas.push({ id: r, expediente_id: e, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, estado: reservas[i][0], localizador: reservas[i][1], fecha_limite_pago: dia(reservas[i][2]), costo: s.cantidad * s.costo_unitario, fecha_servicio: s.fecha, creado_en: momento(creado) });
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
  t.cotizaciones.forEach(function (c) { delete c.servicios; });
  return t;
}

// ===== Pantallas (HTML) =====
var INTERFAZ_ = [
  "<!DOCTYPE html>",
  "<html lang=\"es\">",
  "<head>",
  "<meta charset=\"utf-8\">",
  "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
  "<title>Agencia de viajes</title>",
  "<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Overpass:wght@700;800&display=swap\">",
  "<style>",
  ":root {",
  "  --noche:#0b3440; --noche2:#114656; --laguna:#0b7285; --laguna2:#085866; --cielo:#dff1f4; --cielo2:#b4dde3;",
  "  --sol:#f6b93b; --coral:#d9622b; --fondo:#eff4f5; --papel:#fff; --tinta:#10252c; --gris:#3f555d; --suave:#566b73;",
  "  --linea:#dbe5e8; --linea2:#e9f0f1; --borde:#bfced3;",
  "  --rojo:#b3261e; --rojof:#fdecea; --ambar:#8a4b00; --ambarf:#fff3d6; --verde:#0a6b4a; --verdef:#def5ea; --azul:#1c4f9c; --azulf:#e5eefb;",
  "  --titulo: Overpass, \"Segoe UI\", system-ui, sans-serif;",
  "}",
  "* { box-sizing: border-box; }",
  "html { color-scheme: light; }",
  "body { margin: 0; background: var(--fondo); color: var(--tinta); font: 14.5px/1.45 Figtree, system-ui, -apple-system, \"Segoe UI\", sans-serif; }",
  "h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }",
  "h1, h2, h3 { font-family: var(--titulo); }",
  "ul, ol { list-style: none; }",
  "a { color: var(--laguna2); text-decoration: none; cursor: pointer; }",
  "a:hover { text-decoration: underline; }",
  "button, input, select, textarea { font: inherit; color: inherit; }",
  ":focus-visible { outline: 3px solid var(--sol); outline-offset: 2px; }",
  "[hidden] { display: none !important; }",
  "svg.ico { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }",
  ".escena { display: block; width: 100%; height: 100%; }",
  "",
  "/* Marco */",
  "#app { min-height: 100vh; }",
  ".marco { display: grid; grid-template-columns: 224px minmax(0, 1fr); min-height: 100vh; }",
  ".lado { background: var(--noche); color: #fff; display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; overflow-y: auto; }",
  ".marca { padding: 20px 18px 18px; display: flex; align-items: center; gap: 11px; }",
  ".marca i { width: 38px; height: 38px; border-radius: 10px; background: var(--sol); color: var(--noche); display: grid; place-items: center; flex: none; }",
  ".marca i svg { width: 22px; height: 22px; }",
  ".marca b { font: 700 17px/1.2 var(--titulo); overflow-wrap: anywhere; }",
  ".menu { display: flex; flex-direction: column; gap: 3px; padding: 0 10px; }",
  ".menu a { display: flex; align-items: center; gap: 11px; padding: 10px 11px; border-radius: 8px; color: #cfe6ea; white-space: nowrap; }",
  ".menu a:hover { background: var(--noche2); color: #fff; text-decoration: none; }",
  ".menu a[aria-current] { background: #fff; color: var(--noche); font-weight: 600; }",
  ".menu em { margin-left: auto; font-style: normal; font-size: 12.5px; font-weight: 600; background: var(--sol); color: var(--noche); border-radius: 99px; padding: 0 7px; line-height: 20px; }",
  ".yo { margin-top: auto; padding: 14px 18px 18px; display: flex; gap: 10px; align-items: center; }",
  ".yo small { display: block; color: var(--cielo2); font-size: 13px; }",
  ".yo a, .yo button { color: #fff; text-decoration: underline; text-underline-offset: 3px; font-size: 13px; padding: 0; }",
  ".barra-sup { display: flex; gap: 10px; align-items: center; padding: 14px 30px; background: var(--papel); border-bottom: 1px solid var(--linea); position: sticky; top: 0; z-index: 12; }",
  ".busca { position: relative; flex: 1; max-width: 480px; margin-right: auto; }",
  ".busca > svg { position: absolute; left: 12px; top: 11px; color: var(--suave); }",
  ".busca input { width: 100%; border: 1px solid var(--borde); border-radius: 99px; padding: 9px 14px 9px 38px; background: var(--fondo); }",
  ".busca input:focus { background: #fff; border-color: var(--laguna); outline: none; box-shadow: 0 0 0 3px var(--cielo); }",
  ".hallados { position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #fff; border: 1px solid var(--linea); border-radius: 12px; box-shadow: 0 14px 40px rgba(11,52,64,.18); padding: 6px; z-index: 20; }",
  ".hallados a { display: flex; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 8px; color: inherit; }",
  ".hallados a:hover, .hallados a:focus { background: var(--cielo); text-decoration: none; }",
  ".hallados a:hover .redondo { background: #fff; }",
  ".hallados p { padding: 10px; color: var(--suave); }",
  ".contenido { padding: 26px 30px 60px; max-width: 1320px; width: 100%; }",
  "",
  "/* Títulos y botones */",
  ".encabezado { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 20px; }",
  ".encabezado h1 { font-size: 29px; font-weight: 800; letter-spacing: -.015em; line-height: 1.15; }",
  ".encabezado p { color: var(--gris); margin-top: 3px; }",
  ".acciones { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }",
  ".boton { display: inline-flex; align-items: center; justify-content: center; gap: 7px; border-radius: 8px; padding: 9px 15px; font-weight: 600; border: 1px solid transparent; cursor: pointer; background: var(--laguna); color: #fff; white-space: nowrap; }",
  ".boton:hover { background: var(--laguna2); text-decoration: none; }",
  ".boton.sec { background: #fff; color: var(--tinta); border-color: var(--borde); }",
  ".boton.sec:hover { background: var(--cielo); }",
  ".boton.peligro { background: #fff; color: var(--rojo); border-color: #edb9b5; }",
  ".boton.peligro:hover { background: var(--rojof); }",
  ".liga { background: none; border: 0; padding: 4px; cursor: pointer; color: var(--laguna2); font-size: 13.5px; font-weight: 500; }",
  ".liga:hover { text-decoration: underline; }",
  ".liga.tenue { color: var(--suave); font-weight: 400; }",
  ".liga.tenue:hover { color: var(--rojo); }",
  "button:disabled { opacity: .5; cursor: default; }",
  "",
  "/* Paneles */",
  ".tarjeta { background: var(--papel); border: 1px solid var(--linea); border-radius: 14px; min-width: 0; }",
  ".tarjeta > header { padding: 15px 20px 0; display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; }",
  ".tarjeta h2 { font-size: 17px; font-weight: 700; line-height: 1.3; }",
  ".tarjeta > header small { color: var(--suave); font-size: 13.5px; }",
  ".cuerpo { padding: 14px 20px 18px; }",
  ".tarjeta > header + .tabla { margin-top: 12px; }",
  ".rejilla { display: grid; gap: 18px; }",
  ".r2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  ".r3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }",
  ".r32 { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; }",
  ".r32.par { align-items: stretch; }",
  ".separa { margin-bottom: 18px; }",
  ".menor { font-size: 13.5px; color: var(--suave); }",
  ".vacio { color: var(--suave); text-align: center; padding: 22px 0; }",
  ".arriba { border-top: 1px solid var(--linea2); margin-top: 16px; padding-top: 16px; }",
  "",
  "/* Cifras: una sola franja dividida */",
  ".cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); background: var(--papel); border: 1px solid var(--linea); border-radius: 14px; margin-bottom: 18px; overflow: hidden; }",
  ".cifra { padding: 15px 20px 14px; color: inherit; display: block; box-shadow: -1px -1px 0 var(--linea); }",
  "a.cifra:hover { background: var(--cielo); text-decoration: none; }",
  ".cifra span { color: var(--gris); display: flex; align-items: center; gap: 7px; font-size: 14px; }",
  ".cifra span svg { color: var(--laguna); }",
  ".cifra b { display: block; font: 800 25px/1.2 var(--titulo); margin: 6px 0 2px; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }",
  ".cifra small { font-size: 13.5px; color: var(--suave); display: block; }",
  ".sube { color: var(--verde); font-weight: 600; } .baja { color: var(--rojo); font-weight: 600; }",
  "",
  "/* Boleto: la próxima salida y la portada de cada viaje */",
  ".boleto { display: grid; grid-template-columns: minmax(0, 1fr) 296px; border-radius: 18px; color: #fff; margin-bottom: 18px; position: relative; overflow: hidden; }",
  ".boleto .vista { position: relative; min-height: 236px; display: flex; flex-direction: column; justify-content: flex-end; padding: 22px 26px; }",
  ".boleto .vista .escena { position: absolute; inset: 0; }",
  ".boleto .vista::after { content: \"\"; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(11,52,64,.93) 0%, rgba(11,52,64,.74) 45%, rgba(11,52,64,.05) 80%); }",
  ".boleto .vista > div { position: relative; z-index: 1; max-width: 560px; }",
  ".boleto h1, .boleto h2 { font-size: 34px; font-weight: 800; line-height: 1.1; letter-spacing: -.02em; margin: 5px 0 7px; text-wrap: balance; }",
  ".boleto a:not(.boton) { color: #fff; text-decoration: underline; text-underline-offset: 3px; }",
  ".boleto .acciones { margin-top: 16px; }",
  ".talon { background: #fff; color: var(--tinta); padding: 20px 22px; border-left: 3px dotted var(--noche); position: relative; display: flex; flex-direction: column; justify-content: center; }",
  ".talon::before, .talon::after { content: \"\"; position: absolute; left: -13px; width: 24px; height: 24px; border-radius: 50%; background: var(--fondo); }",
  ".talon::before { top: -12px; } .talon::after { bottom: -12px; }",
  ".talon .cuenta { font: 800 42px/1 var(--titulo); }",
  ".talon .cuenta small { font: 500 15px/1.2 Figtree, sans-serif; color: var(--gris); margin-left: 6px; }",
  ".revision { margin-top: 13px; display: grid; gap: 7px; }",
  ".revision li { display: grid; grid-template-columns: 20px 1fr auto; gap: 8px; align-items: center; }",
  ".revision svg { width: 18px; height: 18px; }",
  ".revision .bien svg { color: var(--verde); } .revision .falta svg { color: var(--ambar); } .revision .nada svg { color: var(--borde); }",
  ".revision span:last-child { color: var(--suave); font-variant-numeric: tabular-nums; font-size: 13.5px; }",
  "",
  "/* Por hacer */",
  ".tareas li { border-top: 1px solid var(--linea2); }",
  ".tareas > li:first-child { border-top: 0; }",
  ".tareas a { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 0; color: inherit; }",
  ".tareas a:hover { text-decoration: none; }",
  ".tareas a:hover b { color: var(--laguna2); text-decoration: underline; }",
  ".tareas b { font-weight: 600; display: block; }",
  ".tareas .der { text-align: right; font-variant-numeric: tabular-nums; }",
  ".redondo { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--cielo); color: var(--laguna2); flex: none; }",
  ".redondo.n1 { background: var(--rojof); color: var(--rojo); } .redondo.n2 { background: var(--ambarf); color: var(--ambar); }",
  ".avatar { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; font: 700 14px/1 var(--titulo); flex: none; background: var(--cielo2); color: var(--noche); }",
  ".avatar.a1 { background: #fbdc9b; } .avatar.a2 { background: #f7c9b2; } .avatar.a3 { background: #c9d8f5; } .avatar.a4 { background: #c5e8d6; }",
  ".avatar.grande { width: 66px; height: 66px; font-size: 25px; }",
  ".quien { display: flex; gap: 11px; align-items: center; min-width: 0; }",
  ".quien a, .quien b { font-weight: 600; }",
  "",
  "/* Calendario de salidas */",
  ".agenda { overflow-x: auto; }",
  ".agenda > div { min-width: 620px; position: relative; padding-top: 28px; }",
  ".semanas { position: absolute; inset: 0; pointer-events: none; }",
  ".semanas i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--linea); font-style: normal; font-size: 13px; color: var(--suave); padding-left: 6px; white-space: nowrap; }",
  ".semanas .hoy { border-left: 2px solid var(--coral); color: var(--coral); font-weight: 600; z-index: 1; }",
  ".agenda .renglon { position: relative; height: 40px; }",
  ".agenda .renglon a { position: absolute; top: 4px; height: 32px; display: flex; align-items: center; color: var(--tinta); gap: 8px; white-space: nowrap; }",
  ".agenda .renglon a > i { height: 100%; border-radius: 6px; background: var(--laguna); flex: none; min-width: 12px; }",
  ".agenda .renglon a.viajando > i { background: var(--sol); }",
  ".agenda .renglon a.al-reves { flex-direction: row-reverse; }",
  ".agenda .renglon a > span { background: rgba(255,255,255,.9); padding: 0 3px; }",
  "",
  "/* Gráficas */",
  ".barras { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 10px; height: 200px; }",
  ".barras > div { display: grid; grid-template-rows: minmax(0, 1fr) auto; text-align: center; min-width: 0; }",
  ".barras .cols { display: flex; justify-content: center; align-items: flex-end; gap: 2px; border-bottom: 1px solid var(--borde); padding-top: 22px; }",
  ".barras .col { position: relative; width: 24px; background: #0a7ea4; border-radius: 4px 4px 0 0; min-height: 0; }",
  ".barras .col.dos { background: var(--coral); }",
  ".barras .col > span { position: absolute; bottom: calc(100% + 3px); left: 50%; transform: translateX(-50%); font-size: 13px; white-space: nowrap; }",
  ".barras small { padding-top: 6px; font-size: 13px; color: var(--gris); }",
  ".leyenda { display: flex; gap: 16px; font-size: 13.5px; color: var(--gris); }",
  ".leyenda i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 6px; background: #0a7ea4; }",
  ".leyenda i.dos { background: var(--coral); }",
  ".tendidas { display: grid; gap: 11px; }",
  ".tendidas li { display: grid; gap: 4px; }",
  ".tendidas div { display: flex; justify-content: space-between; gap: 10px; }",
  ".tendidas div span:last-child { font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--gris); }",
  ".pista { height: 8px; border-radius: 4px; background: var(--linea2); overflow: hidden; display: block; }",
  ".pista i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--laguna); }",
  ".pista i.lista-ok { background: #1c9b6c; }",
  ".partida { display: flex; gap: 2px; height: 14px; border-radius: 5px; overflow: hidden; background: var(--linea2); }",
  ".partida i { background: var(--laguna); } .partida i.dos { background: var(--sol); }",
  "#tip { position: fixed; z-index: 50; background: var(--noche); color: #fff; border-radius: 8px; padding: 7px 11px; font-size: 13.5px; pointer-events: none; white-space: pre-line; max-width: 260px; }",
  "",
  "/* Tarjetas de viaje */",
  ".viajes { display: grid; grid-template-columns: repeat(auto-fill, minmax(286px, 1fr)); gap: 18px; }",
  ".viaje { background: #fff; border: 1px solid var(--linea); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; color: inherit; }",
  ".viaje:hover { border-color: var(--laguna); text-decoration: none; }",
  ".viaje .foto { height: 104px; position: relative; }",
  ".viaje .foto .insignia { position: absolute; right: 10px; top: 10px; }",
  ".viaje .foto strong { position: absolute; left: 0; bottom: 0; background: #fff; padding: 5px 12px 0 16px; border-radius: 0 10px 0 0; font: 800 15px/1.4 var(--titulo); }",
  ".viaje .det { padding: 7px 16px 15px; display: grid; gap: 10px; flex: 1; align-content: start; }",
  ".viaje h3 { font-size: 18px; font-weight: 700; line-height: 1.25; }",
  ".medidor { display: grid; gap: 4px; font-size: 13.5px; }",
  ".medidor div { display: flex; justify-content: space-between; gap: 8px; }",
  "",
  "/* Tablero de cotizaciones */",
  ".columnas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; align-items: start; }",
  ".columna { background: #e3ecee; border-radius: 14px; padding: 12px 10px; min-width: 0; }",
  ".columna > header { display: flex; justify-content: space-between; align-items: baseline; padding: 0 5px 10px; gap: 8px; }",
  ".columna h2 { font-size: 16px; font-weight: 700; }",
  ".columna ul { display: grid; gap: 10px; }",
  ".cot { display: block; background: #fff; border-radius: 10px; overflow: hidden; color: inherit; border: 1px solid transparent; }",
  ".cot:hover { border-color: var(--laguna); text-decoration: none; }",
  ".cot .foto { height: 46px; }",
  ".cot .det { padding: 9px 12px 11px; }",
  ".cot b { font: 700 15.5px/1.3 var(--titulo); display: block; }",
  ".cot .pie { display: flex; justify-content: space-between; align-items: baseline; margin-top: 7px; gap: 6px; flex-wrap: wrap; }",
  ".cot .pie strong { font-variant-numeric: tabular-nums; }",
  "",
  "/* Pasos */",
  ".pasos { display: flex; margin: 0 0 18px; background: #fff; border: 1px solid var(--linea); border-radius: 14px; overflow-x: auto; }",
  ".pasos li { flex: 1; padding: 11px 14px; display: flex; align-items: center; gap: 9px; color: var(--suave); white-space: nowrap; }",
  ".pasos li + li { border-left: 1px solid var(--linea2); }",
  ".pasos i { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--borde); display: grid; place-items: center; flex: none; }",
  ".pasos i svg { width: 14px; height: 14px; stroke-width: 3; }",
  ".pasos .hecho { color: var(--tinta); } .pasos .hecho i { background: var(--laguna); border-color: var(--laguna); color: #fff; }",
  ".pasos .ahora { color: var(--tinta); font-weight: 700; background: var(--cielo); } .pasos .ahora i { border-color: var(--laguna); background: #fff; }",
  ".pasos .mal { color: var(--rojo); font-weight: 700; background: var(--rojof); }",
  "",
  "/* Itinerario */",
  ".itinerario li { display: grid; grid-template-columns: 74px 36px minmax(0, 1fr); gap: 12px; padding-bottom: 16px; position: relative; align-items: start; }",
  ".itinerario li:not(:last-child)::before { content: \"\"; position: absolute; left: 103px; top: 36px; bottom: 0; border-left: 2px dotted var(--borde); }",
  ".itinerario time { text-align: right; font-weight: 600; padding-top: 7px; font-size: 14px; }",
  ".itinerario li > div { padding-top: 6px; }",
  "",
  "/* Listas y tablas */",
  ".lista li { border-top: 1px solid var(--linea2); }",
  ".lista li:first-child { border-top: 0; }",
  ".fila { display: flex; justify-content: space-between; gap: 14px; padding: 9px 0; color: inherit; align-items: center; }",
  ".fila > :first-child { min-width: 0; }",
  ".fila > :last-child { text-align: right; flex: none; }",
  ".tabla { overflow-x: auto; background: var(--papel); border: 1px solid var(--linea); border-radius: 14px; }",
  ".tarjeta .tabla { border: 0; border-radius: 0 0 14px 14px; }",
  "table { border-collapse: collapse; width: 100%; }",
  "th { text-align: left; font-weight: 600; font-size: 13.5px; color: var(--gris); background: #f5f9fa; padding: 9px 14px; white-space: nowrap; border-bottom: 1px solid var(--linea); }",
  "td { padding: 10px 14px; border-top: 1px solid var(--linea2); vertical-align: middle; }",
  "tbody tr:first-child td { border-top: 0; }",
  "tbody tr:hover td { background: #f8fbfc; }",
  ".num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }",
  ".nr { white-space: nowrap; }",
  ".editable td, .editable th { padding: 7px 5px; }",
  ".editable td:first-child, .editable th:first-child { padding-left: 20px; }",
  ".editable td:last-child, .editable th:last-child { padding-right: 14px; white-space: nowrap; text-align: right; }",
  ".editable tr.cambiada td { background: var(--ambarf); }",
  ".editable tr.cambiada .guardar { background: var(--laguna); color: #fff; border-radius: 6px; padding: 4px 8px; }",
  ".editable input, .editable select { width: 100%; border: 1px solid var(--linea); background: #fff; border-radius: 6px; padding: 6px; }",
  ".editable input:hover:enabled, .editable select:hover:enabled { border-color: var(--borde); }",
  ".editable input:focus, .editable select:focus { border-color: var(--laguna); outline: none; box-shadow: 0 0 0 2px var(--cielo2); }",
  ".editable input:disabled, .editable select:disabled { color: inherit; opacity: 1; appearance: none; border-color: transparent; background: none; }",
  ".editable input[type=number] { text-align: right; appearance: textfield; -moz-appearance: textfield; }",
  ".editable input::-webkit-inner-spin-button { display: none; }",
  ".editable input[type=date] { width: 128px; }",
  ".apagada { opacity: .55; }",
  "",
  "/* Formularios */",
  ".campo { display: block; min-width: 0; }",
  ".campo > span { display: block; font-size: 13.5px; font-weight: 500; color: var(--gris); margin-bottom: 4px; }",
  ".campo input, .campo select, .campo textarea, .suelto { width: 100%; border: 1px solid var(--borde); border-radius: 8px; padding: 9px 11px; background: #fff; }",
  ".campo input:focus, .campo select:focus, .campo textarea:focus, .suelto:focus { border-color: var(--laguna); outline: none; box-shadow: 0 0 0 3px var(--cielo); }",
  ".suelto { width: auto; }",
  ".campo input, .campo select, .suelto { height: 42px; }",
  ".liga .ico { width: 16px; height: 16px; vertical-align: -3px; margin-right: 5px; }",
  ".forma { display: grid; gap: 12px; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); align-items: end; }",
  ".forma .todo { grid-column: 1 / -1; } .forma .dos { grid-column: span 2; }",
  "summary { cursor: pointer; color: var(--laguna2); font-weight: 600; }",
  "details > .forma { margin-top: 12px; }",
  "",
  ".insignia { display: inline-block; border-radius: 6px; padding: 2px 9px; font-size: 13.5px; font-weight: 600; background: #e4eaec; color: #334a52; white-space: nowrap; }",
  ".i-enviada, .i-en_viaje { background: var(--azulf); color: var(--azul); }",
  ".i-aceptada, .i-confirmado, .i-confirmada { background: var(--verdef); color: var(--verde); }",
  ".i-rechazada, .i-cancelado, .i-cancelada { background: var(--rojof); color: var(--rojo); }",
  ".i-pendiente { background: var(--ambarf); color: var(--ambar); }",
  ".rojo { color: var(--rojo); font-weight: 600; } .ambar { color: var(--ambar); font-weight: 600; } .verde { color: var(--verde); font-weight: 600; }",
  ".filtros { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; align-items: center; }",
  ".ficha { border-radius: 8px; padding: 7px 13px; border: 1px solid var(--borde); background: #fff; color: var(--gris); cursor: pointer; font-weight: 500; }",
  ".ficha:hover { background: var(--cielo); }",
  ".ficha[aria-pressed=true] { background: var(--noche); border-color: var(--noche); color: #fff; }",
  ".empuja { margin-left: auto; }",
  ".aviso { background: var(--ambarf); padding: 8px 30px; color: #5c3500; }",
  "",
  "/* Proveedores */",
  ".provs { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; }",
  ".prov { background: #fff; border: 1px solid var(--linea); border-radius: 14px; padding: 16px 18px; display: grid; gap: 12px; align-content: space-between; }",
  ".prov dl { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: 10px; }",
  ".prov dt { font-size: 13.5px; color: var(--suave); } .prov dd { font-weight: 600; font-variant-numeric: tabular-nums; }",
  "",
  "/* Entrada */",
  ".entrada { min-height: 100vh; display: grid; grid-template-columns: 1.3fr 1fr; background: #fff; }",
  ".entrada .vista { min-height: 180px; }",
  ".entrada .cuerpo { align-self: center; padding: 30px clamp(20px, 5vw, 70px); max-width: 520px; width: 100%; }",
  ".entrada h1 { font-size: 32px; font-weight: 800; line-height: 1.12; margin-bottom: 8px; }",
  ".entrada form { display: grid; gap: 13px; margin-top: 20px; }",
  ".error { background: var(--rojof); color: var(--rojo); border-radius: 8px; padding: 9px 12px; }",
  ".cargando { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 14px; color: var(--gris); }",
  ".cargando svg { width: 54px; height: 54px; color: var(--laguna); }",
  "",
  "#globo { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); background: var(--noche); color: #fff; border-radius: 10px; padding: 11px 18px; max-width: min(520px, calc(100vw - 32px)); z-index: 60; box-shadow: 0 6px 24px rgba(0,0,0,.25); }",
  "#globo.malo { background: #8c1d17; }",
  "#trabajando { position: fixed; top: 0; left: 0; right: 0; height: 4px; background: var(--sol); z-index: 40; animation: pulso .8s ease-in-out infinite alternate; }",
  "@keyframes pulso { from { opacity: .3; } to { opacity: 1; } }",
  "@media (prefers-reduced-motion: reduce) { #trabajando { animation: none; } }",
  "dialog { border: 0; border-radius: 16px; padding: 24px; width: min(480px, calc(100vw - 32px)); box-shadow: 0 20px 60px rgba(0,0,0,.3); color: inherit; }",
  "dialog.ancha { width: min(660px, calc(100vw - 32px)); }",
  "dialog::backdrop { background: rgba(11,52,64,.6); }",
  "dialog h2 { font-size: 20px; margin-bottom: 14px; }",
  "dialog .acciones { justify-content: flex-end; margin-top: 18px; }",
  ".clave { font: 600 18px/1.4 ui-monospace, Menlo, Consolas, monospace; background: var(--cielo); border-radius: 8px; padding: 10px 12px; margin-top: 10px; user-select: all; }",
  "",
  "/* Cotización para el cliente */",
  ".papel { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 14px; overflow: hidden; border: 1px solid var(--linea); print-color-adjust: exact; -webkit-print-color-adjust: exact; }",
  ".papel .cab { display: flex; justify-content: space-between; gap: 20px; padding: 24px 40px 20px; }",
  ".papel .cab b { font: 800 24px/1.2 var(--titulo); }",
  ".papel .portada { height: 190px; position: relative; }",
  ".papel .portada h1 { position: absolute; left: 0; bottom: 0; background: #fff; padding: 12px 26px 0 40px; border-radius: 0 16px 0 0; font-size: 32px; font-weight: 800; line-height: 1.15; max-width: 85%; }",
  ".papel .int { padding: 6px 40px 36px; }",
  ".papel dl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin: 12px 0 24px; }",
  ".papel dt, .datos dt { color: var(--suave); font-size: 13.5px; }",
  ".papel dd, .datos dd { font-weight: 600; }",
  ".papel .serv { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 14px; padding: 11px 0; border-top: 1px solid var(--linea); align-items: center; break-inside: avoid; }",
  ".papel .total { display: flex; justify-content: space-between; align-items: flex-end; background: var(--noche); color: #fff; border-radius: 12px; padding: 16px 20px; margin-top: 12px; gap: 14px; break-inside: avoid; }",
  ".papel .total b { font: 800 28px/1.1 var(--titulo); display: block; }",
  ".papel .notas { white-space: pre-line; margin-top: 22px; }",
  ".papel h2 { font-size: 17px; margin-bottom: 6px; }",
  ".datos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }",
  "",
  "@media (max-width: 1120px) { .r2, .r32, .r3 { grid-template-columns: minmax(0, 1fr); } .columnas { grid-template-columns: repeat(4, 240px); overflow-x: auto; } }",
  "@media (max-width: 800px) {",
  "  .marco { grid-template-columns: minmax(0, 1fr); align-content: start; }",
  "  .lado { position: static; height: auto; display: grid; grid-template-columns: 1fr auto; align-items: center; min-width: 0; overflow: visible; }",
  "  .marca { padding: 12px 16px; }",
  "  .menu { grid-column: 1 / -1; grid-row: 2; flex-direction: row; overflow-x: auto; padding: 0 10px 12px; }",
  "  .yo { margin: 0; padding: 10px 16px; text-align: right; } .yo .avatar { display: none; }",
  "  .barra-sup { padding: 10px 16px; position: static; flex-wrap: wrap; } .busca { flex-basis: 100%; max-width: none; } .barra-sup .boton { flex: 1; }",
  "  .contenido { padding: 18px 16px 50px; } .aviso { padding: 8px 16px; }",
  "  .encabezado h1 { font-size: 25px; }",
  "  .forma { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  "  .cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cifra { padding: 12px 14px; } .cifra b { font-size: 18px; }",
  "  .boleto { grid-template-columns: minmax(0, 1fr); } .boleto h1, .boleto h2 { font-size: 27px; } .boleto .vista { padding: 18px; min-height: 210px; }",
  "  .boleto .vista::after { background: rgba(11,52,64,.72); }",
  "  .talon { border-left: 0; border-top: 3px dotted var(--noche); } .talon::before, .talon::after { display: none; }",
  "  .campo input, .campo select, .campo textarea, .busca input { font-size: 16px; }",
  "  .entrada { grid-template-columns: 1fr; grid-template-rows: 200px 1fr; } .entrada .cuerpo { align-self: start; }",
  "  .papel .cab, .papel .int { padding-left: 20px; padding-right: 20px; } .papel dl { grid-template-columns: 1fr 1fr; } .papel .portada h1 { padding-left: 20px; font-size: 26px; }",
  "  .barras .col { width: 16px; }",
  "}",
  "@media print {",
  "  @page { margin: 12mm; }",
  "  .lado, .barra-sup, .no-imprimir, #globo, .aviso, #trabajando, #tip { display: none !important; }",
  "  .marco { display: block; } body { background: #fff; }",
  "  .contenido { padding: 0; max-width: none; } .papel { border: 0; border-radius: 0; max-width: none; }",
  "}",
  "</style>",
  "</head>",
  "<body>",
  "<div id=\"trabajando\" hidden></div>",
  "<div id=\"app\"><div class=\"cargando\"><svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M10.500 13.500L3 11l1.500-1.500 7 .5L16 5.500c1-1 3-1.500 3.500-1s0 2.500-1 3.500L14 12.500l.5 7L13 21l-2.500-7.500z\"/></svg><p>Abriendo el sistema…</p></div></div>",
  "<div id=\"globo\" role=\"status\" aria-live=\"polite\" hidden></div>",
  "<div id=\"tip\" hidden></div>",
  "<dialog id=\"ventana\"></dialog>",
  "",
  "<script>",
  "(function () {",
  "'use strict';",
  "",
  "// ===== Utilidades =====",
  "var ETQ = {",
  "  tipo_servicio: { vuelo: 'Vuelo', hotel: 'Hotel', traslado: 'Traslado', tour: 'Tour', seguro: 'Seguro', otro: 'Otro' },",
  "  tipo_proveedor: { aerolinea: 'Aerolínea', hotel: 'Hotel', operador: 'Operador', transporte: 'Transporte', seguro: 'Seguro', otro: 'Otro' },",
  "  estado_cotizacion: { borrador: 'Borrador', enviada: 'Enviada', aceptada: 'Aceptada', rechazada: 'Rechazada' },",
  "  estado_expediente: { confirmado: 'Confirmado', en_viaje: 'En viaje', terminado: 'Terminado', cancelado: 'Cancelado' },",
  "  estado_reserva: { pendiente: 'Pendiente', confirmada: 'Confirmada', cancelada: 'Cancelada' },",
  "  metodo_pago: { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', otro: 'Otro' },",
  "  rol: { duena: 'Dueña', asesor: 'Asesor' }",
  "};",
  "var CANALES = ['WhatsApp', 'Facebook', 'Instagram', 'Teléfono', 'Recomendación', 'En persona', 'Página web', 'Otro'];",
  "var $ = function (s, raiz) { return (raiz || document).querySelector(s); };",
  "var formatoMXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });",
  "function dinero(n) { return formatoMXN.format(Number(n) || 0); }",
  "function esc(v) { return String(v == null ? '' : v).replace(/[&<>\"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }",
  "function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }",
  "function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }",
  "function hoy(mas) { var d = new Date(); d.setDate(d.getDate() + (mas || 0)); return iso(d); }",
  "function local(momento) { return momento ? iso(new Date(momento)) : null; }",
  "function fecha(f) {",
  "  if (!f) return '—';",
  "  var p = f.slice(0, 10).split('-').map(Number);",
  "  return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });",
  "}",
  "function suma(l, f) { return r2(l.reduce(function (s, x) { return s + Number(f(x)); }, 0)); }",
  "function por(campo, desc) {",
  "  return function (a, b) {",
  "    var x = a[campo], y = b[campo];",
  "    if (x === y) return 0;",
  "    if (x == null) return 1; if (y == null) return -1;",
  "    return (x < y ? -1 : 1) * (desc ? -1 : 1);",
  "  };",
  "}",
  "function plano(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); }",
  "function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }",
  "",
  "// ===== Datos en memoria y cálculos =====",
  "var DB = {}, YO = null, INFO = {}, indices = {};",
  "function tabla(t) { return DB[t] || []; }",
  "function uno(t, id) {",
  "  if (!indices[t]) { indices[t] = {}; tabla(t).forEach(function (x) { indices[t][x.id] = x; }); }",
  "  return indices[t][id] || null;",
  "}",
  "function de(t, campo, id) { return tabla(t).filter(function (x) { return x[campo] === id; }); }",
  "function nombreDe(t, id) { var x = uno(t, id); return x ? x.nombre : ''; }",
  "",
  "function recibir(r) {",
  "  DB = r.datos; indices = {}; INFO = { propietario: r.propietario, hoja: r.hoja, ejemplo: r.ejemplo };",
  "  YO = uno('perfiles', r.perfil_id);",
  "}",
  "function aplicar(cambios) {",
  "  Object.keys(cambios || {}).forEach(function (t) {",
  "    var c = cambios[t], fuera = {};",
  "    c.quitar.forEach(function (id) { fuera[id] = 1; });",
  "    var lista = tabla(t).filter(function (x) { return !fuera[x.id]; });",
  "    c.poner.forEach(function (n) {",
  "      if (fuera[n.id]) return;",
  "      var i = lista.findIndex(function (x) { return x.id === n.id; });",
  "      if (i < 0) lista.push(n); else lista[i] = n;",
  "    });",
  "    DB[t] = lista;",
  "  });",
  "  indices = {};",
  "  if (YO) YO = uno('perfiles', YO.id) || YO;",
  "}",
  "function verCot(c) {",
  "  var s = de('cotizacion_servicios', 'cotizacion_id', c.id);",
  "  var precio = suma(s, function (x) { return r2(x.cantidad * x.precio_unitario); }), costo = suma(s, function (x) { return r2(x.cantidad * x.costo_unitario); });",
  "  return Object.assign({}, c, { cliente: nombreDe('clientes', c.cliente_id), precio: precio, costo: costo, margen: r2(precio - costo), pct: precio > 0 ? Math.round((precio - costo) / precio * 1000) / 10 : null });",
  "}",
  "function verRes(r) {",
  "  var e = uno('expedientes', r.expediente_id), pagado = suma(de('pagos_proveedor', 'reserva_id', r.id), function (p) { return p.monto; });",
  "  return Object.assign({}, r, { exp: e, proveedor: nombreDe('proveedores', r.proveedor_id), pagado: pagado, saldo: r2(r.costo - pagado) });",
  "}",
  "function verExp(e) {",
  "  var res = de('reservas', 'expediente_id', e.id).map(verRes), pagado = suma(de('pagos_cliente', 'expediente_id', e.id), function (p) { return p.monto; });",
  "  var costo = suma(res.filter(function (r) { return r.estado !== 'cancelada'; }), function (r) { return r.costo; });",
  "  return Object.assign({}, e, { cliente: nombreDe('clientes', e.cliente_id), pagado: pagado, saldo: r2(e.total - pagado), costo: costo, pagadoProv: suma(res, function (r) { return r.pagado; }), utilidad: r2(e.total - costo) });",
  "}",
  "// Lo que se debe a proveedores: sin reservas ni expedientes cancelados.",
  "function porPagar() {",
  "  return tabla('reservas').filter(function (r) { var e = uno('expedientes', r.expediente_id); return e && e.estado !== 'cancelado' && r.estado !== 'cancelada'; }).map(verRes);",
  "}",
  "function porCobrar() { return tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).filter(function (e) { return e.saldo > 0; }).sort(por('fecha_inicio')); }",
  "",
  "// ===== Comunicación con el servidor =====",
  "var LLAVE = 'agencia_sesion', token = null, enCurso = 0;",
  "try { token = localStorage.getItem(LLAVE); } catch (e) {}",
  "function ponerToken(t) { token = t; try { t ? localStorage.setItem(LLAVE, t) : localStorage.removeItem(LLAVE); } catch (e) {} }",
  "",
  "function llamar(accion, datos) {",
  "  enCurso++; $('#trabajando').hidden = false;",
  "  return new Promise(function (bien, mal) {",
  "    google.script.run",
  "      .withSuccessHandler(function (t) { try { bien(JSON.parse(t)); } catch (e) { mal(e); } })",
  "      .withFailureHandler(mal)",
  "      .api({ token: token, accion: accion, datos: datos || {} });",
  "  }).finally(function () { enCurso--; $('#trabajando').hidden = enCurso === 0; });",
  "}",
  "",
  "var relojGlobo;",
  "function globo(texto, malo) {",
  "  var g = $('#globo');",
  "  g.textContent = texto; g.className = malo ? 'malo' : ''; g.hidden = false;",
  "  clearTimeout(relojGlobo); relojGlobo = setTimeout(function () { g.hidden = true; }, malo ? 7000 : 2600);",
  "}",
  "",
  "function recargar() {",
  "  return llamar('inicio').then(function (r) {",
  "    if (!r.ok) { if (r.codigo === 'sesion') pantallaEntrada(); else globo(r.error, true); return false; }",
  "    recibir(r); return true;",
  "  });",
  "}",
  "",
  "/** Guarda un cambio y vuelve a dibujar. Devuelve el resultado, o null si no se guardó. */",
  "function guardar(accion, datos, formaId) {",
  "  return llamar(accion, datos).then(function (r) {",
  "    if (r.ok) {",
  "      if (formaId) delete pendientes()[formaId];",
  "      aplicar(r.cambios);",
  "      return r.resultado || {};",
  "    }",
  "    if (r.codigo === 'sesion') { ponerToken(null); pantallaEntrada('Tu sesión terminó. Entra otra vez.'); return null; }",
  "    if (r.codigo === 'conflicto' || r.codigo === 'no_existe') cerrarVentana();",
  "    globo(r.error, true);",
  "    if (r.codigo === 'conflicto' || r.codigo === 'no_existe') return recargar().then(function (bien) { if (bien) dibujar(formaId); return null; });",
  "    return null;",
  "  }, function () {",
  "    // Sin respuesta no se sabe si alcanzó a guardarse: se vuelve a leer antes de dejar repetir.",
  "    cerrarVentana();",
  "    return recargar().then(function (bien) {",
  "      if (bien) dibujar();",
  "      globo('Se cortó la conexión. Revisa si el cambio quedó guardado antes de repetirlo.', true);",
  "      return null;",
  "    }, function () { globo('No hay conexión. Revisa tu internet y actualiza la página antes de repetir.', true); return null; });",
  "  });",
  "}",
  "",
  "// ===== Ilustraciones de destinos =====",
  "// Dibujos propios en SVG. Se elige uno según las palabras del destino; si no reconoce ninguna, usa el avión.",
  "var CLASES_DESTINO = [",
  "  ['asia', /japon|tokio|kioto|china|corea|seul|tailandia|bangkok|vietnam|bali|asia|singapur/],",
  "  ['parque', /disney|orlando|parque|universal|xcaret/],",
  "  ['europa', /europa|madrid|paris|roma|italia|espana|francia|londres|barcelona|lisboa|berlin|praga|grecia|atenas|amsterdam|viena/],",
  "  ['playa', /cancun|playa|cabos|vallarta|huatulco|riviera|tulum|cozumel|acapulco|mazatlan|caribe|holbox|isla|punta cana|habana|cuba|hawai|miami|ixtapa|veracruz|manzanillo|crucero|nayarit|cartagena/],",
  "  ['colonial', /oaxaca|merida|guanajuato|queretaro|puebla|san miguel|morelia|zacatecas|taxco|patzcuaro|chiapas|san cristobal|campeche|valladolid|tequila|cusco|antigua/],",
  "  ['montana', /barrancas|chihuahua|canada|banff|vancouver|patagonia|bariloche|suiza|alpes|nieve|vail|aspen|colorado|monta|sierra|valle de bravo/],",
  "  ['ciudad', /nueva york|york|cdmx|ciudad de mexico|monterrey|guadalajara|chicago|las vegas|angeles|houston|dallas|toronto|san francisco|dubai|buenos aires|bogota|santiago|sao paulo/]",
  "];",
  "function claseDestino(d) { var t = plano(d); for (var i = 0; i < CLASES_DESTINO.length; i++) if (CLASES_DESTINO[i][1].test(t)) return CLASES_DESTINO[i][0]; return 'mundo'; }",
  "",
  "function escena(destino) {",
  "  var R = function (x, y, w, h, c, r) { return '<rect x=\"' + x + '\" y=\"' + y + '\" width=\"' + w + '\" height=\"' + h + '\" fill=\"' + c + '\"' + (r ? ' rx=\"' + r + '\"' : '') + '/>'; };",
  "  var C = function (x, y, r, c) { return '<circle cx=\"' + x + '\" cy=\"' + y + '\" r=\"' + r + '\" fill=\"' + c + '\"/>'; };",
  "  var P = function (d, c, mas) { return '<path d=\"' + d + '\" fill=\"' + c + '\" ' + (mas || '') + '/>'; };",
  "  var nube = function (x, y, e) { return '<g transform=\"translate(' + x + ' ' + y + ') scale(' + e + ')\">' + P('M0 20a11 11 0 0 1 9-19 15 15 0 0 1 27-2 12 12 0 0 1 17 11 6 6 0 0 1 0 10z', '#fff', 'opacity=\".85\"') + '</g>'; };",
  "  var ventanas = function (x, y, cols, filas, c) { var s = ''; for (var i = 0; i < cols; i++) for (var j = 0; j < filas; j++) if ((i * 3 + j * 5) % 4) s += R(x + i * 9, y + j * 12, 4, 6, c); return s; };",
  "  var palmera = function (x, y, e) {",
  "    return '<g transform=\"translate(' + x + ' ' + y + ') scale(' + e + ')\">' + P('M-3 0C2-26 1-52 10-76l5 2C8-50 9-24 5 0z', '#8a5a3b') +",
  "      P('M12-75C-4-92-24-88-34-70-20-78-4-78 12-75zM12-75C0-98 8-110-10-114 12-118 20-98 12-75zM12-75C24-98 44-98 56-82 40-86 26-84 12-75zM12-75C34-80 48-68 50-48 40-64 28-72 12-75zM12-75C-8-72-18-60-18-42-10-58 0-68 12-75z', '#12705a') + '</g>';",
  "  };",
  "  var dibujos = {",
  "    playa: function () {",
  "      return R(0, 0, 400, 160, '#a9dfe6') + C(292, 58, 25, '#f6b93b') + nube(196, 26, .8) + R(0, 84, 400, 76, '#1798a8') + P('M0 100q25-7 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0v60H0z', '#0b7f92') +",
  "        P('M236 84l20-32v32zM259 84V46l24 38z', '#fff') + P('M230 87h58l-9 10h-41z', '#d9622b') + P('M150 160c60-32 160-44 250-36v36z', '#f6dca6') + P('M150 160c60-32 160-44 250-36v5c-90-7-180 4-236 31z', '#fff', 'opacity=\".7\"') + palmera(344, 142, 1);",
  "    },",
  "    ciudad: function () {",
  "      return R(0, 0, 400, 160, '#fbd7a0') + C(250, 70, 32, '#f6a03b') + P('M0 160V104h26V84h30v24h22V72h26v40h26V92h30v30h20V80h24v80z', '#e09a6b') +",
  "        R(196, 74, 32, 86, '#2f6b7e') + ventanas(201, 82, 3, 6, '#fbd98a') + P('M240 160V46h9l5-26 5 26h9v114z', '#114656') + ventanas(245, 54, 2, 8, '#fbd98a') + R(276, 88, 36, 72, '#3d8191') + ventanas(281, 95, 3, 5, '#fbe3ab') +",
  "        P('M318 160V58l30-15v117z', '#1b5565') + ventanas(323, 66, 3, 7, '#fbd98a') + R(354, 96, 46, 64, '#2f6b7e') + ventanas(359, 103, 4, 4, '#fbe3ab');",
  "    },",
  "    europa: function () {",
  "      return R(0, 0, 400, 160, '#cddff6') + nube(180, 30, .9) + nube(330, 18, .7) + P('M0 160v-34c70-18 150-8 220-14s130-10 180 0v48z', '#8fc2a4') +",
  "        P('M284 138c12-34 15-70 17-116h4c2 46 5 82 17 116h-11c-1-10-4-16-8-16s-7 6-8 16z', '#7a5a49') + R(289, 98, 28, 5, '#5f4437') + R(295, 66, 16, 4, '#5f4437') +",
  "        R(346, 98, 48, 42, '#f0d6b0') + P('M348 98a22 24 0 0 1 44 0z', '#d9622b') + R(367, 66, 5, 10, '#d9622b') + R(353, 108, 6, 32, '#c9a77a') + R(367, 108, 6, 32, '#c9a77a') + R(381, 108, 6, 32, '#c9a77a') +",
  "        R(206, 106, 26, 34, '#f5e2c5') + P('M203 106l16-15 16 15z', '#c4573a') + R(236, 114, 26, 26, '#fff1dc') + P('M233 114l16-13 16 13z', '#d9622b') + P('M0 160v-20h400v20z', '#3b8fb0');",
  "    },",
  "    colonial: function () {",
  "      return R(0, 0, 400, 160, '#fbe0b5') + C(214, 52, 22, '#f08a3c') + P('M0 160v-46l60-34 58 30 66-48 70 52 60-30 86 40v36z', '#c98663') + P('M0 160v-26c120-16 260-14 400-6v32z', '#86a35c') +",
  "        R(278, 78, 66, 62, '#f3b04a') + R(268, 54, 22, 86, '#f7c36d') + R(332, 54, 22, 86, '#f7c36d') + P('M266 54a13 16 0 0 1 26 0zM330 54a13 16 0 0 1 26 0z', '#b3402b') + P('M290 78a21 22 0 0 1 42 0z', '#c4573a') +",
  "        P('M302 140v-22a9 9 0 0 1 18 0v22z', '#6b3226') + R(275, 64, 8, 13, '#8a4632', 4) + R(339, 64, 8, 13, '#8a4632', 4) + C(311, 96, 6, '#fff3d6') +",
  "        P('M224 144l-12-20 11 12-3-22 8 21 6-22v22l12-13-11 22z', '#2f7a66') + P('M374 146l-12-20 11 12-3-22 8 21 6-22v22l12-13-11 22z', '#2f7a66');",
  "    },",
  "    montana: function () {",
  "      return R(0, 0, 400, 160, '#cfe6f2') + C(330, 40, 18, '#fbe08a') + nube(170, 26, .8) + P('M130 160l80-104 60 66 52-82 100 120z', '#5d8aa3') + P('M210 56l22 25-12 6-9-9-9 14-14-6zM322 40l25 30-14 4-11-11-9 15-14-4z', '#fff') +",
  "        P('M0 160v-24c120-24 260-14 400-4v28z', '#2f7a66') + [230, 252, 284, 350, 372].map(function (x, i) { return P('M' + x + ' ' + (150 - i % 2 * 4) + 'l11-34 11 34z', '#14533f'); }).join('');",
  "    },",
  "    asia: function () {",
  "      return R(0, 0, 400, 160, '#fde3dc') + C(236, 62, 36, '#d8432f') + P('M150 160l92-84 20-4 22 6 90 82z', '#7892b8') + P('M229 88l13-12 20-4 22 6 14 13-12 5-12-8-12 9-13-9-10 7z', '#fff') + P('M0 160v-18c130-14 280-12 400-2v20z', '#5d8b6a') +",
  "        [[326, 66, 30], [321, 88, 40], [316, 112, 50]].map(function (p) { return R(p[0] + 5, p[1], p[2] - 10, 24, '#fff1dc') + P('M' + (p[0] - 9) + ' ' + p[1] + 'q9-2 14-11h' + (p[2] - 10) + 'q5 9 14 11z', '#a8321f'); }).join('') + R(339, 42, 4, 16, '#a8321f') + R(336, 122, 10, 16, '#7c2718');",
  "    },",
  "    parque: function () {",
  "      var rayos = ''; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, x = Math.round(330 + 42 * Math.cos(a)), y = Math.round(72 + 42 * Math.sin(a)); rayos += '<path d=\"M330 72L' + x + ' ' + y + '\" stroke=\"#fff\" stroke-width=\"2\"/>' + C(x, y, 6, i % 2 ? '#d9622b' : '#f6b93b'); }",
  "      return R(0, 0, 400, 160, '#c4d4f7') + nube(150, 24, .9) + P('M0 160v-20c140-14 270-12 400-2v22z', '#5fae83') + '<path d=\"M330 72l-24 72M330 72l24 72\" stroke=\"#114656\" stroke-width=\"5\"/><circle cx=\"330\" cy=\"72\" r=\"42\" fill=\"none\" stroke=\"#114656\" stroke-width=\"4\"/>' + rayos + C(330, 72, 6, '#114656') +",
  "        R(206, 98, 58, 44, '#fff') + R(200, 82, 15, 60, '#eef3ff') + R(255, 82, 15, 60, '#eef3ff') + R(226, 66, 18, 60, '#fff') + P('M197 82l10-24 11 24zM252 82l10-24 11 24zM222 66l13-32 13 32z', '#2f62b5') + P('M227 142v-14a8 8 0 0 1 16 0v14z', '#8a5a3b');",
  "    },",
  "    mundo: function () {",
  "      return R(0, 0, 400, 160, '#8fd0dc') + C(350, 34, 20, '#fbd873') + nube(180, 104, 1.5) + nube(300, 84, 1.2) + nube(220, 26, .7) + '<path d=\"M130 134C190 118 226 92 270 70\" stroke=\"#fff\" stroke-width=\"2.500\" stroke-dasharray=\"2 8\" stroke-linecap=\"round\" fill=\"none\"/>' +",
  "        '<g transform=\"translate(294 58) rotate(-24)\">' + P('M-34 0c0-5 8-7 18-7h36c10 0 18 3 18 7s-8 7-18 7h-36c-10 0-18-2-18-7z', '#fff') + P('M-4-4L-16-30h9L14-4zM-4 4l-12 26h9L14 4z', '#0b7285') + P('M-30-2l-9-14h7l12 13z', '#d9622b') + '</g>';",
  "    }",
  "  };",
  "  return '<svg class=\"escena\" viewBox=\"0 0 400 160\" preserveAspectRatio=\"xMaxYMid slice\" aria-hidden=\"true\">' + dibujos[claseDestino(destino)]() + '</svg>';",
  "}",
  "// ===== Piezas =====",
  "var ICO = {",
  "  tablero: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', clientes: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.850M16 4.200a3.500 3.500 0 0 1 0 6.600',",
  "  cotizaciones: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6', expedientes: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', reservas: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',",
  "  pagos: 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01', proveedores: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2',",
  "  vuelo: 'M10.500 13.500L3 11l1.500-1.500 7 .5L16 5.500c1-1 3-1.500 3.500-1s0 2.500-1 3.500L14 12.500l.5 7L13 21l-2.500-7.500zM10.500 13.500L6 18M3.500 17L7 20.500', hotel: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4',",
  "  traslado: 'M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10zM4 11h16M7 16v3M17 16v3M8 13.500h.01M16 13.500h.01', tour: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5', seguro: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',",
  "  otro: 'M12 4l2.300 5 5.700.6-4.200 3.800 1.200 5.600-5-2.900L7 19l1.200-5.600L4 9.600 9.700 9z', alerta: 'M12 4L2.500 20h19zM12 10v4M12 17h.01', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2', bien: 'M5 13l4 4L19 7', punto: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',",
  "  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4', mas: 'M12 5v14M5 12h14', pasaporte: 'M6 3h12v18H6zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 17h6', pastel: 'M4 20h16v-8H4zM4 15c2 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 2 2 4 0M12 12V8M12 5v.01',",
  "  sube: 'M4 17l6-6 4 4 6-8M15 7h5v5', chat: 'M4 20l1.500-4A8 8 0 1 1 8 18.500z', tel: 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1', correo: 'M3 6h18v12H3zM3 7l9 7 9-7'",
  "};",
  "ICO.aerolinea = ICO.vuelo; ICO.operador = ICO.tour; ICO.transporte = ICO.traslado;",
  "function icono(n) { return '<svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"' + (ICO[n] || ICO.otro) + '\"/></svg>'; }",
  "function redondo(n, nivel) { return '<span class=\"redondo ' + (nivel ? 'n' + nivel : '') + '\">' + icono(n) + '</span>'; }",
  "function avatar(nombre, clase) {",
  "  var p = String(nombre || '?').replace(/^(Familia|Club|Grupo|Hotel)\\s+/i, '').split(/\\s+/), n = 0;",
  "  for (var i = 0; i < String(nombre).length; i++) n += String(nombre).charCodeAt(i);",
  "  return '<span class=\"avatar a' + (n % 5) + ' ' + (clase || '') + '\" aria-hidden=\"true\">' + esc((p[0] || '').charAt(0) + (p[1] || '').charAt(0)).toUpperCase() + '</span>';",
  "}",
  "function insignia(tipo, v) { return '<span class=\"insignia i-' + esc(v) + '\">' + esc(ETQ[tipo][v] || v) + '</span>'; }",
  "function opciones(lista, valor, vacio) {",
  "  var pares = Array.isArray(lista) ? lista : Object.keys(lista).map(function (k) { return [k, lista[k]]; });",
  "  return (vacio !== undefined ? '<option value=\"\">' + esc(vacio) + '</option>' : '') + pares.map(function (p) {",
  "    return '<option value=\"' + esc(p[0]) + '\"' + (p[0] === valor ? ' selected' : '') + '>' + esc(p[1]) + '</option>';",
  "  }).join('');",
  "}",
  "function campo(etq, nombre, valor, extra, clase) {",
  "  return '<label class=\"campo ' + (clase || '') + '\"><span>' + etq + '</span><input name=\"' + nombre + '\" value=\"' + esc(valor) + '\" ' + (extra || '') + '></label>';",
  "}",
  "function campoFecha(etq, nombre, valor, clase) { return campo(etq, nombre, valor, 'type=\"date\"', clase); }",
  "function campoDinero(etq, nombre, valor, extra) { return campo(etq, nombre, valor, 'type=\"number\" step=\"0.01\" min=\"0\" inputmode=\"decimal\" required ' + (extra || '')); }",
  "function area(etq, nombre, valor) { return '<label class=\"campo todo\"><span>' + etq + '</span><textarea name=\"' + nombre + '\" rows=\"3\">' + esc(valor) + '</textarea></label>'; }",
  "function selector(etq, nombre, lista, valor, vacio, clase, extra) { return '<label class=\"campo ' + (clase || '') + '\"><span>' + etq + '</span><select name=\"' + nombre + '\" ' + (extra || '') + '>' + opciones(lista, valor, vacio) + '</select></label>'; }",
  "function forma(id, accion, fijo, columnas, dentro, mas) {",
  "  return '<form id=\"' + id + '\" class=\"forma\" style=\"--n:' + columnas + '\" data-accion=\"' + accion + '\" data-fijo=\"' + esc(JSON.stringify(fijo || {})) + '\" ' + (mas || '') + '>' + dentro + '</form>';",
  "}",
  "function enviar(texto, clase) { return '<div class=\"todo\"><button class=\"boton ' + (clase || '') + '\">' + texto + '</button></div>'; }",
  "function boton(texto, accion, datos, clase, mas) {",
  "  return '<button type=\"button\" class=\"' + (clase || 'boton sec') + '\" data-boton=\"' + accion + '\" data-fijo=\"' + esc(JSON.stringify(datos)) + '\" ' + (mas || '') + '>' + texto + '</button>';",
  "}",
  "function ir(ruta, texto, clase, mas) { return '<a href=\"#' + esc(ruta) + '\" data-ir=\"' + esc(ruta) + '\" class=\"' + (clase || '') + '\" ' + (mas || '') + '>' + texto + '</a>'; }",
  "function abre(que, texto, clase) { return '<button type=\"button\" class=\"' + (clase || 'boton') + '\" data-abrir=\"' + esc(que) + '\">' + texto + '</button>'; }",
  "function encabezado(titulo, sub, acciones) {",
  "  return '<div class=\"encabezado\"><div><h1>' + titulo + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (acciones ? '<div class=\"acciones\">' + acciones + '</div>' : '') + '</div>';",
  "}",
  "function tarjeta(titulo, dentro, clase, sinCuerpo, junto) { return '<section class=\"tarjeta ' + (clase || '') + '\"><header><h2>' + titulo + '</h2>' + (junto || '') + '</header>' + (sinCuerpo ? dentro : '<div class=\"cuerpo\">' + dentro + '</div>') + '</section>'; }",
  "function tablaHtml(columnas, filas, vacio, clase) {",
  "  return '<div class=\"tabla ' + (clase || '') + '\"><table><thead><tr>' + columnas.map(function (c) { return c.charAt(0) === '>' ? '<th class=\"num\">' + c.slice(1) + '</th>' : '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +",
  "    (filas.length ? filas.join('') : '<tr><td colspan=\"' + columnas.length + '\" class=\"vacio\">' + (vacio || 'Sin registros todavía.') + '</td></tr>') + '</tbody></table></div>';",
  "}",
  "function td(v, clase) { return '<td' + (clase ? ' class=\"' + clase + '\"' : '') + '>' + v + '</td>'; }",
  "function lista(filas, vacio) { return filas.length ? '<ul class=\"lista\">' + filas.join('') + '</ul>' : '<p class=\"vacio\">' + vacio + '</p>'; }",
  "function cifra(ico, titulo, valor, detalle, ruta, color) {",
  "  var d = '<span>' + icono(ico) + titulo + '</span><b class=\"' + (color || '') + '\">' + valor + '</b>' + (detalle ? '<small>' + detalle + '</small>' : '');",
  "  return ruta ? ir(ruta, d, 'cifra') : '<div class=\"cifra\">' + d + '</div>';",
  "}",
  "function proveedores() { return tabla('proveedores').slice().sort(por('nombre')).map(function (p) { return [p.id, p.nombre]; }); }",
  "function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; }",
  "function corto(n) { n = Number(n) || 0; return n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + ' M' : n >= 1000 ? '$' + Math.round(n / 1000) + ' mil' : '$' + Math.round(n); }",
  "function pista(p) { return '<span class=\"pista\"><i class=\"' + (p >= 100 ? 'lista-ok' : '') + '\" style=\"width:' + p + '%\"></i></span>'; }",
  "function medidor(nombre, texto, p) { return '<div class=\"medidor\"><div><span>' + nombre + '</span><span class=\"menor\">' + texto + '</span></div>' + pista(p) + '</div>'; }",
  "function dias(a, b) { var f = function (x) { var p = x.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }; return Math.round((f(b) - f(a)) / 864e5); }",
  "function cuando(f) { var d = dias(hoy(), f); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d === -1 ? 'ayer' : d > 0 ? 'en ' + d + ' días' : 'hace ' + -d + ' días'; }",
  "function breve(f) { if (!f) return 'Sin fecha'; var p = f.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); }",
  "function whats(tel) { var n = String(tel || '').replace(/\\D/g, ''); if (n.length === 10) n = '52' + n; return n.length > 10 ? 'https://wa.me/' + n : ''; }",
  "function contacto(x, clase) {",
  "  var w = whats(x.telefono), c = clase || 'boton sec';",
  "  return (w ? '<a class=\"' + c + '\" target=\"_blank\" rel=\"noopener\" href=\"' + w + '\">' + icono('chat') + 'WhatsApp</a>' : '') + (x.correo ? '<a class=\"' + c + '\" target=\"_blank\" rel=\"noopener\" href=\"mailto:' + esc(encodeURIComponent(x.correo).replace('%40', '@')) + '\">' + icono('correo') + 'Correo</a>' : '');",
  "}",
  "",
  "/** Barras tendidas para comparar: [nombre, valor, texto] */",
  "function tendidas(l, vacio) {",
  "  var m = Math.max.apply(null, l.map(function (x) { return x[1]; }).concat(1));",
  "  return l.length ? '<ul class=\"tendidas\">' + l.map(function (x) { return '<li><div><span>' + esc(x[0]) + '</span><span>' + x[2] + '</span></div><span class=\"pista\"><i style=\"width:' + Math.max(1, x[1] / m * 100) + '%\"></i></span></li>'; }).join('') + '</ul>' : '<p class=\"vacio\">' + vacio + '</p>';",
  "}",
  "/** Columnas por mes. series: [{nombre, valores}] · una o dos, siempre en la misma escala. */",
  "function columnasMes(meses, series, tips) {",
  "  var m = Math.max.apply(null, [].concat.apply([1], series.map(function (s) { return s.valores; })));",
  "  return '<div class=\"barras\" role=\"img\" aria-label=\"' + esc(tips.join('. ').replace(/\\n/g, ', ')) + '\">' + meses.map(function (mes, i) {",
  "    return '<div data-tip=\"' + esc(tips[i]) + '\"><div class=\"cols\">' + series.map(function (s, k) { return '<div class=\"col ' + (k ? 'dos' : '') + '\" style=\"height:' + s.valores[i] / m * 100 + '%\">' + (series.length === 1 && s.valores[i] ? '<span>' + corto(s.valores[i]) + '</span>' : '') + '</div>'; }).join('') + '</div><small>' + mes.nombre + '</small></div>';",
  "  }).join('') + '</div>';",
  "}",
  "function ultimosMeses(n) {",
  "  var r = [], d = new Date();",
  "  for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); r.push({ clave: iso(x).slice(0, 7), nombre: x.toLocaleDateString('es-MX', { month: 'short' }).replace('.', ''), largo: x.toLocaleDateString('es-MX', { month: 'long' }) }); }",
  "  return r;",
  "}",
  "",
  "// ===== Lo que conviene atender =====",
  "function vigentes() { return tabla('expedientes').filter(function (e) { return e.estado === 'confirmado' || e.estado === 'en_viaje'; }).map(verExp); }",
  "function reservasDe(id) { return de('reservas', 'expediente_id', id).filter(function (r) { return r.estado !== 'cancelada'; }).map(verRes); }",
  "function viajeros(id) { return de('expediente_pasajeros', 'expediente_id', id).map(function (x) { return uno('pasajeros', x.pasajero_id); }).filter(Boolean); }",
  "function porVencer(p, e) { return p.pasaporte_vence && p.pasaporte_vence < masDias(e.fecha_fin || e.fecha_inicio || hoy(), 180); }",
  "function masDias(f, n) { var p = f.split('-').map(Number); return iso(new Date(p[0], p[1] - 1, p[2] + n)); }",
  "",
  "/** Revisión de un viaje: qué está listo y qué falta. */",
  "function revision(e) {",
  "  var r = reservasDe(e.id), ok = r.filter(function (x) { return x.estado === 'confirmada'; }).length, v = viajeros(e.id), con = v.filter(function (p) { return p.pasaporte_numero; }).length, mal = v.filter(function (p) { return porVencer(p, e); }).length;",
  "  return [",
  "    { t: 'Reservas confirmadas', v: ok + ' de ' + r.length, e: r.length && ok === r.length ? 'bien' : 'falta' },",
  "    { t: 'Pagado por el cliente', v: pct(e.pagado, e.total) + '%', e: e.saldo <= 0 ? 'bien' : 'falta' },",
  "    { t: 'Pagado a proveedores', v: pct(e.pagadoProv, e.costo) + '%', e: r.every(function (x) { return x.saldo <= 0; }) ? 'bien' : 'falta' },",
  "    { t: 'Pasaportes', v: mal ? plural(mal, 'por vencer', 'por vencer') : con + ' de ' + v.length, e: mal ? 'falta' : v.length && con === v.length ? 'bien' : 'nada' }",
  "  ];",
  "}",
  "function revisionHtml(e) { return '<ul class=\"revision\">' + revision(e).map(function (x) { return '<li class=\"' + x.e + '\">' + icono(x.e === 'bien' ? 'bien' : x.e === 'falta' ? 'alerta' : 'punto') + '<span>' + x.t + '</span><span>' + x.v + '</span></li>'; }).join('') + '</ul>'; }",
  "",
  "function porHacer() {",
  "  var h = hoy(), l = [], pon = function (nivel, ico, t, d, der, ruta, f) { l.push({ n: nivel, i: ico, t: t, d: d, r: der, a: ruta, f: f || '9999' }); };",
  "  porPagar().forEach(function (r) {",
  "    if (r.saldo > 0 && r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7)) pon(r.fecha_limite_pago < h ? 1 : 2, 'pagos', (r.fecha_limite_pago < h ? 'Pago vencido a ' : 'Pagar a ') + (r.proveedor || 'proveedor sin nombre'), r.descripcion + ', ' + r.exp.folio, dinero(r.saldo) + '<div class=\"' + (r.fecha_limite_pago < h ? 'rojo' : 'menor') + '\">' + cuando(r.fecha_limite_pago) + '</div>', 'expediente/' + r.expediente_id, r.fecha_limite_pago);",
  "  });",
  "  tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).forEach(function (e) {",
  "    if (e.saldo > 0 && e.fecha_inicio && e.fecha_inicio <= hoy(15)) pon(e.fecha_inicio <= hoy(3) ? 1 : 2, 'clientes', 'Cobrar a ' + e.cliente, e.destino + ', ' + (e.fecha_inicio >= h ? 'sale ' : 'salió ') + cuando(e.fecha_inicio), dinero(e.saldo), 'expediente/' + e.id, e.fecha_inicio);",
  "    if (e.estado !== 'confirmado' || !e.fecha_inicio) return;",
  "    if (e.fecha_inicio >= h && e.fecha_inicio <= hoy(30)) reservasDe(e.id).forEach(function (r) { if (r.estado === 'pendiente') pon(e.fecha_inicio <= hoy(7) ? 1 : 2, r.tipo, 'Confirmar ' + r.descripcion, e.cliente + ', sale ' + cuando(e.fecha_inicio), esc(r.proveedor), 'expediente/' + e.id, e.fecha_inicio); });",
  "    viajeros(e.id).forEach(function (p) { if (porVencer(p, e)) pon(2, 'pasaporte', 'Revisar pasaporte de ' + p.nombre, e.destino + ', sale ' + cuando(e.fecha_inicio), 'Vence ' + breve(p.pasaporte_vence), 'cliente/' + e.cliente_id, e.fecha_inicio); });",
  "  });",
  "  tabla('cotizaciones').forEach(function (c) {",
  "    if (c.estado === 'enviada' && c.vigencia && c.vigencia <= hoy(4)) pon(2, 'cotizaciones', 'Dar seguimiento a ' + nombreDe('clientes', c.cliente_id), c.folio + ' ' + c.destino, dinero(verCot(c).precio) + '<div class=\"menor\">' + (c.vigencia < h ? 'venció ' : 'vence ') + cuando(c.vigencia) + '</div>', 'cotizacion/' + c.id, c.vigencia);",
  "    if (c.estado === 'borrador') pon(3, 'cotizaciones', 'Terminar y enviar ' + c.folio, nombreDe('clientes', c.cliente_id) + ', ' + c.destino, dinero(verCot(c).precio), 'cotizacion/' + c.id);",
  "  });",
  "  return l.sort(function (a, b) { return a.n - b.n || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });",
  "}",
  "function tareasHtml(l) { return '<ul class=\"tareas\">' + l.map(function (x) { return '<li>' + ir(x.a, redondo(x.i, x.n) + '<div><b>' + esc(x.t) + '</b><span class=\"menor\">' + esc(x.d) + '</span></div><div class=\"der\">' + x.r + '</div>') + '</li>'; }).join('') + '</ul>'; }",
  "",
  "/** Calendario de las próximas semanas: cada viaje ocupa sus días. */",
  "function agenda() {",
  "  var ini = hoy(-3), total = 63, fin = hoy(60);",
  "  var l = vigentes().filter(function (e) { return e.fecha_inicio && e.fecha_inicio <= fin && (e.fecha_fin || e.fecha_inicio) >= ini; }).sort(por('fecha_inicio'));",
  "  if (!l.length) return '<p class=\"vacio\">No hay viajes en los próximos dos meses.</p>';",
  "  var marcas = '';",
  "  for (var i = 0; i < total; i += 7) { if (i !== 0 && Math.abs(i - 3) > 3) marcas += '<i style=\"left:' + i / total * 100 + '%\">' + breve(masDias(ini, i)) + '</i>'; }",
  "  marcas += '<i class=\"hoy\" style=\"left:' + 3 / total * 100 + '%\">Hoy</i>';",
  "  return '<div class=\"agenda\"><div><div class=\"semanas\">' + marcas + '</div>' + l.map(function (e) {",
  "    var a = Math.max(0, dias(ini, e.fecha_inicio)), b = Math.min(total, dias(ini, e.fecha_fin || e.fecha_inicio) + 1), reves = a > total * .58;",
  "    var ancho = (b - a) / total * 100, texto = '<span><b>' + esc(e.destino.split(/[,:(]/)[0]) + '</b> ' + esc(e.cliente) + '</span>';",
  "    // La barra mide lo que dura el viaje; el nombre va del lado donde hay espacio.",
  "    var caja = reves ? 'right:' + (100 - b / total * 100) + '%;left:0' : 'left:' + a / total * 100 + '%;right:0', zona = reves ? b / total * 100 : 100 - a / total * 100;",
  "    return '<div class=\"renglon\">' + ir('expediente/' + e.id, '<i style=\"width:' + ancho / zona * 100 + '%\"></i>' + texto, (e.estado === 'en_viaje' ? 'viajando ' : '') + (reves ? 'al-reves' : ''), 'style=\"' + caja + '\" data-tip=\"' + esc(e.folio + ' ' + e.destino + '\\n' + fecha(e.fecha_inicio) + ' al ' + fecha(e.fecha_fin)) + '\"') + '</div>';",
  "  }).join('') + '</div></div>';",
  "}",
  "",
  "function boleto(e, titulo, acciones, nivel) {",
  "  var h = hoy(), sale = e.fecha_inicio, enViaje = e.estado === 'en_viaje' || (sale && sale <= h && e.fecha_fin >= h), d = sale ? dias(h, sale) : null;",
  "  var cuenta = e.estado === 'cancelado' ? 'Cancelado' : e.estado === 'terminado' ? 'Terminado' : enViaje ? 'Viajando<small>regresa ' + (e.fecha_fin ? cuando(e.fecha_fin) : '') + '</small>' : d == null ? 'Sin fecha' : d < 0 ? 'Ya salió' : d === 0 ? 'Sale hoy' : d + '<small>' + (d === 1 ? 'día' : 'días') + ' para salir</small>';",
  "  return '<section class=\"boleto\"><div class=\"vista\">' + escena(e.destino) + '<div><p>' + titulo + '</p><h' + nivel + '>' + esc(e.destino) + '</h' + nivel + '><p>' + ir('cliente/' + e.cliente_id, esc(e.cliente)) + ', ' + plural(viajeros(e.id).length, 'pasajero', 'pasajeros') + '<br>' + (sale ? fecha(sale) + ' al ' + fecha(e.fecha_fin) : 'Fechas por definir') + '</p><div class=\"acciones\">' + acciones + '</div></div></div>' +",
  "    '<div class=\"talon\"><div class=\"cuenta\"' + (/^\\d/.test(cuenta) ? '' : ' style=\"font-size:30px\"') + '>' + cuenta + '</div>' + revisionHtml(e) + '</div></section>';",
  "}",
  "function tarjetaViaje(e) {",
  "  var r = reservasDe(e.id), ok = r.filter(function (x) { return x.estado === 'confirmada'; }).length;",
  "  return ir('expediente/' + e.id, '<div class=\"foto\">' + escena(e.destino) + insignia('estado_expediente', e.estado) + '<strong>' + esc(e.folio) + '</strong></div><div class=\"det\"><div><h3>' + esc(e.destino) + '</h3><p>' + esc(e.cliente) + '</p><p class=\"menor\">' + fecha(e.fecha_inicio) + (e.fecha_inicio && e.estado === 'confirmado' ? ', ' + cuando(e.fecha_inicio) : '') + '</p></div>' +",
  "    medidor('Cobrado', dinero(e.pagado) + ' de ' + dinero(e.total), pct(e.pagado, e.total)) + medidor('Reservas confirmadas', ok + ' de ' + r.length, pct(ok, r.length)) + '</div>', 'viaje', 'data-busca=\"' + esc(plano([e.folio, e.cliente, e.destino].join(' '))) + '\"');",
  "}",
  "",
  "// ===== Pantallas =====",
  "var MENU = [['tablero', 'Tablero'], ['clientes', 'Clientes'], ['cotizaciones', 'Cotizaciones'], ['expedientes', 'Expedientes'], ['reservas', 'Reservas'], ['pagos', 'Pagos'], ['proveedores', 'Proveedores']];",
  "var filtros = {};",
  "",
  "var PANTALLAS = {",
  "  tablero: function () {",
  "    var h = hoy(), meses = ultimosMeses(6), vendidos = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp);",
  "    var delMes = function (m) { return vendidos.filter(function (e) { return String(local(e.creado_en)).slice(0, 7) === m; }); };",
  "    var ventas = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.total; }); }), util = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.utilidad; }); });",
  "    var cambio = ventas[4] > 0 ? Math.round((ventas[5] - ventas[4]) / ventas[4] * 100) : null, cobrar = porCobrar(), pagar = porPagar().filter(function (r) { return r.saldo > 0; });",
  "    var semana = pagar.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); });",
  "    var abiertas = tabla('cotizaciones').filter(function (c) { return c.estado === 'borrador' || c.estado === 'enviada'; }).map(verCot);",
  "    var proxima = vigentes().filter(function (e) { return e.estado === 'confirmado' && e.fecha_inicio >= h; }).sort(por('fecha_inicio'))[0], tareas = porHacer();",
  "    var html = encabezado('Hola, ' + esc((YO.nombre || '').split(' ')[0]), new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); }) + (tareas.length ? '. Tienes ' + plural(tareas.length, 'asunto por atender', 'asuntos por atender') + '.' : '. Todo está al día.'));",
  "    if (!tabla('clientes').length) return html + bienvenida();",
  "    if (proxima) html += boleto(proxima, 'Próxima salida', ir('expediente/' + proxima.id, 'Abrir expediente ' + esc(proxima.folio), 'boton sec'), 2);",
  "    html += '<div class=\"cifras\">' +",
  "      cifra('sube', 'Ventas de ' + meses[5].largo, dinero(ventas[5]), cambio == null ? plural(delMes(meses[5].clave).length, 'viaje vendido', 'viajes vendidos') : '<span class=\"' + (cambio >= 0 ? 'sube' : 'baja') + '\" style=\"display:inline\">' + (cambio >= 0 ? '+' : '−') + Math.abs(cambio) + '%</span> contra ' + meses[4].largo, 'expedientes') +",
  "      cifra('otro', 'Utilidad de ' + meses[5].largo, dinero(util[5]), ventas[5] ? Math.round(util[5] / ventas[5] * 1000) / 10 + '% de lo vendido' : 'Sin ventas este mes', 'expedientes') +",
  "      cifra('clientes', 'Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), plural(cobrar.length, 'viaje', 'viajes') + ' con saldo', 'pagos') +",
  "      cifra('pagos', 'Por pagar esta semana', dinero(suma(semana, function (r) { return r.saldo; })), 'de ' + dinero(suma(pagar, function (r) { return r.saldo; })) + ' en total', 'reservas/7') + '</div>';",
  "    html += '<div class=\"rejilla r32 par separa\">' + tarjeta('Por atender', tareas.length ? tareasHtml(tareas.slice(0, 8)) + (tareas.length > 8 ? '<details><summary style=\"padding-top:10px\">Ver ' + (tareas.length - 8) + ' más</summary>' + tareasHtml(tareas.slice(8)) + '</details>' : '') : '<p class=\"vacio\">No hay pagos, cobros ni confirmaciones urgentes.</p>', '', false, '<small>Primero lo más urgente</small>') +",
  "      '<div class=\"rejilla\" style=\"align-content:start\">' + tarjeta('Cotizaciones abiertas', '<p style=\"font:800 25px/1.2 var(--titulo)\">' + dinero(suma(abiertas, function (c) { return c.precio; })) + '</p><p class=\"menor\" style=\"margin-bottom:8px\">en ' + plural(abiertas.length, 'propuesta', 'propuestas') + ' sin cerrar</p>' + lista(abiertas.sort(por('creado_en', true)).slice(0, 4).map(function (c) {",
  "        return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b><div class=\"menor\">' + esc(c.destino) + '</div></div><div>' + insignia('estado_cotizacion', c.estado) + '</div>', 'fila') + '</li>';",
  "      }), 'No hay propuestas abiertas.')) + cumples() + '</div></div>';",
  "    html += tarjeta('Calendario de viajes', agenda(), 'separa', false, '<small>Próximos 60 días</small>');",
  "    var destinos = {}; vendidos.forEach(function (e) { var d = e.destino.split(/[,:(]/)[0].trim(); destinos[d] = (destinos[d] || 0) + e.total; });",
  "    html += '<div class=\"rejilla r2\">' + tarjeta('Ventas por mes', columnasMes(meses, [{ nombre: 'Ventas', valores: ventas }], meses.map(function (m, i) { return m.largo + '\\nVentas ' + dinero(ventas[i]) + '\\nUtilidad ' + dinero(util[i]); })), '', false, '<small>Últimos seis meses</small>') +",
  "      tarjeta('Destinos más vendidos', tendidas(Object.keys(destinos).map(function (d) { return [d, destinos[d], dinero(destinos[d])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6), 'Todavía no hay ventas.')) + '</div>';",
  "    return html;",
  "  },",
  "",
  "  clientes: function () {",
  "    var h = hoy(), saldoT = 0, conViaje = 0, canales = {};",
  "    var filas = tabla('clientes').slice().sort(por('nombre')).map(function (c) {",
  "      var v = de('expedientes', 'cliente_id', c.id).filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp), saldo = suma(v, function (e) { return Math.max(0, e.saldo); }), total = suma(v, function (e) { return e.total; });",
  "      var prox = v.filter(function (e) { return e.fecha_inicio >= h; }).sort(por('fecha_inicio'))[0], ult = v.filter(function (e) { return e.fecha_inicio < h; }).sort(por('fecha_inicio', true))[0];",
  "      saldoT += saldo; if (prox) conViaje++; var k = c.canal_origen || 'Sin registrar'; canales[k] = (canales[k] || 0) + 1;",
  "      return '<tr data-busca=\"' + esc(plano([c.nombre, c.telefono, c.correo].join(' '))) + '\">' + td('<div class=\"quien\">' + avatar(c.nombre) + '<div>' + ir('cliente/' + c.id, esc(c.nombre)) + '<div class=\"menor\">' + esc(c.telefono || c.correo || 'Sin contacto') + '</div></div></div>') +",
  "        td(prox ? esc(prox.destino) + '<div class=\"menor\">Sale ' + cuando(prox.fecha_inicio) + '</div>' : ult ? '<span class=\"menor\">Viajó a ' + esc(ult.destino) + '</span>' : '<span class=\"menor\">Sin viajes</span>') + td(v.length, 'num') + td(dinero(total), 'num') + td(saldo > 0 ? '<span class=\"ambar\">' + dinero(saldo) + '</span>' : '<span class=\"menor\">Al corriente</span>', 'num') + '</tr>';",
  "    });",
  "    var repiten = tabla('clientes').filter(function (c) { return de('expedientes', 'cliente_id', c.id).length > 1; }).length;",
  "    return encabezado('Clientes', 'Quiénes son, a dónde van y cuánto deben', ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton')) +",
  "      '<div class=\"cifras\">' + cifra('clientes', 'Clientes', filas.length, plural(tabla('pasajeros').length, 'pasajero registrado', 'pasajeros registrados')) + cifra('vuelo', 'Con viaje próximo', conViaje, pct(conViaje, filas.length) + '% de tus clientes') + cifra('sube', 'Han vuelto a comprar', repiten, 'dos viajes o más') + cifra('pagos', 'Deben', dinero(saldoT), 'entre todos sus viajes') + '</div>' +",
  "      '<div class=\"rejilla r32\"><div>' + buscador('Nombre, teléfono o correo') + tablaHtml(['Cliente', 'Próximo viaje', '>Viajes', '>Ha comprado', '>Debe'], filas, 'Todavía no hay clientes.') + '</div><div class=\"rejilla\">' +",
  "      tarjeta('Cómo llegaron', tendidas(Object.keys(canales).map(function (k) { return [k, canales[k], plural(canales[k], 'cliente', 'clientes')]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Sin datos todavía.')) + cumples() + '</div></div>';",
  "  },",
  "",
  "  'cliente-nuevo': function () {",
  "    return encabezado('Nuevo cliente', 'También queda como primer pasajero de sus viajes.') + '<div style=\"max-width:660px\">' + tarjeta('Datos del cliente', formaCliente({}, 'crearCliente', 'Guardar cliente', 'data-despues=\"cliente\"')) + '</div>';",
  "  },",
  "",
  "  cliente: function (id) {",
  "    var c = uno('clientes', id); if (!c) return noEsta();",
  "    var pasajeros = de('pasajeros', 'cliente_id', id).sort(por('creado_en')), h = hoy();",
  "    var exps = de('expedientes', 'cliente_id', id).map(verExp).sort(por('fecha_inicio', true)), cots = de('cotizaciones', 'cliente_id', id).map(verCot).sort(por('creado_en', true));",
  "    var activos = exps.filter(function (e) { return e.estado !== 'cancelado'; }), prox = activos.filter(function (e) { return e.fecha_inicio >= h; }).pop(), saldo = suma(activos, function (e) { return Math.max(0, e.saldo); });",
  "    var filasPax = pasajeros.map(function (p) {",
  "      var f = 'pax-' + p.id, a = ' form=\"' + f + '\" ';",
  "      return '<tr>' + td('<input' + a + 'name=\"nombre\" aria-label=\"Nombre\" required value=\"' + esc(p.nombre) + '\" style=\"min-width:140px\">') + td('<input' + a + 'name=\"fecha_nacimiento\" aria-label=\"Nacimiento\" type=\"date\" value=\"' + esc(p.fecha_nacimiento) + '\">') +",
  "        td('<input' + a + 'name=\"pasaporte_numero\" aria-label=\"Pasaporte\" placeholder=\"Sin capturar\" value=\"' + esc(p.pasaporte_numero) + '\" style=\"min-width:104px\">') + td('<input' + a + 'name=\"pasaporte_vence\" aria-label=\"Vence\" type=\"date\" class=\"' + (p.pasaporte_vence && p.pasaporte_vence < hoy(180) ? 'rojo' : '') + '\" value=\"' + esc(p.pasaporte_vence) + '\">') +",
  "        td(formaFila(f, 'editarPasajero', p) + boton('Quitar', 'quitarPasajero', { id: p.id }, 'liga tenue', 'data-confirma=\"¿Quitar a ' + esc(p.nombre) + ' de este cliente y de sus viajes?\"')) + '</tr>';",
  "    });",
  "    return '<div class=\"encabezado\"><div class=\"quien\">' + avatar(c.nombre, 'grande') + '<div><h1>' + esc(c.nombre) + '</h1><p>' + [c.telefono, c.correo].filter(Boolean).map(esc).join(', ') + '</p></div></div><div class=\"acciones\">' + contacto(c) + ir('cotizacion-nueva/' + id, icono('mas') + 'Nueva cotización', 'boton') + '</div></div>' +",
  "      '<div class=\"cifras\">' + cifra('sube', 'Ha comprado', dinero(suma(activos, function (e) { return e.total; })), plural(activos.length, 'viaje', 'viajes')) + cifra('pagos', 'Debe', dinero(saldo), saldo > 0 ? 'de viajes vendidos' : 'Está al corriente', '', saldo > 0 ? 'ambar' : '') +",
  "      cifra('vuelo', 'Próximo viaje', prox ? esc(prox.destino.split(/[,:(]/)[0]) : 'Ninguno', prox ? 'Sale ' + cuando(prox.fecha_inicio) : 'Buen momento para proponerle uno', prox ? 'expediente/' + prox.id : '') + cifra('chat', 'Llegó por', esc(c.canal_origen || 'Sin registrar'), 'Cliente desde ' + fecha(local(c.creado_en))) + '</div>' +",
  "      '<div class=\"rejilla r32\"><div class=\"rejilla\">' + (exps.length ? '<section><h2 style=\"font-size:19px;margin-bottom:12px\">Sus viajes</h2><div class=\"viajes\">' + exps.map(tarjetaViaje).join('') + '</div></section>' : '') +",
  "      tarjeta('Pasajeros', tablaHtml(['Nombre', 'Nacimiento', 'Pasaporte', 'Vence', ''], filasPax, 'Sin pasajeros.', 'editable') + '<div class=\"cuerpo\"><details' + (pendientes()['pax-nuevo'] ? ' open' : '') + '><summary>Agregar pasajero</summary>' +",
  "        forma('pax-nuevo', 'crearPasajero', { cliente_id: id }, 3, campo('Nombre', 'nombre', '', 'required', 'todo') + campoFecha('Nacimiento', 'fecha_nacimiento') + campo('Pasaporte', 'pasaporte_numero') + campoFecha('Vence', 'pasaporte_vence') + enviar('Agregar pasajero', 'sec')) + '</details>' +",
  "        '<p class=\"menor\" style=\"margin-top:10px\">En rojo, los pasaportes que vencen en menos de 6 meses.</p></div>', '', true) +",
  "      tarjeta('Cotizaciones', tablaHtml(['Folio', 'Destino', 'Estado', '>Precio', 'Fecha'], cots.map(function (q) {",
  "        return '<tr>' + td(ir('cotizacion/' + q.id, esc(q.folio)) + (q.version > 1 ? ' <span class=\"menor\">v' + q.version + '</span>' : ''), 'nr') + td(esc(q.destino)) + td(insignia('estado_cotizacion', q.estado)) + td(dinero(q.precio), 'num') + td(fecha(local(q.creado_en)), 'nr') + '</tr>';",
  "      }), 'Sin cotizaciones.'), '', true) + '</div>' + tarjeta('Datos del cliente', formaCliente(c, 'editarCliente', 'Guardar cambios')) + '</div>';",
  "  },",
  "",
  "  cotizaciones: function () {",
  "    var modo = filtros.cotizaciones || 'columnas', l = tabla('cotizaciones').map(verCot).sort(por('creado_en', true)), h = hoy();",
  "    var de_ = function (e) { return l.filter(function (c) { return c.estado === e; }); }, total = function (x) { return suma(x, function (c) { return c.precio; }); };",
  "    var ab = de_('borrador').concat(de_('enviada')), cerr = de_('aceptada').length + de_('rechazada').length, vend = de_('aceptada'), porv = de_('enviada').filter(function (c) { return c.vigencia && c.vigencia <= hoy(4); });",
  "    var html = encabezado('Cotizaciones', 'De la primera propuesta al viaje vendido', ir('cotizacion-nueva', icono('mas') + 'Nueva cotización', 'boton')) +",
  "      '<div class=\"cifras\">' + cifra('cotizaciones', 'En juego', dinero(total(ab)), plural(ab.length, 'propuesta abierta', 'propuestas abiertas')) + cifra('bien', 'Se cierran', cerr ? pct(vend.length, cerr) + '%' : 'Sin datos', cerr ? vend.length + ' de ' + cerr + ' respondidas' : 'Aún no hay respuestas') +",
  "      cifra('sube', 'Margen promedio', total(vend) ? Math.round(suma(vend, function (c) { return c.margen; }) / total(vend) * 1000) / 10 + '%' : 'Sin datos', 'en las aceptadas') + cifra('reloj', 'Por vencer', porv.length, 'enviadas, en 4 días o menos', '', porv.length ? 'ambar' : '') + '</div>' +",
  "      buscador('Folio, cliente o destino', fichas('cotizaciones', [['columnas', 'Por etapa'], ['tabla', 'En lista']], modo));",
  "    if (modo === 'tabla') return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Precio', '>Margen'], l.map(function (c) {",
  "      return '<tr data-busca=\"' + busca(c) + '\">' + td(ir('cotizacion/' + c.id, esc(c.folio)) + (c.version > 1 ? ' <span class=\"menor\">v' + c.version + '</span>' : ''), 'nr') + td('<div class=\"quien\">' + avatar(c.cliente) + esc(c.cliente) + '</div>') + td(esc(c.destino)) + td(fecha(c.fecha_inicio), 'nr') + td(insignia('estado_cotizacion', c.estado)) + td(dinero(c.precio), 'num') + td(dinero(c.margen) + (c.pct != null ? '<div class=\"menor\">' + c.pct + '%</div>' : ''), 'num') + '</tr>';",
  "    }), 'No hay cotizaciones.');",
  "    return html + '<div class=\"columnas\">' + [['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas']].map(function (k) {",
  "      var x = de_(k[0]), viva = k[0] === 'borrador' || k[0] === 'enviada', muestra = viva ? x : x.slice(0, 4);",
  "      return '<section class=\"columna\"><header><h2>' + k[1] + ' ' + x.length + '</h2><span class=\"menor\">' + corto(total(x)) + '</span></header><ul>' + (muestra.map(function (c) {",
  "        return '<li data-busca=\"' + busca(c) + '\">' + ir('cotizacion/' + c.id, '<div class=\"foto\">' + escena(c.destino) + '</div><div class=\"det\"><b>' + esc(c.destino) + '</b>' + esc(c.cliente) + '<div class=\"menor\">' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + ', ' + (c.fecha_inicio ? 'sale ' + breve(c.fecha_inicio) : 'sin fecha') + '</div><div class=\"pie\"><strong>' + dinero(c.precio) + '</strong><span class=\"menor\">' + (c.pct != null ? c.pct + '% margen' : 'sin precio') + '</span></div>' +",
  "          (viva && c.vigencia ? '<div class=\"' + (c.vigencia < h ? 'rojo' : c.vigencia <= hoy(4) ? 'ambar' : 'menor') + '\">' + (c.vigencia < h ? 'Venció ' : 'Vence ') + cuando(c.vigencia) + '</div>' : '') + '</div>', 'cot') + '</li>';",
  "      }).join('') || '<li class=\"vacio\">Ninguna</li>') + '</ul>' + (x.length > muestra.length ? '<p class=\"menor\" style=\"padding:10px 5px 0\">Hay ' + (x.length - muestra.length) + ' más. Elige En lista para verlas.</p>' : '') + '</section>';",
  "    }).join('') + '</div>';",
  "  },",
  "",
  "  'cotizacion-nueva': function (cliente) {",
  "    var cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre]; });",
  "    if (!cl.length) return encabezado('Nueva cotización') + tarjeta('Primero registra un cliente', '<p style=\"margin-bottom:12px\">Cada cotización es para un cliente.</p>' + ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton'));",
  "    return encabezado('Nueva cotización', 'Después agregas los vuelos, hoteles y demás servicios.') + '<div style=\"max-width:800px\">' + tarjeta('Datos del viaje',",
  "      forma('cot-nueva', 'crearCotizacion', {}, 3, selector('Cliente', 'cliente_id', cl, cliente, 'Elige un cliente', 'todo', 'required') + camposViaje({ adultos: 2, menores: 0, vigencia: hoy(7) }) + enviar('Crear y agregar servicios'), 'data-despues=\"cotizacion\"')) + '</div>';",
  "  },",
  "",
  "  cotizacion: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var c = verCot(base), editable = c.estado === 'borrador' || c.estado === 'enviada', provs = proveedores(), gente = c.adultos + c.menores;",
  "    var servicios = de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')), e = de('expedientes', 'cotizacion_id', id)[0];",
  "    var botones = ir('imprimir/' + id, 'Vista para el cliente', 'boton sec') + boton('Duplicar como nueva versión', 'duplicarCotizacion', { id: id }, null, 'data-despues=\"cotizacion\"');",
  "    if (c.estado === 'borrador') botones += boton('Marcar enviada', 'estadoCotizacion', { id: id, estado: 'enviada' });",
  "    if (editable) botones += boton('Rechazada', 'estadoCotizacion', { id: id, estado: 'rechazada' }, 'boton peligro');",
  "    if (c.estado === 'rechazada') botones += boton('Reabrir', 'estadoCotizacion', { id: id, estado: 'borrador' });",
  "    if (editable) botones += boton('Cliente aceptó', 'aceptarCotizacion', { id: id }, 'boton', 'data-despues=\"expediente\" data-confirma=\"¿El cliente aceptó? Se creará el expediente con una reserva por cada servicio.\"');",
  "    if (e) botones += ir('expediente/' + e.id, 'Ver expediente ' + esc(e.folio), 'boton');",
  "    var no = editable ? '' : ' disabled', tipos = {};",
  "    servicios.forEach(function (s) { tipos[s.tipo] = (tipos[s.tipo] || 0) + s.cantidad * s.precio_unitario; });",
  "    var filas = servicios.map(function (s) {",
  "      var f = 'serv-' + s.id, a = ' form=\"' + f + '\"' + no + ' ';",
  "      return '<tr>' + td('<select' + a + 'name=\"tipo\" aria-label=\"Tipo\" style=\"min-width:88px\">' + opciones(ETQ.tipo_servicio, s.tipo) + '</select>') + td('<input' + a + 'name=\"descripcion\" aria-label=\"Descripción\" required value=\"' + esc(s.descripcion) + '\" title=\"' + esc(s.descripcion) + '\" style=\"min-width:190px\">') +",
  "        td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\" style=\"min-width:110px\">' + opciones(provs, s.proveedor_id, 'Sin proveedor') + '</select>') + td('<input' + a + 'name=\"fecha\" aria-label=\"Fecha\" type=\"date\" value=\"' + esc(s.fecha) + '\">') +",
  "        td('<input' + a + 'name=\"cantidad\" aria-label=\"Cantidad\" type=\"number\" step=\"any\" min=\"0.01\" required value=\"' + s.cantidad + '\" style=\"min-width:46px\">') + td('<input' + a + 'name=\"costo_unitario\" aria-label=\"Costo unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.costo_unitario + '\" style=\"min-width:76px\">') +",
  "        td('<input' + a + 'name=\"precio_unitario\" aria-label=\"Precio unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.precio_unitario + '\" style=\"min-width:76px\">') + td(dinero(s.cantidad * s.precio_unitario), 'num') +",
  "        td(editable ? formaFila(f, 'editarServicio', s) + boton('Quitar', 'quitarServicio', { id: s.id }, 'liga tenue', 'data-confirma=\"¿Quitar este servicio de la cotización?\"') : '') + '</tr>';",
  "    });",
  "    var html = '<section class=\"boleto\"><div class=\"vista\">' + escena(c.destino) + '<div><p>Cotización ' + esc(c.folio) + (c.version > 1 ? ', versión ' + c.version : '') + '</p><h1>' + esc(c.destino) + '</h1><p>Para ' + ir('cliente/' + c.cliente_id, esc(c.cliente)) + ', ' + personas(c) + '<br>' + (c.fecha_inicio ? fecha(c.fecha_inicio) + ' al ' + fecha(c.fecha_fin) : 'Fechas por definir') + '</p></div></div>' +",
  "      '<div class=\"talon\"><p class=\"menor\">Precio al cliente</p><div class=\"cuenta\" style=\"font-size:32px;margin:3px 0\">' + dinero(c.precio) + '</div><p class=\"menor\">' + (gente && c.precio ? dinero(c.precio / gente) + ' por persona' : 'Agrega servicios para calcularlo') + '</p><div class=\"partida\" style=\"margin:14px 0 8px\" data-tip=\"' + esc('Costo ' + dinero(c.costo) + '\\nMargen ' + dinero(c.margen)) + '\">' + (c.precio > 0 ? '<i style=\"width:' + pct(c.costo, c.precio) + '%\"></i><i class=\"dos\" style=\"flex:1\"></i>' : '') + '</div>' +",
  "      '<ul class=\"revision\" style=\"margin:0\"><li style=\"grid-template-columns:1fr auto\"><span>Costo con proveedores</span><span>' + dinero(c.costo) + '</span></li><li style=\"grid-template-columns:1fr auto\"><b class=\"' + (c.margen < 0 ? 'rojo' : '') + '\">Margen</b><span><b>' + dinero(c.margen) + '</b>' + (c.pct != null ? ' (' + c.pct + '%)' : '') + '</span></li></ul></div></section>';",
  "    html += pasos([['Borrador', 'borrador'], ['Enviada', 'enviada'], c.estado === 'rechazada' ? ['Rechazada', 'rechazada'] : ['Aceptada', 'aceptada'], ['Viaje creado', 'viaje']], c.estado === 'aceptada' ? 'viaje' : c.estado) + '<div class=\"acciones separa\">' + botones + '</div>';",
  "    html += tarjeta('Servicios', tablaHtml(['Tipo', 'Descripción', 'Proveedor', 'Fecha', '>Cant.', '>Costo unit.', '>Precio unit.', '>Subtotal', ''], filas, 'Agrega el primer servicio abajo.', 'editable') + (editable ? '<div class=\"cuerpo\">' +",
  "      forma('serv-nuevo', 'crearServicio', { cotizacion_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'hotel') + campo('Descripción', 'descripcion', '', 'required placeholder=\"Hotel 5 noches, todo incluido\"', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') +",
  "        campoFecha('Fecha', 'fecha', c.fecha_inicio) + campo('Cantidad', 'cantidad', 1, 'type=\"number\" step=\"any\" min=\"0.01\" required') + campoDinero('Costo unitario', 'costo_unitario', '') + campoDinero('Precio unitario', 'precio_unitario', '') + enviar(icono('mas') + 'Agregar servicio')) +",
  "      (provs.length ? '' : '<p class=\"menor\" style=\"margin-top:10px\">Da de alta tus proveedores en ' + ir('proveedores', 'Proveedores') + ' para elegirlos aquí.</p>') + '</div>' : ''), 'separa', true, '<small>' + plural(servicios.length, 'servicio', 'servicios') + '</small>');",
  "    html += '<div class=\"rejilla r32\">' + tarjeta('Datos del viaje', editable ? forma('cot-datos', 'editarCotizacion', { id: id, v: c.actualizado_en }, 3, camposViaje(c) + enviar('Guardar datos', 'sec')) :",
  "      '<dl class=\"datos\"><div><dt>Fechas</dt><dd>' + fecha(c.fecha_inicio) + ' al ' + fecha(c.fecha_fin) + '</dd></div><div><dt>Pasajeros</dt><dd>' + personas(c) + '</dd></div><div style=\"grid-column:1/-1\"><dt>Notas</dt><dd style=\"white-space:pre-line;font-weight:400\">' + esc(c.notas || 'Sin notas') + '</dd></div></dl>') +",
  "      '<div class=\"rejilla\">' + tarjeta('En qué se va el precio', tendidas(Object.keys(tipos).map(function (t) { return [ETQ.tipo_servicio[t], tipos[t], dinero(tipos[t])]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Todavía no hay servicios.')) + versiones(c) + '</div></div>';",
  "    return html;",
  "  },",
  "",
  "  imprimir: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var c = verCot(base), a = uno('agencia', 'agencia') || {}, gente = c.adultos + c.menores, noches = c.fecha_inicio && c.fecha_fin ? dias(c.fecha_inicio, c.fecha_fin) : 0;",
  "    return '<div class=\"no-imprimir encabezado\" style=\"max-width:800px;margin:0 auto 14px\">' + ir('cotizacion/' + id, 'Volver a la cotización') + '<button type=\"button\" class=\"boton\" data-imprimir>Imprimir o guardar PDF</button></div>' +",
  "      '<article class=\"papel\"><div class=\"cab\"><div><b>' + esc(a.nombre) + '</b><div class=\"menor\">' + [a.telefono, a.correo].filter(Boolean).map(esc).join('<br>') + '</div></div><div style=\"text-align:right\"><strong>Cotización ' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + '</strong><div class=\"menor\">' + fecha(local(c.creado_en)) + '</div>' + (c.vigencia ? '<div class=\"menor\">Vigente hasta ' + fecha(c.vigencia) + '</div>' : '') + '</div></div>' +",
  "      '<div class=\"portada\">' + escena(c.destino) + '<h1>' + esc(c.destino) + '</h1></div><div class=\"int\"><dl><div><dt>Preparada para</dt><dd>' + esc(c.cliente) + '</dd></div><div><dt>Salida</dt><dd>' + (c.fecha_inicio ? fecha(c.fecha_inicio) : 'Por definir') + '</dd></div><div><dt>Regreso</dt><dd>' + (c.fecha_fin ? fecha(c.fecha_fin) : 'Por definir') + (noches > 0 ? '<div class=\"menor\" style=\"font-weight:400\">' + plural(noches, 'noche', 'noches') + '</div>' : '') + '</dd></div><div><dt>Viajan</dt><dd>' + personas(c) + '</dd></div></dl>' +",
  "      '<h2>Tu viaje incluye</h2>' + de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).map(function (s) {",
  "        return '<div class=\"serv\">' + redondo(s.tipo) + '<div><strong>' + esc(s.descripcion) + '</strong><div class=\"menor\">' + ETQ.tipo_servicio[s.tipo] + (s.fecha ? ', ' + fecha(s.fecha) : '') + (s.cantidad !== 1 ? ', cantidad ' + s.cantidad : '') + '</div></div><div class=\"num\">' + dinero(s.cantidad * s.precio_unitario) + '</div></div>';",
  "      }).join('') + '<div class=\"total\"><div>Precio total' + (gente > 1 && c.precio ? '<br>' + dinero(c.precio / gente) + ' por persona en promedio' : '') + '</div><div style=\"text-align:right\"><b>' + dinero(c.precio) + '</b>pesos mexicanos</div></div>' + (c.notas ? '<div class=\"notas\"><h2>Antes de reservar</h2>' + esc(c.notas) + '</div>' : '') +",
  "      '<p class=\"menor\" style=\"margin-top:22px\">Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.</p></div></article>';",
  "  },",
  "",
  "  expedientes: function () {",
  "    var f = filtros.expedientes || 'activos', modo = filtros.vistaExp || 'tarjetas', todos = tabla('expedientes').map(verExp), h = hoy();",
  "    var grupo = { activos: function (e) { return e.estado === 'confirmado' || e.estado === 'en_viaje'; }, terminado: function (e) { return e.estado === 'terminado'; }, cancelado: function (e) { return e.estado === 'cancelado'; }, todos: function () { return true; } };",
  "    var l = todos.filter(grupo[f]).sort(por('fecha_inicio', f !== 'activos')), act = todos.filter(grupo.activos), viajando = act.filter(function (e) { return e.estado === 'en_viaje'; });",
  "    var html = encabezado('Expedientes', 'Los viajes vendidos. Se crean cuando el cliente acepta una cotización.') + '<div class=\"cifras\">' + cifra('expedientes', 'Viajes activos', act.length, dinero(suma(act, function (e) { return e.total; })) + ' vendidos') + cifra('vuelo', 'Viajando ahora', viajando.length, viajando.length ? esc(viajando.map(function (e) { return e.destino.split(/[,:(]/)[0]; }).join(', ')) : 'Nadie está de viaje') +",
  "      cifra('reloj', 'Salen en 30 días', act.filter(function (e) { return e.fecha_inicio >= h && e.fecha_inicio <= hoy(30); }).length, 'con reservas por revisar') + cifra('sube', 'Utilidad esperada', dinero(suma(act, function (e) { return e.utilidad; })), 'de los viajes activos') + '</div>' +",
  "      buscador('Folio, cliente o destino', fichas('expedientes', [['activos', 'Activos'], ['terminado', 'Terminados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']], f), '<span class=\"acciones empuja\">' + fichas('vistaExp', [['tarjetas', 'Tarjetas'], ['tabla', 'Lista']], modo) + '</span>');",
  "    if (!l.length) return html + '<p class=\"vacio\">No hay expedientes aquí.</p>';",
  "    if (modo === 'tarjetas') return html + '<div class=\"viajes\">' + l.map(tarjetaViaje).join('') + '</div>';",
  "    return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Total', '>Saldo', '>Utilidad'], l.map(function (e) {",
  "      return '<tr data-busca=\"' + busca(e) + '\">' + td(ir('expediente/' + e.id, esc(e.folio)), 'nr') + td('<div class=\"quien\">' + avatar(e.cliente) + esc(e.cliente) + '</div>') + td(esc(e.destino)) + td(fecha(e.fecha_inicio), 'nr') + td(insignia('estado_expediente', e.estado)) + td(dinero(e.total), 'num') + td('<span class=\"' + (e.saldo > 0 ? 'ambar' : '') + '\">' + dinero(e.saldo) + '</span>', 'num') + td(dinero(e.utilidad), 'num') + '</tr>';",
  "    }));",
  "  },",
  "",
  "  expediente: function (id) {",
  "    var base = uno('expedientes', id); if (!base) return noEsta();",
  "    var e = verExp(base), h = hoy(), provs = proveedores(), duena = YO.rol === 'duena', cl = uno('clientes', e.cliente_id) || {};",
  "    var res = de('reservas', 'expediente_id', id).map(verRes).sort(por('fecha_servicio')), van = {};",
  "    de('expediente_pasajeros', 'expediente_id', id).forEach(function (x) { van[x.pasajero_id] = 1; });",
  "    var filas = res.map(function (r) {",
  "      var f = 'res-' + r.id, a = ' form=\"' + f + '\" ', vencida = r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0 && r.estado !== 'cancelada';",
  "      return '<tr class=\"' + (r.estado === 'cancelada' ? 'apagada' : '') + '\">' + td('<div class=\"quien\" style=\"min-width:190px\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\" style=\"min-width:104px\">' + opciones(provs, r.proveedor_id, 'Sin proveedor') + '</select>') +",
  "        td('<input' + a + 'name=\"localizador\" aria-label=\"Localizador\" placeholder=\"Clave\" value=\"' + esc(r.localizador) + '\" style=\"min-width:88px\">') + td('<select' + a + 'name=\"estado\" aria-label=\"Estado\" style=\"min-width:104px\">' + opciones(ETQ.estado_reserva, r.estado) + '</select>') +",
  "        td('<input' + a + 'name=\"costo\" aria-label=\"Costo\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + r.costo + '\" style=\"min-width:68px\">') + td('<input' + a + 'name=\"fecha_servicio\" aria-label=\"Fecha del servicio\" type=\"date\" value=\"' + esc(r.fecha_servicio) + '\">') +",
  "        td('<input' + a + 'name=\"fecha_limite_pago\" aria-label=\"Límite de pago\" type=\"date\" class=\"' + (vencida ? 'rojo' : '') + '\" value=\"' + esc(r.fecha_limite_pago) + '\">') + td(r.saldo > 0 ? dinero(r.saldo) : '<span class=\"verde\">Pagado</span>', 'num') + td(formaFila(f, 'editarReserva', r)) + '</tr>';",
  "    });",
  "    var html = boleto(e, 'Expediente ' + esc(e.folio) + ' ' + insignia('estado_expediente', e.estado), contacto(cl) + (e.cotizacion_id ? ir('cotizacion/' + e.cotizacion_id, 'Ver cotización', 'boton sec') : ''), 1);",
  "    html += '<div class=\"cifras\">' + cifra('expedientes', 'Total de la venta', dinero(e.total), 'Vendió ' + esc(nombreDe('perfiles', e.asesor_id) || 'sin asesor')) + cifra('bien', 'Pagado por el cliente', dinero(e.pagado), pista(pct(e.pagado, e.total))) + cifra('clientes', 'Debe el cliente', dinero(e.saldo), e.saldo > 0 ? 'de ' + dinero(e.total) : 'Viaje liquidado', '', e.saldo > 0 ? 'ambar' : '') +",
  "      cifra('sube', 'Utilidad estimada', dinero(e.utilidad), 'Proveedores: ' + dinero(e.pagadoProv) + ' de ' + dinero(e.costo)) + '</div>';",
  "    html += tarjeta('Reservas con proveedores', tablaHtml(['Servicio', 'Proveedor', 'Localizador', 'Estado', '>Costo', 'Fecha', 'Límite de pago', '>Por pagar', ''], filas, 'Sin reservas.', 'editable') + '<div class=\"cuerpo\"><details' + (pendientes()['res-nueva'] ? ' open' : '') + '><summary>Agregar otra reserva</summary>' +",
  "      forma('res-nueva', 'crearReserva', { expediente_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'otro') + campo('Descripción', 'descripcion', '', 'required', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') + campoDinero('Costo', 'costo', '') + campoFecha('Fecha del servicio', 'fecha_servicio') + campoFecha('Límite de pago', 'fecha_limite_pago') + enviar('Agregar reserva', 'sec')) + '</details></div>', 'separa', true);",
  "    var pc = de('pagos_cliente', 'expediente_id', id).sort(por('fecha')), pp = [];",
  "    res.forEach(function (r) { de('pagos_proveedor', 'reserva_id', r.id).forEach(function (p) { pp.push(Object.assign({ detalle: r.descripcion }, p)); }); });",
  "    var pagables = res.filter(function (r) { return r.estado !== 'cancelada' && r.saldo > 0; }), vivas = res.filter(function (r) { return r.estado !== 'cancelada'; });",
  "    html += '<div class=\"rejilla r2\">' +",
  "      tarjeta('Pagos del cliente', pagos(pc, 'quitarPagoCliente') + '<div class=\"arriba\">' + forma('pago-cliente', 'crearPagoCliente', { expediente_id: id }, 2,",
  "        campo('Monto', 'monto', e.saldo > 0 ? e.saldo : '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('Folio de transferencia, recibo') + enviar('Registrar pago'), 'data-tope=\"' + e.saldo + '\"') + '</div>') +",
  "      tarjeta('Pagos a proveedores', pagos(pp.sort(por('fecha')), duena && 'quitarPagoProveedor') + '<div class=\"arriba\">' + (!duena ? '<p class=\"menor\">Solo la dueña registra pagos a proveedores.</p>' : !pagables.length ? '<p class=\"menor\">No queda nada por pagar a proveedores en este viaje.</p>' :",
  "        forma('pago-proveedor', 'crearPagoProveedor', {}, 2, selector('Reserva', 'reserva_id', pagables.map(function (r) { return [r.id, r.descripcion + ' (por pagar ' + dinero(r.saldo) + ')']; }), '', undefined, 'todo', 'required') +",
  "          campo('Monto', 'monto', '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('') + enviar('Registrar pago a proveedor'))) + '</div>') +",
  "      '<div class=\"rejilla\" style=\"align-content:start\">' + tarjeta('Itinerario', vivas.length ? '<ol class=\"itinerario\">' + vivas.map(function (r) { return '<li><time>' + breve(r.fecha_servicio) + '</time>' + redondo(r.tipo) + '<div><b>' + esc(r.descripcion) + '</b><div class=\"menor\">' + esc(r.proveedor || 'Sin proveedor') + (r.localizador ? ', clave ' + esc(r.localizador) : '') + '</div>' + (r.estado === 'pendiente' ? '<span class=\"ambar\">Falta confirmar</span>' : '') + '</div></li>'; }).join('') + '</ol>' : '<p class=\"vacio\">Sin servicios todavía.</p>') +",
  "      tarjeta('Pasajeros', lista(de('pasajeros', 'cliente_id', e.cliente_id).sort(por('creado_en')).map(function (p) {",
  "        return '<li><div class=\"fila\"><label class=\"quien\"><input type=\"checkbox\" data-viaja=\"' + esc(p.id) + '\" data-exp=\"' + esc(id) + '\"' + (van[p.id] ? ' checked' : '') + '>' + avatar(p.nombre) + '<b>' + esc(p.nombre) + '</b></label><span class=\"menor\">' + (p.pasaporte_numero ? 'Pasaporte ' + esc(p.pasaporte_numero) + '<br><span class=\"' + (van[p.id] && porVencer(p, e) ? 'rojo' : '') + '\">vence ' + fecha(p.pasaporte_vence) + '</span>' : 'Sin pasaporte capturado') + '</span></div></li>';",
  "      }), 'Sin pasajeros.') + '<p class=\"menor\" style=\"margin-top:10px\">Marca quién viaja. Para agregar a alguien, abre la ' + ir('cliente/' + e.cliente_id, 'ficha del cliente') + '.</p>') + '</div>' +",
  "      '<div>' + tarjeta('Estado y notas', forma('exp-datos', 'editarExpediente', { id: id, v: e.actualizado_en }, 1, selector('Estado', 'estado', ETQ.estado_expediente, e.estado) + area('Notas internas', 'notas', e.notas) + enviar('Guardar', 'sec'))) + '</div></div>';",
  "    return html;",
  "  },",
  "",
  "  reservas: function (corte) {",
  "    if (corte) { filtros.reservas = corte; }",
  "    var f = filtros.reservas || '', h = hoy(), todas = porPagar(), deben = todas.filter(function (r) { return r.saldo > 0; }), monto = function (l) { return dinero(suma(l, function (r) { return r.saldo; })); };",
  "    var venc = deben.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h; }), sem = deben.filter(function (r) { return r.fecha_limite_pago >= h && r.fecha_limite_pago <= hoy(7); }), sin = todas.filter(function (r) { return r.estado === 'pendiente'; });",
  "    var l = todas.filter(function (r) { return f === 'pendiente' ? r.estado === 'pendiente' : r.saldo > 0 && (f !== '7' || (r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7))); }).sort(por('fecha_limite_pago'));",
  "    var grupos = [['Vencidas', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0; }], ['Esta semana', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); }], ['Próximos 30 días', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(30); }], ['Más adelante', function (r) { return r.fecha_limite_pago; }], ['Sin fecha límite', function () { return true; }]], usado = {};",
  "    var html = encabezado('Reservas', 'Lo apartado con proveedores, según cuándo hay que pagarlo') + '<div class=\"cifras\">' + cifra('pagos', 'Por pagar', monto(deben), plural(deben.length, 'reserva', 'reservas')) + cifra('alerta', 'Vencido', monto(venc), plural(venc.length, 'reserva', 'reservas'), '', venc.length ? 'rojo' : '') + cifra('reloj', 'Vence en 7 días', monto(sem), plural(sem.length, 'reserva', 'reservas')) + cifra('reservas', 'Sin confirmar', sin.length, 'esperando clave del proveedor') + '</div>' +",
  "      buscador('Servicio, proveedor o localizador', fichas('reservas', [['', 'Todas por pagar'], ['7', 'Vencen en 7 días'], ['pendiente', 'Sin confirmar']], f));",
  "    var partes = grupos.map(function (g) {",
  "      var x = l.filter(function (r) { return !usado[r.id] && g[1](r); }); x.forEach(function (r) { usado[r.id] = 1; });",
  "      return x.length ? tarjeta(g[0], tablaHtml(['Servicio', 'Proveedor', 'Viaje', 'Localizador', 'Estado', 'Límite de pago', '>Por pagar'], x.map(function (r) {",
  "        return '<tr data-busca=\"' + esc(plano([r.descripcion, r.proveedor, r.localizador, r.exp.folio, r.exp.destino].join(' '))) + '\">' + td('<div class=\"quien\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '<div class=\"menor\">' + breve(r.fecha_servicio) + '</div></div></div>') + td(esc(r.proveedor || 'Sin proveedor')) + td(ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + '<div class=\"menor\">' + esc(r.exp.destino) + '</div>') + td(esc(r.localizador || 'Falta')) + td(insignia('estado_reserva', r.estado)) +",
  "          td(r.fecha_limite_pago ? breve(r.fecha_limite_pago) + '<div class=\"' + (r.fecha_limite_pago < h && r.saldo > 0 ? 'rojo' : 'menor') + '\">' + cuando(r.fecha_limite_pago) + '</div>' : 'Sin fecha', 'nr') + td(r.saldo > 0 ? '<b>' + dinero(r.saldo) + '</b>' : '<span class=\"verde\">Pagado</span>', 'num') + '</tr>';",
  "      })), 'separa', true, '<small>' + monto(x.filter(function (r) { return r.saldo > 0; })) + '</small>') : '';",
  "    }).join('');",
  "    return html + (partes || '<p class=\"vacio\">Nada pendiente.</p>');",
  "  },",
  "",
  "  pagos: function () {",
  "    var p = filtros.pagos || (filtros.pagos = { desde: hoy().slice(0, 8) + '01', hasta: hoy() });",
  "    var dentro = function (x) { return x.fecha >= p.desde && x.fecha <= p.hasta; }, m = function (x) { return x.monto; };",
  "    var entra = tabla('pagos_cliente').filter(dentro).sort(por('fecha', true)), sale = tabla('pagos_proveedor').filter(dentro).sort(por('fecha', true)), cobrar = porCobrar(), te = suma(entra, m), ts = suma(sale, m);",
  "    var meses = ultimosMeses(6), en = function (t) { return meses.map(function (x) { return suma(tabla(t).filter(function (y) { return String(y.fecha).slice(0, 7) === x.clave; }), m); }); }, a = en('pagos_cliente'), b = en('pagos_proveedor'), met = {};",
  "    entra.forEach(function (x) { met[x.metodo] = (met[x.metodo] || 0) + x.monto; });",
  "    return encabezado('Pagos', 'Lo que entra de clientes y lo que sale a proveedores', '<label>Desde <input type=\"date\" class=\"suelto\" data-periodo=\"desde\" value=\"' + esc(p.desde) + '\"></label><label>Hasta <input type=\"date\" class=\"suelto\" data-periodo=\"hasta\" value=\"' + esc(p.hasta) + '\"></label>') +",
  "      '<div class=\"cifras\">' + cifra('clientes', 'Entró de clientes', dinero(te), plural(entra.length, 'pago', 'pagos') + ' en el periodo', '', 'verde') + cifra('proveedores', 'Salió a proveedores', dinero(ts), plural(sale.length, 'pago', 'pagos') + ' en el periodo') + cifra('sube', 'Diferencia', dinero(te - ts), te >= ts ? 'Entró más de lo que salió' : 'Salió más de lo que entró', '', te < ts ? 'rojo' : '') + cifra('reloj', 'Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), 'de todos los viajes') + '</div>' +",
  "      '<div class=\"rejilla r32 par separa\">' + tarjeta('Entradas y salidas', columnasMes(meses, [{ nombre: 'Entró', valores: a }, { nombre: 'Salió', valores: b }], meses.map(function (x, i) { return x.largo + '\\nEntró ' + dinero(a[i]) + '\\nSalió ' + dinero(b[i]); })), '', false, '<span class=\"leyenda\"><span><i></i>Entró</span><span><i class=\"dos\"></i>Salió</span></span>') +",
  "      tarjeta('Cómo pagan los clientes', tendidas(Object.keys(met).map(function (k) { return [ETQ.metodo_pago[k], met[k], dinero(met[k])]; }).sort(function (x, y) { return y[1] - x[1]; }), 'Sin pagos en el periodo.')) + '</div>' +",
  "      tarjeta('Saldos por cobrar', tablaHtml(['Cliente', 'Viaje', 'Salida', 'Avance', '>Total', '>Debe', ''], cobrar.map(function (e) {",
  "        var c = uno('clientes', e.cliente_id) || {};",
  "        return '<tr>' + td('<div class=\"quien\">' + avatar(e.cliente) + '<b>' + esc(e.cliente) + '</b></div>') + td(ir('expediente/' + e.id, esc(e.folio)) + '<div class=\"menor\">' + esc(e.destino) + '</div>') + td(breve(e.fecha_inicio) + (e.fecha_inicio ? '<div class=\"menor\">' + cuando(e.fecha_inicio) + '</div>' : ''), 'nr') + td('<div style=\"min-width:90px\">' + pista(pct(e.pagado, e.total)) + '<span class=\"menor\">' + pct(e.pagado, e.total) + '%</span></div>') + td(dinero(e.total), 'num') + td('<span class=\"ambar\">' + dinero(e.saldo) + '</span>', 'num') + td(whats(c.telefono) ? '<a class=\"liga\" target=\"_blank\" rel=\"noopener\" href=\"' + whats(c.telefono) + '?text=' + esc(encodeURIComponent('Hola, te recuerdo que queda un saldo de ' + dinero(e.saldo) + ' de tu viaje a ' + e.destino + '.')) + '\">Recordar por WhatsApp</a>' : '', 'nr') + '</tr>';",
  "      }), 'Nadie debe nada.'), 'separa', true) + '<div class=\"rejilla r2\">' +",
  "      tarjeta('Pagos de clientes', tablaHtml(['Fecha', 'Cliente', 'Método', '>Monto'], entra.map(function (x) {",
  "        var e = uno('expedientes', x.expediente_id) || {};",
  "        return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('clientes', e.cliente_id)) + '<div class=\"menor\">' + ir('expediente/' + x.expediente_id, esc(e.folio)) + ' ' + esc(x.referencia) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num verde') + '</tr>';",
  "      }), 'Sin pagos en el periodo.'), '', true) +",
  "      tarjeta('Pagos a proveedores', tablaHtml(['Fecha', 'Proveedor', 'Método', '>Monto'], sale.map(function (x) {",
  "        var r = uno('reservas', x.reserva_id) || {}, e = uno('expedientes', r.expediente_id) || {};",
  "        return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('proveedores', r.proveedor_id) || 'Sin proveedor') + '<div class=\"menor\">' + ir('expediente/' + e.id, esc(e.folio)) + ' ' + esc(r.descripcion) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num') + '</tr>';",
  "      }), 'Sin pagos en el periodo.'), '', true) + '</div>';",
  "  },",
  "",
  "  proveedores: function () {",
  "    var res = porPagar(), l = tabla('proveedores').map(function (p) {",
  "      var r = res.filter(function (x) { return x.proveedor_id === p.id; });",
  "      return Object.assign({}, p, { n: r.length, comprado: suma(r, function (x) { return x.costo; }), debe: suma(r, function (x) { return Math.max(0, x.saldo); }) });",
  "    }).sort(function (a, b) { return b.comprado - a.comprado || (a.nombre < b.nombre ? -1 : 1); }), total = suma(l, function (p) { return p.comprado; });",
  "    var f = filtros.proveedores || '', tipos = {}; l.forEach(function (p) { tipos[p.tipo] = 1; });",
  "    return encabezado('Proveedores', 'Con quién compras, cuánto y qué les debes', abre('proveedor', icono('mas') + 'Nuevo proveedor')) + '<div class=\"cifras\">' + cifra('proveedores', 'Proveedores', l.length, plural(l.filter(function (p) { return p.n; }).length, 'con reservas', 'con reservas')) + cifra('sube', 'Les has comprado', dinero(total), 'en viajes no cancelados') + cifra('pagos', 'Les debes', dinero(suma(l, function (p) { return p.debe; })), plural(l.filter(function (p) { return p.debe > 0; }).length, 'proveedor', 'proveedores'), 'reservas') + cifra('otro', 'Principal', l[0] && l[0].comprado ? esc(l[0].nombre) : 'Sin compras', l[0] && total ? pct(l[0].comprado, total) + '% de tus compras' : '') + '</div>' +",
  "      buscador('Nombre o contacto', fichas('proveedores', [['', 'Todos']].concat(Object.keys(ETQ.tipo_proveedor).filter(function (t) { return tipos[t]; }).map(function (t) { return [t, ETQ.tipo_proveedor[t]]; })), f)) +",
  "      (l.length ? '<div class=\"provs\">' + l.filter(function (p) { return !f || p.tipo === f; }).map(function (p) {",
  "        return '<article class=\"prov\" data-busca=\"' + esc(plano([p.nombre, p.contacto].join(' '))) + '\"><div class=\"quien\">' + redondo(p.tipo) + '<div><h2 style=\"font-size:17px\">' + esc(p.nombre) + '</h2><p class=\"menor\">' + ETQ.tipo_proveedor[p.tipo] + '</p></div></div><p>' + esc(p.contacto || 'Sin contacto') + '<br><span class=\"menor\">' + esc([p.telefono, p.correo].filter(Boolean).join(', ') || 'Sin teléfono ni correo') + '</span></p>' +",
  "          '<dl><div><dt>Reservas</dt><dd>' + p.n + '</dd></div><div><dt>Comprado</dt><dd>' + dinero(p.comprado) + '</dd></div><div><dt>Le debes</dt><dd class=\"' + (p.debe ? 'ambar' : '') + '\">' + dinero(p.debe) + '</dd></div></dl><div class=\"acciones\">' + contacto(p, 'liga') + abre('proveedor/' + p.id, 'Editar datos', 'liga') + '</div></article>';",
  "      }).join('') + '</div>' : '<p class=\"vacio\">Todavía no hay proveedores.</p>');",
  "  },",
  "",
  "  cuenta: function () {",
  "    var a = uno('agencia', 'agencia') || {}, duena = YO.rol === 'duena';",
  "    var html = encabezado('Cuenta y agencia', 'Tus datos, los de la agencia y quién puede entrar', INFO.hoja && !window.DEMOSTRACION ? '<a class=\"boton sec\" target=\"_blank\" rel=\"noopener\" href=\"' + esc(INFO.hoja) + '\">Abrir la hoja de cálculo</a>' : '') + '<div class=\"rejilla r2 separa\">';",
  "    html += tarjeta('Datos de la agencia', duena ? forma('agencia', 'editarAgencia', { v: a.actualizado_en }, 2, campo('Nombre', 'nombre', a.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', a.telefono, 'type=\"tel\"') + campo('Correo', 'correo', a.correo, 'type=\"email\"') + enviar('Guardar', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Aparecen en la cotización que ve el cliente.</p>' : '<p>' + esc(a.nombre) + '</p>');",
  "    html += tarjeta('Mis datos', '<div class=\"quien separa\">' + avatar(YO.nombre, 'grande') + '<div><b>' + esc(YO.nombre) + '</b><p class=\"menor\">' + ETQ.rol[YO.rol] + ', ' + esc(YO.correo) + '</p></div></div>' + forma('mi-nombre', 'editarMiNombre', {}, 1, campo('Nombre', 'nombre', YO.nombre, 'required') + enviar('Guardar', 'sec')) + '<div class=\"arriba\">' + (INFO.propietario ? '<p class=\"menor\">Entras con tu cuenta de Google porque tú publicaste el sistema. No necesitas contraseña.</p>' :",
  "      forma('mi-clave', 'cambiarMiClave', {}, 2, campo('Nueva contraseña', 'clave', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + campo('Repítela', 'repetir', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + enviar('Cambiar contraseña', 'sec'))) + '</div>') + '</div>';",
  "    html += tarjeta('Equipo', tablaHtml(['Persona', 'Rol', '>Viajes vendidos', '>Ventas', 'Acceso', ''], tabla('perfiles').slice().sort(por('nombre')).map(function (u) {",
  "      var v = de('expedientes', 'asesor_id', u.id).filter(function (e) { return e.estado !== 'cancelado'; });",
  "      return '<tr>' + td('<div class=\"quien\">' + avatar(u.nombre) + '<div><b>' + esc(u.nombre) + '</b><div class=\"menor\">' + esc(u.correo) + '</div></div></div>') + td(ETQ.rol[u.rol]) + td(v.length, 'num') + td(dinero(suma(v, function (e) { return e.total; })), 'num') + td(u.activo ? 'Activo' : '<span class=\"rojo\">Sin acceso</span>') + td(!duena || u.id === YO.id ? '' :",
  "        boton(u.rol === 'duena' ? 'Hacer asesor' : 'Hacer dueña', 'editarUsuario', { id: u.id, rol: u.rol === 'duena' ? 'asesor' : 'duena', activo: u.activo }, 'liga', u.rol === 'duena' ? '' : 'data-confirma=\"Como dueña podrá registrar pagos a proveedores y administrar usuarios. ¿Continuar?\"') +",
  "        boton('Nueva contraseña', 'claveNueva', { id: u.id }, 'liga', 'data-confirma=\"La contraseña actual de ' + esc(u.nombre) + ' dejará de servir. ¿Continuar?\"') +",
  "        boton(u.activo ? 'Quitar acceso' : 'Dar acceso', 'editarUsuario', { id: u.id, rol: u.rol, activo: !u.activo }, 'liga tenue'), 'nr num') + '</tr>';",
  "    })) + (duena ? '<div class=\"cuerpo\">' + forma('usuario-nuevo', 'crearUsuario', {}, 3, campo('Nombre', 'nombre', '', 'required') + campo('Correo', 'correo', '', 'type=\"email\" required') + selector('Rol', 'rol', ETQ.rol, 'asesor') + enviar(icono('mas') + 'Agregar usuario', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Te mostraremos una contraseña temporal para que se la des.</p></div>' : ''), '', true);",
  "    if (duena && INFO.ejemplo) html += '<div style=\"height:18px\"></div>' + tarjeta('Datos de ejemplo', '<p style=\"margin-bottom:12px;max-width:75ch\">Cuando quieras empezar con tu información real, quita los clientes, viajes y pagos de ejemplo. Lo que hayas capturado con clientes tuyos se conserva.</p>' +",
  "      forma('borrar-ejemplo', 'borrarEjemplo', {}, 2, campo('Escribe BORRAR para confirmar', 'confirmacion', '', 'required autocomplete=\"off\"') + '<div class=\"todo\"><button class=\"boton peligro\">Quitar datos de ejemplo</button></div>'));",
  "    return html;",
  "  }",
  "};",
  "",
  "/** Formularios que se abren en una ventana encima de la pantalla. */",
  "var VENTANAS = {",
  "  proveedor: function (id) {",
  "    var p = id ? uno('proveedores', id) || {} : {};",
  "    return '<h2>' + (id ? 'Editar proveedor' : 'Nuevo proveedor') + '</h2>' + forma('prov-datos', id ? 'editarProveedor' : 'crearProveedor', id ? { id: id, v: p.actualizado_en } : {}, 2, campo('Nombre', 'nombre', p.nombre, 'required', 'todo') + selector('Tipo', 'tipo', ETQ.tipo_proveedor, p.tipo || 'hotel') + campo('Contacto', 'contacto', p.contacto) + campo('Teléfono', 'telefono', p.telefono, 'type=\"tel\"') + campo('Correo', 'correo', p.correo, 'type=\"email\"') +",
  "      '<div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Guardar proveedor</button></div>');",
  "  }",
  "};",
  "",
  "function busca(x) { return esc(plano([x.folio, x.cliente, x.destino].join(' '))); }",
  "function pasos(l, actual) {",
  "  var i = l.findIndex(function (p) { return p[1] === actual; });",
  "  return '<ol class=\"pasos\">' + l.map(function (p, k) { var hecho = k < i || actual === 'viaje'; return '<li class=\"' + (p[1] === 'rechazada' ? 'mal' : hecho ? 'hecho' : k === i ? 'ahora' : '') + '\"' + (k === i ? ' aria-current=\"step\"' : '') + '><i>' + (hecho ? icono('bien') : '') + '</i>' + p[0] + '</li>'; }).join('') + '</ol>';",
  "}",
  "function versiones(c) {",
  "  var raiz = c.cotizacion_origen_id || c.id, l = tabla('cotizaciones').filter(function (x) { return x.id === raiz || x.cotizacion_origen_id === raiz; }).map(verCot).sort(por('version'));",
  "  return l.length < 2 ? '' : tarjeta('Versiones de esta propuesta', lista(l.map(function (x) { return '<li>' + ir('cotizacion/' + x.id, '<div><b>Versión ' + x.version + '</b><div class=\"menor\">' + esc(x.folio) + (x.id === c.id ? ', la que estás viendo' : '') + '</div></div><div>' + dinero(x.precio) + '</div>', 'fila') + '</li>'; }), ''));",
  "}",
  "/** Cumpleaños de clientes y pasajeros en los próximos 30 días. */",
  "function cumples() {",
  "  var h = hoy(), vistos = {}, l = [];",
  "  tabla('clientes').map(function (c) { return [c.nombre, c.fecha_nacimiento, c.id]; }).concat(tabla('pasajeros').map(function (p) { return [p.nombre, p.fecha_nacimiento, p.cliente_id]; })).forEach(function (x) {",
  "    if (!x[1] || vistos[x[0] + x[2]]) return; vistos[x[0] + x[2]] = 1;",
  "    var f = h.slice(0, 4) + x[1].slice(4); if (f < h) f = Number(h.slice(0, 4)) + 1 + x[1].slice(4);",
  "    if (f <= hoy(30)) l.push({ n: x[0], f: f, c: x[2] });",
  "  });",
  "  return l.length ? tarjeta('Cumpleaños cercanos', lista(l.sort(por('f')).slice(0, 5).map(function (x) { return '<li>' + ir('cliente/' + x.c, '<div class=\"quien\">' + avatar(x.n) + '<b>' + esc(x.n) + '</b></div><div class=\"menor\">' + breve(x.f) + '</div>', 'fila') + '</li>'; }), '')) : '';",
  "}",
  "function bienvenida() {",
  "  return '<section class=\"boleto\"><div class=\"vista\">' + escena('') + '<div><p>Tu sistema está listo</p><h2>Empieza con tu primer cliente</h2><p>O carga datos de ejemplo para conocer cada pantalla. Los puedes quitar después.</p><div class=\"acciones\">' + ir('cliente-nuevo', icono('mas') + 'Primer cliente', 'boton') + (YO.rol === 'duena' ? boton('Cargar datos de ejemplo', 'cargarEjemplo', {}) : '') + '</div></div></div>' +",
  "    '<div class=\"talon\"><b style=\"font:700 18px var(--titulo)\">Así funciona</b><ul class=\"revision\"><li>' + icono('clientes') + '<span>Registra al cliente y a quienes viajan</span></li><li>' + icono('cotizaciones') + '<span>Arma la cotización con costo y precio</span></li><li>' + icono('expedientes') + '<span>Si acepta, se crea su viaje</span></li><li>' + icono('pagos') + '<span>Registra pagos y confirma reservas</span></li></ul>' + (YO.rol === 'duena' ? '<p style=\"margin-top:14px\">' + ir('cuenta', 'Poner el nombre de mi agencia') + '</p>' : '') + '</div></section>';",
  "}",
  "function noEsta() { return encabezado('No se encontró') + '<p>Puede que alguien lo haya quitado. ' + ir('tablero', 'Volver al tablero') + '</p>'; }",
  "function personas(c) { return plural(c.adultos, 'adulto', 'adultos') + (c.menores ? ' y ' + plural(c.menores, 'menor', 'menores') : ''); }",
  "function camposViaje(c) {",
  "  return campo('Destino', 'destino', c.destino, 'required') + campoFecha('Salida', 'fecha_inicio', c.fecha_inicio) + campoFecha('Regreso', 'fecha_fin', c.fecha_fin) + campo('Adultos', 'adultos', c.adultos, 'type=\"number\" min=\"0\" step=\"1\" required') +",
  "    campo('Menores', 'menores', c.menores, 'type=\"number\" min=\"0\" step=\"1\" required') + campoFecha('Vigencia', 'vigencia', c.vigencia) + area('Notas para el cliente', 'notas', c.notas);",
  "}",
  "function camposPago(ejemplo) { return campoFecha('Fecha', 'fecha', hoy()) + selector('Método', 'metodo', ETQ.metodo_pago, 'transferencia') + campo('Referencia', 'referencia', '', 'placeholder=\"' + ejemplo + '\"'); }",
  "function formaCliente(c, accion, texto, mas) {",
  "  var canales = CANALES.concat(c.canal_origen && CANALES.indexOf(c.canal_origen) < 0 ? [c.canal_origen] : []).map(function (x) { return [x, x]; });",
  "  return forma('cliente-datos', accion, c.id ? { id: c.id, v: c.actualizado_en } : {}, 2, campo('Nombre', 'nombre', c.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', c.telefono, 'type=\"tel\"') + campo('Correo', 'correo', c.correo, 'type=\"email\"') +",
  "    campoFecha('Nacimiento', 'fecha_nacimiento', c.fecha_nacimiento) + selector('Llegó por', 'canal_origen', canales, c.canal_origen, 'Sin registrar') + area('Notas', 'notas', c.notas) + enviar(texto), mas);",
  "}",
  "function formaFila(id, accion, d) { return '<form id=\"' + id + '\" data-accion=\"' + accion + '\" data-fijo=\"' + esc(JSON.stringify({ id: d.id, v: d.actualizado_en })) + '\" style=\"display:inline\"><button class=\"liga guardar\">Guardar</button></form>'; }",
  "function pagos(l, quitar) {",
  "  return lista(l.map(function (p) {",
  "    return '<li><div class=\"fila\"><div class=\"quien\">' + redondo('pagos') + '<div><b>' + dinero(p.monto) + '</b><div class=\"menor\">' + [fecha(p.fecha), ETQ.metodo_pago[p.metodo], p.referencia, p.detalle].filter(Boolean).map(esc).join(', ') + '</div></div></div>' +",
  "      (quitar ? boton('Quitar', quitar, { id: p.id }, 'liga tenue', 'data-confirma=\"¿Quitar este pago de ' + dinero(p.monto) + '?\"') : '<span></span>') + '</div></li>';",
  "  }), 'Sin pagos registrados.');",
  "}",
  "function fichas(pantalla, pares, actual) {",
  "  return pares.map(function (p) { return '<button type=\"button\" class=\"ficha\" data-filtro=\"' + pantalla + '\" data-valor=\"' + p[0] + '\" aria-pressed=\"' + (actual === p[0]) + '\">' + p[1] + '</button>'; }).join('');",
  "}",
  "function buscador(texto, antes, final) { return '<div class=\"filtros\">' + (antes || '') + '<input type=\"search\" class=\"suelto\" id=\"buscar\" aria-label=\"Filtrar\" placeholder=\"' + texto + '\" style=\"flex:1;min-width:190px;max-width:300px\">' + (final || '') + '</div>'; }",
  "",
  "/** Buscador general de la barra superior. */",
  "function hallar(q) {",
  "  q = plano(q); if (q.length < 2) return '';",
  "  var tiene = function () { return plano([].slice.call(arguments).join(' ')).indexOf(q) >= 0; }, r = [];",
  "  tabla('clientes').forEach(function (c) { if (tiene(c.nombre, c.telefono, c.correo)) r.push(['cliente/' + c.id, 'clientes', c.nombre, c.telefono || 'Cliente']); });",
  "  tabla('expedientes').forEach(function (e) { var n = nombreDe('clientes', e.cliente_id); if (tiene(e.folio, e.destino, n)) r.push(['expediente/' + e.id, 'expedientes', e.folio + ' ' + e.destino, n]); });",
  "  tabla('cotizaciones').forEach(function (c) { var n = nombreDe('clientes', c.cliente_id); if (tiene(c.folio, c.destino, n)) r.push(['cotizacion/' + c.id, 'cotizaciones', c.folio + ' ' + c.destino, n]); });",
  "  tabla('reservas').forEach(function (x) { if (x.localizador && tiene(x.localizador)) r.push(['expediente/' + x.expediente_id, x.tipo, x.localizador, x.descripcion]); });",
  "  return r.length ? r.slice(0, 8).map(function (x) { return ir(x[0], redondo(x[1]) + '<div><b>' + esc(x[2]) + '</b><div class=\"menor\">' + esc(x[3]) + '</div></div>'); }).join('') : '<p>No hay nada con ese nombre, folio o clave.</p>';",
  "}",
  "",
  "// ===== Dibujo y navegación =====",
  "var ruta = 'tablero', sucias = {};",
  "/** Lo escrito en formularios que todavía no se guarda. Así guardar una fila no borra lo que ibas escribiendo en otra. */",
  "function pendientes() { return sucias; }",
  "",
  "function pantallaEntrada(aviso) {",
  "  YO = null; DB = {}; sucias = {};",
  "  $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\"><h1>Entra a tu agencia</h1><p>Usa el correo y la contraseña que te dio la dueña.</p><form id=\"entrar\">' + (aviso ? '<p class=\"error\">' + esc(aviso) + '</p>' : '') +",
  "    campo('Correo', 'correo', '', 'type=\"email\" required autocomplete=\"username\"') + campo('Contraseña', 'clave', '', 'type=\"password\" required autocomplete=\"current-password\"') + '<button class=\"boton\">Entrar</button></form></div></main>';",
  "}",
  "",
  "function dibujar(olvidar) {",
  "  if (olvidar) delete sucias[olvidar];",
  "  var partes = ruta.split('/'), nombre = PANTALLAS[partes[0]] ? partes[0] : 'tablero', agencia = uno('agencia', 'agencia') || {};",
  "  var activo = { cliente: 'clientes', 'cliente-nuevo': 'clientes', cotizacion: 'cotizaciones', 'cotizacion-nueva': 'cotizaciones', imprimir: 'cotizaciones', expediente: 'expedientes' }[nombre] || nombre;",
  "  var menuAntes = $('.menu'), corrido = menuAntes ? menuAntes.scrollLeft : 0;",
  "  var urgentes = porHacer().filter(function (x) { return x.n === 1; }).length;",
  "  $('#app').innerHTML = '<div class=\"marco\"><aside class=\"lado\"><div class=\"marca\"><i>' + icono('vuelo') + '</i><b>' + esc(agencia.nombre) + '</b></div><nav class=\"menu\" aria-label=\"Secciones\">' +",
  "    MENU.map(function (m) { return '<a href=\"#' + m[0] + '\" data-ir=\"' + m[0] + '\"' + (activo === m[0] ? ' aria-current=\"page\"' : '') + '>' + icono(m[0]) + m[1] + (m[0] === 'tablero' && urgentes ? '<em title=\"Asuntos urgentes\">' + urgentes + '</em>' : '') + '</a>'; }).join('') + '</nav><div class=\"yo\">' + avatar(YO.nombre) + '<div><b>' + esc(YO.nombre) + '</b><small>' + ETQ.rol[YO.rol] + '</small>' + ir('cuenta', 'Cuenta') +",
  "    (token ? ' <button type=\"button\" class=\"liga\" data-salir>Salir</button>' : '') + '</div></div></aside><div style=\"min-width:0\"><div class=\"barra-sup\"><div class=\"busca\">' + icono('buscar') + '<input type=\"search\" id=\"hallar\" autocomplete=\"off\" aria-label=\"Buscar en todo el sistema\" placeholder=\"Buscar cliente, destino, folio o localizador\"><div class=\"hallados\" hidden></div></div>' + ir('cliente-nuevo', 'Nuevo cliente', 'boton sec') + ir('cotizacion-nueva', icono('mas') + 'Cotizar', 'boton') + '</div>' +",
  "    (INFO.ejemplo && !window.DEMOSTRACION ? '<div class=\"aviso no-imprimir\">Estás viendo datos de ejemplo.' + (YO.rol === 'duena' ? ' Puedes quitarlos en ' + ir('cuenta', 'Cuenta') + '.' : '') + '</div>' : '') + '<main class=\"contenido\">' + PANTALLAS[nombre](partes[1]) + '</main></div></div>';",
  "  var menu = $('.menu'), aqui = $('[aria-current=page]', menu);",
  "  menu.scrollLeft = corrido;",
  "  if (aqui && (aqui.offsetLeft < menu.scrollLeft || aqui.offsetLeft + aqui.offsetWidth > menu.scrollLeft + menu.clientWidth)) menu.scrollLeft = aqui.offsetLeft - 20;",
  "  if (filtros.reservas && partes[1] && nombre === 'reservas') ruta = 'reservas';",
  "  Object.keys(sucias).forEach(function (id) {",
  "    var f = document.getElementById(id); if (!f) return;",
  "    Object.keys(sucias[id]).forEach(function (n) { if (f.elements[n]) f.elements[n].value = sucias[id][n]; });",
  "    marcar(f);",
  "  });",
  "}",
  "function marcar(f) { var fila = f.closest('tr'); if (fila) fila.classList.add('cambiada'); }",
  "",
  "function navegar(a, sinHistoria) {",
  "  sucias = {}; ruta = a || 'tablero'; $('#tip').hidden = true;",
  "  if (!sinHistoria) historia.poner(ruta);",
  "  dibujar();",
  "  window.scrollTo(0, 0);",
  "}",
  "var enGoogle = typeof google !== 'undefined' && google.script && google.script.history;",
  "var historia = {",
  "  poner: function (r) { try { enGoogle ? google.script.history.push({ r: r }, {}, r) : (location.hash = r); } catch (e) {} },",
  "  empezar: function (listo) {",
  "    if (enGoogle) {",
  "      google.script.history.setChangeHandler(function (e) { if (YO) navegar(e.location.hash || 'tablero', true); });",
  "      google.script.url.getLocation(function (l) { listo(l.hash); });",
  "    } else {",
  "      window.addEventListener('hashchange', function () { var h = location.hash.slice(1) || 'tablero'; if (YO && h !== ruta) navegar(h, true); });",
  "      listo(location.hash.slice(1));",
  "    }",
  "  }",
  "};",
  "",
  "function cerrarVentana() { if ($('#ventana').open) $('#ventana').close(); }",
  "/** Abre un formulario encima de la pantalla. Cerrarla descarta lo escrito ahí. */",
  "function abrirForma(que) {",
  "  var p = que.split('/'), v = $('#ventana');",
  "  v.className = 'ancha'; v.innerHTML = VENTANAS[p[0]](p[1]); v.showModal();",
  "  v.onclose = function () { [].forEach.call(v.querySelectorAll('form'), function (f) { delete sucias[f.id]; }); };",
  "}",
  "function ventana(html) {",
  "  var v = $('#ventana');",
  "  v.className = '';",
  "  v.innerHTML = '<form method=\"dialog\">' + html + '</form>';",
  "  v.returnValue = '';",
  "  v.showModal();",
  "  return new Promise(function (r) { v.onclose = function () { r(v.returnValue === 'si'); }; });",
  "}",
  "function confirmar(texto) { return ventana('<p>' + esc(texto) + '</p><div class=\"acciones\"><button class=\"boton sec\" value=\"no\">Cancelar</button><button class=\"boton\" value=\"si\">Continuar</button></div>'); }",
  "",
  "function despues(accion, r, destino) {",
  "  cerrarVentana();",
  "  if (r.recargar) return recargar().then(function (bien) { if (bien) { navegar('tablero'); globo('Listo'); } });",
  "  if (r.volver_a_entrar) { ponerToken(null); pantallaEntrada('Contraseña cambiada. Entra con la nueva.'); return; }",
  "  if (destino && r.id) navegar(destino + '/' + r.id); else dibujar();",
  "  if (r.clave) ventana('<h2>Contraseña temporal</h2><p>Para ' + esc(r.correo) + '. Cópiala ahora: no se vuelve a mostrar. Podrá cambiarla en Cuenta.</p><div class=\"clave\">' + esc(r.clave) + '</div><div class=\"acciones\"><button class=\"boton\" value=\"si\">Ya la copié</button></div>');",
  "  else globo('Guardado');",
  "}",
  "",
  "function ocupar(elementos, si) { elementos.forEach(function (b) { b.disabled = si; }); }",
  "",
  "document.addEventListener('submit', function (ev) {",
  "  var f = ev.target;",
  "  if (f.id === 'entrar') {",
  "    ev.preventDefault();",
  "    var b = $('button', f), d = Object.fromEntries(new FormData(f)); b.disabled = true;",
  "    llamar('entrar', d).then(function (r) {",
  "      if (!r.ok) { pantallaEntrada(r.error); $('#entrar').elements.correo.value = d.correo; return; }",
  "      ponerToken(r.token); recibir(r); dibujar();",
  "    }, function () { pantallaEntrada('No hay conexión. Intenta de nuevo.'); });",
  "    return;",
  "  }",
  "  if (!f.dataset.accion) return;",
  "  ev.preventDefault();",
  "  var datos = Object.assign({}, Object.fromEntries(new FormData(f)), JSON.parse(f.dataset.fijo)), destino = f.dataset.despues, botones = [].slice.call(f.querySelectorAll('button'));",
  "  if (botones.some(function (b) { return b.disabled; })) return;",
  "  var tope = f.dataset.tope;",
  "  if (f.id === 'pago-proveedor') { var r = uno('reservas', datos.reserva_id); if (r) tope = verRes(r).saldo; }",
  "  var seguir = tope !== undefined && Number(datos.monto) > Number(tope) ? confirmar('El monto es mayor que lo que falta por pagar (' + dinero(Math.max(0, tope)) + '). ¿Registrarlo así?') : Promise.resolve(true);",
  "  ocupar(botones, true);",
  "  seguir.then(function (si) { return si ? guardar(f.dataset.accion, datos, f.id) : null; }).then(function (r) { if (r) despues(f.dataset.accion, r, destino); else ocupar(botones, false); });",
  "});",
  "",
  "document.addEventListener('click', function (ev) {",
  "  var t = ev.target.closest('[data-ir],[data-abrir],[data-cerrar],[data-boton],[data-filtro],[data-salir],[data-imprimir]'); if (!t) return;",
  "  if (t.dataset.ir) {",
  "    ev.preventDefault();",
  "    if (t.dataset.ir === 'reservas') filtros.reservas = '';",
  "    navegar(t.dataset.ir);",
  "  } else if (t.dataset.abrir) {",
  "    abrirForma(t.dataset.abrir);",
  "  } else if (t.hasAttribute('data-cerrar')) {",
  "    cerrarVentana();",
  "  } else if (t.dataset.filtro) {",
  "    filtros[t.dataset.filtro] = t.dataset.valor; dibujar();",
  "  } else if (t.hasAttribute('data-imprimir')) {",
  "    if (window.DEMOSTRACION) globo('En tu sistema aquí se abre la ventana para imprimir o guardar como PDF.'); else window.print();",
  "  } else if (t.hasAttribute('data-salir')) {",
  "    llamar('salir').catch(function () {}).then(function () { ponerToken(null); arrancar(); });",
  "  } else if (t.dataset.boton) {",
  "    var accion = t.dataset.boton;",
  "    // Aceptar o enviar con cambios sin guardar usaría los datos viejos.",
  "    if (/^(aceptar|duplicar|estado)Cotizacion$/.test(accion) && Object.keys(sucias).length) { globo('Tienes cambios sin guardar en esta cotización. Guárdalos primero.', true); return; }",
  "    t.disabled = true;",
  "    (t.dataset.confirma ? confirmar(t.dataset.confirma) : Promise.resolve(true)).then(function (si) { return si ? guardar(accion, JSON.parse(t.dataset.fijo)) : null; }).then(function (r) { if (r) despues(accion, r, t.dataset.despues); else t.disabled = false; });",
  "  }",
  "});",
  "",
  "document.addEventListener('input', function (ev) {",
  "  var c = ev.target;",
  "  if (c.id === 'hallar') {",
  "    var caja = $('.hallados'); caja.innerHTML = hallar(c.value); caja.hidden = !caja.innerHTML;",
  "    return;",
  "  }",
  "  if (c.id === 'buscar') {",
  "    var q = plano(c.value);",
  "    document.querySelectorAll('[data-busca]').forEach(function (f) { f.hidden = f.dataset.busca.indexOf(q) < 0; });",
  "    return;",
  "  }",
  "  if (c.form && c.form.dataset.accion && c.name && c.type !== 'password') {",
  "    (sucias[c.form.id] = sucias[c.form.id] || {})[c.name] = c.value; marcar(c.form);",
  "  }",
  "});",
  "",
  "document.addEventListener('change', function (ev) {",
  "  var c = ev.target;",
  "  if (c.dataset.periodo && c.value) { filtros.pagos[c.dataset.periodo] = c.value; dibujar(); }",
  "  if (c.dataset.viaja) {",
  "    c.disabled = true;",
  "    guardar('ponerPasajeroEnViaje', { expediente_id: c.dataset.exp, pasajero_id: c.dataset.viaja, viaja: c.checked }).then(function (r) { if (r) globo('Guardado'); else c.checked = !c.checked; c.disabled = false; });",
  "  }",
  "});",
  "",
  "// Buscador general: Enter abre el primero, Escape o un clic afuera lo cierra.",
  "document.addEventListener('keydown', function (ev) {",
  "  var caja = $('.hallados'); if (!caja) return;",
  "  if (ev.key === 'Escape') caja.hidden = true;",
  "  if (ev.key === 'Enter' && ev.target.id === 'hallar') { var a = $('a', caja); if (a) a.click(); }",
  "});",
  "document.addEventListener('click', function (ev) { var caja = $('.hallados'); if (caja && !ev.target.closest('.busca')) caja.hidden = true; });",
  "",
  "// Detalle al pasar el cursor o enfocar una gráfica.",
  "function mostrarTip(ev) {",
  "  var t = ev.target.closest && ev.target.closest('[data-tip]'), g = $('#tip');",
  "  if (!t) { g.hidden = true; return; }",
  "  g.textContent = t.dataset.tip; g.hidden = false;",
  "  var r = t.getBoundingClientRect(), x = ev.clientX || r.left + r.width / 2, y = ev.clientY || r.top;",
  "  g.style.left = Math.max(8, Math.min(x + 12, innerWidth - g.offsetWidth - 8)) + 'px'; g.style.top = Math.max(8, y - g.offsetHeight - 12) + 'px';",
  "}",
  "document.addEventListener('mousemove', mostrarTip);",
  "document.addEventListener('focusin', mostrarTip);",
  "",
  "// Al volver a la pestaña se trae lo que hayan capturado los demás, si no hay nada a medio escribir.",
  "var ultima = Date.now();",
  "document.addEventListener('visibilitychange', function () {",
  "  if (document.hidden || !YO || enCurso || Object.keys(sucias).length || $('#ventana').open || Date.now() - ultima < 60000) return;",
  "  ultima = Date.now();",
  "  recargar().then(function (bien) { if (bien && !Object.keys(sucias).length && !$('#ventana').open) dibujar(); }, function () {});",
  "});",
  "",
  "function arrancar() {",
  "  llamar('inicio').then(function (r) {",
  "    if (r.ok) { recibir(r); dibujar(); }",
  "    else if (r.codigo === 'sesion') { var tenia = token; ponerToken(null); pantallaEntrada(tenia ? 'Tu sesión terminó. Entra otra vez.' : ''); }",
  "    else $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\"><h1>Todavía no se puede abrir</h1><p>' + esc(r.error) + '</p></div></main>';",
  "  }, function (e) {",
  "    $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\"><h1>No se pudo abrir</h1><p>Revisa tu internet y actualiza la página.</p><p class=\"menor\">' + esc(e && e.message) + '</p></div></main>';",
  "  });",
  "}",
  "historia.empezar(function (inicio) { if (inicio) ruta = inicio; arrancar(); });",
  "})();",
  "</script>",
  "</body>",
  "</html>"
].join('\n');
