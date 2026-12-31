/**
 * Sistema para agencia de viajes: Google Apps Script + Google Sheets.
 *
 * - La base de datos es una hoja de cálculo privada que el sistema crea solo la primera vez.
 * - La app web se publica con "Ejecutar como: yo". Nadie más necesita acceso a la hoja.
 * - Desde el navegador solo se pueden llamar doGet y api. Todo lo demás termina en "_",
 *   y Apps Script no expone esas funciones.
 */

var ZONA_ = 'America/Mexico_City';
var AGENCIA_ = 'AMMA Travel'; // el nombre que lleva desde el principio; se cambia en Configuración
var NOMBRE_BASE_ = AGENCIA_ + ' - Base de datos';
var SESION_SEG_ = 21600; // 6 horas, el máximo de CacheService
var VUELTAS_CLAVE_ = 400;

// Tipos de columna: t = texto (también fechas AAAA-MM-DD), n = número, b = sí/no
var COMUN_ = { creado_en: 't', actualizado_en: 't' };
// Al agregar columnas a TABLAS_ hay que subir este número: las hojas ya creadas las reciben en la siguiente visita.
var ESQUEMA_ = '6';
var TABLAS_ = {
  agencia: { id: 't', nombre: 't', telefono: 't', correo: 't', logo: 't', logo_solo: 't', color: 't', acento: 't' },
  perfiles: { id: 't', nombre: 't', correo: 't', rol: 't', activo: 'b' },
  clientes: { id: 't', nombre: 't', telefono: 't', correo: 't', fecha_nacimiento: 't', canal_origen: 't', asesor_id: 't', notas: 't' },
  pasajeros: { id: 't', cliente_id: 't', nombre: 't', fecha_nacimiento: 't', pasaporte_numero: 't', pasaporte_vence: 't' },
  proveedores: { id: 't', nombre: 't', tipo: 't', contacto: 't', telefono: 't', correo: 't' },
  cotizaciones: { id: 't', folio: 't', cliente_id: 't', asesor_id: 't', destino: 't', fecha_inicio: 't', fecha_fin: 't', adultos: 'n', menores: 'n', estado: 't', version: 'n', cotizacion_origen_id: 't', vigencia: 't', notas: 't', plan_id: 't' },
  cotizacion_servicios: { id: 't', cotizacion_id: 't', tipo: 't', descripcion: 't', proveedor_id: 't', fecha: 't', cantidad: 'n', costo_unitario: 'n', precio_unitario: 'n', orden: 'n' },
  planes: { id: 't', nombre: 't', destinos: 't', noches: 'n', cobro: 't', precio: 'n', precio_menor: 'n', personas: 'n', vigencia: 't', no_incluye: 't', notas: 't', archivado: 'b' },
  plan_servicios: { id: 't', plan_id: 't', tipo: 't', descripcion: 't', proveedor_id: 't', dia: 'n', costo: 'n', por: 't', orden: 'n' },
  expedientes: { id: 't', folio: 't', cotizacion_id: 't', cliente_id: 't', asesor_id: 't', destino: 't', fecha_inicio: 't', fecha_fin: 't', estado: 't', total: 'n', notas: 't', documentos: 't', recomendaciones: 't' },
  expediente_pasajeros: { id: 't', expediente_id: 't', pasajero_id: 't' },
  itinerario: { id: 't', expediente_id: 't', reserva_id: 't', pasajero_id: 't', tipo: 't', titulo: 't', numero: 't', fecha: 't', hora: 't', fecha_fin: 't', hora_fin: 't', desde: 't', hasta: 't', direccion: 't', telefono: 't', indicaciones: 't' },
  reservas: { id: 't', expediente_id: 't', tipo: 't', descripcion: 't', proveedor_id: 't', localizador: 't', estado: 't', costo: 'n', fecha_servicio: 't', fecha_limite_pago: 't', precio: 'n', comision: 'n', comision_fecha: 't' },
  recordatorios: { id: 't', clave: 't', tipo: 't', cliente_id: 't', estado: 't', hecho_por: 't' },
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
  rol: ['duena', 'asesor'],
  cobro_plan: ['persona', 'grupo'],
  tipo_recordatorio: ['cobro', 'cotizacion', 'viaje', 'pasaporte', 'regreso', 'cumple'],
  estado_recordatorio: ['enviado', 'omitido']
};

// ===== Entradas públicas =====

var FAVICON_ = 'https://raw.githubusercontent.com/gioxsiiw/agencia.viajes/4e9ac071931e14bad536373d8cfc8dea3996aee0/apps-script/icono/favicon.png';

function doGet() {
  var marca = marcaPublica_();
  // La marca viaja dentro de la página para que abra ya con los colores de la agencia, también en la pantalla de entrada.
  var html = ponerDato_(INTERFAZ_, '/*marca*/null', marca);
  var nombre = marca && marca.nombre !== 'Mi agencia' ? marca.nombre : AGENCIA_;
  var pagina = HtmlService.createHtmlOutput(html)
    .setTitle(nombre)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  // Google solo acepta el ícono de la pestaña como dirección pública de una imagen. Si un día no responde, el sistema abre igual.
  try { pagina.setFaviconUrl(FAVICON_); } catch (x) {}
  return pagina;
}

function ponerDato_(html, donde, dato) {
  return html.replace(donde, function () { return JSON.stringify(dato).replace(/[<\u2028\u2029]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }); });
}

/** Lo que cualquiera puede ver sin entrar: nombre, logo y colores. Nada más de la agencia. */
function marcaPublica_() {
  try {
    if (!propiedades_().getProperty('BASE_ID')) return null;
    var cache = CacheService.getScriptCache(), guardada = cache.get('marca');
    if (guardada) return JSON.parse(guardada);
    CTX_ = nuevoContexto_();
    var a = buscar_('agencia', 'agencia'), m = a && { nombre: a.nombre, logo: a.logo, logo_solo: a.logo_solo, color: a.color, acento: a.acento };
    if (m) cache.put('marca', JSON.stringify(m), SESION_SEG_);
    return m;
  } catch (e) { return null; } // sin marca el sistema abre igual, con el diseño original
}

/** Única puerta de datos. Recibe {token, accion, datos} y devuelve texto JSON. */
function api(peticion) {
  try {
    CTX_ = nuevoContexto_();
    peticion = peticion || {};
    var nombre = String(peticion.accion || '');
    var datos = peticion.datos || {};
    if (nombre === 'inicio' || nombre === 'entrar') prepararBase_();
    actualizarBase_();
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
    return JSON.stringify({ ok: true, resultado: resultado, cambios: cambiosVisibles_() });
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
    insertar_('agencia', [{ id: 'agencia', nombre: AGENCIA_, correo: correo }]);
    insertar_('perfiles', [{ nombre: correo.split('@')[0], correo: correo, rol: 'duena', activo: true }]);
    SpreadsheetApp.flush();
    propiedades_().setProperty('ESQUEMA', ESQUEMA_);
    propiedades_().setProperty('SECRETO', Utilities.getUuid() + Utilities.getUuid());
    // Al final: si algo falla antes, la siguiente visita vuelve a intentarlo completo.
    propiedades_().setProperty('BASE_ID', libro.getId());
  });
}

/** Una versión nueva del sistema puede traer hojas o columnas nuevas: se agregan al final, sin tocar lo que ya hay. */
function actualizarBase_() {
  var p = propiedades_();
  if (!p.getProperty('BASE_ID') || p.getProperty('ESQUEMA') === ESQUEMA_) return;
  conCandado_(function () {
    if (p.getProperty('ESQUEMA') === ESQUEMA_) return;
    Object.keys(TABLAS_).forEach(function (t) {
      if (!libro_().getSheetByName(t)) { crearHoja_(libro_(), t); return; }
      var hoja = hoja_(t), titulos = hoja.getDataRange().getValues()[0].map(String);
      var faltan = Object.keys(TABLAS_[t]).filter(function (c) { return titulos.indexOf(c) < 0; });
      if (!faltan.length) return;
      var desde = titulos.length + 1, sobran = hoja.getMaxColumns() - titulos.length;
      if (sobran < faltan.length) hoja.insertColumnsAfter(hoja.getMaxColumns(), faltan.length - sobran);
      faltan.forEach(function (c, i) { if (TABLAS_[t][c] === 't') hoja.getRange(1, desde + i, hoja.getMaxRows(), 1).setNumberFormat('@'); });
      hoja.getRange(1, desde, 1, faltan.length).setValues([faltan]).setFontWeight('bold').setBackground('#d7f1ec');
    });
    // Las primeras versiones ponían un nombre provisional. Si nadie lo cambió, ahora lleva el de la agencia.
    if ((buscar_('agencia', 'agencia') || {}).nombre === 'Mi agencia') { editar_('agencia', 'agencia', { nombre: AGENCIA_ }); CacheService.getScriptCache().remove('marca'); }
    SpreadsheetApp.flush();
    p.setProperty('ESQUEMA', ESQUEMA_);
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

/** Lo que solo ve la dueña. El servidor no lo manda a nadie más: esconderlo en la pantalla no bastaría. */
var RESERVADO_ = { cotizacion_servicios: ['costo_unitario'], reservas: ['costo', 'comision', 'comision_fecha'], plan_servicios: ['costo'], pagos_proveedor: true };
function esDuena_() { return CTX_.perfil.rol === 'duena'; }
function visibles_(tabla, filas) {
  var fuera = RESERVADO_[tabla];
  if (!fuera || esDuena_()) return filas;
  if (fuera === true) return [];
  return filas.map(function (f) { var o = {}; Object.keys(f).forEach(function (c) { if (fuera.indexOf(c) < 0) o[c] = f[c]; }); return o; });
}
function cambiosVisibles_() {
  var r = {};
  Object.keys(CTX_.cambios).forEach(function (t) { r[t] = { poner: visibles_(t, CTX_.cambios[t].poner), quitar: CTX_.cambios[t].quitar }; });
  return r;
}
/** El costo que escribe la dueña. De otra persona se ignora lo que mande y se conserva el que había. */
function costo_(d, campo, actual) { return esDuena_() ? numero_(d, campo, 'el costo', 0) : actual || 0; }

function paqueteInicial_() {
  var datos = {};
  Object.keys(TABLAS_).forEach(function (t) { datos[t] = visibles_(t, todas_(t)); });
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

function hora_(d, campo, nombre) {
  var s = texto_(d, campo, nombre);
  if (s && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) falla_('Revisa la hora: ' + nombre + '.');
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

function color_(d, campo) {
  var s = String(d[campo] || '').toLowerCase();
  if (s && !/^#[0-9a-f]{6}$/.test(s)) falla_('Revisa el color elegido.');
  return s || null;
}

function proveedor_(d) { return d.proveedor_id ? buscar_('proveedores', String(d.proveedor_id), 'el proveedor').id : null; }
function redondear_(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
function hoy_(mas) { return Utilities.formatDate(new Date(Date.now() + (mas || 0) * 864e5), ZONA_, 'yyyy-MM-dd'); }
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

function datosServicio_(d, antes) {
  return {
    tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), descripcion: texto_(d, 'descripcion', 'la descripción', true), proveedor_id: proveedor_(d),
    fecha: fecha_(d, 'fecha', 'fecha del servicio'), cantidad: numero_(d, 'cantidad', 'la cantidad', 0.01),
    costo_unitario: costo_(d, 'costo_unitario', antes && antes.costo_unitario), precio_unitario: numero_(d, 'precio_unitario', 'el precio', 0)
  };
}

function datosPago_(d) {
  return {
    monto: numero_(d, 'monto', 'el monto', 0.01), fecha: fecha_(d, 'fecha', 'fecha del pago') || hoy_(),
    metodo: opcion_(d, 'metodo', 'metodo_pago', 'transferencia'), referencia: texto_(d, 'referencia', 'la referencia'), registrado_por: CTX_.perfil.id
  };
}

function datosParte_(d, expediente) {
  var r = {
    tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), titulo: texto_(d, 'titulo', 'el nombre', true), numero: texto_(d, 'numero', 'el número', false, 60),
    fecha: fecha_(d, 'fecha', 'fecha'), hora: hora_(d, 'hora', 'inicio'), fecha_fin: fecha_(d, 'fecha_fin', 'fecha final'), hora_fin: hora_(d, 'hora_fin', 'final'),
    desde: texto_(d, 'desde', 'el origen'), hasta: texto_(d, 'hasta', 'el destino'), direccion: texto_(d, 'direccion', 'la dirección', false, 500), telefono: texto_(d, 'telefono', 'el teléfono', false, 60),
    indicaciones: texto_(d, 'indicaciones', 'las indicaciones', false, 2000), reserva_id: null, pasajero_id: null
  };
  if (r.fecha && r.fecha_fin && r.fecha_fin < r.fecha) falla_('La fecha final no puede ser antes de la inicial.');
  if (d.reserva_id) {
    if (buscar_('reservas', d.reserva_id, 'la reserva').expediente_id !== expediente) falla_('Esa reserva es de otro viaje.');
    r.reserva_id = d.reserva_id;
  }
  if (d.pasajero_id) {
    if (!donde_('expediente_pasajeros', 'expediente_id', expediente).some(function (x) { return x.pasajero_id === d.pasajero_id; })) falla_('Esa persona no viaja en este expediente.');
    r.pasajero_id = d.pasajero_id;
  }
  return r;
}

/** Convierte una reserva en partes del itinerario. Un viaje redondo da dos: la ida y el regreso. */
function partesDeReserva_(r, e) {
  var base = { expediente_id: e.id, reserva_id: r.id, tipo: r.tipo, titulo: r.descripcion, fecha: r.fecha_servicio }, prov = r.proveedor_id && buscar_('proveedores', r.proveedor_id);
  var con = function (mas) { var o = {}; [base, mas].forEach(function (x) { Object.keys(x).forEach(function (k) { o[k] = x[k]; }); }); return o; };
  if (r.tipo === 'hotel') {
    var n = /(\d+)\s*noches?/i.exec(r.descripcion), sale = e.fecha_fin;
    if (n && r.fecha_servicio) sale = new Date(Date.parse(r.fecha_servicio + 'T00:00:00Z') + Math.min(+n[1], 365) * 864e5).toISOString().slice(0, 10);
    return [con({ fecha_fin: sale && r.fecha_servicio && sale < r.fecha_servicio ? null : sale })];
  }
  if (r.tipo !== 'vuelo' && r.tipo !== 'traslado') return [base];
  var tramos = [], busca = /\b([A-Z]{3})\s*[-–—\/]\s*([A-Z]{3})\b/g, m, redondo = /redondo|regreso|ida y vuelta/i.test(r.descripcion);
  while ((m = busca.exec(r.descripcion))) tramos.push([m[1], m[2]]);
  if (tramos.length === 1 && redondo) tramos.push([tramos[0][1], tramos[0][0]]);
  var ida = tramos[0] || [], vuelta = tramos[1] || [];
  // Los vuelos ya dicen quién vuela; en lo demás se conserva lo que escribió la agencia.
  var nombre = r.tipo === 'vuelo' && prov ? prov.nombre : r.descripcion;
  if (!redondo && tramos.length < 2) return [con({ titulo: nombre, desde: ida[0], hasta: ida[1] })];
  return [con({ titulo: r.tipo === 'vuelo' ? nombre : 'Traslado de ida', desde: ida[0], hasta: ida[1], indicaciones: r.tipo === 'vuelo' ? null : r.descripcion }),
    con({ titulo: r.tipo === 'vuelo' ? nombre : 'Traslado de regreso', desde: vuelta[0], hasta: vuelta[1], indicaciones: r.tipo === 'vuelo' ? null : r.descripcion, fecha: e.fecha_fin })];
}

function datosPlan_(d) {
  var r = {
    nombre: texto_(d, 'nombre', 'el nombre del plan', true), destinos: texto_(d, 'destinos', 'los destinos', true, 1000), noches: numero_(d, 'noches', 'las noches', 0, true), cobro: opcion_(d, 'cobro', 'cobro_plan', 'persona'),
    precio: numero_(d, 'precio', 'el precio', 0.01), precio_menor: d.precio_menor ? numero_(d, 'precio_menor', 'el precio por menor', 0) : 0, personas: numero_(d, 'personas', 'las personas', 1, true),
    vigencia: fecha_(d, 'vigencia', 'vigencia'), no_incluye: texto_(d, 'no_incluye', 'lo que no incluye', false, 2000), notas: texto_(d, 'notas', 'las condiciones', false, 3000)
  };
  if (r.noches > 365) falla_('Revisa las noches: el máximo es 365.');
  if (destinosPlan_(r).length > 300) falla_('Son demasiados destinos.');
  if (d.id && donde_('plan_servicios', 'plan_id', d.id).some(function (s) { return s.dia > r.noches + 1; })) falla_('Hay servicios en días que ya no caben en ' + r.noches + ' noches. Cámbialos de día primero.');
  return r;
}
function datosServicioPlan_(d, p) {
  var r = { tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), descripcion: texto_(d, 'descripcion', 'la descripción', true), proveedor_id: proveedor_(d), dia: numero_(d, 'dia', 'el día', 1, true), costo: numero_(d, 'costo', 'el costo', 0), por: opcion_(d, 'por', 'cobro_plan', 'persona') };
  if (r.dia > p.noches + 1) falla_('El plan dura ' + (p.noches + 1) + (p.noches ? ' días.' : ' día.') + ' Revisa el día del servicio.');
  return r;
}
/** Los destinos se escriben uno por renglón y se leen juntos: "Cancún, Tulum y Bacalar". */
function destinosPlan_(p) {
  var l = String(p.destinos || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
  return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';
}
function notasPlan_(p) { return [p.no_incluye && 'No incluye:\n' + p.no_incluye, p.notas].filter(Boolean).join('\n\n'); }
function masDias_(f, n) { return new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
function diasEntre_(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
/** Reparte el precio fijo entre los servicios según su costo. En centavos, para que la suma dé exacta. */
function repartir_(total, costos) {
  var base = costos.reduce(function (s, x) { return s + x; }, 0), pesos = base ? costos : costos.map(function () { return 1; }), suma = base || costos.length, quedan = Math.round(total * 100), mayor = 0;
  var r = pesos.map(function (x, i) { var c = Math.floor(total * 100 * x / suma); quedan -= c; if (x > pesos[mayor]) mayor = i; return c; });
  r[mayor] += quedan;
  return r.map(function (c) { return c / 100; });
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
      adultos: c.adultos, menores: c.menores, estado: 'borrador', version: version, cotizacion_origen_id: raiz, vigencia: c.vigencia, notas: c.notas, plan_id: c.plan_id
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
      return { expediente_id: id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, estado: 'pendiente', costo: redondear_(s.cantidad * s.costo_unitario), precio: redondear_(s.cantidad * s.precio_unitario), fecha_servicio: s.fecha };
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
  editarServicio: { hacer: function (d) { var antes = servicioEditable_(d.id); editar_('cotizacion_servicios', d.id, datosServicio_(d, antes), d.v); } },
  quitarServicio: { hacer: function (d) { servicioEditable_(d.id); borrar_('cotizacion_servicios', [d.id]); } },

  crearPlan: { duena: SOLO_DUENA_, hacer: function (d) { return { id: insertar_('planes', [datosPlan_(d)])[0].id }; } },
  editarPlan: { duena: SOLO_DUENA_, hacer: function (d) { editar_('planes', d.id, datosPlan_(d), d.v); } },
  archivarPlan: { duena: SOLO_DUENA_, hacer: function (d) { buscar_('planes', d.id, 'el plan'); editar_('planes', d.id, { archivado: !!d.archivado }); } },
  duplicarPlan: { duena: SOLO_DUENA_, hacer: function (d) {
    var p = buscar_('planes', d.id, 'el plan'), nuevo = {};
    Object.keys(TABLAS_.planes).forEach(function (c) { if (c !== 'id' && !COMUN_[c]) nuevo[c] = p[c]; });
    nuevo.nombre = ('Copia de ' + p.nombre).slice(0, 300); nuevo.archivado = false;
    nuevo = insertar_('planes', [nuevo])[0];
    insertar_('plan_servicios', donde_('plan_servicios', 'plan_id', p.id).map(function (x) { return { plan_id: nuevo.id, tipo: x.tipo, descripcion: x.descripcion, proveedor_id: x.proveedor_id, dia: x.dia, costo: x.costo, por: x.por, orden: x.orden }; }));
    return { id: nuevo.id };
  } },
  /** Las cotizaciones que salieron del plan tienen su propia copia y se quedan igual. */
  quitarPlan: { duena: SOLO_DUENA_, hacer: function (d) {
    buscar_('planes', d.id, 'el plan');
    borrar_('plan_servicios', donde_('plan_servicios', 'plan_id', d.id).map(function (x) { return x.id; }));
    borrar_('planes', [d.id]);
  } },
  crearServicioPlan: { duena: SOLO_DUENA_, hacer: function (d) {
    var p = buscar_('planes', d.plan_id, 'el plan'), datos = datosServicioPlan_(d, p);
    datos.plan_id = p.id;
    datos.orden = donde_('plan_servicios', 'plan_id', p.id).reduce(function (m, s) { return Math.max(m, s.orden + 1); }, 0);
    insertar_('plan_servicios', [datos]);
  } },
  editarServicioPlan: { duena: SOLO_DUENA_, hacer: function (d) { var x = buscar_('plan_servicios', d.id, 'el servicio'); editar_('plan_servicios', d.id, datosServicioPlan_(d, buscar_('planes', x.plan_id, 'el plan')), d.v); } },
  quitarServicioPlan: { duena: SOLO_DUENA_, hacer: function (d) { buscar_('plan_servicios', d.id, 'el servicio'); borrar_('plan_servicios', [d.id]); } },
  /** De un plan sale una cotización para un cliente, con el precio fijo ya calculado. */
  cotizarPlan: { hacer: function (d) {
    var p = buscar_('planes', d.id, 'el plan'), servicios = donde_('plan_servicios', 'plan_id', p.id).sort(function (a, b) { return a.dia - b.dia || a.orden - b.orden; });
    if (!servicios.length) falla_('Agrega al plan lo que incluye antes de cotizarlo.');
    if (p.vigencia && p.vigencia < hoy_()) falla_('Este plan venció. Cambia su vigencia antes de cotizarlo.');
    var sale = fecha_(d, 'fecha_inicio', 'salida'), c = datosCotizacion_({ destino: destinosPlan_(p), fecha_inicio: sale, fecha_fin: sale && masDias_(sale, p.noches), adultos: d.adultos, menores: d.menores, vigencia: d.vigencia, notas: notasPlan_(p) });
    var gente = c.adultos + c.menores, grupo = p.cobro === 'grupo';
    if (grupo && gente > p.personas) falla_('Este plan es para ' + p.personas + ' personas como máximo.');
    var total = grupo ? p.precio : redondear_(c.adultos * p.precio + c.menores * (p.precio_menor || p.precio));
    c.cliente_id = buscar_('clientes', d.cliente_id, 'el cliente').id;
    c.asesor_id = CTX_.perfil.id; c.estado = 'borrador'; c.version = 1; c.plan_id = p.id;
    c.folio = siguienteFolio_('cotizaciones', 'COT');
    c = insertar_('cotizaciones', [c])[0];
    var costos = servicios.map(function (s) { return redondear_(s.costo * (s.por === 'persona' ? gente : 1)); }), precios = repartir_(total, costos);
    insertar_('cotizacion_servicios', servicios.map(function (s, i) {
      return { cotizacion_id: c.id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, fecha: sale && masDias_(sale, s.dia - 1), cantidad: 1, costo_unitario: costos[i], precio_unitario: precios[i], orden: i };
    }));
    return { id: c.id };
  } },
  /** Al revés: una cotización que gustó se guarda como plan para volver a venderla. */
  guardarComoPlan: { duena: SOLO_DUENA_, hacer: function (d) {
    var c = buscar_('cotizaciones', d.id, 'la cotización'), l = donde_('cotizacion_servicios', 'cotizacion_id', c.id).sort(function (a, b) { return a.orden - b.orden; });
    if (!l.length) falla_('Agrega al menos un servicio antes de guardarla como plan.');
    var noches = c.fecha_inicio && c.fecha_fin ? diasEntre_(c.fecha_inicio, c.fecha_fin) : 0;
    var p = insertar_('planes', [{ nombre: c.destino, destinos: c.destino, noches: noches, cobro: 'grupo', personas: c.adultos + c.menores, precio: suma_(l, function (s) { return redondear_(s.cantidad * s.precio_unitario); }), precio_menor: 0, notas: c.notas, archivado: false }])[0];
    insertar_('plan_servicios', l.map(function (s, i) {
      var dia = c.fecha_inicio && s.fecha ? diasEntre_(c.fecha_inicio, s.fecha) + 1 : 1;
      return { plan_id: p.id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, dia: Math.max(1, Math.min(noches + 1, dia)), costo: redondear_(s.cantidad * s.costo_unitario), por: 'grupo', orden: i };
    }));
    return { id: p.id };
  } },

  editarExpediente: { hacer: function (d) {
    editar_('expedientes', d.id, { estado: opcion_(d, 'estado', 'estado_expediente'), notas: texto_(d, 'notas', 'las notas', false, 5000) }, d.v);
  } },
  crearReserva: { hacer: function (d) {
    var e = buscar_('expedientes', d.expediente_id, 'el expediente');
    var precio = d.precio ? numero_(d, 'precio', 'el precio', 0) : 0;
    insertar_('reservas', [{
      precio: precio, expediente_id: e.id, tipo: opcion_(d, 'tipo', 'tipo_servicio', 'otro'), descripcion: texto_(d, 'descripcion', 'la descripción', true), proveedor_id: proveedor_(d),
      estado: 'pendiente', costo: costo_(d, 'costo'), fecha_servicio: fecha_(d, 'fecha_servicio', 'fecha del servicio'), fecha_limite_pago: fecha_(d, 'fecha_limite_pago', 'límite de pago')
    }]);
    sumarAlTotal_(e.id, precio);
  } },
  editarReserva: { hacer: function (d) {
    var reserva = buscar_('reservas', d.id, 'la reserva'), antes = cobrable_(reserva);
    var r = editar_('reservas', d.id, {
      proveedor_id: proveedor_(d), localizador: texto_(d, 'localizador', 'el localizador', false, 60), estado: opcion_(d, 'estado', 'estado_reserva'),
      costo: costo_(d, 'costo', reserva.costo), fecha_servicio: fecha_(d, 'fecha_servicio', 'fecha del servicio'), fecha_limite_pago: fecha_(d, 'fecha_limite_pago', 'límite de pago')
    }, d.v);
    // Una reserva cancelada deja de cobrarse; si vuelve, se cobra otra vez.
    sumarAlTotal_(r.expediente_id, cobrable_(r) - antes);
  } },
  editarGanancia: { duena: SOLO_DUENA_, hacer: function (d) {
    var antes = cobrable_(buscar_('reservas', d.id, 'la reserva')), comision = numero_(d, 'comision', 'la comisión', 0), recibida = fecha_(d, 'comision_fecha', 'fecha de la comisión');
    if (recibida && !comision) falla_('Escribe cuánto te pagó de comisión, o quita la fecha.');
    var r = editar_('reservas', d.id, { precio: numero_(d, 'precio', 'el precio', 0), costo: numero_(d, 'costo', 'el costo', 0), comision: comision, comision_fecha: recibida }, d.v);
    sumarAlTotal_(r.expediente_id, cobrable_(r) - antes);
  } },

  armarItinerario: { hacer: function (d) {
    var e = buscar_('expedientes', d.expediente_id, 'el expediente'), ya = {};
    donde_('itinerario', 'expediente_id', e.id).forEach(function (p) { ya[p.reserva_id] = 1; });
    var nuevas = [];
    donde_('reservas', 'expediente_id', e.id).forEach(function (r) { if (r.estado !== 'cancelada' && !ya[r.id]) nuevas = nuevas.concat(partesDeReserva_(r, e)); });
    if (!nuevas.length) falla_('Todas las reservas ya están en el itinerario.');
    insertar_('itinerario', nuevas);
  } },
  crearParte: { hacer: function (d) {
    var e = buscar_('expedientes', d.expediente_id, 'el expediente'), p = datosParte_(d, e.id);
    p.expediente_id = e.id;
    insertar_('itinerario', [p]);
  } },
  editarParte: { hacer: function (d) { editar_('itinerario', d.id, datosParte_(d, buscar_('itinerario', d.id, 'esa parte del itinerario').expediente_id), d.v); } },
  quitarParte: { hacer: function (d) { buscar_('itinerario', d.id, 'esa parte del itinerario'); borrar_('itinerario', [d.id]); } },
  editarAvisosViaje: { hacer: function (d) {
    editar_('expedientes', d.id, { documentos: texto_(d, 'documentos', 'los documentos', false, 3000), recomendaciones: texto_(d, 'recomendaciones', 'las recomendaciones', false, 5000) }, d.v);
  } },
  /** Queda anotado para no sugerir dos veces lo mismo. El mensaje lo envía la persona desde su WhatsApp. */
  anotarRecordatorio: { hacer: function (d) {
    var tipo = opcion_(d, 'tipo', 'tipo_recordatorio'), clave = texto_(d, 'clave', 'el recordatorio', true, 120);
    if (clave.indexOf(tipo + ':') !== 0) falla_('Recordatorio no válido.');
    insertar_('recordatorios', [{ clave: clave, tipo: tipo, cliente_id: buscar_('clientes', d.cliente_id, 'el cliente').id, estado: opcion_(d, 'estado', 'estado_recordatorio'), hecho_por: CTX_.perfil.id }]);
  } },
  quitarRecordatorio: { hacer: function (d) { buscar_('recordatorios', d.id, 'el recordatorio'); borrar_('recordatorios', [d.id]); } },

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
    CacheService.getScriptCache().remove('marca');
  } },
  editarMarca: { duena: SOLO_DUENA_, hacer: function (d) {
    var logo = String(d.logo || '');
    // Una celda admite 50,000 caracteres. La pantalla ya manda la imagen reducida.
    if (logo && (logo.length > 49000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+=*$/.test(logo))) falla_('No se pudo usar esa imagen como logo. Prueba con otra.');
    editar_('agencia', 'agencia', {
      logo: logo || null, logo_solo: logo && d.logo_solo === 'si' ? 'si' : null, color: color_(d, 'color'), acento: color_(d, 'acento')
    }, d.v);
    CacheService.getScriptCache().remove('marca');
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
      quitar('recordatorios', function (x) { return clientes[x.cliente_id]; }),
      quitar('pasajeros', function (x) { return clientes[x.cliente_id]; }, pasajeros),
      quitar('cotizaciones', function (x) { return clientes[x.cliente_id]; }, cotizaciones),
      quitar('cotizacion_servicios', function (x) { return cotizaciones[x.cotizacion_id]; }),
      quitar('expedientes', function (x) { return clientes[x.cliente_id]; }, expedientes),
      quitar('expediente_pasajeros', function (x) { return expedientes[x.expediente_id]; }),
      quitar('itinerario', function (x) { return expedientes[x.expediente_id]; }),
      quitar('reservas', function (x) { return expedientes[x.expediente_id]; }, reservas),
      quitar('pagos_cliente', function (x) { return expedientes[x.expediente_id]; }),
      quitar('pagos_proveedor', function (x) { return reservas[x.reserva_id]; }),
      quitar('planes', function (x) { return esEj(x.id); }),
      quitar('plan_servicios', function (x) { return esEj(x.plan_id); })
    ];
    pasos.reverse().forEach(function (p) { p(); });
    var usados = {};
    todas_('reservas').concat(todas_('cotizacion_servicios'), todas_('plan_servicios').filter(function (x) { return !esEj(x.plan_id); })).forEach(function (x) { usados[x.proveedor_id] = 1; });
    quitar('proveedores', function (x) { return esEj(x.id) && !usados[x.id]; })();
    propiedades_().deleteProperty('EJEMPLO');
    return { recargar: true };
  } }
};

function cobrable_(r) { return r.estado === 'cancelada' ? 0 : r.precio; }
/** El total del viaje sigue a los precios de sus reservas. */
function sumarAlTotal_(id, cuanto) {
  if (redondear_(cuanto)) editar_('expedientes', id, { total: Math.max(0, redondear_(buscar_('expedientes', id, 'el expediente').total + cuanto)) });
}

function datosProveedor_(d) {
  return { nombre: texto_(d, 'nombre', 'el nombre', true), tipo: opcion_(d, 'tipo', 'tipo_proveedor', 'otro'), contacto: texto_(d, 'contacto', 'el contacto'), telefono: texto_(d, 'telefono', 'el teléfono'), correo: correo_(d) };
}
