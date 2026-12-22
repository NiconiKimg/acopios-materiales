import { useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import {
  type EntradaHistorialPrecio,
  type OrigenPrecio,
  type Producto,
  formatMonedaArs,
  obtenerHistorialPrecios,
} from "../../lib/productosApi";

const ORIGEN_LABEL: Record<OrigenPrecio, string> = {
  ALTA: "Alta",
  EDICION: "Edición",
  IMPORTACION: "Importación Excel",
  ACOPIO: "Acopio",
};

interface HistorialPreciosModalProps {
  producto: Producto;
  onClose: () => void;
}

export function HistorialPreciosModal({ producto, onClose }: HistorialPreciosModalProps) {
  const [entries, setEntries] = useState<EntradaHistorialPrecio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    obtenerHistorialPrecios(producto.id).then((res) => {
      if (!active) {
        return;
      }
      if (res.ok) {
        setEntries(res.data);
      } else {
        setError(res.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [producto.id]);

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="historial-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-lg border border-[#e5e7eb] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] pb-3">
          <div>
            <h2 id="historial-modal-title" className="text-lg font-semibold text-[#1f2937]">
              Historial de precios
            </h2>
            <p className="text-sm text-[#6b7280]">
              {producto.codigo} | {producto.descripcion}
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <div className="mt-4 flex-1 overflow-y-auto">
          {loading && <p className="py-6 text-sm text-[#6b7280]">Cargando historial...</p>}
          {error !== null && <p className="py-6 text-sm text-[#dc2626]">{error}</p>}
          {!loading && error === null && entries.length === 0 && (
            <p className="py-6 text-sm text-[#6b7280]">Sin registros de precios anteriores.</p>
          )}
          {!loading && error === null && entries.length > 0 && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium">Origen</th>
                  <th className="py-2 pr-3 text-right font-medium">Precio s/IVA</th>
                  <th className="py-2 text-right font-medium">Precio c/IVA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {entries.map((entry) => (
                  <tr key={entry.id} className="transition-colors hover:bg-[#eceef1]">
                    <td className="py-2.5 pr-3 text-[#6b7280] tabular-nums">
                      {entry.vigente_desde.slice(0, 10)}
                    </td>
                    <td className="py-2.5 pr-3 text-[#1f2937]">{ORIGEN_LABEL[entry.origen]}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-[#6b7280]">
                      {formatMonedaArs(entry.precio_sin_iva_cts)}
                    </td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-[#1f2937]">
                      {formatMonedaArs(entry.precio_con_iva_cts)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </dialog>
  );
}
