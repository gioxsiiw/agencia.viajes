// node --test pruebas/*.test.mjs   (corre sobre dist/Codigo.gs, el mismo archivo que se pega en Google)
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const leer = (r) => readFileSync(new URL(r, import.meta.url), "utf8");
const crearGoogle = new Function(leer("./google-simulado.js") + "; return crearGoogle;")();
const codigo = leer("../dist/Codigo.gs");

function sistema() {
  const g = crearGoogle({ propietario: "gio@example.com", visitante: "gio@example.com", direccion: "https://script.google.com/macros/s/X/exec", sha256: (t) => [...createHash("sha256").update(t).digest()].map((b) => (b > 127 ? b - 256 : b)) });
  const nombres = ["SpreadsheetApp", "LockService", "PropertiesService", "CacheService", "Session", "Utilities", "HtmlService", "ScriptApp"];
  const { api, doGet } = new Function(...nombres, "console", codigo + "; return { api, doGet };")(...nombres.map((n) => g[n]), { error() {} });
  const s = {
    g, doGet, token: null, api: (accion, datos) => JSON.parse(api({ token: s.token, accion, datos })),
    bien(accion, datos) { const r = s.api(accion, datos); assert.equal(r.ok, true, `${accion}: ${r.error}`); return r; },
    mal(accion, datos, patron) { const r = s.api(accion, datos); assert.equal(r.ok, false, `${accion} debió fallar`); assert.match(r.error, patron); return r; },
    datos: () => s.bien("inicio").datos,
    hoja: (t) => Object.values(g.estado.libros)[0].getSheetByName(t),
  };
  return s;
}
const VIAJE = { destino: "Cancún", fecha_inicio: "2027-03-01", fecha_fin: "2027-03-06", adultos: "2", menores: "0" };
function conCotizacion(s) {
  const cliente = s.bien("crearCliente", { nombre: "Ana", telefono: "+52 33 1111 2222" }).resultado.id;
  const cot = s.bien("crearCotizacion", { ...VIAJE, cliente_id: cliente }).resultado.id;
  s.bien("crearServicio", { cotizacion_id: cot, tipo: "vuelo", descripcion: "Vuelo", cantidad: "3", costo_unitario: "1000.10", precio_unitario: "1,200.35" });
  return { cliente, cot };
}

test("solo doGet y api quedan expuestas al navegador", () => {
  const publicas = [...codigo.matchAll(/^function (\w+)/gm)].map((m) => m[1]).filter((n) => !n.endsWith("_"));
  assert.deepEqual(publicas, ["doGet", "api"]);
});

test("la primera visita de la cuenta dueña crea una sola hoja; un extraño no puede", () => {
  const s = sistema();
  s.g.estado.visitante = "";
  assert.equal(s.mal("inicio", {}, /cuenta de Google que lo publicó/).codigo, "sin_instalar");
  s.g.estado.visitante = "gio@example.com";
  const r = s.bien("inicio");
  s.bien("inicio");
  assert.equal(Object.keys(s.g.estado.libros).length, 1);
  assert.equal(r.datos.perfiles[0].rol, "duena");
  assert.equal(Object.keys(r.datos).length, 14);
  assert.match(s.doGet().html, /<!DOCTYPE html>[\s\S]*<\/html>/);
});

test("flujo completo: cliente, cotización, expediente, reservas y pagos", () => {
  const s = sistema(); s.bien("inicio");
  const { cot } = conCotizacion(s);
  const exp = s.bien("aceptarCotizacion", { id: cot }).resultado.id;
  assert.equal(s.bien("aceptarCotizacion", { id: cot }).resultado.id, exp, "aceptar dos veces no duplica");
  let d = s.datos();
  assert.equal(d.expedientes.length, 1);
  assert.equal(d.expedientes[0].folio, "EXP-0001");
  assert.equal(d.expedientes[0].total, 3601.05);
  assert.equal(d.reservas[0].costo, 3000.3);
  assert.equal(d.expediente_pasajeros.length, 1);
  assert.equal(d.cotizaciones[0].estado, "aceptada");
  s.bien("crearPagoCliente", { expediente_id: exp, monto: "1000", fecha: "2027-01-05", metodo: "efectivo" });
  s.bien("crearPagoProveedor", { reserva_id: d.reservas[0].id, monto: "500", metodo: "transferencia" });
  d = s.datos();
  assert.equal(d.pagos_cliente[0].monto, 1000);
  assert.equal(d.pagos_cliente[0].fecha, "2027-01-05");
  s.bien("quitarPagoCliente", { id: d.pagos_cliente[0].id });
  assert.equal(s.datos().pagos_cliente.length, 0);
});

test("una cotización aceptada ya no se modifica, pero se puede duplicar", () => {
  const s = sistema(); s.bien("inicio");
  const { cot } = conCotizacion(s);
  const servicio = s.datos().cotizacion_servicios[0];
  s.bien("aceptarCotizacion", { id: cot });
  s.mal("editarServicio", { ...servicio, precio_unitario: 1 }, /ya está aceptada/);
  s.mal("quitarServicio", { id: servicio.id }, /ya está aceptada/);
  s.mal("estadoCotizacion", { id: cot, estado: "borrador" }, /no puede pasar/);
  const v2 = s.bien("duplicarCotizacion", { id: cot }).resultado.id;
  const v3 = s.bien("duplicarCotizacion", { id: v2 }).resultado.id;
  const d = s.datos(), q = d.cotizaciones.find((c) => c.id === v3);
  assert.deepEqual([q.version, q.folio, q.estado], [3, "COT-0003", "borrador"]);
  assert.equal(d.cotizacion_servicios.length, 3);
});

test("rechaza datos inválidos y no acepta cotizaciones vacías", () => {
  const s = sistema(); s.bien("inicio");
  s.mal("crearCliente", { nombre: "  " }, /Falta el nombre/);
  s.mal("crearCliente", { nombre: "A", correo: "no-es-correo" }, /correo/);
  s.mal("crearCliente", { nombre: "A", fecha_nacimiento: "2027-02-31" }, /fecha/);
  const cliente = s.bien("crearCliente", { nombre: "A" }).resultado.id;
  s.mal("crearCotizacion", { ...VIAJE, cliente_id: cliente, fecha_fin: "2027-02-01" }, /regreso/);
  s.mal("crearCotizacion", { ...VIAJE, cliente_id: "otro" }, /cliente/);
  const cot = s.bien("crearCotizacion", { ...VIAJE, cliente_id: cliente }).resultado.id;
  s.mal("aceptarCotizacion", { id: cot }, /al menos un servicio/);
  s.mal("toString", {}, /desconocida/);
});

test("los textos vuelven igual: teléfonos, ceros y fórmulas", () => {
  const s = sistema(); s.bien("inicio");
  for (const nombre of ['=IMPORTXML("http://x")', "+52", "-5", "@algo", "007", "2027-01-01"]) {
    const id = s.bien("crearCliente", { nombre, notas: "línea 1\nlínea 2" }).resultado.id;
    const c = s.datos().clientes.find((x) => x.id === id);
    assert.equal(c.nombre, nombre);
    assert.equal(c.notas, "línea 1\nlínea 2");
  }
});

test("tolera ediciones a mano en la hoja: columnas movidas, fechas convertidas y filas vacías", () => {
  const s = sistema(); s.bien("inicio");
  s.bien("crearCliente", { nombre: "Ana", fecha_nacimiento: "1990-05-20" });
  const h = s.hoja("clientes");
  h.filas.forEach((f) => f.unshift(f.pop()));
  h.formatos = {};
  h.filas[1][h.filas[0].indexOf("fecha_nacimiento")] = new Date("1990-05-20T06:00:00Z");
  h.filas[1][h.filas[0].indexOf("telefono")] = 3311112222;
  h.filas.push(h.filas[0].map(() => ""));
  const c = s.datos().clientes[0];
  assert.deepEqual([c.nombre, c.fecha_nacimiento, c.telefono], ["Ana", "1990-05-20", "3311112222"]);
  s.bien("editarCliente", { ...c, v: c.actualizado_en, nombre: "Ana María" });
  assert.equal(s.datos().clientes[0].nombre, "Ana María");
});

test("dos personas editando lo mismo: la segunda recibe aviso y no encima el cambio", () => {
  const s = sistema(); s.bien("inicio");
  s.bien("crearCliente", { nombre: "Ana" });
  const c = s.datos().clientes[0];
  s.bien("editarCliente", { ...c, v: c.actualizado_en, nombre: "Ana 1" });
  assert.equal(s.mal("editarCliente", { ...c, v: c.actualizado_en, nombre: "Ana 2" }, /Otra persona/).codigo, "conflicto");
  assert.equal(s.datos().clientes[0].nombre, "Ana 1");
  s.g.estado.candado = true;
  assert.equal(s.mal("crearCliente", { nombre: "B" }, /otro guardado/).codigo, "ocupado");
});

test("asesor: entra con contraseña y no puede hacer lo que es de la dueña", () => {
  const s = sistema(); s.bien("inicio");
  const { cot } = conCotizacion(s);
  s.bien("aceptarCotizacion", { id: cot });
  const alta = s.bien("crearUsuario", { nombre: "Diego", correo: "Diego@example.com", rol: "asesor" }).resultado;
  assert.ok(!JSON.stringify(s.hoja("perfiles").filas).includes(alta.clave));
  s.g.estado.visitante = "";
  s.mal("inicio", {}, /correo y contraseña/);
  s.mal("crearCliente", { nombre: "X" }, /correo y contraseña/);
  s.mal("entrar", { correo: "diego@example.com", clave: "otra" }, /incorrectos/);
  const r = s.bien("entrar", { correo: "diego@example.com", clave: alta.clave });
  assert.equal(r.hoja, undefined);
  assert.ok(!/CLAVE_|SECRETO/.test(JSON.stringify(r)));
  s.token = r.token;
  s.bien("crearCliente", { nombre: "Cliente de Diego" });
  const reserva = r.datos.reservas[0].id;
  s.mal("crearPagoProveedor", { reserva_id: reserva, monto: 5 }, /Solo la dueña/);
  for (const a of ["quitarPagoProveedor", "editarGanancia", "editarAgencia", "crearUsuario", "editarUsuario", "claveNueva", "cargarEjemplo", "borrarEjemplo"]) s.mal(a, {}, /Solo la dueña/);
  assert.equal(s.bien("cambiarMiClave", { clave: "nueva-clave-1", repetir: "nueva-clave-1" }).resultado.volver_a_entrar, true);
  s.mal("inicio", {}, /correo y contraseña/);
  s.token = s.bien("entrar", { correo: "diego@example.com", clave: "nueva-clave-1" }).token;
  // La dueña le quita el acceso: su sesión abierta deja de servir.
  const tokenDiego = s.token; s.token = null; s.g.estado.visitante = "gio@example.com";
  const yo = s.bien("inicio").perfil_id, diego = s.datos().perfiles.find((p) => p.nombre === "Diego").id;
  s.mal("editarUsuario", { id: yo, rol: "asesor", activo: true }, /siempre es dueña/);
  s.bien("editarUsuario", { id: diego, rol: "asesor", activo: false });
  s.g.estado.visitante = ""; s.token = tokenDiego;
  s.mal("inicio", {}, /correo y contraseña/);
});

test("cinco contraseñas malas bloquean el correo", () => {
  const s = sistema(); s.bien("inicio");
  const { clave } = s.bien("crearUsuario", { nombre: "D", correo: "d@example.com", rol: "asesor" }).resultado;
  for (let i = 0; i < 5; i++) s.mal("entrar", { correo: "d@example.com", clave: "x" }, /incorrectos/);
  s.mal("entrar", { correo: "d@example.com", clave }, /Demasiados intentos/);
});

test("datos de ejemplo: se cargan una vez y al quitarlos se conserva lo propio", () => {
  const s = sistema(); s.bien("inicio");
  s.bien("cargarEjemplo");
  s.mal("cargarEjemplo", {}, /vacío/);
  let d = s.datos();
  assert.equal(d.expedientes.length, 9);
  for (const e of d.expedientes) {
    const pagado = d.pagos_cliente.filter((p) => p.expediente_id === e.id).reduce((a, p) => a + p.monto, 0);
    assert.ok(pagado <= e.total, `${e.folio} pagado de más`);
  }
  const prov = d.proveedores[0].id;
  const { cot } = conCotizacion(s);
  s.bien("crearServicio", { cotizacion_id: cot, tipo: "hotel", descripcion: "Hotel", proveedor_id: prov, cantidad: 1, costo_unitario: 1, precio_unitario: 2 });
  s.mal("borrarEjemplo", { confirmacion: "si" }, /BORRAR/);
  s.bien("borrarEjemplo", { confirmacion: "borrar" });
  d = s.datos();
  assert.deepEqual(d.clientes.map((c) => c.nombre), ["Ana"]);
  assert.deepEqual([d.cotizaciones.length, d.cotizacion_servicios.length, d.expedientes.length, d.reservas.length, d.pagos_cliente.length, d.pagos_proveedor.length, d.expediente_pasajeros.length], [1, 2, 0, 0, 0, 0, 0]);
  assert.deepEqual(d.proveedores.map((p) => p.id), [prov], "se queda el proveedor que ya usa una cotización propia");
});

test("más filas de las que trae una hoja nueva", () => {
  const s = sistema(); s.bien("inicio");
  s.hoja("clientes").max = 3; s.hoja("pasajeros").max = 3;
  for (let i = 0; i < 8; i++) s.bien("crearCliente", { nombre: "C" + i });
  assert.equal(s.datos().clientes.length, 8);
  s.hoja("pasajeros").max = 9;
  s.datos().pasajeros.forEach((p) => s.bien("quitarPasajero", { id: p.id }));
  assert.equal(s.datos().pasajeros.length, 0);
});

const PIXEL = "data:image/png;base64,iVBORw0KGgo=";
test("personalización: se guarda, llega a la página de entrada y solo la dueña la cambia", () => {
  const s = sistema();
  assert.ok(s.doGet().html.includes("var MARCA = null;"), "sin instalar abre con el diseño original");
  s.bien("inicio");
  s.bien("editarAgencia", { nombre: "Sol </script> $& Luna", telefono: "33", correo: "" });
  s.bien("editarMarca", { logo: PIXEL, logo_solo: "si", color: "#0B5FA5", acento: "#ffc94d" });
  const a = s.datos().agencia[0];
  assert.deepEqual([a.logo, a.logo_solo, a.color, a.telefono], [PIXEL, "si", "#0b5fa5", "33"]);
  const pagina = s.doGet();
  assert.equal(pagina.titulo, "Sol </script> $& Luna");
  const m = /var MARCA = (.*);\n/.exec(pagina.html)[1];
  assert.ok(!m.includes("<"));
  assert.deepEqual(JSON.parse(m), { nombre: "Sol </script> $& Luna", logo: PIXEL, logo_solo: "si", color: "#0b5fa5", acento: "#ffc94d" });
  s.bien("editarMarca", { logo: "", logo_solo: "si", color: "", acento: "" });
  assert.equal(s.datos().agencia[0].logo_solo, null);
  assert.ok(!s.doGet().html.includes(PIXEL), "la página no se queda con el logo anterior");
  s.mal("editarMarca", { logo: "data:image/svg+xml;base64,AAAA" }, /logo/);
  s.mal("editarMarca", { logo: "data:image/png;base64," + "A".repeat(49000) }, /logo/);
  s.mal("editarMarca", { color: "red;}" }, /color/);
  const u = s.bien("crearUsuario", { nombre: "Eva", correo: "eva@example.com" }).resultado;
  s.g.estado.visitante = "";
  s.token = s.bien("entrar", u).token;
  s.mal("editarMarca", { color: "#000000" }, /Solo la dueña/);
});

test("una hoja creada con la versión anterior recibe las columnas nuevas sin perder datos", () => {
  const s = sistema();
  s.bien("inicio");
  s.bien("editarAgencia", { nombre: "Sol", telefono: "0331", correo: "" });
  const h = s.hoja("agencia"), viejas = ["id", "nombre", "telefono", "correo", "creado_en", "actualizado_en"];
  h.filas = h.filas.map((f) => viejas.map((c) => f[h.filas[0].indexOf(c)]));
  h.columnas = 6;
  const libro = Object.values(s.g.estado.libros)[0];
  libro.deleteSheet(s.hoja("itinerario"));
  s.hoja("expediente_pasajeros").filas[0].splice(3, 1);
  delete s.g.estado.props.ESQUEMA;
  s.g.estado.cache = {};
  assert.equal(s.doGet().titulo, "Agencia de viajes");
  const a = s.datos().agencia[0];
  assert.deepEqual([a.nombre, a.telefono, a.logo], ["Sol", "0331", null]);
  s.bien("editarMarca", { color: "#1f6b3a" });
  assert.equal(s.datos().agencia[0].color, "#1f6b3a");
  assert.ok(s.hoja("itinerario"), "la hoja nueva se crea sola");
  assert.ok(s.hoja("expediente_pasajeros").filas[0].includes("enlace"));
});

const abrir = (s, i) => {
  const antes = s.g.estado.visitante; s.g.estado.visitante = "";
  const html = s.doGet({ parameter: { i } }).html; s.g.estado.visitante = antes;
  return { html, d: JSON.parse(/var VIAJERO = (.*);\n/.exec(html)[1]) };
};
function conViaje(s) {
  s.bien("inicio");
  const cliente = s.bien("crearCliente", { nombre: "Ana Secreta" }).resultado.id;
  s.bien("crearPasajero", { cliente_id: cliente, nombre: "Beto Privado", pasaporte_numero: "PASAPORTE-B", fecha_nacimiento: "1990-01-02" });
  const prov = s.bien("crearProveedor", { nombre: "Nube", tipo: "aerolinea", contacto: "CONTACTO-INTERNO" }).resultado.id;
  const cot = s.bien("crearCotizacion", { ...VIAJE, cliente_id: cliente, notas: "NOTA-INTERNA" }).resultado.id;
  for (const [tipo, descripcion] of [["vuelo", "Vuelo redondo GDL–CUN"], ["hotel", "Hotel Sol, 4 noches"], ["seguro", "Seguro"]])
    s.bien("crearServicio", { cotizacion_id: cot, tipo, descripcion, proveedor_id: prov, fecha: "2027-03-01", cantidad: 1, costo_unitario: 98765, precio_unitario: 123456 });
  const exp = s.bien("aceptarCotizacion", { id: cot }).resultado.id;
  s.bien("armarItinerario", { expediente_id: exp });
  return { exp, cliente };
}

test("itinerario: se arma de las reservas, con ida y regreso, sin repetir", () => {
  const s = sistema(), { exp } = conViaje(s), l = s.datos().itinerario;
  assert.deepEqual(l.map((p) => [p.tipo, p.titulo, p.fecha, p.desde, p.hasta]), [
    ["vuelo", "Nube", "2027-03-01", "GDL", "CUN"], ["vuelo", "Nube", "2027-03-06", "CUN", "GDL"],
    ["hotel", "Hotel Sol, 4 noches", "2027-03-01", null, null], ["seguro", "Seguro", "2027-03-01", null, null]]);
  assert.equal(l[2].fecha_fin, "2027-03-05");
  s.mal("armarItinerario", { expediente_id: exp }, /ya están/);
  s.mal("crearParte", { expediente_id: exp, tipo: "tour", titulo: "X", hora: "25:00" }, /hora/);
  s.mal("crearParte", { expediente_id: exp, tipo: "hotel", titulo: "X", fecha: "2027-03-05", fecha_fin: "2027-03-01" }, /final/);
  s.mal("crearParte", { expediente_id: exp, tipo: "tour", titulo: "X", pasajero_id: "otro" }, /no viaja/);
  s.bien("editarParte", { ...l[0], hora: "07:15", v: l[0].actualizado_en });
  assert.equal(s.datos().itinerario[0].hora, "07:15");
});

test("enlace del viajero: abre sin sesión, muestra solo lo suyo y se puede apagar", () => {
  const s = sistema(), { exp } = conViaje(s);
  let d = s.datos();
  assert.equal(s.bien("inicio").direccion, "https://script.google.com/macros/s/X/exec");
  const [ana, beto] = ["Ana Secreta", "Beto Privado"].map((n) => d.expediente_pasajeros.find((x) => x.pasajero_id === d.pasajeros.find((p) => p.nombre === n).id));
  s.bien("crearParte", { expediente_id: exp, tipo: "tour", titulo: "SORPRESA-DE-BETO", pasajero_id: beto.pasajero_id });
  s.bien("editarReserva", { ...d.reservas[0], localizador: "ABC123" });
  s.bien("editarAvisosViaje", { id: exp, documentos: "Pasaporte", recomendaciones: "</script><b>x" });
  s.bien("enlaceViajero", { id: ana.id, activo: true }); s.bien("enlaceViajero", { id: beto.id, activo: true });
  const liga = (id) => s.datos().expediente_pasajeros.find((x) => x.id === id).enlace;
  const a = abrir(s, liga(ana.id)), b = abrir(s, liga(beto.id));
  assert.match(liga(ana.id), /^[0-9a-f]{32}$/);
  assert.equal(a.d.viajero, "Ana Secreta");
  assert.equal(a.d.partes[0].localizador, "ABC123");
  assert.equal(b.d.partes.length, a.d.partes.length + 1);
  for (const x of ["Beto", "PASAPORTE-B", "SORPRESA", "NOTA-INTERNA", "CONTACTO-INTERNO", "98765", "123456", "gio@", exp, ana.id]) assert.ok(!JSON.stringify({ ...a.d, agencia: null }).includes(x), "no debe salir " + x);
  assert.ok(!b.html.includes("Ana Secreta"));
  assert.deepEqual(Object.keys(a.d).sort(), ["agencia", "destino", "documentos", "fecha_fin", "fecha_inicio", "folio", "partes", "recomendaciones", "viajero"]);
  // Tener un enlace no da entrada al sistema.
  s.token = liga(ana.id);
  s.g.estado.visitante = "";
  s.mal("inicio", {}, /correo y contraseña/); s.mal("enlaceViajero", { id: ana.id, activo: true }, /correo y contraseña/);
  s.token = null; s.g.estado.visitante = "gio@example.com";
  // Cancelar una reserva la saca del itinerario.
  s.bien("editarReserva", { ...d.reservas[1], estado: "cancelada" });
  assert.ok(!abrir(s, liga(ana.id)).d.partes.some((p) => p.tipo === "hotel"));
  const vieja = liga(ana.id);
  s.bien("enlaceViajero", { id: ana.id, activo: true });
  assert.equal(abrir(s, vieja).d.cerrado, true, "el enlace anterior muere");
  const actual = liga(ana.id);
  s.bien("enlaceViajero", { id: ana.id, activo: false });
  for (const i of [actual, "", "null", "x".repeat(32), "0".repeat(32), "__proto__"]) { const r = abrir(s, i || "0"); assert.deepEqual([r.d.cerrado, r.d.viajero], [true, undefined]); }
  s.bien("editarExpediente", { id: exp, estado: "cancelado" });
  assert.equal(abrir(s, liga(beto.id)).d.cerrado, true);
});

test("el enlace deja de abrir 30 días después del regreso", () => {
  const s = sistema(), { exp } = conViaje(s), x = s.datos().expediente_pasajeros[0];
  s.bien("enlaceViajero", { id: x.id, activo: true });
  const i = s.datos().expediente_pasajeros[0].enlace, h = s.hoja("expedientes"), col = h.filas[0].indexOf("fecha_fin");
  const hace = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  h.filas[1][col] = hace(28); assert.ok(abrir(s, i).d.viajero);
  h.filas[1][col] = hace(32); assert.equal(abrir(s, i).d.cerrado, true);
});

test("finanzas: precio, costo y comisión por reserva; el total del viaje los sigue", () => {
  const s = sistema(), { exp } = conViaje(s);
  const d = s.datos(), total = () => s.datos().expedientes[0].total, res = (i) => s.datos().reservas[i];
  assert.deepEqual([d.reservas[0].precio, d.reservas[0].costo, d.reservas[0].comision, total()], [123456, 98765, 0, 370368]);
  s.bien("editarGanancia", { id: res(0).id, v: res(0).actualizado_en, precio: "100,000.50", costo: "90000", comision: "1500", comision_fecha: "2027-03-10" });
  assert.deepEqual([res(0).precio, res(0).comision, res(0).comision_fecha, total()], [100000.5, 1500, "2027-03-10", 346912.5]);
  s.mal("editarGanancia", { id: res(0).id, precio: 1, costo: 1, comision: 0, comision_fecha: "2027-03-10" }, /comisión/);
  s.mal("editarGanancia", { id: res(0).id, precio: -1, costo: 1, comision: 0 }, /precio/);
  s.bien("editarReserva", { ...res(1), estado: "cancelada" }); assert.equal(total(), 223456.5);
  s.bien("editarReserva", { ...res(1), estado: "cancelada" }); assert.equal(total(), 223456.5, "cancelar dos veces no descuenta dos");
  s.bien("editarReserva", { ...res(1), estado: "confirmada" }); assert.equal(total(), 346912.5);
  s.bien("crearReserva", { expediente_id: exp, tipo: "tour", descripcion: "Extra", costo: 10, precio: "25" }); assert.equal(total(), 346937.5);
  s.bien("crearReserva", { expediente_id: exp, tipo: "tour", descripcion: "Sin precio", costo: 10 }); assert.equal(total(), 346937.5);
});

test("recordatorios: se anotan, se regresan y no aceptan datos raros", () => {
  const s = sistema(), { exp, cliente } = conViaje(s), clave = "cobro:" + exp;
  s.bien("anotarRecordatorio", { clave, tipo: "cobro", cliente_id: cliente, estado: "enviado" });
  const l = s.datos().recordatorios;
  assert.deepEqual([l.length, l[0].clave, l[0].estado], [1, clave, "enviado"]);
  s.mal("anotarRecordatorio", { clave: "otra", tipo: "cobro", cliente_id: cliente, estado: "enviado" }, /no válido/);
  s.mal("anotarRecordatorio", { clave, tipo: "x", cliente_id: cliente, estado: "enviado" }, /tipo/);
  s.mal("anotarRecordatorio", { clave, tipo: "cobro", cliente_id: "nadie", estado: "enviado" }, /cliente/);
  s.bien("quitarRecordatorio", { id: l[0].id });
  assert.equal(s.datos().recordatorios.length, 0);
});

test("la dueña también entra con su correo y contraseña donde Google no la reconoce, como en su teléfono", () => {
  const s = sistema(); s.bien("inicio");
  s.mal("entrar", { correo: "gio@example.com", clave: "" }, /incorrectos/);
  assert.equal(s.bien("cambiarMiClave", { clave: "mi-clave-larga", repetir: "mi-clave-larga" }).resultado.volver_a_entrar, false);
  s.g.estado.visitante = "";
  s.mal("inicio", {}, /correo y contraseña/);
  const r = s.bien("entrar", { correo: "Gio@example.com", clave: "mi-clave-larga" });
  s.token = r.token;
  assert.equal(r.datos.perfiles.find((p) => p.id === r.perfil_id).rol, "duena");
  s.bien("editarAgencia", { nombre: "Desde el teléfono" });
});
