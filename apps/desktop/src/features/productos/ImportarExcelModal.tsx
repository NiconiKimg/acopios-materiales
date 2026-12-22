import { type ChangeEvent, useMemo, useState } from "react";
import {
  type ItemConfirmacionImportacion,
  type ItemPreviewImportacion,
  type ResolucionImportacion,
  type ResultadoImportacion,
  type VistaPreviaImportacion,
  confirmarImportacionExcel,
  formatMonedaArs,
  previsualizarImportacionExcel,
} from "../../lib/productosApi";

interface ImportarExcelModalProps {
  onComplete: (resultado: ResultadoImportacion) => void;
  onCancel: () => void;
}

export function ImportarExcelModal({ onComplete, onCancel }: ImportarExcelModalProps) {
  const [preview, setPreview] = useState<VistaPreviaImportacion | null>(null);
  const [resoluciones, setResoluciones] = useState<Record<number, ResolucionImportacion>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duplicados = useMemo(
    () => (preview?.items ?? []).filter((item) => item.estado === "DUPLICADO"),
    [preview],
  );

  const pendientesDuplicados = useMemo(
    () => duplicados.filter((item) => resoluciones[item.fila] === undefined).length,
    [duplicados, resoluciones],
  );

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }

    setBusy(true);
    setError(null);
    setPreview(null);
    setResoluciones({});

    const buffer = await file.arrayBuffer();
    const res = await previsualizarImportacionExcel(buffer);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPreview(res.data);
  }

  function setResolucion(fila: number, value: ResolucionImportacion) {
    setResoluciones((prev) => ({ ...prev, [fila]: value }));
  }

  async function handleConfirmar() {
    if (preview === null || pendientesDuplicados > 0) {
      return;
    }

    const itemsToSend: ItemConfirmacionImportacion[] = [];
    for (const item of preview.items) {
      if (item.precio_sin_iva_cts === null || item.precio_con_iva_cts === null) {
        continue;
      }

      let resolucion: ResolucionImportacion | null = null;
      if (item.estado === "NUEVO") {
        resolucion = "CREAR_NUEVO";
      } else if (item.estado === "MODIFICADO") {
        resolucion = "ACTUALIZAR_EXISTENTE";
      } else if (item.estado === "DUPLICADO") {
        resolucion = resoluciones[item.fila] ?? "OMITIR";
      }

      if (resolucion === null) {
        continue;
      }

      itemsToSend.push({
        codigo: item.codigo,
        descripcion: item.descripcion,
        categoria: item.categoria,
        precio_sin_iva_cts: item.precio_sin_iva_cts,
        precio_con_iva_cts: item.precio_con_iva_cts,
        producto_existente_id: item.producto_existente_id,
        resolucion,
      });
    }

    setBusy(true);
    setError(null);
    const res = await confirmarImportacionExcel(itemsToSend);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    onComplete(res.data);
  }

  function renderPrecio(item: ItemPreviewImportacion, campo: "sin" | "con"): string {
    const val = campo === "sin" ? item.precio_sin_iva_cts : item.precio_con_iva_cts;
    return val === null ? "-" : formatMonedaArs(val);
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="importar-excel-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-lg border border-[#e5e7eb] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] pb-3">
          <div>
            <h2 id="importar-excel-title" className="text-lg font-semibold text-[#1f2937]">
              Importar lista de precios desde Excel
            </h2>
            <p className="text-sm text-[#6b7280]">
              Revisá cambios, duplicados y errores antes de confirmar. Los productos ausentes se
              conservan.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="text-xs font-medium text-[#6b7280] hover:text-[#1f2937]"
          >
            Cerrar
          </button>
        </div>

        <div className="mt-4">
          <label
            htmlFor="excel-file-input"
            className="inline-flex cursor-pointer items-center rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f3f4f6]"
          >
            Seleccionar archivo .xlsx
            <input
              id="excel-file-input"
              type="file"
              accept=".xlsx,.xls"
              disabled={busy}
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </label>
          {busy && preview === null && (
            <span className="ml-3 text-sm text-[#6b7280]">Analizando planilla...</span>
          )}
        </div>

        {error !== null && (
          <p className="mt-3 rounded-md bg-[#fef2f2] px-3 py-2 text-sm text-[#dc2626]">{error}</p>
        )}

        {preview !== null && (
          <div className="mt-4 flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-[#e5e7eb] pb-3 text-xs text-[#6b7280]">
              <span>
                Nuevos: <strong className="text-[#1f2937]">{preview.resumen.nuevos}</strong>
              </span>
              <span>
                Modificados:{" "}
                <strong className="text-[#1f2937]">{preview.resumen.modificados}</strong>
              </span>
              <span>
                Sin cambios:{" "}
                <strong className="text-[#1f2937]">{preview.resumen.sin_cambios}</strong>
              </span>
              <span>
                Ausentes (conservados):{" "}
                <strong className="text-[#1f2937]">{preview.resumen.ausentes}</strong>
              </span>
              <span>
                Duplicados: <strong className="text-[#ea580c]">{preview.resumen.duplicados}</strong>
              </span>
              <span>
                Errores: <strong className="text-[#dc2626]">{preview.resumen.errores}</strong>
              </span>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto space-y-5">
              {duplicados.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-[#1f2937]">
                    Códigos duplicados para resolver ({duplicados.length})
                  </h3>
                  <p className="text-xs text-[#6b7280]">
                    Elegí qué hacer con cada fila antes de confirmar la importación.
                  </p>
                  <table className="mt-2 w-full text-left text-xs">
                    <thead className="border-b border-[#e5e7eb] text-[#6b7280]">
                      <tr>
                        <th className="py-1.5 pr-2 font-medium">Fila</th>
                        <th className="py-1.5 pr-2 font-medium">Código</th>
                        <th className="py-1.5 pr-2 font-medium">Descripción</th>
                        <th className="py-1.5 pr-2 text-right font-medium">c/IVA</th>
                        <th className="py-1.5 font-medium">Decisión</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {duplicados.map((item) => (
                        <tr key={`dup-${item.fila}`}>
                          <td className="py-2 pr-2 tabular-nums text-[#6b7280]">{item.fila}</td>
                          <td className="py-2 pr-2 font-medium text-[#1f2937]">{item.codigo}</td>
                          <td className="py-2 pr-2 text-[#1f2937]">{item.descripcion}</td>
                          <td className="py-2 pr-2 text-right tabular-nums">
                            {renderPrecio(item, "con")}
                          </td>
                          <td className="py-2">
                            <select
                              aria-label={`Resolución fila ${item.fila}`}
                              value={resoluciones[item.fila] ?? ""}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (
                                  v === "CREAR_NUEVO" ||
                                  v === "ACTUALIZAR_EXISTENTE" ||
                                  v === "OMITIR"
                                ) {
                                  setResolucion(item.fila, v);
                                }
                              }}
                              className="rounded border border-[#e5e7eb] bg-[#f9fafb] px-2 py-1 text-xs text-[#1f2937]"
                            >
                              <option value="">Elegir...</option>
                              <option value="OMITIR">Omitir</option>
                              <option value="CREAR_NUEVO">Crear como nuevo</option>
                              {item.producto_existente_id !== null && (
                                <option value="ACTUALIZAR_EXISTENTE">Actualizar existente</option>
                              )}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-[#1f2937]">
                  Vista previa de filas (mostrando hasta 100 de {preview.items.length})
                </h3>
                <table className="mt-2 w-full text-left text-xs">
                  <thead className="border-b border-[#e5e7eb] text-[#6b7280]">
                    <tr>
                      <th className="py-1.5 pr-2 font-medium">Estado</th>
                      <th className="py-1.5 pr-2 font-medium">Código</th>
                      <th className="py-1.5 pr-2 font-medium">Descripción</th>
                      <th className="py-1.5 pr-2 text-right font-medium">s/IVA</th>
                      <th className="py-1.5 text-right font-medium">c/IVA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    {preview.items.slice(0, 100).map((item) => (
                      <tr key={`row-${item.fila}`}>
                        <td className="py-1.5 pr-2 font-medium text-[#6b7280]">{item.estado}</td>
                        <td className="py-1.5 pr-2 text-[#1f2937]">{item.codigo}</td>
                        <td className="py-1.5 pr-2 text-[#1f2937]">
                          {item.descripcion}
                          {item.detalle !== null && (
                            <span className="ml-2 text-[#dc2626]">({item.detalle})</span>
                          )}
                        </td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">
                          {renderPrecio(item, "sin")}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {renderPrecio(item, "con")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#e5e7eb] pt-4">
          <span className="text-xs text-[#6b7280]">
            {preview !== null && pendientesDuplicados > 0
              ? `Faltan resolver ${pendientesDuplicados} duplicados para confirmar.`
              : ""}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="rounded-md border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f9fafb] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy || preview === null || pendientesDuplicados > 0}
              onClick={() => void handleConfirmar()}
              className="rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
            >
              {busy ? "Aplicando..." : "Confirmar importación"}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
