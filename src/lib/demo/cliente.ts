/**
 * Modo demo: imita el subconjunto del cliente de Supabase que usa la app,
 * guardando todo en memoria del servidor con datos de ejemplo.
 * Se activa con NEXT_PUBLIC_DEMO=1 (o si no hay URL de Supabase).
 * Los datos se reinician al reiniciar el servidor.
 */
import { crearDatosDemo, USUARIO_DEMO, type Fila, type Tablas } from "./datos";

export const modoDemo = () =>
  process.env.NEXT_PUBLIC_DEMO === "1" || !process.env.NEXT_PUBLIC_SUPABASE_URL;

const g = globalThis as unknown as { __datosDemo?: Tablas };
function db(): Tablas {
  if (!g.__datosDemo) g.__datosDemo = crearDatosDemo();
  return g.__datosDemo;
}

const uuid = () => crypto.randomUUID();
const ahora = () => new Date().toISOString();
const hoy = () => ahora().slice(0, 10);
const num = (x: unknown) => Number(x ?? 0);
const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------- relaciones (muchos a uno) para selects anidados ----------
const LLAVE: Record<string, string> = {
  agencias: "agencia_id", clientes: "cliente_id", expedientes: "expediente_id", reservas: "reserva_id",
  proveedores: "proveedor_id", pasajeros: "pasajero_id", cotizaciones: "cotizacion_id",
};

// ---------- vistas calculadas ----------
function vista(nombre: string): Fila[] {
  const d = db();
  const cliente = (id: string) => d.clientes.find((c) => c.id === id);
  if (nombre === "v_cotizaciones") {
    return d.cotizaciones.map((c) => {
      const s = d.cotizacion_servicios.filter((x) => x.cotizacion_id === c.id);
      const costo = s.reduce((a, x) => a + num(x.cantidad) * num(x.costo_unitario), 0);
      const precio = s.reduce((a, x) => a + num(x.cantidad) * num(x.precio_unitario), 0);
      return {
        ...c, cliente_nombre: cliente(c.cliente_id as string)?.nombre,
        costo_total: r2(costo), precio_total: r2(precio), margen: r2(precio - costo),
        margen_pct: precio > 0 ? Math.round(((precio - costo) / precio) * 1000) / 10 : null,
      };
    });
  }
  if (nombre === "v_expedientes") {
    return d.expedientes.map((e) => {
      const pagado = d.pagos_cliente.filter((p) => p.expediente_id === e.id).reduce((a, p) => a + num(p.monto), 0);
      const res = d.reservas.filter((r) => r.expediente_id === e.id);
      const costo = res.filter((r) => r.estado !== "cancelada").reduce((a, r) => a + num(r.costo), 0);
      const ids = new Set(res.map((r) => r.id));
      const pagProv = d.pagos_proveedor.filter((p) => ids.has(p.reserva_id as string)).reduce((a, p) => a + num(p.monto), 0);
      return {
        ...e, cliente_nombre: cliente(e.cliente_id as string)?.nombre,
        pagado: r2(pagado), saldo: r2(num(e.total) - pagado), costo_proveedores: r2(costo),
        pagado_proveedores: r2(pagProv), utilidad: r2(num(e.total) - costo),
      };
    });
  }
  if (nombre === "v_reservas") {
    return d.reservas.map((r) => {
      const e = d.expedientes.find((x) => x.id === r.expediente_id);
      const pagado = d.pagos_proveedor.filter((p) => p.reserva_id === r.id).reduce((a, p) => a + num(p.monto), 0);
      return {
        ...r, expediente_folio: e?.folio, destino: e?.destino,
        proveedor_nombre: d.proveedores.find((p) => p.id === r.proveedor_id)?.nombre ?? null,
        pagado: r2(pagado), saldo: r2(num(r.costo) - pagado),
      };
    });
  }
  return (d as unknown as Record<string, Fila[]>)[nombre] ?? [];
}

// ---------- parser del select ----------
type Campo = { nombre: string; inner?: boolean; hijos?: Campo[] };
function parsearSelect(s: string): Campo[] {
  const out: Campo[] = [];
  let i = 0;
  const leer = (): Campo[] => {
    const lista: Campo[] = [];
    let tok = "";
    while (i < s.length) {
      const ch = s[i++];
      if (ch === "(") {
        const hijos = leer();
        const [nom, mod] = tok.trim().split("!");
        lista.push({ nombre: nom, inner: mod === "inner", hijos });
        tok = "";
      } else if (ch === ")") {
        break;
      } else if (ch === ",") {
        if (tok.trim()) lista.push({ nombre: tok.trim() });
        tok = "";
      } else tok += ch;
    }
    if (tok.trim()) lista.push({ nombre: tok.trim() });
    return lista;
  };
  out.push(...leer());
  return out;
}

function proyectar(fila: Fila, campos: Campo[]): Fila | null {
  const res: Fila = {};
  for (const c of campos) {
    if (c.hijos) {
      const llave = LLAVE[c.nombre];
      const rel = llave ? vista(c.nombre).find((x) => x.id === fila[llave]) : undefined;
      const sub = rel ? proyectar(rel, c.hijos) : null;
      if (c.inner && !sub) return null;
      res[c.nombre] = sub;
    } else if (c.nombre === "*") Object.assign(res, fila);
    else res[c.nombre] = fila[c.nombre];
  }
  return res;
}

const valor = (f: Fila, ruta: string): unknown =>
  ruta.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Fila)[k]), f);

const ilike = (v: unknown, patron: string) => {
  const re = new RegExp("^" + patron.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i");
  return re.test(String(v ?? ""));
};
const cmp = (a: unknown, b: unknown) => {
  if (typeof a === "number" || typeof b === "number") return num(a) - num(b);
  return String(a).localeCompare(String(b));
};

// ---------- valores por defecto e "triggers" ----------
function siguienteFolio(prefijo: string) {
  const d = db();
  d.folios[prefijo] = (d.folios[prefijo] ?? 0) + 1;
  return `${prefijo}-${String(d.folios[prefijo]).padStart(4, "0")}`;
}

function conDefaults(tabla: string, f: Fila): Fila {
  const base: Fila = { id: uuid(), agencia_id: USUARIO_DEMO.agencia_id, creado_en: ahora(), actualizado_en: ahora() };
  const extra: Record<string, Fila> = {
    clientes: { asesor_id: USUARIO_DEMO.id },
    cotizaciones: { asesor_id: USUARIO_DEMO.id, estado: "borrador", version: 1, adultos: 1, menores: 0, },
    cotizacion_servicios: { cantidad: 1, costo_unitario: 0, precio_unitario: 0, orden: 0 },
    expedientes: { asesor_id: USUARIO_DEMO.id, estado: "confirmado", total: 0 },
    reservas: { estado: "pendiente", costo: 0 },
    pagos_cliente: { fecha: hoy(), metodo: "transferencia", registrado_por: USUARIO_DEMO.id },
    pagos_proveedor: { fecha: hoy(), metodo: "transferencia", registrado_por: USUARIO_DEMO.id },
    proveedores: { tipo: "otro" },
  };
  if (tabla === "cotizaciones" && !f.folio) base.folio = siguienteFolio("COT");
  if (tabla === "expedientes" && !f.folio) base.folio = siguienteFolio("EXP");
  const limpio = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined));
  return { ...base, ...(extra[tabla] ?? {}), ...limpio };
}

// ---------- constructor de consultas ----------
type Resultado = { data: unknown; error: { message: string } | null; count?: number | null };

class Consulta implements PromiseLike<Resultado> {
  private filtros: ((f: Fila) => boolean)[] = [];
  private orden: { col: string; asc: boolean; nullsFirst?: boolean }[] = [];
  private limite?: number;
  private campos: Campo[] = [{ nombre: "*" }];
  private modo: "select" | "insert" | "update" | "delete" = "select";
  private payload?: Fila | Fila[];
  private unico: "single" | "maybe" | null = null;
  private conteo = false;
  private soloCabecera = false;
  private devolver = false;

  constructor(private tabla: string) {}

  select(s = "*", o?: { count?: string; head?: boolean }) {
    this.campos = parsearSelect(s);
    if (this.modo !== "select") this.devolver = true;
    if (o?.count) this.conteo = true;
    if (o?.head) this.soloCabecera = true;
    return this;
  }
  insert(p: Fila | Fila[]) { this.modo = "insert"; this.payload = p; return this; }
  update(p: Fila) { this.modo = "update"; this.payload = p; return this; }
  delete() { this.modo = "delete"; return this; }

  eq(c: string, v: unknown) { this.filtros.push((f) => String(valor(f, c)) === String(v)); return this; }
  neq(c: string, v: unknown) { this.filtros.push((f) => String(valor(f, c)) !== String(v)); return this; }
  gt(c: string, v: unknown) { this.filtros.push((f) => valor(f, c) != null && cmp(valor(f, c), v) > 0); return this; }
  gte(c: string, v: unknown) { this.filtros.push((f) => valor(f, c) != null && cmp(valor(f, c), v) >= 0); return this; }
  lt(c: string, v: unknown) { this.filtros.push((f) => valor(f, c) != null && cmp(valor(f, c), v) < 0); return this; }
  lte(c: string, v: unknown) { this.filtros.push((f) => valor(f, c) != null && cmp(valor(f, c), v) <= 0); return this; }
  in(c: string, vs: unknown[]) { this.filtros.push((f) => vs.map(String).includes(String(valor(f, c)))); return this; }
  ilike(c: string, p: string) { this.filtros.push((f) => ilike(valor(f, c), p)); return this; }
  or(expr: string) {
    const partes = expr.split(",").map((p) => {
      const [col, op, ...resto] = p.split(".");
      return { col, op, v: resto.join(".") };
    });
    this.filtros.push((f) => partes.some(({ col, op, v }) => (op === "ilike" ? ilike(f[col], v) : String(f[col]) === v)));
    return this;
  }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orden.push({ col, asc: o?.ascending ?? true, nullsFirst: o?.nullsFirst });
    return this;
  }
  limit(n: number) { this.limite = n; return this; }
  single() { this.unico = "single"; return this; }
  maybeSingle() { this.unico = "maybe"; return this; }

  private ejecutar(): Resultado {
    const d = db() as unknown as Record<string, Fila[]>;
    const esVista = this.tabla.startsWith("v_");

    if (this.modo === "insert") {
      const filas = (Array.isArray(this.payload) ? this.payload : [this.payload!]).map((p) => conDefaults(this.tabla, p));
      d[this.tabla].push(...filas);
      return this.salida(filas.map((f) => proyectar(f, this.campos)!));
    }

    const base = esVista ? vista(this.tabla) : d[this.tabla];
    // Los filtros con ruta (ej. "reservas.expediente_id") se evalúan sobre la fila ya proyectada.
    const conRel = base.map((f) => ({ f, p: proyectar(f, this.campos) })).filter((x) => x.p !== null);
    let sel = conRel.filter(({ f, p }) => this.filtros.every((fn) => fn({ ...f, ...p })));

    if (this.modo === "update") {
      sel.forEach(({ f }) => Object.assign(f, this.payload, { actualizado_en: ahora() }));
      return this.salida(sel.map(({ f }) => proyectar(f, this.campos)!));
    }
    if (this.modo === "delete") {
      const quitar = new Set(sel.map(({ f }) => f));
      d[this.tabla] = d[this.tabla].filter((f) => !quitar.has(f));
      borrarHuerfanos();
      return { data: null, error: null };
    }

    for (const o of [...this.orden].reverse()) {
      sel = [...sel].sort((a, b) => {
        const va = a.f[o.col] ?? a.p![o.col], vb = b.f[o.col] ?? b.p![o.col];
        if (va == null || vb == null) {
          if (va == null && vb == null) return 0;
          const nullsPrimero = o.nullsFirst ?? !o.asc;
          return va == null ? (nullsPrimero ? -1 : 1) : nullsPrimero ? 1 : -1;
        }
        return o.asc ? cmp(va, vb) : -cmp(va, vb);
      });
    }
    const total = sel.length;
    if (this.limite != null) sel = sel.slice(0, this.limite);
    if (this.soloCabecera) return { data: null, error: null, count: total };
    const res = this.salida(sel.map(({ p }) => structuredClone(p!)));
    if (this.conteo) res.count = total;
    return res;
  }

  private salida(filas: Fila[]): Resultado {
    if (this.modo !== "select" && !this.devolver) return { data: null, error: null };
    if (this.unico === "single") {
      return filas.length === 1 ? { data: filas[0], error: null } : { data: null, error: { message: "No se encontró el registro" } };
    }
    if (this.unico === "maybe") return { data: filas[0] ?? null, error: null };
    return { data: filas, error: null };
  }

  then<A = Resultado, B = never>(ok?: ((v: Resultado) => A | PromiseLike<A>) | null, mal?: ((e: unknown) => B | PromiseLike<B>) | null) {
    try {
      return Promise.resolve(this.ejecutar()).then(ok, mal);
    } catch (e) {
      return Promise.reject(e).then(ok, mal);
    }
  }
}

function borrarHuerfanos() {
  const d = db();
  const cot = new Set(d.cotizaciones.map((x) => x.id));
  const exp = new Set(d.expedientes.map((x) => x.id));
  d.cotizacion_servicios = d.cotizacion_servicios.filter((x) => cot.has(x.cotizacion_id as string));
  d.reservas = d.reservas.filter((x) => exp.has(x.expediente_id as string));
  d.pagos_cliente = d.pagos_cliente.filter((x) => exp.has(x.expediente_id as string));
  const res = new Set(d.reservas.map((x) => x.id));
  d.pagos_proveedor = d.pagos_proveedor.filter((x) => res.has(x.reserva_id as string));
  const pax = new Set(d.pasajeros.map((x) => x.id));
  d.expediente_pasajeros = d.expediente_pasajeros.filter((x) => exp.has(x.expediente_id as string) && pax.has(x.pasajero_id as string));
}

// ---------- funciones (equivalentes a las de la base de datos) ----------
function rpc(nombre: string, args: Record<string, string>): Resultado {
  const d = db();
  const c = d.cotizaciones.find((x) => x.id === args.p_cotizacion);
  if (!c) return { data: null, error: { message: "Cotización no encontrada" } };
  const servicios = d.cotizacion_servicios.filter((s) => s.cotizacion_id === c.id).sort((a, b) => num(a.orden) - num(b.orden));

  if (nombre === "aceptar_cotizacion") {
    const ya = d.expedientes.find((e) => e.cotizacion_id === c.id);
    if (ya) return { data: ya.id, error: null };
    const total = servicios.reduce((a, s) => a + num(s.cantidad) * num(s.precio_unitario), 0);
    const e = conDefaults("expedientes", {
      cotizacion_id: c.id, cliente_id: c.cliente_id, asesor_id: c.asesor_id, destino: c.destino,
      fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin, total: r2(total), notas: c.notas,
    });
    d.expedientes.push(e);
    servicios.forEach((s) => d.reservas.push(conDefaults("reservas", {
      expediente_id: e.id, tipo: s.tipo, descripcion: s.descripcion, proveedor_id: s.proveedor_id,
      costo: r2(num(s.cantidad) * num(s.costo_unitario)), fecha_servicio: s.fecha,
    })));
    d.pasajeros.filter((p) => p.cliente_id === c.cliente_id).forEach((p) =>
      d.expediente_pasajeros.push(conDefaults("expediente_pasajeros", { expediente_id: e.id, pasajero_id: p.id })));
    c.estado = "aceptada";
    return { data: e.id, error: null };
  }
  if (nombre === "duplicar_cotizacion") {
    const raiz = (c.cotizacion_origen_id as string) ?? (c.id as string);
    const version = Math.max(...d.cotizaciones.filter((x) => x.id === raiz || x.cotizacion_origen_id === raiz).map((x) => num(x.version))) + 1;
    const n = conDefaults("cotizaciones", {
      cliente_id: c.cliente_id, destino: c.destino, fecha_inicio: c.fecha_inicio, fecha_fin: c.fecha_fin,
      adultos: c.adultos, menores: c.menores, version, cotizacion_origen_id: raiz, vigencia: c.vigencia, notas: c.notas,
    });
    d.cotizaciones.push(n);
    servicios.forEach((s) => d.cotizacion_servicios.push(conDefaults("cotizacion_servicios", { ...s, id: undefined, cotizacion_id: n.id })));
    return { data: n.id, error: null };
  }
  return { data: null, error: { message: `Función ${nombre} no disponible en demo` } };
}

const ok = <T,>(data: T) => Promise.resolve({ data, error: null });

export function crearClienteDemo() {
  return {
    from: (tabla: string) => new Consulta(tabla),
    rpc: (nombre: string, args: Record<string, string>) => Promise.resolve(rpc(nombre, args)),
    auth: {
      getClaims: () => ok({ claims: { sub: USUARIO_DEMO.id, email: "demo@agencia.mx" } }),
      signInWithPassword: () => ok({ session: {} }),
      signUp: () => ok({ session: {} }),
      signOut: () => Promise.resolve({ error: null }),
      resetPasswordForEmail: () => ok({}),
      updateUser: () => ok({}),
      exchangeCodeForSession: () => ok({}),
      verifyOtp: () => ok({}),
    },
  };
}
