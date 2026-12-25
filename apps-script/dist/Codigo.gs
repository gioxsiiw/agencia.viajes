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
    ['javier', 'Javier Ochoa', '33 0000 6543', 'javier@example.com', 'Teléfono', ['Javier Ochoa']]
  ].forEach(function (c, i) {
    cli[c[0]] = id();
    t.clientes.push({ id: cli[c[0]], nombre: c[1], telefono: c[2], correo: c[3], canal_origen: c[4], asesor_id: asesor, creado_en: momento(-150 + i * 12) });
    pax[cli[c[0]]] = c[5].map(function (nombre, j) {
      var p = id();
      t.pasajeros.push({ id: p, cliente_id: cli[c[0]], nombre: nombre, pasaporte_numero: 'EJ' + (3142857 + i * 97 + j), pasaporte_vence: dia(j === 0 && c[0] === 'rodolfo' ? 120 : 900 + i * 30), creado_en: momento(-150 + i * 12) });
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
  ]), -10, 'confirmado', [['confirmada', 'AV5XQ7', -5], ['pendiente', null, 15], ['pendiente', null, 30]],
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
  "<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap\">",
  "<style>",
  ":root {",
  "  --m50:#effaf8; --m100:#d7f1ec; --m200:#afe2d9; --m500:#1f9483; --m600:#137869; --m700:#115f54; --m900:#0d3a34;",
  "  --arena:#f7f5f0; --tinta:#1c1917; --gris:#57534e; --suave:#6b6560; --linea:#e7e5e4; --linea2:#f0eeec; --borde:#d6d3d1;",
  "  --rojo:#b91c1c; --ambar:#a34a08; --verde:#047857;",
  "}",
  "* { box-sizing: border-box; }",
  "html { color-scheme: light; }",
  "body { margin: 0; background: var(--arena); color: var(--tinta); font: 14px/1.45 Geist, system-ui, -apple-system, \"Segoe UI\", sans-serif; }",
  "h1, h2, p, ul, dl, dd { margin: 0; padding: 0; }",
  "ul { list-style: none; }",
  "a { color: var(--m700); text-decoration: none; cursor: pointer; }",
  "a:hover { text-decoration: underline; }",
  "button, input, select, textarea { font: inherit; color: inherit; }",
  ":focus-visible { outline: 2px solid var(--m500); outline-offset: 2px; }",
  "[hidden] { display: none !important; }",
  "",
  "#app { min-height: 100vh; }",
  ".marco { display: grid; grid-template-columns: 232px minmax(0, 1fr); min-height: 100vh; }",
  ".lado { background: var(--m900); color: #fff; display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; }",
  ".marca { padding: 20px 20px 14px; }",
  ".marca small { display: block; color: var(--m200); font-size: 12px; }",
  ".marca b { font-weight: 600; font-size: 17px; overflow-wrap: anywhere; }",
  ".menu { display: flex; flex-direction: column; gap: 4px; padding: 0 8px; }",
  ".menu a { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 8px; color: var(--m100); white-space: nowrap; }",
  ".menu a:hover { background: rgba(255,255,255,.1); text-decoration: none; }",
  ".menu a[aria-current] { background: rgba(255,255,255,.16); color: #fff; font-weight: 500; }",
  ".menu svg { width: 17px; height: 17px; flex: none; opacity: .85; }",
  ".yo { margin-top: auto; padding: 14px 20px 18px; border-top: 1px solid rgba(255,255,255,.12); font-size: 13px; }",
  ".yo a, .yo button { color: var(--m100); }",
  ".yo small { display: block; color: var(--m200); }",
  ".contenido { padding: 28px 32px 60px; max-width: 1280px; width: 100%; }",
  "",
  ".encabezado { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 22px; }",
  ".encabezado h1 { font-size: 24px; font-weight: 600; letter-spacing: -.02em; line-height: 1.25; }",
  ".encabezado h1 span { font-size: 16px; font-weight: 400; color: var(--suave); letter-spacing: 0; }",
  ".encabezado p { color: var(--suave); margin-top: 4px; }",
  ".acciones { display: flex; flex-wrap: wrap; gap: 8px; }",
  "",
  ".boton { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 8px; padding: 8px 14px; font-weight: 500; border: 1px solid transparent; cursor: pointer; background: var(--m600); color: #fff; }",
  ".boton:hover { background: var(--m700); text-decoration: none; }",
  ".boton.sec { background: #fff; color: var(--tinta); border-color: var(--borde); }",
  ".boton.sec:hover { background: #fafaf9; }",
  ".boton.peligro { background: #fff; color: var(--rojo); border-color: #fecaca; }",
  ".boton.peligro:hover { background: #fef2f2; }",
  ".liga { background: none; border: 0; padding: 4px; cursor: pointer; color: var(--m700); font-size: 13px; }",
  ".liga:hover { text-decoration: underline; }",
  ".liga.tenue { color: var(--suave); }",
  ".liga.tenue:hover { color: var(--rojo); }",
  "button:disabled { opacity: .5; cursor: default; }",
  "",
  ".tarjeta { background: #fff; border: 1px solid var(--linea); border-radius: 12px; box-shadow: 0 1px 2px rgba(28,25,23,.05); min-width: 0; }",
  ".tarjeta > header { padding: 12px 20px; border-bottom: 1px solid var(--linea2); display: flex; justify-content: space-between; align-items: center; gap: 10px; }",
  ".tarjeta h2 { font-size: 14px; font-weight: 600; }",
  ".cuerpo { padding: 18px 20px; }",
  ".rejilla { display: grid; gap: 16px; }",
  ".r2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  ".r32 { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; }",
  ".cifras { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 16px; }",
  ".cifra { background: #fff; border: 1px solid var(--linea); border-radius: 12px; padding: 14px 16px; box-shadow: 0 1px 2px rgba(28,25,23,.05); color: inherit; display: block; }",
  "a.cifra:hover { border-color: var(--m500); text-decoration: none; }",
  ".cifra small { color: var(--suave); display: block; font-size: 12.5px; }",
  ".cifra b { display: block; font-size: 21px; font-weight: 600; margin: 3px 0; font-variant-numeric: tabular-nums; }",
  ".cifra b i { font-style: normal; font-weight: 400; font-size: 14px; color: var(--suave); }",
  ".cifra.resalta { background: var(--m50); border-color: var(--m200); }",
  ".barra { height: 6px; border-radius: 9px; background: #efedeb; margin-top: 8px; overflow: hidden; }",
  ".barra i { display: block; height: 100%; background: var(--m500); }",
  ".separa { margin-bottom: 16px; }",
  "",
  ".lista li { border-top: 1px solid var(--linea2); }",
  ".lista li:first-child { border-top: 0; }",
  ".lista .fila { display: flex; justify-content: space-between; gap: 14px; padding: 9px 0; color: inherit; align-items: flex-start; }",
  ".lista a.fila:hover { text-decoration: none; color: var(--m700); }",
  ".lista .fila > :first-child { min-width: 0; }",
  ".lista .fila > :last-child { text-align: right; flex: none; }",
  ".lista .fila b { font-weight: 600; }",
  ".menor { font-size: 12.5px; color: var(--suave); }",
  ".vacio { color: var(--suave); text-align: center; padding: 18px 0; }",
  "",
  ".tabla { overflow-x: auto; background: #fff; border: 1px solid var(--linea); border-radius: 12px; }",
  ".tarjeta .tabla { border: 0; border-radius: 0 0 12px 12px; }",
  "table { border-collapse: collapse; width: 100%; }",
  "th { text-align: left; font-weight: 500; font-size: 12.5px; color: var(--suave); background: #faf9f8; padding: 9px 14px; white-space: nowrap; }",
  "td { padding: 9px 14px; border-top: 1px solid var(--linea2); vertical-align: top; }",
  ".num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }",
  ".nr { white-space: nowrap; }",
  ".editable td, .editable th { padding: 6px; vertical-align: middle; }",
  ".editable td:first-child, .editable th:first-child { padding-left: 20px; }",
  ".editable td:last-child, .editable th:last-child { position: sticky; right: 0; background: #fff; padding-right: 14px; white-space: nowrap; text-align: right; }",
  ".editable th:last-child { background: #faf9f8; }",
  ".editable tr.cambiada td { background: #fffbeb; }",
  ".editable tr.cambiada .guardar { background: var(--m600); color: #fff; border-radius: 6px; padding: 4px 8px; }",
  ".editable input, .editable select { width: 100%; border: 1px solid transparent; background: transparent; border-radius: 6px; padding: 5px; }",
  ".editable input:hover:enabled, .editable select:hover:enabled { border-color: var(--borde); }",
  ".editable input:focus, .editable select:focus { border-color: var(--m500); background: #fff; outline: none; box-shadow: 0 0 0 2px var(--m100); }",
  ".editable input:disabled, .editable select:disabled { color: inherit; opacity: 1; appearance: none; }",
  ".editable input[type=number] { text-align: right; appearance: textfield; -moz-appearance: textfield; }",
  ".editable input::-webkit-inner-spin-button { display: none; }",
  ".apagada { opacity: .55; }",
  "",
  ".campo { display: block; min-width: 0; }",
  ".campo > span { display: block; font-size: 12.5px; font-weight: 500; color: var(--gris); margin-bottom: 4px; }",
  ".campo input, .campo select, .campo textarea, .suelto { width: 100%; border: 1px solid var(--borde); border-radius: 8px; padding: 8px 10px; background: #fff; }",
  ".campo input:focus, .campo select:focus, .campo textarea:focus, .suelto:focus { border-color: var(--m500); outline: none; box-shadow: 0 0 0 2px var(--m100); }",
  ".suelto { width: auto; }",
  ".forma { display: grid; gap: 12px; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); align-items: end; }",
  ".forma .todo { grid-column: 1 / -1; }",
  ".forma .dos { grid-column: span 2; }",
  ".forma .todo .boton { justify-self: start; }",
  ".arriba { border-top: 1px solid var(--linea2); margin-top: 16px; padding-top: 16px; }",
  "summary { cursor: pointer; color: var(--m700); }",
  "details > .forma { margin-top: 12px; }",
  "",
  ".insignia { display: inline-block; border-radius: 99px; padding: 2px 9px; font-size: 12.5px; font-weight: 500; background: #f0efed; color: #44403c; white-space: nowrap; }",
  ".i-enviada, .i-en_viaje { background: #e0f2fe; color: #075985; }",
  ".i-aceptada, .i-confirmado, .i-confirmada { background: #d1fae5; color: #065f46; }",
  ".i-rechazada, .i-cancelado, .i-cancelada { background: #fee2e2; color: var(--rojo); }",
  ".i-pendiente { background: #fef3c7; color: #854d0e; }",
  ".rojo { color: var(--rojo); font-weight: 500; } .ambar { color: var(--ambar); font-weight: 500; } .verde { color: var(--verde); font-weight: 500; }",
  "",
  ".filtros { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; align-items: center; }",
  ".ficha { border-radius: 99px; padding: 5px 13px; border: 1px solid var(--linea); background: #fff; color: var(--gris); cursor: pointer; }",
  ".ficha[aria-pressed=true] { background: var(--m600); border-color: var(--m600); color: #fff; }",
  ".aviso { background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 9px 14px; margin-bottom: 18px; color: #713f12; }",
  "",
  ".entrada { min-height: 100vh; display: grid; place-items: center; padding: 20px; }",
  ".entrada .tarjeta { width: 100%; max-width: 380px; }",
  ".entrada h1 { font-size: 20px; font-weight: 600; margin-bottom: 4px; }",
  ".entrada form { display: grid; gap: 12px; margin-top: 16px; }",
  ".error { background: #fef2f2; color: var(--rojo); border-radius: 8px; padding: 8px 12px; }",
  "",
  "#globo { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); background: var(--tinta); color: #fff; border-radius: 10px; padding: 10px 16px; max-width: min(520px, calc(100vw - 32px)); z-index: 30; box-shadow: 0 6px 24px rgba(0,0,0,.2); }",
  "#globo.malo { background: #991b1b; }",
  "#trabajando { position: fixed; top: 0; left: 0; right: 0; height: 3px; background: var(--m500); z-index: 40; animation: pulso 1s ease-in-out infinite alternate; }",
  "@keyframes pulso { from { opacity: .3; } to { opacity: 1; } }",
  "@media (prefers-reduced-motion: reduce) { #trabajando { animation: none; } }",
  "dialog { border: 0; border-radius: 14px; padding: 22px; width: min(430px, calc(100vw - 32px)); box-shadow: 0 20px 60px rgba(0,0,0,.25); color: inherit; }",
  "dialog::backdrop { background: rgba(13,58,52,.45); }",
  "dialog h2 { font-size: 16px; margin-bottom: 8px; }",
  "dialog .acciones { justify-content: flex-end; margin-top: 18px; }",
  ".clave { font: 600 18px/1.4 ui-monospace, Menlo, Consolas, monospace; background: var(--m50); border: 1px solid var(--m200); border-radius: 8px; padding: 10px 12px; margin-top: 10px; user-select: all; }",
  "",
  ".papel { max-width: 780px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(28,25,23,.1); }",
  ".papel > header { display: flex; justify-content: space-between; gap: 20px; border-bottom: 2px solid var(--m600); padding-bottom: 18px; }",
  ".papel > header b { font-size: 23px; font-weight: 600; color: var(--m700); }",
  ".papel dl { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 22px 0; }",
  ".papel dt, .datos dt { color: var(--suave); font-size: 12.5px; }",
  ".papel dd, .datos dd { font-weight: 500; }",
  ".papel td, .papel th { padding-left: 0; background: none; }",
  ".papel td + td, .papel th + th { padding-left: 14px; }",
  ".papel tr > :last-child { padding-right: 0; }",
  ".papel tfoot td { border-top: 2px solid var(--tinta); font-size: 16px; font-weight: 600; }",
  ".papel .notas { background: #fafaf9; border-radius: 8px; padding: 14px; white-space: pre-line; margin-top: 20px; }",
  ".datos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }",
  "",
  "@media (max-width: 1020px) { .r2, .r32 { grid-template-columns: minmax(0, 1fr); } }",
  "@media (max-width: 800px) {",
  "  .marco { grid-template-columns: minmax(0, 1fr); align-content: start; }",
  "  .lado { position: static; height: auto; display: grid; grid-template-columns: 1fr auto; align-items: center; min-width: 0; }",
  "  .marca { padding: 12px 16px 6px; }",
  "  .menu { grid-column: 1 / -1; grid-row: 2; flex-direction: row; overflow-x: auto; padding: 4px 10px 10px; }",
  "  .yo { border: 0; margin: 0; padding: 12px 16px 6px; text-align: right; }",
  "  .contenido { padding: 18px 16px 50px; }",
  "  .forma { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  "  .cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  "  .cifra b { font-size: 17px; }",
  "  .campo input, .campo select, .campo textarea { font-size: 16px; }",
  "  .papel { padding: 22px 18px; }",
  "  .editable td:last-child, .editable th:last-child { position: static; }",
  "}",
  "@media print {",
  "  @page { margin: 16mm; }",
  "  .lado, .no-imprimir, #globo, .aviso, #trabajando { display: none !important; }",
  "  .marco { display: block; } body { background: #fff; }",
  "  .contenido, .papel { padding: 0; max-width: none; box-shadow: none; }",
  "}",
  "</style>",
  "</head>",
  "<body>",
  "<div id=\"trabajando\" hidden></div>",
  "<div id=\"app\"><div class=\"entrada\"><p class=\"menor\">Abriendo el sistema…</p></div></div>",
  "<div id=\"globo\" role=\"status\" aria-live=\"polite\" hidden></div>",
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
  "    globo(r.error, true);",
  "    if (r.codigo === 'conflicto' || r.codigo === 'no_existe') return recargar().then(function (bien) { if (bien) dibujar(formaId); return null; });",
  "    return null;",
  "  }, function () {",
  "    // Sin respuesta no se sabe si alcanzó a guardarse: se vuelve a leer antes de dejar repetir.",
  "    return recargar().then(function (bien) {",
  "      if (bien) dibujar();",
  "      globo('Se cortó la conexión. Revisa si el cambio quedó guardado antes de repetirlo.', true);",
  "      return null;",
  "    }, function () { globo('No hay conexión. Revisa tu internet y actualiza la página antes de repetir.', true); return null; });",
  "  });",
  "}",
  "",
  "// ===== Piezas =====",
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
  "function ir(ruta, texto, clase) { return '<a href=\"#' + esc(ruta) + '\" data-ir=\"' + esc(ruta) + '\" class=\"' + (clase || '') + '\">' + texto + '</a>'; }",
  "function encabezado(titulo, sub, acciones) {",
  "  return '<div class=\"encabezado\"><div><h1>' + titulo + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (acciones ? '<div class=\"acciones\">' + acciones + '</div>' : '') + '</div>';",
  "}",
  "function tarjeta(titulo, dentro, clase, sinCuerpo) { return '<section class=\"tarjeta ' + (clase || '') + '\"><header><h2>' + titulo + '</h2></header>' + (sinCuerpo ? dentro : '<div class=\"cuerpo\">' + dentro + '</div>') + '</section>'; }",
  "function tablaHtml(columnas, filas, vacio, clase) {",
  "  return '<div class=\"tabla ' + (clase || '') + '\"><table><thead><tr>' + columnas.map(function (c) { return c.charAt(0) === '>' ? '<th class=\"num\">' + c.slice(1) + '</th>' : '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +",
  "    (filas.length ? filas.join('') : '<tr><td colspan=\"' + columnas.length + '\" class=\"vacio\">' + (vacio || 'Sin registros todavía.') + '</td></tr>') + '</tbody></table></div>';",
  "}",
  "function td(v, clase) { return '<td' + (clase ? ' class=\"' + clase + '\"' : '') + '>' + v + '</td>'; }",
  "function lista(filas, vacio) { return filas.length ? '<ul class=\"lista\">' + filas.join('') + '</ul>' : '<p class=\"vacio\">' + vacio + '</p>'; }",
  "function cifra(titulo, valor, detalle, ruta, clase, color) {",
  "  var d = '<small>' + titulo + '</small><b class=\"' + (color || '') + '\">' + valor + '</b>' + (detalle ? '<small>' + detalle + '</small>' : '');",
  "  return ruta ? ir(ruta, d, 'cifra ' + (clase || '')) : '<div class=\"cifra ' + (clase || '') + '\">' + d + '</div>';",
  "}",
  "function proveedores() { return tabla('proveedores').slice().sort(por('nombre')).map(function (p) { return [p.id, p.nombre]; }); }",
  "function icono(d) { return '<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"' + d + '\"/></svg>'; }",
  "",
  "// ===== Pantallas =====",
  "var MENU = [",
  "  ['tablero', 'Tablero', 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z'],",
  "  ['clientes', 'Clientes', 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.850M16 4.200a3.500 3.500 0 0 1 0 6.600'],",
  "  ['cotizaciones', 'Cotizaciones', 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6'],",
  "  ['expedientes', 'Expedientes', 'M3 8h18v12H3zM8 8V5h8v3M3 13h18'],",
  "  ['reservas', 'Reservas', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4'],",
  "  ['pagos', 'Pagos', 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01'],",
  "  ['proveedores', 'Proveedores', 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2']",
  "];",
  "var filtros = {};",
  "",
  "var PANTALLAS = {",
  "  tablero: function () {",
  "    var h = hoy(), mes = h.slice(0, 7);",
  "    var ventas = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado' && String(local(e.creado_en)).slice(0, 7) === mes; });",
  "    var abiertas = tabla('cotizaciones').filter(function (c) { return c.estado === 'borrador' || c.estado === 'enviada'; }).map(verCot).sort(por('creado_en', true));",
  "    var cobrar = porCobrar();",
  "    var salidas = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado' && e.fecha_inicio >= h && e.fecha_inicio <= hoy(30); }).map(verExp).sort(por('fecha_inicio'));",
  "    var limites = porPagar().filter(function (r) { return r.saldo > 0 && r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); }).sort(por('fecha_limite_pago'));",
  "    var nombreMes = new Date().toLocaleDateString('es-MX', { month: 'long' });",
  "    var html = encabezado('Hola, ' + esc((YO.nombre || '').split(' ')[0]), new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }));",
  "    if (!tabla('clientes').length) html += bienvenida();",
  "    html += '<div class=\"cifras\">' +",
  "      cifra('Ventas de ' + nombreMes, dinero(suma(ventas, function (e) { return e.total; })), plural(ventas.length, 'expediente', 'expedientes'), 'expedientes') +",
  "      cifra('Cotizaciones abiertas', abiertas.length, dinero(suma(abiertas, function (c) { return c.precio; })) + ' en juego', 'cotizaciones') +",
  "      cifra('Por cobrar a clientes', dinero(suma(cobrar, function (e) { return e.saldo; })), plural(cobrar.length, 'expediente', 'expedientes') + ' con saldo', 'pagos') +",
  "      cifra('Pagar a proveedores (7 días)', dinero(suma(limites, function (r) { return r.saldo; })), plural(limites.length, 'reserva', 'reservas'), 'reservas/7') + '</div>';",
  "    html += '<div class=\"rejilla r2\">' +",
  "      tarjeta('Salidas de los próximos 30 días', lista(salidas.map(function (e) {",
  "        return '<li>' + ir('expediente/' + e.id, '<div><b>' + esc(e.cliente) + '</b> · ' + esc(e.destino) + '<div class=\"menor\">' + esc(e.folio) + '</div></div><div>' + fecha(e.fecha_inicio) + (e.saldo > 0 ? '<div class=\"ambar\">Saldo ' + dinero(e.saldo) + '</div>' : '') + '</div>', 'fila') + '</li>';",
  "      }), 'No hay salidas próximas.')) +",
  "      tarjeta('Pagos a proveedores que vencen esta semana', lista(limites.map(function (r) {",
  "        return '<li>' + ir('expediente/' + r.expediente_id, '<div><b>' + esc(r.proveedor || 'Sin proveedor') + '</b> · ' + esc(r.descripcion) + '<div class=\"menor\">' + esc(r.exp.folio) + '</div></div><div><span class=\"' + (r.fecha_limite_pago < h ? 'rojo' : '') + '\">' + fecha(r.fecha_limite_pago) + '</span><div>' + dinero(r.saldo) + '</div></div>', 'fila') + '</li>';",
  "      }), 'Nada vence esta semana.')) +",
  "      tarjeta('Cobros pendientes', lista(cobrar.slice(0, 8).map(function (e) {",
  "        return '<li>' + ir('expediente/' + e.id, '<div><b>' + esc(e.cliente) + '</b> · ' + esc(e.destino) + '<div class=\"menor\">' + esc(e.folio) + ' · sale ' + fecha(e.fecha_inicio) + '</div></div><div class=\"ambar\">' + dinero(e.saldo) + '</div>', 'fila') + '</li>';",
  "      }), 'Todo cobrado.')) +",
  "      tarjeta('Cotizaciones abiertas', lista(abiertas.slice(0, 8).map(function (c) {",
  "        return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b> · ' + esc(c.destino) + '<div class=\"menor\">' + esc(c.folio) + (c.vigencia ? ' · vigente hasta ' + fecha(c.vigencia) : '') + '</div></div><div>' + dinero(c.precio) + '<div>' + insignia('estado_cotizacion', c.estado) + '</div></div>', 'fila') + '</li>';",
  "      }), 'No hay cotizaciones abiertas.')) + '</div>';",
  "    return html;",
  "  },",
  "",
  "  clientes: function () {",
  "    var filas = tabla('clientes').slice().sort(por('nombre')).map(function (c) {",
  "      var viajes = de('expedientes', 'cliente_id', c.id).filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp), saldo = suma(viajes, function (e) { return e.saldo; });",
  "      return '<tr data-busca=\"' + esc(plano([c.nombre, c.telefono, c.correo].join(' '))) + '\">' + td(ir('cliente/' + c.id, esc(c.nombre))) + td(esc(c.telefono || '—'), 'nr') + td(esc(c.correo || '—')) + td(esc(c.canal_origen || '—')) + td(viajes.length, 'num') + td(saldo > 0 ? '<span class=\"ambar\">' + dinero(saldo) + '</span>' : '—', 'num') + '</tr>';",
  "    });",
  "    return encabezado('Clientes', plural(filas.length, 'cliente', 'clientes'), ir('cliente-nuevo', '+ Nuevo cliente', 'boton')) + buscador('Nombre, teléfono o correo') +",
  "      tablaHtml(['Nombre', 'Teléfono', 'Correo', 'Llegó por', '>Viajes', '>Saldo'], filas, 'Todavía no hay clientes.');",
  "  },",
  "",
  "  'cliente-nuevo': function () {",
  "    return encabezado('Nuevo cliente') + '<div style=\"max-width:620px\">' + tarjeta('Datos del cliente', formaCliente({}, 'crearCliente', 'Guardar cliente', 'data-despues=\"cliente\"')) + '</div>';",
  "  },",
  "",
  "  cliente: function (id) {",
  "    var c = uno('clientes', id); if (!c) return noEsta();",
  "    var pasajeros = de('pasajeros', 'cliente_id', id).sort(por('creado_en'));",
  "    var exps = de('expedientes', 'cliente_id', id).map(verExp).sort(por('fecha_inicio', true)), cots = de('cotizaciones', 'cliente_id', id).map(verCot).sort(por('creado_en', true));",
  "    var en6 = hoy(180);",
  "    var filasPax = pasajeros.map(function (p) {",
  "      var f = 'pax-' + p.id, a = ' form=\"' + f + '\" ';",
  "      return '<tr>' + td('<input' + a + 'name=\"nombre\" aria-label=\"Nombre\" required value=\"' + esc(p.nombre) + '\" style=\"min-width:128px\">') + td('<input' + a + 'name=\"fecha_nacimiento\" aria-label=\"Nacimiento\" type=\"date\" value=\"' + esc(p.fecha_nacimiento) + '\">') +",
  "        td('<input' + a + 'name=\"pasaporte_numero\" aria-label=\"Pasaporte\" placeholder=\"—\" value=\"' + esc(p.pasaporte_numero) + '\" style=\"min-width:100px\">') + td('<input' + a + 'name=\"pasaporte_vence\" aria-label=\"Vence\" type=\"date\" class=\"' + (p.pasaporte_vence && p.pasaporte_vence < en6 ? 'rojo' : '') + '\" value=\"' + esc(p.pasaporte_vence) + '\">') +",
  "        td(formaFila(f, 'editarPasajero', p) + boton('Quitar', 'quitarPasajero', { id: p.id }, 'liga tenue', 'data-confirma=\"¿Quitar a ' + esc(p.nombre) + ' de este cliente y de sus viajes?\"')) + '</tr>';",
  "    });",
  "    var sub = [c.telefono, c.correo, c.canal_origen && 'Llegó por ' + c.canal_origen].filter(Boolean).map(esc).join(' · ');",
  "    return encabezado(esc(c.nombre), sub, ir('cotizacion-nueva/' + id, '+ Nueva cotización', 'boton')) +",
  "      '<div class=\"rejilla r32\"><div class=\"rejilla\">' +",
  "      tarjeta('Pasajeros', tablaHtml(['Nombre', 'Nacimiento', 'Pasaporte', 'Vence', ''], filasPax, 'Sin pasajeros.', 'editable') + '<div class=\"cuerpo\">' +",
  "        forma('pax-nuevo', 'crearPasajero', { cliente_id: id }, 3, campo('Nombre', 'nombre', '', 'required', 'todo') + campoFecha('Nacimiento', 'fecha_nacimiento') + campo('Pasaporte', 'pasaporte_numero') + campoFecha('Vence', 'pasaporte_vence') + enviar('+ Agregar pasajero', 'sec')) +",
  "        '<p class=\"menor\" style=\"margin-top:10px\">Los pasaportes que vencen en menos de 6 meses aparecen en rojo.</p></div>', '', true) +",
  "      tarjeta('Viajes (expedientes)', tablaHtml(['Folio', 'Destino', 'Salida', 'Estado', '>Total', '>Saldo'], exps.map(function (e) {",
  "        return '<tr>' + td(ir('expediente/' + e.id, esc(e.folio)), 'nr') + td(esc(e.destino)) + td(fecha(e.fecha_inicio), 'nr') + td(insignia('estado_expediente', e.estado)) + td(dinero(e.total), 'num') + td('<span class=\"' + (e.saldo > 0 ? 'ambar' : '') + '\">' + dinero(e.saldo) + '</span>', 'num') + '</tr>';",
  "      }), 'Todavía no ha viajado con la agencia.'), '', true) +",
  "      tarjeta('Cotizaciones', tablaHtml(['Folio', 'Destino', 'Estado', '>Precio', 'Fecha'], cots.map(function (q) {",
  "        return '<tr>' + td(ir('cotizacion/' + q.id, esc(q.folio)) + (q.version > 1 ? ' <span class=\"menor\">v' + q.version + '</span>' : ''), 'nr') + td(esc(q.destino)) + td(insignia('estado_cotizacion', q.estado)) + td(dinero(q.precio), 'num') + td(fecha(local(q.creado_en)), 'nr') + '</tr>';",
  "      }), 'Sin cotizaciones.'), '', true) +",
  "      '</div>' + tarjeta('Datos del cliente', formaCliente(c, 'editarCliente', 'Guardar cambios')) + '</div>';",
  "  },",
  "",
  "  cotizaciones: function () {",
  "    var f = filtros.cotizaciones || '';",
  "    var l = tabla('cotizaciones').filter(function (c) { return !f || c.estado === f; }).map(verCot).sort(por('creado_en', true));",
  "    return encabezado('Cotizaciones', plural(l.length, 'cotización', 'cotizaciones') + ' · ' + dinero(suma(l, function (c) { return c.precio; })), ir('cotizacion-nueva', '+ Nueva cotización', 'boton')) +",
  "      buscador('Folio, cliente o destino', fichas('cotizaciones', [['', 'Todas']].concat(Object.keys(ETQ.estado_cotizacion).map(function (k) { return [k, ETQ.estado_cotizacion[k] + 's']; })))) +",
  "      tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Precio', '>Margen'], l.map(function (c) {",
  "        return '<tr data-busca=\"' + esc(plano([c.folio, c.cliente, c.destino].join(' '))) + '\">' + td(ir('cotizacion/' + c.id, esc(c.folio)) + (c.version > 1 ? ' <span class=\"menor\">v' + c.version + '</span>' : ''), 'nr') + td(esc(c.cliente)) + td(esc(c.destino)) + td(fecha(c.fecha_inicio), 'nr') + td(insignia('estado_cotizacion', c.estado)) + td(dinero(c.precio), 'num') + td(dinero(c.margen) + (c.pct != null ? ' <span class=\"menor\">' + c.pct + '%</span>' : ''), 'num') + '</tr>';",
  "      }), 'No hay cotizaciones aquí.');",
  "  },",
  "",
  "  'cotizacion-nueva': function (cliente) {",
  "    var cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre]; });",
  "    if (!cl.length) return encabezado('Nueva cotización') + tarjeta('Primero registra un cliente', '<p style=\"margin-bottom:12px\">Cada cotización es para un cliente.</p>' + ir('cliente-nuevo', '+ Nuevo cliente', 'boton'));",
  "    return encabezado('Nueva cotización', 'Después agregas los vuelos, hoteles y demás servicios.') + '<div style=\"max-width:760px\">' + tarjeta('Datos del viaje',",
  "      forma('cot-nueva', 'crearCotizacion', {}, 3, selector('Cliente', 'cliente_id', cl, cliente, 'Elige…', 'todo', 'required') + camposViaje({ adultos: 2, menores: 0, vigencia: hoy(7) }) + enviar('Crear y agregar servicios'), 'data-despues=\"cotizacion\"')) + '</div>';",
  "  },",
  "",
  "  cotizacion: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var c = verCot(base), editable = c.estado === 'borrador' || c.estado === 'enviada', provs = proveedores();",
  "    var servicios = de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')), e = de('expedientes', 'cotizacion_id', id)[0];",
  "    var botones = ir('imprimir/' + id, 'Vista para el cliente', 'boton sec') + boton('Duplicar como nueva versión', 'duplicarCotizacion', { id: id }, null, 'data-despues=\"cotizacion\"');",
  "    if (c.estado === 'borrador') botones += boton('Marcar enviada', 'estadoCotizacion', { id: id, estado: 'enviada' });",
  "    if (editable) botones += boton('Rechazada', 'estadoCotizacion', { id: id, estado: 'rechazada' }, 'boton peligro');",
  "    if (c.estado === 'rechazada') botones += boton('Reabrir', 'estadoCotizacion', { id: id, estado: 'borrador' });",
  "    if (editable) botones += boton('Cliente aceptó', 'aceptarCotizacion', { id: id }, 'boton', 'data-despues=\"expediente\" data-confirma=\"¿El cliente aceptó? Se creará el expediente con una reserva por cada servicio.\"');",
  "    if (e) botones += ir('expediente/' + e.id, 'Ver expediente ' + esc(e.folio), 'boton');",
  "    var no = editable ? '' : ' disabled';",
  "    var filas = servicios.map(function (s) {",
  "      var f = 'serv-' + s.id, a = ' form=\"' + f + '\"' + no + ' ';",
  "      return '<tr>' + td('<select' + a + 'name=\"tipo\" aria-label=\"Tipo\" style=\"min-width:86px\">' + opciones(ETQ.tipo_servicio, s.tipo) + '</select>') + td('<input' + a + 'name=\"descripcion\" aria-label=\"Descripción\" required value=\"' + esc(s.descripcion) + '\" title=\"' + esc(s.descripcion) + '\" style=\"min-width:180px\">') +",
  "        td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\" style=\"min-width:96px\">' + opciones(provs, s.proveedor_id, '—') + '</select>') + td('<input' + a + 'name=\"fecha\" aria-label=\"Fecha\" type=\"date\" value=\"' + esc(s.fecha) + '\">') +",
  "        td('<input' + a + 'name=\"cantidad\" aria-label=\"Cantidad\" type=\"number\" step=\"any\" min=\"0.01\" required value=\"' + s.cantidad + '\" style=\"min-width:52px\">') + td('<input' + a + 'name=\"costo_unitario\" aria-label=\"Costo unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.costo_unitario + '\" style=\"min-width:82px\">') +",
  "        td('<input' + a + 'name=\"precio_unitario\" aria-label=\"Precio unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.precio_unitario + '\" style=\"min-width:82px\">') + td(dinero(s.cantidad * s.precio_unitario), 'num') +",
  "        td(editable ? formaFila(f, 'editarServicio', s) + boton('Quitar', 'quitarServicio', { id: s.id }, 'liga tenue', 'data-confirma=\"¿Quitar este servicio de la cotización?\"') : '') + '</tr>';",
  "    });",
  "    var html = encabezado(esc(c.folio) + ' <span>· ' + esc(c.destino) + (c.version > 1 ? ' · versión ' + c.version : '') + '</span>', 'Para ' + ir('cliente/' + c.cliente_id, esc(c.cliente)) + ' · ' + insignia('estado_cotizacion', c.estado), botones);",
  "    html += '<div class=\"cifras\">' + cifra('Precio al cliente', dinero(c.precio)) + cifra('Costo con proveedores', dinero(c.costo)) + cifra('Margen', dinero(c.margen) + (c.pct != null ? ' <i>· ' + c.pct + '%</i>' : ''), '', '', 'resalta', c.margen < 0 ? 'rojo' : '') + '</div>';",
  "    html += tarjeta('Servicios', tablaHtml(['Tipo', 'Descripción', 'Proveedor', 'Fecha', '>Cant.', '>Costo unit.', '>Precio unit.', '>Subtotal', ''], filas, 'Agrega el primer servicio abajo.', 'editable') + (editable ? '<div class=\"cuerpo\">' +",
  "      forma('serv-nuevo', 'crearServicio', { cotizacion_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'hotel') + campo('Descripción', 'descripcion', '', 'required placeholder=\"Hotel 5 noches, todo incluido\"', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', '—') +",
  "        campoFecha('Fecha', 'fecha', c.fecha_inicio) + campo('Cantidad', 'cantidad', 1, 'type=\"number\" step=\"any\" min=\"0.01\" required') + campoDinero('Costo unitario', 'costo_unitario', '') + campoDinero('Precio unitario', 'precio_unitario', '') + enviar('+ Agregar servicio', 'sec')) +",
  "      (provs.length ? '' : '<p class=\"menor\" style=\"margin-top:10px\">Da de alta tus proveedores en ' + ir('proveedores', 'Proveedores') + ' para elegirlos aquí.</p>') + '</div>' : ''), 'separa', true);",
  "    html += tarjeta('Datos del viaje', editable ? forma('cot-datos', 'editarCotizacion', { id: id, v: c.actualizado_en }, 3, camposViaje(c) + enviar('Guardar datos', 'sec')) :",
  "      '<dl class=\"datos\"><div><dt>Fechas</dt><dd>' + fecha(c.fecha_inicio) + ' al ' + fecha(c.fecha_fin) + '</dd></div><div><dt>Pasajeros</dt><dd>' + personas(c) + '</dd></div><div><dt>Notas</dt><dd style=\"white-space:pre-line\">' + esc(c.notas || '—') + '</dd></div></dl>');",
  "    return html;",
  "  },",
  "",
  "  imprimir: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var c = verCot(base), a = uno('agencia', 'agencia') || {};",
  "    return '<div class=\"no-imprimir encabezado\" style=\"max-width:780px;margin:0 auto 14px\">' + ir('cotizacion/' + id, '← Volver a la cotización') + '<button type=\"button\" class=\"boton\" data-imprimir>Imprimir o guardar PDF</button></div>' +",
  "      '<article class=\"papel\"><header><div><b>' + esc(a.nombre) + '</b><div class=\"menor\">' + [a.telefono, a.correo].filter(Boolean).map(esc).join(' · ') + '</div></div><div style=\"text-align:right\"><strong>Cotización ' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + '</strong><div class=\"menor\">' + fecha(local(c.creado_en)) + '</div>' + (c.vigencia ? '<div class=\"menor\">Vigente hasta ' + fecha(c.vigencia) + '</div>' : '') + '</div></header>' +",
  "      '<dl><div><dt>Cliente</dt><dd>' + esc(c.cliente) + '</dd></div><div><dt>Destino</dt><dd>' + esc(c.destino) + '</dd></div><div><dt>Fechas</dt><dd>' + (c.fecha_inicio ? fecha(c.fecha_inicio) + (c.fecha_fin ? ' al ' + fecha(c.fecha_fin) : '') : 'Por definir') + '</dd></div><div><dt>Pasajeros</dt><dd>' + personas(c) + '</dd></div></dl>' +",
  "      '<table><thead><tr><th>Servicio</th><th>Fecha</th><th class=\"num\">Cant.</th><th class=\"num\">Importe</th></tr></thead><tbody>' + de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).map(function (s) {",
  "        return '<tr>' + td('<span class=\"menor\">' + ETQ.tipo_servicio[s.tipo] + ' · </span>' + esc(s.descripcion)) + td(fecha(s.fecha), 'nr') + td(s.cantidad, 'num') + td(dinero(s.cantidad * s.precio_unitario), 'num') + '</tr>';",
  "      }).join('') + '</tbody><tfoot><tr><td colspan=\"3\">Total</td><td class=\"num\">' + dinero(c.precio) + ' MXN</td></tr></tfoot></table>' + (c.notas ? '<div class=\"notas\">' + esc(c.notas) + '</div>' : '') +",
  "      '<p class=\"menor\" style=\"margin-top:26px\">Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.</p></article>';",
  "  },",
  "",
  "  expedientes: function () {",
  "    var f = filtros.expedientes || '';",
  "    var l = tabla('expedientes').filter(function (e) { return !f || e.estado === f; }).map(verExp).sort(por('fecha_inicio', true));",
  "    return encabezado('Expedientes', 'Viajes vendidos. Se crean al aceptar una cotización.') + buscador('Folio, cliente o destino', fichas('expedientes', [['', 'Todos'], ['confirmado', 'Confirmados'], ['en_viaje', 'En viaje'], ['terminado', 'Terminados'], ['cancelado', 'Cancelados']])) +",
  "      tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Total', '>Saldo', '>Utilidad'], l.map(function (e) {",
  "        return '<tr data-busca=\"' + esc(plano([e.folio, e.cliente, e.destino].join(' '))) + '\">' + td(ir('expediente/' + e.id, esc(e.folio)), 'nr') + td(esc(e.cliente)) + td(esc(e.destino)) + td(fecha(e.fecha_inicio), 'nr') + td(insignia('estado_expediente', e.estado)) + td(dinero(e.total), 'num') + td('<span class=\"' + (e.saldo > 0 ? 'ambar' : '') + '\">' + dinero(e.saldo) + '</span>', 'num') + td(dinero(e.utilidad), 'num') + '</tr>';",
  "      }), 'No hay expedientes aquí.');",
  "  },",
  "",
  "  expediente: function (id) {",
  "    var base = uno('expedientes', id); if (!base) return noEsta();",
  "    var e = verExp(base), h = hoy(), provs = proveedores(), duena = YO.rol === 'duena';",
  "    var res = de('reservas', 'expediente_id', id).map(verRes).sort(por('fecha_servicio')), van = {};",
  "    de('expediente_pasajeros', 'expediente_id', id).forEach(function (x) { van[x.pasajero_id] = 1; });",
  "    var filas = res.map(function (r) {",
  "      var f = 'res-' + r.id, a = ' form=\"' + f + '\" ', vencida = r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0 && r.estado !== 'cancelada';",
  "      return '<tr class=\"' + (r.estado === 'cancelada' ? 'apagada' : '') + '\">' + td('<div style=\"min-width:160px\">' + esc(r.descripcion) + '<div class=\"menor\">' + ETQ.tipo_servicio[r.tipo] + '</div></div>') + td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\" style=\"min-width:110px\">' + opciones(provs, r.proveedor_id, '—') + '</select>') +",
  "        td('<input' + a + 'name=\"localizador\" aria-label=\"Localizador\" placeholder=\"Clave\" value=\"' + esc(r.localizador) + '\" style=\"min-width:86px\">') + td('<select' + a + 'name=\"estado\" aria-label=\"Estado\" style=\"min-width:104px\">' + opciones(ETQ.estado_reserva, r.estado) + '</select>') +",
  "        td('<input' + a + 'name=\"costo\" aria-label=\"Costo\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + r.costo + '\" style=\"min-width:76px\">') + td('<input' + a + 'name=\"fecha_servicio\" aria-label=\"Fecha del servicio\" type=\"date\" value=\"' + esc(r.fecha_servicio) + '\">') +",
  "        td('<input' + a + 'name=\"fecha_limite_pago\" aria-label=\"Límite de pago\" type=\"date\" class=\"' + (vencida ? 'rojo' : '') + '\" value=\"' + esc(r.fecha_limite_pago) + '\">') + td(r.saldo > 0 ? dinero(r.saldo) : '<span class=\"verde\">Pagado</span>', 'num') + td(formaFila(f, 'editarReserva', r)) + '</tr>';",
  "    });",
  "    var asesor = nombreDe('perfiles', e.asesor_id), pct = e.total > 0 ? Math.min(100, Math.round(e.pagado / e.total * 100)) : 0;",
  "    var html = encabezado(esc(e.folio) + ' <span>· ' + esc(e.destino) + '</span>', ir('cliente/' + e.cliente_id, esc(e.cliente)) + ' · ' + fecha(e.fecha_inicio) + ' al ' + fecha(e.fecha_fin) + ' · ' + insignia('estado_expediente', e.estado) + (e.cotizacion_id ? ' · ' + ir('cotizacion/' + e.cotizacion_id, 'ver cotización') : ''));",
  "    html += '<div class=\"cifras\">' + cifra('Total de la venta', dinero(e.total)) + cifra('Pagado por el cliente', dinero(e.pagado), pct + '% del total<span class=\"barra\" style=\"display:block\"><i style=\"width:' + pct + '%\"></i></span>') + cifra('Saldo del cliente', dinero(e.saldo), '', '', '', e.saldo > 0 ? 'ambar' : '') +",
  "      cifra('Utilidad estimada', dinero(e.utilidad), 'Proveedores: ' + dinero(e.pagadoProv) + ' de ' + dinero(e.costo) + ' pagado') + '</div>';",
  "    html += tarjeta('Reservas con proveedores', tablaHtml(['Servicio', 'Proveedor', 'Localizador', 'Estado', '>Costo', 'Fecha', 'Límite de pago', '>Por pagar', ''], filas, 'Sin reservas.', 'editable') + '<div class=\"cuerpo\"><details' + (pendientes()['res-nueva'] ? ' open' : '') + '><summary>+ Agregar otra reserva</summary>' +",
  "      forma('res-nueva', 'crearReserva', { expediente_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'otro') + campo('Descripción', 'descripcion', '', 'required', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', '—') + campoDinero('Costo', 'costo', '') + campoFecha('Fecha del servicio', 'fecha_servicio') + campoFecha('Límite de pago', 'fecha_limite_pago') + enviar('Agregar reserva', 'sec')) + '</details></div>', 'separa', true);",
  "    var pc = de('pagos_cliente', 'expediente_id', id).sort(por('fecha')), pp = [];",
  "    res.forEach(function (r) { de('pagos_proveedor', 'reserva_id', r.id).forEach(function (p) { pp.push(Object.assign({ detalle: r.descripcion }, p)); }); });",
  "    var pagables = res.filter(function (r) { return r.estado !== 'cancelada' && r.saldo > 0; });",
  "    html += '<div class=\"rejilla r2\">' +",
  "      tarjeta('Pagos del cliente', pagos(pc, 'quitarPagoCliente') + '<div class=\"arriba\">' + forma('pago-cliente', 'crearPagoCliente', { expediente_id: id }, 2,",
  "        campo('Monto', 'monto', e.saldo > 0 ? e.saldo : '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('Folio de transferencia, recibo…') + enviar('Registrar pago'), 'data-tope=\"' + e.saldo + '\"') + '</div>') +",
  "      tarjeta('Pagos a proveedores', pagos(pp.sort(por('fecha')), duena && 'quitarPagoProveedor') + '<div class=\"arriba\">' + (!duena ? '<p class=\"menor\">Solo la dueña registra pagos a proveedores.</p>' : !pagables.length ? '<p class=\"menor\">No queda nada por pagar a proveedores en este viaje.</p>' :",
  "        forma('pago-proveedor', 'crearPagoProveedor', {}, 2, selector('Reserva', 'reserva_id', pagables.map(function (r) { return [r.id, r.descripcion + (r.proveedor ? ' · ' + r.proveedor : '') + ' (por pagar ' + dinero(r.saldo) + ')']; }), '', undefined, 'todo', 'required') +",
  "          campo('Monto', 'monto', '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('') + enviar('Registrar pago a proveedor'))) + '</div>') +",
  "      tarjeta('Pasajeros de este viaje', lista(de('pasajeros', 'cliente_id', e.cliente_id).sort(por('creado_en')).map(function (p) {",
  "        return '<li><div class=\"fila\"><label><input type=\"checkbox\" data-viaja=\"' + esc(p.id) + '\" data-exp=\"' + esc(id) + '\"' + (van[p.id] ? ' checked' : '') + '> ' + esc(p.nombre) + '</label><span class=\"menor\">Pasaporte ' + esc(p.pasaporte_numero || '—') + ' · vence <span class=\"' + (van[p.id] && p.pasaporte_vence && p.pasaporte_vence < hoy(180) ? 'rojo' : '') + '\">' + fecha(p.pasaporte_vence) + '</span></span></div></li>';",
  "      }), 'Sin pasajeros.') + '<p class=\"menor\" style=\"margin-top:10px\">Marca quién viaja. Para dar de alta a alguien más, abre la ' + ir('cliente/' + e.cliente_id, 'ficha del cliente') + '.</p>') +",
  "      tarjeta('Estado y notas', forma('exp-datos', 'editarExpediente', { id: id, v: e.actualizado_en }, 1, selector('Estado', 'estado', ETQ.estado_expediente, e.estado) + area('Notas internas', 'notas', e.notas) + enviar('Guardar', 'sec')) +",
  "        '<dl class=\"datos arriba\"><div><dt>Creado</dt><dd>' + fecha(local(e.creado_en)) + '</dd></div><div><dt>Asesor</dt><dd>' + esc(asesor || '—') + '</dd></div></dl>') + '</div>';",
  "    return html;",
  "  },",
  "",
  "  reservas: function (corte) {",
  "    if (corte) { filtros.reservas = corte; }",
  "    var f = filtros.reservas || '', h = hoy();",
  "    var l = porPagar().filter(function (r) { return f === 'pendiente' ? r.estado === 'pendiente' : r.saldo > 0 && (f !== '7' || (r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7))); }).sort(por('fecha_limite_pago'));",
  "    return encabezado('Reservas', 'Servicios apartados con proveedores · ' + dinero(suma(l, function (r) { return Math.max(0, r.saldo); })) + ' por pagar en esta vista') + buscador('Servicio, proveedor o localizador', fichas('reservas', [['', 'Todas por pagar'], ['7', 'Vencen en 7 días'], ['pendiente', 'Sin confirmar']])) +",
  "      tablaHtml(['Límite de pago', 'Servicio', 'Proveedor', 'Expediente', 'Localizador', 'Estado', '>Costo', '>Por pagar'], l.map(function (r) {",
  "        return '<tr data-busca=\"' + esc(plano([r.descripcion, r.proveedor, r.localizador, r.exp.folio, r.exp.destino].join(' '))) + '\">' + td('<span class=\"' + (r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0 ? 'rojo' : '') + '\">' + fecha(r.fecha_limite_pago) + '</span>', 'nr') + td(esc(r.descripcion) + '<div class=\"menor\">' + ETQ.tipo_servicio[r.tipo] + ' · ' + fecha(r.fecha_servicio) + '</div>') + td(esc(r.proveedor || '—')) +",
  "          td(ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + '<div class=\"menor\">' + esc(r.exp.destino) + '</div>') + td(esc(r.localizador || '—')) + td(insignia('estado_reserva', r.estado)) + td(dinero(r.costo), 'num') + td(dinero(r.saldo), 'num') + '</tr>';",
  "      }), 'Nada pendiente.');",
  "  },",
  "",
  "  pagos: function () {",
  "    var p = filtros.pagos || (filtros.pagos = { desde: hoy().slice(0, 8) + '01', hasta: hoy() });",
  "    var dentro = function (x) { return x.fecha >= p.desde && x.fecha <= p.hasta; };",
  "    var entra = tabla('pagos_cliente').filter(dentro).sort(por('fecha', true)), sale = tabla('pagos_proveedor').filter(dentro).sort(por('fecha', true)), cobrar = porCobrar();",
  "    return encabezado('Pagos', 'Dinero que entra de clientes y sale a proveedores') +",
  "      '<div class=\"filtros\"><label>Desde <input type=\"date\" class=\"suelto\" data-periodo=\"desde\" value=\"' + esc(p.desde) + '\"></label><label>Hasta <input type=\"date\" class=\"suelto\" data-periodo=\"hasta\" value=\"' + esc(p.hasta) + '\"></label></div>' +",
  "      '<div class=\"cifras\">' + cifra('Entró de clientes', dinero(suma(entra, function (x) { return x.monto; })), '', '', '', 'verde') + cifra('Salió a proveedores', dinero(suma(sale, function (x) { return x.monto; }))) + cifra('Por cobrar (todos los viajes)', dinero(suma(cobrar, function (e) { return e.saldo; })), '', '', '', 'ambar') + '</div>' +",
  "      tarjeta('Saldos por cobrar', tablaHtml(['Expediente', 'Cliente', 'Salida', '>Total', '>Pagado', '>Saldo'], cobrar.map(function (e) {",
  "        return '<tr>' + td(ir('expediente/' + e.id, esc(e.folio)) + ' ' + esc(e.destino)) + td(esc(e.cliente)) + td(fecha(e.fecha_inicio), 'nr') + td(dinero(e.total), 'num') + td(dinero(e.pagado), 'num') + td('<span class=\"ambar\">' + dinero(e.saldo) + '</span>', 'num') + '</tr>';",
  "      }), 'Nadie debe nada.'), 'separa', true) + '<div class=\"rejilla r2\">' +",
  "      tarjeta('Pagos de clientes', tablaHtml(['Fecha', 'Cliente', 'Método', '>Monto'], entra.map(function (x) {",
  "        var e = uno('expedientes', x.expediente_id) || {};",
  "        return '<tr>' + td(fecha(x.fecha), 'nr') + td(esc(nombreDe('clientes', e.cliente_id)) + '<div class=\"menor\">' + ir('expediente/' + x.expediente_id, esc(e.folio)) + ' ' + esc(x.referencia) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num verde') + '</tr>';",
  "      }), 'Sin pagos en el periodo.'), '', true) +",
  "      tarjeta('Pagos a proveedores', tablaHtml(['Fecha', 'Proveedor', 'Método', '>Monto'], sale.map(function (x) {",
  "        var r = uno('reservas', x.reserva_id) || {}, e = uno('expedientes', r.expediente_id) || {};",
  "        return '<tr>' + td(fecha(x.fecha), 'nr') + td(esc(nombreDe('proveedores', r.proveedor_id) || '—') + '<div class=\"menor\">' + esc(r.descripcion) + ' · ' + ir('expediente/' + e.id, esc(e.folio)) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num') + '</tr>';",
  "      }), 'Sin pagos en el periodo.'), '', true) + '</div>';",
  "  },",
  "",
  "  proveedores: function () {",
  "    var filas = tabla('proveedores').slice().sort(por('nombre')).map(function (p) {",
  "      var f = 'prov-' + p.id, a = ' form=\"' + f + '\" ';",
  "      return '<tr>' + td('<input' + a + 'name=\"nombre\" aria-label=\"Nombre\" required value=\"' + esc(p.nombre) + '\" style=\"min-width:170px\">') + td('<select' + a + 'name=\"tipo\" aria-label=\"Tipo\" style=\"min-width:104px\">' + opciones(ETQ.tipo_proveedor, p.tipo) + '</select>') + td('<input' + a + 'name=\"contacto\" aria-label=\"Contacto\" value=\"' + esc(p.contacto) + '\" style=\"min-width:110px\">') +",
  "        td('<input' + a + 'name=\"telefono\" aria-label=\"Teléfono\" value=\"' + esc(p.telefono) + '\" style=\"min-width:112px\">') + td('<input' + a + 'name=\"correo\" aria-label=\"Correo\" type=\"email\" value=\"' + esc(p.correo) + '\" style=\"min-width:150px\">') + td(formaFila(f, 'editarProveedor', p)) + '</tr>';",
  "    });",
  "    return encabezado('Proveedores', 'Aerolíneas, hoteles, operadores y demás con quienes compras') +",
  "      tarjeta('Nuevo proveedor', forma('prov-nuevo', 'crearProveedor', {}, 5, campo('Nombre', 'nombre', '', 'required') + selector('Tipo', 'tipo', ETQ.tipo_proveedor, 'hotel') + campo('Contacto', 'contacto') + campo('Teléfono', 'telefono', '', 'type=\"tel\"') + campo('Correo', 'correo', '', 'type=\"email\"') + enviar('+ Agregar proveedor', 'sec')), 'separa') +",
  "      tablaHtml(['Nombre', 'Tipo', 'Contacto', 'Teléfono', 'Correo', ''], filas, 'Todavía no hay proveedores.', 'editable');",
  "  },",
  "",
  "  cuenta: function () {",
  "    var a = uno('agencia', 'agencia') || {}, duena = YO.rol === 'duena';",
  "    var html = encabezado('Cuenta y agencia', '', INFO.hoja && !window.DEMOSTRACION ? '<a class=\"boton sec\" target=\"_blank\" rel=\"noopener\" href=\"' + esc(INFO.hoja) + '\">Abrir la hoja de cálculo</a>' : '') + '<div class=\"rejilla r2\">';",
  "    html += tarjeta('Mis datos', forma('mi-nombre', 'editarMiNombre', {}, 1, campo('Nombre', 'nombre', YO.nombre, 'required') + enviar('Guardar', 'sec')) + '<div class=\"arriba\">' + (INFO.propietario ? '<p class=\"menor\">Entras con tu cuenta de Google porque tú publicaste el sistema. No necesitas contraseña.</p>' :",
  "      forma('mi-clave', 'cambiarMiClave', {}, 2, campo('Nueva contraseña', 'clave', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + campo('Repítela', 'repetir', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + enviar('Cambiar contraseña', 'sec'))) + '</div>');",
  "    html += tarjeta('Datos de la agencia', duena ? forma('agencia', 'editarAgencia', { v: a.actualizado_en }, 1, campo('Nombre', 'nombre', a.nombre, 'required') + campo('Teléfono', 'telefono', a.telefono, 'type=\"tel\"') + campo('Correo', 'correo', a.correo, 'type=\"email\"') + enviar('Guardar', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Aparecen en la cotización que ve el cliente.</p>' : '<p>' + esc(a.nombre) + '</p>') + '</div>';",
  "    html += '<div style=\"height:16px\"></div>' + tarjeta('Usuarios', tablaHtml(duena ? ['Nombre', 'Correo', 'Rol', 'Acceso', ''] : ['Nombre', 'Correo', 'Rol', 'Acceso'], tabla('perfiles').slice().sort(por('nombre')).map(function (u) {",
  "      if (!duena || u.id === YO.id) return '<tr>' + td(esc(u.nombre)) + td(esc(u.correo)) + td(ETQ.rol[u.rol]) + td(u.activo ? 'Activo' : 'Sin acceso') + (duena ? td('') : '') + '</tr>';",
  "      return '<tr>' + td(esc(u.nombre)) + td(esc(u.correo)) + td(ETQ.rol[u.rol]) + td(u.activo ? 'Activo' : '<span class=\"rojo\">Sin acceso</span>') + td(",
  "        boton(u.rol === 'duena' ? 'Hacer asesor' : 'Hacer dueña', 'editarUsuario', { id: u.id, rol: u.rol === 'duena' ? 'asesor' : 'duena', activo: u.activo }, 'liga', u.rol === 'duena' ? '' : 'data-confirma=\"Como dueña podrá registrar pagos a proveedores y administrar usuarios. ¿Continuar?\"') +",
  "        boton('Nueva contraseña', 'claveNueva', { id: u.id }, 'liga', 'data-confirma=\"La contraseña actual de ' + esc(u.nombre) + ' dejará de servir. ¿Continuar?\"') +",
  "        boton(u.activo ? 'Quitar acceso' : 'Dar acceso', 'editarUsuario', { id: u.id, rol: u.rol, activo: !u.activo }, 'liga tenue'), 'nr') + '</tr>';",
  "    })) + (duena ? '<div class=\"cuerpo\">' + forma('usuario-nuevo', 'crearUsuario', {}, 3, campo('Nombre', 'nombre', '', 'required') + campo('Correo', 'correo', '', 'type=\"email\" required') + selector('Rol', 'rol', ETQ.rol, 'asesor') + enviar('+ Agregar usuario', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Te mostraremos una contraseña temporal para que se la des.</p></div>' : ''), '', true);",
  "    if (duena && INFO.ejemplo) html += '<div style=\"height:16px\"></div>' + tarjeta('Datos de ejemplo', '<p style=\"margin-bottom:12px\">Cuando quieras empezar con tu información real, quita los clientes, viajes y pagos de ejemplo. Lo que hayas capturado con clientes tuyos se conserva.</p>' +",
  "      forma('borrar-ejemplo', 'borrarEjemplo', {}, 2, campo('Escribe BORRAR para confirmar', 'confirmacion', '', 'required autocomplete=\"off\"') + '<div class=\"todo\"><button class=\"boton peligro\">Quitar datos de ejemplo</button></div>'));",
  "    return html;",
  "  }",
  "};",
  "",
  "function bienvenida() {",
  "  return '<section class=\"tarjeta separa\"><div class=\"cuerpo\"><h2 style=\"font-size:16px;margin-bottom:6px\">Tu sistema está listo y vacío</h2><p style=\"margin-bottom:14px\">Registra tu primer cliente, o carga datos de ejemplo para conocer cada pantalla. Los puedes quitar después.</p><div class=\"acciones\">' + ir('cliente-nuevo', '+ Primer cliente', 'boton') +",
  "    (YO.rol === 'duena' ? boton('Cargar datos de ejemplo', 'cargarEjemplo', {}) + ir('cuenta', 'Poner el nombre de mi agencia', 'boton sec') : '') + '</div></div></section>';",
  "}",
  "function noEsta() { return encabezado('No se encontró') + '<p>Puede que alguien lo haya quitado. ' + ir('tablero', 'Volver al tablero') + '</p>'; }",
  "function personas(c) { return plural(c.adultos, 'adulto', 'adultos') + (c.menores ? ', ' + plural(c.menores, 'menor', 'menores') : ''); }",
  "function camposViaje(c) {",
  "  return campo('Destino', 'destino', c.destino, 'required') + campoFecha('Salida', 'fecha_inicio', c.fecha_inicio) + campoFecha('Regreso', 'fecha_fin', c.fecha_fin) + campo('Adultos', 'adultos', c.adultos, 'type=\"number\" min=\"0\" step=\"1\" required') +",
  "    campo('Menores', 'menores', c.menores, 'type=\"number\" min=\"0\" step=\"1\" required') + campoFecha('Vigencia', 'vigencia', c.vigencia) + area('Notas para el cliente', 'notas', c.notas);",
  "}",
  "function camposPago(pista) { return campoFecha('Fecha', 'fecha', hoy()) + selector('Método', 'metodo', ETQ.metodo_pago, 'transferencia') + campo('Referencia', 'referencia', '', 'placeholder=\"' + pista + '\"'); }",
  "function formaCliente(c, accion, texto, mas) {",
  "  var canales = CANALES.concat(c.canal_origen && CANALES.indexOf(c.canal_origen) < 0 ? [c.canal_origen] : []).map(function (x) { return [x, x]; });",
  "  return forma('cliente-datos', accion, c.id ? { id: c.id, v: c.actualizado_en } : {}, 2, campo('Nombre', 'nombre', c.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', c.telefono, 'type=\"tel\"') + campo('Correo', 'correo', c.correo, 'type=\"email\"') +",
  "    campoFecha('Nacimiento', 'fecha_nacimiento', c.fecha_nacimiento) + selector('Llegó por', 'canal_origen', canales, c.canal_origen, '—') + area('Notas', 'notas', c.notas) + enviar(texto), mas);",
  "}",
  "function formaFila(id, accion, d) { return '<form id=\"' + id + '\" data-accion=\"' + accion + '\" data-fijo=\"' + esc(JSON.stringify({ id: d.id, v: d.actualizado_en })) + '\" style=\"display:inline\"><button class=\"liga guardar\">Guardar</button></form>'; }",
  "function pagos(l, quitar) {",
  "  return lista(l.map(function (p) {",
  "    return '<li><div class=\"fila\"><div><b>' + dinero(p.monto) + '</b><div class=\"menor\">' + [fecha(p.fecha), ETQ.metodo_pago[p.metodo], p.referencia, p.detalle].filter(Boolean).map(esc).join(' · ') + '</div></div>' +",
  "      (quitar ? boton('Quitar', quitar, { id: p.id }, 'liga tenue', 'data-confirma=\"¿Quitar este pago de ' + dinero(p.monto) + '?\"') : '<span></span>') + '</div></li>';",
  "  }), 'Sin pagos registrados.');",
  "}",
  "function fichas(pantalla, pares) {",
  "  return pares.map(function (p) { return '<button type=\"button\" class=\"ficha\" data-filtro=\"' + pantalla + '\" data-valor=\"' + p[0] + '\" aria-pressed=\"' + ((filtros[pantalla] || '') === p[0]) + '\">' + p[1] + '</button>'; }).join('');",
  "}",
  "function buscador(pista, antes) { return '<div class=\"filtros\">' + (antes || '') + '<input type=\"search\" class=\"suelto\" id=\"buscar\" aria-label=\"Buscar\" placeholder=\"' + pista + '\" style=\"flex:1;min-width:200px;max-width:320px\"></div>'; }",
  "",
  "// ===== Dibujo y navegación =====",
  "var ruta = 'tablero', sucias = {};",
  "/** Lo escrito en formularios que todavía no se guarda. Así guardar una fila no borra lo que ibas escribiendo en otra. */",
  "function pendientes() { return sucias; }",
  "",
  "function pantallaEntrada(aviso) {",
  "  YO = null; DB = {}; sucias = {};",
  "  $('#app').innerHTML = '<main class=\"entrada\"><section class=\"tarjeta\"><div class=\"cuerpo\"><h1>Agencia de viajes</h1><p class=\"menor\">Entra con el correo y la contraseña que te dio la dueña.</p><form id=\"entrar\">' + (aviso ? '<p class=\"error\">' + esc(aviso) + '</p>' : '') +",
  "    campo('Correo', 'correo', '', 'type=\"email\" required autocomplete=\"username\"') + campo('Contraseña', 'clave', '', 'type=\"password\" required autocomplete=\"current-password\"') + '<button class=\"boton\">Entrar</button></form></div></section></main>';",
  "}",
  "",
  "function dibujar(olvidar) {",
  "  if (olvidar) delete sucias[olvidar];",
  "  var partes = ruta.split('/'), nombre = PANTALLAS[partes[0]] ? partes[0] : 'tablero', agencia = uno('agencia', 'agencia') || {};",
  "  var activo = { cliente: 'clientes', 'cliente-nuevo': 'clientes', cotizacion: 'cotizaciones', 'cotizacion-nueva': 'cotizaciones', imprimir: 'cotizaciones', expediente: 'expedientes' }[nombre] || nombre;",
  "  var menuAntes = $('.menu'), corrido = menuAntes ? menuAntes.scrollLeft : 0;",
  "  $('#app').innerHTML = '<div class=\"marco\"><aside class=\"lado\"><div class=\"marca\"><small>Agencia</small><b>' + esc(agencia.nombre) + '</b></div><nav class=\"menu\" aria-label=\"Secciones\">' +",
  "    MENU.map(function (m) { return '<a href=\"#' + m[0] + '\" data-ir=\"' + m[0] + '\"' + (activo === m[0] ? ' aria-current=\"page\"' : '') + '>' + icono(m[2]) + m[1] + '</a>'; }).join('') + '</nav><div class=\"yo\"><b>' + esc(YO.nombre) + '</b><small>' + ETQ.rol[YO.rol] + '</small>' + ir('cuenta', 'Cuenta') +",
  "    (token ? ' · <button type=\"button\" class=\"liga\" data-salir>Salir</button>' : '') + '</div></aside><main class=\"contenido\">' + (INFO.ejemplo ? '<div class=\"aviso no-imprimir\">Estás viendo datos de ejemplo.' + (YO.rol === 'duena' ? ' Puedes quitarlos en ' + ir('cuenta', 'Cuenta') + '.' : '') + '</div>' : '') + PANTALLAS[nombre](partes[1]) + '</main></div>';",
  "  $('.menu').scrollLeft = corrido;",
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
  "  sucias = {}; ruta = a || 'tablero';",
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
  "function ventana(html) {",
  "  var v = $('#ventana');",
  "  v.innerHTML = '<form method=\"dialog\">' + html + '</form>';",
  "  v.returnValue = '';",
  "  v.showModal();",
  "  return new Promise(function (r) { v.onclose = function () { r(v.returnValue === 'si'); }; });",
  "}",
  "function confirmar(texto) { return ventana('<p>' + esc(texto) + '</p><div class=\"acciones\"><button class=\"boton sec\" value=\"no\">Cancelar</button><button class=\"boton\" value=\"si\">Continuar</button></div>'); }",
  "",
  "function despues(accion, r, destino) {",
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
  "  var t = ev.target.closest('[data-ir],[data-boton],[data-filtro],[data-salir],[data-imprimir]'); if (!t) return;",
  "  if (t.dataset.ir) {",
  "    ev.preventDefault();",
  "    if (t.dataset.ir === 'reservas') filtros.reservas = '';",
  "    navegar(t.dataset.ir);",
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
  "    else $('#app').innerHTML = '<main class=\"entrada\"><section class=\"tarjeta\"><div class=\"cuerpo\"><h1>Todavía no se puede abrir</h1><p>' + esc(r.error) + '</p></div></section></main>';",
  "  }, function (e) {",
  "    $('#app').innerHTML = '<main class=\"entrada\"><section class=\"tarjeta\"><div class=\"cuerpo\"><h1>No se pudo abrir</h1><p>Revisa tu internet y actualiza la página.</p><p class=\"menor\">' + esc(e && e.message) + '</p></div></section></main>';",
  "  });",
  "}",
  "historia.empezar(function (inicio) { if (inicio) ruta = inicio; arrancar(); });",
  "})();",
  "</script>",
  "</body>",
  "</html>"
].join('\n');
