import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variante = "primario" | "secundario" | "peligro" | "fantasma";
const estilosBoton: Record<Variante, string> = {
  primario: "bg-marca-600 text-white hover:bg-marca-700 shadow-sm",
  secundario: "bg-white text-stone-800 border border-stone-300 hover:bg-stone-50",
  peligro: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  fantasma: "text-stone-600 hover:bg-stone-100",
};
const baseBoton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:opacity-50 disabled:pointer-events-none";

export function Boton({ variante = "primario", className, ...p }: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={cx(baseBoton, estilosBoton[variante], className)} {...p} />;
}

export function BotonLink({ variante = "primario", className, ...p }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={cx(baseBoton, estilosBoton[variante], className)} {...p} />;
}

const baseCampo =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100";

export function Campo({ etiqueta, className, ...p }: ComponentProps<"input"> & { etiqueta: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-stone-600">{etiqueta}</span>
      <input className={baseCampo} {...p} />
    </label>
  );
}

export function AreaTexto({ etiqueta, className, ...p }: ComponentProps<"textarea"> & { etiqueta: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-stone-600">{etiqueta}</span>
      <textarea className={baseCampo} rows={3} {...p} />
    </label>
  );
}

export function Selector({
  etiqueta,
  opciones,
  className,
  vacio,
  ...p
}: ComponentProps<"select"> & { etiqueta?: string; opciones: Record<string, string> | [string, string][]; vacio?: string }) {
  const lista = Array.isArray(opciones) ? opciones : Object.entries(opciones);
  const select = (
    <select className={baseCampo} {...p}>
      {vacio !== undefined && <option value="">{vacio}</option>}
      {lista.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
  if (!etiqueta) return <div className={className}>{select}</div>;
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-stone-600">{etiqueta}</span>
      {select}
    </label>
  );
}

export function Tarjeta({ titulo, acciones, children, className }: { titulo?: ReactNode; acciones?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border border-stone-200 bg-white shadow-sm", className)}>
      {(titulo || acciones) && (
        <header className="flex items-center justify-between gap-3 border-b border-stone-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-stone-800">{titulo}</h2>
          <div className="flex gap-2">{acciones}</div>
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const coloresInsignia: Record<string, string> = {
  borrador: "bg-stone-100 text-stone-700",
  enviada: "bg-sky-100 text-sky-800",
  aceptada: "bg-emerald-100 text-emerald-800",
  rechazada: "bg-red-100 text-red-700",
  confirmado: "bg-emerald-100 text-emerald-800",
  en_viaje: "bg-sky-100 text-sky-800",
  terminado: "bg-stone-100 text-stone-700",
  cancelado: "bg-red-100 text-red-700",
  pendiente: "bg-amber-100 text-amber-800",
  confirmada: "bg-emerald-100 text-emerald-800",
  cancelada: "bg-red-100 text-red-700",
};

export function Insignia({ estado, children }: { estado: string; children: ReactNode }) {
  return (
    <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", coloresInsignia[estado] ?? "bg-stone-100 text-stone-700")}>
      {children}
    </span>
  );
}

export function Encabezado({ titulo, subtitulo, acciones }: { titulo: ReactNode; subtitulo?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-stone-500">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

export function Tabla({ columnas, children, vacio = "Sin registros todavía." }: { columnas: ReactNode[]; children: ReactNode; vacio?: string }) {
  const filas = Array.isArray(children) ? children.flat().filter(Boolean) : children ? [children] : [];
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
          <tr>
            {columnas.map((c, i) => (
              <th key={i} className="px-4 py-2.5 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {filas.length ? (
            children
          ) : (
            <tr>
              <td colSpan={columnas.length} className="px-4 py-10 text-center text-stone-400">
                {vacio}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx("px-4 py-2.5 align-top", className)}>{children}</td>;
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-stone-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm font-medium text-stone-800">{children || "—"}</dd>
    </div>
  );
}

export function Alerta({ children, tipo = "error" }: { children: ReactNode; tipo?: "error" | "ok" }) {
  return (
    <p className={cx("rounded-lg px-3 py-2 text-sm", tipo === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800")}>
      {children}
    </p>
  );
}
