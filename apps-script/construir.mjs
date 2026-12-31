// Junta src/ en un solo archivo para pegar en script.google.com, y arma la demostración para el navegador.
// Uso: node construir.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const leer = (r) => readFileSync(new URL(r, import.meta.url), "utf8");
// interfaz.html dice dónde va cada parte con marcas como /*[estilos.css]*/
const interfaz = leer("src/interfaz.html").replace(/\/\*\[([\w.]+)\]\*\//g, (_, archivo) => leer("src/" + archivo).trimEnd());
const servidor = ["servidor", "itinerario", "ejemplo"].map((a) => leer(`src/${a}.js`)).join("\n");

const codigo = `// Archivo generado. No lo edites aquí: los cambios se hacen en apps-script/src del repositorio.\n${servidor}
// ===== Pantallas (HTML) =====
var INTERFAZ_ = [
${interfaz.trimEnd().split("\n").map((l) => "  " + JSON.stringify(l)).join(",\n")}
].join('\\n');
`;
new Function(codigo); // falla aquí si hay un error de sintaxis

// La demostración corre el mismo servidor dentro del navegador, sobre un Google simulado en memoria.
const seguro = (s) => s.replace(/<\/script/gi, "<\\/script");
const motor = `<script>
(function () {
${seguro(leer("pruebas/google-simulado.js"))}
${seguro(servidor)}
var INTERFAZ_ = '';
var g = crearGoogle({ propietario: 'duena@example.com', visitante: 'duena@example.com' });
var SpreadsheetApp = g.SpreadsheetApp, LockService = g.LockService, PropertiesService = g.PropertiesService, CacheService = g.CacheService, Session = g.Session, Utilities = g.Utilities, HtmlService = g.HtmlService, ScriptApp = g.ScriptApp;
api({ accion: 'inicio' });
api({ accion: 'editarAgencia', datos: { nombre: 'Viajes Horizonte', telefono: '33 0000 5678', correo: 'hola@example.com' } });
api({ accion: 'editarMiNombre', datos: { nombre: 'Laura Méndez' } });
api({ accion: 'cargarEjemplo' });
window.DEMOSTRACION = true;
window.google = { script: { run: corredor(function (p) { return api(p); }) } };
})();
</script>
`;
const demo = interfaz.replace("<title>Agencia de viajes</title>", `<title>Demo del sistema de agencia</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${Buffer.from(leer("icono/favicon.svg")).toString("base64")}">
<meta name="claude:search" content="Demostración de un sistema para administrar una agencia de viajes: tablero, clientes, cotizaciones con margen, expedientes, reservas, pagos y proveedores. Se puede crear y editar todo con datos de ejemplo; nada se guarda.">`)
  .replace("<script>", () => motor + "<script>")
  .replace('<div id="app">', '<div class="no-imprimir" style="background:#fef3c7;color:#713f12;padding:7px 16px;text-align:center;font-size:13px">Demostración: puedes crear y editar todo. Nada se guarda en Google y se reinicia al actualizar la página.</div>\n<div id="app">');

mkdirSync(new URL("dist/", import.meta.url), { recursive: true });
writeFileSync(new URL("dist/Codigo.gs", import.meta.url), codigo);
writeFileSync(new URL("dist/demo.html", import.meta.url), demo);
console.log(`dist/Codigo.gs ${(codigo.length / 1024).toFixed(0)} KB · dist/demo.html ${(demo.length / 1024).toFixed(0)} KB`);
