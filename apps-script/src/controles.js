// ===== Controles propios =====
// El campo original (select, fecha o número) se queda en el formulario, invisible: guarda el valor, valida y
// viaja al servidor igual que siempre. Encima se pone un control nuestro que lo lee y lo escribe.
var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
var panel = null; // el único panel abierto: { caja, dueno, cerrar }
var cuantos = 0;

function vestir(raiz) {
  [].forEach.call(raiz.querySelectorAll('select:not(.nativo)'), vestirLista);
  [].forEach.call(raiz.querySelectorAll('input[type=date]:not(.nativo)'), vestirFecha);
  [].forEach.call(raiz.querySelectorAll('input[type=number]:not(.nativo)'), function (c) { if (c.step === '0.01') vestirDinero(c); else if (c.step === '1') vestirCantidad(c); });
}
function nombreCampo(c) { var l = c.closest('label'), s = l && l.querySelector('span'); return c.getAttribute('aria-label') || (s ? s.textContent : l ? l.textContent.trim() : ''); }
/** Envuelve el campo original y pone el nuestro a su lado. */
function cubrir(c, nuestro, clase) {
  var w = document.createElement('span'); w.className = 'ctl ' + clase; w.style.cssText = c.style.cssText;
  c.parentNode.insertBefore(w, c); w.appendChild(c); w.appendChild(nuestro);
  c.classList.add('nativo'); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true');
  nuestro.disabled = c.disabled;
  if (c.form) nuestro.setAttribute('form', c.form.id);
  // La etiqueta y los avisos de "falta este campo" llevan el foco al original: se lo pasamos al nuestro.
  c.addEventListener('focus', function () { nuestro.focus(); });
  return w;
}
function escribir(c, v) {
  if (c.value === v) return;
  c.value = v;
  c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true }));
}
function tactil() { return window.matchMedia('(pointer: coarse)').matches; }

// ----- Panel flotante (en celular sube desde abajo) -----
function abrirPanel(dueno, clase, alCerrar) {
  cerrarPanel();
  var caja = document.createElement('div'), casa = dueno.closest('dialog') || document.body, fondo = document.createElement('div');
  caja.className = 'panel ' + clase; caja.id = 'panel-' + (++cuantos); fondo.className = 'panel-fondo';
  casa.appendChild(fondo); casa.appendChild(caja);
  fondo.addEventListener('click', function () { cerrarPanel(true); });
  dueno.setAttribute('aria-expanded', 'true'); dueno.setAttribute('aria-controls', caja.id);
  panel = { caja: caja, dueno: dueno, fondo: fondo, alCerrar: alCerrar };
  return caja;
}
function acomodarPanel() {
  if (!panel) return;
  var caja = panel.caja, r = panel.dueno.closest('.ctl').getBoundingClientRect();
  if (window.innerWidth <= 800) { caja.style.cssText = ''; return; }
  if (r.bottom < 0 || r.top > window.innerHeight) { cerrarPanel(); return; }
  caja.style.minWidth = r.width + 'px';
  var alto = caja.offsetHeight, abajo = window.innerHeight - r.bottom, arriba = abajo < alto + 10 && r.top > abajo;
  caja.style.left = Math.max(8, Math.min(r.left, window.innerWidth - caja.offsetWidth - 8)) + 'px';
  caja.style.top = Math.max(8, arriba ? r.top - alto - 5 : Math.min(r.bottom + 5, window.innerHeight - alto - 8)) + 'px';
}
function cerrarPanel(enfocar) {
  if (!panel) return;
  var p = panel; panel = null;
  p.caja.remove(); p.fondo.remove(); p.dueno.setAttribute('aria-expanded', 'false'); p.dueno.removeAttribute('aria-controls');
  if (enfocar) p.dueno.focus();
  if (p.alCerrar) p.alCerrar();
}
document.addEventListener('mousedown', function (ev) { if (panel && !panel.caja.contains(ev.target) && !panel.dueno.closest('.ctl').contains(ev.target) && ev.target !== panel.fondo) cerrarPanel(); });
window.addEventListener('resize', acomodarPanel);
window.addEventListener('scroll', function (ev) { if (panel && !panel.caja.contains(ev.target)) acomodarPanel(); }, true);

// ----- Listas -----
function adorno(c, v) {
  if (c.name === 'estado' && v) return '<i class="punto i-' + esc(v) + '"></i>';
  if (c.name === 'tipo' && ICO[v]) return icono(v);
  return '';
}
function vestirLista(c) {
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'elige'; b.setAttribute('role', 'combobox'); b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
  var pintar = function () {
    var o = c.options[c.selectedIndex], t = o ? o.textContent : '';
    b.innerHTML = adorno(c, c.value) + '<span class="' + (c.value ? '' : 'sin') + '">' + esc(t) + '</span>' + icono('flecha');
    b.setAttribute('aria-label', nombre + ': ' + t); b.title = t;
  };
  var nombre = nombreCampo(c);
  cubrir(c, b, 'ctl-lista'); pintar();
  c.addEventListener('input', pintar); c.addEventListener('change', pintar);
  b.addEventListener('click', function () { if (panel && panel.dueno === b) cerrarPanel(true); else abrirLista(c, b, nombre, ''); });
  b.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); abrirLista(c, b, nombre, ''); }
    else if (ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); abrirLista(c, b, nombre, ev.key); }
  });
}
function abrirLista(c, b, nombre, letra) {
  var ops = [].slice.call(c.options).filter(function (o) { return o.value || !c.required; }), larga = ops.length > 7, caja = abrirPanel(b, 'panel-lista'), actual = -1, visibles = [], tecleo = '', reloj;
  caja.innerHTML = '<p class="panel-titulo">' + esc(nombre) + '</p>' + (larga ? '<div class="panel-busca">' + icono('buscar') + '<input type="text" role="combobox" aria-expanded="true" aria-controls="' + caja.id + '-l" autocomplete="off" aria-label="Buscar en ' + esc(nombre) + '" placeholder="Escribe para buscar"></div>' : '') + '<ul id="' + caja.id + '-l" role="listbox" tabindex="-1" aria-label="' + esc(nombre) + '"></ul>';
  var ul = $('ul', caja), q = $('input', caja), foco = q || ul;
  var marcarOp = function (i) {
    actual = i;
    [].forEach.call(ul.children, function (li, k) { li.classList.toggle('activa', k === i); if (k === i) { li.scrollIntoView({ block: 'nearest' }); foco.setAttribute('aria-activedescendant', li.id); } });
  };
  var pintar = function (texto) {
    var t = plano(texto);
    visibles = ops.filter(function (o) { return !t || (o.value && plano(o.textContent + ' ' + (o.dataset.detalle || '')).indexOf(t) >= 0); });
    ul.innerHTML = visibles.map(function (o, i) {
      return '<li role="option" id="' + caja.id + '-' + i + '" data-i="' + i + '" aria-selected="' + (o.value === c.value) + '">' + adorno(c, o.value) + '<span class="' + (o.value ? '' : 'sin') + '">' + esc(o.textContent) + (o.dataset.detalle ? '<small>' + esc(o.dataset.detalle) + '</small>' : '') + '</span>' + (o.value === c.value ? icono('bien') : '') + '</li>';
    }).join('') || '<li class="nada">No hay nada con “' + esc(texto) + '”</li>';
    marcarOp(visibles.length ? Math.max(0, t ? 0 : visibles.findIndex(function (o) { return o.value === c.value; })) : -1);
  };
  var elegir = function () { if (!visibles[actual]) return; var v = visibles[actual].value; cerrarPanel(true); escribir(c, v); };
  pintar('');
  if (q) q.addEventListener('input', function () { pintar(q.value); });
  ul.addEventListener('mousemove', function (ev) { var li = ev.target.closest('[data-i]'); if (li && +li.dataset.i !== actual) marcarOp(+li.dataset.i); });
  ul.addEventListener('click', function (ev) { var li = ev.target.closest('[data-i]'); if (li) { marcarOp(+li.dataset.i); elegir(); } });
  caja.addEventListener('keydown', function (ev) {
    var n = visibles.length, k = ev.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { ev.preventDefault(); if (n) marcarOp((actual + (k === 'ArrowDown' ? 1 : n - 1)) % n); }
    else if (k === 'Home' && !q) { ev.preventDefault(); marcarOp(0); } else if (k === 'End' && !q) { ev.preventDefault(); marcarOp(n - 1); }
    else if (k === 'Enter' || (k === ' ' && !q)) { ev.preventDefault(); elegir(); }
    else if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(true); }
    else if (k === 'Tab') cerrarPanel(true);
    else if (!q && k.length === 1) saltar(k);
  });
  function saltar(k) {
    clearTimeout(reloj); reloj = setTimeout(function () { tecleo = ''; }, 700); tecleo += plano(k);
    var i = visibles.findIndex(function (o) { return plano(o.textContent).indexOf(tecleo) === 0; }); if (i >= 0) marcarOp(i);
  }
  acomodarPanel();
  if (q && tactil()) { ul.focus({ preventScroll: true }); foco = ul; } else foco.focus({ preventScroll: true });
  if (letra) { if (q) { q.value = letra; pintar(letra); } else saltar(letra); }
  if (actual >= 0) marcarOp(actual);
}

// ----- Fechas -----
/** Entiende 24/01/2027, 24-1-27, 24 ene, 24 de enero de 2027 y 24012027. Devuelve aaaa-mm-dd o vacío. */
function leerFecha(t, pasada) {
  t = plano(t).trim();
  var m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), d, mes, a;
  if (m) { a = +m[1]; mes = +m[2]; d = +m[3]; }
  else {
    if (/^\d{8}$/.test(t)) t = t.slice(0, 2) + '/' + t.slice(2, 4) + '/' + t.slice(4);
    var p = t.split(/[^a-z0-9]+/).filter(function (x) { return x && x !== 'de' && x !== 'del'; });
    if (p.length < 2 || p.length > 3 || !/^\d{1,2}$/.test(p[0]) || (p[2] && !/^(\d{2}|\d{4})$/.test(p[2]))) return '';
    d = +p[0];
    mes = /^\d+$/.test(p[1]) ? +p[1] : p[1].length > 2 ? MESES.findIndex(function (x) { return x.indexOf(p[1]) === 0; }) + 1 : 0;
    var esteAno = +hoy().slice(0, 4);
    if (!p[2]) { a = esteAno; if (!pasada && iso(new Date(a, mes - 1, d)) < hoy(-60)) a++; }
    else { a = +p[2]; if (p[2].length === 2) a += pasada && 2000 + a > esteAno ? 1900 : 2000; }
  }
  var f = new Date(a, mes - 1, d);
  return a > 1900 && f.getMonth() === mes - 1 && f.getDate() === d ? iso(f) : '';
}
/** Fechas que van en pareja: salida y regreso, desde y hasta. */
function pareja(c) {
  var otro = { fecha_inicio: 'fecha_fin', fecha_fin: 'fecha_inicio' }[c.name];
  if (otro) return c.form && c.form.elements[otro];
  return c.dataset.periodo ? $('[data-periodo=' + (c.dataset.periodo === 'desde' ? 'hasta' : 'desde') + ']') : null;
}
function vestirFecha(c) {
  var t = document.createElement('input'), nombre = nombreCampo(c), pasada = c.name === 'fecha_nacimiento';
  t.type = 'text'; t.className = 'fecha' + (c.classList.contains('rojo') ? ' rojo' : ''); t.autocomplete = 'off'; t.placeholder = 'día/mes/año'; t.readOnly = tactil();
  t.setAttribute('role', 'combobox'); t.setAttribute('aria-haspopup', 'dialog'); t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', nombre);
  var pintar = function () { t.value = c.value ? fecha(c.value) : ''; t.setCustomValidity(''); };
  var leer = function () {
    if (!t.value.trim()) { escribir(c, ''); pintar(); return true; }
    if (c.value && t.value === fecha(c.value)) return true;
    var f = leerFecha(t.value, pasada);
    t.setCustomValidity(f ? '' : 'Escribe la fecha como día/mes/año, por ejemplo 24/01/2027.');
    if (f) { escribir(c, f); pintar(); }
    return !!f;
  };
  var w = cubrir(c, t, 'ctl-fecha'); w.insertAdjacentHTML('beforeend', icono('calendario')); pintar();
  c.addEventListener('input', pintar); c.addEventListener('change', pintar);
  var abrir = function (enfocar) { if (!t.disabled) abrirCalendario(c, t, nombre, enfocar); };
  t.addEventListener('click', function () { if (!panel || panel.dueno !== t) abrir(tactil()); });
  t.addEventListener('input', function () { t.setCustomValidity(''); var f = leerFecha(t.value, pasada); if (f && panel && panel.dueno === t) panel.ver(f); });
  t.addEventListener('blur', function () { if (!panel || panel.dueno !== t) leer(); else setTimeout(function () { if (panel && panel.dueno === t && !panel.caja.contains(document.activeElement)) cerrarPanel(); if (t.isConnected && document.activeElement !== t && !panel) leer(); }, 0); });
  t.addEventListener('keydown', function (ev) {
    var abierto = panel && panel.dueno === t;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); leer(); abrir(true); }
    else if (ev.key === 'Enter') { if (abierto) { ev.preventDefault(); cerrarPanel(); } if (!leer()) { ev.preventDefault(); t.reportValidity(); } }
    else if (ev.key === 'Escape' && abierto) { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(); }
    else if (ev.key === ' ' && t.readOnly) { ev.preventDefault(); abrir(true); }
  });
}
function abrirCalendario(c, t, nombre, enfocar) {
  var caja = abrirPanel(t, 'panel-fecha'), otra = pareja(c), esFin = c.name === 'fecha_fin' || c.dataset.periodo === 'hasta';
  var desde = esFin && otra ? otra.value : '', nace = c.name === 'fecha_nacimiento', modo = nace && !c.value ? 'anos' : 'dias';
  var dia = c.value || desde || (otra && otra.value) || (nace ? (+hoy().slice(0, 4) - 35) + '-01-01' : hoy()), pagina = 0;
  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', nombre);
  var partes = function () { return dia.split('-').map(Number); };
  var mover = function (n) { dia = masDias(dia, n); }, moverMes = function (n) { var p = partes(), f = new Date(p[0], p[1] - 1 + n, 1), u = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(); dia = iso(new Date(f.getFullYear(), f.getMonth(), Math.min(p[2], u))); };
  var pintar = function (foco) {
    var p = partes(), a = p[0], m = p[1] - 1, cab, cuerpo = '';
    if (modo === 'dias') {
      cab = MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + ' ' + a;
      var ini = iso(new Date(a, m, 1 - new Date(a, m, 1).getDay())), r1 = esFin ? desde : c.value, r2 = esFin ? c.value : otra ? otra.value : '';
      cuerpo = '<div class="semana" aria-hidden="true">' + ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="dias">';
      for (var i = 0; i < 42; i++) {
        var f = masDias(ini, i), fuera = f.slice(0, 7) !== dia.slice(0, 7); if (i === 35 && fuera) break;
        cuerpo += '<button type="button" data-dia="' + f + '" tabindex="' + (f === dia ? 0 : -1) + '" aria-label="' + (+f.slice(8)) + ' de ' + MESES[+f.slice(5, 7) - 1] + ' de ' + f.slice(0, 4) + '"' + (desde && f < desde ? ' disabled' : '') + (f === hoy() ? ' aria-current="date"' : '') + ' class="' + (fuera ? 'fuera ' : '') + (f === c.value ? 'elegido ' : otra && f === otra.value ? 'extremo ' : r1 && r2 && f > r1 && f < r2 ? 'entre ' : '') + '"' + (f === c.value ? ' aria-pressed="true"' : '') + '>' + (+f.slice(8)) + '</button>';
      }
      cuerpo += '</div>';
    } else if (modo === 'meses') {
      cab = String(a);
      cuerpo = '<div class="meses">' + MESES.map(function (x, k) { return '<button type="button" data-mes="' + k + '" class="' + (c.value && k === +c.value.slice(5, 7) - 1 && a === +c.value.slice(0, 4) ? 'elegido' : '') + '">' + x.slice(0, 3) + '</button>'; }).join('') + '</div>';
    } else {
      var p0 = Math.floor(a / 12) * 12 + pagina * 12; cab = p0 + ' a ' + (p0 + 11);
      cuerpo = '<div class="meses">'; for (var k = p0; k < p0 + 12; k++) cuerpo += '<button type="button" data-ano="' + k + '" class="' + (c.value && k === +c.value.slice(0, 4) ? 'elegido' : '') + '">' + k + '</button>'; cuerpo += '</div>';
    }
    var noches = esFin && c.name && desde && c.value > desde ? plural(dias(desde, c.value), 'noche', 'noches') : '';
    caja.innerHTML = '<p class="panel-titulo">' + esc(nombre) + '</p><div class="cal-cab"><button type="button" data-paso="-1" aria-label="Anterior">' + icono('atras') + '</button><button type="button" data-subir aria-live="polite"' + (modo === 'anos' ? ' disabled' : ' title="Cambiar mes o año"') + '>' + cab + '</button><button type="button" data-paso="1" aria-label="Siguiente">' + icono('adelante') + '</button></div>' + cuerpo +
      '<div class="cal-pie">' + (nace ? '<span></span>' : '<button type="button" class="liga" data-dia="' + hoy() + '"' + (desde && hoy() < desde ? ' disabled' : '') + '>Hoy</button>') + '<span class="menor">' + noches + '</span>' + (c.value && !c.dataset.periodo && !c.required ? '<button type="button" class="liga tenue" data-borrar>Quitar fecha</button>' : '<span></span>') + '</div>';
    acomodarPanel();
    if (foco) { var b = $('.dias [tabindex="0"]', caja) || $('.elegido', caja) || $('.meses button', caja); if (b && b.disabled) b = $('.dias button:not(:disabled)', caja); if (b) b.focus({ preventScroll: true }); }
  };
  panel.ver = function (f) { dia = f; modo = 'dias'; pintar(); };
  var elegir = function (v) {
    var sigue = v && c.name === 'fecha_inicio' && otra && (!otra.value || otra.value < v) ? otra : null;
    cerrarPanel(true); escribir(c, v);
    if (sigue && sigue.isConnected) sigue.nextSibling.click(); // después de la salida, se abre el regreso
  };
  caja.addEventListener('mousedown', function (ev) { if (!caja.contains(document.activeElement)) ev.preventDefault(); });
  caja.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var teclado = caja.contains(document.activeElement);
    if (b.dataset.dia) return elegir(b.dataset.dia);
    if (b.hasAttribute('data-borrar')) return elegir('');
    if (b.dataset.paso) {
      var n = +b.dataset.paso; if (modo === 'dias') moverMes(n); else if (modo === 'meses') moverMes(n * 12); else pagina += n;
      pintar(); if (teclado) $('[data-paso="' + n + '"]', caja).focus(); return;
    }
    if (b.hasAttribute('data-subir')) { modo = modo === 'dias' ? 'meses' : 'anos'; pagina = 0; }
    else if (b.dataset.mes) { moverMes(+b.dataset.mes - (partes()[1] - 1)); modo = 'dias'; }
    else if (b.dataset.ano) { moverMes((+b.dataset.ano - partes()[0]) * 12); modo = 'meses'; pagina = 0; }
    pintar(teclado);
  });
  caja.addEventListener('keydown', function (ev) {
    var k = ev.key, paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
    if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cerrarPanel(true); return; }
    if (k === 'Tab') { // el foco da la vuelta dentro del calendario
      var l = [].slice.call(caja.querySelectorAll('button:not(:disabled):not([tabindex="-1"])')), i = l.indexOf(document.activeElement);
      ev.preventDefault(); l[(i + (ev.shiftKey ? l.length - 1 : 1)) % l.length].focus(); return;
    }
    if (modo === 'dias' && document.activeElement.closest('.dias') && (paso || k === 'PageUp' || k === 'PageDown')) {
      ev.preventDefault(); if (paso) mover(paso); else moverMes(k === 'PageUp' ? -1 : 1);
      if (desde && dia < desde) dia = desde;
      pintar(true);
    } else if (paso && document.activeElement.closest('.meses')) {
      ev.preventDefault(); var h = [].slice.call(document.activeElement.parentNode.children), j = h.indexOf(document.activeElement) + (Math.abs(paso) === 7 ? paso / 7 * 4 : paso); if (h[j]) h[j].focus();
    }
  });
  pintar(enfocar);
}

// ----- Montos y cantidades -----
function vestirDinero(c) {
  var t = document.createElement('input'), nombre = nombreCampo(c), dentro = false;
  t.type = 'text'; t.inputMode = 'decimal'; t.className = 'monto'; t.autocomplete = 'off'; t.placeholder = '0.00'; t.setAttribute('aria-label', nombre + ', en pesos');
  var pintar = function () { if (dentro) return; t.value = c.value === '' ? '' : Number(c.value).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); t.setCustomValidity(''); };
  cubrir(c, t, 'ctl-monto'); pintar();
  c.addEventListener('input', pintar); c.addEventListener('change', pintar);
  t.addEventListener('focus', function () { if (c.value !== '') t.value = c.value; t.select(); });
  t.addEventListener('input', function () {
    var v = t.value.replace(/[$,\s]/g, ''), bien = v === '' || /^\d*\.?\d{0,2}$/.test(v) && v !== '.';
    t.setCustomValidity(bien ? '' : 'Escribe solo el monto, por ejemplo 12500 o 12500.50.');
    if (bien) { dentro = true; escribir(c, v === '' ? '' : String(Number(v))); dentro = false; }
  });
  t.addEventListener('blur', function () { if (t.validity.valid) pintar(); });
}
function vestirCantidad(c) {
  var w = document.createElement('span'); w.className = 'ctl ctl-cantidad'; c.parentNode.insertBefore(w, c);
  var hacer = function (n, texto) {
    var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = n < 0 ? '−' : '+'; b.setAttribute('aria-label', texto + ' ' + nombre); b.disabled = c.disabled;
    b.addEventListener('click', function () { var v = Math.max(c.min === '' ? -Infinity : Number(c.min), (Number(c.value) || 0) + n); escribir(c, String(v)); });
    return b;
  };
  var nombre = nombreCampo({ closest: function () { return w.closest('label'); }, getAttribute: function () { return ''; } }).toLowerCase();
  c.classList.add('contado'); // El campo va primero para que tocar la etiqueta lleve a él y no al botón de quitar; el orden visual lo da el CSS.
  w.appendChild(c); w.appendChild(hacer(-1, 'Quitar')); w.appendChild(hacer(1, 'Agregar'));
}
