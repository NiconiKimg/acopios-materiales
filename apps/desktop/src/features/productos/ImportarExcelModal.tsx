import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import {
  type EstadoPreviewImportacion,
  type ItemConfirmacionImportacion,
  type ItemPreviewImportacion,
  type ResolucionImportacion,
  type ResultadoImportacion,
  type VistaPreviaImportacion,
  confirmarImportacionExcel,
  formatMonedaArs,
  previsualizarImportacionExcel,
} from "../../lib/productosApi";

type FilterKey = "TODOS" | EstadoPreviewImportacion;

const ESTADO_LABEL: Record<EstadoPreviewImportacion, string> = {
  NUEVO: "Nuevo",
  MODIFICADO: "Modificado",
  SIN_CAMBIOS: "Sin cambios",
  DUPLICADO: "Duplicado",
  ERROR: "Error",
};

interface ImportarExcelModalProps {
  onComplete: (resultado: ResultadoImportacion) => void;
  onCancel: () => void;
}

function formatVariacion(
  anterior: number | null,
  nuevo: number | null,
): {
  label: string;
  className: string;
} | null {
  if (anterior === null || nuevo === null || anterior === nuevo) {
    return null;
  }
  if (anterior === 0) {
    return { label: "Nuevo precio", className: "text-[#ea580c]" };
  }
  const pct = ((nuevo - anterior) / anterior) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  return {
    label: `${sign}${rounded.toLocaleString("es-AR")}%`,
    className: rounded > 0 ? "text-[#ea580c]" : "text-[#16a34a]",
  };
}

export function ImportarExcelModal({ onComplete, onCancel }: ImportarExcelModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<VistaPreviaImportacion | null>(null);
  const [resoluciones, setResoluciones] = useState<Record<number, ResolucionImportacion>>({});
  const [filter, setFilter] = useState<FilterKey>("TODOS");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  const duplicados = useMemo(
    () => (preview?.items ?? []).filter((item) => item.estado === "DUPLICADO"),
    [preview],
  );

  const gruposDuplicados = useMemo(() => {
    const groups = new Map<string, ItemPreviewImportacion[]>();
    for (const item of duplicados) {
      const existing = groups.get(item.codigo);
      if (existing === undefined) {
        groups.set(item.codigo, [item]);
      } else {
        existing.push(item);
      }
    }
    return Array.from(groups.entries());
  }, [duplicados]);

  const filteredItems = useMemo(() => {
    const all = preview?.items ?? [];
    if (filter === "TODOS") {
      return all;
    }
    return all.filter((item) => item.estado === filter);
  }, [preview, filter]);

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
    setFileName(file.name);
    setPreview(null);
    setResoluciones({});
    setFilter("TODOS");

    const buffer = await file.arrayBuffer();
    const res = await previsualizarImportacionExcel(buffer);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      setFileName(null);
      return;
    }
    setPreview(res.data);
  }

  function resetArchivo() {
    setFileName(null);
    setPreview(null);
    setResoluciones({});
    setFilter("TODOS");
    setError(null);
  }

  function setResolucion(fila: number, value: ResolucionImportacion) {
    setResoluciones((prev) => ({ ...prev, [fila]: value }));
  }

  function aplicarATodosDuplicados(value: ResolucionImportacion) {
    const next: Record<number, ResolucionImportacion> = {};
    for (const item of duplicados) {
      next[item.fila] = value;
    }
    setResoluciones(next);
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

  function filterButtonClass(key: FilterKey): string {
    return filter === key
      ? "rounded border border-[#c5171a] bg-[#fef2f2] px-2.5 py-1 text-xs font-medium text-[#c5171a]"
      : "rounded border border-[#e5e7eb] bg-white px-2.5 py-1 text-xs text-[#6b7280] hover:bg-[#f9fafb] hover:text-[#1f2937]";
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="importar-excel-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-lg border border-[#e5e7eb] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] pb-3">
          <div>
            <h2 id="importar-excel-title" className="text-lg font-semibold text-[#1f2937]">
              Importar lista de precios desde Excel
            </h2>
            <p className="text-sm text-[#6b7280]">
              Revisá cambios, códigos compartidos y errores antes de confirmar. Los productos
              ausentes se conservan.
            </p>
          </div>
          <CloseButton onClick={onCancel} disabled={busy} />
        </div>

        {preview === null ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#d1d5db] bg-[#f9fafb] px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1f2937]">
              {busy ? "Analizando planilla..." : "Seleccioná la lista de precios en formato .xlsx"}
            </p>
            <p className="mt-1 text-xs text-[#6b7280]">
              Se comparará contra tu catálogo actual sin modificar nada hasta que confirmes.
            </p>
            <label
              htmlFor="excel-file-input"
              className="mt-4 inline-flex cursor-pointer items-center rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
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
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-3">
              <div className="text-sm text-[#1f2937]">
                Archivo: <span className="font-medium">{fileName ?? preview.hoja}</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={resetArchivo}
                className="rounded-md border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-medium text-[#1f2937] hover:bg-[#f9fafb] disabled:opacity-50"
              >
                Cambiar archivo
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-[#e5e7eb] py-2.5">
              <button
                type="button"
                onClick={() => setFilter("TODOS")}
                className={filterButtonClass("TODOS")}
              >
                Todos ({preview.items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("NUEVO")}
                className={filterButtonClass("NUEVO")}
              >
                Nuevos ({preview.resumen.nuevos})
              </button>
              <button
                type="button"
                onClick={() => setFilter("MODIFICADO")}
                className={filterButtonClass("MODIFICADO")}
              >
                Modificados ({preview.resumen.modificados})
              </button>
              <button
                type="button"
                onClick={() => setFilter("DUPLICADO")}
                className={filterButtonClass("DUPLICADO")}
              >
                Duplicados ({preview.resumen.duplicados})
              </button>
              <button
                type="button"
                onClick={() => setFilter("ERROR")}
                className={filterButtonClass("ERROR")}
              >
                Errores ({preview.resumen.errores})
              </button>
              <span className="ml-auto text-xs text-[#6b7280]">
                Sin cambios: {preview.resumen.sin_cambios} | Ausentes conservados:{" "}
                {preview.resumen.ausentes}
              </span>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto space-y-5">
              {duplicados.length > 0 && (filter === "TODOS" || filter === "DUPLICADO") && (
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1f2937]">
                        Códigos compartidos para revisar ({gruposDuplicados.length} códigos,{" "}
                        {duplicados.length} filas)
                      </h3>
                      <p className="text-xs text-[#6b7280]">
                        Si los creás como productos separados ahora, en próximas listas se
                        emparejarán automáticamente por código y categoría.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => aplicarATodosDuplicados("CREAR_NUEVO")}
                        className="rounded-md border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-medium text-[#1f2937] hover:bg-[#f9fafb]"
                      >
                        Crear todos como productos separados
                      </button>
                      <button
                        type="button"
                        onClick={() => aplicarATodosDuplicados("OMITIR")}
                        className="rounded-md border border-[#e5e7eb] bg-white px-3 py-1 text-xs font-medium text-[#6b7280] hover:bg-[#f9fafb]"
                      >
                        Omitir todos
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-3">
                    {gruposDuplicados.map(([codigo, rows]) => (
                      <div key={codigo} className="border-t border-b border-[#e5e7eb] py-2">
                        <p className="text-xs font-semibold text-[#1f2937]">
                          Código {codigo}{" "}
                          <span className="font-normal text-[#6b7280]">
                            ({rows.length} productos en la planilla)
                          </span>
                        </p>
                        <table className="mt-1.5 w-full text-left text-xs">
                          <tbody className="divide-y divide-[#f3f4f6]">
                            {rows.map((item) => (
                              <tr
                                key={`dup-${item.fila}`}
                                className="transition-colors hover:bg-[#f9fafb]"
                              >
                                <td className="w-16 py-1.5 pr-2 tabular-nums text-[#6b7280]">
                                  Fila {item.fila}
                                </td>
                                <td className="w-36 py-1.5 pr-2 text-[#6b7280]">
                                  {item.categoria ?? "Sin categoría"}
                                </td>
                                <td className="py-1.5 pr-2 text-[#1f2937]">{item.descripcion}</td>
                                <td className="w-24 py-1.5 pr-2 text-right tabular-nums text-[#6b7280]">
                                  {renderPrecio(item, "sin")}
                                </td>
                                <td className="w-24 py-1.5 pr-2 text-right font-medium tabular-nums text-[#1f2937]">
                                  {renderPrecio(item, "con")}
                                </td>
                                <td className="w-44 py-1.5 text-right">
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
                                    <option value="CREAR_NUEVO">Crear como separado</option>
                                    <option value="OMITIR">Omitir</option>
                                    {item.producto_existente_id !== null && (
                                      <option value="ACTUALIZAR_EXISTENTE">
                                        Actualizar existente
                                      </option>
                                    )}
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-[#1f2937]">
                  Vista previa ({Math.min(100, filteredItems.length)} de {filteredItems.length}{" "}
                  filas)
                </h3>
                {filteredItems.length === 0 ? (
                  <p className="py-4 text-xs text-[#6b7280]">
                    No hay filas para el filtro seleccionado.
                  </p>
                ) : (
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
                      {filteredItems.slice(0, 100).map((item) => {
                        const variacion =
                          item.estado === "MODIFICADO"
                            ? formatVariacion(
                                item.precio_anterior_con_iva_cts,
                                item.precio_con_iva_cts,
                              )
                            : null;
                        const rowBg =
                          item.estado === "ERROR"
                            ? "bg-[#fef2f2] hover:bg-[#fee2e2]"
                            : "hover:bg-[#f9fafb]";
                        return (
                          <tr key={`row-${item.fila}`} className={`transition-colors ${rowBg}`}>
                            <td className="py-1.5 pr-2 font-medium whitespace-nowrap">
                              <span
                                className={
                                  item.estado === "ERROR"
                                    ? "text-[#dc2626]"
                                    : item.estado === "DUPLICADO"
                                      ? "text-[#ea580c]"
                                      : item.estado === "MODIFICADO"
                                        ? "text-[#1f2937]"
                                        : "text-[#6b7280]"
                                }
                              >
                                {ESTADO_LABEL[item.estado]}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 text-[#1f2937]">{item.codigo}</td>
                            <td className="py-1.5 pr-2 text-[#1f2937]">
                              {item.descripcion}
                              {item.detalle !== null && (
                                <span
                                  className={`ml-2 ${
                                    item.estado === "ERROR" ? "text-[#dc2626]" : "text-[#6b7280]"
                                  }`}
                                >
                                  ({item.detalle})
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums text-[#6b7280]">
                              {renderPrecio(item, "sin")}
                            </td>
                            <td className="py-1.5 text-right tabular-nums whitespace-nowrap">
                              {item.estado === "MODIFICADO" &&
                                item.precio_anterior_con_iva_cts !== null && (
                                  <span className="mr-2 text-[#6b7280] line-through">
                                    {formatMonedaArs(item.precio_anterior_con_iva_cts)}
                                  </span>
                                )}
                              <span className="font-medium text-[#1f2937]">
                                {renderPrecio(item, "con")}
                              </span>
                              {variacion !== null && (
                                <span className={`ml-2 font-medium ${variacion.className}`}>
                                  {variacion.label}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {error !== null && (
          <p className="mt-3 rounded-md bg-[#fef2f2] px-3 py-2 text-sm text-[#dc2626]">{error}</p>
        )}

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#e5e7eb] pt-4">
          <span className="text-xs text-[#6b7280]">
            {preview !== null && pendientesDuplicados > 0
              ? `Faltan resolver ${pendientesDuplicados} filas con código compartido.`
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
