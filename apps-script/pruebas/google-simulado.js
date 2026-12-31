/* Imitación en memoria de los servicios de Google que usa el sistema. Sirve para las pruebas y la demostración.
   Copia a propósito lo incómodo de Sheets: los textos con "=" se vuelven fórmula y las celdas sin formato
   de texto convierten fechas y números. */
function crearGoogle(opciones) {
  var estado = { propietario: opciones.propietario, visitante: opciones.visitante, props: {}, cache: {}, libros: {}, candado: false, lecturas: 0, escrituras: 0 };
  var sec = 0;

  function Hoja(nombre) { this.nombre = nombre; this.filas = []; this.max = 1000; this.columnas = 26; this.formatos = {}; }
  Hoja.prototype = {
    getName: function () { return this.nombre; },
    getMaxRows: function () { return this.max; },
    getMaxColumns: function () { return this.columnas; },
    ultima: function () { for (var i = this.filas.length; i > 0; i--) if ((this.filas[i - 1] || []).some(function (v) { return v !== '' && v != null; })) return i; return 0; },
    getDataRange: function () { var u = Math.max(1, this.ultima()); return this.getRange(1, 1, u, Math.max(1, (this.filas[0] || []).length)); },
    insertColumnsAfter: function (f, n) { this.columnas += n; },
    insertRowsAfter: function (f, n) { this.max += n; },
    deleteRows: function (f, n) {
      if (this.max - n < 2) throw new Error('No se pueden borrar todas las filas no inmovilizadas.');
      this.filas.splice(f - 1, n); this.max -= n;
    },
    setFrozenRows: function () {},
    protect: function () { var p = { setDescription: function () { return p; }, setWarningOnly: function () { return p; } }; return p; },
    getRange: function (f, c, nf, nc) {
      var h = this; nf = nf || 1; nc = nc || 1;
      if (f < 1 || f + nf - 1 > h.max || c + nc - 1 > h.columnas) throw new Error('Las coordenadas están fuera de la hoja.');
      var r = {
        getValues: function () {
          estado.lecturas++;
          var s = [];
          for (var i = 0; i < nf; i++) { var fila = []; for (var j = 0; j < nc; j++) { var v = (h.filas[f - 1 + i] || [])[c - 1 + j]; fila.push(v == null ? '' : v); } s.push(fila); }
          return s;
        },
        setValues: function (vs) {
          estado.escrituras++;
          if (vs.length !== nf || vs.some(function (x) { return x.length !== nc; })) throw new Error('El número de filas o columnas no coincide.');
          vs.forEach(function (fila, i) {
            h.filas[f - 1 + i] = h.filas[f - 1 + i] || [];
            fila.forEach(function (v, j) { h.filas[f - 1 + i][c - 1 + j] = convertir(v, h.formatos[c + j]); });
          });
          return r;
        },
        setNumberFormat: function (x) { for (var j = 0; j < nc; j++) h.formatos[c + j] = x; return r; },
        setFontWeight: function () { return r; }, setBackground: function () { return r; }
      };
      return r;
    }
  };
  function convertir(v, formato) {
    if (v === undefined) throw new Error('Valor sin definir en una celda');
    if (typeof v !== 'string') return v;
    if (v.charAt(0) === '=') return '#ERROR!';
    if (v.length > 50000) throw new Error('La celda admite 50000 caracteres.');
    if (formato === '@') return v;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(v + 'T06:00:00Z');
    if (v !== '' && !isNaN(Number(v))) return Number(v);
    return v;
  }
  function Libro(nombre) { this.id = 'libro' + (++sec); this.nombre = nombre; this.hojas = [new Hoja('Hoja 1')]; estado.libros[this.id] = this; }
  Libro.prototype = {
    getId: function () { return this.id; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/'; },
    getSheets: function () { return this.hojas; }, getSpreadsheetTimeZone: function () { return 'America/Mexico_City'; },
    getSheetByName: function (n) { return this.hojas.filter(function (h) { return h.nombre === n; })[0] || null; },
    insertSheet: function (n) { var h = new Hoja(n); this.hojas.push(h); return h; },
    deleteSheet: function (h) { this.hojas = this.hojas.filter(function (x) { return x !== h; }); }
  };

  // Mezclador de demostración: solo imita la forma del resultado. Las pruebas en Node lo cambian por SHA-256 real.
  var mezclar = opciones.sha256 || function (t) {
    var h = 2166136261, s = [];
    for (var r = 0; r < 32; r++) { for (var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i) ^ r, 16777619); s.push(((h >>> (r % 24)) & 255) - 128); }
    return s;
  };
  var correo = function (c) { return { getEmail: function () { return c; } }; };
  return {
    estado: estado,
    SpreadsheetApp: { create: function (n) { return new Libro(n); }, openById: function (id) { if (!estado.libros[id]) throw new Error('No existe'); return estado.libros[id]; }, flush: function () {} },
    LockService: { getScriptLock: function () { return { tryLock: function () { if (estado.candado) return false; estado.candado = true; return true; }, releaseLock: function () { estado.candado = false; } }; } },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return k in estado.props ? estado.props[k] : null; }, setProperty: function (k, v) { estado.props[k] = String(v); }, deleteProperty: function (k) { delete estado.props[k]; } }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return k in estado.cache ? estado.cache[k] : null; }, put: function (k, v) { estado.cache[k] = String(v); }, remove: function (k) { delete estado.cache[k]; } }; } },
    Session: { getActiveUser: function () { return correo(estado.visitante); }, getEffectiveUser: function () { return correo(estado.propietario); } },
    Utilities: {
      DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
      getUuid: function () { return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return Math.floor(Math.random() * 16).toString(16); }); },
      computeDigest: function (a, t) { return mezclar(t); },
      computeHmacSha256Signature: function (t, k) { return mezclar(k + '|' + t); },
      formatDate: function (d, zona) { return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
    },
    ScriptApp: { getService: function () { return { getUrl: function () { return opciones.direccion || null; } }; } },
    HtmlService: { createHtmlOutput: function (h) { var s = { html: h, setTitle: function (t) { s.titulo = t; return s; }, addMetaTag: function () { return s; }, setFaviconUrl: function (u) { if (!/^https:.*\.png$/.test(u)) throw new Error('Tipo de imagen no admitido'); s.favicon = u; return s; } }; return s; } }
  };
}

/** Imita google.script.run: responde después de un momento y solo pasa datos simples. */
function corredor(llamar) {
  function con(bien, mal) {
    return {
      withSuccessHandler: function (f) { return con(f, mal); }, withFailureHandler: function (f) { return con(bien, f); },
      api: function (p) { p = JSON.parse(JSON.stringify(p)); setTimeout(function () { var r; try { r = llamar(p); } catch (e) { if (mal) mal(e); return; } if (bien) bien(r); }, 120); }
    };
  }
  return con();
}
