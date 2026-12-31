// node --test pruebas/*.test.mjs   (corre sobre dist/Codigo.gs, el mismo archivo que se pega en Google)
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const leer = (r) => readFileSync(new URL(r, import.meta.url), "utf8");
const crearGoogle = new Function(leer("./google-simulado.js") + "; return crearGoogle;")();
const codigo = leer("../dist/Codigo.gs");

function sistema() {
  const g = crearGoogle({ propietario: "gio@example.com", visitante: "gio@example.com", sha256: (t) => [...createHash("sha256").update(t).digest()].map((b) => (b > 127 ? b - 256 : b)) });
  const nombres = ["SpreadsheetApp", "LockService", "PropertiesService", "CacheService", "Session", "Utilities", "HtmlService"];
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
  assert.equal(r.datos.agencia[0].nombre, "AMMA Travel"); assert.equal(s.doGet().titulo, "AMMA Travel");
  assert.equal(Object.keys(r.datos).length, 16);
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

test("una instalación con la versión anterior se actualiza sola, sin perder datos", () => {
  const s = sistema(), { exp } = conViaje(s);
  s.bien("editarAgencia", { nombre: "Sol", telefono: "0331", correo: "" });
  const libro = Object.values(s.g.estado.libros)[0], antes = s.datos();
  // Así quedó la hoja de la versión 5: sin planes, sin plan_id y con la columna de los enlaces.
  libro.deleteSheet(s.hoja("planes")); libro.deleteSheet(s.hoja("plan_servicios"));
  const c = s.hoja("cotizaciones"), k = c.filas[0].indexOf("plan_id"); c.filas.forEach((f) => f.splice(k, 1)); c.columnas--;
  const x = s.hoja("expediente_pasajeros"); x.filas.forEach((f, i) => f.splice(3, 0, i ? "a".repeat(32) : "enlace")); x.columnas++;
  s.g.estado.props.ESQUEMA = "5"; s.g.estado.cache = {};
  const d = s.datos();
  assert.equal(s.g.estado.props.ESQUEMA, "6");
  assert.equal(Object.keys(s.g.estado.libros).length, 1);
  for (const t of Object.keys(antes)) assert.deepEqual(d[t], antes[t], t);
  assert.ok(!JSON.stringify(d).includes("a".repeat(32)), "los enlaces viejos ya no salen de la hoja");
  // Si la dueña no había puesto nombre, pasa a llevar el de la agencia; si ya puso uno, se respeta.
  const nueva = sistema(); nueva.bien("inicio"); nueva.bien("editarAgencia", { nombre: "Mi agencia" }); nueva.g.estado.props.ESQUEMA = "5"; nueva.doGet();
  assert.equal(nueva.datos().agencia[0].nombre, "AMMA Travel"); assert.equal(nueva.doGet().titulo, "AMMA Travel");
  const html = s.doGet({ parameter: { i: "a".repeat(32) } }).html;
  assert.ok(!html.includes("Ana Secreta") && !html.includes("VIAJERO"), "un enlace viejo solo abre la pantalla de entrada");
  s.mal("enlaceViajero", { id: d.expediente_pasajeros[0].id, activo: true }, /desconocida/);
  s.bien("crearPasajero", { cliente_id: d.clientes[0].id, nombre: "Caro" });
  s.bien("ponerPasajeroEnViaje", { expediente_id: exp, pasajero_id: s.datos().pasajeros[2].id, viaja: true });
  assert.equal(s.datos().expediente_pasajeros.length, 3);
  s.bien("crearPlan", PLAN); assert.equal(s.datos().planes.length, 1);
});

const PLAN = { nombre: "Caribe", destinos: "Cancún\nTulum\nBacalar", noches: "4", cobro: "persona", precio: "10,000.55", precio_menor: "5000", personas: "2", no_incluye: "Propinas", notas: "Aparta con 30%" };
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

test("planes: precio fijo exacto al cotizar, y una cotización se guarda como plan", () => {
  const s = sistema(); s.bien("inicio");
  const cliente = s.bien("crearCliente", { nombre: "Ana" }).resultado.id, id = s.bien("crearPlan", PLAN).resultado.id;
  const cotiza = { id, cliente_id: cliente, fecha_inicio: "2027-02-27", adultos: 2, menores: 1 };
  s.mal("cotizarPlan", cotiza, /lo que incluye/);
  for (const x of [["hotel", 1, "3000", "persona"], ["tour", 3, "333.33", "persona"], ["traslado", 5, "700", "grupo"]]) s.bien("crearServicioPlan", { plan_id: id, tipo: x[0], descripcion: x[0], dia: x[1], costo: x[2], por: x[3] });
  s.mal("crearServicioPlan", { plan_id: id, tipo: "tour", descripcion: "X", dia: 6, costo: 1, por: "grupo" }, /5 días/);
  s.mal("editarPlan", { ...PLAN, id, noches: 2 }, /ya no caben/);
  s.mal("crearPlan", { ...PLAN, precio: "" }, /precio/);
  const cot = s.bien("cotizarPlan", cotiza).resultado.id;
  let d = s.datos(); const c = d.cotizaciones[0], l = d.cotizacion_servicios;
  assert.deepEqual([c.destino, c.fecha_fin, c.plan_id, c.notas], ["Cancún, Tulum y Bacalar", "2027-03-03", id, "No incluye:\nPropinas\n\nAparta con 30%"]);
  assert.deepEqual(l.map((x) => [x.fecha, x.costo_unitario]), [["2027-02-27", 9000], ["2027-03-01", 999.99], ["2027-03-03", 700]]);
  assert.equal(Math.round(l.reduce((t, x) => t + x.precio_unitario * 100, 0)), 2500110);
  s.bien("aceptarCotizacion", { id: cot }); assert.equal(s.datos().expedientes[0].total, 25001.1);
  const copia = s.bien("duplicarPlan", { id }).resultado.id;
  assert.equal(s.datos().plan_servicios.filter((x) => x.plan_id === copia).length, 3);
  s.bien("quitarPlan", { id }); d = s.datos();
  assert.deepEqual([d.planes.length, d.plan_servicios.length, d.cotizaciones.length], [1, 3, 1]);
  const g = s.bien("guardarComoPlan", { id: cot }).resultado.id; d = s.datos();
  const p = d.planes.find((x) => x.id === g);
  assert.deepEqual([p.cobro, p.personas, p.precio, p.noches], ["grupo", 3, 25001.1, 4]);
  assert.deepEqual(d.plan_servicios.filter((x) => x.plan_id === g).map((x) => x.dia), [1, 3, 5]);
  s.mal("cotizarPlan", { ...cotiza, id: g, adultos: 4 }, /3 personas/);
  s.bien("cotizarPlan", { ...cotiza, id: g, fecha_inicio: "" });
  assert.equal(s.datos().cotizaciones[1].fecha_fin, null);
});

test("asesor: el servidor no le manda costos, comisiones ni pagos a proveedores, y no puede borrar un costo", () => {
  const s = sistema(), { exp } = conViaje(s); let d = s.datos();
  s.bien("editarGanancia", { id: d.reservas[0].id, precio: 123456, costo: 98765, comision: 4321, comision_fecha: "2027-03-10" });
  s.bien("crearPagoProveedor", { reserva_id: d.reservas[0].id, monto: 7777 });
  const plan = s.bien("crearPlan", PLAN).resultado.id; s.bien("crearServicioPlan", { plan_id: plan, tipo: "hotel", descripcion: "H", dia: 1, costo: 6543, por: "persona" });
  const u = s.bien("crearUsuario", { nombre: "Eva", correo: "eva@example.com" }).resultado;
  s.g.estado.visitante = ""; const e = s.bien("entrar", u); s.token = e.token;
  const limpio = (x) => { const t = JSON.stringify(x); for (const n of ["98765", "4321", "7777", "6543", '"costo', '"comision']) assert.ok(!t.includes(n), "no debe salir " + n); };
  limpio(e); d = s.datos(); limpio(d); assert.equal(d.pagos_proveedor.length, 0);
  const r = d.reservas[0];
  limpio(s.bien("editarReserva", { ...r, localizador: "ABC", costo: 1 }));
  limpio(s.bien("crearReserva", { expediente_id: exp, tipo: "tour", descripcion: "Extra", costo: 55, precio: 100 }));
  const cot = s.bien("cotizarPlan", { id: plan, cliente_id: d.clientes[0].id, adultos: 2, menores: 0 }); limpio(cot);
  const sv = s.datos().cotizacion_servicios.find((x) => x.cotizacion_id === cot.resultado.id);
  limpio(s.bien("editarServicio", { ...sv, descripcion: "Otro", costo_unitario: 1 }));
  s.bien("crearPagoCliente", { expediente_id: exp, monto: 10 });
  s.mal("editarPlan", { ...PLAN, id: plan }, /Solo la dueña/); s.mal("quitarPlan", { id: plan }, /Solo la dueña/);
  s.token = null; s.g.estado.visitante = "gio@example.com"; d = s.datos();
  assert.deepEqual([d.reservas[0].costo, d.reservas[0].localizador, d.reservas[3].costo], [98765, "ABC", 0]);
  assert.equal(d.cotizacion_servicios.find((x) => x.id === sv.id).costo_unitario, 13086);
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
