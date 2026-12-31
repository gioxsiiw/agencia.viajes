// ===== PDF para mandar al cliente =====
// Se arma en el teléfono o la computadora de la agencia. Nadie de fuera abre el sistema: el cliente solo recibe el archivo.
/** Ancho de cada letra, en milésimas, de los tipos que todo lector de PDF ya trae (Helvetica normal y negrita). */
var ANCHOS_PDF = ['7q7q9vfgfgopij5b9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg7q7qg8g8g8fgs7ijijk2k2ijgzlmk27qdwijfgn5k2lmijlmk2ijgzk2ijq8ijijgz7q7q7qd1fg99fgfgdwfgfg7qfgfg6666dw66n5fgfgfgfg99dw7qfgdwk2dwdwdw9a789ag800fgrs66fg99rsfgfg99rsij99rsrsgzrsrs666699999qfgrs99rsdw99q8rsdwij7q99fgfgfgfg78fg99khaafgg800khfcb4f9999999g0ex999999a5fgn6n6n6gzijijijijijijrsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopdwfgfgfgfg7q7q7q7qfgfgfgfgfgfgfgf9gzfgfgfgfgdwfgdw', '7q99d6fgfgopk26m9999atg87q997q7qfgfgfgfgfgfgfgfgfgfg9999g8g8g8gzr3k2k2k2k2ijgzlmk27qfgk2gzn5k2lmijlmk2ijgzk2ijq8ijijgz997q99g8fg99fggzfggzfg99gzgz7q7qfg7qopgzgzgzgzatfg99gzfglmfgfgdwat7satg800fgrs7qfgdwrsfgfg99rsij99rsrsgzrsrs7q7qdwdw9qfgrs99rsfg99q8rsdwij7q99fgfgfgfg7sfg99khaafgg800khfcb4f9999999g0fg999999a5fgn6n6n6gzk2k2k2k2k2k2rsk2ijijijij7q7q7q7qk2k2lmlmlmlmlmg8lmk2k2k2k2ijijgzfgfgfgfgfgfgopfgfgfgfgfg7q7q7q7qgzgzgzgzgzgzgzf9gzgzgzgzgzfggzfg'].map(function (s) { return s.match(/../g).map(function (x) { return parseInt(x, 36); }); });
var ALTAS_PDF = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
/** Pasa el texto a las letras que admite el PDF. Un emoji no se puede escribir: se quita. */
function letrasPdf(s) {
  return String(s == null ? '' : s).normalize('NFC').replace(/\t/g, ' ').replace(/[\u2010\u2011]/g, '-').replace(/[\u2000-\u200a\u202f]/g, ' ').split('').map(function (c) {
    var n = c.charCodeAt(0), i = ALTAS_PDF.indexOf(c);
    // De 128 a 159 ya viene convertido: el texto pasa por aquí al medirse y otra vez al escribirse.
    if ((n >= 32 && n < 127) || (n > 127 && n < 256)) return c;
    if (i >= 0) return String.fromCharCode(128 + i);
    var simple = c.normalize('NFD').charAt(0); return simple.charCodeAt(0) < 127 && simple.charCodeAt(0) >= 32 ? simple : '';
  }).join('');
}
function anchoPdf(s, t, b) { for (var i = 0, w = 0; i < s.length; i++) w += ANCHOS_PDF[b ? 1 : 0][s.charCodeAt(i) - 32] || 0; return w * t / 1000; }
/** Corta en renglones que caben. Una palabra más ancha que el renglón también se corta. */
function cortarPdf(texto, w, t, b) {
  var r = [];
  String(texto == null ? '' : texto).split('\n').forEach(function (p) {
    var l = '';
    letrasPdf(p).split(' ').forEach(function (x) {
      var junto = l ? l + ' ' + x : x;
      if (anchoPdf(junto, t, b) <= w) { l = junto; return; }
      if (l) r.push(l);
      while (anchoPdf(x, t, b) > w) { var n = x.length - 1; while (n > 1 && anchoPdf(x.slice(0, n), t, b) > w) n--; r.push(x.slice(0, n)); x = x.slice(n); }
      l = x;
    });
    r.push(l);
  });
  return r;
}

var HOJA = { w: 612, h: 792, m: 48 }; // carta
function crearPdf(titulo) {
  var paginas = [], imagenes = [], n = function (x) { return (Math.round(x * 100) / 100).toString(); }, p;
  var color = function (hex, op) { return rgb(hex).map(n).join(' ') + ' ' + op + '\n'; }, cadena = function (s) { return '(' + s.replace(/[\\()]/g, '\\$&') + ')'; };
  return {
    pagina: function () { p = { c: '', ligas: [] }; paginas.push(p); }, paginas: paginas, en: function (i) { p = paginas[i]; },
    texto: function (s, x, y, o) {
      s = letrasPdf(s); if (o.der) x -= anchoPdf(s, o.t, o.b);
      p.c += (o.oculto ? '' : color(o.c, 'rg')) + 'BT /F' + (o.b ? 2 : 1) + ' ' + n(o.t) + ' Tf ' + (o.oculto ? '3 Tr ' : '0 Tr ') + n(x) + ' ' + n(HOJA.h - y) + ' Td ' + cadena(s) + ' Tj ET\n';
      if (o.liga) p.ligas.push([x, HOJA.h - y - 3, x + anchoPdf(s, o.t, o.b), HOJA.h - y + o.t, o.liga]);
    },
    caja: function (x, y, w, h, c, borde) { p.c += borde ? color(c, 'RG') + '1.2 w ' + [x, HOJA.h - y - h, w, h].map(n).join(' ') + ' re S\n' : color(c, 'rg') + [x, HOJA.h - y - h, w, h].map(n).join(' ') + ' re f\n'; },
    imagen: function (im, x, y, w, h) { var i = imagenes.indexOf(im); if (i < 0) i = imagenes.push(im) - 1; p.c += 'q ' + [w, 0, 0, h, x, HOJA.h - y - h].map(n).join(' ') + ' cm /I' + i + ' Do Q\n'; },
    archivo: function () {
      var obj = [], base = 6 + imagenes.length, partes = paginas.map(function (x, i) { return base + i * 2 + 1; });
      obj.push('<</Type/Catalog/Pages 2 0 R/Lang(es-MX)/ViewerPreferences<</DisplayDocTitle true>>>>', '<</Type/Pages/Count ' + paginas.length + '/Kids[' + partes.map(function (x) { return x + ' 0 R'; }).join(' ') + ']>>');
      ['Helvetica', 'Helvetica-Bold'].forEach(function (f) { obj.push('<</Type/Font/Subtype/Type1/BaseFont/' + f + '/Encoding/WinAnsiEncoding>>'); });
      obj.push('<</Title ' + cadena('\u00fe\u00ff' + titulo.split('').map(function (c) { var k = c.charCodeAt(0); return String.fromCharCode(k >> 8, k & 255); }).join('')) + '>>');
      imagenes.forEach(function (im) { obj.push('<</Type/XObject/Subtype/Image/Width ' + im.w + '/Height ' + im.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + im.datos.length + '>>\nstream\n' + im.datos + '\nendstream'); });
      paginas.forEach(function (x, i) {
        obj.push('<</Length ' + x.c.length + '>>\nstream\n' + x.c + '\nendstream');
        obj.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + HOJA.w + ' ' + HOJA.h + ']/Contents ' + (base + i * 2) + ' 0 R/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<' + imagenes.map(function (_, k) { return '/I' + k + ' ' + (6 + k) + ' 0 R'; }).join('') + '>>>>/Annots[' +
          x.ligas.map(function (l) { return '<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[' + l.slice(0, 4).map(n).join(' ') + ']/A<</S/URI/URI' + cadena(l[4]) + '>>>>'; }).join('') + ']>>');
      });
      var s = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n', donde = [];
      obj.forEach(function (o, i) { donde.push(s.length); s += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
      var x = s.length; s += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + donde.map(function (d) { return ('000000000' + d).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (obj.length + 1) + '/Root 1 0 R/Info 5 0 R>>\nstartxref\n' + x + '\n%%EOF';
      for (var b = new Uint8Array(s.length), i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      return b;
    }
  };
}

function cargarImagen(src) { return new Promise(function (bien) { var i = new Image(); i.onload = function () { bien(i); }; i.onerror = function () { bien(null); }; i.src = src; }); }
/** El PDF solo admite JPEG, sin transparencia: se dibuja sobre blanco. */
function aJpeg(w, h, dibuja) {
  var c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
  var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); dibuja(g, c.width, c.height);
  return { w: c.width, h: c.height, datos: atob(c.toDataURL('image/jpeg', .9).split(',')[1]) };
}

/** Hoja con membrete, cartel del destino y texto que fluye de una página a otra. */
function hojaPdf(o) {
  var a = marca(), t = tema(a), co = { tinta: t['--tinta'] || '#2b0f2e', gris: t['--gris'] || '#5b4a5d', linea: t['--linea'] || '#e6dbe7', rosa: t['--rosa'] || ROSA }, tono = COLORES[claseDestino(o.destino)];
  var m = HOJA.m, w = HOJA.w - m * 2, pdf = crearPdf(o.titulo), alto = 132;
  var svg = escena(o.destino).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="' + w * 2 + '" height="' + alto * 2 + '" ');
  var letra = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 60px Sansita'), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}) : Promise.resolve();
  return Promise.all([cargarImagen('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), a.logo ? cargarImagen(a.logo) : null, letra]).then(function (r) {
    var logo = r[1] && r[1].naturalWidth ? r[1] : null, d = { y: m, x: m, w: w, co: co, tono: tono[0], pdf: pdf };
    d.nueva = function () { pdf.pagina(); pdf.caja(0, 0, HOJA.w, 7, co.rosa); d.y = m; };
    d.cabe = function (h) { if (d.y + h > HOJA.h - 44) d.nueva(); };
    /** Un bloque son renglones que van juntos. Cada uno: [texto, {t, b, c, liga, antes}] */
    d.bloque = function (l, x, ancho, sep) {
      x = x || m; ancho = ancho || HOJA.w - m - x;
      var ren = [].concat.apply([], l.filter(function (q) { return q && q[0]; }).map(function (q) { var e = Object.assign({ t: 10.5, c: co.tinta }, q[1]); return cortarPdf(q[0], ancho, e.t, e.b).map(function (s, i) { return { s: s, e: e, h: e.t * 1.34 + (i ? 0 : e.antes || 0), antes: i ? 0 : e.antes || 0 }; }); }));
      var h = ren.reduce(function (s, q) { return s + q.h; }, 0); d.cabe(Math.min(h, 300));
      var arriba = d.y;
      ren.forEach(function (q) { if (d.y + q.h > HOJA.h - 42) { d.nueva(); arriba = d.y; } pdf.texto(q.s, x, d.y + q.antes + q.e.t, q.e); d.y += q.h; });
      d.y += sep == null ? 6 : sep; return arriba;
    };
    d.titulo = function (s, junto) { d.y += 12; d.cabe(26 + (junto || 60)); d.bloque([[s, { t: 15, b: 1 }]], m, w, 5); };
    d.raya = function (c, g) { pdf.caja(m, d.y, w, g || .7, c || co.linea); d.y += (g || .7) + 8; };
    d.datos = function (l) {
      l = l.filter(function (x) { return x[1]; }); var k = Math.min(4, l.length), an = (w - (k - 1) * 14) / k;
      for (var i = 0; i < l.length; i += k) {
        var trozo = l.slice(i, i + k).map(function (x) { return cortarPdf(x[1], an, 11, 1); }), max = Math.max.apply(null, trozo.map(function (x) { return x.length; }));
        d.cabe(16 + max * 15);
        trozo.forEach(function (x, j) { var q = m + j * (an + 14); pdf.texto(l[i + j][0], q, d.y + 9, { t: 9, c: co.gris }); x.forEach(function (s, z) { pdf.texto(s, q, d.y + 24 + z * 15, { t: 11, b: 1, c: co.tinta }); }); });
        d.y += 22 + max * 15;
      }
    };
    /** Renglón con importe a la derecha. */
    d.renglon = function (l, der, sep) {
      var an = der ? w - anchoPdf(letrasPdf(der), 11, 1) - 18 : w, h = l.reduce(function (s, q) { return s + cortarPdf(q[0], an, (q[1] || {}).t || 10.5, (q[1] || {}).b).length * ((q[1] || {}).t || 10.5) * 1.34; }, 0);
      d.cabe(h + 16); d.raya(); var y = d.bloque(l, m, an, sep == null ? 7 : sep); if (der) pdf.texto(der, HOJA.w - m, y + 11, { t: 11, b: 1, c: co.tinta, der: 1 });
    };
    d.nueva(); d.y = 30;
    var izq = d.y, k, lw;
    if (logo) { k = Math.min(170 / logo.naturalWidth, 62 / logo.naturalHeight); lw = logo.naturalWidth * k; pdf.imagen(aJpeg(lw * 3, logo.naturalHeight * k * 3, function (g, x, y) { g.drawImage(logo, 0, 0, x, y); }), m, izq, lw, logo.naturalHeight * k); izq += logo.naturalHeight * k + 6; }
    d.y = izq;
    d.bloque([a.logo && a.logo_solo ? null : [a.nombre, { t: 17, b: 1 }], [[a.telefono, a.correo].filter(Boolean).join('   '), { t: 9.5, c: co.gris, antes: 2 }]], m, 320, 0);
    izq = d.y;
    o.derecha.forEach(function (s, i) { if (s) pdf.texto(s, HOJA.w - m, 30 + (i ? 15 + i * 13 : 13), i ? { t: 9.5, c: co.gris, der: 1 } : { t: 13, b: 1, c: co.tinta, der: 1 }); });
    d.y = Math.max(izq, 30 + 15 + o.derecha.length * 13) + 12;
    pdf.imagen(aJpeg(w * 2, alto * 2, function (g, x, y) {
      g.fillStyle = tono[0]; g.fillRect(0, 0, x, y); if (r[0]) g.drawImage(r[0], 0, 0, x, y);
      // El color de fondo cubre las líneas detrás del título para que se lea.
      var velo = g.createLinearGradient(x * .45, 0, x * .68, 0); velo.addColorStop(0, tono[0]); velo.addColorStop(1, tono[0] + '00'); g.fillStyle = velo; g.fillRect(0, 0, x * .68, y);
      var tam = 66, l, parte = function () { g.font = '800 ' + tam + 'px Sansita, "Trebuchet MS", sans-serif'; var out = [], s = ''; o.portada.split(' ').forEach(function (q) { var j = s ? s + ' ' + q : q; if (g.measureText(j).width > x * .56 && s) { out.push(s); s = q; } else s = j; }); out.push(s); return out; };
      l = parte(); while ((l.length > 3 || l.some(function (s) { return g.measureText(s).width > x * .6; })) && tam > 26) { tam -= 4; l = parte(); }
      g.fillStyle = '#fff'; l.forEach(function (s, i) { g.fillText(s, 36, y - 34 - (l.length - 1 - i) * tam * 1.04); });
    }), m, d.y, w, alto);
    // El título va dibujado en el cartel; este no se ve, pero permite buscarlo y copiarlo.
    pdf.texto(o.portada, m + 18, d.y + alto - 17, { t: 12, oculto: 1 });
    d.y += alto + 16;
    o.cuerpo(d);
    pdf.paginas.forEach(function (_, i) { pdf.en(i); pdf.texto(a.nombre || '', m, HOJA.h - 26, { t: 8.5, c: co.gris }); pdf.texto('Página ' + (i + 1) + ' de ' + pdf.paginas.length, HOJA.w - m, HOJA.h - 26, { t: 8.5, c: co.gris, der: 1 }); });
    return {
      // Sin acentos ni comas: algunos navegadores cambian el nombre del archivo si los lleva.
      nombre: o.titulo.normalize('NFD').replace(/[^A-Za-z0-9 ._-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 90) + '.pdf', bytes: pdf.archivo(), paginas: pdf.paginas.length };
  });
}
function listaPdf(d, l, casillas) { l.forEach(function (x) { d.cabe(18); var y = d.y; if (casillas) d.pdf.caja(d.x, y + 2, 8, 8, d.tono, true); else d.pdf.caja(d.x + 2, y + 6, 3.5, 3.5, d.tono); d.bloque([[x]], d.x + 18, d.w - 18, 4); }); }
function ayudaPdf(d) { var a = marca(); if (!a.telefono && !a.correo) return; d.titulo('¿Tienes dudas?', 30); d.bloque([['Escribe o llama a ' + (a.nombre || 'tu agencia') + ': ' + [a.telefono, a.correo].filter(Boolean).join(', ') + '.']]); }

var PDFS = {
  cotizacion: function (id) {
    var c = verCot(uno('cotizaciones', id)), gente = c.adultos + c.menores, noches = c.fecha_inicio && c.fecha_fin ? dias(c.fecha_inicio, c.fecha_fin) : 0;
    return hojaPdf({
      titulo: 'Cotización ' + c.folio + ' ' + c.destino.split(/[,:(]/)[0].trim(), portada: c.destino, destino: c.destino, derecha: ['Cotización ' + c.folio + (c.version > 1 ? ' v' + c.version : ''), fecha(local(c.creado_en)), c.vigencia && 'Vigente hasta ' + fecha(c.vigencia)],
      cuerpo: function (d) {
        d.datos([['Preparada para', c.cliente], ['Salida', c.fecha_inicio ? fecha(c.fecha_inicio) : 'Por definir'], ['Regreso', c.fecha_fin ? fecha(c.fecha_fin) + (noches > 0 ? ', ' + plural(noches, 'noche', 'noches') : '') : 'Por definir'], ['Viajan', personas(c)]]);
        d.titulo('Tu viaje incluye');
        de('cotizacion_servicios', 'cotizacion_id', id).sort(por('orden')).forEach(function (s) {
          d.renglon([[s.descripcion, { t: 11, b: 1 }], [ETQ.tipo_servicio[s.tipo] + (s.fecha ? ', ' + fecha(s.fecha) : '') + (s.cantidad !== 1 ? ', cantidad ' + s.cantidad : ''), { t: 9.5, c: d.co.gris }]], c.plan_id ? '' : dinero(s.cantidad * s.precio_unitario));
        });
        d.y += 4; d.cabe(56); d.raya(d.co.tinta, 2.5);
        d.pdf.texto(c.plan_id ? 'Precio del paquete' : 'Precio total', d.x, d.y + 13, { t: 11, c: d.co.tinta }); if (gente > 1 && c.precio) d.pdf.texto(dinero(c.precio / gente) + ' por persona en promedio', d.x, d.y + 28, { t: 9.5, c: d.co.gris });
        d.pdf.texto(dinero(c.precio), HOJA.w - HOJA.m, d.y + 20, { t: 24, b: 1, c: d.co.tinta, der: 1 }); d.pdf.texto('pesos mexicanos', HOJA.w - HOJA.m, d.y + 34, { t: 9.5, c: d.co.gris, der: 1 }); d.y += 46;
        if (c.notas) { d.titulo('Antes de reservar'); d.bloque([[c.notas]]); }
        d.bloque([['Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.', { t: 9, c: d.co.gris, antes: 8 }]]);
      }
    });
  },
  itinerario: function (id) {
    var v = paqueteItinerario_(tabla, uno('expediente_pasajeros', id)), g = porDias(v.partes), ini = v.fecha_inicio || (g.dias[0] || {}).f, seguros = v.partes.filter(function (p) { return p.tipo === 'seguro'; });
    var evento = function (d, x) {
      var p = x.p, vuelo = p.tipo === 'vuelo', sale = x.clase === 'salida', nota = { t: 10, c: d.co.gris }, l = [[(sale ? 'Salida de ' : x.clase === 'entrada' ? 'Llegada a ' : '') + p.titulo, { t: 12, b: 1 }]];
      if (!sale) {
        if (vuelo && (p.desde || p.hasta)) l.push([(p.desde || 'Por definir') + (p.hora ? ' ' + p.hora : '') + '  a  ' + (p.hasta || 'Por definir') + (p.hora_fin ? ' ' + p.hora_fin : '') + (p.fecha_fin && p.fecha_fin !== p.fecha ? ' del ' + breve(p.fecha_fin) : ''), { t: 14, b: 1, c: d.tono, antes: 2 }]);
        else if (p.desde || p.hasta) l.push([[p.desde && 'De ' + p.desde, p.hasta && (p.desde ? 'a ' : 'A ') + p.hasta].filter(Boolean).join(' ')]);
        l.push([[p.numero && (vuelo ? 'Vuelo ' : 'Número ') + p.numero, p.localizador && 'Clave de reservación ' + p.localizador].filter(Boolean).join('     '), { b: 1, t: 10.5 }]);
        l.push([[p.tipo !== 'hotel' && !vuelo && p.hora_fin && 'Termina a las ' + p.hora_fin, p.tipo === 'hotel' && p.fecha_fin && 'Te quedas hasta el ' + fecha(p.fecha_fin), p.telefono && 'Teléfono ' + p.telefono].filter(Boolean).join('     ')]);
        if (p.direccion) l.push([p.direccion], ['Abrir en el mapa', { t: 9.5, c: d.co.rosa, liga: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.direccion) }]);
        l.push([p.indicaciones, nota]);
      }
      var y = d.bloque(l, d.x + 76, d.w - 76, 11); d.pdf.texto(x.hora || 'Por definir', d.x, y + (x.hora ? 12 : 11), x.hora ? { t: 12, b: 1, c: d.co.tinta } : { t: 9.5, c: d.co.gris });
    };
    return hojaPdf({
      titulo: nombrePdf(v), portada: v.destino, destino: v.destino, derecha: ['Itinerario de viaje', v.folio],
      cuerpo: function (d) {
        var dia = function (t, der, l) { d.cabe(100); d.pdf.caja(d.x, d.y, d.w, 2.5, d.tono); d.y += 9; d.pdf.texto(t, d.x, d.y + 13, { t: 14, b: 1, c: d.co.tinta }); if (der) d.pdf.texto(der, HOJA.w - HOJA.m, d.y + 13, { t: 10.5, b: 1, c: d.tono, der: 1 }); d.y += 25; l.forEach(function (x) { evento(d, x); }); };
        d.datos([['Viajero', v.viajero], ['Salida', v.fecha_inicio ? fecha(v.fecha_inicio) : 'Por definir'], ['Regreso', v.fecha_fin ? fecha(v.fecha_fin) : 'Por definir']]);
        d.y += 6;
        g.dias.forEach(function (x) { var n = ini ? dias(ini, x.f) + 1 : 0; dia(diaLargo(x.f), n > 0 ? 'Día ' + n : '', x.l); });
        if (g.sin.length) dia('Fecha por definir', '', g.sin);
        if (!v.partes.length) d.bloque([['Los detalles están en preparación.']]);
        if (v.partes.some(function (p) { return p.tipo === 'vuelo' && p.hora; })) d.bloque([['Los horarios están en la hora local de cada ciudad.', { t: 9, c: d.co.gris }]]);
        if (seguros.length) { d.titulo('Seguro de viaje'); seguros.forEach(function (p) { d.bloque([[p.titulo, { b: 1, t: 11 }], [[(p.numero || p.localizador) && 'Póliza ' + (p.numero || p.localizador), p.telefono && 'Asistencia ' + p.telefono, p.fecha && p.fecha_fin && 'Del ' + breve(p.fecha) + ' al ' + breve(p.fecha_fin)].filter(Boolean).join('     ')], [p.indicaciones, { c: d.co.gris }]]); }); }
        var docs = renglones(v.documentos), tips = renglones(v.recomendaciones);
        if (docs.length) { d.titulo('Documentos que debes llevar'); listaPdf(d, docs, true); }
        if (tips.length) { d.titulo('Recomendaciones'); listaPdf(d, tips); }
        ayudaPdf(d);
      }
    });
  },
  plan: function (id) {
    var p = uno('planes', id), l = serviciosPlan(id), porDia = {};
    l.forEach(function (s) { (porDia[s.dia] = porDia[s.dia] || []).push(s); });
    return hojaPdf({
      titulo: 'Plan ' + p.nombre, portada: p.nombre, destino: p.destinos, derecha: ['Plan de viaje', duracion(p), p.vigencia && 'Vigente hasta ' + fecha(p.vigencia)],
      cuerpo: function (d) {
        d.datos([['Destinos', destinosDe(p)], ['Duración', duracion(p)], [p.cobro === 'grupo' ? 'Precio para el grupo' : 'Precio por persona', dinero(p.precio)], p.cobro === 'grupo' ? ['Para', 'Hasta ' + plural(p.personas, 'persona', 'personas')] : ['Precio por menor', p.precio_menor ? dinero(p.precio_menor) : '']]);
        d.titulo('El plan incluye');
        Object.keys(porDia).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) { porDia[n].forEach(function (s, i) { d.renglon([[s.descripcion, { t: 11, b: 1 }], [ETQ.tipo_servicio[s.tipo] + (p.noches ? ', día ' + n : ''), { t: 9.5, c: d.co.gris }]], ''); }); });
        if (renglones(p.no_incluye).length) { d.titulo('No incluye'); listaPdf(d, renglones(p.no_incluye)); }
        if (p.notas) { d.titulo('Condiciones'); d.bloque([[p.notas]]); }
        d.bloque([['Precios en pesos mexicanos, sujetos a disponibilidad hasta confirmar la reservación con anticipo.', { t: 9, c: d.co.gris, antes: 8 }]]);
      }
    });
  }
};

function botonPdf(cual, texto, clase) { return '<button type="button" class="' + (clase || 'boton') + '" data-pdf="' + esc(cual) + '">' + icono('cotizaciones') + texto + '</button>'; }
var pdfListo = null;
document.addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-pdf]'), q = ev.target.closest('[data-pdf-comparte]');
  if (q && pdfListo) {
    navigator.share({ files: [pdfListo] }).then(cerrarVentana, function (e) { if (e && e.name !== 'AbortError') globo('Este teléfono no dejó compartir desde aquí. Usa Descargar y mándalo desde tus archivos.', true); });
  }
  if (!b) return;
  var p = b.dataset.pdf.split(':'); b.disabled = true;
  PDFS[p[0]](p[1]).then(function (r) {
    b.disabled = false;
    // Compartir y descargar piden un toque propio: por eso primero se arma y luego se ofrece.
    var archivo = new File([r.bytes], r.nombre, { type: 'application/pdf' }), url = URL.createObjectURL(archivo), puede = false, v = $('#ventana'); pdfListo = archivo;
    try { puede = !!navigator.canShare && navigator.canShare({ files: [archivo] }); } catch (e) {}
    v.className = ''; v.innerHTML = '<h2>El PDF está listo</h2><p style="overflow-wrap:anywhere">' + esc(r.nombre) + '<br><span class="menor">' + plural(r.paginas, 'página', 'páginas') + ', ' + Math.max(1, Math.round(r.bytes.length / 1024)) + ' KB</span></p>' +
      '<div class="acciones pdf-listo">' + (puede ? '<button type="button" class="boton" data-pdf-comparte>' + icono('chat') + 'Compartir</button>' : '') + '<a class="boton' + (puede ? ' sec' : '') + '" download="' + esc(r.nombre) + '" href="' + url + '">Descargar</a><a class="boton sec" target="_blank" rel="noopener" href="' + url + '">Abrir</a></div>' +
      '<p class="menor">' + (puede ? 'En Compartir elige WhatsApp o correo y a quién se lo mandas.' : 'Descárgalo y adjúntalo en WhatsApp o en un correo.') + (window.DEMOSTRACION ? ' En esta demostración el navegador puede bloquear estos botones.' : '') + '</p><div class="acciones"><button type="button" class="liga" data-cerrar>Cerrar</button></div>';
    v.onclose = function () { pdfListo = null; setTimeout(function () { URL.revokeObjectURL(url); }, 60000); };
    v.showModal();
  }).catch(function (e) { b.disabled = false; console.error(e); globo('No se pudo crear el PDF. Intenta de nuevo.', true); });
});
