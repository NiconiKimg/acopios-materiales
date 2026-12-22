import { type FormEvent, useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import type { EstadoObra, Obra, ObraPayload } from "../../lib/clientesApi";

interface ObraFormModalProps {
  obra?: Obra;
  busy?: boolean;
  serverError?: string | null;
  onSubmit: (payload: ObraPayload) => void;
  onCancel: () => void;
}

export function ObraFormModal({
  obra,
  busy = false,
  serverError = null,
  onSubmit,
  onCancel,
}: ObraFormModalProps) {
  const [nombre, setNombre] = useState(obra?.nombre ?? "");
  const [direccion, setDireccion] = useState(obra?.direccion ?? "");
  const [observaciones, setObservaciones] = useState(obra?.observaciones ?? "");
  const [estado, setEstado] = useState<EstadoObra>(obra?.estado ?? "ACTIVA");
  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError ?? serverError;

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (nombre.trim().length === 0) {
      setLocalError("El nombre de la obra es obligatorio.");
      return;
    }
    if (direccion.trim().length === 0) {
      setLocalError("La dirección de la obra es obligatoria.");
      return;
    }

    setLocalError(null);
    onSubmit({
      nombre: nombre.trim(),
      direccion: direccion.trim(),
      observaciones: observaciones.trim().length > 0 ? observaciones.trim() : null,
      estado,
    });
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="obra-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg border border-[#e5e7eb] bg-white p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="obra-modal-title" className="text-lg font-semibold text-[#1f2937]">
            {obra ? "Editar obra" : "Nueva obra"}
          </h2>
          <CloseButton onClick={onCancel} disabled={busy} />
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="obra-nombre" className="block text-xs font-medium text-[#6b7280]">
              Nombre de la obra *
            </label>
            <input
              id="obra-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="obra-direccion" className="block text-xs font-medium text-[#6b7280]">
              Dirección *
            </label>
            <input
              id="obra-direccion"
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          {obra !== undefined && (
            <div>
              <label htmlFor="obra-estado" className="block text-xs font-medium text-[#6b7280]">
                Estado
              </label>
              <select
                id="obra-estado"
                value={estado}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "ACTIVA" || value === "FINALIZADA" || value === "INACTIVA") {
                    setEstado(value);
                  }
                }}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
              >
                <option value="ACTIVA">Activa</option>
                <option value="FINALIZADA">Finalizada</option>
                <option value="INACTIVA">Inactiva</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="obra-obs" className="block text-xs font-medium text-[#6b7280]">
              Observaciones (opcional)
            </label>
            <textarea
              id="obra-obs"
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
            {busy ? "Guardando..." : "Guardar obra"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
