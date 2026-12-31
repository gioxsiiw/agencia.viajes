# Sistema de agencia en Google Apps Script

App web de Google Apps Script que guarda todo en una hoja de cálculo privada de Google Sheets.
No hay que instalar nada en la computadora: se pega un archivo en script.google.com y se publica.

## Instalar

Se instala en la cuenta de Google de la dueña de la agencia: la cuenta que publica se queda con la hoja y entra como dueña. La guía completa, con la prueba previa y la lista de revisión, está en `instalacion/index.html`.

1. Copia todo `dist/Codigo.gs`.
2. Abre https://script.google.com/create, borra lo que trae, pega el código y guarda.
3. **Implementar > Nueva implementación > Aplicación web**. Ejecutar como: **Yo**. Acceso: **Cualquier usuario con cuenta de Google** (los clientes no entran: reciben PDF). Autoriza.
4. Abre la dirección `/exec` con la misma cuenta. La primera visita crea la hoja "AMMA Travel - Base de datos", vacía, y pide los datos de la agencia.

Para actualizar: pega el código nuevo en el mismo proyecto y usa **Administrar implementaciones > editar > Nueva versión**. La dirección y los datos se conservan.

## Cómo funciona

- `src/servidor.js`: reglas, validación, acceso y lectura/escritura de hojas. El navegador solo puede llamar `doGet` y `api`; las funciones que terminan en `_` son privadas.
- `src/interfaz.html`: el armazón, la comunicación con el servidor y la navegación. `construir.mjs` le mete dentro las tres piezas siguientes. Carga los datos una vez y cada guardado devuelve solo lo que cambió, para no releer las hojas en cada clic.
- `src/pantallas.js`: cada pantalla y los cálculos que muestran (por atender, revisión del viaje, calendario).
- `src/estilos.css`: colores, letras y acomodo en computadora, celular e impresión.
- `src/controles.js`: listas con búsqueda, calendario, montos y cantidades. El campo original sigue en el formulario, invisible, y guarda el valor.
- `src/itinerario.js`: qué recibe cada viajero en su PDF.
- `src/planes.js`: paquetes con precio fijo. Al cotizarlos, el precio se reparte entre los servicios según su costo y el cliente ve un solo total.
- `src/pdf.js`: arma los PDF (cotización, plan e itinerario) en el navegador, sin librerías ni servicios de fuera.
- `src/viajero.js`: la hoja del viajero, y el editor del itinerario.
- `src/finanzas.js`: panel de la dueña. Utilidad = precio de venta − costo del proveedor + comisión que paga el proveedor. El total del viaje sigue a los precios de sus reservas; una reserva cancelada deja de sumar.
- `src/recordatorios.js`: a quién toca escribirle y el mensaje de cada caso. Abre WhatsApp con el texto; no envía nada por su cuenta. La hoja `recordatorios` guarda lo ya abierto u omitido.
- `src/marca.js`: Configuración > Personalización. Logo y colores de la agencia; de los dos colores elegidos salen todos los demás, corregidos para que se lean. El logo se achica en el navegador y se guarda en la hoja.
- Hojas o columnas nuevas: agrégalas en `TABLAS_` y sube `ESQUEMA_`; las hojas ya creadas las reciben solas.
- `icono/`: el favicon. Google lo pide como dirección pública de una imagen, por eso `FAVICON_` en `servidor.js` apunta al archivo en GitHub; si el repositorio se vuelve privado, hay que ponerlo en otro lugar público.
- `src/escenas.js`: el cartel, el color y la clave de aeropuerto de cada destino. Para sumar un destino, agrega su palabra a `CLASES_DESTINO` y su clave a `CLAVES`.
- `src/ejemplo.js`: datos de ejemplo.
- `construir.mjs`: junta todo en `dist/Codigo.gs` y arma `dist/demo.html`.
- `instalacion/index.html`: guía con botón de copiar (necesita `dist/Codigo.gs` a un lado como `codigo.txt`).

| Tema | Decisión |
|---|---|
| Quién ve la hoja | Solo la cuenta que publicó. La app se ejecuta como esa cuenta, así que nadie más necesita permiso. |
| Entrar | La cuenta que publicó entra sola. También puede ponerse una contraseña en Mi cuenta, para su teléfono. Los demás usan correo y contraseña, porque en cuentas de Gmail Google no le dice a la app quién la visita. |
| Datos reservados | A quien no es la dueña el servidor no le manda costos, comisiones ni pagos a proveedores (`RESERVADO_`), y conserva el costo que ya había si intenta cambiarlo. |
| Contraseñas | Derivadas con sal y una clave secreta, en las propiedades del script, no en la hoja. La sesión dura 6 horas sin uso. |
| Guardados simultáneos | `LockService`: uno a la vez. Si dos personas editan el mismo registro, la segunda recibe un aviso. |
| Roles | Solo la dueña ve Finanzas, cambia precios y comisiones, registra pagos a proveedores, administra usuarios y edita la agencia. |
| Varias agencias | Una instalación por agencia. No hay plataforma compartida. |

## Cambios

```bash
node construir.mjs                      # siempre después de tocar src/
node --test pruebas/*.test.mjs          # corre sobre dist/Codigo.gs
```

Las pruebas usan `pruebas/google-simulado.js`, una imitación de los servicios de Google. No sustituyen una prueba en una cuenta real.
