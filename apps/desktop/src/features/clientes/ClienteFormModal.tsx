import { type FormEvent, useState } from "react";
import type { ClientePayload, ClienteResumen } from "../../lib/clientesApi";

interface ClienteFormModalProps {
  cliente?: ClienteResumen;
  busy?: boolean;
  serverError?: string | null;
  onSubmit: (payload: ClientePayload) => void;
  onCancel: () => void;
}

export function ClienteFormModal({
  cliente,
  busy = false,
  serverError = null,
  onSubmit,
  onCancel,
}: ClienteFormModalProps) {
  const [esPersonaJuridica, setEsPersonaJuridica] = useState(
    cliente !== undefined && cliente.apellido === null,
  );
  const [nombreRazonSocial, setNombreRazonSocial] = useState(cliente?.nombre_razon_social ?? "");
  const [apellido, setApellido] = useState(cliente?.apellido ?? "");
  const [dniCuit, setDniCuit] = useState(cliente?.dni_cuit ?? "");
  const [telefono, setTelefono] = useState(cliente?.telefono ?? "");
  const [apodo, setApodo] = useState(cliente?.apodo ?? "");
  const [observaciones, setObservaciones] = useState(cliente?.observaciones ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError ?? serverError;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (nombreRazonSocial.trim().length === 0) {
      setLocalError(
        esPersonaJuridica ? "La razón social es obligatoria." : "El nombre es obligatorio.",
      );
      return;
    }
    if (!esPersonaJuridica && apellido.trim().length === 0) {
      setLocalError("El apellido es obligatorio para persona física.");
      return;
    }
    if (dniCuit.trim().length === 0) {
      setLocalError("El DNI o CUIT es obligatorio.");
      return;
    }
    if (telefono.trim().length === 0) {
      setLocalError("El teléfono es obligatorio.");
      return;
    }

    setLocalError(null);
    onSubmit({
      nombre_razon_social: nombreRazonSocial.trim(),
      apellido: esPersonaJuridica ? null : apellido.trim(),
      es_persona_juridica: esPersonaJuridica,
      dni_cuit: dniCuit.trim(),
      telefono: telefono.trim(),
      apodo: apodo.trim().length > 0 ? apodo.trim() : null,
      observaciones: observaciones.trim().length > 0 ? observaciones.trim() : null,
    });
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="cliente-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg border border-[#e5e7eb] bg-white p-6"
      >
        <h2 id="cliente-modal-title" className="text-lg font-semibold text-[#1f2937]">
          {cliente ? "Editar cliente" : "Nuevo cliente"}
        </h2>

        <div className="mt-4 flex gap-4 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="tipo-persona"
              checked={!esPersonaJuridica}
              onChange={() => {
                setEsPersonaJuridica(false);
                setLocalError(null);
              }}
            />
            Persona física
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="tipo-persona"
              checked={esPersonaJuridica}
              onChange={() => {
                setEsPersonaJuridica(true);
                setLocalError(null);
              }}
            />
            Razón social (CUIT)
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className={esPersonaJuridica ? "sm:col-span-2" : ""}>
            <label htmlFor="cli-nombre" className="block text-xs font-medium text-[#6b7280]">
              {esPersonaJuridica ? "Razón social *" : "Nombre *"}
            </label>
            <input
              id="cli-nombre"
              type="text"
              value={nombreRazonSocial}
              onChange={(e) => setNombreRazonSocial(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          {!esPersonaJuridica && (
            <div>
              <label htmlFor="cli-apellido" className="block text-xs font-medium text-[#6b7280]">
                Apellido *
              </label>
              <input
                id="cli-apellido"
                type="text"
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="cli-dni" className="block text-xs font-medium text-[#6b7280]">
              DNI / CUIT *
            </label>
            <input
              id="cli-dni"
              type="text"
              value={dniCuit}
              onChange={(e) => setDniCuit(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cli-tel" className="block text-xs font-medium text-[#6b7280]">
              Teléfono *
            </label>
            <input
              id="cli-tel"
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cli-apodo" className="block text-xs font-medium text-[#6b7280]">
              Apodo (opcional)
            </label>
            <input
              id="cli-apodo"
              type="text"
              value={apodo}
              onChange={(e) => setApodo(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cli-obs" className="block text-xs font-medium text-[#6b7280]">
              Observaciones (opcional)
            </label>
            <textarea
              id="cli-obs"
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>
        </div>

        {error !== null && (
          <p className="mt-3 rounded-md bg-[#fef2f2] px-3 py-2 text-sm text-[#dc2626]">{error}</p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-md border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f9fafb] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
          >
            {busy ? "Guardando..." : "Guardar cliente"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
