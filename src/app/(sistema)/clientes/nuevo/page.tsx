import { Encabezado, Tarjeta } from "@/components/ui";
import { crearCliente } from "../acciones";
import { FormularioCliente } from "../formulario";

export default function NuevoCliente() {
  return (
    <>
      <Encabezado titulo="Nuevo cliente" />
      <Tarjeta className="max-w-2xl">
        <FormularioCliente accion={crearCliente} textoBoton="Guardar cliente" />
      </Tarjeta>
    </>
  );
}
