"use client";

import type { ComponentProps } from "react";

/** Botón de formulario que pide confirmación antes de enviar. */
export function BotonConfirmar({ mensaje, className, ...p }: ComponentProps<"button"> & { mensaje: string }) {
  return (
    <button
      {...p}
      className={className}
      onClick={(e) => {
        if (!window.confirm(mensaje)) e.preventDefault();
      }}
    />
  );
}
