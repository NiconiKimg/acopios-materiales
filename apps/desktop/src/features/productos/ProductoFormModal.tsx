import { type FormEvent, useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { type Producto, type ProductoPayload, parsePesosToCents } from "../../lib/productosApi";

interface ProductoFormModalProps {
  producto?: Producto;
  busy?: boolean;
  serverError?: string | null;
  onSubmit: (payload: ProductoPayload) => void;
  onCancel: () => void;
}

function centsToInput(cents: number | undefined): string {
  if (cents === undefined) {
    return "";
  }
  const entero = Math.floor(cents / 100);
  const dec = String(cents % 100).padStart(2, "0");
  return `${entero},${dec}`;
}

export function ProductoFormModal({
  producto,
  busy = false,
  serverError = null,
  onSubmit,
  onCancel,
}: ProductoFormModalProps) {
  const [codigo, setCodigo] = useState(producto?.codigo ?? "");
  const [descripcion, setDescripcion] = useState(producto?.descripcion ?? "");
  const [categoria, setCategoria] = useState(producto?.categoria ?? "");
  const [sinIva, setSinIva] = useState(centsToInput(producto?.precio_sin_iva_cts));
  const [conIva, setConIva] = useState(centsToInput(producto?.precio_con_iva_cts));
  const [activo, setActivo] = useState(producto?.activo ?? true);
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
    if (codigo.trim().length === 0) {
      setLocalError("El código del producto es obligatorio.");
      return;
    }
    if (descripcion.trim().length === 0) {
      setLocalError("La descripción del producto es obligatoria.");
      return;
    }

    const sinIvaCts = parsePesosToCents(sinIva);
    if (sinIvaCts === null) {
      setLocalError("El Precio s/IVA debe ser un importe mayor o igual a cero (máx. 2 decimales).");
      return;
    }
    const conIvaCts = parsePesosToCents(conIva);
    if (conIvaCts === null) {
      setLocalError("El Precio c/IVA debe ser un importe mayor o igual a cero (máx. 2 decimales).");
      return;
    }

    setLocalError(null);
    onSubmit({
      codigo: codigo.trim(),
      descripcion: descripcion.trim(),
      categoria: categoria.trim().length > 0 ? categoria.trim() : null,
      precio_sin_iva_cts: sinIvaCts,
      precio_con_iva_cts: conIvaCts,
      activo,
    });
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="producto-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg border border-[#e5e7eb] bg-white p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="producto-modal-title" className="text-lg font-semibold text-[#1f2937]">
            {producto ? "Editar producto" : "Nuevo producto"}
          </h2>
          <CloseButton onClick={onCancel} disabled={busy} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prod-codigo" className="block text-xs font-medium text-[#6b7280]">
              Código *
            </label>
            <input
              id="prod-codigo"
              type="text"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-categoria" className="block text-xs font-medium text-[#6b7280]">
              Categoría (opcional)
            </label>
            <input
              id="prod-categoria"
              type="text"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="prod-desc" className="block text-xs font-medium text-[#6b7280]">
              Descripción y presentación *
            </label>
            <input
              id="prod-desc"
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-sin-iva" className="block text-xs font-medium text-[#6b7280]">
              Precio s/IVA *
            </label>
            <input
              id="prod-sin-iva"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={sinIva}
              onChange={(e) => setSinIva(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-con-iva" className="block text-xs font-medium text-[#6b7280]">
              Precio c/IVA *
            </label>
            <input
              id="prod-con-iva"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={conIva}
              onChange={(e) => setConIva(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
          </div>

          {producto !== undefined && (
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-[#1f2937] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                />
                Producto activo
              </label>
            </div>
          )}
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
            {busy ? "Guardando..." : "Guardar producto"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
