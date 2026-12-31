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

var FAVICON_ = 'https://raw.githubusercontent.com/gioxsiiw/agencia.viajes/bacceec96c0a5e85748d6464cd57be5a112d9594/apps-script/icono/favicon.png';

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

// ===== Pantallas (HTML) =====
var INTERFAZ_ = [
  "<!DOCTYPE html>",
  "<html lang=\"es\">",
  "<head>",
  "<meta charset=\"utf-8\">",
  "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
  "<title>AMMA Travel</title>",
  "<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Asap:wght@400;500;600;700&family=Sansita:wght@700;800&display=swap\">",
  "<style>",
  "/* Identidad: rosa mexicano en la cabecera, carteles con líneas de eco y etiquetas de equipaje.",
  "   Cada viaje trae su color (--c fondo, --d línea, --e figura) según el destino; ver escenas.js. */",
  ":root {",
  "  --rosa:#d4006a; --rosa2:#a30052; --berenjena:#2b0f2e; --cempa:#ffc21a; --eco:#ff7bb5; --berenjena2:#4d2152; --azul:#1257b5; --menta:#eaf4ef; --menta2:#d3e7dd;",
  "  --papel:#fff; --tinta:#2b0f2e; --gris:#5a4660; --suave:#6c5a71; --linea:#d5e2db; --borde:#a9bdb3;",
  "  --rojo:#b3141b; --rojof:#fde9e7; --ambar:#8a4b00; --ambarf:#fff0cc; --verde:#08694a; --verdef:#d8f1e5;",
  "  --titulo: Sansita, Georgia, serif; --lado: max(28px, calc((100vw - 1290px) / 2));",
  "}",
  "* { box-sizing: border-box; }",
  "/* \"only\" evita que el modo oscuro del teléfono cambie los colores por su cuenta. */",
  "html { color-scheme: only light; }",
  "body { margin: 0; background: var(--papel); color: var(--tinta); font: 15px/1.45 Asap, system-ui, \"Segoe UI\", sans-serif; }",
  "h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }",
  "h1, h2, h3 { font-family: var(--titulo); font-weight: 700; }",
  "ul, ol { list-style: none; }",
  "a { color: var(--rosa2); text-decoration: none; cursor: pointer; }",
  "a:hover { text-decoration: underline; text-underline-offset: 3px; }",
  "button, input, select, textarea { font: inherit; color: inherit; }",
  ":focus-visible { outline: 3px solid var(--azul); outline-offset: 2px; }",
  ".cabeza :focus-visible { outline-color: var(--cempa); }",
  "[hidden] { display: none !important; }",
  "svg.ico { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }",
  ".escena { display: block; width: 100%; height: 100%; }",
  "",
  "/* Cabecera: las secciones son pestañas de carpeta; la abierta se une con la hoja */",
  "#app { min-height: 100vh; }",
  ".cabeza { background: var(--rosa); color: #fff; padding: 14px var(--lado) 0; display: grid; grid-template-columns: minmax(0, auto) minmax(360px, 1fr) auto; gap: 14px 28px; align-items: center; position: sticky; top: -70px; z-index: 12; }",
  ".marca { display: flex; align-items: center; gap: 12px; font: 800 30px/1.1 var(--titulo); overflow-wrap: anywhere; }",
  ".marca svg { width: 40px; height: 40px; flex: none; }",
  ".busca { position: relative; max-width: 460px; width: 100%; justify-self: end; }",
  ".busca > svg { position: absolute; left: 12px; top: 12px; color: var(--suave); }",
  ".busca input { width: 100%; height: 42px; border: 0; border-radius: 6px; padding: 9px 12px 9px 38px; background: #fff; color: var(--tinta); }",
  ".busca input { text-overflow: ellipsis; }",
  ".busca input::placeholder { color: var(--suave); opacity: 1; }",
  ".hallados { position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #fff; color: var(--tinta); border-radius: 6px; box-shadow: 0 12px 34px rgba(43,15,46,.3); padding: 6px; z-index: 20; }",
  ".hallados a { display: flex; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 4px; color: inherit; }",
  ".hallados a:hover, .hallados a:focus { background: var(--menta); text-decoration: none; }",
  ".hallados p { padding: 10px; color: var(--suave); }",
  ".yo { white-space: nowrap; justify-self: end; display: flex; align-items: baseline; }",
  ".yo span { overflow: hidden; text-overflow: ellipsis; max-width: 200px; }",
  ".yo a, .yo .liga { color: #fff; text-decoration: underline; text-underline-offset: 3px; font: inherit; margin-left: 10px; padding: 4px 0; }",
  ".menu { grid-column: 1 / 3; display: flex; gap: 2px; align-self: end; margin-left: -18px; }",
  ".menu a { color: #fff; font-weight: 500; font-size: 16px; padding: 11px 18px 12px; border-radius: 8px 8px 0 0; white-space: nowrap; display: flex; gap: 8px; align-items: center; }",
  ".menu a:hover { background: var(--rosa2); text-decoration: none; }",
  ".menu a[aria-current] { background: var(--papel); color: var(--tinta); font-weight: 700; }",
  ".menu em { font-style: normal; font-size: 13px; font-weight: 700; background: var(--cempa); color: var(--berenjena); border-radius: 4px; padding: 0 6px; line-height: 20px; }",
  ".atajos { display: flex; gap: 18px; align-items: center; padding-bottom: 8px; white-space: nowrap; }",
  ".atajos a:not(.boton) { color: #fff; font-weight: 500; }",
  ".atajos .boton { background: var(--cempa); color: var(--berenjena); }",
  ".atajos .boton:hover { background: color-mix(in srgb, var(--cempa), #fff 28%); }",
  ".contenido { padding: 32px var(--lado) 72px; }",
  "",
  "/* Títulos y botones */",
  ".encabezado { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 26px; }",
  ".encabezado > div, .encabezado .quien > div { min-width: 0; overflow-wrap: anywhere; }",
  ".encabezado h1 { font-size: 42px; font-weight: 800; line-height: 1.05; }",
  ".encabezado h1, .prov h2, .boleto h1, .boleto h2 { overflow-wrap: anywhere; }",
  ".encabezado p { color: var(--gris); margin-top: 6px; font-size: 16px; }",
  ".saludo { margin-bottom: 18px; }",
  ".saludo > div { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: baseline; }",
  ".saludo h1 { font-size: 27px; }",
  ".saludo p { margin: 0; }",
  ".acciones { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }",
  ".boton { display: inline-flex; align-items: center; justify-content: center; gap: 7px; border-radius: 6px; padding: 9px 16px; font-weight: 600; border: 1px solid transparent; cursor: pointer; background: var(--berenjena); color: #fff; white-space: nowrap; }",
  ".boton:hover { background: var(--berenjena2); text-decoration: none; }",
  ".boton.sec { background: #fff; color: var(--tinta); border-color: var(--borde); }",
  ".boton.sec:hover { background: var(--menta); }",
  ".boton.peligro { background: #fff; color: var(--rojo); border-color: #e5a9a6; }",
  ".boton.peligro:hover { background: var(--rojof); }",
  ".liga { background: none; border: 0; padding: 4px; cursor: pointer; color: var(--rosa2); font-size: 14px; font-weight: 500; }",
  ".liga:hover { text-decoration: underline; }",
  ".liga.tenue { color: var(--suave); font-weight: 400; }",
  ".liga.tenue:hover { color: var(--rojo); }",
  ".liga .ico { width: 16px; height: 16px; vertical-align: -3px; margin-right: 5px; }",
  "button:disabled { opacity: .5; cursor: default; }",
  "",
  "/* Lo que se lee va abierto sobre la hoja; lo que se llena o acompaña va en un panel menta */",
  ".tarjeta { background: var(--menta); border-radius: 6px; min-width: 0; padding: 20px 22px 22px; }",
  ".tarjeta > header { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }",
  ".tarjeta h2 { font-size: 21px; line-height: 1.2; }",
  ".tarjeta > header small { color: var(--suave); font-size: 14px; }",
  ".tarjeta.abierta, .tarjeta:has(> .tabla) { background: none; padding: 0; border-radius: 0; }",
  ".tarjeta.abierta > header, .tarjeta:has(> .tabla) > header { margin-bottom: 8px; }",
  ".tarjeta.abierta h2, .tarjeta:has(> .tabla) h2 { font-size: 25px; }",
  ".tarjeta > .tabla + .cuerpo { background: var(--menta); border-radius: 0 0 6px 6px; padding: 16px 20px 18px; }",
  ".rejilla { display: grid; gap: 34px 36px; }",
  ".rejilla > div:not(.rejilla) > .tarjeta + .tarjeta { margin-top: 18px; }",
  ".rejilla .rejilla { gap: 18px; }",
  ".r2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  ".r32 { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; }",
  ".r32 > .rejilla:last-child { gap: 18px; }",
  ".separa { margin-bottom: 38px; }",
  ".menor { font-size: 14px; color: var(--suave); }",
  ".vacio { color: var(--suave); padding: 18px 0; }",
  ".arriba { border-top: 1px solid var(--linea); margin-top: 16px; padding-top: 16px; }",
  "",
  "/* Cifras: números grandes sobre la hoja, sin caja */",
  ".cifras { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px 36px; margin-bottom: 38px; }",
  ".cifra { color: inherit; display: block; min-width: 0; }",
  ".cifra b { display: block; font: 800 34px/1.1 var(--titulo); overflow-wrap: anywhere; }",
  ".cifra b.larga { font-size: 28px; line-height: 1.2; }",
  ".cifra span { display: block; font-weight: 600; margin-top: 3px; }",
  ".cifra small { font-size: 14px; color: var(--suave); display: block; }",
  ".cifra small .sube, .cifra small .baja { display: inline; margin: 0; }",
  ".cifra .pista { margin-top: 6px; }",
  "a.cifra:hover { text-decoration: none; } a.cifra:hover span { text-decoration: underline; text-underline-offset: 3px; }",
  ".sube { color: var(--verde); font-weight: 600; } .baja { color: var(--rojo); font-weight: 600; }",
  "",
  "/* Etiqueta de equipaje con la clave del destino */",
  ".tag { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 62px; height: 30px; padding-left: 13px; background: radial-gradient(circle at 11px 50%, #fff 3px, transparent 3.500px) var(--c); color: #fff; font: 700 15px/1 Asap, sans-serif; clip-path: polygon(9px 0, 100% 0, 100% 100%, 9px 100%, 0 72%, 0 28%); print-color-adjust: exact; -webkit-print-color-adjust: exact; }",
  ".tag .ico { width: 16px; height: 16px; }",
  "",
  "/* Boleto con el cartel del destino */",
  ".boleto { display: grid; grid-template-columns: minmax(0, 1fr) 316px; margin-bottom: 38px; color: #fff; border-radius: 8px; overflow: hidden; }",
  ".boleto .vista { position: relative; min-height: 300px; display: flex; flex-direction: column; justify-content: flex-end; padding: 26px 30px; background: var(--c); }",
  ".boleto .vista .escena { position: absolute; right: 0; top: 0; width: 56%; -webkit-mask-image: linear-gradient(90deg, transparent, #000 22%); mask-image: linear-gradient(90deg, transparent, #000 22%); }",
  ".boleto .vista > div { position: relative; max-width: min(48%, 460px); }",
  ".boleto h1, .boleto h2 { font-size: clamp(40px, 4vw, 54px); font-weight: 800; line-height: 1.02; margin: 6px 0 10px; }",
  ".boleto .vista a:not(.boton) { color: #fff; text-decoration: underline; text-underline-offset: 3px; }",
  ".boleto .acciones { margin-top: 18px; }",
  ".boleto .boton { border-color: transparent; }",
  ".talon { background: var(--menta); color: var(--tinta); padding: 24px 26px; position: relative; display: flex; flex-direction: column; justify-content: center; }",
  ".talon::before { content: \"\"; position: absolute; left: -5px; top: 0; bottom: 0; width: 10px; background: radial-gradient(circle, #fff 4px, transparent 4.500px) 0 0 / 10px 15px; }",
  ".tag.colgada { width: 104px; height: 48px; font-size: 26px; padding-left: 16px; margin-bottom: 18px; background: radial-gradient(circle at 14px 50%, var(--menta) 4px, transparent 4.500px) var(--c); }",
  ".tag.colgada .ico { width: 24px; height: 24px; }",
  ".talon .cuenta { font: 800 46px/1 var(--titulo); }",
  ".talon .cuenta small { font: 500 16px/1.2 Asap, sans-serif; color: var(--gris); margin-left: 7px; }",
  ".revision { margin-top: 14px; display: grid; gap: 7px; }",
  ".revision li { display: grid; grid-template-columns: 20px 1fr auto; gap: 8px; align-items: center; }",
  ".revision .bien svg { color: var(--verde); } .revision .falta svg { color: var(--ambar); } .revision .nada svg { color: var(--borde); }",
  ".revision span:last-child { color: var(--gris); font-variant-numeric: tabular-nums; }",
  "",
  "/* Por atender */",
  ".tareas li { border-top: 1px solid var(--linea); }",
  ".tareas a { display: grid; grid-template-columns: 62px minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 11px 0; color: inherit; }",
  ".tareas a:hover { text-decoration: none; }",
  ".tareas a:hover b { text-decoration: underline; text-underline-offset: 3px; }",
  ".tareas b { font-weight: 600; font-size: 16px; display: block; }",
  ".tareas .der { text-align: right; font-variant-numeric: tabular-nums; }",
  ".redondo { width: 26px; display: grid; place-items: center; color: var(--rosa2); flex: none; }",
  ".redondo svg.ico { width: 23px; height: 23px; }",
  ".quien { display: flex; gap: 12px; align-items: center; min-width: 0; }",
  ".quien a, .quien b { font-weight: 600; }",
  "",
  "/* Calendario: cada barra lleva el color de su destino */",
  ".agenda { overflow-x: auto; }",
  ".agenda > div { min-width: 640px; position: relative; padding-top: 32px; }",
  ".semanas { position: absolute; inset: 0; pointer-events: none; }",
  ".semanas i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--linea); font-style: normal; font-size: 14px; color: var(--suave); padding-left: 6px; white-space: nowrap; }",
  ".semanas .hoy { border-left: 3px solid var(--rosa); color: var(--rosa2); font-weight: 700; z-index: 1; }",
  ".agenda .renglon { position: relative; height: 42px; }",
  ".agenda .renglon a { position: absolute; top: 4px; height: 34px; display: flex; align-items: center; color: var(--tinta); gap: 8px; white-space: nowrap; }",
  ".agenda .renglon a > i { height: 100%; border-radius: 4px; background: var(--c); flex: none; min-width: 12px; }",
  ".agenda .renglon a.al-reves { flex-direction: row-reverse; }",
  ".agenda .renglon a > span { background: #fff; padding: 0 4px; }",
  "",
  "/* Gráficas */",
  ".barras { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); height: 210px; }",
  ".barras > div { display: grid; grid-template-rows: minmax(0, 1fr) auto; text-align: center; min-width: 0; }",
  ".barras .cols { display: flex; justify-content: center; align-items: flex-end; gap: 2px; border-bottom: 2px solid var(--berenjena); padding-top: 24px; }",
  ".barras .col { position: relative; width: 24px; background: var(--azul); border-radius: 4px 4px 0 0; }",
  ".barras .col.dos { background: #d4006a; } /* fijo: con una marca azul se confundiría con la otra serie */",
  ".barras .col > span { position: absolute; bottom: calc(100% + 3px); left: 50%; transform: translateX(-50%); font-size: 13.5px; white-space: nowrap; }",
  ".barras small { padding-top: 6px; font-size: 14px; color: var(--gris); }",
  ".leyenda { display: flex; gap: 16px; font-size: 14px; color: var(--gris); }",
  ".leyenda i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 6px; background: var(--azul); }",
  ".leyenda i.dos { background: #d4006a; }",
  ".tendidas { display: grid; gap: 12px; }",
  ".tendidas li { display: grid; gap: 4px; }",
  ".tendidas div { display: flex; justify-content: space-between; gap: 10px; }",
  ".tendidas div span:last-child { font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--gris); }",
  ".pista { height: 8px; border-radius: 4px; background: var(--menta2); overflow: hidden; display: block; }",
  ".pista i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--c, var(--azul)); }",
  ".partida { display: flex; gap: 2px; height: 14px; border-radius: 4px; overflow: hidden; background: var(--menta2); }",
  ".partida i { background: var(--berenjena); } .partida i.dos { background: var(--cempa); }",
  "#tip { position: fixed; z-index: 50; background: var(--berenjena); color: #fff; border-radius: 6px; padding: 7px 11px; font-size: 14px; pointer-events: none; white-space: pre-line; max-width: 260px; }",
  "",
  "/* Viajes: un cartel por destino */",
  ".viajes { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 34px 28px; }",
  ".viaje { color: inherit; display: block; }",
  ".viaje:hover { text-decoration: none; } .viaje:hover h3 { text-decoration: underline; text-underline-offset: 4px; }",
  ".viaje .foto { height: 150px; position: relative; border-radius: 6px; overflow: hidden; }",
  ".viaje .foto .tag { position: absolute; left: 14px; top: 14px; width: 84px; height: 40px; font-size: 21px; background: radial-gradient(circle at 13px 50%, var(--c) 3.500px, transparent 4px) #fff; color: var(--c); }",
  ".viaje .det { padding-top: 12px; display: grid; gap: 12px; }",
  ".viaje h3 { font-size: 23px; line-height: 1.15; margin-bottom: 3px; }",
  ".medidor { display: grid; gap: 4px; font-size: 14px; }",
  ".medidor div { display: flex; justify-content: space-between; gap: 8px; }",
  "",
  "/* Cotizaciones por etapa */",
  ".columnas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; align-items: start; }",
  ".columna { min-width: 0; }",
  ".columna > header { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; border-bottom: 3px solid var(--berenjena); padding-bottom: 7px; margin-bottom: 14px; }",
  ".columna h2 { font-size: 21px; }",
  ".columna ul { display: grid; gap: 14px; }",
  ".cot { display: block; background: var(--menta); border-radius: 6px; overflow: hidden; color: inherit; }",
  ".cot:hover { background: var(--menta2); text-decoration: none; }",
  ".cot .foto { height: 92px; }",
  ".cot .det { padding: 11px 14px 13px; }",
  ".cot b { font: 700 18px/1.2 var(--titulo); display: block; margin-bottom: 2px; }",
  ".cot .pie { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; gap: 6px; flex-wrap: wrap; }",
  ".cot .pie strong { font-variant-numeric: tabular-nums; }",
  "",
  "/* Etapas como paradas de una ruta */",
  ".pasos { display: flex; margin: 0 0 24px; overflow-x: auto; }",
  ".pasos li { flex: 1; min-width: 118px; position: relative; padding-top: 32px; color: var(--suave); white-space: nowrap; }",
  ".pasos li:last-child { flex: none; }",
  ".pasos li:not(:last-child)::after { content: \"\"; position: absolute; left: 24px; right: 0; top: 10px; height: 4px; background: var(--menta2); }",
  ".pasos i { position: absolute; left: 0; top: 0; width: 24px; height: 24px; border-radius: 50%; border: 4px solid var(--menta2); display: grid; place-items: center; background: #fff; z-index: 1; }",
  ".pasos i svg.ico { width: 14px; height: 14px; stroke-width: 3; }",
  ".pasos .hecho { color: var(--tinta); } .pasos .hecho i { background: var(--berenjena); border-color: var(--berenjena); color: #fff; } .pasos .hecho:not(:last-child)::after { background: var(--berenjena); }",
  ".pasos .ahora { color: var(--tinta); font-weight: 700; } .pasos .ahora i { border-color: var(--rosa); }",
  ".pasos .mal { color: var(--rojo); font-weight: 700; } .pasos .mal i { border-color: var(--rojo); }",
  "",
  "/* Itinerario */",
  ".itinerario li { display: grid; grid-template-columns: 58px 26px minmax(0, 1fr); gap: 14px; padding-bottom: 18px; position: relative; align-items: start; }",
  ".itinerario li:last-child { padding-bottom: 0; }",
  ".itinerario li:not(:last-child)::before { content: \"\"; position: absolute; left: 84px; top: 28px; bottom: 4px; border-left: 2px dotted var(--borde); }",
  ".itinerario time { font-weight: 600; }",
  "",
  "/* Listas y tablas */",
  ".lista li { border-top: 1px solid var(--linea); }",
  ".lista li:first-child { border-top: 0; }",
  ".fila { display: flex; justify-content: space-between; gap: 14px; padding: 9px 0; color: inherit; align-items: center; }",
  ".fila > :first-child { min-width: 0; }",
  ".fila > :last-child { text-align: right; flex: none; }",
  ".tabla { overflow-x: auto; }",
  "table { border-collapse: collapse; width: 100%; }",
  "th { text-align: left; font-weight: 600; font-size: 14px; color: var(--gris); padding: 8px 14px 8px 0; white-space: nowrap; border-bottom: 3px solid var(--berenjena); }",
  "td { padding: 11px 14px 11px 0; border-bottom: 1px solid var(--linea); vertical-align: middle; }",
  "th:last-child, td:last-child { padding-right: 0; }",
  "tbody tr:hover td { background: var(--menta); }",
  ".num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }",
  ".nr { white-space: nowrap; }",
  ".editable td, .editable th { padding: 8px 10px 8px 0; }",
  ".editable td:last-child { white-space: nowrap; text-align: right; }",
  ".editable tr.cambiada td { background: var(--ambarf); }",
  ".editable tr.cambiada .guardar { background: var(--berenjena); color: #fff; border-radius: 4px; padding: 4px 8px; }",
  ".editable input, .editable select { width: 100%; height: 36px; border: 1px solid var(--linea); background: #fff; border-radius: 4px; padding: 6px; }",
  ".editable input:hover:enabled, .editable select:hover:enabled { border-color: var(--borde); }",
  ".editable input:focus, .editable select:focus { border-color: var(--azul); outline: 2px solid var(--azul); outline-offset: -1px; }",
  ".editable input:disabled, .editable select:disabled { color: inherit; opacity: 1; appearance: none; border-color: transparent; background: none; padding-left: 0; }",
  ".editable input[type=number] { text-align: right; appearance: textfield; -moz-appearance: textfield; }",
  ".editable input::-webkit-inner-spin-button { display: none; }",
  ".editable input[type=date] { width: 128px; }",
  ".apagada { opacity: .55; }",
  "",
  "/* Formularios */",
  ".campo { display: block; min-width: 0; }",
  ".campo > span:not(.ctl) { display: block; font-size: 14px; font-weight: 500; color: var(--gris); margin-bottom: 4px; }",
  ".campo input, .campo select, .campo textarea, .suelto { width: 100%; border: 1px solid var(--borde); border-radius: 6px; padding: 9px 11px; background: #fff; }",
  ".campo input:focus, .campo select:focus, .campo textarea:focus, .suelto:focus { border-color: var(--azul); outline: 2px solid var(--azul); outline-offset: -1px; }",
  ".suelto { width: auto; }",
  ".campo input, .campo select, .suelto { height: 42px; }",
  ".forma { display: grid; gap: 13px; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); align-items: end; }",
  ".forma .todo { grid-column: 1 / -1; } .forma .dos { grid-column: span 2; }",
  "summary { cursor: pointer; color: var(--rosa2); font-weight: 600; }",
  "details > .forma { margin-top: 12px; }",
  "input[type=checkbox] { appearance: none; width: 22px; height: 22px; flex: none; margin: 0; border: 2px solid var(--borde); border-radius: 5px; background: #fff; cursor: pointer; }",
  "input[type=checkbox]:hover { border-color: var(--berenjena); }",
  "input[type=checkbox]:checked { background: var(--berenjena) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffc21a' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 13l4 4L19 7'/%3E%3C/svg%3E\") center/16px no-repeat; border-color: var(--berenjena); }",
  "label.quien { cursor: pointer; }",
  "",
  "/* Controles propios: ver controles.js */",
  ".ctl { position: relative; display: block; }",
  "label:not(.campo) > .ctl { display: inline-block; width: 150px; vertical-align: middle; }",
  ".ctl > .nativo { position: absolute !important; inset: 0; width: 100% !important; height: 100% !important; opacity: 0 !important; pointer-events: none; }",
  ".elige { width: 100%; height: 42px; display: flex; align-items: center; gap: 8px; text-align: left; border: 1px solid var(--borde); border-radius: 6px; padding: 0 10px 0 12px; background: #fff; cursor: pointer; }",
  ".elige > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
  ".elige > .ico:first-child, .panel li > .ico:first-child { color: var(--rosa2); }",
  ".elige > .ico:last-child { width: 16px; height: 16px; color: var(--suave); }",
  ".elige:hover:enabled, .ctl-fecha > .fecha:hover:enabled { border-color: var(--berenjena); }",
  ".elige[aria-expanded=true], .fecha[aria-expanded=true] { border-color: var(--azul) !important; box-shadow: 0 0 0 1px var(--azul); }",
  ".elige[aria-expanded=true] > .ico:last-child { transform: rotate(180deg); }",
  ".sin { color: var(--suave); }",
  ".punto { width: 10px; height: 10px; border-radius: 50%; flex: none; background: currentColor !important; }",
  ".punto.i-borrador { color: #8d7892; }",
  ".ctl-fecha > .fecha { width: 100%; height: 42px; border: 1px solid var(--borde); border-radius: 6px; padding: 9px 34px 9px 12px; background: #fff; cursor: pointer; }",
  ".ctl-fecha > .ico { position: absolute; right: 10px; top: 50%; margin-top: -9px; color: var(--rosa2); pointer-events: none; }",
  ".ctl-monto::before { content: \"$\"; position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--suave); z-index: 1; pointer-events: none; }",
  ".ctl-monto > .monto { padding-left: 25px; font-variant-numeric: tabular-nums; }",
  ".ctl-cantidad { display: grid; grid-template-columns: 42px minmax(0, 1fr) 42px; border: 1px solid var(--borde); border-radius: 6px; background: #fff; overflow: hidden; }",
  ".ctl-cantidad:focus-within { border-color: var(--azul); box-shadow: 0 0 0 1px var(--azul); }",
  ".campo .ctl-cantidad > .contado { border: 0; border-radius: 0; text-align: center; outline: none; height: 40px; padding: 0; appearance: textfield; -moz-appearance: textfield; font-weight: 600; }",
  ".contado::-webkit-inner-spin-button { display: none; }",
  ".ctl-cantidad > .contado { order: 1; } .ctl-cantidad button:last-child { order: 2; }",
  ".ctl-cantidad button { border: 0; background: var(--menta2); cursor: pointer; font-size: 21px; line-height: 1; }",
  ".ctl-cantidad button:hover:enabled { background: var(--berenjena); color: #fff; }",
  ".editable .elige { height: 36px; border-color: var(--linea); border-radius: 4px; padding: 0 6px 0 8px; gap: 6px; }",
  "/* Un proveedor de nombre largo no debe empujar las demás columnas; el nombre completo sale al abrir la lista. */",
  ".editable .ctl:has(> .elige) { max-width: 172px; }",
  ".editable .ctl-fecha { width: 126px; }",
  ".editable .ctl-fecha > .fecha { height: 36px; border-color: var(--linea); border-radius: 4px; padding: 6px 26px 6px 8px; }",
  ".editable .ctl-fecha > .ico { width: 15px; height: 15px; margin-top: -8px; right: 7px; }",
  ".editable .ctl-monto::before { left: 8px; } .editable .ctl-monto > .monto { padding-left: 18px; text-align: right; min-width: 104px; }",
  ".editable .fecha:disabled { border-color: transparent; background: none; padding-left: 0; }",
  ".editable .elige:disabled { padding: 0; border-color: transparent; background: none; opacity: 1; cursor: default; } .editable .elige:disabled > .ico:last-child, .editable .fecha:disabled + .ico { display: none; }",
  "",
  ".panel { position: fixed; z-index: 55; background: #fff; color: var(--tinta); border-radius: 8px; border-top: 6px solid var(--rosa); box-shadow: 0 0 0 1px var(--linea), 0 14px 36px rgba(43,15,46,.28); font-size: 15px; font-weight: 400; }",
  ".panel-fondo, .panel-titulo { display: none; }",
  ".panel-lista { max-width: 380px; display: flex; flex-direction: column; }",
  ".panel-busca { position: relative; padding: 10px 10px 4px; }",
  ".panel-busca .ico { position: absolute; left: 20px; top: 21px; color: var(--suave); }",
  ".panel-busca input { width: 100%; height: 40px; border: 1px solid var(--borde); border-radius: 6px; padding: 0 10px 0 36px; }",
  ".panel-busca input:focus { outline: 2px solid var(--azul); outline-offset: -1px; }",
  ".panel ul { max-height: 292px; overflow-y: auto; padding: 6px; outline: none; }",
  ".panel li { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 5px; cursor: pointer; }",
  ".panel li > span { flex: 1; min-width: 0; } .panel li small { display: block; color: var(--suave); font-size: 13.5px; }",
  ".panel li.activa { background: var(--menta); }",
  ".panel li[aria-selected=true] { font-weight: 700; } .panel li[aria-selected=true] small { font-weight: 400; }",
  ".panel li > .ico:last-child:not(:first-child) { color: var(--rosa2); stroke-width: 2.6; }",
  ".panel li.nada { color: var(--suave); cursor: default; }",
  ".panel-fecha { width: 316px; padding: 10px 12px 8px; }",
  ".cal-cab { display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; margin-bottom: 4px; }",
  ".cal-cab button { height: 40px; border: 0; background: none; border-radius: 6px; cursor: pointer; display: grid; place-items: center; }",
  ".cal-cab [data-subir] { font: 700 20px/1 var(--titulo); }",
  ".cal-cab button:hover:enabled { background: var(--menta); } .cal-cab button:disabled { opacity: 1; }",
  ".semana, .dias { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; }",
  ".semana span { font-size: 13.5px; color: var(--suave); padding: 4px 0; }",
  ".dias { row-gap: 2px; }",
  ".dias button, .meses button { height: 40px; border: 0; background: none; border-radius: 6px; cursor: pointer; font-variant-numeric: tabular-nums; }",
  ".dias button:hover:enabled, .meses button:hover { background: var(--menta2); }",
  ".dias .fuera { color: var(--suave); font-weight: 400; }",
  ".dias button:disabled { opacity: 1; color: #b9aabd; text-decoration: line-through; }",
  ".dias .entre { background: var(--menta); border-radius: 0; }",
  ".dias .extremo { background: var(--menta2); font-weight: 700; }",
  ".dias [aria-current] { box-shadow: inset 0 0 0 2px var(--rosa); font-weight: 700; }",
  ".dias .elegido, .meses .elegido, .dias .elegido:hover:enabled, .meses .elegido:hover { background: var(--berenjena); color: #fff; font-weight: 700; }",
  ".meses { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 8px 0; } .meses button { height: 52px; }",
  ".cal-pie { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--linea); margin-top: 8px; padding-top: 6px; min-height: 36px; }",
  ".periodo { justify-content: space-between; } .periodo label { display: inline-flex; gap: 8px; align-items: center; }",
  "",
  ".insignia { display: inline-block; border-radius: 4px; padding: 1px 8px; font-size: 14px; font-weight: 600; background: #e9e3ea; color: #503b55; white-space: nowrap; }",
  ".i-enviada, .i-en_viaje { background: #dfeafa; color: #0f4899; }",
  ".i-aceptada, .i-confirmado, .i-confirmada { background: var(--verdef); color: var(--verde); }",
  ".i-rechazada, .i-cancelado, .i-cancelada { background: var(--rojof); color: var(--rojo); }",
  ".i-pendiente { background: var(--ambarf); color: var(--ambar); }",
  ".rojo { color: var(--rojo); font-weight: 600; } .ambar { color: var(--ambar); font-weight: 600; } .verde { color: var(--verde); font-weight: 600; }",
  ".filtros { display: flex; flex-wrap: wrap; gap: 8px 22px; margin-bottom: 22px; align-items: center; }",
  ".ficha { background: none; border: 0; border-bottom: 3px solid transparent; padding: 7px 0 5px; color: var(--gris); cursor: pointer; font-weight: 500; }",
  ".ficha:hover { color: var(--tinta); border-color: var(--menta2); }",
  ".ficha[aria-pressed=true] { border-color: var(--rosa); color: var(--tinta); font-weight: 700; }",
  ".ficha[aria-current] { border-color: var(--rosa); color: var(--tinta); font-weight: 700; }",
  "a.ficha:hover { text-decoration: none; }",
  ".empuja { margin-left: auto; gap: 18px; }",
  ".aviso { background: var(--ambarf); padding: 8px var(--lado); color: #5c3500; }",
  "",
  "/* Proveedores */",
  ".provs { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 0 36px; }",
  ".prov p { overflow-wrap: anywhere; }",
  ".prov { border-top: 3px solid var(--berenjena); padding: 15px 0 28px; display: grid; gap: 12px; align-content: start; }",
  ".prov .quien { align-items: start; } .prov .redondo { padding-top: 1px; }",
  ".prov h2 { font-size: 21px !important; line-height: 1.2; }",
  ".prov dl { display: grid; grid-template-columns: 1fr 1.4fr 1.4fr; gap: 10px; }",
  ".prov dt { font-size: 14px; color: var(--suave); } .prov dd { font-weight: 600; font-variant-numeric: tabular-nums; }",
  ".prov .liga { padding-left: 0; margin-right: 10px; }",
  "",
  "/* Entrada */",
  ".entrada { min-height: 100vh; display: grid; grid-template-columns: 1.3fr 1fr; }",
  ".entrada .cuerpo { align-self: center; padding: 30px clamp(20px, 5vw, 70px); max-width: 540px; width: 100%; }",
  ".entrada h1 { font-size: 46px; font-weight: 800; line-height: 1.03; margin-bottom: 10px; }",
  ".entrada form { display: grid; gap: 14px; margin-top: 22px; }",
  ".error { background: var(--rojof); color: var(--rojo); border-radius: 6px; padding: 9px 12px; }",
  ".cargando { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 14px; background: var(--rosa); color: #fff; font: 700 21px/1.2 var(--titulo); }",
  ".cargando { text-align: center; } .cargando small { font: 400 15px/1.5 Asap, sans-serif; }",
  ".cargando svg.ico { width: 60px; height: 60px; }",
  "",
  "#globo { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); background: var(--berenjena); color: #fff; border-radius: 6px; padding: 11px 18px; max-width: min(520px, calc(100vw - 32px)); z-index: 60; }",
  "#globo.malo { background: #8c1016; }",
  "#trabajando { position: fixed; top: 0; left: 0; right: 0; height: 4px; background: var(--cempa); z-index: 40; animation: pulso .8s ease-in-out infinite alternate; }",
  "@keyframes pulso { from { opacity: .3; } to { opacity: 1; } }",
  "@media (prefers-reduced-motion: reduce) { #trabajando { animation: none; } }",
  "dialog { border: 0; border-top: 8px solid var(--rosa); border-radius: 8px; padding: 24px 26px; width: min(480px, calc(100vw - 32px)); background: #fff; color: var(--tinta); }",
  "dialog.ancha { width: min(660px, calc(100vw - 32px)); }",
  "dialog::backdrop { background: rgba(43,15,46,.65); }",
  "dialog h2 { font-size: 26px; margin-bottom: 14px; }",
  "dialog .acciones { justify-content: flex-end; margin-top: 18px; }",
  ".clave { font: 600 19px/1.4 ui-monospace, Menlo, Consolas, monospace; background: var(--menta); border-radius: 6px; padding: 10px 12px; margin-top: 10px; user-select: all; }",
  "",
  "/* Personalización */",
  ".angosta { max-width: 660px; }",
  ".marca .logo { height: 52px; width: auto; max-width: 230px; object-fit: contain; background: #fff; border-radius: 6px; padding: 5px 8px; flex: none; }",
  ".entrada .logo { display: block; max-width: 230px; max-height: 96px; margin-bottom: 20px; }",
  ".forma.tarjeta .arriba { padding-top: 20px; margin-top: 8px; }",
  ".forma.tarjeta h2 { margin-bottom: 10px; }",
  ".pon-logo { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }",
  ".pon-logo .muestra { width: 190px; height: 96px; background: #fff; border: 1px dashed var(--borde); border-radius: 6px; display: grid; place-items: center; padding: 8px; }",
  ".pon-logo .muestra img { max-width: 172px; max-height: 78px; }",
  ".pon-logo .menor { margin-top: 8px; }",
  "#elige-logo { position: absolute; width: 1px; height: 1px; opacity: 0; }",
  ".boton:has(#elige-logo:focus-visible) { outline: 3px solid var(--azul); outline-offset: 2px; }",
  ".paletas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }",
  ".paletas button { border: 1px solid var(--borde); background: #fff; border-radius: 6px; padding: 6px 6px 8px; cursor: pointer; font-size: 14px; }",
  ".paletas button:hover { border-color: var(--berenjena); }",
  ".paletas button[aria-pressed=true] { border-color: var(--berenjena); box-shadow: 0 0 0 2px var(--berenjena); font-weight: 700; }",
  ".paletas i { display: block; height: 38px; border-radius: 3px; margin-bottom: 6px; }",
  ".campo input[type=color] { padding: 4px; cursor: pointer; }",
  ".previa { position: sticky; top: 76px; } .previa h2 { font-size: 21px; margin-bottom: 12px; } .previa > .menor { margin-top: 12px; }",
  ".papel.chico { font-size: 14px; } .papel.chico .cab { padding: 16px 18px; gap: 10px; } .papel.chico .cab b { font-size: 21px; } .papel.chico .logo { max-width: 150px; max-height: 60px; }",
  ".papel.chico .portada { height: 120px; } .papel.chico .portada .escena { height: 100%; } .papel.chico .portada h1 { position: absolute; left: 18px; bottom: 14px; font-size: 30px; padding: 0; } .papel.chico .int { padding: 6px 18px 18px; } .papel.chico .total b { font-size: 24px; margin: 0; }",
  "",
  "/* Cotización para el cliente */",
  ".papel { max-width: 800px; margin: 0 auto; background: #fff; overflow: hidden; box-shadow: 0 0 0 1px var(--linea); print-color-adjust: exact; -webkit-print-color-adjust: exact; }",
  ".papel .cab { display: flex; justify-content: space-between; gap: 20px; padding: 26px 40px 20px; }",
  ".papel .cab > div { min-width: 0; overflow-wrap: anywhere; } .papel .cab > div:last-child { flex: none; }",
  ".papel { border-top: 8px solid var(--rosa); } .papel .logo { display: block; max-width: 240px; max-height: 100px; margin-bottom: 10px; }",
  ".papel .cab b { font: 800 28px/1.1 var(--titulo); }",
  ".papel .portada { height: 260px; position: relative; background: var(--c); }",
  ".papel .portada h1 { position: absolute; left: 40px; bottom: 26px; color: #fff; font-size: 48px; font-weight: 800; line-height: 1.02; max-width: 340px; }",
  ".papel .int { padding: 14px 40px 36px; }",
  ".papel dl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin: 12px 0 28px; }",
  ".papel dt, .datos dt { color: var(--suave); font-size: 14px; }",
  ".papel dd, .datos dd { font-weight: 600; }",
  ".papel .serv { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 16px; padding: 12px 0; border-top: 1px solid var(--linea); align-items: center; break-inside: avoid; }",
  ".papel .total { display: flex; justify-content: space-between; align-items: flex-end; border-top: 4px solid var(--berenjena); padding: 14px 0 0; gap: 14px; break-inside: avoid; }",
  ".papel .total b { font: 800 40px/1 var(--titulo); display: block; margin-bottom: 4px; }",
  ".papel .notas { white-space: pre-line; margin-top: 28px; }",
  ".papel h2 { font-size: 23px; margin-bottom: 10px; }",
  ".datos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }",
  "",
  "/* Itinerario del viajero */",
  ".viajero dl { display: flex; flex-wrap: wrap; gap: 8px 30px; margin: 10px 0 0; } .viajero dl.resumen { display: grid; margin: 12px 0 28px; }",
  ".viajero .resumen dt + dd .menor { font-weight: 400; }",
  ".dia { border-top: 4px solid var(--c); padding: 12px 0 6px; margin-bottom: 14px; }",
  ".dia > header { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; margin-bottom: 12px; break-after: avoid; } .dia h3 { font-size: 21px; } .dia > header span { font-weight: 600; color: var(--c); white-space: nowrap; }",
  ".dia.es-hoy > header span { background: var(--c); color: #fff; border-radius: 4px; padding: 1px 10px; }",
  ".dia ol { list-style: none; margin: 0; padding: 0; }",
  ".dia li { display: grid; grid-template-columns: 74px 26px minmax(0, 1fr); gap: 14px; padding: 0 0 20px; break-inside: avoid; overflow-wrap: anywhere; }",
  ".dia time { font: 700 20px/1.25 var(--titulo); font-variant-numeric: tabular-nums; } .dia time .menor { font: 400 14px/1.3 Asap, sans-serif; }",
  ".dia li { align-items: start; } .dia .redondo { color: var(--c); } .dia h4 { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; }",
  ".donde { margin-top: 8px; } .indica { margin-top: 8px; white-space: pre-line; color: var(--gris); }",
  ".clave-res { font-weight: 700; letter-spacing: .04em; }",
  ".pase { display: flex; align-items: center; gap: 22px; margin: 8px 0 2px; } .pase svg { width: 26px; height: 26px; color: var(--c); flex: none; } .pase > div { min-width: 0; }",
  ".pase b { display: block; font: 800 27px/1.1 var(--titulo); } .pase span { font-weight: 600; } .pase small { margin-left: 6px; font-weight: 400; font-size: 14px; color: var(--suave); }",
  ".libre { color: var(--gris); padding: 2px 0 16px 114px; }",
  ".bloque { margin-top: 30px; break-inside: avoid; } .bloque .serv { grid-template-columns: 26px minmax(0, 1fr); align-items: start; } .bloque ul { margin: 0; padding: 0; list-style: none; }",
  ".llevar { columns: 2; column-gap: 30px; } .llevar li { position: relative; padding: 5px 0 5px 32px; break-inside: avoid; } .llevar li::before { content: \"\"; position: absolute; left: 0; top: 7px; width: 14px; height: 14px; border: 2px solid var(--c); border-radius: 3px; }",
  ".consejos li { padding: 8px 0; border-top: 1px solid var(--linea); } .ayuda .boton { margin-top: 12px; }",
  ".traer { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; background: #fff; border-radius: 6px; padding: 12px 14px; margin-bottom: 16px; }",
  ".fecha-parte { font-size: 18px; margin: 16px 0 4px; } .partes { list-style: none; margin: 0; padding: 0; }",
  ".partes li { display: grid; grid-template-columns: 58px 26px minmax(0, 1fr) auto; gap: 12px; padding: 11px 0; border-top: 1px solid var(--linea); align-items: start; overflow-wrap: anywhere; } .partes time { font-weight: 600; } .partes time .menor { font-weight: 400; } .partes .acciones { flex-wrap: nowrap; gap: 6px; }",
  ".sugeridos { display: flex; flex-wrap: wrap; gap: 8px; } .sugeridos button { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--borde); background: #fff; border-radius: 5px; padding: 5px 10px; cursor: pointer; font-size: 14px; } .sugeridos button:hover { border-color: var(--berenjena); } .sugeridos svg { width: 14px; height: 14px; }",
  "/* Planes */",
  ".precio-plan { display: flex; align-items: baseline; gap: 8px; } .precio-plan b { font: 800 26px/1.1 var(--titulo); } .partes.de-plan li { grid-template-columns: 26px minmax(0, 1fr) auto; }",
  ".pdf-listo { margin: 16px 0 12px; } .pestanas { margin-bottom: 22px; }",
  "/* Recordatorios */",
  ".recado { border-top: 3px solid var(--berenjena); padding: 16px 0 24px; } .recado header { display: flex; gap: 12px; } .recado h2 { font-size: 21px; } .recado h2 a { color: inherit; } .recado .acciones { padding-left: 38px; }",
  ".burbuja { white-space: pre-line; overflow-wrap: anywhere; background: var(--menta); border-radius: 4px 14px 14px 14px; padding: 12px 16px; margin: 12px 0 14px 38px; max-width: 62ch; }",
  "",
  "/* Finanzas */",
  ".grande { font: 800 25px/1.1 var(--titulo); } .revisar-fin { background: var(--ambarf); justify-content: flex-start; flex-wrap: nowrap; margin-bottom: 26px; } .revisar-fin svg { flex: none; color: var(--ambar); }",
  ".arriba-suelta { margin-top: 26px; } .tabla td .quien > .ico + div, .tabla td .quien > .redondo + div { min-width: 130px; } .nota-fin { margin-top: 26px; max-width: 80ch; }",
  "",
  "@media (max-width: 1340px) {",
  "  .menu { grid-column: 1 / -1; overflow-x: auto; margin-left: 0; } .cabeza { position: static; } .cabeza { grid-template-columns: minmax(0, 1fr) auto; } .yo { grid-row: 1; grid-column: 2; } .busca { grid-row: 2; grid-column: 1; justify-self: start; } .atajos { grid-row: 2; grid-column: 2; padding: 0; } .menu { grid-row: 3; }",
  "}",
  "@media (max-width: 1120px) {",
  "  .r2, .r32 { grid-template-columns: minmax(0, 1fr); } .columnas { grid-template-columns: repeat(4, 240px); overflow-x: auto; }",
  "  .boleto h1, .boleto h2 { font-size: 36px; }",
  "  .cifras { gap: 18px 24px; } .cifra b { font-size: 26px; } .cifra b.larga { font-size: 19px; line-height: 1.5; }",
  "}",
  "@media (max-width: 1000px) {",
  "  .boleto .vista { padding: 0; min-height: 0; } .boleto .vista .escena { position: static; width: 100%; -webkit-mask-image: none; mask-image: none; height: 150px; } .boleto .vista > div { padding: 14px 18px 20px; max-width: none; }",
  "}",
  "@media (max-width: 800px) {",
  "  :root { --lado: 16px; }",
  "  .cabeza { grid-template-columns: minmax(0, 1fr) auto; gap: 11px 14px; padding-top: 12px; }",
  "  .marca { font-size: 25px; } .yo { grid-row: 1; grid-column: 2; } .yo span { display: none; }",
  "  .busca { grid-column: 1 / -1; max-width: none; } .atajos { grid-row: 3; grid-column: 1 / -1; justify-content: space-between; } .menu { grid-row: 4; margin: 0 -16px; padding: 0 8px; } .menu a { padding: 10px 13px 11px; }",
  "  .contenido { padding-top: 22px; padding-bottom: 50px; }",
  "  .encabezado { margin-bottom: 20px; } .encabezado h1 { font-size: 34px; } .saludo h1 { font-size: 25px; }",
  "  .forma { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
  "  .cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 18px; margin-bottom: 30px; } .cifra b { font-size: 25px; } .cifra b.larga { font-size: 20px; }",
  "  .boleto { grid-template-columns: minmax(0, 1fr); margin-bottom: 30px; } .boleto h1, .boleto h2 { font-size: 38px; }",
  "  .talon .cuenta small { display: block; margin: 4px 0 0; }",
  "  .talon { padding: 20px 18px; } .talon .cuenta { padding-right: 96px; min-height: 40px; } .talon .menor + .cuenta { padding-right: 0; margin-top: 24px !important; min-height: 0; } .talon::before { left: 0; right: 0; top: -5px; bottom: auto; width: auto; height: 10px; background-size: 15px 10px; }",
  "  .tag.colgada { position: absolute; right: 18px; top: 18px; margin: 0; width: 84px; height: 40px; font-size: 21px; }",
  "  .tareas a { gap: 11px; } .tarjeta { padding: 18px 16px; } .tarjeta > .tabla + .cuerpo { padding: 16px; }",
  "  .campo input, .campo select, .campo textarea, .busca input { font-size: 16px; }",
  "  .entrada { grid-template-columns: 1fr; grid-template-rows: 220px 1fr; } .entrada .cuerpo { align-self: start; } .entrada h1 { font-size: 38px; }",
  "  .papel .cab, .papel .int { padding-left: 20px; padding-right: 20px; } .papel dl { grid-template-columns: 1fr 1fr; }",
  "  .paletas { grid-template-columns: 1fr 1fr; } .previa { position: static; } .marca .logo { height: 44px; max-width: 96px; } .marca .logo:only-child { max-width: 180px; } .marca .logo + span { font-size: 20px; }",
  "  .papel .portada { height: auto; } .papel .portada .escena { height: 170px; } .papel .portada h1 { position: static; padding: 6px 20px 20px; font-size: 40px; max-width: none; } .papel .total b { font-size: 26px; } .papel .cab { flex-direction: column; gap: 12px; } .papel .cab > div:last-child { text-align: left !important; }",
  "  .panel { left: 0; right: 0; bottom: 0; width: auto; max-width: none; border-radius: 14px 14px 0 0; padding-bottom: max(10px, env(safe-area-inset-bottom)); max-height: 82vh; }",
  "  .panel-fondo { display: block; position: fixed; inset: 0; z-index: 54; background: rgba(43,15,46,.55); }",
  "  .panel-titulo { display: block; font: 700 21px/1.2 var(--titulo); padding: 14px 16px 4px; } .panel-fecha .panel-titulo { padding: 6px 4px 6px; }",
  "  .panel-lista ul { max-height: none; flex: 1; } .panel li { padding: 13px 10px; } .panel-busca input, .ctl .elige, .ctl .fecha, .ctl .monto { font-size: 16px; }",
  "  .dias button { height: 46px; } .marca svg { width: 34px; height: 34px; } .periodo .empuja { margin: 0; }",
  "  .burbuja { margin-left: 0; } .recado .acciones { padding-left: 0; } .dia li { grid-template-columns: 26px minmax(0, 1fr); gap: 4px 12px; } .dia time { grid-column: 2; grid-row: 1; } .dia .redondo { grid-row: 1; } .dia li > div { grid-column: 2; } .libre { padding-left: 38px; } .llevar { columns: 1; } .pase { gap: 14px; } .pase b { font-size: 23px; }",
  "  .partes li { grid-template-columns: 26px minmax(0, 1fr); gap: 2px 12px; } .partes time { grid-column: 2; grid-row: 1; } .partes .redondo { grid-row: 1; } .partes li > div { grid-column: 2; }",
  "  .barras .col { width: 16px; } .provs { grid-template-columns: minmax(0, 1fr); }",
  "}",
  "@media print {",
  "  @page { margin: 12mm; }",
  "  .cabeza, .no-imprimir, #globo, .aviso, #trabajando, #tip { display: none !important; }",
  "  .contenido { padding: 0; } .papel { box-shadow: none; max-width: none; }",
  "  .papel .logo { max-height: 72px; } .papel .portada { height: 215px; } .papel .cab { padding-top: 20px; } .papel .int { padding-bottom: 0; } .papel dl { margin-bottom: 18px; } .papel .notas { margin-top: 20px; }",
  "  #app { min-height: 0; } .viajero .portada { height: 170px; } .dia li { padding-bottom: 14px; } .dia { margin-bottom: 8px; } .bloque { margin-top: 20px; }",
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
  "/** Nombre, logo y colores; doGet los escribe aquí. */",
  "var MARCA = /*marca*/null;",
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
  "  var precio = suma(s, function (x) { return r2(x.cantidad * x.precio_unitario); }), costo = suma(s, function (x) { return r2(x.cantidad * (x.costo_unitario || 0)); });",
  "  return Object.assign({}, c, { cliente: nombreDe('clientes', c.cliente_id), precio: precio, costo: costo, margen: r2(precio - costo), pct: precio > 0 ? Math.round((precio - costo) / precio * 1000) / 10 : null });",
  "}",
  "function verRes(r) {",
  "  var e = uno('expedientes', r.expediente_id), pagado = suma(de('pagos_proveedor', 'reserva_id', r.id), function (p) { return p.monto; });",
  "  return Object.assign({}, r, { exp: e, proveedor: nombreDe('proveedores', r.proveedor_id), pagado: pagado, costo: r.costo || 0, comision: r.comision || 0, saldo: r2((r.costo || 0) - pagado), utilidad: r2(r.precio - (r.costo || 0) + (r.comision || 0)) });",
  "}",
  "function verExp(e) {",
  "  var res = de('reservas', 'expediente_id', e.id).map(verRes), pagado = suma(de('pagos_cliente', 'expediente_id', e.id), function (p) { return p.monto; });",
  "  var costo = suma(res.filter(function (r) { return r.estado !== 'cancelada'; }), function (r) { return r.costo; });",
  "  var comision = suma(res.filter(function (r) { return r.estado !== 'cancelada'; }), function (r) { return r.comision; });",
  "  return Object.assign({}, e, { cliente: nombreDe('clientes', e.cliente_id), comision: comision, pagado: pagado, saldo: r2(e.total - pagado), costo: costo, pagadoProv: suma(res, function (r) { return r.pagado; }), utilidad: r2(e.total - costo + comision) });",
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
  "  ['europa', /europa|madrid|paris|roma|italia|espana|compostela|francia|londres|barcelona|lisboa|berlin|praga|grecia|atenas|amsterdam|viena/],",
  "  ['playa', /cancun|playa|cabos|vallarta|huatulco|riviera|tulum|cozumel|acapulco|mazatlan|caribe|holbox|isla|punta cana|habana|cuba|hawai|miami|ixtapa|veracruz|manzanillo|crucero|nayarit|cartagena/],",
  "  ['colonial', /oaxaca|merida|guanajuato|queretaro|puebla|san miguel|morelia|zacatecas|taxco|patzcuaro|chiapas|san cristobal|campeche|valladolid|tequila|cusco|antigua/],",
  "  ['montana', /barrancas|chihuahua|canada|banff|vancouver|patagonia|bariloche|suiza|alpes|nieve|vail|aspen|colorado|monta|sierra|valle de bravo/],",
  "  ['ciudad', /nueva york|york|cdmx|ciudad de mexico|monterrey|guadalajara|chicago|las vegas|angeles|houston|dallas|toronto|san francisco|dubai|buenos aires|bogota|santiago|sao paulo/]",
  "];",
  "function claseDestino(d) { var t = plano(d); for (var i = 0; i < CLASES_DESTINO.length; i++) if (CLASES_DESTINO[i][1].test(t)) return CLASES_DESTINO[i][0]; return 'mundo'; }",
  "",
  "/** Colores de cada clase de destino: fondo, líneas y figura. El mismo color sigue al viaje en etiquetas, calendario y tarjetas. */",
  "var COLORES = {",
  "  playa: ['#0f55b0', '#22a7dd', '#ffc21a'], colonial: ['#b02a12', '#f07a1c', '#ffd64f'], europa: ['#4b2a8c', '#8b63d9', '#ffb9cf'], asia: ['#b5002b', '#f2566a', '#ffffff'],",
  "  montana: ['#17633a', '#4eae5b', '#ffe06a'], ciudad: ['#2b0f2e', '#7d3f86', '#ffc21a'], parque: ['#086d70', '#2fc0b4', '#ff9cc7'], mundo: ['#d4006a', '#ff7bb5', '#ffc21a']",
  "};",
  "/** Silueta de cada clase, apoyada abajo y a la derecha de un lienzo de 400 x 160, y lo que se dibuja encima. */",
  "var FIGURAS = {",
  "  playa: ['M303 160C305 130 308 112 316 92L323 94C317 114 315 134 316 160zM319 94C300 74 280 78 268 98C284 90 302 90 319 94zM319 94C296 88 278 100 276 122C290 106 304 98 319 94zM319 94C312 66 290 56 270 64C290 68 306 78 319 94zM319 94C326 66 348 56 368 66C348 70 332 80 319 94zM319 94C338 76 360 82 370 104C354 94 336 92 319 94zM319 94C340 90 356 104 356 126C346 108 334 100 319 94z', ''],",
  "  colonial: ['M254 160V92H258V78Q269 62 280 78V92H284V104Q310 58 336 104V92H340V78Q351 62 362 78V92H366V160z', '<path d=\"M300 160V134Q310 120 320 134V160zM265 98h8v14h-8zM347 98h8v14h-8zM303 100a7 7 0 1 0 14 0 7 7 0 1 0-14 0zM254 118h112v4H254z\"/>'],",
  "  europa: ['M306 60H314L320 104H326V110H322Q328 140 344 160H326Q318 138 310 138T294 160H276Q292 140 298 110H294V104H300z', '<path d=\"M303 90h14l1 5h-16zM298 117h24l1 5h-26z\"/>'],",
  "  asia: ['M307 48H313V62Q326 74 346 76L340 84H332V96Q346 106 360 107L353 116H340V128Q356 138 374 139L366 149H350V160H270V149H254L246 139Q264 138 280 128V116H267L260 107Q274 106 288 96V84H280L274 76Q294 74 307 62z', '<path d=\"M288 84h44v5h-44zM280 116h60v5h-60zM270 149h80v4h-80zM303 160v-9h14v9z\"/>'],",
  "  montana: ['M222 160L270 92L288 116L322 62L384 160z', '<path d=\"M322 62L303 92L313 88L321 98L330 88L341 92zM270 92L259 107L267 105L273 111L282 108z\"/>'],",
  "  ciudad: ['M248 160V104H270V84H292V160zM292 160V66H300V54H306V66H324V160zM324 160V96L350 84V160zM350 160V114H374V160z', '<path d=\"M299 74h6v8h-6zM311 74h6v8h-6zM299 90h6v8h-6zM311 90h6v8h-6zM299 106h6v8h-6zM311 106h6v8h-6zM299 122h6v8h-6zM311 122h6v8h-6zM255 112h8v6h-8zM255 126h8v6h-8zM277 94h8v6h-8zM277 110h8v6h-8zM277 126h8v6h-8zM333 106h8v6h-8zM333 120h8v6h-8zM333 134h8v6h-8zM358 124h8v6h-8zM358 138h8v6h-8z\"/>'],",
  "  parque: ['M264 104a46 46 0 1 0 92 0 46 46 0 1 0-92 0zM304 104L288 160H298L310 118L322 160H332L316 104z', '<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"3.500\"><circle cx=\"310\" cy=\"104\" r=\"36\"/><path d=\"M310 68v72M274 104h72M284.500 78.500l51 51M335.500 78.500l-51 51\"/></g><circle cx=\"310\" cy=\"104\" r=\"7\"/>'],",
  "  mundo: ['M306 58Q312 46 318 58V88L364 116V127L318 113V139L331 149V157L312 151L293 157V149L306 139V113L260 127V116L306 88z', '<path d=\"M308 64q4-6 8 0v5h-8z\"/>']",
  "};",
  "/** Cartel del destino: la silueta y su eco en líneas concéntricas. */",
  "function escena(destino) {",
  "  var k = claseDestino(destino), c = COLORES[k], f = FIGURAS[k], eco = '';",
  "  for (var i = 10; i > 0; i--) eco += '<path d=\"' + f[0] + '\" stroke-width=\"' + i * 15 + '\" stroke=\"' + c[i % 2 ? 0 : 1] + '\"/>';",
  "  return '<svg class=\"escena\" viewBox=\"0 0 400 160\" preserveAspectRatio=\"xMaxYMax slice\" aria-hidden=\"true\" style=\"background:' + c[0] + ';color:' + c[0] + '\"><g fill=\"none\" stroke-linejoin=\"round\">' + eco + '</g><path d=\"' + f[0] + '\" fill=\"' + c[2] + '\"/><g fill=\"currentColor\">' + f[1] + '</g></svg>';",
  "}",
  "function tinta(destino) { var c = COLORES[claseDestino(destino)]; return '--c:' + c[0] + ';--d:' + c[1] + ';--e:' + c[2]; }",
  "",
  "/** Claves de aeropuerto o ciudad, las mismas que usan aerolíneas y operadores. */",
  "var CLAVES = {",
  "  cancun: 'CUN', 'playa del carmen': 'CUN', 'riviera maya': 'CUN', tulum: 'TQO', cozumel: 'CZM', 'los cabos': 'SJD', 'cabo san lucas': 'SJD', 'la paz': 'LAP', 'puerto vallarta': 'PVR', vallarta: 'PVR', mazatlan: 'MZT', huatulco: 'HUX', 'puerto escondido': 'PXM', acapulco: 'ACA', ixtapa: 'ZIH', zihuatanejo: 'ZIH',",
  "  oaxaca: 'OAX', merida: 'MID', 'ciudad de mexico': 'MEX', cdmx: 'MEX', guadalajara: 'GDL', monterrey: 'MTY', tijuana: 'TIJ', queretaro: 'QRO', leon: 'BJX', 'san miguel de allende': 'BJX', guanajuato: 'BJX', puebla: 'PBC', veracruz: 'VER', villahermosa: 'VSA', tuxtla: 'TGZ', 'san cristobal': 'TGZ', chiapas: 'TGZ', chihuahua: 'CUU', 'barrancas del cobre': 'CUU', zacatecas: 'ZCL', morelia: 'MLM',",
  "  'nueva york': 'NYC', orlando: 'MCO', disney: 'MCO', miami: 'MIA', 'las vegas': 'LAS', 'los angeles': 'LAX', 'san francisco': 'SFO', chicago: 'CHI', houston: 'HOU', dallas: 'DFW', 'san antonio': 'SAT', toronto: 'YTO', vancouver: 'YVR', montreal: 'YMQ', 'la habana': 'HAV', 'punta cana': 'PUJ', panama: 'PTY', bogota: 'BOG', cartagena: 'CTG', medellin: 'MDE', lima: 'LIM', cusco: 'CUZ', 'buenos aires': 'BUE', santiago: 'SCL', 'santiago de compostela': 'SCQ', 'santiago de cuba': 'SCU', 'rio de janeiro': 'RIO',",
  "  madrid: 'MAD', barcelona: 'BCN', paris: 'PAR', roma: 'ROM', londres: 'LON', amsterdam: 'AMS', berlin: 'BER', lisboa: 'LIS', atenas: 'ATH', estambul: 'IST', venecia: 'VCE', milan: 'MIL', florencia: 'FLR', praga: 'PRG', viena: 'VIE', dubai: 'DXB', 'el cairo': 'CAI', tokio: 'TYO', kioto: 'OSA', osaka: 'OSA', seul: 'SEL', bangkok: 'BKK', bali: 'DPS', singapur: 'SIN'",
  "};",
  "/** La clave de la primera ciudad que se mencione. Si no se conoce, vacío: nunca se inventa una. */",
  "function claveDestino(destino) {",
  "  var t = ' ' + plano(destino).replace(/[^a-z0-9ñ]+/g, ' ') + ' ', donde = 1e9, largo = 0, r = '';",
  "  Object.keys(CLAVES).forEach(function (k) { var i = t.indexOf(' ' + k + ' '); if (i >= 0 && (i < donde || (i === donde && k.length > largo))) { donde = i; largo = k.length; r = CLAVES[k]; } });",
  "  return r;",
  "}",
  "/** Etiqueta de equipaje con la clave del destino. */",
  "function etiqueta(destino, clase) { return '<span class=\"tag ' + (clase || '') + '\" style=\"' + tinta(destino) + '\" aria-hidden=\"true\">' + (claveDestino(destino) || icono('vuelo')) + '</span>'; }",
  "/** Marca del sistema mientras la agencia pone su logo: un avión con su eco. Es el mismo dibujo de icono/favicon.svg. */",
  "var AVION = 'M32 9C34.6 9 36 13 36 17V25L55 37V42L36 36.5V47L42 52V55.5L32 52.8L22 55.5V52L28 47V36.5L9 42V37L28 25V17C28 13 29.4 9 32 9Z';",
  "var SELLO = '<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\"><g transform=\"rotate(45 32 32)\" stroke-linejoin=\"round\"><path d=\"' + AVION + '\" style=\"fill:var(--eco);stroke:var(--eco)\" stroke-width=\"9\"/><path d=\"' + AVION + '\" style=\"fill:var(--cempa);stroke:var(--rosa)\" stroke-width=\"3.5\" paint-order=\"stroke\"/></g></svg>';",
  "// ===== Piezas =====",
  "var ICO = {",
  "  tablero: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', clientes: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.850M16 4.200a3.500 3.500 0 0 1 0 6.600',",
  "  cotizaciones: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6', expedientes: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', reservas: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',",
  "  pagos: 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01', proveedores: 'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2',",
  "  vuelo: 'M10.500 13.500L3 11l1.500-1.500 7 .5L16 5.500c1-1 3-1.500 3.500-1s0 2.500-1 3.500L14 12.500l.5 7L13 21l-2.500-7.500zM10.500 13.500L6 18M3.500 17L7 20.500', hotel: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4',",
  "  traslado: 'M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10zM4 11h16M7 16v3M17 16v3M8 13.500h.01M16 13.500h.01', tour: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5', seguro: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',",
  "  flecha: 'M6 9l6 6 6-6', calendario: 'M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5', atras: 'M15 5l-7 7 7 7', adelante: 'M9 5l7 7-7 7',",
  "  otro: 'M12 4l2.300 5 5.700.6-4.200 3.800 1.200 5.600-5-2.900L7 19l1.200-5.600L4 9.600 9.700 9z', alerta: 'M12 4L2.500 20h19zM12 10v4M12 17h.01', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2', bien: 'M5 13l4 4L19 7', punto: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',",
  "  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4', mas: 'M12 5v14M5 12h14', pasaporte: 'M6 3h12v18H6zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 17h6', pastel: 'M4 20h16v-8H4zM4 15c2 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 2 2 4 0M12 12V8M12 5v.01',",
  "  sube: 'M4 17l6-6 4 4 6-8M15 7h5v5', chat: 'M4 20l1.500-4A8 8 0 1 1 8 18.500z', tel: 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1', correo: 'M3 6h18v12H3zM3 7l9 7 9-7'",
  "};",
  "ICO.aerolinea = ICO.vuelo; ICO.operador = ICO.tour; ICO.transporte = ICO.traslado;",
  "function icono(n) { return '<svg class=\"ico\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"' + (ICO[n] || ICO.otro) + '\"/></svg>'; }",
  "function redondo(n) { return '<span class=\"redondo\">' + icono(n) + '</span>'; }",
  "function insignia(tipo, v) { return '<span class=\"insignia i-' + esc(v) + '\">' + esc(ETQ[tipo][v] || v) + '</span>'; }",
  "function opciones(lista, valor, vacio) {",
  "  var pares = Array.isArray(lista) ? lista : Object.keys(lista).map(function (k) { return [k, lista[k]]; });",
  "  return (vacio !== undefined ? '<option value=\"\">' + esc(vacio) + '</option>' : '') + pares.map(function (p) {",
  "    return '<option value=\"' + esc(p[0]) + '\"' + (p[2] ? ' data-detalle=\"' + esc(p[2]) + '\"' : '') + (p[0] === valor ? ' selected' : '') + '>' + esc(p[1]) + '</option>';",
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
  "function cifra(titulo, valor, detalle, ruta, color) {",
  "  valor = String(valor).replace(/\\.00$/, '');",
  "  var d = '<b class=\"' + (color || '') + (valor.length > 11 ? ' larga' : '') + '\">' + valor + '</b><span>' + titulo + '</span>' + (detalle ? '<small>' + detalle + '</small>' : '');",
  "  return ruta ? ir(ruta, d, 'cifra') : '<div class=\"cifra\">' + d + '</div>';",
  "}",
  "function proveedores() { return tabla('proveedores').slice().sort(por('nombre')).map(function (p) { return [p.id, p.nombre, ETQ.tipo_proveedor[p.tipo]]; }); }",
  "function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; }",
  "function corto(n) { n = Number(n) || 0; return n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + ' M' : n >= 1000 ? '$' + Math.round(n / 1000) + ' mil' : '$' + Math.round(n); }",
  "function pista(p) { return '<span class=\"pista\"><i class=\"' + (p >= 100 ? 'lista-ok' : '') + '\" style=\"width:' + p + '%\"></i></span>'; }",
  "function medidor(nombre, texto, p) { return '<div class=\"medidor\"><div><span>' + nombre + '</span><span class=\"menor\">' + texto + '</span></div>' + pista(p) + '</div>'; }",
  "function dias(a, b) { var f = function (x) { var p = x.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }; return Math.round((f(b) - f(a)) / 864e5); }",
  "function cuando(f) { var d = dias(hoy(), f); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d === -1 ? 'ayer' : d > 0 ? 'en ' + d + ' días' : 'hace ' + -d + ' días'; }",
  "function rango(x) {",
  "  if (x.fecha_inicio && x.fecha_fin) return fecha(x.fecha_inicio) + ' al ' + fecha(x.fecha_fin);",
  "  return x.fecha_inicio ? 'Sale ' + fecha(x.fecha_inicio) + ', regreso por definir' : x.fecha_fin ? 'Regresa ' + fecha(x.fecha_fin) + ', salida por definir' : 'Fechas por definir';",
  "}",
  "function breve(f) { if (!f) return 'Sin fecha'; var p = f.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); }",
  "function whats(tel) { var n = String(tel || '').split(/ext|[\\/,;]/i)[0].replace(/\\D/g, ''); if (n.length === 10) n = '52' + n; return n.length > 10 ? 'https://wa.me/' + n : ''; }",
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
  "    YO.rol === 'duena' && { t: 'Pagado a proveedores', v: pct(e.pagadoProv, e.costo) + '%', e: r.every(function (x) { return x.saldo <= 0; }) ? 'bien' : 'falta' },",
  "    { t: 'Pasaportes', v: mal ? plural(mal, 'por vencer', 'por vencer') : con + ' de ' + v.length, e: mal ? 'falta' : v.length && con === v.length ? 'bien' : 'nada' }",
  "  ].filter(Boolean);",
  "}",
  "function revisionHtml(e) { return '<ul class=\"revision\">' + revision(e).map(function (x) { return '<li class=\"' + x.e + '\">' + icono(x.e === 'bien' ? 'bien' : x.e === 'falta' ? 'alerta' : 'punto') + '<span>' + x.t + '</span><span>' + x.v + '</span></li>'; }).join('') + '</ul>'; }",
  "",
  "function porHacer() {",
  "  var h = hoy(), l = [], pon = function (nivel, destino, t, d, der, ruta, f) { l.push({ n: nivel, z: destino, t: t, d: d, r: der, a: ruta, f: f || '9999' }); };",
  "  porPagar().forEach(function (r) {",
  "    if (r.saldo > 0 && r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7)) pon(r.fecha_limite_pago < h ? 1 : 2, r.exp.destino, (r.fecha_limite_pago < h ? 'Pago vencido a ' : 'Pagar a ') + (r.proveedor || 'proveedor sin nombre'), r.descripcion + ', ' + r.exp.folio, dinero(r.saldo) + '<div class=\"' + (r.fecha_limite_pago < h ? 'rojo' : 'menor') + '\">' + cuando(r.fecha_limite_pago) + '</div>', 'expediente/' + r.expediente_id, r.fecha_limite_pago);",
  "  });",
  "  tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).forEach(function (e) {",
  "    if (e.saldo > 0 && e.fecha_inicio && e.fecha_inicio <= hoy(15)) pon(e.fecha_inicio <= hoy(3) ? 1 : 2, e.destino, 'Cobrar a ' + e.cliente, e.destino + ', ' + (e.fecha_inicio >= h ? 'sale ' : 'salió ') + cuando(e.fecha_inicio), dinero(e.saldo), 'expediente/' + e.id, e.fecha_inicio);",
  "    if (e.estado !== 'confirmado' || !e.fecha_inicio) return;",
  "    if (e.fecha_inicio >= h && e.fecha_inicio <= hoy(30)) reservasDe(e.id).forEach(function (r) { if (r.estado === 'pendiente') pon(e.fecha_inicio <= hoy(7) ? 1 : 2, e.destino, 'Confirmar ' + r.descripcion, e.cliente + ', sale ' + cuando(e.fecha_inicio), esc(r.proveedor), 'expediente/' + e.id, e.fecha_inicio); });",
  "    viajeros(e.id).forEach(function (p) { if (porVencer(p, e)) pon(2, e.destino, 'Revisar pasaporte de ' + p.nombre, e.destino + ', sale ' + cuando(e.fecha_inicio), 'Vence ' + breve(p.pasaporte_vence), 'cliente/' + e.cliente_id, e.fecha_inicio); });",
  "  });",
  "  // Un asesor no ve los costos: cuando agrega algo, le toca a la dueña ponerlo.",
  "  if (YO.rol === 'duena' && tabla('perfiles').length > 1) porPagar().forEach(function (r) { if (!r.costo && r.precio && r.exp.estado !== 'terminado') pon(2, r.exp.destino, 'Poner el costo de ' + r.descripcion, r.exp.folio + ', ' + r.exp.destino, 'Sin costo', 'expediente/' + r.expediente_id, r.exp.fecha_inicio); });",
  "  tabla('cotizaciones').forEach(function (c) {",
  "    if (c.estado === 'enviada' && c.vigencia && c.vigencia <= hoy(4)) pon(2, c.destino, 'Dar seguimiento a ' + nombreDe('clientes', c.cliente_id), c.folio + ' ' + c.destino, dinero(verCot(c).precio) + '<div class=\"menor\">' + (c.vigencia < h ? 'venció ' : 'vence ') + cuando(c.vigencia) + '</div>', 'cotizacion/' + c.id, c.vigencia);",
  "    if (c.estado === 'borrador') pon(3, c.destino, 'Terminar y enviar ' + c.folio, nombreDe('clientes', c.cliente_id) + ', ' + c.destino, dinero(verCot(c).precio), 'cotizacion/' + c.id);",
  "  });",
  "  return l.sort(function (a, b) { return a.n - b.n || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });",
  "}",
  "function tareasHtml(l) { return '<ul class=\"tareas\">' + l.map(function (x) { return '<li>' + ir(x.a, etiqueta(x.z) + '<div><b>' + esc(x.t) + '</b><span class=\"menor\">' + esc(x.d) + '</span></div><div class=\"der\">' + x.r + '</div>') + '</li>'; }).join('') + '</ul>'; }",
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
  "    var ancho = (b - a) / total * 100, texto = '<span><b>' + esc(e.destino.split(/[,:(]/)[0]) + '</b> ' + esc(e.cliente) + (e.estado === 'en_viaje' ? ', de viaje' : '') + '</span>';",
  "    // La barra mide lo que dura el viaje; el nombre va del lado donde hay espacio.",
  "    var caja = reves ? 'right:' + (100 - b / total * 100) + '%;left:0' : 'left:' + a / total * 100 + '%;right:0', zona = reves ? b / total * 100 : 100 - a / total * 100;",
  "    return '<div class=\"renglon\">' + ir('expediente/' + e.id, '<i style=\"width:' + ancho / zona * 100 + '%\"></i>' + texto, (e.estado === 'en_viaje' ? 'viajando ' : '') + (reves ? 'al-reves' : ''), 'style=\"' + tinta(e.destino) + ';' + caja + '\" data-tip=\"' + esc(e.folio + ' ' + e.destino + '\\n' + rango(e)) + '\"') + '</div>';",
  "  }).join('') + '</div></div>';",
  "}",
  "",
  "function boleto(e, titulo, acciones, nivel) {",
  "  var h = hoy(), sale = e.fecha_inicio, enViaje = e.estado === 'en_viaje' || (sale && sale <= h && e.fecha_fin >= h), d = sale ? dias(h, sale) : null;",
  "  var cuenta = e.estado === 'cancelado' ? 'Cancelado' : e.estado === 'terminado' ? 'Terminado' : enViaje ? 'Viajando' + (e.fecha_fin ? '<small>regresa ' + cuando(e.fecha_fin) + '</small>' : '') : d == null ? 'Sin fecha' : d < 0 ? 'Ya salió' : d === 0 ? 'Sale hoy' : d + '<small>' + (d === 1 ? 'día' : 'días') + ' para salir</small>';",
  "  return '<section class=\"boleto\" style=\"' + tinta(e.destino) + '\"><div class=\"vista\">' + escena(e.destino) + '<div><p>' + titulo + '</p><h' + nivel + '>' + esc(e.destino) + '</h' + nivel + '><p>' + ir('cliente/' + e.cliente_id, esc(e.cliente)) + ', ' + plural(viajeros(e.id).length, 'pasajero', 'pasajeros') + '<br>' + rango(e) + '</p><div class=\"acciones\">' + acciones + '</div></div></div>' +",
  "    '<div class=\"talon\">' + etiqueta(e.destino, 'colgada') + '<div class=\"cuenta\"' + (/^\\d/.test(cuenta) ? '' : ' style=\"font-size:30px\"') + '>' + cuenta + '</div>' + revisionHtml(e) + '</div></section>';",
  "}",
  "function tarjetaViaje(e) {",
  "  var r = reservasDe(e.id), ok = r.filter(function (x) { return x.estado === 'confirmada'; }).length;",
  "  return ir('expediente/' + e.id, '<div class=\"foto\">' + escena(e.destino) + etiqueta(e.destino) + '</div><div class=\"det\"><div><h3>' + esc(e.destino) + '</h3><p>' + esc(e.cliente) + '</p><p class=\"menor\">' + esc(e.folio) + ' ' + insignia('estado_expediente', e.estado) + '</p><p class=\"menor\">' + fecha(e.fecha_inicio) + (e.fecha_inicio && e.estado === 'confirmado' ? ', ' + cuando(e.fecha_inicio) : '') + '</p></div>' +",
  "    medidor('Cobrado', dinero(e.pagado) + ' de ' + dinero(e.total), pct(e.pagado, e.total)) + medidor('Reservas confirmadas', ok + ' de ' + r.length, pct(ok, r.length)) + '</div>', 'viaje', 'style=\"' + tinta(e.destino) + '\" data-busca=\"' + esc(plano([e.folio, e.cliente, e.destino].join(' '))) + '\"');",
  "}",
  "",
  "// ===== Pantallas =====",
  "var MENU = [['tablero', 'Tablero'], ['clientes', 'Clientes'], ['planes', 'Planes'], ['cotizaciones', 'Cotizaciones'], ['expedientes', 'Expedientes'], ['reservas', 'Reservas'], ['finanzas', 'Finanzas'], ['recordatorios', 'Recordatorios'], ['proveedores', 'Proveedores']];",
  "var filtros = {};",
  "",
  "var PANTALLAS = {",
  "  tablero: function () {",
  "    var duena = YO.rol === 'duena', h = hoy(), meses = ultimosMeses(6), vendidos = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp);",
  "    var delMes = function (m) { return vendidos.filter(function (e) { return String(local(e.creado_en)).slice(0, 7) === m; }); };",
  "    var ventas = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.total; }); }), util = meses.map(function (m) { return suma(delMes(m.clave), function (e) { return e.utilidad; }); });",
  "    var cambio = ventas[4] > 0 ? Math.round((ventas[5] - ventas[4]) / ventas[4] * 100) : null, cobrar = porCobrar(), pagar = porPagar().filter(function (r) { return r.saldo > 0; });",
  "    var semana = pagar.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); });",
  "    var abiertas = tabla('cotizaciones').filter(function (c) { return c.estado === 'borrador' || c.estado === 'enviada'; }).map(verCot);",
  "    var proxima = vigentes().filter(function (e) { return e.estado === 'confirmado' && e.fecha_inicio >= h; }).sort(por('fecha_inicio'))[0], tareas = porHacer();",
  "    var html = encabezado('Hola' + (sinNombre() ? '' : ', ' + esc((YO.nombre || '').split(' ')[0])), new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); }) + (tareas.length ? '. Tienes ' + plural(tareas.length, 'asunto por atender', 'asuntos por atender') + '.' : tabla('clientes').length ? '. Todo está al día.' : '')).replace('class=\"encabezado\"', 'class=\"encabezado saludo\"');",
  "    if (!tabla('clientes').length) return html + bienvenida();",
  "    if (proxima) html += boleto(proxima, 'Próxima salida', ir('expediente/' + proxima.id, 'Abrir expediente ' + esc(proxima.folio), 'boton sec'), 2);",
  "    html += '<div class=\"cifras\">' +",
  "      cifra('Ventas de ' + meses[5].largo, dinero(ventas[5]), cambio == null ? plural(delMes(meses[5].clave).length, 'viaje vendido', 'viajes vendidos') : '<span class=\"' + (cambio >= 0 ? 'sube' : 'baja') + '\" style=\"display:inline\">' + (cambio >= 0 ? '+' : '−') + Math.abs(cambio) + '%</span> contra ' + meses[4].largo, 'expedientes') +",
  "      (duena ? cifra('Utilidad de ' + meses[5].largo, dinero(util[5]), ventas[5] ? Math.round(util[5] / ventas[5] * 1000) / 10 + '% de lo vendido' : 'Sin ventas este mes', 'finanzas') : '') +",
  "      cifra('Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), plural(cobrar.length, 'viaje', 'viajes') + ' con saldo', duena ? 'finanzas/pagos' : 'expedientes') +",
  "      (duena ? cifra('Por pagar esta semana', dinero(suma(semana, function (r) { return r.saldo; })), 'de ' + dinero(suma(pagar, function (r) { return r.saldo; })) + ' en total', 'reservas/7') : '') + '</div>';",
  "    html += '<div class=\"rejilla r32 par separa\">' + tarjeta('Por atender', tareas.length ? tareasHtml(tareas.slice(0, 8)) + (tareas.length > 8 ? '<details><summary style=\"padding-top:10px\">Ver ' + (tareas.length - 8) + ' más</summary>' + tareasHtml(tareas.slice(8)) + '</details>' : '') : '<p class=\"vacio\">No hay pagos, cobros ni confirmaciones urgentes.</p>', 'abierta', false, '<small>Primero lo más urgente</small>') +",
  "      '<div class=\"rejilla\" style=\"align-content:start\">' + tarjeta('Cotizaciones abiertas', '<p style=\"font:800 25px/1.2 var(--titulo)\">' + dinero(suma(abiertas, function (c) { return c.precio; })) + '</p><p class=\"menor\" style=\"margin-bottom:8px\">en ' + plural(abiertas.length, 'propuesta', 'propuestas') + ' sin cerrar</p>' + lista(abiertas.sort(por('creado_en', true)).slice(0, 4).map(function (c) {",
  "        return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b><div class=\"menor\">' + esc(c.destino) + '</div></div><div>' + insignia('estado_cotizacion', c.estado) + '</div>', 'fila') + '</li>';",
  "      }), 'No hay propuestas abiertas.')) + cumples() + '</div></div>';",
  "    html += tarjeta('Calendario de viajes', agenda(), 'abierta separa', false, '<small>Próximos 60 días</small>');",
  "    var destinos = {}; vendidos.forEach(function (e) { var d = e.destino.split(/[,:(]/)[0].trim(); destinos[d] = (destinos[d] || 0) + e.total; });",
  "    html += '<div class=\"rejilla r2\">' + tarjeta('Ventas por mes', columnasMes(meses, [{ nombre: 'Ventas', valores: ventas }], meses.map(function (m, i) { return m.largo + '\\nVentas ' + dinero(ventas[i]) + (duena ? '\\nUtilidad ' + dinero(util[i]) : ''); })), '', false, '<small>Últimos seis meses</small>') +",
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
  "      return '<tr data-busca=\"' + esc(plano([c.nombre, c.telefono, c.correo].join(' '))) + '\">' + td('<div class=\"quien\"><div>' + ir('cliente/' + c.id, esc(c.nombre)) + '<div class=\"menor\">' + esc(c.telefono || c.correo || 'Sin contacto') + '</div></div></div>') +",
  "        td(prox ? '<div class=\"quien\">' + etiqueta(prox.destino) + '<div>' + esc(prox.destino) + '<div class=\"menor\">Sale ' + cuando(prox.fecha_inicio) + '</div></div></div>' : ult ? '<span class=\"menor\">Viajó a ' + esc(ult.destino) + '</span>' : '<span class=\"menor\">Sin viajes</span>') + td(v.length, 'num') + td(dinero(total), 'num') + td(saldo > 0 ? '<span class=\"ambar\">' + dinero(saldo) + '</span>' : '<span class=\"menor\">Al corriente</span>', 'num') + '</tr>';",
  "    });",
  "    var repiten = tabla('clientes').filter(function (c) { return de('expedientes', 'cliente_id', c.id).length > 1; }).length;",
  "    return encabezado('Clientes', 'Quiénes son, a dónde van y cuánto deben', ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton')) +",
  "      '<div class=\"cifras\">' + cifra('Clientes', filas.length, plural(tabla('pasajeros').length, 'pasajero registrado', 'pasajeros registrados')) + cifra('Con viaje próximo', conViaje, pct(conViaje, filas.length) + '% de tus clientes') + cifra('Han vuelto a comprar', repiten, 'dos viajes o más') + cifra('Deben', dinero(saldoT), 'entre todos sus viajes') + '</div>' +",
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
  "    return '<div class=\"encabezado\"><div class=\"quien\">' + '<div><h1>' + esc(c.nombre) + '</h1><p>' + [c.telefono, c.correo].filter(Boolean).map(esc).join(', ') + '</p></div></div><div class=\"acciones\">' + contacto(c) + ir('cotizacion-nueva/' + id, icono('mas') + 'Nueva cotización', 'boton') + '</div></div>' +",
  "      '<div class=\"cifras\">' + cifra('Ha comprado', dinero(suma(activos, function (e) { return e.total; })), plural(activos.length, 'viaje', 'viajes')) + cifra('Debe', dinero(saldo), saldo > 0 ? 'de viajes vendidos' : 'Está al corriente', '', saldo > 0 ? 'ambar' : '') +",
  "      cifra('Próximo viaje', prox ? esc(prox.destino.split(/[,:(]/)[0]) : 'Ninguno', prox ? 'Sale ' + cuando(prox.fecha_inicio) : 'Buen momento para proponerle uno', prox ? 'expediente/' + prox.id : '') + cifra('Llegó por', esc(c.canal_origen || 'Sin registrar'), 'Cliente desde ' + fecha(local(c.creado_en))) + '</div>' +",
  "      '<div class=\"rejilla r32\"><div class=\"rejilla\">' + (exps.length ? '<section><h2 style=\"font-size:19px;margin-bottom:12px\">Sus viajes</h2><div class=\"viajes\">' + exps.map(tarjetaViaje).join('') + '</div></section>' : '') +",
  "      tarjeta('Pasajeros', tablaHtml(['Nombre', 'Nacimiento', 'Pasaporte', 'Vence', ''], filasPax, 'Sin pasajeros.', 'editable') + '<div class=\"cuerpo\"><details' + (pendientes()['pax-nuevo'] ? ' open' : '') + '><summary>Agregar pasajero</summary>' +",
  "        forma('pax-nuevo', 'crearPasajero', { cliente_id: id }, 3, campo('Nombre', 'nombre', '', 'required', 'todo') + campoFecha('Nacimiento', 'fecha_nacimiento') + campo('Pasaporte', 'pasaporte_numero') + campoFecha('Vence', 'pasaporte_vence') + enviar('Agregar pasajero', 'sec')) + '</details>' +",
  "        '<p class=\"menor\" style=\"margin-top:10px\">En rojo, los pasaportes que vencen en menos de 6 meses.</p></div>', '', true) +",
  "      tarjeta('Cotizaciones', tablaHtml(['Folio', 'Destino', 'Estado', '>Precio', 'Fecha'], cots.map(function (q) {",
  "        return '<tr>' + td(ir('cotizacion/' + q.id, esc(q.folio)) + (q.version > 1 ? ' <span class=\"menor\">v' + q.version + '</span>' : ''), 'nr') + td('<div class=\"quien\">' + etiqueta(q.destino) + esc(q.destino) + '</div>') + td(insignia('estado_cotizacion', q.estado)) + td(dinero(q.precio), 'num') + td(fecha(local(q.creado_en)), 'nr') + '</tr>';",
  "      }), 'Sin cotizaciones.'), '', true) + '</div>' + tarjeta('Datos del cliente', formaCliente(c, 'editarCliente', 'Guardar cambios')) + '</div>';",
  "  },",
  "",
  "  cotizaciones: function () {",
  "    var duena = YO.rol === 'duena', modo = filtros.cotizaciones || 'columnas', l = tabla('cotizaciones').map(verCot).sort(por('creado_en', true)), h = hoy();",
  "    var de_ = function (e) { return l.filter(function (c) { return c.estado === e; }); }, total = function (x) { return suma(x, function (c) { return c.precio; }); };",
  "    var ab = de_('borrador').concat(de_('enviada')), cerr = de_('aceptada').length + de_('rechazada').length, vend = de_('aceptada'), porv = de_('enviada').filter(function (c) { return c.vigencia && c.vigencia <= hoy(4); });",
  "    var html = encabezado('Cotizaciones', 'De la primera propuesta al viaje vendido', ir('cotizacion-nueva', icono('mas') + 'Nueva cotización', 'boton')) +",
  "      '<div class=\"cifras\">' + cifra('En juego', dinero(total(ab)), plural(ab.length, 'propuesta abierta', 'propuestas abiertas')) + cifra('Se cierran', cerr ? pct(vend.length, cerr) + '%' : 'Sin datos', cerr ? vend.length + ' de ' + cerr + ' respondidas' : 'Aún no hay respuestas') +",
  "      (duena ? cifra('Margen promedio', total(vend) ? Math.round(suma(vend, function (c) { return c.margen; }) / total(vend) * 1000) / 10 + '%' : 'Sin datos', 'en las aceptadas') : '') + cifra('Por vencer', porv.length, 'enviadas, en 4 días o menos', '', porv.length ? 'ambar' : '') + '</div>' +",
  "      buscador('Folio, cliente o destino', fichas('cotizaciones', [['columnas', 'Por etapa'], ['tabla', 'En lista']], modo));",
  "    if (modo === 'tabla') return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Precio'].concat(duena ? ['>Margen'] : []), l.map(function (c) {",
  "      return '<tr data-busca=\"' + busca(c) + '\">' + td(ir('cotizacion/' + c.id, esc(c.folio)) + (c.version > 1 ? ' <span class=\"menor\">v' + c.version + '</span>' : ''), 'nr') + td('<div class=\"quien\">' + esc(c.cliente) + '</div>') + td('<div class=\"quien\">' + etiqueta(c.destino) + esc(c.destino) + '</div>') + td(fecha(c.fecha_inicio), 'nr') + td(insignia('estado_cotizacion', c.estado)) + td(dinero(c.precio), 'num') + (duena ? td(dinero(c.margen) + (c.pct != null ? '<div class=\"menor\">' + c.pct + '%</div>' : ''), 'num') : '') + '</tr>';",
  "    }), 'No hay cotizaciones.');",
  "    return html + '<div class=\"columnas\">' + [['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['aceptada', 'Aceptadas'], ['rechazada', 'Rechazadas']].map(function (k) {",
  "      var x = de_(k[0]), viva = k[0] === 'borrador' || k[0] === 'enviada', muestra = viva ? x : x.slice(0, 4);",
  "      return '<section class=\"columna\"><header><h2>' + k[1] + ' ' + x.length + '</h2><span class=\"menor\">' + corto(total(x)) + '</span></header><ul>' + (muestra.map(function (c) {",
  "        return '<li data-busca=\"' + busca(c) + '\">' + ir('cotizacion/' + c.id, '<div class=\"foto\">' + escena(c.destino) + '</div><div class=\"det\"><b>' + esc(c.destino) + '</b>' + esc(c.cliente) + '<div class=\"menor\">' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + ', ' + (c.fecha_inicio ? 'sale ' + breve(c.fecha_inicio) : 'sin fecha') + '</div><div class=\"pie\"><strong>' + dinero(c.precio) + '</strong><span class=\"menor\">' + (c.pct == null ? 'sin precio' : duena ? c.pct + '% margen' : '') + '</span></div>' +",
  "          (viva && c.vigencia ? '<div class=\"' + (c.vigencia < h ? 'rojo' : c.vigencia <= hoy(4) ? 'ambar' : 'menor') + '\">' + (c.vigencia < h ? 'Venció ' : 'Vence ') + cuando(c.vigencia) + '</div>' : '') + '</div>', 'cot') + '</li>';",
  "      }).join('') || '<li class=\"vacio\">Ninguna</li>') + '</ul>' + (x.length > muestra.length ? '<p class=\"menor\" style=\"padding:10px 5px 0\">Hay ' + (x.length - muestra.length) + ' más. Elige En lista para verlas.</p>' : '') + '</section>';",
  "    }).join('') + '</div>';",
  "  },",
  "",
  "  'cotizacion-nueva': function (cliente) {",
  "    var cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre, c.telefono || c.correo]; });",
  "    if (!cl.length) return encabezado('Nueva cotización') + tarjeta('Primero registra un cliente', '<p style=\"margin-bottom:12px\">Cada cotización es para un cliente.</p>' + ir('cliente-nuevo', icono('mas') + 'Nuevo cliente', 'boton'));",
  "    return encabezado('Nueva cotización', 'Después agregas los vuelos, hoteles y demás servicios.') + '<div style=\"max-width:800px\">' + tarjeta('Datos del viaje',",
  "      forma('cot-nueva', 'crearCotizacion', {}, 3, selector('Cliente', 'cliente_id', cl, cliente, 'Elige un cliente', 'todo', 'required') + camposViaje({ adultos: 2, menores: 0, vigencia: hoy(7) }) + enviar('Crear y agregar servicios'), 'data-despues=\"cotizacion\"')) + '</div>';",
  "  },",
  "",
  "  cotizacion: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var duena = YO.rol === 'duena', plan = c_plan(base), c = verCot(base), editable = c.estado === 'borrador' || c.estado === 'enviada', provs = proveedores(), gente = c.adultos + c.menores;",
  "    var servicios = de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')), e = de('expedientes', 'cotizacion_id', id)[0];",
  "    var botones = ir('imprimir/' + id, 'Vista para el cliente', 'boton sec') + (servicios.length ? botonPdf('cotizacion:' + id, 'PDF', 'boton sec') : '') + boton('Duplicar como nueva versión', 'duplicarCotizacion', { id: id }, null, 'data-despues=\"cotizacion\"');",
  "    if (c.estado === 'borrador') botones += boton('Marcar enviada', 'estadoCotizacion', { id: id, estado: 'enviada' });",
  "    if (editable) botones += boton('Rechazada', 'estadoCotizacion', { id: id, estado: 'rechazada' }, 'boton peligro');",
  "    if (c.estado === 'rechazada') botones += boton('Reabrir', 'estadoCotizacion', { id: id, estado: 'borrador' });",
  "    if (editable) botones += boton('Cliente aceptó', 'aceptarCotizacion', { id: id }, 'boton', 'data-despues=\"expediente\" data-confirma=\"¿El cliente aceptó? Se creará el expediente con una reserva por cada servicio.\"');",
  "    if (duena && servicios.length) botones += boton('Guardar como plan', 'guardarComoPlan', { id: id }, null, 'data-despues=\"plan\"');",
  "    if (e) botones += ir('expediente/' + e.id, 'Ver expediente ' + esc(e.folio), 'boton');",
  "    var no = editable ? '' : ' disabled', tipos = {};",
  "    servicios.forEach(function (s) { tipos[s.tipo] = (tipos[s.tipo] || 0) + s.cantidad * s.precio_unitario; });",
  "    var filas = servicios.map(function (s) {",
  "      var f = 'serv-' + s.id, a = ' form=\"' + f + '\"' + no + ' ';",
  "      return '<tr>' + td('<select' + a + 'name=\"tipo\" aria-label=\"Tipo\" style=\"min-width:88px\">' + opciones(ETQ.tipo_servicio, s.tipo) + '</select>') + td('<input' + a + 'name=\"descripcion\" aria-label=\"Descripción\" required value=\"' + esc(s.descripcion) + '\" title=\"' + esc(s.descripcion) + '\" style=\"min-width:190px\">') +",
  "        td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\">' + opciones(provs, s.proveedor_id, 'Sin proveedor') + '</select>') + td('<input' + a + 'name=\"fecha\" aria-label=\"Fecha\" type=\"date\" value=\"' + esc(s.fecha) + '\">') +",
  "        td('<input' + a + 'name=\"cantidad\" aria-label=\"Cantidad\" type=\"number\" step=\"any\" min=\"0.01\" required value=\"' + s.cantidad + '\" style=\"min-width:46px\">') + (!duena ? '' : td('<input' + a + 'name=\"costo_unitario\" aria-label=\"Costo unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.costo_unitario + '\" style=\"min-width:76px\">')) +",
  "        td('<input' + a + 'name=\"precio_unitario\" aria-label=\"Precio unitario\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + s.precio_unitario + '\" style=\"min-width:76px\">') + td(dinero(s.cantidad * s.precio_unitario), 'num') +",
  "        td(editable ? formaFila(f, 'editarServicio', s) + boton('Quitar', 'quitarServicio', { id: s.id }, 'liga tenue', 'data-confirma=\"¿Quitar este servicio de la cotización?\"') : '') + '</tr>';",
  "    });",
  "    var html = '<section class=\"boleto\" style=\"' + tinta(c.destino) + '\"><div class=\"vista\">' + escena(c.destino) + '<div><p>Cotización ' + esc(c.folio) + (c.version > 1 ? ', versión ' + c.version : '') + '</p><h1>' + esc(c.destino) + '</h1><p>Para ' + ir('cliente/' + c.cliente_id, esc(c.cliente)) + ', ' + personas(c) + '<br>' + rango(c) + '</p></div></div>' +",
  "      '<div class=\"talon\">' + etiqueta(c.destino, 'colgada') + '<p class=\"menor\">Precio al cliente</p><div class=\"cuenta\" style=\"font-size:32px;margin:3px 0\">' + dinero(c.precio) + '</div><p class=\"menor\">' + (gente && c.precio ? dinero(c.precio / gente) + ' por persona' : 'Agrega servicios para calcularlo') + '</p>' + (!duena ? '' : '<div class=\"partida\" style=\"margin:14px 0 8px\" data-tip=\"' + esc('Costo ' + dinero(c.costo) + '\\nMargen ' + dinero(c.margen)) + '\">' + (c.precio > 0 ? '<i style=\"width:' + pct(c.costo, c.precio) + '%\"></i><i class=\"dos\" style=\"flex:1\"></i>' : '') + '</div>' +",
  "      '<ul class=\"revision\" style=\"margin:0\"><li style=\"grid-template-columns:1fr auto\"><span>Costo con proveedores</span><span>' + dinero(c.costo) + '</span></li><li style=\"grid-template-columns:1fr auto\"><b class=\"' + (c.margen < 0 ? 'rojo' : '') + '\">Margen</b><span><b>' + dinero(c.margen) + '</b>' + (c.pct != null ? ' (' + c.pct + '%)' : '') + '</span></li></ul>') + '</div></section>';",
  "    html += pasos([['Borrador', 'borrador'], ['Enviada', 'enviada'], c.estado === 'rechazada' ? ['Rechazada', 'rechazada'] : ['Aceptada', 'aceptada'], ['Viaje creado', 'viaje']], c.estado === 'aceptada' ? 'viaje' : c.estado) + '<div class=\"acciones separa\">' + botones + '</div>' + (c.plan_id ? '<div class=\"traer\"><span>Sale del plan ' + (plan ? ir('plan/' + plan.id, esc(plan.nombre)) : 'que ya eliminaste') + '. El cliente ve un solo precio, sin desglose.' + (editable ? ' Si cambian las personas, vuelve a cotizar el plan para recalcularlo.' : '') + '</span></div>' : '');",
  "    html += tarjeta('Servicios', tablaHtml(['Tipo', 'Descripción', 'Proveedor', 'Fecha', '>Cant.'].concat(duena ? ['>Costo unit.'] : [], ['>Precio unit.', '>Subtotal', '']), filas, 'Agrega el primer servicio abajo.', 'editable') + (editable ? '<div class=\"cuerpo\">' +",
  "      forma('serv-nuevo', 'crearServicio', { cotizacion_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'hotel') + campo('Descripción', 'descripcion', '', 'required placeholder=\"Hotel 5 noches, todo incluido\"', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') +",
  "        campoFecha('Fecha', 'fecha', c.fecha_inicio) + campo('Cantidad', 'cantidad', 1, 'type=\"number\" step=\"any\" min=\"0.01\" required') + (duena ? campoDinero('Costo unitario', 'costo_unitario', '') : '') + campoDinero('Precio unitario', 'precio_unitario', '') + enviar(icono('mas') + 'Agregar servicio')) +",
  "      (provs.length ? '' : '<p class=\"menor\" style=\"margin-top:10px\">Da de alta tus proveedores en ' + ir('proveedores', 'Proveedores') + ' para elegirlos aquí.</p>') + '</div>' : ''), 'separa', true, '<small>' + plural(servicios.length, 'servicio', 'servicios') + '</small>');",
  "    html += '<div class=\"rejilla r32\">' + tarjeta('Datos del viaje', editable ? forma('cot-datos', 'editarCotizacion', { id: id, v: c.actualizado_en }, 3, camposViaje(c) + enviar('Guardar datos', 'sec')) :",
  "      '<dl class=\"datos\"><div><dt>Fechas</dt><dd>' + rango(c) + '</dd></div><div><dt>Pasajeros</dt><dd>' + personas(c) + '</dd></div><div style=\"grid-column:1/-1\"><dt>Notas</dt><dd style=\"white-space:pre-line;font-weight:400\">' + esc(c.notas || 'Sin notas') + '</dd></div></dl>') +",
  "      '<div class=\"rejilla\">' + tarjeta('En qué se va el precio', tendidas(Object.keys(tipos).map(function (t) { return [ETQ.tipo_servicio[t], tipos[t], dinero(tipos[t])]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Todavía no hay servicios.')) + versiones(c) + '</div></div>';",
  "    return html;",
  "  },",
  "",
  "  imprimir: function (id) {",
  "    var base = uno('cotizaciones', id); if (!base) return noEsta();",
  "    var c = verCot(base), a = uno('agencia', 'agencia') || {}, gente = c.adultos + c.menores, noches = c.fecha_inicio && c.fecha_fin ? dias(c.fecha_inicio, c.fecha_fin) : 0;",
  "    return '<div class=\"no-imprimir encabezado\" style=\"max-width:800px;margin:0 auto 14px\">' + ir('cotizacion/' + id, 'Volver a la cotización') + botonPdf('cotizacion:' + id, 'PDF para el cliente') + '</div>' + (sinAgencia() ? '<p class=\"no-imprimir error\" style=\"max-width:800px;margin:0 auto 14px\">Falta el teléfono de la agencia. ' + (YO.rol === 'duena' ? 'Ponlo en ' + ir('configuracion', 'Configuración') + ' antes de mandarla.' : 'Pide a la dueña que lo ponga en Configuración.') + '</p>' : '') +",
  "      '<article class=\"papel\">' + membrete(a, '<strong>Cotización ' + esc(c.folio) + (c.version > 1 ? ' v' + c.version : '') + '</strong><div class=\"menor\">' + fecha(local(c.creado_en)) + '</div>' + (c.vigencia ? '<div class=\"menor\">Vigente hasta ' + fecha(c.vigencia) + '</div>' : '') ) +",
  "      '<div class=\"portada\" style=\"' + tinta(c.destino) + '\">' + escena(c.destino) + '<h1>' + esc(c.destino) + '</h1></div><div class=\"int\"><dl><div><dt>Preparada para</dt><dd>' + esc(c.cliente) + '</dd></div><div><dt>Salida</dt><dd>' + (c.fecha_inicio ? fecha(c.fecha_inicio) : 'Por definir') + '</dd></div><div><dt>Regreso</dt><dd>' + (c.fecha_fin ? fecha(c.fecha_fin) : 'Por definir') + (noches > 0 ? '<div class=\"menor\" style=\"font-weight:400\">' + plural(noches, 'noche', 'noches') + '</div>' : '') + '</dd></div><div><dt>Viajan</dt><dd>' + personas(c) + '</dd></div></dl>' +",
  "      '<h2>Tu viaje incluye</h2>' + de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).map(function (s) {",
  "        return '<div class=\"serv\">' + redondo(s.tipo) + '<div><strong>' + esc(s.descripcion) + '</strong><div class=\"menor\">' + ETQ.tipo_servicio[s.tipo] + (s.fecha ? ', ' + fecha(s.fecha) : '') + (s.cantidad !== 1 ? ', cantidad ' + s.cantidad : '') + '</div></div><div class=\"num\">' + (c.plan_id ? '' : dinero(s.cantidad * s.precio_unitario)) + '</div></div>';",
  "      }).join('') + '<div class=\"total\"><div>' + (c.plan_id ? 'Precio del paquete' : 'Precio total') + (gente > 1 && c.precio ? '<br>' + dinero(c.precio / gente) + ' por persona en promedio' : '') + '</div><div style=\"text-align:right\"><b>' + dinero(c.precio) + '</b>pesos mexicanos</div></div>' + (c.notas ? '<div class=\"notas\"><h2>Antes de reservar</h2>' + esc(c.notas) + '</div>' : '') +",
  "      '<p class=\"menor\" style=\"margin-top:22px\">Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.</p></div></article>';",
  "  },",
  "",
  "  expedientes: function () {",
  "    var duena = YO.rol === 'duena', f = filtros.expedientes || 'activos', modo = filtros.vistaExp || 'tarjetas', todos = tabla('expedientes').map(verExp), h = hoy();",
  "    var grupo = { activos: function (e) { return e.estado === 'confirmado' || e.estado === 'en_viaje'; }, terminado: function (e) { return e.estado === 'terminado'; }, cancelado: function (e) { return e.estado === 'cancelado'; }, todos: function () { return true; } };",
  "    var l = todos.filter(grupo[f]).sort(por('fecha_inicio', f !== 'activos')), act = todos.filter(grupo.activos), viajando = act.filter(function (e) { return e.estado === 'en_viaje'; });",
  "    var html = encabezado('Expedientes', 'Los viajes vendidos. Se crean cuando el cliente acepta una cotización.') + '<div class=\"cifras\">' + cifra('Viajes activos', act.length, dinero(suma(act, function (e) { return e.total; })) + ' vendidos') + cifra('Viajando ahora', viajando.length, viajando.length ? esc(viajando.map(function (e) { return e.destino.split(/[,:(]/)[0]; }).join(', ')) : 'Nadie está de viaje') +",
  "      cifra('Salen en 30 días', act.filter(function (e) { return e.fecha_inicio >= h && e.fecha_inicio <= hoy(30); }).length, 'con reservas por revisar') + (duena ? cifra('Utilidad esperada', dinero(suma(act, function (e) { return e.utilidad; })), 'de los viajes activos') : '') + '</div>' +",
  "      buscador('Folio, cliente o destino', fichas('expedientes', [['activos', 'Activos'], ['terminado', 'Terminados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']], f), '<span class=\"acciones empuja\">' + fichas('vistaExp', [['tarjetas', 'Tarjetas'], ['tabla', 'Lista']], modo) + '</span>');",
  "    if (!l.length) return html + '<p class=\"vacio\">No hay expedientes aquí.</p>';",
  "    if (modo === 'tarjetas') return html + '<div class=\"viajes\">' + l.map(tarjetaViaje).join('') + '</div>';",
  "    return html + tablaHtml(['Folio', 'Cliente', 'Destino', 'Salida', 'Estado', '>Total', '>Saldo'].concat(duena ? ['>Utilidad'] : []), l.map(function (e) {",
  "      return '<tr data-busca=\"' + busca(e) + '\">' + td(ir('expediente/' + e.id, esc(e.folio)), 'nr') + td('<div class=\"quien\">' + esc(e.cliente) + '</div>') + td('<div class=\"quien\">' + etiqueta(e.destino) + esc(e.destino) + '</div>') + td(fecha(e.fecha_inicio), 'nr') + td(insignia('estado_expediente', e.estado)) + td(dinero(e.total), 'num') + td('<span class=\"' + (e.saldo > 0 ? 'ambar' : '') + '\">' + dinero(e.saldo) + '</span>', 'num') + (duena ? td(dinero(e.utilidad), 'num') : '') + '</tr>';",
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
  "      return '<tr class=\"' + (r.estado === 'cancelada' ? 'apagada' : '') + '\">' + td('<div class=\"quien\" style=\"min-width:190px\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td('<select' + a + 'name=\"proveedor_id\" aria-label=\"Proveedor\">' + opciones(provs, r.proveedor_id, 'Sin proveedor') + '</select>') +",
  "        td('<input' + a + 'name=\"localizador\" aria-label=\"Localizador\" placeholder=\"Clave\" value=\"' + esc(r.localizador) + '\" style=\"min-width:88px\">') + td('<select' + a + 'name=\"estado\" aria-label=\"Estado\" style=\"min-width:104px\">' + opciones(ETQ.estado_reserva, r.estado) + '</select>') +",
  "        (!duena ? '' : td('<input' + a + 'name=\"costo\" aria-label=\"Costo\" type=\"number\" step=\"0.01\" min=\"0\" required value=\"' + r.costo + '\" style=\"min-width:68px\">')) + td('<input' + a + 'name=\"fecha_servicio\" aria-label=\"Fecha del servicio\" type=\"date\" value=\"' + esc(r.fecha_servicio) + '\">') +",
  "        td('<input' + a + 'name=\"fecha_limite_pago\" aria-label=\"Límite de pago\" type=\"date\" class=\"' + (vencida ? 'rojo' : '') + '\" value=\"' + esc(r.fecha_limite_pago) + '\">') + (!duena ? '' : td(r.saldo > 0 ? dinero(r.saldo) : '<span class=\"verde\">Pagado</span>', 'num')) + td(formaFila(f, 'editarReserva', r)) + '</tr>';",
  "    });",
  "    var html = boleto(e, 'Expediente ' + esc(e.folio) + ' ' + insignia('estado_expediente', e.estado), ir('itinerario/' + id, icono('tour') + 'Itinerario', 'boton sec') + contacto(cl) + (e.cotizacion_id ? ir('cotizacion/' + e.cotizacion_id, 'Ver cotización', 'boton sec') : ''), 1);",
  "    html += '<div class=\"cifras\">' + cifra('Total de la venta', dinero(e.total), tabla('perfiles').length > 1 ? 'Vendió ' + esc(nombreDe('perfiles', e.asesor_id) || 'sin asesor') : plural(res.length, 'reserva', 'reservas')) + cifra('Pagado por el cliente', dinero(e.pagado), pista(pct(e.pagado, e.total))) + cifra('Debe el cliente', dinero(e.saldo), e.saldo > 0 ? 'de ' + dinero(e.total) : 'Viaje liquidado', '', e.saldo > 0 ? 'ambar' : '') +",
  "      (duena ? cifra('Utilidad estimada', dinero(e.utilidad), 'Proveedores: ' + dinero(e.pagadoProv) + ' de ' + dinero(e.costo)) : '') + '</div>';",
  "    html += tarjeta('Reservas con proveedores', tablaHtml(['Servicio', 'Proveedor', 'Localizador', 'Estado'].concat(duena ? ['>Costo'] : [], ['Fecha', 'Límite de pago'], duena ? ['>Por pagar'] : [], ['']), filas, 'Sin reservas.', 'editable') + '<div class=\"cuerpo\"><details' + (pendientes()['res-nueva'] ? ' open' : '') + '><summary>Agregar otra reserva</summary>' +",
  "      forma('res-nueva', 'crearReserva', { expediente_id: id }, 4, selector('Tipo', 'tipo', ETQ.tipo_servicio, 'otro') + campo('Descripción', 'descripcion', '', 'required', 'dos') + selector('Proveedor', 'proveedor_id', provs, '', 'Sin proveedor') + (duena ? campoDinero('Costo', 'costo', '') : '') + campo('Precio al cliente', 'precio', '', 'type=\"number\" step=\"0.01\" min=\"0\" inputmode=\"decimal\"') + campoFecha('Fecha del servicio', 'fecha_servicio') + campoFecha('Límite de pago', 'fecha_limite_pago') + enviar('Agregar reserva', 'sec')) + '</details></div>', 'separa', true);",
  "    if (duena) html += gananciaViaje(e, res);",
  "    var pc = de('pagos_cliente', 'expediente_id', id).sort(por('fecha')), pp = [];",
  "    res.forEach(function (r) { de('pagos_proveedor', 'reserva_id', r.id).forEach(function (p) { pp.push(Object.assign({ detalle: r.descripcion }, p)); }); });",
  "    var pagables = res.filter(function (r) { return r.estado !== 'cancelada' && r.saldo > 0; }), vivas = res.filter(function (r) { return r.estado !== 'cancelada'; });",
  "    html += '<div class=\"rejilla r2\">' +",
  "      tarjeta('Pagos del cliente', pagos(pc, 'quitarPagoCliente') + '<div class=\"arriba\">' + forma('pago-cliente', 'crearPagoCliente', { expediente_id: id }, 2,",
  "        campo('Monto', 'monto', e.saldo > 0 ? e.saldo : '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('Folio de transferencia, recibo') + enviar('Registrar pago'), 'data-tope=\"' + e.saldo + '\"') + '</div>') +",
  "      (!duena ? '' : tarjeta('Pagos a proveedores', pagos(pp.sort(por('fecha')), 'quitarPagoProveedor') + '<div class=\"arriba\">' + (!pagables.length ? '<p class=\"menor\">No queda nada por pagar a proveedores en este viaje.</p>' :",
  "        forma('pago-proveedor', 'crearPagoProveedor', {}, 2, selector('Reserva', 'reserva_id', pagables.map(function (r) { return [r.id, r.descripcion + ' (por pagar ' + dinero(r.saldo) + ')']; }), '', undefined, 'todo', 'required') +",
  "          campo('Monto', 'monto', '', 'type=\"number\" step=\"0.01\" min=\"0.01\" inputmode=\"decimal\" required') + camposPago('') + enviar('Registrar pago a proveedor'))) + '</div>')) +",
  "      '<div class=\"rejilla\" style=\"align-content:start\">' + tarjeta('Itinerario', '<div class=\"traer\"><span>' + (partesViaje(id).length ? 'El itinerario para los viajeros ya está empezado.' : 'Arma el itinerario y mándalo en PDF a cada viajero.') + '</span>' + ir('itinerario/' + id, partesViaje(id).length ? 'Abrir itinerario' : 'Preparar itinerario', 'boton') + '</div>' + (vivas.length ? '<ol class=\"itinerario\">' + vivas.map(function (r) { return '<li><time>' + breve(r.fecha_servicio) + '</time>' + redondo(r.tipo) + '<div><b>' + esc(r.descripcion) + '</b><div class=\"menor\">' + esc(r.proveedor || 'Sin proveedor') + (r.localizador ? ', clave ' + esc(r.localizador) : '') + '</div>' + (r.estado === 'pendiente' ? '<span class=\"ambar\">Falta confirmar</span>' : '') + '</div></li>'; }).join('') + '</ol>' : '<p class=\"vacio\">Sin servicios todavía.</p>')) +",
  "      tarjeta('Pasajeros', lista(de('pasajeros', 'cliente_id', e.cliente_id).sort(por('creado_en')).map(function (p) {",
  "        return '<li><div class=\"fila\"><label class=\"quien\"><input type=\"checkbox\" data-viaja=\"' + esc(p.id) + '\" data-exp=\"' + esc(id) + '\"' + (van[p.id] ? ' checked' : '') + '>' + '<b>' + esc(p.nombre) + '</b></label><span class=\"menor\">' + (p.pasaporte_numero ? 'Pasaporte ' + esc(p.pasaporte_numero) + '<br><span class=\"' + (van[p.id] && porVencer(p, e) ? 'rojo' : '') + '\">vence ' + fecha(p.pasaporte_vence) + '</span>' : 'Sin pasaporte capturado') + '</span></div></li>';",
  "      }), 'Sin pasajeros.') + '<p class=\"menor\" style=\"margin-top:10px\">Marca quién viaja. Para agregar a alguien, abre la ' + ir('cliente/' + e.cliente_id, 'ficha del cliente') + '.</p>') + '</div>' +",
  "      '<div>' + tarjeta('Estado y notas', forma('exp-datos', 'editarExpediente', { id: id, v: e.actualizado_en }, 1, selector('Estado', 'estado', ETQ.estado_expediente, e.estado) + area('Notas internas', 'notas', e.notas) + enviar('Guardar', 'sec'))) + '</div></div>';",
  "    return html;",
  "  },",
  "",
  "  reservas: function (corte) {",
  "    if (corte) { filtros.reservas = corte; }",
  "    if (YO.rol !== 'duena') return reservasAsesor();",
  "    var f = filtros.reservas || '', h = hoy(), todas = porPagar(), deben = todas.filter(function (r) { return r.saldo > 0; }), monto = function (l) { return dinero(suma(l, function (r) { return r.saldo; })); };",
  "    var venc = deben.filter(function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h; }), sem = deben.filter(function (r) { return r.fecha_limite_pago >= h && r.fecha_limite_pago <= hoy(7); }), sin = todas.filter(function (r) { return r.estado === 'pendiente'; });",
  "    var l = todas.filter(function (r) { return f === 'pendiente' ? r.estado === 'pendiente' : r.saldo > 0 && (f !== '7' || (r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7))); }).sort(por('fecha_limite_pago'));",
  "    var grupos = [['Vencidas', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago < h && r.saldo > 0; }], ['Esta semana', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(7); }], ['Próximos 30 días', function (r) { return r.fecha_limite_pago && r.fecha_limite_pago <= hoy(30); }], ['Más adelante', function (r) { return r.fecha_limite_pago; }], ['Sin fecha límite', function () { return true; }]], usado = {};",
  "    var html = encabezado('Reservas', 'Lo apartado con proveedores, según cuándo hay que pagarlo') + '<div class=\"cifras\">' + cifra('Por pagar', monto(deben), plural(deben.length, 'reserva', 'reservas')) + cifra('Vencido', monto(venc), plural(venc.length, 'reserva', 'reservas'), '', venc.length ? 'rojo' : '') + cifra('Vence en 7 días', monto(sem), plural(sem.length, 'reserva', 'reservas')) + cifra('Sin confirmar', sin.length, 'esperando clave del proveedor') + '</div>' +",
  "      buscador('Servicio, proveedor o localizador', fichas('reservas', [['', 'Todas por pagar'], ['7', 'Vencen en 7 días'], ['pendiente', 'Sin confirmar']], f));",
  "    var partes = grupos.map(function (g) {",
  "      var x = l.filter(function (r) { return !usado[r.id] && g[1](r); }); x.forEach(function (r) { usado[r.id] = 1; });",
  "      return x.length ? tarjeta(g[0], tablaHtml(['Servicio', 'Proveedor', 'Viaje', 'Localizador', 'Estado', 'Límite de pago', '>Por pagar'], x.map(function (r) {",
  "        return '<tr data-busca=\"' + esc(plano([r.descripcion, r.proveedor, r.localizador, r.exp.folio, r.exp.destino].join(' '))) + '\">' + td('<div class=\"quien\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '<div class=\"menor\">' + breve(r.fecha_servicio) + '</div></div></div>') + td(esc(r.proveedor || 'Sin proveedor')) + td('<div class=\"quien\">' + etiqueta(r.exp.destino) + '<div>' + ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + '<div class=\"menor\">' + esc(r.exp.destino) + '</div></div></div>') + td(esc(r.localizador || 'Falta')) + td(insignia('estado_reserva', r.estado)) +",
  "          td(r.fecha_limite_pago ? breve(r.fecha_limite_pago) + '<div class=\"' + (r.fecha_limite_pago < h && r.saldo > 0 ? 'rojo' : 'menor') + '\">' + cuando(r.fecha_limite_pago) + '</div>' : 'Sin fecha', 'nr') + td(r.saldo > 0 ? '<b>' + dinero(r.saldo) + '</b>' : '<span class=\"verde\">Pagado</span>', 'num') + '</tr>';",
  "      })), 'separa', true, '<small>' + monto(x.filter(function (r) { return r.saldo > 0; })) + '</small>') : '';",
  "    }).join('');",
  "    return html + (partes || '<p class=\"vacio\">Nada pendiente.</p>');",
  "  },",
  "",
  "  proveedores: function () {",
  "    var duena = YO.rol === 'duena', res = porPagar(), l = tabla('proveedores').map(function (p) {",
  "      var r = res.filter(function (x) { return x.proveedor_id === p.id; });",
  "      return Object.assign({}, p, { n: r.length, comprado: suma(r, function (x) { return x.costo; }), debe: suma(r, function (x) { return Math.max(0, x.saldo); }) });",
  "    }).sort(function (a, b) { return b.comprado - a.comprado || (a.nombre < b.nombre ? -1 : 1); }), total = suma(l, function (p) { return p.comprado; });",
  "    var f = filtros.proveedores || '', tipos = {}; l.forEach(function (p) { tipos[p.tipo] = 1; });",
  "    return encabezado('Proveedores', duena ? 'Con quién compras, cuánto y qué les debes' : 'Con quién se reserva', abre('proveedor', icono('mas') + 'Nuevo proveedor')) + '<div class=\"cifras\">' + cifra('Proveedores', l.length, plural(l.filter(function (p) { return p.n; }).length, 'con reservas', 'con reservas')) + (!duena ? '' : cifra('Les has comprado', dinero(total), 'en viajes no cancelados') + cifra('Les debes', dinero(suma(l, function (p) { return p.debe; })), plural(l.filter(function (p) { return p.debe > 0; }).length, 'proveedor', 'proveedores'), 'reservas') + cifra('Principal', l[0] && l[0].comprado ? esc(l[0].nombre) : 'Sin compras', l[0] && total ? pct(l[0].comprado, total) + '% de tus compras' : '')) + '</div>' +",
  "      buscador('Nombre o contacto', fichas('proveedores', [['', 'Todos']].concat(Object.keys(ETQ.tipo_proveedor).filter(function (t) { return tipos[t]; }).map(function (t) { return [t, ETQ.tipo_proveedor[t]]; })), f)) +",
  "      (l.length ? '<div class=\"provs\">' + l.filter(function (p) { return !f || p.tipo === f; }).map(function (p) {",
  "        return '<article class=\"prov\" data-busca=\"' + esc(plano([p.nombre, p.contacto].join(' '))) + '\"><div class=\"quien\">' + redondo(p.tipo) + '<div><h2 style=\"font-size:17px\">' + esc(p.nombre) + '</h2><p class=\"menor\">' + ETQ.tipo_proveedor[p.tipo] + '</p></div></div><p>' + esc(p.contacto || 'Sin contacto') + '<br><span class=\"menor\">' + esc([p.telefono, p.correo].filter(Boolean).join(', ') || 'Sin teléfono ni correo') + '</span></p>' +",
  "          '<dl><div><dt>Reservas</dt><dd>' + p.n + '</dd></div>' + (!duena ? '' : '<div><dt>Comprado</dt><dd>' + dinero(p.comprado) + '</dd></div><div><dt>Le debes</dt><dd class=\"' + (p.debe ? 'ambar' : '') + '\">' + dinero(p.debe) + '</dd></div>') + '</dl><div class=\"acciones\">' + contacto(p, 'liga') + abre('proveedor/' + p.id, 'Editar datos', 'liga') + '</div></article>';",
  "      }).join('') + '</div>' : '<p class=\"vacio\">Todavía no hay proveedores.</p>');",
  "  },",
  "",
  "  configuracion: function (cual) {",
  "    var a = uno('agencia', 'agencia') || {}, duena = YO.rol === 'duena';",
  "    var hojas = duena ? [['agencia', 'Agencia'], ['marca', 'Personalización'], ['equipo', 'Equipo'], ['yo', 'Mi cuenta']] : [['yo', 'Mi cuenta'], ['equipo', 'Equipo']];",
  "    if (!hojas.some(function (x) { return x[0] === cual; })) cual = hojas[0][0];",
  "    var html = encabezado('Configuración', '', INFO.hoja && !window.DEMOSTRACION ? '<a class=\"boton sec\" target=\"_blank\" rel=\"noopener\" href=\"' + esc(INFO.hoja) + '\">Abrir la hoja de cálculo</a>' : '') +",
  "      '<nav class=\"filtros\" aria-label=\"Configuración\">' + hojas.map(function (x) { return ir('configuracion/' + x[0], x[1], 'ficha', x[0] === cual ? 'aria-current=\"page\"' : ''); }).join('') + '</nav>';",
  "    if (cual === 'marca') return html + pestanaMarca(a);",
  "    if (cual === 'agencia') html += '<div class=\"angosta\">' + tarjeta('Datos de la agencia', forma('agencia', 'editarAgencia', { v: a.actualizado_en }, 2, campo('Nombre', 'nombre', a.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', a.telefono, 'type=\"tel\"', 'todo') + campo('Correo', 'correo', a.correo, 'type=\"email\"', 'todo') + enviar('Guardar', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Aparecen en la cotización que ve el cliente.</p>') + '</div>';",
  "    if (cual === 'yo') html += '<div class=\"angosta\">' + tarjeta('Mis datos', '<div class=\"quien separa\"><div><b>' + esc(YO.nombre) + '</b><p class=\"menor\">' + ETQ.rol[YO.rol] + ', ' + esc(YO.correo) + '</p></div></div>' + forma('mi-nombre', 'editarMiNombre', {}, 1, campo('Nombre', 'nombre', YO.nombre, 'required', 'todo') + enviar('Guardar', 'sec')) + '<div class=\"arriba\">' + (INFO.propietario ? '<p style=\"margin-bottom:12px\">Aquí entras con tu cuenta de Google. Pon también una contraseña para entrar desde tu teléfono u otra computadora donde Google no te reconozca.</p>' : '') + forma('mi-clave', 'cambiarMiClave', {}, 2, campo('Nueva contraseña', 'clave', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + campo('Repítela', 'repetir', '', 'type=\"password\" minlength=\"8\" required autocomplete=\"new-password\"') + enviar(INFO.propietario ? 'Guardar contraseña' : 'Cambiar contraseña', 'sec')) + '</div>') + '</div>';",
  "    if (cual === 'equipo') html += tarjeta('Equipo', tablaHtml(['Persona', 'Rol', '>Viajes vendidos', '>Ventas', 'Acceso', ''], tabla('perfiles').slice().sort(por('nombre')).map(function (u) {",
  "      var v = de('expedientes', 'asesor_id', u.id).filter(function (e) { return e.estado !== 'cancelado'; });",
  "      return '<tr>' + td('<div class=\"quien\"><div><b>' + esc(u.nombre) + '</b><div class=\"menor\">' + esc(u.correo) + '</div></div></div>') + td(ETQ.rol[u.rol]) + td(v.length, 'num') + td(dinero(suma(v, function (e) { return e.total; })), 'num') + td(u.activo ? 'Activo' : '<span class=\"rojo\">Sin acceso</span>') + td(!duena || u.id === YO.id ? '' :",
  "        boton(u.rol === 'duena' ? 'Hacer asesor' : 'Hacer dueña', 'editarUsuario', { id: u.id, rol: u.rol === 'duena' ? 'asesor' : 'duena', activo: u.activo }, 'liga', u.rol === 'duena' ? '' : 'data-confirma=\"Como dueña verá costos y ganancias, y podrá registrar pagos a proveedores y administrar usuarios. ¿Continuar?\"') +",
  "        boton('Nueva contraseña', 'claveNueva', { id: u.id }, 'liga', 'data-confirma=\"La contraseña actual de ' + esc(u.nombre) + ' dejará de servir. ¿Continuar?\"') +",
  "        boton(u.activo ? 'Quitar acceso' : 'Dar acceso', 'editarUsuario', { id: u.id, rol: u.rol, activo: !u.activo }, 'liga tenue'), 'nr num') + '</tr>';",
  "    })) + (duena ? '<div class=\"cuerpo\">' + forma('usuario-nuevo', 'crearUsuario', {}, 3, campo('Nombre', 'nombre', '', 'required') + campo('Correo', 'correo', '', 'type=\"email\" required') + selector('Rol', 'rol', ETQ.rol, 'asesor') + enviar(icono('mas') + 'Agregar usuario', 'sec')) + '<p class=\"menor\" style=\"margin-top:10px\">Te mostraremos una contraseña temporal para que se la des. Un asesor atiende clientes, cotiza, lleva reservas y registra pagos de clientes. No ve costos, comisiones ni ganancias.</p></div>' : ''), '', true);",
  "    if (cual === 'agencia' && INFO.ejemplo) html += '<div class=\"angosta\" style=\"margin-top:18px\">' + tarjeta('Datos de ejemplo', '<p style=\"margin-bottom:12px;max-width:75ch\">Cuando quieras empezar con tu información real, quita los clientes, viajes y pagos de ejemplo. Lo que hayas capturado con clientes tuyos se conserva.</p>' +",
  "      forma('borrar-ejemplo', 'borrarEjemplo', {}, 2, campo('Escribe BORRAR para confirmar', 'confirmacion', '', 'required autocomplete=\"off\"') + '<div class=\"todo\"><button class=\"boton peligro\">Quitar datos de ejemplo</button></div>')) + '</div>';",
  "    return html;",
  "  }",
  "};",
  "",
  "/** Formularios que se abren en una ventana encima de la pantalla. */",
  "var VENTANAS = {",
  "  proveedor: function (id) {",
  "    var p = id ? uno('proveedores', id) || {} : {};",
  "    return '<h2>' + (id ? 'Editar proveedor' : 'Nuevo proveedor') + '</h2>' + forma('prov-datos', id ? 'editarProveedor' : 'crearProveedor', id ? { id: id, v: p.actualizado_en } : {}, 2, campo('Nombre', 'nombre', p.nombre, 'required', 'todo') + selector('Tipo', 'tipo', ETQ.tipo_proveedor, p.tipo || 'hotel') + campo('Contacto', 'contacto', p.contacto) + campo('Teléfono', 'telefono', p.telefono, 'type=\"tel\"') + campo('Correo', 'correo', p.correo, 'type=\"email\"', 'todo') +",
  "      '<div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Guardar proveedor</button></div>');",
  "  }",
  "};",
  "",
  "function c_plan(c) { return c.plan_id && uno('planes', c.plan_id); }",
  "/** Reservas para quien no es la dueña: qué falta confirmar, sin importes. */",
  "function reservasAsesor() {",
  "  var f = filtros.reservas || '', todas = porPagar().filter(function (r) { return r.exp.estado !== 'terminado'; }).sort(por('fecha_servicio')), sin = todas.filter(function (r) { return r.estado === 'pendiente'; }), l = f === 'pendiente' ? sin : todas;",
  "  return encabezado('Reservas', 'Lo apartado con proveedores en los viajes activos') + '<div class=\"cifras\">' + cifra('Reservas', todas.length, 'de viajes activos') + cifra('Sin confirmar', sin.length, 'esperando clave del proveedor') + '</div>' + buscador('Servicio, proveedor o localizador', fichas('reservas', [['', 'Todas'], ['pendiente', 'Sin confirmar']], f)) +",
  "    tablaHtml(['Servicio', 'Proveedor', 'Viaje', 'Localizador', 'Estado', 'Fecha'], l.map(function (r) {",
  "      return '<tr data-busca=\"' + esc(plano([r.descripcion, r.proveedor, r.localizador, r.exp.folio, r.exp.destino].join(' '))) + '\">' + td('<div class=\"quien\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td(esc(r.proveedor || 'Sin proveedor')) + td('<div class=\"quien\">' + etiqueta(r.exp.destino) + '<div>' + ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + '<div class=\"menor\">' + esc(r.exp.destino) + '</div></div></div>') + td(esc(r.localizador || 'Falta')) + td(insignia('estado_reserva', r.estado)) + td(breve(r.fecha_servicio), 'nr') + '</tr>';",
  "    }), 'Nada pendiente.');",
  "}",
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
  "  return l.length ? tarjeta('Cumpleaños cercanos', lista(l.sort(por('f')).slice(0, 5).map(function (x) { return '<li>' + ir('cliente/' + x.c, '<div class=\"quien\"><b>' + esc(x.n) + '</b></div><div class=\"menor\">' + breve(x.f) + '</div>', 'fila') + '</li>'; }), '')) : '';",
  "}",
  "/** Recién instalado: faltan los datos de contacto que lee el cliente y el nombre de la dueña. */",
  "function sinAgencia() { return !(uno('agencia', 'agencia') || {}).telefono; }",
  "function sinNombre() { return YO.nombre === String(YO.correo).split('@')[0]; }",
  "function bienvenida() {",
  "  var duena = YO.rol === 'duena', falta = duena && sinAgencia(), ejemplo = duena ? boton('Ver con datos de ejemplo', 'cargarEjemplo', {}) : '';",
  "  var listo = falta ? ['Completa los datos de tu agencia', 'Tu teléfono y correo van en lo que recibe el cliente.', ir('configuracion', 'Poner mis datos', 'boton') + ir('cliente-nuevo', 'Primer cliente', 'boton sec')] :",
  "    ['Empieza con tu primer cliente', duena ? 'También puedes ver cada pantalla con datos de ejemplo y quitarlos después.' : 'Después podrás hacerle su primera cotización.', ir('cliente-nuevo', icono('mas') + 'Primer cliente', 'boton') + ejemplo];",
  "  return '<section class=\"boleto\" style=\"' + tinta('') + '\"><div class=\"vista\">' + escena('') + '<div><p>Tu sistema está listo</p><h2>' + listo[0] + '</h2><p>' + listo[1] + '</p><div class=\"acciones\">' + listo[2] + '</div></div></div>' +",
  "    '<div class=\"talon\"><b style=\"font:700 18px var(--titulo)\">Así funciona</b><ul class=\"revision\"><li>' + icono('clientes') + '<span>Registra al cliente y a quienes viajan</span></li><li>' + icono('cotizaciones') + '<span>Arma la cotización con costo y precio</span></li><li>' + icono('expedientes') + '<span>Si acepta, se crea su viaje</span></li><li>' + icono('pagos') + '<span>Registra pagos y confirma reservas</span></li></ul></div></section>';",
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
  "  return forma('cliente-datos', accion, c.id ? { id: c.id, v: c.actualizado_en } : {}, 2, campo('Nombre', 'nombre', c.nombre, 'required', 'todo') + campo('Teléfono', 'telefono', c.telefono, 'type=\"tel\"', 'todo') + campo('Correo', 'correo', c.correo, 'type=\"email\"', 'todo') +",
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
  "  tabla('planes').forEach(function (p) { if (!p.archivado && tiene(p.nombre, p.destinos)) r.push(['plan/' + p.id, 'tour', p.nombre, 'Plan, ' + dinero(p.precio)]); });",
  "  tabla('clientes').forEach(function (c) { if (tiene(c.nombre, c.telefono, c.correo)) r.push(['cliente/' + c.id, 'clientes', c.nombre, c.telefono || 'Cliente']); });",
  "  tabla('expedientes').forEach(function (e) { var n = nombreDe('clientes', e.cliente_id); if (tiene(e.folio, e.destino, n)) r.push(['expediente/' + e.id, 'expedientes', e.folio + ' ' + e.destino, n]); });",
  "  tabla('cotizaciones').forEach(function (c) { var n = nombreDe('clientes', c.cliente_id); if (tiene(c.folio, c.destino, n)) r.push(['cotizacion/' + c.id, 'cotizaciones', c.folio + ' ' + c.destino, n]); });",
  "  tabla('reservas').forEach(function (x) { if (x.localizador && tiene(x.localizador)) r.push(['expediente/' + x.expediente_id, x.tipo, x.localizador, x.descripcion]); });",
  "  return r.length ? r.slice(0, 8).map(function (x) { return ir(x[0], redondo(x[1]) + '<div><b>' + esc(x[2]) + '</b><div class=\"menor\">' + esc(x[3]) + '</div></div>'); }).join('') : '<p>No hay nada con ese nombre, folio o clave.</p>';",
  "}",
  "// ===== Controles propios =====",
  "// El campo original (select, fecha o número) se queda en el formulario, invisible: guarda el valor, valida y",
  "// viaja al servidor igual que siempre. Encima se pone un control nuestro que lo lee y lo escribe.",
  "var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];",
  "var panel = null; // el único panel abierto: { caja, dueno, cerrar }",
  "var cuantos = 0;",
  "",
  "function vestir(raiz) {",
  "  [].forEach.call(raiz.querySelectorAll('select:not(.nativo)'), vestirLista);",
  "  [].forEach.call(raiz.querySelectorAll('input[type=date]:not(.nativo)'), vestirFecha);",
  "  [].forEach.call(raiz.querySelectorAll('input[type=number]:not(.nativo)'), function (c) { if (c.step === '0.01') vestirDinero(c); else if (c.step === '1') vestirCantidad(c); });",
  "}",
  "function nombreCampo(c) { var l = c.closest('label'), s = l && l.querySelector('span'); return c.getAttribute('aria-label') || (s ? s.textContent : l ? l.textContent.trim() : ''); }",
  "/** Envuelve el campo original y pone el nuestro a su lado. */",
  "function cubrir(c, nuestro, clase) {",
  "  var w = document.createElement('span'); w.className = 'ctl ' + clase; w.style.cssText = c.style.cssText;",
  "  c.parentNode.insertBefore(w, c); w.appendChild(c); w.appendChild(nuestro);",
  "  c.classList.add('nativo'); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true');",
  "  nuestro.disabled = c.disabled;",
  "  if (c.form) nuestro.setAttribute('form', c.form.id);",
  "  // La etiqueta y los avisos de \"falta este campo\" llevan el foco al original: se lo pasamos al nuestro.",
  "  c.addEventListener('focus', function () { nuestro.focus(); });",
  "  return w;",
  "}",
  "function escribir(c, v) {",
  "  if (c.value === v) return;",
  "  c.value = v;",
  "  c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true }));",
  "}",
  "function tactil() { return window.matchMedia('(pointer: coarse)').matches; }",
  "",
  "// ----- Panel flotante (en celular sube desde abajo) -----",
  "function abrirPanel(dueno, clase, alCerrar) {",
  "  cerrarPanel();",
  "  var caja = document.createElement('div'), casa = dueno.closest('dialog') || document.body, fondo = document.createElement('div');",
  "  caja.className = 'panel ' + clase; caja.id = 'panel-' + (++cuantos); fondo.className = 'panel-fondo';",
  "  casa.appendChild(fondo); casa.appendChild(caja);",
  "  fondo.addEventListener('click', function () { cerrarPanel(true); });",
  "  dueno.setAttribute('aria-expanded', 'true'); dueno.setAttribute('aria-controls', caja.id);",
  "  panel = { caja: caja, dueno: dueno, fondo: fondo, alCerrar: alCerrar };",
  "  return caja;",
  "}",
  "function acomodarPanel() {",
  "  if (!panel) return;",
  "  var caja = panel.caja, r = panel.dueno.closest('.ctl').getBoundingClientRect();",
  "  if (window.innerWidth <= 800) { caja.style.cssText = ''; return; }",
  "  if (r.bottom < 0 || r.top > window.innerHeight) { cerrarPanel(); return; }",
  "  caja.style.minWidth = r.width + 'px';",
  "  var alto = caja.offsetHeight, abajo = window.innerHeight - r.bottom, arriba = abajo < alto + 10 && r.top > abajo;",
  "  caja.style.left = Math.max(8, Math.min(r.left, window.innerWidth - caja.offsetWidth - 8)) + 'px';",
  "  caja.style.top = Math.max(8, arriba ? r.top - alto - 5 : Math.min(r.bottom + 5, window.innerHeight - alto - 8)) + 'px';",
  "}",
  "function cerrarPanel(enfocar) {",
  "  if (!panel) return;",
  "  var p = panel; panel = null;",
  "  p.caja.remove(); p.fondo.remove(); p.dueno.setAttribute('aria-expanded', 'false'); p.dueno.removeAttribute('aria-controls');",
  "  if (enfocar) p.dueno.focus();",
  "  if (p.alCerrar) p.alCerrar();",
  "}",
  "document.addEventListener('mousedown', function (ev) { if (panel && !panel.caja.contains(ev.target) && !panel.dueno.closest('.ctl').contains(ev.target) && ev.target !== panel.fondo) cerrarPanel(); });",
  "window.addEventListener('resize', acomodarPanel);",
  "window.addEventListener('scroll', function (ev) { if (panel && !panel.caja.contains(ev.target)) acomodarPanel(); }, true);",
  "",
  "// ----- Listas -----",
  "function adorno(c, v) {",
  "  if (c.name === 'estado' && v) return '<i class=\"punto i-' + esc(v) + '\"></i>';",
  "  if (c.name === 'tipo' && ICO[v]) return icono(v);",
  "  return '';",
  "}",
  "function vestirLista(c) {",
  "  var b = document.createElement('button');",
  "  b.type = 'button'; b.className = 'elige'; b.setAttribute('role', 'combobox'); b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');",
  "  var pintar = function () {",
  "    var o = c.options[c.selectedIndex], t = o ? o.textContent : '';",
  "    b.innerHTML = adorno(c, c.value) + '<span class=\"' + (c.value ? '' : 'sin') + '\">' + esc(t) + '</span>' + icono('flecha');",
  "    b.setAttribute('aria-label', nombre + ': ' + t); b.title = t;",
  "  };",
  "  var nombre = nombreCampo(c);",
  "  cubrir(c, b, 'ctl-lista'); pintar();",
  "  c.addEventListener('input', pintar); c.addEventListener('change', pintar);",
  "  b.addEventListener('click', function () { if (panel && panel.dueno === b) cerrarPanel(true); else abrirLista(c, b, nombre, ''); });",
  "  b.addEventListener('keydown', function (ev) {",
  "    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); abrirLista(c, b, nombre, ''); }",
  "    else if (ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); abrirLista(c, b, nombre, ev.key); }",
  "  });",
  "}",
  "function abrirLista(c, b, nombre, letra) {",
  "  var ops = [].slice.call(c.options).filter(function (o) { return o.value || !c.required; }), larga = ops.length > 7, caja = abrirPanel(b, 'panel-lista'), actual = -1, visibles = [], tecleo = '', reloj;",
  "  caja.innerHTML = '<p class=\"panel-titulo\">' + esc(nombre) + '</p>' + (larga ? '<div class=\"panel-busca\">' + icono('buscar') + '<input type=\"text\" role=\"combobox\" aria-expanded=\"true\" aria-controls=\"' + caja.id + '-l\" autocomplete=\"off\" aria-label=\"Buscar en ' + esc(nombre) + '\" placeholder=\"Escribe para buscar\"></div>' : '') + '<ul id=\"' + caja.id + '-l\" role=\"listbox\" tabindex=\"-1\" aria-label=\"' + esc(nombre) + '\"></ul>';",
  "  var ul = $('ul', caja), q = $('input', caja), foco = q || ul;",
  "  var marcarOp = function (i) {",
  "    actual = i;",
  "    [].forEach.call(ul.children, function (li, k) { li.classList.toggle('activa', k === i); if (k === i) { li.scrollIntoView({ block: 'nearest' }); foco.setAttribute('aria-activedescendant', li.id); } });",
  "  };",
  "  var pintar = function (texto) {",
  "    var t = plano(texto);",
  "    visibles = ops.filter(function (o) { return !t || (o.value && plano(o.textContent + ' ' + (o.dataset.detalle || '')).indexOf(t) >= 0); });",
  "    ul.innerHTML = visibles.map(function (o, i) {",
  "      return '<li role=\"option\" id=\"' + caja.id + '-' + i + '\" data-i=\"' + i + '\" aria-selected=\"' + (o.value === c.value) + '\">' + adorno(c, o.value) + '<span class=\"' + (o.value ? '' : 'sin') + '\">' + esc(o.textContent) + (o.dataset.detalle ? '<small>' + esc(o.dataset.detalle) + '</small>' : '') + '</span>' + (o.value === c.value ? icono('bien') : '') + '</li>';",
  "    }).join('') || '<li class=\"nada\">No hay nada con “' + esc(texto) + '”</li>';",
  "    marcarOp(visibles.length ? Math.max(0, t ? 0 : visibles.findIndex(function (o) { return o.value === c.value; })) : -1);",
  "  };",
  "  var elegir = function () { if (!visibles[actual]) return; var v = visibles[actual].value; cerrarPanel(true); escribir(c, v); };",
  "  pintar('');",
  "  if (q) q.addEventListener('input', function () { pintar(q.value); });",
  "  ul.addEventListener('mousemove', function (ev) { var li = ev.target.closest('[data-i]'); if (li && +li.dataset.i !== actual) marcarOp(+li.dataset.i); });",
  "  ul.addEventListener('click', function (ev) { var li = ev.target.closest('[data-i]'); if (li) { marcarOp(+li.dataset.i); elegir(); } });",
  "  caja.addEventListener('keydown', function (ev) {",
  "    var n = visibles.length, k = ev.key;",
  "    if (k === 'ArrowDown' || k === 'ArrowUp') { ev.preventDefault(); if (n) marcarOp((actual + (k === 'ArrowDown' ? 1 : n - 1)) % n); }",
  "    else if (k === 'Home' && !q) { ev.preventDefault(); marcarOp(0); } else if (k === 'End' && !q) { ev.preventDefault(); marcarOp(n - 1); }",
  "    else if (k === 'Enter' || (k === ' ' && !q)) { ev.preventDefault(); elegir(); }",
  "    else if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(true); }",
  "    else if (k === 'Tab') cerrarPanel(true);",
  "    else if (!q && k.length === 1) saltar(k);",
  "  });",
  "  function saltar(k) {",
  "    clearTimeout(reloj); reloj = setTimeout(function () { tecleo = ''; }, 700); tecleo += plano(k);",
  "    var i = visibles.findIndex(function (o) { return plano(o.textContent).indexOf(tecleo) === 0; }); if (i >= 0) marcarOp(i);",
  "  }",
  "  acomodarPanel();",
  "  if (q && tactil()) { ul.focus({ preventScroll: true }); foco = ul; } else foco.focus({ preventScroll: true });",
  "  if (letra) { if (q) { q.value = letra; pintar(letra); } else saltar(letra); }",
  "  if (actual >= 0) marcarOp(actual);",
  "}",
  "",
  "// ----- Fechas -----",
  "/** Entiende 24/01/2027, 24-1-27, 24 ene, 24 de enero de 2027 y 24012027. Devuelve aaaa-mm-dd o vacío. */",
  "function leerFecha(t, pasada) {",
  "  t = plano(t).trim();",
  "  var m = t.match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})$/), d, mes, a;",
  "  if (m) { a = +m[1]; mes = +m[2]; d = +m[3]; }",
  "  else {",
  "    if (/^\\d{8}$/.test(t)) t = t.slice(0, 2) + '/' + t.slice(2, 4) + '/' + t.slice(4);",
  "    var p = t.split(/[^a-z0-9]+/).filter(function (x) { return x && x !== 'de' && x !== 'del'; });",
  "    if (p.length < 2 || p.length > 3 || !/^\\d{1,2}$/.test(p[0]) || (p[2] && !/^(\\d{2}|\\d{4})$/.test(p[2]))) return '';",
  "    d = +p[0];",
  "    mes = /^\\d+$/.test(p[1]) ? +p[1] : p[1].length > 2 ? MESES.findIndex(function (x) { return x.indexOf(p[1]) === 0; }) + 1 : 0;",
  "    var esteAno = +hoy().slice(0, 4);",
  "    if (!p[2]) { a = esteAno; if (!pasada && iso(new Date(a, mes - 1, d)) < hoy(-60)) a++; }",
  "    else { a = +p[2]; if (p[2].length === 2) a += pasada && 2000 + a > esteAno ? 1900 : 2000; }",
  "  }",
  "  var f = new Date(a, mes - 1, d);",
  "  return a > 1900 && f.getMonth() === mes - 1 && f.getDate() === d ? iso(f) : '';",
  "}",
  "/** Fechas que van en pareja: salida y regreso, desde y hasta. */",
  "function pareja(c) {",
  "  var otro = { fecha_inicio: 'fecha_fin', fecha_fin: 'fecha_inicio' }[c.name];",
  "  if (otro) return c.form && c.form.elements[otro];",
  "  return c.dataset.periodo ? $('[data-periodo=' + (c.dataset.periodo === 'desde' ? 'hasta' : 'desde') + ']') : null;",
  "}",
  "function vestirFecha(c) {",
  "  var t = document.createElement('input'), nombre = nombreCampo(c), pasada = c.name === 'fecha_nacimiento';",
  "  t.type = 'text'; t.className = 'fecha' + (c.classList.contains('rojo') ? ' rojo' : ''); t.autocomplete = 'off'; t.placeholder = 'día/mes/año'; t.readOnly = tactil();",
  "  t.setAttribute('role', 'combobox'); t.setAttribute('aria-haspopup', 'dialog'); t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', nombre);",
  "  var pintar = function () { t.value = c.value ? fecha(c.value) : ''; t.setCustomValidity(''); };",
  "  var leer = function () {",
  "    if (!t.value.trim()) { escribir(c, ''); pintar(); return true; }",
  "    if (c.value && t.value === fecha(c.value)) return true;",
  "    var f = leerFecha(t.value, pasada);",
  "    t.setCustomValidity(f ? '' : 'Escribe la fecha como día/mes/año, por ejemplo 24/01/2027.');",
  "    if (f) { escribir(c, f); pintar(); }",
  "    return !!f;",
  "  };",
  "  var w = cubrir(c, t, 'ctl-fecha'); w.insertAdjacentHTML('beforeend', icono('calendario')); pintar();",
  "  c.addEventListener('input', pintar); c.addEventListener('change', pintar);",
  "  var abrir = function (enfocar) { if (!t.disabled) abrirCalendario(c, t, nombre, enfocar); };",
  "  t.addEventListener('click', function () { if (!panel || panel.dueno !== t) abrir(tactil()); });",
  "  t.addEventListener('input', function () { t.setCustomValidity(''); var f = leerFecha(t.value, pasada); if (f && panel && panel.dueno === t) panel.ver(f); });",
  "  t.addEventListener('blur', function () { if (!panel || panel.dueno !== t) leer(); else setTimeout(function () { if (panel && panel.dueno === t && !panel.caja.contains(document.activeElement)) cerrarPanel(); if (t.isConnected && document.activeElement !== t && !panel) leer(); }, 0); });",
  "  t.addEventListener('keydown', function (ev) {",
  "    var abierto = panel && panel.dueno === t;",
  "    if (ev.key === 'ArrowDown') { ev.preventDefault(); leer(); abrir(true); }",
  "    else if (ev.key === 'Enter') { if (abierto) { ev.preventDefault(); cerrarPanel(); } if (!leer()) { ev.preventDefault(); t.reportValidity(); } }",
  "    else if (ev.key === 'Escape' && abierto) { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(); }",
  "    else if (ev.key === ' ' && t.readOnly) { ev.preventDefault(); abrir(true); }",
  "  });",
  "}",
  "function abrirCalendario(c, t, nombre, enfocar) {",
  "  var caja = abrirPanel(t, 'panel-fecha'), otra = pareja(c), esFin = c.name === 'fecha_fin' || c.dataset.periodo === 'hasta';",
  "  var desde = esFin && otra ? otra.value : '', nace = c.name === 'fecha_nacimiento', modo = nace && !c.value ? 'anos' : 'dias';",
  "  var dia = c.value || desde || (otra && otra.value) || (nace ? (+hoy().slice(0, 4) - 35) + '-01-01' : hoy()), pagina = 0;",
  "  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', nombre);",
  "  var partes = function () { return dia.split('-').map(Number); };",
  "  var mover = function (n) { dia = masDias(dia, n); }, moverMes = function (n) { var p = partes(), f = new Date(p[0], p[1] - 1 + n, 1), u = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(); dia = iso(new Date(f.getFullYear(), f.getMonth(), Math.min(p[2], u))); };",
  "  var pintar = function (foco) {",
  "    var p = partes(), a = p[0], m = p[1] - 1, cab, cuerpo = '';",
  "    if (modo === 'dias') {",
  "      cab = MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + ' ' + a;",
  "      var ini = iso(new Date(a, m, 1 - new Date(a, m, 1).getDay())), r1 = esFin ? desde : c.value, r2 = esFin ? c.value : otra ? otra.value : '';",
  "      cuerpo = '<div class=\"semana\" aria-hidden=\"true\">' + ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class=\"dias\">';",
  "      for (var i = 0; i < 42; i++) {",
  "        var f = masDias(ini, i), fuera = f.slice(0, 7) !== dia.slice(0, 7); if (i === 35 && fuera) break;",
  "        cuerpo += '<button type=\"button\" data-dia=\"' + f + '\" tabindex=\"' + (f === dia ? 0 : -1) + '\" aria-label=\"' + (+f.slice(8)) + ' de ' + MESES[+f.slice(5, 7) - 1] + ' de ' + f.slice(0, 4) + '\"' + (desde && f < desde ? ' disabled' : '') + (f === hoy() ? ' aria-current=\"date\"' : '') + ' class=\"' + (fuera ? 'fuera ' : '') + (f === c.value ? 'elegido ' : otra && f === otra.value ? 'extremo ' : r1 && r2 && f > r1 && f < r2 ? 'entre ' : '') + '\"' + (f === c.value ? ' aria-pressed=\"true\"' : '') + '>' + (+f.slice(8)) + '</button>';",
  "      }",
  "      cuerpo += '</div>';",
  "    } else if (modo === 'meses') {",
  "      cab = String(a);",
  "      cuerpo = '<div class=\"meses\">' + MESES.map(function (x, k) { return '<button type=\"button\" data-mes=\"' + k + '\" class=\"' + (c.value && k === +c.value.slice(5, 7) - 1 && a === +c.value.slice(0, 4) ? 'elegido' : '') + '\">' + x.slice(0, 3) + '</button>'; }).join('') + '</div>';",
  "    } else {",
  "      var p0 = Math.floor(a / 12) * 12 + pagina * 12; cab = p0 + ' a ' + (p0 + 11);",
  "      cuerpo = '<div class=\"meses\">'; for (var k = p0; k < p0 + 12; k++) cuerpo += '<button type=\"button\" data-ano=\"' + k + '\" class=\"' + (c.value && k === +c.value.slice(0, 4) ? 'elegido' : '') + '\">' + k + '</button>'; cuerpo += '</div>';",
  "    }",
  "    var noches = esFin && c.name && desde && c.value > desde ? plural(dias(desde, c.value), 'noche', 'noches') : '';",
  "    caja.innerHTML = '<p class=\"panel-titulo\">' + esc(nombre) + '</p><div class=\"cal-cab\"><button type=\"button\" data-paso=\"-1\" aria-label=\"Anterior\">' + icono('atras') + '</button><button type=\"button\" data-subir aria-live=\"polite\"' + (modo === 'anos' ? ' disabled' : ' title=\"Cambiar mes o año\"') + '>' + cab + '</button><button type=\"button\" data-paso=\"1\" aria-label=\"Siguiente\">' + icono('adelante') + '</button></div>' + cuerpo +",
  "      '<div class=\"cal-pie\">' + (nace ? '<span></span>' : '<button type=\"button\" class=\"liga\" data-dia=\"' + hoy() + '\"' + (desde && hoy() < desde ? ' disabled' : '') + '>Hoy</button>') + '<span class=\"menor\">' + noches + '</span>' + (c.value && !c.dataset.periodo && !c.required ? '<button type=\"button\" class=\"liga tenue\" data-borrar>Quitar fecha</button>' : '<span></span>') + '</div>';",
  "    acomodarPanel();",
  "    if (foco) { var b = $('.dias [tabindex=\"0\"]', caja) || $('.elegido', caja) || $('.meses button', caja); if (b && b.disabled) b = $('.dias button:not(:disabled)', caja); if (b) b.focus({ preventScroll: true }); }",
  "  };",
  "  panel.ver = function (f) { dia = f; modo = 'dias'; pintar(); };",
  "  var elegir = function (v) {",
  "    var sigue = v && c.name === 'fecha_inicio' && otra && (!otra.value || otra.value < v) ? otra : null;",
  "    cerrarPanel(true); escribir(c, v);",
  "    if (sigue && sigue.isConnected) sigue.nextSibling.click(); // después de la salida, se abre el regreso",
  "  };",
  "  caja.addEventListener('mousedown', function (ev) { if (!caja.contains(document.activeElement)) ev.preventDefault(); });",
  "  caja.addEventListener('click', function (ev) {",
  "    var b = ev.target.closest('button'); if (!b) return;",
  "    var teclado = caja.contains(document.activeElement);",
  "    if (b.dataset.dia) return elegir(b.dataset.dia);",
  "    if (b.hasAttribute('data-borrar')) return elegir('');",
  "    if (b.dataset.paso) {",
  "      var n = +b.dataset.paso; if (modo === 'dias') moverMes(n); else if (modo === 'meses') moverMes(n * 12); else pagina += n;",
  "      pintar(); if (teclado) $('[data-paso=\"' + n + '\"]', caja).focus(); return;",
  "    }",
  "    if (b.hasAttribute('data-subir')) { modo = modo === 'dias' ? 'meses' : 'anos'; pagina = 0; }",
  "    else if (b.dataset.mes) { moverMes(+b.dataset.mes - (partes()[1] - 1)); modo = 'dias'; }",
  "    else if (b.dataset.ano) { moverMes((+b.dataset.ano - partes()[0]) * 12); modo = 'meses'; pagina = 0; }",
  "    pintar(teclado);",
  "  });",
  "  caja.addEventListener('keydown', function (ev) {",
  "    var k = ev.key, paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];",
  "    if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(true); return; }",
  "    if (k === 'Tab') { // el foco da la vuelta dentro del calendario",
  "      var l = [].slice.call(caja.querySelectorAll('button:not(:disabled):not([tabindex=\"-1\"])')), i = l.indexOf(document.activeElement);",
  "      ev.preventDefault(); l[(i + (ev.shiftKey ? l.length - 1 : 1)) % l.length].focus(); return;",
  "    }",
  "    if (modo === 'dias' && document.activeElement.closest('.dias') && (paso || k === 'PageUp' || k === 'PageDown')) {",
  "      ev.preventDefault(); if (paso) mover(paso); else moverMes(k === 'PageUp' ? -1 : 1);",
  "      if (desde && dia < desde) dia = desde;",
  "      pintar(true);",
  "    } else if (paso && document.activeElement.closest('.meses')) {",
  "      ev.preventDefault(); var h = [].slice.call(document.activeElement.parentNode.children), j = h.indexOf(document.activeElement) + (Math.abs(paso) === 7 ? paso / 7 * 4 : paso); if (h[j]) h[j].focus();",
  "    }",
  "  });",
  "  pintar(enfocar);",
  "}",
  "",
  "// ----- Montos y cantidades -----",
  "function vestirDinero(c) {",
  "  var t = document.createElement('input'), nombre = nombreCampo(c), dentro = false;",
  "  t.type = 'text'; t.inputMode = 'decimal'; t.className = 'monto'; t.autocomplete = 'off'; t.placeholder = '0.00'; t.setAttribute('aria-label', nombre + ', en pesos');",
  "  var pintar = function () { if (dentro) return; t.value = c.value === '' ? '' : Number(c.value).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); t.setCustomValidity(''); };",
  "  cubrir(c, t, 'ctl-monto'); pintar();",
  "  c.addEventListener('input', pintar); c.addEventListener('change', pintar);",
  "  t.addEventListener('focus', function () { if (c.value !== '') t.value = c.value; t.select(); });",
  "  t.addEventListener('input', function () {",
  "    var v = t.value.replace(/[$,\\s]/g, ''), bien = v === '' || /^\\d*\\.?\\d{0,2}$/.test(v) && v !== '.';",
  "    t.setCustomValidity(bien ? '' : 'Escribe solo el monto, por ejemplo 12500 o 12500.50.');",
  "    if (bien) { dentro = true; escribir(c, v === '' ? '' : String(Number(v))); dentro = false; }",
  "  });",
  "  t.addEventListener('blur', function () { if (t.validity.valid) pintar(); });",
  "}",
  "function vestirCantidad(c) {",
  "  var w = document.createElement('span'); w.className = 'ctl ctl-cantidad'; c.parentNode.insertBefore(w, c);",
  "  var hacer = function (n, texto) {",
  "    var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = n < 0 ? '−' : '+'; b.setAttribute('aria-label', texto + ' ' + nombre); b.disabled = c.disabled;",
  "    b.addEventListener('click', function () { var v = Math.max(c.min === '' ? -Infinity : Number(c.min), (Number(c.value) || 0) + n); escribir(c, String(v)); });",
  "    return b;",
  "  };",
  "  var nombre = nombreCampo({ closest: function () { return w.closest('label'); }, getAttribute: function () { return ''; } }).toLowerCase();",
  "  c.classList.add('contado'); // El campo va primero para que tocar la etiqueta lleve a él y no al botón de quitar; el orden visual lo da el CSS.",
  "  w.appendChild(c); w.appendChild(hacer(-1, 'Quitar')); w.appendChild(hacer(1, 'Agregar'));",
  "}",
  "// ===== Marca de la agencia: logo y colores =====",
  "var ROSA = '#d4006a', CEMPA = '#ffc21a';",
  "var PALETAS = [['Rosa mexicano', ROSA, CEMPA], ['Azul mar', '#0b5fa5', '#ffc94d'], ['Turquesa', '#08757a', '#ffb84d'], ['Verde selva', '#1f6b3a', '#f5d04a'], ['Terracota', '#b4431b', '#ffd27a'], ['Vino', '#8a1538', '#f2b8a0'], ['Morado', '#5b2e9e', '#ffcf3f'], ['Grafito', '#30343b', '#ffb000']];",
  "",
  "/** Antes de entrar no hay datos: se usa la marca que el servidor puso en la página. */",
  "function marca() { return uno('agencia', 'agencia') || MARCA || {}; }",
  "",
  "function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }); }",
  "function hsl(hex) {",
  "  var c = rgb(hex), M = Math.max.apply(null, c), m = Math.min.apply(null, c), d = M - m, l = (M + m) / 2, h = 0;",
  "  if (d) h = M === c[0] ? (c[1] - c[2]) / d + 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;",
  "  return [h * 60 % 360, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];",
  "}",
  "function deHsl(h, s, l) {",
  "  l = Math.max(0, Math.min(1, l));",
  "  return '#' + [0, 8, 4].map(function (n) { var k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');",
  "}",
  "function contraste(a, b) {",
  "  var luz = function (x) { var c = rgb(x).map(function (v) { return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };",
  "  var x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);",
  "}",
  "/** Aclara u oscurece un color, sin cambiarle el tono, hasta que se lea sobre el otro. */",
  "function legible(color, sobre, minimo, paso) {",
  "  var c = hsl(color), l = c[2], r = color;",
  "  // Se detiene al llegar a negro o a blanco. Empezar en uno de ellos también cuenta: antes, un color blanco dejaba las letras invisibles.",
  "  while (contraste(r, sobre) < minimo && (paso > 0 ? l < 1 : l > 0)) { l += paso; r = deHsl(c[0], c[1], l); }",
  "  return r;",
  "}",
  "/** Todos los colores de la interfaz salen del principal y el acento. Los del diseño original ya están en estilos.css. */",
  "function tema(m) {",
  "  var color = m.color || ROSA, t = {}, tinta = '#2b0f2e';",
  "  if (color !== ROSA) {",
  "    var p = legible(color, '#ffffff', 4.5, -.01), c = hsl(p), h = c[0], s = Math.min(c[1], .5);",
  "    tinta = deHsl(h, Math.min(c[1], .45), .13);",
  "    t = { '--rosa': p, '--rosa2': legible(p, '#ffffff', 7, -.01), '--eco': deHsl(h, c[1], Math.min(.82, c[2] + .3)), '--tinta': tinta, '--berenjena': tinta, '--berenjena2': deHsl(h, s, .24),",
  "      '--gris': deHsl(h, s * .35, .31), '--suave': deHsl(h, s * .3, .37), '--menta': deHsl(h, s * .7, .955), '--menta2': deHsl(h, s * .7, .88), '--linea': deHsl(h, s * .5, .88), '--borde': deHsl(h, s * .3, .7) };",
  "  }",
  "  t['--cempa'] = legible(m.acento || CEMPA, tinta, 4.5, .01);",
  "  return t;",
  "}",
  "function aplicarMarca(m) {",
  "  var raiz = document.documentElement.style, t = tema(m);",
  "  ['--rosa', '--rosa2', '--eco', '--tinta', '--berenjena', '--berenjena2', '--gris', '--suave', '--menta', '--menta2', '--linea', '--borde', '--cempa'].forEach(function (k) { if (t[k]) raiz.setProperty(k, t[k]); else raiz.removeProperty(k); });",
  "  // El cartel de un destino que no se reconoce lleva los colores de la agencia.",
  "  COLORES.mundo = [t['--rosa'] || ROSA, t['--eco'] || '#ff7bb5', t['--cempa']];",
  "}",
  "",
  "function logoHtml(m) { return m.logo ? '<img class=\"logo\" src=\"' + esc(m.logo) + '\" alt=\"' + (m.logo_solo ? esc(m.nombre) : '') + '\">' : ''; }",
  "function marcaHtml(m) { return (logoHtml(m) || SELLO) + (m.logo && m.logo_solo ? '' : '<span>' + esc(m.nombre) + '</span>'); }",
  "/** Encabezado de la cotización que ve el cliente. */",
  "function membrete(m, derecha) {",
  "  return '<div class=\"cab\"><div>' + logoHtml(m) + (m.logo && m.logo_solo ? '' : '<b>' + esc(m.nombre) + '</b>') + '<div class=\"menor\">' + [m.telefono, m.correo].filter(Boolean).map(esc).join('<br>') + '</div></div><div style=\"text-align:right\">' + derecha + '</div></div>';",
  "}",
  "",
  "function pestanaMarca(m) {",
  "  var color = m.color || ROSA, acento = m.acento || CEMPA;",
  "  return '<div class=\"rejilla r32\"><div>' + forma('marca-datos', 'editarMarca', { v: m.actualizado_en }, 2,",
  "    '<div class=\"todo\"><h2>Logo</h2><div class=\"pon-logo\"><div class=\"muestra\"></div><div><div class=\"acciones\"><label class=\"boton sec\">Elegir imagen<input type=\"file\" id=\"elige-logo\" accept=\"image/*\"></label><button type=\"button\" class=\"liga tenue\" data-quita-logo>Quitar logo</button></div><p class=\"menor\">De preferencia con fondo transparente. Se achica sola.</p></div></div><input type=\"hidden\" name=\"logo\" value=\"' + esc(m.logo) + '\"></div>' +",
  "    '<div class=\"todo junto-logo\">' + selector('Junto al logo', 'logo_solo', [['si', 'Nada, el logo ya trae el nombre']], m.logo_solo, 'Mostrar el nombre de la agencia') + '</div>' +",
  "    '<div class=\"todo arriba\"><h2>Colores</h2><div class=\"paletas\">' + PALETAS.map(function (p) { return '<button type=\"button\" data-paleta=\"' + p[1] + ',' + p[2] + '\"><i style=\"background:linear-gradient(90deg,' + p[1] + ' 68%,' + p[2] + ' 68%)\"></i>' + p[0] + '</button>'; }).join('') + '</div></div>' +",
  "    campo('Color principal', 'color', color, 'type=\"color\"') + campo('Color de acento', 'acento', acento, 'type=\"color\"') + '<p class=\"menor todo\" id=\"nota-color\" hidden></p>' +",
  "    enviar('Guardar personalización')).replace('class=\"forma\"', 'class=\"forma tarjeta\"') +",
  "    '</div><section class=\"previa\"><h2>Así la ve tu cliente</h2><div id=\"previa\"></div><p class=\"menor\">Los colores también cambian en todo el sistema. No se guardan hasta que presiones Guardar.</p></section></div>';",
  "}",
  "/** Mientras se elige, la página entera se pinta con lo que hay en el formulario. */",
  "function marcaEnVivo() {",
  "  var f = $('#marca-datos'); if (!f) return;",
  "  var e = f.elements, m = Object.assign({}, marca(), { logo: e.logo.value, logo_solo: e.logo_solo.value, color: e.color.value, acento: e.acento.value }), t = tema(m);",
  "  aplicarMarca(m);",
  "  $('.marca').innerHTML = marcaHtml(m);",
  "  $('.muestra', f).innerHTML = logoHtml(m) || '<span class=\"menor\">Sin logo</span>';",
  "  $('[data-quita-logo]', f).hidden = $('.junto-logo', f).hidden = !m.logo;",
  "  [].forEach.call(f.querySelectorAll('[data-paleta]'), function (b) { b.setAttribute('aria-pressed', b.dataset.paleta === m.color + ',' + m.acento); });",
  "  var nota = [];",
  "  if (m.color !== ROSA && t['--rosa'] !== m.color) nota.push('El color principal se oscurece un poco para que se lean las letras blancas.');",
  "  if (t['--cempa'] !== m.acento) nota.push('El acento se aclara un poco para que se lean los botones.');",
  "  $('#nota-color').textContent = nota.join(' '); $('#nota-color').hidden = !nota.length;",
  "  $('#previa').innerHTML = '<article class=\"papel chico\">' + membrete(m, '<strong>Cotización COT-0001</strong><div class=\"menor\">' + fecha(hoy()) + '</div>') + '<div class=\"portada\" style=\"' + tinta('Cancún') + '\">' + escena('Cancún') + '<h1>Cancún</h1></div><div class=\"int\"><div class=\"serv\">' + redondo('hotel') + '<strong>Hotel 5 noches</strong><div class=\"num\">$18,500.00</div></div><div class=\"total\"><div>Precio total</div><b>$18,500.00</b></div></div></article>';",
  "}",
  "",
  "/** Achica la imagen hasta que quepa en una celda de la hoja, que admite 50,000 caracteres. */",
  "function prepararLogo(archivo) {",
  "  return new Promise(function (bien, mal) {",
  "    if (!/^image\\//.test(archivo.type)) return mal(new Error('Ese archivo no es una imagen.'));",
  "    if (archivo.size > 15e6) return mal(new Error('La imagen pesa demasiado. Usa una de menos de 15 MB.'));",
  "    var lector = new FileReader();",
  "    lector.onerror = function () { mal(new Error('No se pudo leer la imagen.')); };",
  "    lector.onload = function () {",
  "      var img = new Image();",
  "      img.onerror = function () { mal(new Error('No se pudo abrir la imagen. Prueba con una PNG o JPG.')); };",
  "      img.onload = function () {",
  "        var w = img.naturalWidth || 300, h = img.naturalHeight || 150;",
  "        for (var tope = 1; tope > .15; tope *= .8) {",
  "          var k = Math.min(1, 640 * tope / w, 260 * tope / h), c = document.createElement('canvas');",
  "          if (/svg/.test(archivo.type)) k = Math.min(640 * tope / w, 260 * tope / h);",
  "          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));",
  "          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);",
  "          // Safari no escribe WebP: devuelve PNG, que también sirve.",
  "          var opciones = [c.toDataURL('image/webp', .92), c.toDataURL('image/png')];",
  "          if (archivo.type === 'image/jpeg') opciones.push(c.toDataURL('image/jpeg', .88));",
  "          for (var i = 0; i < opciones.length; i++) if (opciones[i].length <= 45000) return bien(opciones[i]);",
  "        }",
  "        mal(new Error('No se pudo achicar la imagen. Prueba con otra más sencilla.'));",
  "      };",
  "      img.src = lector.result;",
  "    };",
  "    lector.readAsDataURL(archivo);",
  "  });",
  "}",
  "function ponerEn(campoReal, valor) { campoReal.value = valor; campoReal.dispatchEvent(new Event('input', { bubbles: true })); campoReal.dispatchEvent(new Event('change', { bubbles: true })); }",
  "",
  "document.addEventListener('change', function (ev) {",
  "  if (ev.target.id !== 'elige-logo' || !ev.target.files[0]) return;",
  "  var f = $('#marca-datos');",
  "  prepararLogo(ev.target.files[0]).then(function (logo) { if (document.contains(f)) ponerEn(f.elements.logo, logo); }, function (e) { globo(e.message, true); });",
  "  ev.target.value = '';",
  "});",
  "document.addEventListener('click', function (ev) {",
  "  var p = ev.target.closest('[data-paleta]'), q = ev.target.closest('[data-quita-logo]'), f = $('#marca-datos'); if (!f) return;",
  "  if (p) { var c = p.dataset.paleta.split(','); ponerEn(f.elements.color, c[0]); ponerEn(f.elements.acento, c[1]); }",
  "  if (q) ponerEn(f.elements.logo, '');",
  "});",
  "['input', 'change'].forEach(function (tipo) { document.addEventListener(tipo, function (ev) { if (ev.target.form && ev.target.form.id === 'marca-datos') marcaEnVivo(); }); });",
  "// ===== Itinerario del viajero =====",
  "// Qué recibe cada viajero en su PDF: solo lo suyo.",
  "",
  "/** Una parte ligada a una reserva cancelada deja de mostrarse. El localizador siempre sale de la reserva. */",
  "function partesDe_(tabla, expediente, pasajero) {",
  "  var res = {};",
  "  tabla('reservas').forEach(function (r) { if (r.expediente_id === expediente) res[r.id] = r; });",
  "  return tabla('itinerario').filter(function (p) {",
  "    var r = p.reserva_id && res[p.reserva_id];",
  "    return p.expediente_id === expediente && !(r && r.estado === 'cancelada') && (pasajero === undefined || !p.pasajero_id || p.pasajero_id === pasajero);",
  "  }).sort(function (a, b) {",
  "    var x = (a.fecha || '9999') + (a.hora || '99'), y = (b.fecha || '9999') + (b.hora || '99');",
  "    return x < y ? -1 : x > y ? 1 : 0;",
  "  });",
  "}",
  "",
  "/** Todo lo que recibe un viajero, y nada más: sin precios, sin notas internas y sin datos de los demás pasajeros. */",
  "function paqueteItinerario_(tabla, lugar) {",
  "  var uno = function (t, id) { return tabla(t).filter(function (x) { return x.id === id; })[0]; };",
  "  var e = uno('expedientes', lugar.expediente_id), p = uno('pasajeros', lugar.pasajero_id);",
  "  if (!e || !p) return null;",
  "  return {",
  "    viajero: p.nombre, folio: e.folio, destino: e.destino, fecha_inicio: e.fecha_inicio, fecha_fin: e.fecha_fin, documentos: e.documentos, recomendaciones: e.recomendaciones,",
  "    partes: partesDe_(tabla, e.id, p.id).map(function (x) {",
  "      var r = x.reserva_id && uno('reservas', x.reserva_id), o = { localizador: r ? r.localizador : null };",
  "      ['tipo', 'titulo', 'numero', 'fecha', 'hora', 'fecha_fin', 'hora_fin', 'desde', 'hasta', 'direccion', 'telefono', 'indicaciones'].forEach(function (c) { o[c] = x[c]; });",
  "      return o;",
  "    })",
  "  };",
  "}",
  "// ===== Itinerario: la hoja de cada viajero y dónde la arma la agencia. Al viajero le llega como PDF =====",
  "var PARTE = { vuelo: 'Vuelo', hotel: 'Hospedaje', traslado: 'Traslado', tour: 'Actividad', seguro: 'Seguro', otro: 'Otro' };",
  "/** Qué se pregunta de cada tipo. inicio y fin llevan [etiqueta, fecha, hora]. */",
  "var CAMPOS_PARTE = {",
  "  vuelo: { titulo: 'Aerolínea', numero: 'Número de vuelo', desde: 'Sale de', hasta: 'Llega a', inicio: ['Salida', 1, 1], fin: ['Llegada', 1, 1], direccion: 'Terminal o aeropuerto', pide: ['fecha', 'hora', 'hora_fin', 'numero', 'desde', 'hasta'] },",
  "  hotel: { titulo: 'Hotel', inicio: ['Entrada', 1, 1], fin: ['Salida', 1, 1], direccion: 'Dirección', telefono: 'Teléfono del hotel', pide: ['fecha', 'fecha_fin', 'hora', 'direccion'] },",
  "  traslado: { titulo: 'Nombre del traslado', desde: 'Te recogen en', hasta: 'Te llevan a', inicio: ['Recogida', 1, 1], direccion: 'Punto de encuentro', telefono: 'Teléfono del transporte', pide: ['fecha', 'hora', 'direccion', 'telefono'] },",
  "  tour: { titulo: 'Actividad', inicio: ['Empieza', 1, 1], fin: ['Termina', 0, 1], direccion: 'Punto de encuentro', telefono: 'Teléfono', pide: ['fecha', 'hora', 'direccion'] },",
  "  seguro: { titulo: 'Seguro', numero: 'Número de póliza', inicio: ['Desde', 1, 0], fin: ['Hasta', 1, 0], telefono: 'Teléfono de asistencia', pide: ['numero', 'telefono'] },",
  "  otro: { titulo: 'Qué es', inicio: ['Empieza', 1, 1], fin: ['Termina', 0, 1], direccion: 'Dirección', telefono: 'Teléfono', pide: ['fecha', 'hora'] }",
  "};",
  "var FALTA = { fecha: 'fecha', hora: 'hora', hora_fin: 'hora de llegada', fecha_fin: 'día de salida', numero: 'número', desde: 'origen', hasta: 'destino', direccion: 'dirección', telefono: 'teléfono' };",
  "var DOCS = ['Pasaporte vigente', 'Identificación oficial', 'Visa o permiso de entrada', 'Pase de abordar', 'Póliza del seguro de viaje', 'Confirmación del hotel', 'Permiso de salida para menores'];",
  "",
  "function loQueFalta(p) { return CAMPOS_PARTE[p.tipo].pide.filter(function (c) { return !p[c]; }).map(function (c) { return p.tipo === 'traslado' && c === 'direccion' ? 'punto de encuentro' : FALTA[c]; }); }",
  "function renglones(t) { return String(t || '').split('\\n').map(function (x) { return x.replace(/^\\s*[-•*]\\s+/, '').trim(); }).filter(Boolean); }",
  "function diaLargo(f) { var p = f.split('-').map(Number), t = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return t.charAt(0).toUpperCase() + t.slice(1); }",
  "function mapa(d) { return '<a target=\"_blank\" rel=\"noopener\" href=\"https://www.google.com/maps/search/?api=1&amp;query=' + esc(encodeURIComponent(d)) + '\">Abrir en el mapa</a>'; }",
  "function llamable(t) { var n = String(t).split(/ext|[\\/,;]/i)[0].replace(/[^\\d+]/g, ''); return n.length > 6 ? '<a href=\"tel:' + esc(n) + '\">' + esc(t) + '</a>' : esc(t); }",
  "",
  "/** Cada parte en su día. El hospedaje sale dos veces: al entrar y al salir. */",
  "function porDias(partes) {",
  "  var dias = {}, sin = [], pon = function (f, hora, clase, p) { (dias[f] = dias[f] || []).push({ hora: hora, clase: clase, p: p }); };",
  "  partes.forEach(function (p) {",
  "    if (p.tipo === 'seguro') return;",
  "    if (!p.fecha) { sin.push({ p: p }); return; }",
  "    pon(p.fecha, p.hora, p.tipo === 'hotel' ? 'entrada' : '', p);",
  "    if (p.tipo === 'hotel' && p.fecha_fin && p.fecha_fin > p.fecha) pon(p.fecha_fin, p.hora_fin, 'salida', p);",
  "  });",
  "  return { dias: Object.keys(dias).sort().map(function (f) { return { f: f, l: dias[f].sort(function (a, b) { return (a.hora || '99') < (b.hora || '99') ? -1 : (a.hora || '99') > (b.hora || '99') ? 1 : 0; }) }; }), sin: sin };",
  "}",
  "",
  "function dato(nombre, valor) { return valor ? '<div><dt>' + nombre + '</dt><dd>' + valor + '</dd></div>' : ''; }",
  "function eventoHtml(x) {",
  "  var p = x.p, vuelo = p.tipo === 'vuelo', sale = x.clase === 'salida';",
  "  if (sale) return '<li>' + horaHtml(x.hora) + redondo('hotel') + '<div><h4>Salida de ' + esc(p.titulo) + '</h4></div></li>';",
  "  var otroDia = p.fecha_fin && p.fecha_fin !== p.fecha ? '<small>' + breve(p.fecha_fin) + '</small>' : '';",
  "  var ruta = vuelo && (p.desde || p.hasta) ? '<div class=\"pase\"><div><b>' + esc(p.desde || 'Por definir') + '</b><span>' + (p.hora || 'Hora por definir') + '</span></div>' + icono('vuelo') + '<div><b>' + esc(p.hasta || 'Por definir') + '</b><span>' + (p.hora_fin || 'Hora por definir') + otroDia + '</span></div></div>' :",
  "    p.desde || p.hasta ? '<p>' + [p.desde && 'De ' + esc(p.desde), p.hasta && (p.desde ? 'a ' : 'A ') + esc(p.hasta)].filter(Boolean).join(' ') + '</p>' : '';",
  "  var datos = dato(vuelo ? 'Vuelo' : 'Número', esc(p.numero)) + dato('Clave de reservación', p.localizador ? '<span class=\"clave-res\">' + esc(p.localizador) + '</span>' : '') +",
  "    dato('Termina', p.tipo !== 'hotel' && !vuelo ? p.hora_fin : '') + dato('Te quedas hasta', p.tipo === 'hotel' && p.fecha_fin ? fecha(p.fecha_fin) : '') + dato('Teléfono', p.telefono ? llamable(p.telefono) : '');",
  "  return '<li>' + horaHtml(x.hora) + redondo(p.tipo) + '<div><h4>' + (x.clase === 'entrada' ? 'Llegada a ' : '') + esc(p.titulo) + '</h4>' + ruta + (datos ? '<dl>' + datos + '</dl>' : '') +",
  "    (p.direccion ? '<p class=\"donde\">' + esc(p.direccion) + '<span class=\"no-imprimir\"><br>' + mapa(p.direccion) + '</span></p>' : '') + (p.indicaciones ? '<p class=\"indica\">' + esc(p.indicaciones) + '</p>' : '') + '</div></li>';",
  "}",
  "function horaHtml(h) { return '<time>' + (h || '<span class=\"menor\">Hora por definir</span>') + '</time>'; }",
  "",
  "/** La hoja del viajero. d es lo que arma paqueteItinerario_ en itinerario.js. */",
  "function hojaViajero(d, a) {",
  "  var g = porDias(d.partes), h = hoy(), ini = d.fecha_inicio || (g.dias[0] || {}).f, seguros = d.partes.filter(function (p) { return p.tipo === 'seguro'; });",
  "  var cuarto = function (f) { return d.partes.filter(function (p) { return p.tipo === 'hotel' && p.fecha && p.fecha <= f && p.fecha_fin > f; }).map(function (p) { return p.titulo; })[0]; };",
  "  var faltan = d.fecha_inicio ? dias(h, d.fecha_inicio) : null, noches = d.fecha_inicio && d.fecha_fin ? dias(d.fecha_inicio, d.fecha_fin) : 0;",
  "  var cuenta = faltan == null ? '' : faltan > 1 ? 'Faltan ' + faltan + ' días' : faltan === 1 ? 'Sales mañana' : faltan === 0 ? 'Sales hoy' : d.fecha_fin && d.fecha_fin >= h ? 'Ya estás de viaje' : '';",
  "  var cuerpo = g.dias.map(function (x, i) {",
  "    var antes = i && g.dias[i - 1].f, hueco = antes ? dias(antes, x.f) - 1 : 0, libre = '';",
  "    if (hueco > 0) { var c = cuarto(masDias(antes, 1)); libre = '<p class=\"libre\">' + (hueco === 1 ? breve(masDias(antes, 1)) : breve(masDias(antes, 1)) + ' al ' + breve(masDias(x.f, -1))) + ': ' + (hueco === 1 ? 'día libre' : 'días libres') + (c ? ', te hospedas en ' + esc(c) : '') + '</p>'; }",
  "    var n = ini ? dias(ini, x.f) + 1 : 0;",
  "    return libre + '<section class=\"dia' + (x.f === h ? ' es-hoy' : '') + '\"><header><h3>' + diaLargo(x.f) + '</h3><span>' + (x.f === h ? 'Hoy' : n > 0 ? 'Día ' + n : '') + '</span></header><ol>' + x.l.map(eventoHtml).join('') + '</ol></section>';",
  "  }).join('') + (g.sin.length ? '<section class=\"dia\"><header><h3>Fecha por definir</h3></header><ol>' + g.sin.map(eventoHtml).join('') + '</ol></section>' : '');",
  "  var docs = renglones(d.documentos), tips = renglones(d.recomendaciones), w = whats(a.telefono);",
  "  return '<article class=\"papel viajero\" style=\"' + tinta(d.destino) + '\">' + membrete(a, '<strong>Itinerario de viaje</strong><div class=\"menor\">' + esc(d.folio) + '</div>') +",
  "    '<div class=\"portada\">' + escena(d.destino) + '<h1>' + esc(d.destino) + '</h1></div><div class=\"int\"><dl class=\"resumen\">' + dato('Viajero', esc(d.viajero)) + dato('Salida', d.fecha_inicio ? fecha(d.fecha_inicio) : 'Por definir') + dato('Regreso', d.fecha_fin ? fecha(d.fecha_fin) + (noches > 0 ? '<div class=\"menor\">' + plural(noches, 'noche', 'noches') + '</div>' : '') : 'Por definir') + dato('Tu viaje', cuenta).replace('<div>', '<div class=\"no-imprimir\">') + '</dl>' +",
  "    '<h2>Día por día</h2>' + (cuerpo || '<p class=\"vacio\">Tu agencia todavía está preparando los detalles.</p>') + (d.partes.some(function (p) { return p.tipo === 'vuelo' && p.hora; }) ? '<p class=\"menor\">Los horarios están en la hora local de cada ciudad.</p>' : '') +",
  "    (seguros.length ? '<section class=\"bloque\"><h2>Seguro de viaje</h2>' + seguros.map(function (p) { return '<div class=\"serv\">' + redondo('seguro') + '<div><strong>' + esc(p.titulo) + '</strong><dl>' + dato('Póliza', esc(p.numero || p.localizador)) + dato('Asistencia', p.telefono ? llamable(p.telefono) : '') + dato('Vigencia', p.fecha && p.fecha_fin ? breve(p.fecha) + ' al ' + breve(p.fecha_fin) : '') + '</dl>' + (p.indicaciones ? '<p class=\"indica\">' + esc(p.indicaciones) + '</p>' : '') + '</div></div>'; }).join('') + '</section>' : '') +",
  "    (docs.length ? '<section class=\"bloque\"><h2>Documentos que debes llevar</h2><ul class=\"llevar\">' + docs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : '') +",
  "    (tips.length ? '<section class=\"bloque\"><h2>Recomendaciones</h2><ul class=\"consejos\">' + tips.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : '') +",
  "    (a.telefono || a.correo ? '<section class=\"bloque ayuda\"><h2>¿Necesitas ayuda?</h2><p>Escribe o llama a ' + esc(a.nombre) + '.</p><p>' + [a.telefono && llamable(a.telefono), a.correo && esc(a.correo)].filter(Boolean).join('<br>') + '</p>' + (w ? '<a class=\"boton no-imprimir\" target=\"_blank\" rel=\"noopener\" href=\"' + w + '\">' + icono('chat') + 'WhatsApp</a>' : '') + '</section>' : '') + '</div></article>';",
  "}",
  "function nombrePdf(d) { return 'Itinerario ' + d.destino.split(/[,:(]/)[0].trim() + ', ' + d.viajero; }",
  "",
  "// ===== Lado de la agencia =====",
  "function partesViaje(id) { return partesDe_(tabla, id); }",
  "function parteCorta(p) { return p.tipo === 'vuelo' ? [p.titulo, p.numero].filter(Boolean).join(' ') + (p.desde && p.hasta ? ', ' + p.desde + ' a ' + p.hasta : '') : p.titulo; }",
  "",
  "PANTALLAS.itinerario = function (id) {",
  "  var e = uno('expedientes', id); if (!e) return noEsta();",
  "  var partes = partesViaje(id), van = de('expediente_pasajeros', 'expediente_id', id), cl = uno('clientes', e.cliente_id) || {}, ligadas = {};",
  "  tabla('itinerario').forEach(function (p) { if (p.reserva_id) ligadas[p.reserva_id] = 1; });",
  "  var sueltas = reservasDe(id).filter(function (r) { return !ligadas[r.id]; }), viaja = {}, huecos = partes.filter(function (p) { return loQueFalta(p).length; }).length;",
  "  van.forEach(function (x) { viaja[x.pasajero_id] = 1; });",
  "  var fila = function (p) {",
  "    var f = loQueFalta(p), r = p.reserva_id && uno('reservas', p.reserva_id);",
  "    return '<li>' + (p.tipo === 'seguro' ? '<time></time>' : horaHtml(p.hora)) + redondo(p.tipo) + '<div><b>' + esc(parteCorta(p)) + '</b><div class=\"menor\">' + [p.tipo === 'hotel' && p.fecha_fin ? 'Hasta el ' + breve(p.fecha_fin) : '', r && r.localizador ? 'Clave ' + esc(r.localizador) : '', p.direccion ? esc(p.direccion) : ''].filter(Boolean).join(', ') + '</div>' +",
  "      (p.pasajero_id ? '<div class=\"menor\">' + (viaja[p.pasajero_id] ? 'Solo para ' + esc(nombreDe('pasajeros', p.pasajero_id)) : '<span class=\"rojo\">Es para alguien que ya no viaja: nadie la ve</span>') + '</div>' : '') + (f.length ? '<div class=\"ambar\">Falta ' + f.join(', ') + '</div>' : '') + '</div>' +",
  "      '<div class=\"acciones\">' + abre('parte/' + p.id, 'Editar', 'liga') + boton('Quitar', 'quitarParte', { id: p.id }, 'liga tenue', 'data-confirma=\"¿Quitar ' + esc(esc(parteCorta(p))) + ' del itinerario? La reserva no cambia.\"') + '</div></li>';",
  "  };",
  "  var dias_ = {}, orden = [];",
  "  partes.forEach(function (p) { var k = p.fecha || ''; if (!dias_[k]) { dias_[k] = []; orden.push(k); } dias_[k].push(p); });",
  "  var html = encabezado('Itinerario, ' + esc(e.destino), ir('expediente/' + id, 'Expediente ' + esc(e.folio)) + ', ' + rango(e), van.length ? ir('viajero/' + van[0].id, 'Ver como viajero', 'boton sec') : '');",
  "  html += '<div class=\"cifras\">' + cifra('Partes del itinerario', partes.length, partes.length ? '' : 'Tráelas de las reservas') + cifra('Con datos por completar', huecos, huecos ? 'El viajero vería “por definir”' : partes.length ? 'Todo completo' : '', '', huecos ? 'ambar' : '') + cifra('Viajeros', van.length, 'Se eligen en el expediente') + '</div>';",
  "  html += '<div class=\"rejilla r32\"><div class=\"rejilla\" style=\"align-content:start\">' +",
  "    tarjeta('Día por día', (sueltas.length ? '<div class=\"traer\"><span>' + (sueltas.length === 1 ? 'Hay 1 reserva que no está en el itinerario.' : 'Hay ' + sueltas.length + ' reservas que no están en el itinerario.') + '</span>' + boton('Traer de las reservas', 'armarItinerario', { expediente_id: id }, 'boton') + '</div>' : '') +",
  "      (orden.map(function (k) { return '<h3 class=\"fecha-parte\">' + (k ? diaLargo(k) : 'Sin fecha') + '</h3><ol class=\"partes\">' + dias_[k].map(fila).join('') + '</ol>'; }).join('') || (sueltas.length ? '' : '<p class=\"vacio\">Agrega el primer vuelo, hotel o actividad.</p>')) +",
  "      '<div class=\"arriba\"><p class=\"menor\">Agregar</p><div class=\"acciones\">' + Object.keys(PARTE).map(function (t) { return abre('parte/' + id + ':' + t, icono(t) + PARTE[t], 'boton sec'); }).join('') + '</div></div>') +",
  "    tarjeta('Documentos y recomendaciones', forma('avisos-viaje', 'editarAvisosViaje', { id: id, v: e.actualizado_en }, 1,",
  "      area('Documentos que debe llevar, uno por renglón', 'documentos', e.documentos) + '<div class=\"sugeridos todo\">' + DOCS.map(function (x) { return '<button type=\"button\" data-suma=\"' + esc(x) + '\">' + icono('mas') + esc(x) + '</button>'; }).join('') + '</div>' +",
  "      area('Recomendaciones, una por renglón', 'recomendaciones', e.recomendaciones) + '<p class=\"menor todo\">Lo ven todos los viajeros. No escribas aquí números de pasaporte ni datos de una sola persona.</p>' + enviar('Guardar textos', 'sec'))) + '</div>' +",
  "    '<div>' + tarjeta('PDF para cada viajero', '<p class=\"menor\">Cada PDF lleva solo lo de esa persona, sin precios. Tú lo mandas: el cliente no entra al sistema.</p>' + lista(van.map(function (x) {",
  "      return '<li><div class=\"fila\"><b>' + esc(nombreDe('pasajeros', x.pasajero_id)) + '</b><div class=\"acciones\">' + ir('viajero/' + x.id, 'Ver', 'liga') + botonPdf('itinerario:' + x.id, 'PDF') + '</div></div></li>';",
  "    }), 'Marca quién viaja en el expediente.')) + '</div></div>';",
  "  return html;",
  "};",
  "",
  "PANTALLAS.viajero = function (id) {",
  "  var x = uno('expediente_pasajeros', id), d = x && paqueteItinerario_(tabla, x); if (!d) return noEsta();",
  "  return '<div class=\"no-imprimir encabezado\" style=\"max-width:800px;margin:0 auto 14px\">' + ir('itinerario/' + x.expediente_id, 'Volver al itinerario') + botonPdf('itinerario:' + id, 'PDF para el viajero') + '</div>' + hojaViajero(d, marca());",
  "};",
  "",
  "VENTANAS.parte = function (cual) {",
  "  var nueva = cual.indexOf(':') >= 0, trozos = cual.split(':'), p = nueva ? { tipo: trozos[1] } : uno('itinerario', cual) || { tipo: 'otro' }, exp = nueva ? trozos[0] : p.expediente_id, c = CAMPOS_PARTE[p.tipo];",
  "  var t = function (k, extra, clase) { return c[k] ? campo(c[k], k, p[k], extra, clase) : ''; };",
  "  var momento = function (m, sufijo) { return m ? (m[1] ? campoFecha(m[0], 'fecha' + sufijo, p['fecha' + sufijo] || (nueva && !sufijo ? (uno('expedientes', exp) || {}).fecha_inicio : '')) : '') + (m[2] ? campo(m[1] ? 'Hora' : m[0], 'hora' + sufijo, p['hora' + sufijo], 'type=\"time\" aria-label=\"' + m[0] + ', hora\"') : '') : ''; };",
  "  var res = reservasDe(exp).filter(function (r) { return r.tipo === p.tipo; }).map(function (r) { return [r.id, r.descripcion + (r.localizador ? ' (' + r.localizador + ')' : '')]; }), van = viajeros(exp).map(function (x) { return [x.id, x.nombre]; });",
  "  return '<h2>' + (nueva ? 'Agregar: ' : 'Editar: ') + PARTE[p.tipo].toLowerCase() + '</h2>' + forma('parte-datos', nueva ? 'crearParte' : 'editarParte', nueva ? { expediente_id: exp, tipo: p.tipo } : { id: p.id, tipo: p.tipo, v: p.actualizado_en }, 2,",
  "    t('titulo', 'required maxlength=\"300\"', c.numero ? '' : 'todo') + t('numero') + t('desde', p.tipo === 'vuelo' ? 'placeholder=\"GDL\"' : '') + t('hasta', p.tipo === 'vuelo' ? 'placeholder=\"CUN\"' : '') + momento(c.inicio, '') + momento(c.fin, '_fin') + t('direccion', '', 'todo') + t('telefono', 'type=\"tel\"', 'todo') + area('Indicaciones para el viajero', 'indicaciones', p.indicaciones) +",
  "    (res.length ? selector('Reserva', 'reserva_id', res, p.reserva_id, 'Sin reserva') : '') + (van.length > 1 ? selector('Quién la ve', 'pasajero_id', van, p.pasajero_id, 'Todos los viajeros') : '') +",
  "    '<div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Guardar</button></div>');",
  "};",
  "",
  "document.addEventListener('click', function (ev) {",
  "  var b = ev.target.closest('[data-suma]'); if (!b) return;",
  "  var t = b.form.elements.documentos;",
  "  if (renglones(t.value).indexOf(b.dataset.suma) >= 0) return;",
  "  t.value = t.value.replace(/\\s+$/, '') + (t.value.trim() ? '\\n' : '') + b.dataset.suma;",
  "  t.dispatchEvent(new Event('input', { bubbles: true }));",
  "});",
  "// ===== Finanzas: cuánto ganó de verdad la agencia (solo la dueña) =====",
  "/** Comisión que el proveedor ya debe a la agencia y todavía no llega. */",
  "function comisionesPorCobrar() { return porPagar().filter(function (r) { return r.comision > 0 && !r.comision_fecha; }); }",
  "function margen(utilidad, venta) { return venta > 0 ? Math.round(utilidad / venta * 1000) / 10 + '%' : 'Sin venta'; }",
  "function monto(n) { return '<span class=\"' + (n < 0 ? 'rojo' : '') + '\">' + dinero(n) + '</span>'; }",
  "function totales(viajes) {",
  "  var s = function (c) { return suma(viajes, function (e) { return e[c]; }); }, r = { venta: s('total'), costo: s('costo'), comision: s('comision'), utilidad: s('utilidad') };",
  "  r.caja = r2(s('pagado') + suma(viajes, function (e) { return suma(reservasDe(e.id), function (x) { return x.comision_fecha ? x.comision : 0; }); }) - s('pagadoProv'));",
  "  return r;",
  "}",
  "",
  "/** Finanzas tiene dos pestañas: lo que se ganó y el dinero que entra y sale. */",
  "function cabezaFinanzas(cual) {",
  "  return encabezado('Finanzas', cual === 'pagos' ? 'Lo que entra de clientes y lo que sale a proveedores' : 'Lo que ganó la agencia, no solo lo que vendió') +",
  "    '<nav class=\"filtros pestanas\" aria-label=\"Finanzas\">' + [['finanzas', 'Ganancias', 'ganancias'], ['finanzas/pagos', 'Pagos', 'pagos']].map(function (x) { return ir(x[0], x[1], 'ficha', x[2] === cual ? 'aria-current=\"page\"' : ''); }).join('') + '</nav>';",
  "}",
  "PANTALLAS.finanzas = function (cual) {",
  "  if (YO.rol !== 'duena') return encabezado('Finanzas') + '<p>Este panel es solo para la dueña. El pago de un cliente se registra en su expediente.</p>';",
  "  if (cual === 'pagos') return panelPagos();",
  "  var h = hoy(), p = filtros.finanzas || (filtros.finanzas = { desde: h.slice(0, 5) + '01-01', hasta: h.slice(0, 5) + '12-31' }), base = filtros.finBase || 'venta', modo = filtros.finDetalle || 'viajes';",
  "  var cuandoFue = function (e) { return base === 'venta' ? local(e.creado_en) : e.fecha_inicio; };",
  "  var todos = tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp), en = todos.filter(function (e) { var f = cuandoFue(e); return f && f >= p.desde && f <= p.hasta; }), t = totales(en);",
  "  var reservas = [].concat.apply([], en.map(function (e) { return reservasDe(e.id); })), mes = h.slice(0, 8) + '01', antes = masDias(mes, -1), sig = masDias(mes, 32).slice(0, 8) + '01', ano = h.slice(0, 4);",
  "  var rangos = [['Este mes', mes, masDias(sig, -1)], ['Mes pasado', antes.slice(0, 8) + '01', antes], ['Este año', ano + '-01-01', ano + '-12-31'], ['Año pasado', ano - 1 + '-01-01', ano - 1 + '-12-31']];",
  "  var html = cabezaFinanzas('ganancias') +",
  "    '<div class=\"filtros periodo\">' + rangos.map(function (r) { return '<button type=\"button\" class=\"ficha\" data-rango=\"finanzas\" data-desde=\"' + r[1] + '\" data-hasta=\"' + r[2] + '\" aria-pressed=\"' + (p.desde === r[1] && p.hasta === r[2]) + '\">' + r[0] + '</button>'; }).join('') + '<span class=\"acciones empuja\"><label>Desde <input type=\"date\" class=\"suelto\" data-rango=\"finanzas\" data-periodo=\"desde\" value=\"' + esc(p.desde) + '\"></label><label>Hasta <input type=\"date\" class=\"suelto\" data-rango=\"finanzas\" data-periodo=\"hasta\" value=\"' + esc(p.hasta) + '\"></label></span></div>' +",
  "    '<div class=\"filtros\">' + fichas('finBase', [['venta', 'Según cuándo se vendió'], ['viaje', 'Según cuándo viajan']], base) + '</div>';",
  "  html += '<div class=\"cifras\">' + cifra('Vendido', dinero(t.venta), plural(en.length, 'viaje', 'viajes')) + cifra('Costo de proveedores', dinero(t.costo), t.venta ? margen(t.costo, t.venta) + ' de lo vendido' : '') + cifra('Comisiones de proveedores', dinero(t.comision), 'Lo que ellos te pagan') + cifra('Utilidad', dinero(t.utilidad), t.venta ? margen(t.utilidad, t.venta) + ' de lo vendido' : 'Sin ventas en el periodo', '', t.utilidad < 0 ? 'rojo' : 'verde') + '</div>';",
  "",
  "  // Lo pendiente no depende del periodo: es lo que falta hoy.",
  "  var cobrar = porCobrar(), pagar = porPagar().filter(function (r) { return r.saldo > 0; }), com = comisionesPorCobrar(), sc = suma(cobrar, function (e) { return e.saldo; }), sp = suma(pagar, function (r) { return r.saldo; }), sk = suma(com, function (r) { return r.comision; });",
  "  var pend = function (ruta, ico, nombre, detalle, valor) { return '<li>' + ir(ruta, '<div class=\"quien\">' + redondo(ico) + '<div><b>' + nombre + '</b><div class=\"menor\">' + detalle + '</div></div></div><b>' + dinero(valor) + '</b>', 'fila') + '</li>'; };",
  "  var meses = ultimosMeses(12), porMes = meses.map(function (m) { var l = todos.filter(function (e) { return String(cuandoFue(e)).slice(0, 7) === m.clave; }), x = totales(l); x.n = l.length; return x; }), seis = meses.slice(6), ult = porMes.slice(6);",
  "  html += '<div class=\"rejilla r32 par separa\">' + tarjeta('Venta y utilidad por mes', columnasMes(seis, [{ nombre: 'Venta', valores: ult.map(function (x) { return x.venta; }) }, { nombre: 'Utilidad', valores: ult.map(function (x) { return Math.max(0, x.utilidad); }) }], seis.map(function (m, i) { return m.largo + '\\nVenta ' + dinero(ult[i].venta) + '\\nUtilidad ' + dinero(ult[i].utilidad) + '\\nMargen ' + margen(ult[i].utilidad, ult[i].venta); })), '', false, '<span class=\"leyenda\"><span><i></i>Venta</span><span><i class=\"dos\"></i>Utilidad</span></span>') +",
  "    tarjeta('Pagos pendientes', '<ul class=\"lista\">' + pend('finanzas/pagos', 'clientes', 'Te deben los clientes', plural(cobrar.length, 'viaje con saldo', 'viajes con saldo'), sc) + pend('reservas', 'proveedores', 'Debes a proveedores', plural(pagar.length, 'reserva por pagar', 'reservas por pagar'), sp) +",
  "      '<li><div class=\"fila\"><div class=\"quien\">' + redondo('pagos') + '<div><b>Comisiones por recibir</b><div class=\"menor\">' + plural(com.length, 'reserva', 'reservas') + '</div></div></div><b>' + dinero(sk) + '</b></div></li></ul><div class=\"arriba fila\"><b>' + (sc + sk >= sp ? 'Quedaría a tu favor' : 'Sale de lo que ya cobraste') + '</b><b class=\"grande\">' + dinero(Math.abs(r2(sc + sk - sp))) + '</b></div>') + '</div>';",
  "",
  "  // Detalle del periodo",
  "  var flojas = reservas.filter(function (r) { return r.precio > 0 && r.utilidad < 0; }), sinPrecio = reservas.filter(function (r) { return !r.precio && r.costo > 0; });",
  "  html += (flojas.length || sinPrecio.length ? '<div class=\"traer revisar-fin\">' + icono('alerta') + '<span>' + [flojas.length && plural(flojas.length, 'reserva te deja pérdida', 'reservas te dejan pérdida'), sinPrecio.length && plural(sinPrecio.length, 'reserva no tiene precio de venta', 'reservas no tienen precio de venta')].filter(Boolean).join(' y ') + '. Búscalas en rojo en la utilidad por reservación.</span></div>' : '');",
  "  var filas = modo === 'viajes' ? en.slice().sort(por('utilidad', true)).map(function (e) {",
  "    return '<tr data-busca=\"' + busca(e) + '\">' + td('<div class=\"quien\">' + etiqueta(e.destino) + '<div>' + ir('expediente/' + e.id, esc(e.destino)) + '<div class=\"menor\">' + esc(e.folio) + ', ' + esc(e.cliente) + '</div></div></div>') + td(breve(cuandoFue(e)), 'nr') + td(dinero(e.total), 'num') + td(dinero(e.costo), 'num') + td(dinero(e.comision), 'num') + td('<b>' + monto(e.utilidad) + '</b>', 'num') + td(margen(e.utilidad, e.total), 'num') + '</tr>';",
  "  }) : reservas.slice().sort(por('utilidad')).map(function (r) {",
  "    return '<tr data-busca=\"' + esc(plano([r.descripcion, r.proveedor, r.exp.folio, r.exp.destino].join(' '))) + '\">' + td('<div class=\"quien\">' + redondo(r.tipo) + '<div><b>' + esc(r.descripcion) + '</b><div class=\"menor\">' + ir('expediente/' + r.expediente_id, esc(r.exp.folio)) + ', ' + esc(r.proveedor || 'Sin proveedor') + '</div></div></div>') + td(breve(cuandoFue(r.exp)), 'nr') + td(r.precio ? dinero(r.precio) : '<span class=\"rojo\">Sin precio</span>', 'num') + td(dinero(r.costo), 'num') + td(dinero(r.comision), 'num') + td('<b>' + monto(r.utilidad) + '</b>', 'num') + td(margen(r.utilidad, r.precio), 'num') + td(abre('ganancia/' + r.id, 'Editar', 'liga')) + '</tr>';",
  "  });",
  "  html += tarjeta('Dónde ganaste', buscador(modo === 'viajes' ? 'Folio, cliente o destino' : 'Servicio, proveedor o destino', fichas('finDetalle', [['viajes', 'Por viaje'], ['reservas', 'Por reservación']], modo)) + tablaHtml([modo === 'viajes' ? 'Viaje' : 'Reservación', base === 'venta' ? 'Venta' : 'Salida', '>Precio', '>Costo', '>Comisión', '>Utilidad', '>Margen'].concat(modo === 'viajes' ? [] : ['']), filas, 'Sin ventas en el periodo.'), 'abierta separa', true);",
  "",
  "  var junta = function (clave) { var o = {}; reservas.forEach(function (r) { var k = clave(r); o[k] = r2((o[k] || 0) + r.utilidad); }); return Object.keys(o).map(function (k) { return [k, o[k], monto(o[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 7); };",
  "  html += '<div class=\"rejilla r2 separa\">' + tarjeta('Utilidad por tipo de servicio', tendidas(junta(function (r) { return ETQ.tipo_servicio[r.tipo]; }), 'Sin reservas en el periodo.')) + tarjeta('Utilidad por proveedor', tendidas(junta(function (r) { return r.proveedor || 'Sin proveedor'; }), 'Sin reservas en el periodo.')) + '</div>';",
  "  html += tarjeta('Rentabilidad mensual', tablaHtml(['Mes', '>Viajes', '>Venta', '>Costo', '>Comisiones', '>Utilidad', '>Margen'], meses.map(function (m, i) {",
  "    var x = porMes[i]; return x.n ? '<tr>' + td(m.largo.charAt(0).toUpperCase() + m.largo.slice(1) + ' ' + m.clave.slice(0, 4)) + td(x.n, 'num') + td(dinero(x.venta), 'num') + td(dinero(x.costo), 'num') + td(dinero(x.comision), 'num') + td('<b>' + monto(x.utilidad) + '</b>', 'num') + td(margen(x.utilidad, x.venta), 'num') + '</tr>' : '';",
  "  }).filter(Boolean).reverse(), 'Todavía no hay ventas.'), '', true, '<small>Últimos doce meses</small>');",
  "",
  "  // Lo cancelado no suma en la utilidad, pero el dinero que ya se movió no debe perderse de vista.",
  "  var movido = tabla('expedientes').filter(function (e) { return e.estado === 'cancelado'; }).map(verExp).map(function (e) { return { a: 'expediente/' + e.id, t: e.folio + ', ' + e.destino, entro: e.pagado, salio: e.pagadoProv }; })",
  "    .concat(tabla('reservas').filter(function (r) { var e = uno('expedientes', r.expediente_id); return e && e.estado !== 'cancelado' && r.estado === 'cancelada'; }).map(verRes).map(function (r) { return { a: 'expediente/' + r.expediente_id, t: r.descripcion + ', ' + r.exp.folio, entro: 0, salio: r.pagado }; })).filter(function (x) { return x.entro || x.salio; });",
  "  if (movido.length) html += '<div class=\"arriba-suelta\">' + tarjeta('Cancelaciones con dinero de por medio', '<p class=\"menor\">No cuentan en la utilidad. Si devuelves o te devuelven el dinero, quita ese pago en el expediente.</p>' + lista(movido.map(function (x) { return '<li>' + ir(x.a, '<div><b>' + esc(x.t) + '</b></div><div class=\"menor\">' + [x.entro && 'Cobraste ' + dinero(x.entro), x.salio && 'Pagaste ' + dinero(x.salio)].filter(Boolean).join('<br>') + '</div>', 'fila') + '</li>'; }), '')) + '</div>';",
  "  return html + '<p class=\"menor nota-fin\">La utilidad es precio de venta, menos costo del proveedor, más la comisión que te paga. No descuenta gastos de la oficina, comisiones del banco ni impuestos. De los viajes de este periodo ya tienes en caja ' + dinero(t.caja) + '.</p>';",
  "};",
  "",
  "VENTANAS.ganancia = function (id) {",
  "  var r = verRes(uno('reservas', id) || {});",
  "  return '<h2>Precio, costo y comisión</h2><p style=\"margin-bottom:14px\">' + esc(r.descripcion) + '</p>' + forma('ganancia-datos', 'editarGanancia', { id: id, v: r.actualizado_en }, 2, campoDinero('Precio de venta al cliente', 'precio', r.precio) + campoDinero('Costo del proveedor', 'costo', r.costo) + campoDinero('Comisión que te paga el proveedor', 'comision', r.comision) + campoFecha('Fecha en que la recibiste', 'comision_fecha', r.comision_fecha) +",
  "    '<p class=\"menor todo\">Si pagas al proveedor el precio ya con descuento, pon ese costo y deja la comisión en 0, para no contarla dos veces. Al cambiar el precio cambia también el total que debe el cliente.</p><div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Guardar</button></div>');",
  "};",
  "",
  "/** En el expediente: qué deja cada reserva. */",
  "function gananciaViaje(e, res) {",
  "  var vivas = res.filter(function (r) { return r.estado !== 'cancelada'; }), resto = r2(e.total - suma(vivas, function (r) { return r.precio; }));",
  "  return tarjeta('Utilidad por reserva', tablaHtml(['Servicio', '>Precio', '>Costo', '>Comisión del proveedor', '>Utilidad', '>Margen', ''], vivas.map(function (r) {",
  "    return '<tr>' + td('<div class=\"quien\">' + redondo(r.tipo) + '<div>' + esc(r.descripcion) + '</div></div>') + td(r.precio ? dinero(r.precio) : '<span class=\"rojo\">Sin precio</span>', 'num') + td(dinero(r.costo), 'num') + td(r.comision ? dinero(r.comision) + '<div class=\"menor\">' + (r.comision_fecha ? 'Recibida ' + breve(r.comision_fecha) : '<span class=\"ambar\">Por recibir</span>') + '</div>' : dinero(0), 'num') + td('<b>' + monto(r.utilidad) + '</b>', 'num') + td(margen(r.utilidad, r.precio), 'num') + td(abre('ganancia/' + r.id, 'Editar', 'liga')) + '</tr>';",
  "  }).concat(resto ? ['<tr>' + td('Diferencia con el total de la venta') + td(dinero(resto), 'num') + td('') + td('') + td(monto(resto), 'num') + td('') + td('') + '</tr>'] : []), 'Sin reservas.'), 'separa', true, '<small>Utilidad del viaje: ' + dinero(e.utilidad) + '</small>');",
  "}",
  "",
  "/** Pestaña Pagos. */",
  "function panelPagos() {",
  "  var p = filtros.pagos || (filtros.pagos = { desde: hoy().slice(0, 8) + '01', hasta: hoy() });",
  "  var dentro = function (x) { return x.fecha >= p.desde && x.fecha <= p.hasta; }, m = function (x) { return x.monto; };",
  "  var entra = tabla('pagos_cliente').filter(dentro).sort(por('fecha', true)), sale = tabla('pagos_proveedor').filter(dentro).sort(por('fecha', true)), cobrar = porCobrar(), te = suma(entra, m), ts = suma(sale, m);",
  "  var meses = ultimosMeses(6), en = function (t) { return meses.map(function (x) { return suma(tabla(t).filter(function (y) { return String(y.fecha).slice(0, 7) === x.clave; }), m); }); }, a = en('pagos_cliente'), b = en('pagos_proveedor'), met = {};",
  "  entra.forEach(function (x) { met[x.metodo] = (met[x.metodo] || 0) + x.monto; });",
  "  var h = hoy(), mes = h.slice(0, 8) + '01', antes = masDias(mes, -1), rangos = [['Este mes', mes, h], ['Mes pasado', antes.slice(0, 8) + '01', antes], ['Últimos 90 días', hoy(-89), h], ['Este año', h.slice(0, 5) + '01-01', h]];",
  "  return cabezaFinanzas('pagos') +",
  "    '<div class=\"filtros periodo\">' + rangos.map(function (r) { return '<button type=\"button\" class=\"ficha\" data-desde=\"' + r[1] + '\" data-hasta=\"' + r[2] + '\" aria-pressed=\"' + (p.desde === r[1] && p.hasta === r[2]) + '\">' + r[0] + '</button>'; }).join('') + '<span class=\"acciones empuja\"><label>Desde <input type=\"date\" class=\"suelto\" data-periodo=\"desde\" value=\"' + esc(p.desde) + '\"></label><label>Hasta <input type=\"date\" class=\"suelto\" data-periodo=\"hasta\" value=\"' + esc(p.hasta) + '\"></label></span></div>' +",
  "    '<div class=\"cifras\">' + cifra('Entró de clientes', dinero(te), plural(entra.length, 'pago', 'pagos') + ' en el periodo', '', 'verde') + cifra('Salió a proveedores', dinero(ts), plural(sale.length, 'pago', 'pagos') + ' en el periodo') + cifra('Diferencia', dinero(te - ts), te >= ts ? 'Entró más de lo que salió' : 'Salió más de lo que entró', '', te < ts ? 'rojo' : '') + cifra('Por cobrar', dinero(suma(cobrar, function (e) { return e.saldo; })), 'de todos los viajes') + '</div>' +",
  "    '<div class=\"rejilla r32 par separa\">' + tarjeta('Entradas y salidas', columnasMes(meses, [{ nombre: 'Entró', valores: a }, { nombre: 'Salió', valores: b }], meses.map(function (x, i) { return x.largo + '\\nEntró ' + dinero(a[i]) + '\\nSalió ' + dinero(b[i]); })), '', false, '<span class=\"leyenda\"><span><i></i>Entró</span><span><i class=\"dos\"></i>Salió</span></span>') +",
  "    tarjeta('Cómo pagan los clientes', tendidas(Object.keys(met).map(function (k) { return [ETQ.metodo_pago[k], met[k], dinero(met[k])]; }).sort(function (x, y) { return y[1] - x[1]; }), 'Sin pagos en el periodo.')) + '</div>' +",
  "    tarjeta('Saldos por cobrar', tablaHtml(['Cliente', 'Viaje', 'Salida', 'Avance', '>Total', '>Debe', ''], cobrar.map(function (e) {",
  "      var c = uno('clientes', e.cliente_id) || {};",
  "      return '<tr>' + td('<div class=\"quien\"><b>' + esc(e.cliente) + '</b></div>') + td('<div class=\"quien\">' + etiqueta(e.destino) + '<div>' + ir('expediente/' + e.id, esc(e.folio)) + '<div class=\"menor\">' + esc(e.destino) + '</div></div></div>') + td(breve(e.fecha_inicio) + (e.fecha_inicio ? '<div class=\"menor\">' + cuando(e.fecha_inicio) + '</div>' : ''), 'nr') + td('<div style=\"min-width:90px\">' + pista(pct(e.pagado, e.total)) + '<span class=\"menor\">' + pct(e.pagado, e.total) + '%</span></div>') + td(dinero(e.total), 'num') + td('<span class=\"ambar\">' + dinero(e.saldo) + '</span>', 'num') + td(whats(c.telefono) ? botonRecuerda({ c: c, tipo: 'cobro', clave: 'cobro:' + e.id, texto: textoCobro(e) }, 'liga', 'Recordar por WhatsApp') : '', 'nr') + '</tr>';",
  "    }), 'Nadie debe nada.'), 'separa', true) + '<div class=\"rejilla r2\">' +",
  "    tarjeta('Pagos de clientes', tablaHtml(['Fecha', 'Cliente', 'Método', '>Monto'], entra.map(function (x) {",
  "      var e = uno('expedientes', x.expediente_id) || {};",
  "      return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('clientes', e.cliente_id)) + '<div class=\"menor\">' + ir('expediente/' + x.expediente_id, esc(e.folio)) + ' ' + esc(x.referencia) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num verde') + '</tr>';",
  "    }), 'Sin pagos en el periodo.'), '', true) +",
  "    tarjeta('Pagos a proveedores', tablaHtml(['Fecha', 'Proveedor', 'Método', '>Monto'], sale.map(function (x) {",
  "      var r = uno('reservas', x.reserva_id) || {}, e = uno('expedientes', r.expediente_id) || {};",
  "      return '<tr>' + td(breve(x.fecha), 'nr') + td(esc(nombreDe('proveedores', r.proveedor_id) || 'Sin proveedor') + '<div class=\"menor\">' + ir('expediente/' + e.id, esc(e.folio)) + ' ' + esc(r.descripcion) + '</div>') + td(ETQ.metodo_pago[x.metodo]) + td(dinero(x.monto), 'num') + '</tr>';",
  "    }), 'Sin pagos en el periodo.'), '', true) + '</div>';",
  "}",
  "// Una dirección guardada de la versión anterior sigue abriendo.",
  "PANTALLAS.pagos = function () { return PANTALLAS.finanzas('pagos'); };",
  "// ===== Planes de viaje: paquetes con precio fijo para ofrecer a varios clientes =====",
  "var COBRO = { persona: 'Por persona', grupo: 'Por todo el grupo' };",
  "function serviciosPlan(id) { return de('plan_servicios', 'plan_id', id).sort(function (a, b) { return a.dia - b.dia || a.orden - b.orden; }); }",
  "function destinosDe(p) { var l = renglones(p.destinos); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || ''; }",
  "function duracion(p) { return p.noches ? plural(p.noches + 1, 'día', 'días') + ' y ' + plural(p.noches, 'noche', 'noches') : '1 día'; }",
  "function vencido(p) { return !!p.vigencia && p.vigencia < hoy(); }",
  "/** Las cuentas del plan completo, para el número de personas con que se calculó. */",
  "function cuentasPlan(p) {",
  "  var costo = suma(serviciosPlan(p.id), function (s) { return (s.costo || 0) * (s.por === 'persona' ? p.personas : 1); }), venta = p.cobro === 'grupo' ? p.precio : r2(p.precio * p.personas);",
  "  return { costo: costo, venta: venta, utilidad: r2(venta - costo) };",
  "}",
  "",
  "PANTALLAS.planes = function () {",
  "  var duena = YO.rol === 'duena', f = filtros.planes || 'activos', todos = tabla('planes').slice().sort(por('creado_en', true)), l = todos.filter(function (p) { return f === 'archivados' ? p.archivado : !p.archivado; });",
  "  var vendidas = tabla('cotizaciones').filter(function (c) { return c.plan_id && c.estado === 'aceptada'; }), hechas = tabla('cotizaciones').filter(function (c) { return c.plan_id; }), act = todos.filter(function (p) { return !p.archivado; });",
  "  return encabezado('Planes', 'Paquetes con precio fijo, listos para ofrecer', duena ? ir('plan-nuevo', icono('mas') + 'Nuevo plan', 'boton') : '') +",
  "    '<div class=\"cifras\">' + cifra('Planes activos', act.length, plural(act.filter(function (p) { return !vencido(p); }).length, 'vigente', 'vigentes')) + cifra('Cotizaciones hechas', hechas.length, 'a partir de un plan') + cifra('Viajes vendidos', vendidas.length, 'de esas cotizaciones') + cifra('Vencidos', act.filter(vencido).length, 'cambia su vigencia o archívalos', '', act.some(vencido) ? 'ambar' : '') + '</div>' +",
  "    buscador('Nombre o destino', fichas('planes', [['activos', 'Activos'], ['archivados', 'Archivados']], f)) +",
  "    (l.length ? '<div class=\"viajes\">' + l.map(function (p) {",
  "      var n = serviciosPlan(p.id).length;",
  "      return ir('plan/' + p.id, '<div class=\"foto\">' + escena(p.destinos) + etiqueta(p.destinos) + '</div><div class=\"det\"><div><h3>' + esc(p.nombre) + '</h3><p>' + esc(destinosDe(p)) + '</p><p class=\"menor\">' + duracion(p) + ', ' + plural(n, 'servicio', 'servicios') + '</p></div><div class=\"precio-plan\"><b>' + dinero(p.precio).replace(/\\.00$/, '') + '</b><span class=\"menor\">' + (p.cobro === 'grupo' ? 'hasta ' + plural(p.personas, 'persona', 'personas') : 'por persona') + '</span></div>' +",
  "        (p.vigencia ? '<p class=\"' + (vencido(p) ? 'rojo' : 'menor') + '\">' + (vencido(p) ? 'Venció ' : 'Vigente hasta ') + fecha(p.vigencia) + '</p>' : '') + '</div>', 'viaje', 'style=\"' + tinta(p.destinos) + '\" data-busca=\"' + esc(plano(p.nombre + ' ' + p.destinos)) + '\"');",
  "    }).join('') + '</div>' : '<p class=\"vacio\">' + (f === 'archivados' ? 'No hay planes archivados.' : duena ? 'Crea tu primer plan. También puedes abrir una cotización que te gustó y presionar Guardar como plan.' : 'La dueña todavía no crea planes.') + '</p>');",
  "};",
  "",
  "function camposPlan(p) {",
  "  return campo('Nombre del plan', 'nombre', p.nombre, 'required maxlength=\"300\" placeholder=\"Caribe para dos\"', 'todo') + area('Destinos, uno por renglón', 'destinos', p.destinos).replace('<textarea', '<textarea required') + campo('Noches', 'noches', p.noches, 'type=\"number\" min=\"0\" max=\"365\" step=\"1\" required') + campoFecha('Vigente hasta', 'vigencia', p.vigencia) +",
  "    selector('El precio es', 'cobro', COBRO, p.cobro || 'persona') + campo('Personas', 'personas', p.personas || 2, 'type=\"number\" min=\"1\" step=\"1\" required') + campoDinero('Precio fijo', 'precio', p.precio || '') + campo('Precio por menor', 'precio_menor', p.precio_menor || '', 'type=\"number\" step=\"0.01\" min=\"0\" inputmode=\"decimal\" placeholder=\"Igual que adulto\"') +",
  "    '<p class=\"menor todo\">Si el precio es por persona, Personas sirve para calcular tu utilidad. Si es por grupo, es el máximo que puede viajar.</p>' + area('Qué no incluye, uno por renglón', 'no_incluye', p.no_incluye) + area('Condiciones para el cliente', 'notas', p.notas);",
  "}",
  "",
  "PANTALLAS['plan-nuevo'] = function () {",
  "  if (YO.rol !== 'duena') return encabezado('Planes') + '<p>Solo la dueña crea planes.</p>';",
  "  var otros = tabla('planes').slice().sort(por('nombre'));",
  "  return encabezado('Nuevo plan', 'Después agregas hotel, transporte y actividades.') + '<div class=\"rejilla r32\"><div>' + tarjeta('Datos del plan', forma('plan-nuevo', 'crearPlan', {}, 2, camposPlan({ noches: 3 }) + enviar('Crear y agregar servicios'), 'data-despues=\"plan\"')) + '</div><div>' +",
  "    tarjeta('Partir de uno guardado', '<p class=\"menor\" style=\"margin-bottom:8px\">Se hace una copia y el original no cambia.</p>' + lista(otros.map(function (p) { return '<li><div class=\"fila\"><div><b>' + esc(p.nombre) + '</b><div class=\"menor\">' + duracion(p) + ', ' + dinero(p.precio) + '</div></div>' + boton('Usar copia', 'duplicarPlan', { id: p.id }, 'boton sec', 'data-despues=\"plan\"') + '</div></li>'; }), 'Todavía no hay planes guardados.')) + '</div></div>';",
  "};",
  "",
  "PANTALLAS.plan = function (id) {",
  "  var p = uno('planes', id); if (!p) return noEsta();",
  "  var duena = YO.rol === 'duena', l = serviciosPlan(id), q = cuentasPlan(p), hechas = tabla('cotizaciones').filter(function (c) { return c.plan_id === id; }).map(verCot).sort(por('creado_en', true)), porDia = {};",
  "  l.forEach(function (s) { (porDia[s.dia] = porDia[s.dia] || []).push(s); });",
  "  var botones = (l.length && !p.archivado && !vencido(p) ? abre('cotizarPlan/' + id, icono('mas') + 'Cotizar a un cliente') : '') + (l.length ? botonPdf('plan:' + id, 'PDF para el cliente', 'boton sec') : '') +",
  "    (duena ? boton('Duplicar', 'duplicarPlan', { id: id }, null, 'data-despues=\"plan\"') + boton(p.archivado ? 'Volver a ofrecer' : 'Archivar', 'archivarPlan', { id: id, archivado: !p.archivado }) : '');",
  "  var html = '<section class=\"boleto\" style=\"' + tinta(p.destinos) + '\"><div class=\"vista\">' + escena(p.destinos) + '<div><p>Plan de viaje' + (p.archivado ? ', archivado' : '') + '</p><h1>' + esc(p.nombre) + '</h1><p>' + esc(destinosDe(p)) + '<br>' + duracion(p) + '</p></div></div><div class=\"talon\">' + etiqueta(p.destinos, 'colgada') + '<p class=\"menor\">' + (p.cobro === 'grupo' ? 'Precio del grupo' : 'Precio por persona') + '</p><div class=\"cuenta\" style=\"font-size:32px;margin:3px 0\">' + dinero(p.precio) + '</div><p class=\"menor\">' +",
  "    [p.cobro === 'grupo' ? 'hasta ' + plural(p.personas, 'persona', 'personas') : p.precio_menor ? 'Menores ' + dinero(p.precio_menor) : '', p.vigencia ? '<span class=\"' + (vencido(p) ? 'rojo' : '') + '\">' + (vencido(p) ? 'Venció ' : 'Vigente hasta ') + fecha(p.vigencia) + '</span>' : ''].filter(Boolean).join('<br>') + '</p>' +",
  "    (duena ? '<ul class=\"revision\" style=\"margin:12px 0 0\"><li style=\"grid-template-columns:1fr auto\"><span>Costo para ' + plural(p.personas, 'persona', 'personas') + '</span><span>' + dinero(q.costo) + '</span></li><li style=\"grid-template-columns:1fr auto\"><b>Utilidad</b><span><b class=\"' + (q.utilidad < 0 ? 'rojo' : '') + '\">' + dinero(q.utilidad) + '</b> (' + margen(q.utilidad, q.venta) + ')</span></li></ul>' : '') + '</div></section><div class=\"acciones separa\">' + botones + '</div>';",
  "  html += '<div class=\"rejilla r32\"><div class=\"rejilla\" style=\"align-content:start\">' + tarjeta('Qué incluye', Object.keys(porDia).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {",
  "    return '<h3 class=\"fecha-parte\">Día ' + n + '</h3><ol class=\"partes de-plan\">' + porDia[n].map(function (s) {",
  "      return '<li>' + redondo(s.tipo) + '<div><b>' + esc(s.descripcion) + '</b><div class=\"menor\">' + [ETQ.tipo_servicio[s.tipo], esc(nombreDe('proveedores', s.proveedor_id)), duena ? 'costo ' + dinero(s.costo) + (s.por === 'persona' ? ' por persona' : ' por el grupo') : ''].filter(Boolean).join(', ') + '</div></div>' +",
  "        (duena ? '<div class=\"acciones\">' + abre('servicioPlan/' + s.id, 'Editar', 'liga') + boton('Quitar', 'quitarServicioPlan', { id: s.id }, 'liga tenue', 'data-confirma=\"¿Quitar este servicio del plan?\"') + '</div>' : '') + '</li>';",
  "    }).join('') + '</ol>';",
  "  }).join('') + (l.length ? '' : '<p class=\"vacio\">Agrega lo que incluye: hospedaje, transporte y actividades.</p>') + (duena ? '<div class=\"arriba\"><p class=\"menor\">Agregar</p><div class=\"acciones\">' + ['hotel', 'vuelo', 'traslado', 'tour', 'seguro', 'otro'].map(function (t) { return abre('servicioPlan/' + id + ':' + t, icono(t) + PARTE[t], 'boton sec'); }).join('') + '</div></div>' : '')) +",
  "    tarjeta('Cotizaciones de este plan', lista(hechas.map(function (c) { return '<li>' + ir('cotizacion/' + c.id, '<div><b>' + esc(c.cliente) + '</b><div class=\"menor\">' + esc(c.folio) + ', ' + (c.fecha_inicio ? 'sale ' + breve(c.fecha_inicio) : 'sin fecha') + '</div></div><div>' + dinero(c.precio) + '<br>' + insignia('estado_cotizacion', c.estado) + '</div>', 'fila') + '</li>'; }), 'Todavía no lo has cotizado a nadie.')) + '</div><div>' +",
  "    tarjeta('Datos del plan', duena ? forma('plan-datos', 'editarPlan', { id: id, v: p.actualizado_en }, 2, camposPlan(p) + enviar('Guardar datos', 'sec')) + '<div class=\"arriba\">' + boton('Eliminar plan', 'quitarPlan', { id: id }, 'liga tenue', 'data-confirma=\"Se borra el plan y no se puede recuperar. Las cotizaciones que ya hiciste con él se quedan. ¿Eliminarlo?\" data-despues=\"planes\"') + '</div>' :",
  "      '<dl class=\"datos\"><div style=\"grid-column:1/-1\"><dt>No incluye</dt><dd style=\"white-space:pre-line;font-weight:400\">' + esc(p.no_incluye || 'Sin especificar') + '</dd></div><div style=\"grid-column:1/-1\"><dt>Condiciones</dt><dd style=\"white-space:pre-line;font-weight:400\">' + esc(p.notas || 'Sin condiciones') + '</dd></div></dl>') + '</div></div>';",
  "  return html;",
  "};",
  "",
  "VENTANAS.servicioPlan = function (cual) {",
  "  var nuevo = cual.indexOf(':') >= 0, k = cual.split(':'), s = nuevo ? { tipo: k[1], dia: 1, por: 'persona' } : uno('plan_servicios', cual) || {}, p = uno('planes', nuevo ? k[0] : s.plan_id) || {}, dias_ = [];",
  "  for (var i = 1; i <= (p.noches || 0) + 1; i++) dias_.push([String(i), 'Día ' + i]);",
  "  return '<h2>' + (nuevo ? 'Agregar: ' : 'Editar: ') + PARTE[s.tipo].toLowerCase() + '</h2>' + forma('servicio-plan', nuevo ? 'crearServicioPlan' : 'editarServicioPlan', nuevo ? { plan_id: p.id, tipo: s.tipo } : { id: s.id, tipo: s.tipo, v: s.actualizado_en }, 2,",
  "    campo('Descripción', 'descripcion', s.descripcion, 'required maxlength=\"300\" placeholder=\"' + ({ hotel: 'Hotel, 5 noches todo incluido', vuelo: 'Vuelo redondo GDL–CUN', traslado: 'Traslado aeropuerto y hotel', tour: 'Paseo con guía y comida' }[s.tipo] || '') + '\"', 'todo') + selector('Proveedor', 'proveedor_id', proveedores(), s.proveedor_id, 'Sin proveedor') + selector('Día del viaje', 'dia', dias_, String(s.dia)) + campoDinero('Tu costo', 'costo', s.costo) + selector('Ese costo es', 'por', COBRO, s.por) +",
  "    '<p class=\"menor todo\">El cliente no ve el costo.</p><div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Guardar</button></div>');",
  "};",
  "VENTANAS.cotizarPlan = function (id) {",
  "  var p = uno('planes', id) || {}, cl = tabla('clientes').slice().sort(por('nombre')).map(function (c) { return [c.id, c.nombre, c.telefono || c.correo]; });",
  "  if (!cl.length) return '<h2>Primero registra un cliente</h2><p style=\"margin-bottom:14px\">La cotización sale a su nombre.</p><div class=\"acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button>' + ir('cliente-nuevo', 'Nuevo cliente', 'boton', 'data-cerrar') + '</div>';",
  "  var vence = hoy(7); if (p.vigencia && p.vigencia < vence) vence = p.vigencia;",
  "  return '<h2>Cotizar ' + esc(p.nombre) + '</h2>' + forma('plan-cotiza', 'cotizarPlan', { id: id }, 2, selector('Cliente', 'cliente_id', cl, '', 'Elige un cliente', 'todo', 'required') + campoFecha('Salida', 'fecha_inicio') + campoFecha('Vigencia', 'vigencia', vence) + campo('Adultos', 'adultos', p.personas, 'type=\"number\" min=\"0\" step=\"1\" required') + campo('Menores', 'menores', 0, 'type=\"number\" min=\"0\" step=\"1\" required') +",
  "    '<p class=\"menor todo\">' + (p.cobro === 'grupo' ? dinero(p.precio) + ' por el grupo, hasta ' + plural(p.personas, 'persona', 'personas') + '.' : dinero(p.precio) + ' por persona' + (p.precio_menor ? ' y ' + dinero(p.precio_menor) + ' por menor' : '') + '. El total se calcula solo.') + ' El regreso se pone según las noches del plan.</p><div class=\"todo acciones\"><button type=\"button\" class=\"boton sec\" data-cerrar>Cancelar</button><button class=\"boton\">Crear cotización</button></div>', 'data-despues=\"cotizacion\"');",
  "};",
  "// ===== PDF para mandar al cliente =====",
  "// Se arma en el teléfono o la computadora de la agencia. Nadie de fuera abre el sistema: el cliente solo recibe el archivo.",
  "/** Ancho de cada letra, en milésimas, de los tipos que todo lector de PDF ya trae (Helvetica normal y negrita). */",
  "var ANCHOS_PDF = ['7q7q9vfgfgopij5b9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg7q7qg8g8g8fgs7ijijk2k2ijgzlmk27qdwijfgn5k2lmijlmk2ijgzk2ijq8ijijgz7q7q7qd1fg99fgfgdwfgfg7qfgfg6666dw66n5fgfgfgfg99dw7qfgdwk2dwdwdw9a789ag800fgrs66fg99rsfgfg99rsij99rsrsgzrsrs666699999qfgrs99rsdw99q8rsdwij7q99fgfgfgfg78fg99khaafgg800khfcb4f9999999g0ex999999a5fgn6n6n6gzijijijijijijrsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopdwfgfgfgfg7q7q7q7qfgfgfgfgfgfgfgf9gzfgfgfgfgdwfgdw', '7q99d6fgfgopk26m9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg9999g8g8g8gzr3k2k2k2k2ijgzlmk27qfgk2gzn5k2lmijlmk2ijgzk2ijq8ijijgz997q99g8fg99fggzfggzfg99gzgz7q7qfg7qopgzgzgzgzatfg99gzfglmfgfgdwat7satg800fgrs7qfgdwrsfgfg99rsij99rsrsgzrsrs7q7qdwdw9qfgrs99rsfg99q8rsdwij7q99fgfgfgfg7sfg99khaafgg800khfcb4f9999999g0fg999999a5fgn6n6n6gzk2k2k2k2k2k2rsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopfgfgfgfgfg7q7q7q7qgzgzgzgzgzgzgzf9gzgzgzgzgzfggzfg'].map(function (s) { return s.match(/../g).map(function (x) { return parseInt(x, 36); }); });",
  "var ALTAS_PDF = '€\\u0081‚ƒ„…†‡ˆ‰Š‹Œ\\u008dŽ\\u008f\\u0090‘’“”•–—˜™š›œ\\u009džŸ';",
  "/** Pasa el texto a las letras que admite el PDF. Un emoji no se puede escribir: se quita. */",
  "function letrasPdf(s) {",
  "  return String(s == null ? '' : s).normalize('NFC').replace(/\\t/g, ' ').replace(/[\\u2010\\u2011]/g, '-').replace(/[\\u2000-\\u200a\\u202f]/g, ' ').split('').map(function (c) {",
  "    var n = c.charCodeAt(0), i = ALTAS_PDF.indexOf(c);",
  "    // De 128 a 159 ya viene convertido: el texto pasa por aquí al medirse y otra vez al escribirse.",
  "    if ((n >= 32 && n < 127) || (n > 127 && n < 256)) return c;",
  "    if (i >= 0) return String.fromCharCode(128 + i);",
  "    var simple = c.normalize('NFD').charAt(0); return simple.charCodeAt(0) < 127 && simple.charCodeAt(0) >= 32 ? simple : '';",
  "  }).join('');",
  "}",
  "function anchoPdf(s, t, b) { for (var i = 0, w = 0; i < s.length; i++) w += ANCHOS_PDF[b ? 1 : 0][s.charCodeAt(i) - 32] || 0; return w * t / 1000; }",
  "/** Corta en renglones que caben. Una palabra más ancha que el renglón también se corta. */",
  "function cortarPdf(texto, w, t, b) {",
  "  var r = [];",
  "  String(texto == null ? '' : texto).split('\\n').forEach(function (p) {",
  "    var l = '';",
  "    letrasPdf(p).split(' ').forEach(function (x) {",
  "      var junto = l ? l + ' ' + x : x;",
  "      if (anchoPdf(junto, t, b) <= w) { l = junto; return; }",
  "      if (l) r.push(l);",
  "      while (anchoPdf(x, t, b) > w) { var n = x.length - 1; while (n > 1 && anchoPdf(x.slice(0, n), t, b) > w) n--; r.push(x.slice(0, n)); x = x.slice(n); }",
  "      l = x;",
  "    });",
  "    r.push(l);",
  "  });",
  "  return r;",
  "}",
  "",
  "var HOJA = { w: 612, h: 792, m: 48 }; // carta",
  "function crearPdf(titulo) {",
  "  var paginas = [], imagenes = [], n = function (x) { return (Math.round(x * 100) / 100).toString(); }, p;",
  "  var color = function (hex, op) { return rgb(hex).map(n).join(' ') + ' ' + op + '\\n'; }, cadena = function (s) { return '(' + s.replace(/[\\\\()]/g, '\\\\$&') + ')'; };",
  "  return {",
  "    pagina: function () { p = { c: '', ligas: [] }; paginas.push(p); }, paginas: paginas, en: function (i) { p = paginas[i]; },",
  "    texto: function (s, x, y, o) {",
  "      s = letrasPdf(s); if (o.der) x -= anchoPdf(s, o.t, o.b);",
  "      p.c += (o.oculto ? '' : color(o.c, 'rg')) + 'BT /F' + (o.b ? 2 : 1) + ' ' + n(o.t) + ' Tf ' + (o.oculto ? '3 Tr ' : '0 Tr ') + n(x) + ' ' + n(HOJA.h - y) + ' Td ' + cadena(s) + ' Tj ET\\n';",
  "      if (o.liga) p.ligas.push([x, HOJA.h - y - 3, x + anchoPdf(s, o.t, o.b), HOJA.h - y + o.t, o.liga]);",
  "    },",
  "    caja: function (x, y, w, h, c, borde) { p.c += borde ? color(c, 'RG') + '1.2 w ' + [x, HOJA.h - y - h, w, h].map(n).join(' ') + ' re S\\n' : color(c, 'rg') + [x, HOJA.h - y - h, w, h].map(n).join(' ') + ' re f\\n'; },",
  "    imagen: function (im, x, y, w, h) { var i = imagenes.indexOf(im); if (i < 0) i = imagenes.push(im) - 1; p.c += 'q ' + [w, 0, 0, h, x, HOJA.h - y - h].map(n).join(' ') + ' cm /I' + i + ' Do Q\\n'; },",
  "    archivo: function () {",
  "      var obj = [], base = 6 + imagenes.length, partes = paginas.map(function (x, i) { return base + i * 2 + 1; });",
  "      obj.push('<</Type/Catalog/Pages 2 0 R/Lang(es-MX)/ViewerPreferences<</DisplayDocTitle true>>>>', '<</Type/Pages/Count ' + paginas.length + '/Kids[' + partes.map(function (x) { return x + ' 0 R'; }).join(' ') + ']>>');",
  "      ['Helvetica', 'Helvetica-Bold'].forEach(function (f) { obj.push('<</Type/Font/Subtype/Type1/BaseFont/' + f + '/Encoding/WinAnsiEncoding>>'); });",
  "      obj.push('<</Title ' + cadena('\\u00fe\\u00ff' + titulo.split('').map(function (c) { var k = c.charCodeAt(0); return String.fromCharCode(k >> 8, k & 255); }).join('')) + '>>');",
  "      imagenes.forEach(function (im) { obj.push('<</Type/XObject/Subtype/Image/Width ' + im.w + '/Height ' + im.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + im.datos.length + '>>\\nstream\\n' + im.datos + '\\nendstream'); });",
  "      paginas.forEach(function (x, i) {",
  "        obj.push('<</Length ' + x.c.length + '>>\\nstream\\n' + x.c + '\\nendstream');",
  "        obj.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + HOJA.w + ' ' + HOJA.h + ']/Contents ' + (base + i * 2) + ' 0 R/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<' + imagenes.map(function (_, k) { return '/I' + k + ' ' + (6 + k) + ' 0 R'; }).join('') + '>>>>/Annots[' +",
  "          x.ligas.map(function (l) { return '<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[' + l.slice(0, 4).map(n).join(' ') + ']/A<</S/URI/URI' + cadena(l[4]) + '>>>>'; }).join('') + ']>>');",
  "      });",
  "      var s = '%PDF-1.4\\n%\\u00e2\\u00e3\\u00cf\\u00d3\\n', donde = [];",
  "      obj.forEach(function (o, i) { donde.push(s.length); s += (i + 1) + ' 0 obj\\n' + o + '\\nendobj\\n'; });",
  "      var x = s.length; s += 'xref\\n0 ' + (obj.length + 1) + '\\n0000000000 65535 f \\n' + donde.map(function (d) { return ('000000000' + d).slice(-10) + ' 00000 n \\n'; }).join('') + 'trailer\\n<</Size ' + (obj.length + 1) + '/Root 1 0 R/Info 5 0 R>>\\nstartxref\\n' + x + '\\n%%EOF';",
  "      for (var b = new Uint8Array(s.length), i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);",
  "      return b;",
  "    }",
  "  };",
  "}",
  "",
  "function cargarImagen(src) { return new Promise(function (bien) { var i = new Image(); i.onload = function () { bien(i); }; i.onerror = function () { bien(null); }; i.src = src; }); }",
  "/** El PDF solo admite JPEG, sin transparencia: se dibuja sobre blanco. */",
  "function aJpeg(w, h, dibuja) {",
  "  var c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);",
  "  var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); dibuja(g, c.width, c.height);",
  "  return { w: c.width, h: c.height, datos: atob(c.toDataURL('image/jpeg', .9).split(',')[1]) };",
  "}",
  "",
  "/** Hoja con membrete, cartel del destino y texto que fluye de una página a otra. */",
  "function hojaPdf(o) {",
  "  var a = marca(), t = tema(a), co = { tinta: t['--tinta'] || '#2b0f2e', gris: t['--gris'] || '#5b4a5d', linea: t['--linea'] || '#e6dbe7', rosa: t['--rosa'] || ROSA }, tono = COLORES[claseDestino(o.destino)];",
  "  var m = HOJA.m, w = HOJA.w - m * 2, pdf = crearPdf(o.titulo), alto = 132;",
  "  var svg = escena(o.destino).replace('<svg ', '<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"' + w * 2 + '\" height=\"' + alto * 2 + '\" ');",
  "  var letra = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 60px Sansita'), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}) : Promise.resolve();",
  "  return Promise.all([cargarImagen('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), a.logo ? cargarImagen(a.logo) : null, letra]).then(function (r) {",
  "    var logo = r[1] && r[1].naturalWidth ? r[1] : null, d = { y: m, x: m, w: w, co: co, tono: tono[0], pdf: pdf };",
  "    d.nueva = function () { pdf.pagina(); pdf.caja(0, 0, HOJA.w, 7, co.rosa); d.y = m; };",
  "    d.cabe = function (h) { if (d.y + h > HOJA.h - 44) d.nueva(); };",
  "    /** Un bloque son renglones que van juntos. Cada uno: [texto, {t, b, c, liga, antes}] */",
  "    d.bloque = function (l, x, ancho, sep) {",
  "      x = x || m; ancho = ancho || HOJA.w - m - x;",
  "      var ren = [].concat.apply([], l.filter(function (q) { return q && q[0]; }).map(function (q) { var e = Object.assign({ t: 10.5, c: co.tinta }, q[1]); return cortarPdf(q[0], ancho, e.t, e.b).map(function (s, i) { return { s: s, e: e, h: e.t * 1.34 + (i ? 0 : e.antes || 0), antes: i ? 0 : e.antes || 0 }; }); }));",
  "      var h = ren.reduce(function (s, q) { return s + q.h; }, 0); d.cabe(Math.min(h, 300));",
  "      var arriba = d.y;",
  "      ren.forEach(function (q) { if (d.y + q.h > HOJA.h - 42) { d.nueva(); arriba = d.y; } pdf.texto(q.s, x, d.y + q.antes + q.e.t, q.e); d.y += q.h; });",
  "      d.y += sep == null ? 6 : sep; return arriba;",
  "    };",
  "    d.titulo = function (s, junto) { d.y += 12; d.cabe(26 + (junto || 60)); d.bloque([[s, { t: 15, b: 1 }]], m, w, 5); };",
  "    d.raya = function (c, g) { pdf.caja(m, d.y, w, g || .7, c || co.linea); d.y += (g || .7) + 8; };",
  "    d.datos = function (l) {",
  "      l = l.filter(function (x) { return x[1]; }); var k = Math.min(4, l.length), an = (w - (k - 1) * 14) / k;",
  "      for (var i = 0; i < l.length; i += k) {",
  "        var trozo = l.slice(i, i + k).map(function (x) { return cortarPdf(x[1], an, 11, 1); }), max = Math.max.apply(null, trozo.map(function (x) { return x.length; }));",
  "        d.cabe(16 + max * 15);",
  "        trozo.forEach(function (x, j) { var q = m + j * (an + 14); pdf.texto(l[i + j][0], q, d.y + 9, { t: 9, c: co.gris }); x.forEach(function (s, z) { pdf.texto(s, q, d.y + 24 + z * 15, { t: 11, b: 1, c: co.tinta }); }); });",
  "        d.y += 22 + max * 15;",
  "      }",
  "    };",
  "    /** Renglón con importe a la derecha. */",
  "    d.renglon = function (l, der, sep) {",
  "      var an = der ? w - anchoPdf(letrasPdf(der), 11, 1) - 18 : w, h = l.reduce(function (s, q) { return s + cortarPdf(q[0], an, (q[1] || {}).t || 10.5, (q[1] || {}).b).length * ((q[1] || {}).t || 10.5) * 1.34; }, 0);",
  "      d.cabe(h + 16); d.raya(); var y = d.bloque(l, m, an, sep == null ? 7 : sep); if (der) pdf.texto(der, HOJA.w - m, y + 11, { t: 11, b: 1, c: co.tinta, der: 1 });",
  "    };",
  "    d.nueva(); d.y = 30;",
  "    var izq = d.y, k, lw;",
  "    if (logo) { k = Math.min(170 / logo.naturalWidth, 62 / logo.naturalHeight); lw = logo.naturalWidth * k; pdf.imagen(aJpeg(lw * 3, logo.naturalHeight * k * 3, function (g, x, y) { g.drawImage(logo, 0, 0, x, y); }), m, izq, lw, logo.naturalHeight * k); izq += logo.naturalHeight * k + 6; }",
  "    d.y = izq;",
  "    d.bloque([a.logo && a.logo_solo ? null : [a.nombre, { t: 17, b: 1 }], [[a.telefono, a.correo].filter(Boolean).join('   '), { t: 9.5, c: co.gris, antes: 2 }]], m, 320, 0);",
  "    izq = d.y;",
  "    o.derecha.forEach(function (s, i) { if (s) pdf.texto(s, HOJA.w - m, 30 + (i ? 15 + i * 13 : 13), i ? { t: 9.5, c: co.gris, der: 1 } : { t: 13, b: 1, c: co.tinta, der: 1 }); });",
  "    d.y = Math.max(izq, 30 + 15 + o.derecha.length * 13) + 12;",
  "    pdf.imagen(aJpeg(w * 2, alto * 2, function (g, x, y) {",
  "      g.fillStyle = tono[0]; g.fillRect(0, 0, x, y); if (r[0]) g.drawImage(r[0], 0, 0, x, y);",
  "      // El color de fondo cubre las líneas detrás del título para que se lea.",
  "      var velo = g.createLinearGradient(x * .45, 0, x * .68, 0); velo.addColorStop(0, tono[0]); velo.addColorStop(1, tono[0] + '00'); g.fillStyle = velo; g.fillRect(0, 0, x * .68, y);",
  "      var tam = 66, l, parte = function () { g.font = '800 ' + tam + 'px Sansita, \"Trebuchet MS\", sans-serif'; var out = [], s = ''; o.portada.split(' ').forEach(function (q) { var j = s ? s + ' ' + q : q; if (g.measureText(j).width > x * .56 && s) { out.push(s); s = q; } else s = j; }); out.push(s); return out; };",
  "      l = parte(); while ((l.length > 3 || l.some(function (s) { return g.measureText(s).width > x * .6; })) && tam > 26) { tam -= 4; l = parte(); }",
  "      g.fillStyle = '#fff'; l.forEach(function (s, i) { g.fillText(s, 36, y - 34 - (l.length - 1 - i) * tam * 1.04); });",
  "    }), m, d.y, w, alto);",
  "    // El título va dibujado en el cartel; este no se ve, pero permite buscarlo y copiarlo.",
  "    pdf.texto(o.portada, m + 18, d.y + alto - 17, { t: 12, oculto: 1 });",
  "    d.y += alto + 16;",
  "    o.cuerpo(d);",
  "    pdf.paginas.forEach(function (_, i) { pdf.en(i); pdf.texto(a.nombre || '', m, HOJA.h - 26, { t: 8.5, c: co.gris }); pdf.texto('Página ' + (i + 1) + ' de ' + pdf.paginas.length, HOJA.w - m, HOJA.h - 26, { t: 8.5, c: co.gris, der: 1 }); });",
  "    return {",
  "      // Sin acentos ni comas: algunos navegadores cambian el nombre del archivo si los lleva.",
  "      nombre: o.titulo.normalize('NFD').replace(/[^A-Za-z0-9 ._-]+/g, '').replace(/\\s+/g, ' ').trim().slice(0, 90) + '.pdf', bytes: pdf.archivo(), paginas: pdf.paginas.length };",
  "  });",
  "}",
  "function listaPdf(d, l, casillas) { l.forEach(function (x) { d.cabe(18); var y = d.y; if (casillas) d.pdf.caja(d.x, y + 2, 8, 8, d.tono, true); else d.pdf.caja(d.x + 2, y + 6, 3.5, 3.5, d.tono); d.bloque([[x]], d.x + 18, d.w - 18, 4); }); }",
  "function ayudaPdf(d) { var a = marca(); if (!a.telefono && !a.correo) return; d.titulo('¿Tienes dudas?', 30); d.bloque([['Escribe o llama a ' + (a.nombre || 'tu agencia') + ': ' + [a.telefono, a.correo].filter(Boolean).join(', ') + '.']]); }",
  "",
  "var PDFS = {",
  "  cotizacion: function (id) {",
  "    var c = verCot(uno('cotizaciones', id)), gente = c.adultos + c.menores, noches = c.fecha_inicio && c.fecha_fin ? dias(c.fecha_inicio, c.fecha_fin) : 0;",
  "    return hojaPdf({",
  "      titulo: 'Cotización ' + c.folio + ' ' + c.destino.split(/[,:(]/)[0].trim(), portada: c.destino, destino: c.destino, derecha: ['Cotización ' + c.folio + (c.version > 1 ? ' v' + c.version : ''), fecha(local(c.creado_en)), c.vigencia && 'Vigente hasta ' + fecha(c.vigencia)],",
  "      cuerpo: function (d) {",
  "        d.datos([['Preparada para', c.cliente], ['Salida', c.fecha_inicio ? fecha(c.fecha_inicio) : 'Por definir'], ['Regreso', c.fecha_fin ? fecha(c.fecha_fin) + (noches > 0 ? ', ' + plural(noches, 'noche', 'noches') : '') : 'Por definir'], ['Viajan', personas(c)]]);",
  "        d.titulo('Tu viaje incluye');",
  "        de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).forEach(function (s) {",
  "          d.renglon([[s.descripcion, { t: 11, b: 1 }], [ETQ.tipo_servicio[s.tipo] + (s.fecha ? ', ' + fecha(s.fecha) : '') + (s.cantidad !== 1 ? ', cantidad ' + s.cantidad : ''), { t: 9.5, c: d.co.gris }]], c.plan_id ? '' : dinero(s.cantidad * s.precio_unitario));",
  "        });",
  "        d.y += 4; d.cabe(56); d.raya(d.co.tinta, 2.5);",
  "        d.pdf.texto(c.plan_id ? 'Precio del paquete' : 'Precio total', d.x, d.y + 13, { t: 11, c: d.co.tinta }); if (gente > 1 && c.precio) d.pdf.texto(dinero(c.precio / gente) + ' por persona en promedio', d.x, d.y + 28, { t: 9.5, c: d.co.gris });",
  "        d.pdf.texto(dinero(c.precio), HOJA.w - HOJA.m, d.y + 20, { t: 24, b: 1, c: d.co.tinta, der: 1 }); d.pdf.texto('pesos mexicanos', HOJA.w - HOJA.m, d.y + 34, { t: 9.5, c: d.co.gris, der: 1 }); d.y += 46;",
  "        if (c.notas) { d.titulo('Antes de reservar'); d.bloque([[c.notas]]); }",
  "        d.bloque([['Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.', { t: 9, c: d.co.gris, antes: 8 }]]);",
  "      }",
  "    });",
  "  },",
  "  itinerario: function (id) {",
  "    var v = paqueteItinerario_(tabla, uno('expediente_pasajeros', id)), g = porDias(v.partes), ini = v.fecha_inicio || (g.dias[0] || {}).f, seguros = v.partes.filter(function (p) { return p.tipo === 'seguro'; });",
  "    var evento = function (d, x) {",
  "      var p = x.p, vuelo = p.tipo === 'vuelo', sale = x.clase === 'salida', nota = { t: 10, c: d.co.gris }, l = [[(sale ? 'Salida de ' : x.clase === 'entrada' ? 'Llegada a ' : '') + p.titulo, { t: 12, b: 1 }]];",
  "      if (!sale) {",
  "        if (vuelo && (p.desde || p.hasta)) l.push([(p.desde || 'Por definir') + (p.hora ? ' ' + p.hora : '') + '  a  ' + (p.hasta || 'Por definir') + (p.hora_fin ? ' ' + p.hora_fin : '') + (p.fecha_fin && p.fecha_fin !== p.fecha ? ' del ' + breve(p.fecha_fin) : ''), { t: 14, b: 1, c: d.tono, antes: 2 }]);",
  "        else if (p.desde || p.hasta) l.push([[p.desde && 'De ' + p.desde, p.hasta && (p.desde ? 'a ' : 'A ') + p.hasta].filter(Boolean).join(' ')]);",
  "        l.push([[p.numero && (vuelo ? 'Vuelo ' : 'Número ') + p.numero, p.localizador && 'Clave de reservación ' + p.localizador].filter(Boolean).join('     '), { b: 1, t: 10.5 }]);",
  "        l.push([[p.tipo !== 'hotel' && !vuelo && p.hora_fin && 'Termina a las ' + p.hora_fin, p.tipo === 'hotel' && p.fecha_fin && 'Te quedas hasta el ' + fecha(p.fecha_fin), p.telefono && 'Teléfono ' + p.telefono].filter(Boolean).join('     ')]);",
  "        if (p.direccion) l.push([p.direccion], ['Abrir en el mapa', { t: 9.5, c: d.co.rosa, liga: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.direccion) }]);",
  "        l.push([p.indicaciones, nota]);",
  "      }",
  "      var y = d.bloque(l, d.x + 76, d.w - 76, 11); d.pdf.texto(x.hora || 'Por definir', d.x, y + (x.hora ? 12 : 11), x.hora ? { t: 12, b: 1, c: d.co.tinta } : { t: 9.5, c: d.co.gris });",
  "    };",
  "    return hojaPdf({",
  "      titulo: nombrePdf(v), portada: v.destino, destino: v.destino, derecha: ['Itinerario de viaje', v.folio],",
  "      cuerpo: function (d) {",
  "        var dia = function (t, der, l) { d.cabe(100); d.pdf.caja(d.x, d.y, d.w, 2.5, d.tono); d.y += 9; d.pdf.texto(t, d.x, d.y + 13, { t: 14, b: 1, c: d.co.tinta }); if (der) d.pdf.texto(der, HOJA.w - HOJA.m, d.y + 13, { t: 10.5, b: 1, c: d.tono, der: 1 }); d.y += 25; l.forEach(function (x) { evento(d, x); }); };",
  "        d.datos([['Viajero', v.viajero], ['Salida', v.fecha_inicio ? fecha(v.fecha_inicio) : 'Por definir'], ['Regreso', v.fecha_fin ? fecha(v.fecha_fin) : 'Por definir']]);",
  "        d.y += 6;",
  "        g.dias.forEach(function (x) { var n = ini ? dias(ini, x.f) + 1 : 0; dia(diaLargo(x.f), n > 0 ? 'Día ' + n : '', x.l); });",
  "        if (g.sin.length) dia('Fecha por definir', '', g.sin);",
  "        if (!v.partes.length) d.bloque([['Los detalles están en preparación.']]);",
  "        if (v.partes.some(function (p) { return p.tipo === 'vuelo' && p.hora; })) d.bloque([['Los horarios están en la hora local de cada ciudad.', { t: 9, c: d.co.gris }]]);",
  "        if (seguros.length) { d.titulo('Seguro de viaje'); seguros.forEach(function (p) { d.bloque([[p.titulo, { b: 1, t: 11 }], [[(p.numero || p.localizador) && 'Póliza ' + (p.numero || p.localizador), p.telefono && 'Asistencia ' + p.telefono, p.fecha && p.fecha_fin && 'Del ' + breve(p.fecha) + ' al ' + breve(p.fecha_fin)].filter(Boolean).join('     ')], [p.indicaciones, { c: d.co.gris }]]); }); }",
  "        var docs = renglones(v.documentos), tips = renglones(v.recomendaciones);",
  "        if (docs.length) { d.titulo('Documentos que debes llevar'); listaPdf(d, docs, true); }",
  "        if (tips.length) { d.titulo('Recomendaciones'); listaPdf(d, tips); }",
  "        ayudaPdf(d);",
  "      }",
  "    });",
  "  },",
  "  plan: function (id) {",
  "    var p = uno('planes', id), l = serviciosPlan(id), porDia = {};",
  "    l.forEach(function (s) { (porDia[s.dia] = porDia[s.dia] || []).push(s); });",
  "    return hojaPdf({",
  "      titulo: 'Plan ' + p.nombre, portada: p.nombre, destino: p.destinos, derecha: ['Plan de viaje', duracion(p), p.vigencia && 'Vigente hasta ' + fecha(p.vigencia)],",
  "      cuerpo: function (d) {",
  "        d.datos([['Destinos', destinosDe(p)], ['Duración', duracion(p)], [p.cobro === 'grupo' ? 'Precio para el grupo' : 'Precio por persona', dinero(p.precio)], p.cobro === 'grupo' ? ['Para', 'Hasta ' + plural(p.personas, 'persona', 'personas')] : ['Precio por menor', p.precio_menor ? dinero(p.precio_menor) : '']]);",
  "        d.titulo('El plan incluye');",
  "        Object.keys(porDia).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) { porDia[n].forEach(function (s, i) { d.renglon([[s.descripcion, { t: 11, b: 1 }], [ETQ.tipo_servicio[s.tipo] + (p.noches ? ', día ' + n : ''), { t: 9.5, c: d.co.gris }]], ''); }); });",
  "        if (renglones(p.no_incluye).length) { d.titulo('No incluye'); listaPdf(d, renglones(p.no_incluye)); }",
  "        if (p.notas) { d.titulo('Condiciones'); d.bloque([[p.notas]]); }",
  "        d.bloque([['Precios en pesos mexicanos, sujetos a disponibilidad hasta confirmar la reservación con anticipo.', { t: 9, c: d.co.gris, antes: 8 }]]);",
  "      }",
  "    });",
  "  }",
  "};",
  "",
  "function botonPdf(cual, texto, clase) { return '<button type=\"button\" class=\"' + (clase || 'boton') + '\" data-pdf=\"' + esc(cual) + '\">' + icono('cotizaciones') + texto + '</button>'; }",
  "var pdfListo = null;",
  "document.addEventListener('click', function (ev) {",
  "  var b = ev.target.closest('[data-pdf]'), q = ev.target.closest('[data-pdf-comparte]');",
  "  if (q && pdfListo) {",
  "    navigator.share({ files: [pdfListo] }).then(cerrarVentana, function (e) { if (e && e.name !== 'AbortError') globo('Este teléfono no dejó compartir desde aquí. Usa Descargar y mándalo desde tus archivos.', true); });",
  "  }",
  "  if (!b) return;",
  "  var p = b.dataset.pdf.split(':'); b.disabled = true;",
  "  PDFS[p[0]](p[1]).then(function (r) {",
  "    b.disabled = false;",
  "    // Compartir y descargar piden un toque propio: por eso primero se arma y luego se ofrece.",
  "    var archivo = new File([r.bytes], r.nombre, { type: 'application/pdf' }), url = URL.createObjectURL(archivo), puede = false, v = $('#ventana'); pdfListo = archivo;",
  "    try { puede = !!navigator.canShare && navigator.canShare({ files: [archivo] }); } catch (e) {}",
  "    v.className = ''; v.innerHTML = '<h2>El PDF está listo</h2><p style=\"overflow-wrap:anywhere\">' + esc(r.nombre) + '<br><span class=\"menor\">' + plural(r.paginas, 'página', 'páginas') + ', ' + Math.max(1, Math.round(r.bytes.length / 1024)) + ' KB</span></p>' +",
  "      '<div class=\"acciones pdf-listo\">' + (puede ? '<button type=\"button\" class=\"boton\" data-pdf-comparte>' + icono('chat') + 'Compartir</button>' : '') + '<a class=\"boton' + (puede ? ' sec' : '') + '\" download=\"' + esc(r.nombre) + '\" href=\"' + url + '\">Descargar</a><a class=\"boton sec\" target=\"_blank\" rel=\"noopener\" href=\"' + url + '\">Abrir</a></div>' +",
  "      '<p class=\"menor\">' + (puede ? 'En Compartir elige WhatsApp o correo y a quién se lo mandas.' : 'Descárgalo y adjúntalo en WhatsApp o en un correo.') + (window.DEMOSTRACION ? ' En esta demostración el navegador puede bloquear estos botones.' : '') + '</p><div class=\"acciones\"><button type=\"button\" class=\"liga\" data-cerrar>Cerrar</button></div>';",
  "    v.onclose = function () { pdfListo = null; setTimeout(function () { URL.revokeObjectURL(url); }, 60000); };",
  "    v.showModal();",
  "  }).catch(function (e) { b.disabled = false; console.error(e); globo('No se pudo crear el PDF. Intenta de nuevo.', true); });",
  "});",
  "// ===== Recordatorios: el sistema dice a quién toca y escribe el mensaje; la dueña lo envía desde su WhatsApp =====",
  "var RECUERDA = {",
  "  cobro: ['Cobro', 'pagos'], cotizacion: ['Cotización', 'cotizaciones'], viaje: ['Próximo viaje', 'vuelo'], pasaporte: ['Pasaporte', 'pasaporte'], regreso: ['Regreso', 'sube'], cumple: ['Cumpleaños', 'pastel']",
  "};",
  "/** Días que deben pasar para volver a sugerir el mismo. Los demás salen una sola vez. */",
  "var REPITE = { cobro: 7, pasaporte: 30 };",
  "",
  "/** A una persona se le habla por su nombre de pila; a una familia o empresa, por el nombre completo. */",
  "function saludo(c) { return 'Hola, ' + (de('pasajeros', 'cliente_id', c.id).some(function (p) { return p.nombre === c.nombre; }) ? c.nombre.split(' ')[0] : c.nombre) + '.'; }",
  "function firma() { return '\\n' + marca().nombre; }",
  "function anotado(clave, tipo) {",
  "  var l = de('recordatorios', 'clave', clave);",
  "  return l.some(function (x) { return !REPITE[tipo] || dias(local(x.creado_en), hoy()) < REPITE[tipo]; });",
  "}",
  "function textoCobro(e) {",
  "  var c = uno('clientes', e.cliente_id) || { nombre: e.cliente };",
  "  return saludo(c) + ' Te recuerdo que queda un saldo de ' + dinero(e.saldo) + ' de tu viaje a ' + e.destino + (e.fecha_inicio >= hoy() ? ', que sale el ' + fecha(e.fecha_inicio) : '') + '. Si ya hiciste el pago, mándame el comprobante para registrarlo. Gracias.' + firma();",
  "}",
  "",
  "function recordatorios() {",
  "  var h = hoy(), l = [], pon = function (tipo, ref, c, motivo, texto, ruta, f) { var k = tipo + ':' + ref; if (c && !anotado(k, tipo)) l.push({ tipo: tipo, clave: k, c: c, motivo: motivo, texto: texto + firma(), ruta: ruta, f: f }); };",
  "  tabla('expedientes').filter(function (e) { return e.estado !== 'cancelado'; }).map(verExp).forEach(function (e) {",
  "    var c = uno('clientes', e.cliente_id), faltan = e.fecha_inicio ? dias(h, e.fecha_inicio) : null, volvio = e.fecha_fin ? dias(e.fecha_fin, h) : null; if (!c) return;",
  "    if (e.saldo > 0 && faltan != null && faltan <= 30) l = l.concat(anotado('cobro:' + e.id, 'cobro') ? [] : [{ tipo: 'cobro', clave: 'cobro:' + e.id, c: c, motivo: 'Debe ' + dinero(e.saldo) + ' de ' + e.destino + ', ' + (faltan >= 0 ? 'sale ' : 'salió ') + cuando(e.fecha_inicio), texto: textoCobro(e), ruta: 'expediente/' + e.id, f: e.fecha_inicio }]);",
  "    if (faltan != null && faltan >= 0 && e.estado === 'confirmado') {",
  "      if (faltan <= 5) pon('viaje', e.id, c, e.destino + ', sale ' + cuando(e.fecha_inicio), saludo(c) + ' Tu viaje a ' + e.destino + ' sale ' + (faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : 'el ' + diaLargo(e.fecha_inicio).toLowerCase()) + '.' + (renglones(e.documentos).length ? '\\nNo olvides llevar:\\n' + renglones(e.documentos).map(function (x) { return '- ' + x; }).join('\\n') : ' Revisa tus documentos y horarios con tiempo.') + '\\nCualquier duda, aquí estoy. ¡Buen viaje!', 'expediente/' + e.id, e.fecha_inicio);",
  "      viajeros(e.id).forEach(function (p) { if (porVencer(p, e)) pon('pasaporte', e.id + ':' + p.id, c, 'El de ' + p.nombre + ' vence el ' + fecha(p.pasaporte_vence), saludo(c) + ' El pasaporte de ' + p.nombre + ' vence el ' + fecha(p.pasaporte_vence) + '. Algunos destinos piden seis meses de vigencia, así que conviene revisarlo antes del viaje a ' + e.destino + '. ¿Lo vemos?', 'cliente/' + c.id, p.pasaporte_vence); });",
  "    }",
  "    if (volvio != null && volvio >= 1 && volvio <= 10) pon('regreso', e.id, c, 'Volvió de ' + e.destino + ' ' + cuando(e.fecha_fin), saludo(c) + ' ¿Cómo les fue en ' + e.destino + '? Me encantaría saber qué les gustó y qué podemos mejorar. ¡Gracias por viajar con nosotros!', 'expediente/' + e.id, e.fecha_fin);",
  "  });",
  "  tabla('cotizaciones').forEach(function (q) {",
  "    var c = uno('clientes', q.cliente_id), d = q.vigencia ? dias(h, q.vigencia) : null; if (!c || q.estado !== 'enviada' || d == null || d > 3 || d < -10) return;",
  "    pon('cotizacion', q.id, c, q.folio + ' a ' + q.destino + (d >= 0 ? ' vence ' : ' venció ') + cuando(q.vigencia), saludo(c) + (d >= 0 ? ' La cotización de tu viaje a ' + q.destino + ' por ' + dinero(verCot(q).precio) + ' está vigente hasta el ' + fecha(q.vigencia) + '. ¿Quieres que la apartemos o le cambiamos algo?' : ' La cotización de tu viaje a ' + q.destino + ' ya venció. Si todavía te interesa, reviso precios y te mando una nueva.'), 'cotizacion/' + q.id, q.vigencia);",
  "  });",
  "  tabla('pasajeros').forEach(function (p) {",
  "    if (!p.fecha_nacimiento || p.fecha_nacimiento.slice(5) !== h.slice(5)) return;",
  "    var c = uno('clientes', p.cliente_id); if (!c) return;",
  "    pon('cumple', p.id + ':' + h.slice(0, 4), c, p.nombre + ' cumple años hoy', p.nombre === c.nombre ? '¡Feliz cumpleaños, ' + p.nombre.split(' ')[0] + '! Que tengas un gran día y muchos viajes más.' : saludo(c) + ' Hoy es el cumpleaños de ' + p.nombre + '. ¡Muchas felicidades de nuestra parte!', 'cliente/' + c.id, h);",
  "  });",
  "  var orden = Object.keys(RECUERDA);",
  "  return l.sort(function (a, b) { return orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });",
  "}",
  "function ligaWhats(c, texto) { var w = whats(c.telefono); return w ? w + '?text=' + encodeURIComponent(texto) : ''; }",
  "function botonRecuerda(x, clase, nombre) { return '<a class=\"' + clase + '\" target=\"_blank\" rel=\"noopener\" href=\"' + esc(ligaWhats(x.c, x.texto)) + '\" data-recuerda=\"' + esc(JSON.stringify({ clave: x.clave, tipo: x.tipo, cliente_id: x.c.id })) + '\">' + nombre + '</a>'; }",
  "",
  "PANTALLAS.recordatorios = function () {",
  "  var f = filtros.recordatorios || '', l = recordatorios(), cuenta = {}, h = hoy();",
  "  l.forEach(function (x) { cuenta[x.tipo] = (cuenta[x.tipo] || 0) + 1; });",
  "  if (f && !cuenta[f]) f = filtros.recordatorios = '';",
  "  var hechos = tabla('recordatorios').filter(function (x) { return dias(local(x.creado_en), h) <= 30; }).sort(por('creado_en', true)), semana = hechos.filter(function (x) { return x.estado === 'enviado' && dias(local(x.creado_en), h) < 7; }).length;",
  "  var html = encabezado('Recordatorios', 'El mensaje ya está escrito. Se abre en tu WhatsApp, lo revisas y lo envías.') +",
  "    '<div class=\"cifras\">' + cifra('Por enviar', l.length, l.length ? '' : 'No hay nada pendiente') + cifra('De cobro', cuenta.cobro || 0, 'Clientes con saldo y viaje cercano') + cifra('Sin teléfono', l.filter(function (x) { return !whats(x.c.telefono); }).length, 'Complétalo en su ficha') + cifra('Abiertos en WhatsApp', semana, 'en los últimos 7 días') + '</div>' +",
  "    (l.length ? '<div class=\"filtros\">' + fichas('recordatorios', [['', 'Todos']].concat(Object.keys(RECUERDA).filter(function (t) { return cuenta[t]; }).map(function (t) { return [t, RECUERDA[t][0]]; })), f) + '</div>' : '');",
  "  html += '<div class=\"rejilla r32\"><div>' + (l.filter(function (x) { return !f || x.tipo === f; }).map(function (x) {",
  "    return '<article class=\"recado\"><header>' + redondo(RECUERDA[x.tipo][1]) + '<div><h2>' + ir('cliente/' + x.c.id, esc(x.c.nombre)) + '</h2><p>' + ir(x.ruta, esc(x.motivo)) + '</p></div></header><p class=\"burbuja\">' + esc(x.texto) + '</p><div class=\"acciones\">' +",
  "      (whats(x.c.telefono) ? botonRecuerda(x, 'boton', icono('chat') + 'Abrir en WhatsApp') : '<span class=\"ambar\">Falta su teléfono.</span>' + ir('cliente/' + x.c.id, 'Abrir su ficha')) + boton('Omitir', 'anotarRecordatorio', { clave: x.clave, tipo: x.tipo, cliente_id: x.c.id, estado: 'omitido' }, 'liga tenue') + '</div></article>';",
  "  }).join('') || '<p class=\"vacio\">Todo está al día. Aquí aparecen los saldos por cobrar, las cotizaciones por vencer, los viajes cercanos, los pasaportes por vencer, los regresos y los cumpleaños.</p>') + '</div>' +",
  "    '<div>' + tarjeta('Últimos 30 días', lista(hechos.slice(0, 15).map(function (x) {",
  "      return '<li><div class=\"fila\"><div><b>' + esc(nombreDe('clientes', x.cliente_id) || 'Cliente') + '</b><div class=\"menor\">' + RECUERDA[x.tipo][0] + ', ' + (x.estado === 'omitido' ? 'omitido ' : 'abierto en WhatsApp ') + cuando(local(x.creado_en)) + '</div></div>' + boton('Regresar', 'quitarRecordatorio', { id: x.id }, 'liga') + '</div></li>';",
  "    }), 'Todavía no hay ninguno.') + '<p class=\"menor\" style=\"margin-top:12px\">WhatsApp no le avisa al sistema si el mensaje se envió. Si no lo mandaste, presiona Regresar.</p><p class=\"menor\" style=\"margin-top:8px\">Los cobros se vuelven a sugerir cada ' + REPITE.cobro + ' días y los pasaportes cada ' + REPITE.pasaporte + '. Los demás salen una vez.</p>') + '</div></div>';",
  "  return html;",
  "};",
  "",
  "document.addEventListener('click', function (ev) {",
  "  var a = ev.target.closest('[data-recuerda]'); if (!a) return;",
  "  if (window.DEMOSTRACION) { ev.preventDefault(); globo('En tu sistema aquí se abre WhatsApp con el mensaje.'); }",
  "  var datos = JSON.parse(a.dataset.recuerda); datos.estado = 'enviado';",
  "  // Se espera un momento para que el navegador alcance a abrir WhatsApp antes de volver a dibujar.",
  "  setTimeout(function () { guardar('anotarRecordatorio', datos).then(function (r) { if (r) dibujar(); }); }, 300);",
  "});",
  "",
  "// ===== Dibujo y navegación =====",
  "var ruta = 'tablero', sucias = {};",
  "/** Lo escrito en formularios que todavía no se guarda. Así guardar una fila no borra lo que ibas escribiendo en otra. */",
  "function pendientes() { return sucias; }",
  "",
  "function pantallaEntrada(aviso) {",
  "  MARCA = marca(); YO = null; DB = {}; indices = {}; sucias = {};",
  "  aplicarMarca(MARCA);",
  "  $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\">' + logoHtml(marca()) + '<h1>' + 'Entra a ' + esc(marca().nombre || 'AMMA Travel') + '</h1><p>Usa tu correo y la contraseña de este sistema, no la de Google.</p><form id=\"entrar\">' + (aviso ? '<p class=\"error\">' + esc(aviso) + '</p>' : '') +",
  "    campo('Correo', 'correo', '', 'type=\"email\" required autocomplete=\"username\"') + campo('Contraseña', 'clave', '', 'type=\"password\" required autocomplete=\"current-password\"') + '<button class=\"boton\">Entrar</button></form></div></main>';",
  "}",
  "",
  "function dibujar(olvidar) {",
  "  cerrarPanel();",
  "  if (olvidar) delete sucias[olvidar];",
  "  var partes = ruta.split('/'), nombre = PANTALLAS[partes[0]] ? partes[0] : 'tablero', agencia = marca();",
  "  aplicarMarca(agencia);",
  "  var activo = { cliente: 'clientes', 'cliente-nuevo': 'clientes', cotizacion: 'cotizaciones', 'cotizacion-nueva': 'cotizaciones', imprimir: 'cotizaciones', expediente: 'expedientes', itinerario: 'expedientes', viajero: 'expedientes', plan: 'planes', 'plan-nuevo': 'planes', pagos: 'finanzas' }[nombre] || nombre;",
  "  var menuAntes = $('.menu'), corrido = menuAntes ? menuAntes.scrollLeft : 0;",
  "  var avisos = recordatorios().length;",
  "  var urgentes = porHacer().filter(function (x) { return x.n === 1; }).length;",
  "  $('#app').innerHTML = '<div class=\"marco\"><header class=\"cabeza\"><div class=\"marca\">' + marcaHtml(agencia) + '</div><div class=\"busca\">' + icono('buscar') + '<input type=\"search\" id=\"hallar\" autocomplete=\"off\" aria-label=\"Buscar en todo el sistema\" placeholder=\"Buscar cliente, destino, folio o localizador\"><div class=\"hallados\" hidden></div></div>' +",
  "    '<div class=\"yo\"><span>' + esc(YO.nombre) + '</span> ' + ir('configuracion', 'Configuración', '', nombre === 'configuracion' ? 'aria-current=\"page\"' : '') + (token ? ' <button type=\"button\" class=\"liga\" data-salir>Salir</button>' : '') + '</div><nav class=\"menu\" aria-label=\"Secciones\">' +",
  "    MENU.filter(function (m) { return m[0] !== 'finanzas' || YO.rol === 'duena'; }).map(function (m) { return '<a href=\"#' + m[0] + '\" data-ir=\"' + m[0] + '\"' + (activo === m[0] ? ' aria-current=\"page\"' : '') + '>' + m[1] + (m[0] === 'tablero' && urgentes ? '<em title=\"Asuntos urgentes\">' + urgentes + '</em>' : '') + (m[0] === 'recordatorios' && avisos ? '<em title=\"Recordatorios por enviar\">' + avisos + '</em>' : '') + '</a>'; }).join('') + '</nav><div class=\"atajos\">' + ir('cliente-nuevo', 'Nuevo cliente') + ir('cotizacion-nueva', icono('mas') + 'Cotizar', 'boton') + '</div></header><div>' +",
  "    (INFO.ejemplo && !window.DEMOSTRACION ? '<div class=\"aviso no-imprimir\">Estás viendo datos de ejemplo.' + (YO.rol === 'duena' ? ' Puedes quitarlos en ' + ir('configuracion', 'Configuración') + '.' : '') + '</div>' : '') + '<main class=\"contenido\">' + PANTALLAS[nombre](partes[1]) + '</main></div></div>';",
  "  var menu = $('.menu'), aqui = $('[aria-current=page]', menu);",
  "  menu.scrollLeft = corrido;",
  "  if (aqui && (aqui.offsetLeft < menu.scrollLeft || aqui.offsetLeft + aqui.offsetWidth > menu.scrollLeft + menu.clientWidth)) menu.scrollLeft = aqui.offsetLeft - 20;",
  "  if (filtros.reservas && partes[1] && nombre === 'reservas') ruta = 'reservas';",
  "  Object.keys(sucias).forEach(function (id) {",
  "    var f = document.getElementById(id); if (!f) return;",
  "    Object.keys(sucias[id]).forEach(function (n) { if (f.elements[n]) f.elements[n].value = sucias[id][n]; });",
  "    marcar(f);",
  "  });",
  "  vestir($('#app'));",
  "  marcaEnVivo();",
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
  "  v.className = 'ancha'; v.innerHTML = VENTANAS[p[0]](p[1]); vestir(v); v.showModal();",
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
  "  if (destino && r.id) navegar(destino + '/' + r.id); else if (destino === 'planes') navegar(destino); else dibujar();",
  "  if (r.clave) ventana('<h2>Contraseña temporal</h2><p>Para ' + esc(r.correo) + '. Cópiala ahora: no se vuelve a mostrar. Podrá cambiarla en Configuración, Mi cuenta.</p><div class=\"clave\">' + esc(r.clave) + '</div><div class=\"acciones\"><button class=\"boton\" value=\"si\">Ya la copié</button></div>');",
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
  "  var t = ev.target.closest('[data-ir],[data-abrir],[data-cerrar],[data-boton],[data-desde],[data-filtro],[data-salir]'); if (!t) return;",
  "  if (t.dataset.ir) {",
  "    ev.preventDefault();",
  "    if (t.dataset.ir === 'reservas') filtros.reservas = '';",
  "    navegar(t.dataset.ir);",
  "  } else if (t.dataset.abrir) {",
  "    abrirForma(t.dataset.abrir);",
  "  } else if (t.hasAttribute('data-cerrar')) {",
  "    cerrarVentana();",
  "  } else if (t.dataset.desde) {",
  "    filtros[t.dataset.rango || 'pagos'] = { desde: t.dataset.desde, hasta: t.dataset.hasta }; dibujar();",
  "  } else if (t.dataset.filtro) {",
  "    filtros[t.dataset.filtro] = t.dataset.valor; dibujar();",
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
  "  if (c.dataset.periodo && c.value) {",
  "    var pp = filtros[c.dataset.rango || 'pagos']; pp[c.dataset.periodo] = c.value;",
  "    if (pp.desde > pp.hasta) pp.hasta = pp.desde;",
  "    dibujar();",
  "  }",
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
  "  // La primera visita crea la hoja de cálculo: que nadie crea que se trabó.",
  "  setTimeout(function () { var p = $('.cargando p'); if (p) p.innerHTML = 'Abriendo el sistema…<br><small>La primera vez puede tardar hasta un minuto.</small>'; }, 5000);",
  "  llamar('inicio').then(function (r) {",
  "    if (r.ok) { recibir(r); dibujar(); }",
  "    else if (r.codigo === 'sesion') { var tenia = token; ponerToken(null); pantallaEntrada(tenia ? 'Tu sesión terminó. Entra otra vez.' : ''); }",
  "    else $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\"><h1>Todavía no se puede abrir</h1><p>' + esc(r.error) + '</p></div></main>';",
  "  }, function (e) {",
  "    $('#app').innerHTML = '<main class=\"entrada\"><div class=\"vista\">' + escena('') + '</div><div class=\"cuerpo\"><h1>No se pudo abrir</h1><p>Revisa tu internet y actualiza la página.</p><p class=\"menor\">' + esc(e && e.message) + '</p></div></main>';",
  "  });",
  "}",
  "if (MARCA) aplicarMarca(MARCA);",
  "historia.empezar(function (inicio) { if (inicio) ruta = inicio; arrancar(); });",
  "})();",
  "</script>",
  "</body>",
  "</html>"
].join('\n');
