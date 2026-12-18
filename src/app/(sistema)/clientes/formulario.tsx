import { AreaTexto, Boton, Campo, Selector } from "@/components/ui";
import { CANALES } from "@/lib/formato";

type Cliente = { nombre?: string; telefono?: string | null; correo?: string | null; fecha_nacimiento?: string | null; canal_origen?: string | null; notas?: string | null };

export function FormularioCliente({ accion, cliente = {}, textoBoton }: { accion: (f: FormData) => Promise<void>; cliente?: Cliente; textoBoton: string }) {
  return (
    <form action={accion} className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Nombre completo" name="nombre" required defaultValue={cliente.nombre} className="sm:col-span-2" />
      <Campo etiqueta="Teléfono / WhatsApp" name="telefono" defaultValue={cliente.telefono ?? ""} />
      <Campo etiqueta="Correo" name="correo" type="email" defaultValue={cliente.correo ?? ""} />
      <Campo etiqueta="Fecha de nacimiento" name="fecha_nacimiento" type="date" defaultValue={cliente.fecha_nacimiento ?? ""} />
      <Selector etiqueta="¿Cómo llegó?" name="canal_origen" vacio="—" defaultValue={cliente.canal_origen ?? ""} opciones={CANALES.map((c): [string, string] => [c, c])} />
      <AreaTexto etiqueta="Notas (preferencias, presupuesto, lo que busca)" name="notas" defaultValue={cliente.notas ?? ""} className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <Boton>{textoBoton}</Boton>
      </div>
    </form>
  );
}
