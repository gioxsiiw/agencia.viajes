"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENLACES = [
  { href: "/", texto: "Tablero", icono: "◎" },
  { href: "/clientes", texto: "Clientes", icono: "☺" },
  { href: "/cotizaciones", texto: "Cotizaciones", icono: "✎" },
  { href: "/expedientes", texto: "Expedientes", icono: "✈︎" },
  { href: "/reservas", texto: "Reservas", icono: "☑" },
  { href: "/pagos", texto: "Pagos", icono: "$" },
  { href: "/proveedores", texto: "Proveedores", icono: "⌂" },
];

export function Navegacion() {
  const ruta = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-2 md:flex-col md:overflow-visible">
      {ENLACES.map((e) => {
        const activo = e.href === "/" ? ruta === "/" : ruta.startsWith(e.href);
        return (
          <Link
            key={e.href}
            href={e.href}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
              activo ? "bg-white/15 font-medium text-white" : "text-marca-100 hover:bg-white/10 hover:text-white"
            }`}
          >
            <span className="w-4 text-center opacity-80">{e.icono}</span>
            {e.texto}
          </Link>
        );
      })}
    </nav>
  );
}
