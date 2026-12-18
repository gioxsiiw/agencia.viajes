"use client";

export function BotonImprimir() {
  return (
    <button onClick={() => window.print()} className="rounded-lg bg-marca-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-marca-700">
      Imprimir / guardar PDF
    </button>
  );
}
