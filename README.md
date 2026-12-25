# Agencia de Viajes

> **Versión actual: Google Apps Script + Google Sheets, en [`apps-script/`](apps-script/README.md).**
> Lo demás de este repositorio es el prototipo anterior en Next.js y Supabase, que se conserva como referencia.

Sistema web para administrar una agencia de viajes: clientes, cotizaciones, expedientes, reservas, pagos y tablero de la dueña.

- **App:** Next.js 16 + TypeScript + Tailwind CSS
- **Base de datos y acceso:** Supabase (PostgreSQL, Auth y Row Level Security por agencia)
- **Moneda:** pesos mexicanos (MXN)

## Verlo ya (modo demo, sin Supabase)

Necesitas [Node.js 20 o más nuevo](https://nodejs.org).

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Si no hay archivo `.env.local`, la app arranca en **modo demostración**:
entra directo como la dueña de "Viajes Horizonte" con clientes, cotizaciones, expedientes y pagos de ejemplo.
Puedes crear y editar todo; los datos viven en memoria y se reinician al apagar el servidor.

## Con base de datos real (Supabase)

```bash
cp .env.example .env.local   # y pon la URL y la llave publicable de Supabase
npm run dev
```

Crea la cuenta de la agencia en **Crear cuenta** y listo.

## Base de datos

El esquema está en `supabase/migrations/0001_esquema.sql`. Se aplica una vez en el proyecto de Supabase
(SQL Editor > pegar y ejecutar). Crea las 12 tablas, las reglas de acceso por agencia, los folios
(COT-0001, EXP-0001) y las funciones para aceptar y duplicar cotizaciones.

- Quien crea la cuenta queda como **dueña** de una agencia nueva.
- Todos los registros llevan `agencia_id`; un usuario solo ve los datos de su agencia.
- Los saldos, márgenes y utilidades se calculan en las vistas `v_cotizaciones`, `v_expedientes` y `v_reservas`.

## Flujo de una venta

1. **Clientes:** se registra al cliente y sus pasajeros (con pasaporte y vencimiento).
2. **Cotizaciones:** se arma con renglones de servicio (costo y precio); el margen se calcula solo. Se puede duplicar como nueva versión e imprimir para el cliente.
3. **Cliente aceptó:** crea el expediente con una reserva por cada servicio.
4. **Expediente:** se confirma cada reserva (proveedor, localizador, fecha límite de pago) y se registran pagos del cliente y a proveedores.
5. **Tablero:** ventas del mes, cotizaciones abiertas, cobros pendientes, salidas próximas y pagos a proveedores que vencen.
