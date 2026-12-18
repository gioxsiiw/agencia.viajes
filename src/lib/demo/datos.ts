/* Datos de ejemplo para el modo demo. Las fechas se calculan a partir de hoy. */

export type Fila = Record<string, unknown>;
export type Tablas = {
  agencias: Fila[]; perfiles: Fila[]; clientes: Fila[]; pasajeros: Fila[]; proveedores: Fila[];
  cotizaciones: Fila[]; cotizacion_servicios: Fila[]; expedientes: Fila[]; expediente_pasajeros: Fila[];
  reservas: Fila[]; pagos_cliente: Fila[]; pagos_proveedor: Fila[]; folios: Record<string, number>;
};

const AGENCIA = "00000000-0000-4000-8000-000000000001";
export const USUARIO_DEMO = { id: "00000000-0000-4000-8000-0000000000aa", agencia_id: AGENCIA };

const dia = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const z = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
const momento = (n: number) => dia(n) + "T15:00:00.000Z";

export function crearDatosDemo(): Tablas {
  let sec = 0;
  const id = () => `00000000-0000-4000-9000-${String(++sec).padStart(12, "0")}`;
  const t: Tablas = {
    agencias: [{ id: AGENCIA, nombre: "Viajes Horizonte", telefono: "33 1234 5678", correo: "hola@viajeshorizonte.mx", moneda: "MXN", creado_en: momento(-200) }],
    perfiles: [
      { id: USUARIO_DEMO.id, agencia_id: AGENCIA, nombre: "Laura Méndez", rol: "duena", activo: true },
      { id: id(), agencia_id: AGENCIA, nombre: "Diego Ramírez", rol: "asesor", activo: true },
    ],
    clientes: [], pasajeros: [], proveedores: [], cotizaciones: [], cotizacion_servicios: [],
    expedientes: [], expediente_pasajeros: [], reservas: [], pagos_cliente: [], pagos_proveedor: [],
    folios: { COT: 0, EXP: 0 },
  };
  const comun = (creado: number) => ({ agencia_id: AGENCIA, creado_en: momento(creado), actualizado_en: momento(creado) });

  // Proveedores
  const prov: Record<string, string> = {};
  for (const [clave, nombre, tipo, contacto, tel] of [
    ["aero", "Aeroméxico", "aerolinea", "Mesa de grupos", "55 5133 4000"],
    ["volaris", "Volaris", "aerolinea", "Agencias", "55 1102 8000"],
    ["riu", "Hotel Riu Cancún", "hotel", "Karla Ortiz", "998 848 7151"],
    ["bestday", "Operadora Mayorista Sol", "operador", "Jorge Luna", "33 3900 1122"],
    ["transfer", "Traslados Caribe", "transporte", "Pedro Chan", "998 100 2030"],
    ["assist", "Assist Card", "seguro", "Ventas", "800 444 0000"],
    ["europamundo", "Europa Tours", "operador", "Ana Ruiz", "55 5207 8800"],
  ] as const) {
    prov[clave] = id();
    t.proveedores.push({ id: prov[clave], nombre, tipo, contacto, telefono: tel, correo: null, ...comun(-180) });
  }

  // Clientes y pasajeros
  const cli: Record<string, string> = {};
  const clientes: [string, string, string, string, string, string[]][] = [
    ["gomez", "Familia Gómez Torres", "33 1888 2210", "mgomez@gmail.com", "WhatsApp", ["Martín Gómez", "Sofía Torres", "Emilia Gómez"]],
    ["valeria", "Valeria Castro", "33 2456 7788", "valeria.castro@hotmail.com", "Instagram", ["Valeria Castro", "Andrés Peña"]],
    ["rodolfo", "Rodolfo Herrera", "33 3012 4455", "rherrera@empresa.mx", "Recomendación", ["Rodolfo Herrera", "Patricia Ruiz"]],
    ["lupita", "Guadalupe Navarro", "33 1500 9090", null as unknown as string, "Facebook", ["Guadalupe Navarro"]],
    ["club", "Club de Leones Zapopan", "33 3600 1212", "club@leones.org", "En persona", ["Ernesto Vidal"]],
    ["mariana", "Mariana Solís", "33 2299 1100", "mariana.solis@gmail.com", "WhatsApp", ["Mariana Solís", "Iker Solís"]],
    ["javier", "Javier Ochoa", "33 1777 6543", "jochoa@outlook.com", "Teléfono", ["Javier Ochoa"]],
  ];
  const pax: Record<string, string[]> = {};
  clientes.forEach(([clave, nombre, tel, correo, canal, pasajeros], i) => {
    cli[clave] = id();
    t.clientes.push({ id: cli[clave], nombre, telefono: tel, correo, canal_origen: canal, asesor_id: USUARIO_DEMO.id, notas: null, fecha_nacimiento: null, ...comun(-150 + i * 12) });
    pax[clave] = pasajeros.map((p, j) => {
      const pid = id();
      t.pasajeros.push({ id: pid, cliente_id: cli[clave], nombre: p, fecha_nacimiento: null, pasaporte_numero: `G${(31428570 + i * 97 + j).toString()}`, pasaporte_vence: dia(j === 0 && clave === "rodolfo" ? 120 : 900 + i * 30), ...comun(-150 + i * 12) });
      return pid;
    });
  });

  // Cotizaciones con servicios
  type Serv = [string, string, string | null, number, number, number, number]; // tipo, desc, prov, día, cant, costo, precio
  const cotizar = (cliente: string, destino: string, ini: number, fin: number, adultos: number, menores: number, estado: string, creado: number, servicios: Serv[], notas?: string) => {
    const cid = id();
    t.folios.COT++;
    t.cotizaciones.push({
      id: cid, folio: `COT-${String(t.folios.COT).padStart(4, "0")}`, cliente_id: cli[cliente], asesor_id: USUARIO_DEMO.id,
      destino, fecha_inicio: dia(ini), fecha_fin: dia(fin), adultos, menores, estado, version: 1, cotizacion_origen_id: null,
      vigencia: dia(creado + 7), notas: notas ?? "Incluye: vuelo redondo, hospedaje, traslados y seguro de viaje.\nNo incluye: propinas ni gastos personales.", ...comun(creado),
    });
    servicios.forEach(([tipo, descripcion, p, d, cantidad, costo, precio], orden) =>
      t.cotizacion_servicios.push({ id: id(), cotizacion_id: cid, tipo, descripcion, proveedor_id: p ? prov[p] : null, fecha: dia(ini + d), cantidad, costo_unitario: costo, precio_unitario: precio, orden, ...comun(creado) }));
    return cid;
  };

  // Convierte una cotización en expediente (igual que la función de la base de datos)
  const aceptar = (cid: string, creado: number, reservas: [string, string | null, number | null][], pagos: [number, number, string][], pagosProv: [number, number, number][] = [], estado = "confirmado") => {
    const c = t.cotizaciones.find((x) => x.id === cid)!;
    c.estado = "aceptada";
    const servicios = t.cotizacion_servicios.filter((s) => s.cotizacion_id === cid);
    const eid = id();
    t.folios.EXP++;
    t.expedientes.push({
      id: eid, folio: `EXP-${String(t.folios.EXP).padStart(4, "0")}`, cotizacion_id: cid, cliente_id: c.cliente_id, asesor_id: c.asesor_id,
      destino: c.destino, fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin, estado,
      total: servicios.reduce((a, s) => a + Number(s.cantidad) * Number(s.precio_unitario), 0), notas: null, ...comun(creado),
    });
    const rids = servicios.map((s, i) => {
      const rid = id();
      const [est, loc, limite] = reservas[i] ?? ["pendiente", null, null];
      t.reservas.push({
        id: rid, expediente_id: eid, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id, localizador: loc, estado: est,
        costo: Number(s.cantidad) * Number(s.costo_unitario), fecha_servicio: s.fecha, fecha_limite_pago: limite == null ? null : dia(limite), ...comun(creado),
      });
      return rid;
    });
    const cliente = Object.entries(cli).find(([, v]) => v === c.cliente_id)![0];
    pax[cliente].forEach((p) => t.expediente_pasajeros.push({ id: id(), expediente_id: eid, pasajero_id: p, ...comun(creado) }));
    pagos.forEach(([monto, d, metodo]) => t.pagos_cliente.push({ id: id(), expediente_id: eid, monto, fecha: dia(d), metodo, referencia: metodo === "transferencia" ? `SPEI ${4400 + d * -3}` : null, registrado_por: USUARIO_DEMO.id, ...comun(d) }));
    pagosProv.forEach(([i, monto, d]) => t.pagos_proveedor.push({ id: id(), reserva_id: rids[i], monto, fecha: dia(d), metodo: "transferencia", referencia: null, registrado_por: USUARIO_DEMO.id, ...comun(d) }));
  };

  // 1. Familia Gómez a Cancún: sale en 9 días, saldo pendiente
  const c1 = cotizar("gomez", "Cancún, Quintana Roo", 9, 14, 2, 1, "enviada", -40, [
    ["vuelo", "Vuelo redondo GDL–CUN", "volaris", 0, 3, 3900, 4600],
    ["hotel", "Hotel Riu Cancún, 5 noches todo incluido, hab. familiar", "riu", 0, 1, 31500, 37800],
    ["traslado", "Traslado aeropuerto–hotel–aeropuerto", "transfer", 0, 1, 1400, 2100],
    ["seguro", "Seguro de viaje nacional", "assist", 0, 3, 280, 450],
  ]);
  aceptar(c1, -35, [["confirmada", "VQ8K2M", -20], ["confirmada", "RIU-55821", 3], ["confirmada", "TC-1190", 5], ["pendiente", null, 6]],
    [[15000, -35, "transferencia"], [12000, -10, "tarjeta"]], [[0, 11700, -20]]);

  // 2. Valeria a Europa: sale en 45 días
  const c2 = cotizar("valeria", "Europa: Madrid, París y Roma", 45, 60, 2, 0, "enviada", -30, [
    ["vuelo", "Vuelo redondo GDL–MAD / FCO–GDL", "aero", 0, 2, 21500, 24900],
    ["tour", "Circuito Europa Tours 14 días con hoteles y desayunos", "europamundo", 1, 2, 38000, 44500],
    ["seguro", "Seguro de viaje Schengen", "assist", 0, 2, 1500, 2200],
  ]);
  aceptar(c2, -10, [["confirmada", "AM5XQ7", -5], ["pendiente", null, 15], ["pendiente", null, 30]],
    [[30000, -10, "transferencia"], [25000, -3, "transferencia"]], [[0, 43000, -5]]);

  // 3. Rodolfo en Los Cabos: está de viaje ahora
  const c3 = cotizar("rodolfo", "Los Cabos, BCS", -2, 3, 2, 0, "enviada", -60, [
    ["vuelo", "Vuelo redondo GDL–SJD", "aero", 0, 2, 4800, 5600],
    ["hotel", "Hotel frente al mar, 5 noches plan europeo", "bestday", 0, 1, 18500, 22900],
    ["tour", "Paseo en barco al Arco", "bestday", 2, 2, 950, 1400],
  ]);
  aceptar(c3, -55, [["confirmada", "AM2PLS", -30], ["confirmada", "OMS-77812", -10], ["confirmada", "OMS-77813", -10]],
    [[20000, -55, "transferencia"], [19100, -15, "transferencia"]], [[0, 9600, -30], [1, 18500, -10], [2, 1900, -10]], "en_viaje");

  // 4. Club de Leones: grupo a Oaxaca, sale en 22 días, pago a proveedor vencido
  const c4 = cotizar("club", "Oaxaca (grupo Guelaguetza)", 22, 26, 18, 0, "enviada", -50, [
    ["traslado", "Autobús de lujo GDL–OAX redondo", "bestday", 0, 1, 52000, 63000],
    ["hotel", "Hotel en el centro, 4 noches, 9 habitaciones dobles", "bestday", 0, 9, 7600, 9200],
    ["tour", "Tour Monte Albán y Hierve el Agua", "bestday", 1, 18, 650, 900],
    ["seguro", "Seguro de viaje nacional", "assist", 0, 18, 250, 400],
  ], "Precio por grupo de 18 personas. Incluye coordinador.");
  aceptar(c4, -14, [["confirmada", "BUS-3321", -2], ["confirmada", "OMS-80110", 4], ["pendiente", null, 10], ["pendiente", null, 15]],
    [[60000, -14, "transferencia"], [40000, -6, "transferencia"]], [[0, 20000, -8]]);

  // 5. Mariana: viaje terminado el mes pasado
  const c5 = cotizar("mariana", "Puerto Vallarta, Jalisco", -40, -36, 1, 1, "enviada", -80, [
    ["hotel", "Hotel todo incluido 4 noches", "bestday", 0, 1, 14200, 17500],
    ["traslado", "Transporte terrestre redondo", "transfer", 0, 2, 900, 1300],
  ]);
  aceptar(c5, -75, [["confirmada", "OMS-61200", -50], ["confirmada", "TC-0991", -45]],
    [[20100, -60, "efectivo"]], [[0, 14200, -50], [1, 1800, -45]], "terminado");

  // Cotizaciones abiertas
  cotizar("lupita", "Nueva York, EUA", 70, 76, 1, 0, "enviada", -4, [
    ["vuelo", "Vuelo redondo GDL–JFK", "aero", 0, 1, 12800, 14900],
    ["hotel", "Hotel en Midtown, 6 noches", "bestday", 0, 1, 21000, 25500],
    ["seguro", "Seguro de viaje internacional", "assist", 0, 1, 900, 1400],
  ]);
  cotizar("javier", "Huatulco, Oaxaca", 30, 34, 2, 0, "borrador", -1, [
    ["vuelo", "Vuelo redondo GDL–HUX", "volaris", 0, 2, 4200, 4900],
    ["hotel", "Hotel todo incluido 4 noches", "bestday", 0, 1, 16000, 19200],
  ]);
  cotizar("valeria", "Japón: Tokio y Kioto", 200, 214, 2, 0, "rechazada", -90, [
    ["vuelo", "Vuelo redondo GDL–NRT", "aero", 0, 2, 32000, 36500],
    ["tour", "Circuito Japón 12 días", "europamundo", 1, 2, 61000, 70000],
  ]);
  cotizar("mariana", "Disney Orlando, EUA", 120, 127, 1, 1, "borrador", -2, [
    ["vuelo", "Vuelo redondo GDL–MCO", "volaris", 0, 2, 8900, 10300],
    ["hotel", "Hotel Disney 6 noches", "bestday", 0, 1, 34000, 39900],
    ["tour", "Pases a parques 4 días", "bestday", 1, 2, 9800, 11200],
  ]);

  return t;
}
