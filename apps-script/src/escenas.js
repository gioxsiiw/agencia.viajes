// ===== Ilustraciones de destinos =====
// Dibujos propios en SVG. Se elige uno según las palabras del destino; si no reconoce ninguna, usa el avión.
var CLASES_DESTINO = [
  ['asia', /japon|tokio|kioto|china|corea|seul|tailandia|bangkok|vietnam|bali|asia|singapur/],
  ['parque', /disney|orlando|parque|universal|xcaret/],
  ['europa', /europa|madrid|paris|roma|italia|espana|francia|londres|barcelona|lisboa|berlin|praga|grecia|atenas|amsterdam|viena/],
  ['playa', /cancun|playa|cabos|vallarta|huatulco|riviera|tulum|cozumel|acapulco|mazatlan|caribe|holbox|isla|punta cana|habana|cuba|hawai|miami|ixtapa|veracruz|manzanillo|crucero|nayarit|cartagena/],
  ['colonial', /oaxaca|merida|guanajuato|queretaro|puebla|san miguel|morelia|zacatecas|taxco|patzcuaro|chiapas|san cristobal|campeche|valladolid|tequila|cusco|antigua/],
  ['montana', /barrancas|chihuahua|canada|banff|vancouver|patagonia|bariloche|suiza|alpes|nieve|vail|aspen|colorado|monta|sierra|valle de bravo/],
  ['ciudad', /nueva york|york|cdmx|ciudad de mexico|monterrey|guadalajara|chicago|las vegas|angeles|houston|dallas|toronto|san francisco|dubai|buenos aires|bogota|santiago|sao paulo/]
];
function claseDestino(d) { var t = plano(d); for (var i = 0; i < CLASES_DESTINO.length; i++) if (CLASES_DESTINO[i][1].test(t)) return CLASES_DESTINO[i][0]; return 'mundo'; }

function escena(destino) {
  var R = function (x, y, w, h, c, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; };
  var C = function (x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'; };
  var P = function (d, c, mas) { return '<path d="' + d + '" fill="' + c + '" ' + (mas || '') + '/>'; };
  var nube = function (x, y, e) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')">' + P('M0 20a11 11 0 0 1 9-19 15 15 0 0 1 27-2 12 12 0 0 1 17 11 6 6 0 0 1 0 10z', '#fff', 'opacity=".85"') + '</g>'; };
  var ventanas = function (x, y, cols, filas, c) { var s = ''; for (var i = 0; i < cols; i++) for (var j = 0; j < filas; j++) if ((i * 3 + j * 5) % 4) s += R(x + i * 9, y + j * 12, 4, 6, c); return s; };
  var palmera = function (x, y, e) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')">' + P('M-3 0C2-26 1-52 10-76l5 2C8-50 9-24 5 0z', '#8a5a3b') +
      P('M12-75C-4-92-24-88-34-70-20-78-4-78 12-75zM12-75C0-98 8-110-10-114 12-118 20-98 12-75zM12-75C24-98 44-98 56-82 40-86 26-84 12-75zM12-75C34-80 48-68 50-48 40-64 28-72 12-75zM12-75C-8-72-18-60-18-42-10-58 0-68 12-75z', '#12705a') + '</g>';
  };
  var dibujos = {
    playa: function () {
      return R(0, 0, 400, 160, '#a9dfe6') + C(292, 58, 25, '#f6b93b') + nube(196, 26, .8) + R(0, 84, 400, 76, '#1798a8') + P('M0 100q25-7 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0v60H0z', '#0b7f92') +
        P('M236 84l20-32v32zM259 84V46l24 38z', '#fff') + P('M230 87h58l-9 10h-41z', '#d9622b') + P('M150 160c60-32 160-44 250-36v36z', '#f6dca6') + P('M150 160c60-32 160-44 250-36v5c-90-7-180 4-236 31z', '#fff', 'opacity=".7"') + palmera(344, 142, 1);
    },
    ciudad: function () {
      return R(0, 0, 400, 160, '#fbd7a0') + C(250, 70, 32, '#f6a03b') + P('M0 160V104h26V84h30v24h22V72h26v40h26V92h30v30h20V80h24v80z', '#e09a6b') +
        R(196, 74, 32, 86, '#2f6b7e') + ventanas(201, 82, 3, 6, '#fbd98a') + P('M240 160V46h9l5-26 5 26h9v114z', '#114656') + ventanas(245, 54, 2, 8, '#fbd98a') + R(276, 88, 36, 72, '#3d8191') + ventanas(281, 95, 3, 5, '#fbe3ab') +
        P('M318 160V58l30-15v117z', '#1b5565') + ventanas(323, 66, 3, 7, '#fbd98a') + R(354, 96, 46, 64, '#2f6b7e') + ventanas(359, 103, 4, 4, '#fbe3ab');
    },
    europa: function () {
      return R(0, 0, 400, 160, '#cddff6') + nube(180, 30, .9) + nube(330, 18, .7) + P('M0 160v-34c70-18 150-8 220-14s130-10 180 0v48z', '#8fc2a4') +
        P('M284 138c12-34 15-70 17-116h4c2 46 5 82 17 116h-11c-1-10-4-16-8-16s-7 6-8 16z', '#7a5a49') + R(289, 98, 28, 5, '#5f4437') + R(295, 66, 16, 4, '#5f4437') +
        R(346, 98, 48, 42, '#f0d6b0') + P('M348 98a22 24 0 0 1 44 0z', '#d9622b') + R(367, 66, 5, 10, '#d9622b') + R(353, 108, 6, 32, '#c9a77a') + R(367, 108, 6, 32, '#c9a77a') + R(381, 108, 6, 32, '#c9a77a') +
        R(206, 106, 26, 34, '#f5e2c5') + P('M203 106l16-15 16 15z', '#c4573a') + R(236, 114, 26, 26, '#fff1dc') + P('M233 114l16-13 16 13z', '#d9622b') + P('M0 160v-20h400v20z', '#3b8fb0');
    },
    colonial: function () {
      return R(0, 0, 400, 160, '#fbe0b5') + C(214, 52, 22, '#f08a3c') + P('M0 160v-46l60-34 58 30 66-48 70 52 60-30 86 40v36z', '#c98663') + P('M0 160v-26c120-16 260-14 400-6v32z', '#86a35c') +
        R(278, 78, 66, 62, '#f3b04a') + R(268, 54, 22, 86, '#f7c36d') + R(332, 54, 22, 86, '#f7c36d') + P('M266 54a13 16 0 0 1 26 0zM330 54a13 16 0 0 1 26 0z', '#b3402b') + P('M290 78a21 22 0 0 1 42 0z', '#c4573a') +
        P('M302 140v-22a9 9 0 0 1 18 0v22z', '#6b3226') + R(275, 64, 8, 13, '#8a4632', 4) + R(339, 64, 8, 13, '#8a4632', 4) + C(311, 96, 6, '#fff3d6') +
        P('M224 144l-12-20 11 12-3-22 8 21 6-22v22l12-13-11 22z', '#2f7a66') + P('M374 146l-12-20 11 12-3-22 8 21 6-22v22l12-13-11 22z', '#2f7a66');
    },
    montana: function () {
      return R(0, 0, 400, 160, '#cfe6f2') + C(330, 40, 18, '#fbe08a') + nube(170, 26, .8) + P('M130 160l80-104 60 66 52-82 100 120z', '#5d8aa3') + P('M210 56l22 25-12 6-9-9-9 14-14-6zM322 40l25 30-14 4-11-11-9 15-14-4z', '#fff') +
        P('M0 160v-24c120-24 260-14 400-4v28z', '#2f7a66') + [230, 252, 284, 350, 372].map(function (x, i) { return P('M' + x + ' ' + (150 - i % 2 * 4) + 'l11-34 11 34z', '#14533f'); }).join('');
    },
    asia: function () {
      return R(0, 0, 400, 160, '#fde3dc') + C(236, 62, 36, '#d8432f') + P('M150 160l92-84 20-4 22 6 90 82z', '#7892b8') + P('M229 88l13-12 20-4 22 6 14 13-12 5-12-8-12 9-13-9-10 7z', '#fff') + P('M0 160v-18c130-14 280-12 400-2v20z', '#5d8b6a') +
        [[326, 66, 30], [321, 88, 40], [316, 112, 50]].map(function (p) { return R(p[0] + 5, p[1], p[2] - 10, 24, '#fff1dc') + P('M' + (p[0] - 9) + ' ' + p[1] + 'q9-2 14-11h' + (p[2] - 10) + 'q5 9 14 11z', '#a8321f'); }).join('') + R(339, 42, 4, 16, '#a8321f') + R(336, 122, 10, 16, '#7c2718');
    },
    parque: function () {
      var rayos = ''; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, x = Math.round(330 + 42 * Math.cos(a)), y = Math.round(72 + 42 * Math.sin(a)); rayos += '<path d="M330 72L' + x + ' ' + y + '" stroke="#fff" stroke-width="2"/>' + C(x, y, 6, i % 2 ? '#d9622b' : '#f6b93b'); }
      return R(0, 0, 400, 160, '#c4d4f7') + nube(150, 24, .9) + P('M0 160v-20c140-14 270-12 400-2v22z', '#5fae83') + '<path d="M330 72l-24 72M330 72l24 72" stroke="#114656" stroke-width="5"/><circle cx="330" cy="72" r="42" fill="none" stroke="#114656" stroke-width="4"/>' + rayos + C(330, 72, 6, '#114656') +
        R(206, 98, 58, 44, '#fff') + R(200, 82, 15, 60, '#eef3ff') + R(255, 82, 15, 60, '#eef3ff') + R(226, 66, 18, 60, '#fff') + P('M197 82l10-24 11 24zM252 82l10-24 11 24zM222 66l13-32 13 32z', '#2f62b5') + P('M227 142v-14a8 8 0 0 1 16 0v14z', '#8a5a3b');
    },
    mundo: function () {
      return R(0, 0, 400, 160, '#8fd0dc') + C(350, 34, 20, '#fbd873') + nube(180, 104, 1.5) + nube(300, 84, 1.2) + nube(220, 26, .7) + '<path d="M130 134C190 118 226 92 270 70" stroke="#fff" stroke-width="2.500" stroke-dasharray="2 8" stroke-linecap="round" fill="none"/>' +
        '<g transform="translate(294 58) rotate(-24)">' + P('M-34 0c0-5 8-7 18-7h36c10 0 18 3 18 7s-8 7-18 7h-36c-10 0-18-2-18-7z', '#fff') + P('M-4-4L-16-30h9L14-4zM-4 4l-12 26h9L14 4z', '#0b7285') + P('M-30-2l-9-14h7l12 13z', '#d9622b') + '</g>';
    }
  };
  return '<svg class="escena" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">' + dibujos[claseDestino(destino)]() + '</svg>';
}
