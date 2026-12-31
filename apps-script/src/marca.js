// ===== Marca de la agencia: logo y colores =====
var ROSA = '#d4006a', CEMPA = '#ffc21a';
var PALETAS = [['Rosa mexicano', ROSA, CEMPA], ['Azul mar', '#0b5fa5', '#ffc94d'], ['Turquesa', '#08757a', '#ffb84d'], ['Verde selva', '#1f6b3a', '#f5d04a'], ['Terracota', '#b4431b', '#ffd27a'], ['Vino', '#8a1538', '#f2b8a0'], ['Morado', '#5b2e9e', '#ffcf3f'], ['Grafito', '#30343b', '#ffb000']];

/** Antes de entrar no hay datos: se usa la marca que el servidor puso en la página. */
function marca() { return uno('agencia', 'agencia') || MARCA || {}; }

function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }); }
function hsl(hex) {
  var c = rgb(hex), M = Math.max.apply(null, c), m = Math.min.apply(null, c), d = M - m, l = (M + m) / 2, h = 0;
  if (d) h = M === c[0] ? (c[1] - c[2]) / d + 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  return [h * 60 % 360, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
function deHsl(h, s, l) {
  l = Math.max(0, Math.min(1, l));
  return '#' + [0, 8, 4].map(function (n) { var k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');
}
function contraste(a, b) {
  var luz = function (x) { var c = rgb(x).map(function (v) { return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  var x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
/** Aclara u oscurece un color, sin cambiarle el tono, hasta que se lea sobre el otro. */
function legible(color, sobre, minimo, paso) {
  var c = hsl(color), l = c[2], r = color;
  // Se detiene al llegar a negro o a blanco. Empezar en uno de ellos también cuenta: antes, un color blanco dejaba las letras invisibles.
  while (contraste(r, sobre) < minimo && (paso > 0 ? l < 1 : l > 0)) { l += paso; r = deHsl(c[0], c[1], l); }
  return r;
}
/** Todos los colores de la interfaz salen del principal y el acento. Los del diseño original ya están en estilos.css. */
function tema(m) {
  var color = m.color || ROSA, t = {}, tinta = '#2b0f2e';
  if (color !== ROSA) {
    var p = legible(color, '#ffffff', 4.5, -.01), c = hsl(p), h = c[0], s = Math.min(c[1], .5);
    tinta = deHsl(h, Math.min(c[1], .45), .13);
    t = { '--rosa': p, '--rosa2': legible(p, '#ffffff', 7, -.01), '--eco': deHsl(h, c[1], Math.min(.82, c[2] + .3)), '--tinta': tinta, '--berenjena': tinta, '--berenjena2': deHsl(h, s, .24),
      '--gris': deHsl(h, s * .35, .31), '--suave': deHsl(h, s * .3, .37), '--menta': deHsl(h, s * .7, .955), '--menta2': deHsl(h, s * .7, .88), '--linea': deHsl(h, s * .5, .88), '--borde': deHsl(h, s * .3, .7) };
  }
  t['--cempa'] = legible(m.acento || CEMPA, tinta, 4.5, .01);
  return t;
}
function aplicarMarca(m) {
  var raiz = document.documentElement.style, t = tema(m);
  ['--rosa', '--rosa2', '--eco', '--tinta', '--berenjena', '--berenjena2', '--gris', '--suave', '--menta', '--menta2', '--linea', '--borde', '--cempa'].forEach(function (k) { if (t[k]) raiz.setProperty(k, t[k]); else raiz.removeProperty(k); });
  // El cartel de un destino que no se reconoce lleva los colores de la agencia.
  COLORES.mundo = [t['--rosa'] || ROSA, t['--eco'] || '#ff7bb5', t['--cempa']];
}

function logoHtml(m) { return m.logo ? '<img class="logo" src="' + esc(m.logo) + '" alt="' + (m.logo_solo ? esc(m.nombre) : '') + '">' : ''; }
function marcaHtml(m) { return (logoHtml(m) || SELLO) + (m.logo && m.logo_solo ? '' : '<span>' + esc(m.nombre) + '</span>'); }
/** Encabezado de la cotización que ve el cliente. */
function membrete(m, derecha) {
  return '<div class="cab"><div>' + logoHtml(m) + (m.logo && m.logo_solo ? '' : '<b>' + esc(m.nombre) + '</b>') + '<div class="menor">' + [m.telefono, m.correo].filter(Boolean).map(esc).join('<br>') + '</div></div><div style="text-align:right">' + derecha + '</div></div>';
}

function pestanaMarca(m) {
  var color = m.color || ROSA, acento = m.acento || CEMPA;
  return '<div class="rejilla r32"><div>' + forma('marca-datos', 'editarMarca', { v: m.actualizado_en }, 2,
    '<div class="todo"><h2>Logo</h2><div class="pon-logo"><div class="muestra"></div><div><div class="acciones"><label class="boton sec">Elegir imagen<input type="file" id="elige-logo" accept="image/*"></label><button type="button" class="liga tenue" data-quita-logo>Quitar logo</button></div><p class="menor">De preferencia con fondo transparente. Se achica sola.</p></div></div><input type="hidden" name="logo" value="' + esc(m.logo) + '"></div>' +
    '<div class="todo junto-logo">' + selector('Junto al logo', 'logo_solo', [['si', 'Nada, el logo ya trae el nombre']], m.logo_solo, 'Mostrar el nombre de la agencia') + '</div>' +
    '<div class="todo arriba"><h2>Colores</h2><div class="paletas">' + PALETAS.map(function (p) { return '<button type="button" data-paleta="' + p[1] + ',' + p[2] + '"><i style="background:linear-gradient(90deg,' + p[1] + ' 68%,' + p[2] + ' 68%)"></i>' + p[0] + '</button>'; }).join('') + '</div></div>' +
    campo('Color principal', 'color', color, 'type="color"') + campo('Color de acento', 'acento', acento, 'type="color"') + '<p class="menor todo" id="nota-color" hidden></p>' +
    enviar('Guardar personalización')).replace('class="forma"', 'class="forma tarjeta"') +
    '</div><section class="previa"><h2>Así la ve tu cliente</h2><div id="previa"></div><p class="menor">Los colores también cambian en todo el sistema. No se guardan hasta que presiones Guardar.</p></section></div>';
}
/** Mientras se elige, la página entera se pinta con lo que hay en el formulario. */
function marcaEnVivo() {
  var f = $('#marca-datos'); if (!f) return;
  var e = f.elements, m = Object.assign({}, marca(), { logo: e.logo.value, logo_solo: e.logo_solo.value, color: e.color.value, acento: e.acento.value }), t = tema(m);
  aplicarMarca(m);
  $('.marca').innerHTML = marcaHtml(m);
  $('.muestra', f).innerHTML = logoHtml(m) || '<span class="menor">Sin logo</span>';
  $('[data-quita-logo]', f).hidden = $('.junto-logo', f).hidden = !m.logo;
  [].forEach.call(f.querySelectorAll('[data-paleta]'), function (b) { b.setAttribute('aria-pressed', b.dataset.paleta === m.color + ',' + m.acento); });
  var nota = [];
  if (m.color !== ROSA && t['--rosa'] !== m.color) nota.push('El color principal se oscurece un poco para que se lean las letras blancas.');
  if (t['--cempa'] !== m.acento) nota.push('El acento se aclara un poco para que se lean los botones.');
  $('#nota-color').textContent = nota.join(' '); $('#nota-color').hidden = !nota.length;
  $('#previa').innerHTML = '<article class="papel chico">' + membrete(m, '<strong>Cotización COT-0001</strong><div class="menor">' + fecha(hoy()) + '</div>') + '<div class="portada" style="' + tinta('Cancún') + '">' + escena('Cancún') + '<h1>Cancún</h1></div><div class="int"><div class="serv">' + redondo('hotel') + '<strong>Hotel 5 noches</strong><div class="num">$18,500.00</div></div><div class="total"><div>Precio total</div><b>$18,500.00</b></div></div></article>';
}

/** Achica la imagen hasta que quepa en una celda de la hoja, que admite 50,000 caracteres. */
function prepararLogo(archivo) {
  return new Promise(function (bien, mal) {
    if (!/^image\//.test(archivo.type)) return mal(new Error('Ese archivo no es una imagen.'));
    if (archivo.size > 15e6) return mal(new Error('La imagen pesa demasiado. Usa una de menos de 15 MB.'));
    var lector = new FileReader();
    lector.onerror = function () { mal(new Error('No se pudo leer la imagen.')); };
    lector.onload = function () {
      var img = new Image();
      img.onerror = function () { mal(new Error('No se pudo abrir la imagen. Prueba con una PNG o JPG.')); };
      img.onload = function () {
        var w = img.naturalWidth || 300, h = img.naturalHeight || 150;
        for (var tope = 1; tope > .15; tope *= .8) {
          var k = Math.min(1, 640 * tope / w, 260 * tope / h), c = document.createElement('canvas');
          if (/svg/.test(archivo.type)) k = Math.min(640 * tope / w, 260 * tope / h);
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          // Safari no escribe WebP: devuelve PNG, que también sirve.
          var opciones = [c.toDataURL('image/webp', .92), c.toDataURL('image/png')];
          if (archivo.type === 'image/jpeg') opciones.push(c.toDataURL('image/jpeg', .88));
          for (var i = 0; i < opciones.length; i++) if (opciones[i].length <= 45000) return bien(opciones[i]);
        }
        mal(new Error('No se pudo achicar la imagen. Prueba con otra más sencilla.'));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}
function ponerEn(campoReal, valor) { campoReal.value = valor; campoReal.dispatchEvent(new Event('input', { bubbles: true })); campoReal.dispatchEvent(new Event('change', { bubbles: true })); }

document.addEventListener('change', function (ev) {
  if (ev.target.id !== 'elige-logo' || !ev.target.files[0]) return;
  var f = $('#marca-datos');
  prepararLogo(ev.target.files[0]).then(function (logo) { if (document.contains(f)) ponerEn(f.elements.logo, logo); }, function (e) { globo(e.message, true); });
  ev.target.value = '';
});
document.addEventListener('click', function (ev) {
  var p = ev.target.closest('[data-paleta]'), q = ev.target.closest('[data-quita-logo]'), f = $('#marca-datos'); if (!f) return;
  if (p) { var c = p.dataset.paleta.split(','); ponerEn(f.elements.color, c[0]); ponerEn(f.elements.acento, c[1]); }
  if (q) ponerEn(f.elements.logo, '');
});
['input', 'change'].forEach(function (tipo) { document.addEventListener(tipo, function (ev) { if (ev.target.form && ev.target.form.id === 'marca-datos') marcaEnVivo(); }); });
