// ===== Ilustraciones de destinos =====
// Dibujos propios en SVG. Se elige uno según las palabras del destino; si no reconoce ninguna, usa el avión.
var CLASES_DESTINO = [
  ['asia', /japon|tokio|kioto|china|corea|seul|tailandia|bangkok|vietnam|bali|asia|singapur/],
  ['parque', /disney|orlando|parque|universal|xcaret/],
  ['europa', /europa|madrid|paris|roma|italia|espana|compostela|francia|londres|barcelona|lisboa|berlin|praga|grecia|atenas|amsterdam|viena/],
  ['playa', /cancun|playa|cabos|vallarta|huatulco|riviera|tulum|cozumel|acapulco|mazatlan|caribe|holbox|isla|punta cana|habana|cuba|hawai|miami|ixtapa|veracruz|manzanillo|crucero|nayarit|cartagena/],
  ['colonial', /oaxaca|merida|guanajuato|queretaro|puebla|san miguel|morelia|zacatecas|taxco|patzcuaro|chiapas|san cristobal|campeche|valladolid|tequila|cusco|antigua/],
  ['montana', /barrancas|chihuahua|canada|banff|vancouver|patagonia|bariloche|suiza|alpes|nieve|vail|aspen|colorado|monta|sierra|valle de bravo/],
  ['ciudad', /nueva york|york|cdmx|ciudad de mexico|monterrey|guadalajara|chicago|las vegas|angeles|houston|dallas|toronto|san francisco|dubai|buenos aires|bogota|santiago|sao paulo/]
];
function claseDestino(d) { var t = plano(d); for (var i = 0; i < CLASES_DESTINO.length; i++) if (CLASES_DESTINO[i][1].test(t)) return CLASES_DESTINO[i][0]; return 'mundo'; }

/** Colores de cada clase de destino: fondo, líneas y figura. El mismo color sigue al viaje en etiquetas, calendario y tarjetas. */
var COLORES = {
  playa: ['#0f55b0', '#22a7dd', '#ffc21a'], colonial: ['#b02a12', '#f07a1c', '#ffd64f'], europa: ['#4b2a8c', '#8b63d9', '#ffb9cf'], asia: ['#b5002b', '#f2566a', '#ffffff'],
  montana: ['#17633a', '#4eae5b', '#ffe06a'], ciudad: ['#2b0f2e', '#7d3f86', '#ffc21a'], parque: ['#086d70', '#2fc0b4', '#ff9cc7'], mundo: ['#d4006a', '#ff7bb5', '#ffc21a']
};
/** Silueta de cada clase, apoyada abajo y a la derecha de un lienzo de 400 x 160, y lo que se dibuja encima. */
var FIGURAS = {
  playa: ['M303 160C305 130 308 112 316 92L323 94C317 114 315 134 316 160zM319 94C300 74 280 78 268 98C284 90 302 90 319 94zM319 94C296 88 278 100 276 122C290 106 304 98 319 94zM319 94C312 66 290 56 270 64C290 68 306 78 319 94zM319 94C326 66 348 56 368 66C348 70 332 80 319 94zM319 94C338 76 360 82 370 104C354 94 336 92 319 94zM319 94C340 90 356 104 356 126C346 108 334 100 319 94z', ''],
  colonial: ['M254 160V92H258V78Q269 62 280 78V92H284V104Q310 58 336 104V92H340V78Q351 62 362 78V92H366V160z', '<path d="M300 160V134Q310 120 320 134V160zM265 98h8v14h-8zM347 98h8v14h-8zM303 100a7 7 0 1 0 14 0 7 7 0 1 0-14 0zM254 118h112v4H254z"/>'],
  europa: ['M306 60H314L320 104H326V110H322Q328 140 344 160H326Q318 138 310 138T294 160H276Q292 140 298 110H294V104H300z', '<path d="M303 90h14l1 5h-16zM298 117h24l1 5h-26z"/>'],
  asia: ['M307 48H313V62Q326 74 346 76L340 84H332V96Q346 106 360 107L353 116H340V128Q356 138 374 139L366 149H350V160H270V149H254L246 139Q264 138 280 128V116H267L260 107Q274 106 288 96V84H280L274 76Q294 74 307 62z', '<path d="M288 84h44v5h-44zM280 116h60v5h-60zM270 149h80v4h-80zM303 160v-9h14v9z"/>'],
  montana: ['M222 160L270 92L288 116L322 62L384 160z', '<path d="M322 62L303 92L313 88L321 98L330 88L341 92zM270 92L259 107L267 105L273 111L282 108z"/>'],
  ciudad: ['M248 160V104H270V84H292V160zM292 160V66H300V54H306V66H324V160zM324 160V96L350 84V160zM350 160V114H374V160z', '<path d="M299 74h6v8h-6zM311 74h6v8h-6zM299 90h6v8h-6zM311 90h6v8h-6zM299 106h6v8h-6zM311 106h6v8h-6zM299 122h6v8h-6zM311 122h6v8h-6zM255 112h8v6h-8zM255 126h8v6h-8zM277 94h8v6h-8zM277 110h8v6h-8zM277 126h8v6h-8zM333 106h8v6h-8zM333 120h8v6h-8zM333 134h8v6h-8zM358 124h8v6h-8zM358 138h8v6h-8z"/>'],
  parque: ['M264 104a46 46 0 1 0 92 0 46 46 0 1 0-92 0zM304 104L288 160H298L310 118L322 160H332L316 104z', '<g fill="none" stroke="currentColor" stroke-width="3.500"><circle cx="310" cy="104" r="36"/><path d="M310 68v72M274 104h72M284.500 78.500l51 51M335.500 78.500l-51 51"/></g><circle cx="310" cy="104" r="7"/>'],
  mundo: ['M306 58Q312 46 318 58V88L364 116V127L318 113V139L331 149V157L312 151L293 157V149L306 139V113L260 127V116L306 88z', '<path d="M308 64q4-6 8 0v5h-8z"/>']
};
/** Cartel del destino: la silueta y su eco en líneas concéntricas. */
function escena(destino) {
  var k = claseDestino(destino), c = COLORES[k], f = FIGURAS[k], eco = '';
  for (var i = 10; i > 0; i--) eco += '<path d="' + f[0] + '" stroke-width="' + i * 15 + '" stroke="' + c[i % 2 ? 0 : 1] + '"/>';
  return '<svg class="escena" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" style="background:' + c[0] + ';color:' + c[0] + '"><g fill="none" stroke-linejoin="round">' + eco + '</g><path d="' + f[0] + '" fill="' + c[2] + '"/><g fill="currentColor">' + f[1] + '</g></svg>';
}
function tinta(destino) { var c = COLORES[claseDestino(destino)]; return '--c:' + c[0] + ';--d:' + c[1] + ';--e:' + c[2]; }

/** Claves de aeropuerto o ciudad, las mismas que usan aerolíneas y operadores. */
var CLAVES = {
  cancun: 'CUN', 'playa del carmen': 'CUN', 'riviera maya': 'CUN', tulum: 'TQO', cozumel: 'CZM', 'los cabos': 'SJD', 'cabo san lucas': 'SJD', 'la paz': 'LAP', 'puerto vallarta': 'PVR', vallarta: 'PVR', mazatlan: 'MZT', huatulco: 'HUX', 'puerto escondido': 'PXM', acapulco: 'ACA', ixtapa: 'ZIH', zihuatanejo: 'ZIH',
  oaxaca: 'OAX', merida: 'MID', 'ciudad de mexico': 'MEX', cdmx: 'MEX', guadalajara: 'GDL', monterrey: 'MTY', tijuana: 'TIJ', queretaro: 'QRO', leon: 'BJX', 'san miguel de allende': 'BJX', guanajuato: 'BJX', puebla: 'PBC', veracruz: 'VER', villahermosa: 'VSA', tuxtla: 'TGZ', 'san cristobal': 'TGZ', chiapas: 'TGZ', chihuahua: 'CUU', 'barrancas del cobre': 'CUU', zacatecas: 'ZCL', morelia: 'MLM',
  'nueva york': 'NYC', orlando: 'MCO', disney: 'MCO', miami: 'MIA', 'las vegas': 'LAS', 'los angeles': 'LAX', 'san francisco': 'SFO', chicago: 'CHI', houston: 'HOU', dallas: 'DFW', 'san antonio': 'SAT', toronto: 'YTO', vancouver: 'YVR', montreal: 'YMQ', 'la habana': 'HAV', 'punta cana': 'PUJ', panama: 'PTY', bogota: 'BOG', cartagena: 'CTG', medellin: 'MDE', lima: 'LIM', cusco: 'CUZ', 'buenos aires': 'BUE', santiago: 'SCL', 'santiago de compostela': 'SCQ', 'santiago de cuba': 'SCU', 'rio de janeiro': 'RIO',
  madrid: 'MAD', barcelona: 'BCN', paris: 'PAR', roma: 'ROM', londres: 'LON', amsterdam: 'AMS', berlin: 'BER', lisboa: 'LIS', atenas: 'ATH', estambul: 'IST', venecia: 'VCE', milan: 'MIL', florencia: 'FLR', praga: 'PRG', viena: 'VIE', dubai: 'DXB', 'el cairo': 'CAI', tokio: 'TYO', kioto: 'OSA', osaka: 'OSA', seul: 'SEL', bangkok: 'BKK', bali: 'DPS', singapur: 'SIN'
};
/** La clave de la primera ciudad que se mencione. Si no se conoce, vacío: nunca se inventa una. */
function claveDestino(destino) {
  var t = ' ' + plano(destino).replace(/[^a-z0-9ñ]+/g, ' ') + ' ', donde = 1e9, largo = 0, r = '';
  Object.keys(CLAVES).forEach(function (k) { var i = t.indexOf(' ' + k + ' '); if (i >= 0 && (i < donde || (i === donde && k.length > largo))) { donde = i; largo = k.length; r = CLAVES[k]; } });
  return r;
}
/** Etiqueta de equipaje con la clave del destino. */
function etiqueta(destino, clase) { return '<span class="tag ' + (clase || '') + '" style="' + tinta(destino) + '" aria-hidden="true">' + (claveDestino(destino) || icono('vuelo')) + '</span>'; }
/** Marca del sistema mientras la agencia pone su logo: un avión con su eco. Es el mismo dibujo de icono/favicon.svg. */
var AVION = 'M32 9C34.6 9 36 13 36 17V25L55 37V42L36 36.5V47L42 52V55.5L32 52.8L22 55.5V52L28 47V36.5L9 42V37L28 25V17C28 13 29.4 9 32 9Z';
var SELLO = '<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(45 32 32)" stroke-linejoin="round"><path d="' + AVION + '" style="fill:var(--eco);stroke:var(--eco)" stroke-width="9"/><path d="' + AVION + '" style="fill:var(--cempa);stroke:var(--rosa)" stroke-width="3.5" paint-order="stroke"/></g></svg>';
