import { useCallback, useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { useContextMenu } from "../../components/ContextMenu";
import { PaginationBar, getSavedPageSize, savePageSize } from "../../components/PaginationBar";
import { PdfPreviewModal } from "../../components/PdfPreviewModal";
import { StatusBadge } from "../../components/StatusBadge";
import { useToast } from "../../components/ToastProvider";
import { type ObraSelectorItem, listarObrasSelector } from "../../lib/clientesApi";
import {
  copyToClipboard,
  formatFechaCorta,
  formatMonedaArs,
  formatQtyMilli,
} from "../../lib/formatters";
import { abrirWhatsAppUrl, buildWhatsAppUrl, formatearMensajeEntrega } from "../../lib/whatsapp";
import {
  type DetalleCompletoEntrega,
  type EntregaListaItem,
  listarEntregas,
  obtenerEntrega,
} from "../../lib/operacionesApi";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CorreccionModal, type ModoCorreccionModal } from "../obras/CorreccionModal";

export function EntregasView() {
  const { notify } = useToast();
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [obraId, setObraId] = useState<string>("");
  const [obras, setObras] = useState<ObraSelectorItem[]>([]);
  const [pageSize, setPageSize] = useState(() => getSavedPageSize("entregas", 20));
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<EntregaListaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<DetalleCompletoEntrega | null>(null);
  const [correccionModo, setCorreccionModo] = useState<ModoCorreccionModal | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{
    titulo: string;
    path: string;
    filename: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    listarObrasSelector().then((res) => {
      if (active && res.ok) {
        setObras(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    const parsedObraId = obraId.length > 0 ? Number(obraId) : undefined;
    const res = await listarEntregas({
      q: debouncedQuery,
      fechaDesde: desde,
      fechaHasta: hasta,
      ...(parsedObraId !== undefined && Number.isFinite(parsedObraId)
        ? { obraId: parsedObraId }
        : {}),
      page,
      pageSize,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setItems(res.data.items);
    setTotal(res.data.total);
  }, [debouncedQuery, desde, hasta, obraId, page, pageSize]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function verDetalle(id: number) {
    const res = await obtenerEntrega(id);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setDetalle(res.data);
  }

  function abrirRemitoPdf(id: number) {
    setPdfPreview({
      titulo: `Remito de entrega #${id}`,
      path: `/entregas/${id}/pdf`,
      filename: `remito-entrega-${String(id).padStart(6, "0")}.pdf`,
    });
  }

  async function enviarWhatsAppDesdeDetalle(data: DetalleCompletoEntrega) {
    const itemsMsg = [
      ...data.detalles.map((d) => ({
        descripcion: d.producto_descripcion,
        cantidad_m: d.cantidad_m,
      })),
      ...data.entregas_directas.map((ed) => ({
        descripcion: ed.producto_descripcion,
        cantidad_m: ed.cantidad_m,
      })),
    ];
    const msg = formatearMensajeEntrega({
      fecha_entrega: data.entrega.fecha_entrega,
      obra_nombre: data.obra_nombre,
      retirador_nombre: data.entrega.retirador_nombre,
      items: itemsMsg,
    });
    const url = buildWhatsAppUrl(data.cliente_telefono, msg);
    if (url === null) {
      void copyToClipboard(msg);
      notify(
        "El cliente no tiene teléfono válido. Mensaje copiado al portapapeles.",
        "warning",
        4800,
      );
      return;
    }
    const opened = await abrirWhatsAppUrl(url);
    if (!opened) {
      void copyToClipboard(msg);
      notify(
        "No se pudo abrir WhatsApp automáticamente. Mensaje copiado al portapapeles.",
        "warning",
      );
      return;
    }
    notify("Abriendo WhatsApp con el comprobante de entrega.", "info");
  }

  async function enviarWhatsAppEntrega(id: number) {
    const res = await obtenerEntrega(id);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    await enviarWhatsAppDesdeDetalle(res.data);
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#111827]">Entregas</h1>
        <p className="text-sm text-[#4b5563]">
          Historial paginado de retiros de materiales por obra y retirador.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#d1d5db] px-6 py-3">
        <input
          type="search"
          placeholder="Buscar por cliente, obra, retirador o producto"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          className="min-w-[220px] flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#c5171a] focus:outline-none"
        />
        <select
          aria-label="Filtrar por obra"
          value={obraId}
          onChange={(e) => {
            setObraId(e.target.value);
            setPage(1);
          }}
          className="max-w-[240px] rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827]"
        >
          <option value="">Todas las obras</option>
          {obras.map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.nombre} ({o.cliente_nombre})
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Fecha desde"
          value={desde}
          onChange={(e) => {
            setDesde(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827]"
        />
        <input
          type="date"
          aria-label="Fecha hasta"
          value={hasta}
          onChange={(e) => {
            setHasta(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827]"
        />
      </div>

      <div className="scroll-stable flex-1 overflow-y-auto px-6">
        {loading && <p className="py-8 text-sm text-[#4b5563]">Cargando entregas...</p>}
        {!loading && error !== null && <p className="py-8 text-sm text-[#b91c1c]">{error}</p>}
        {!loading && error === null && items.length === 0 && (
          <p className="py-10 text-sm text-[#4b5563]">
            No se encontraron entregas con los filtros actuales.
          </p>
        )}

        {!loading && error === null && items.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
              <tr>
                <th className="py-3 pr-3 font-semibold">N.°</th>
                <th className="py-3 pr-3 font-semibold">Fecha</th>
                <th className="py-3 pr-3 font-semibold">Cliente / Obra</th>
                <th className="py-3 pr-3 font-semibold">Retiró</th>
                <th className="py-3 pr-3 text-right font-semibold">Ítems</th>
                <th className="py-3 pr-3 font-semibold">Estado</th>
                <th className="py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d1d5db]">
              {items.map((ent) => {
                const activa = ent.estado === "CONFIRMADO";
                return (
                  <tr
                    key={ent.id}
                    onContextMenu={(e) =>
                      openMenu(e, [
                        {
                          id: "detalle",
                          label: "Ver detalle",
                          onSelect: () => void verDetalle(ent.id),
                        },
                        {
                          id: "pdf",
                          label: "Generar remito PDF (sin precios)",
                          onSelect: () => abrirRemitoPdf(ent.id),
                        },
                        {
                          id: "whatsapp",
                          label: "Preparar mensaje WhatsApp",
                          onSelect: () => void enviarWhatsAppEntrega(ent.id),
                        },
                        {
                          id: "copiar-dni",
                          label: "Copiar DNI de quien retira",
                          onSelect: () => {
                            void copyToClipboard(ent.retirador_dni);
                            notify("DNI copiado al portapapeles.", "info");
                          },
                        },
                        ...(activa
                          ? [
                              {
                                id: "anular",
                                label: "Anular entrega",
                                danger: true,
                                onSelect: () =>
                                  setCorreccionModo({
                                    kind: "anular",
                                    entidad: "entregas",
                                    id: ent.id,
                                    descripcion: `Entrega #${ent.id} (${ent.obra_nombre})`,
                                  }),
                              },
                            ]
                          : []),
                      ])
                    }
                    className={`transition-colors hover:bg-[#e5e7eb]/70 ${activa ? "" : "opacity-60"}`}
                  >
                    <td className="py-2.5 pr-3 text-xs font-medium tabular-nums text-[#374151]">
                      #{ent.id}
                    </td>
                    <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                      {formatFechaCorta(ent.fecha_entrega)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-[#111827]">{ent.cliente_nombre}</p>
                      <p className="text-xs text-[#4b5563]">{ent.obra_nombre}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="text-[#111827]">{ent.retirador_nombre}</p>
                      <p className="text-xs tabular-nums text-[#4b5563]">DNI {ent.retirador_dni}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-[#111827]">
                      {ent.cantidad_items}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={ent.estado} />
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => abrirRemitoPdf(ent.id)}
                        className="mr-3 text-xs font-medium text-[#374151] hover:text-[#111827]"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void verDetalle(ent.id)}
                        className="text-xs font-medium text-[#c5171a] hover:underline"
                      >
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {total > 0 && (
        <PaginationBar
          total={total}
          itemLabelSingular="entrega"
          itemLabelPlural="entregas"
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            savePageSize("entregas", size);
            setPage(1);
          }}
        />
      )}

      {detalle !== null && (
        <dialog
          open
          aria-modal="true"
          aria-label={`Detalle entrega #${detalle.entrega.id}`}
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 p-4"
        >
          <div className="anim-pop-in w-full max-w-2xl rounded-lg border border-[#d1d5db] bg-white text-[#111827] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#d1d5db] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold">Entrega #{detalle.entrega.id}</h2>
                <p className="text-xs text-[#4b5563]">
                  {detalle.cliente_nombre} | {detalle.obra_nombre} |{" "}
                  {formatFechaCorta(detalle.entrega.fecha_entrega)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void enviarWhatsAppDesdeDetalle(detalle)}
                  className="btn-tactile rounded-md border border-[#25d366] bg-white px-3 py-1.5 text-xs font-medium text-[#15803d] hover:bg-[#f0fdf4]"
                >
                  WhatsApp
                </button>
                <CloseButton onClick={() => setDetalle(null)} />
              </div>
            </div>

            <div className="space-y-4 px-6 py-5 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4b5563]">
                <span>
                  Retiró:{" "}
                  <strong className="text-[#111827]">{detalle.entrega.retirador_nombre}</strong>{" "}
                  (DNI {detalle.entrega.retirador_dni})
                </span>
                <StatusBadge value={detalle.entrega.estado} />
              </div>

              {detalle.detalles.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                    Contra acopios
                  </h3>
                  <ul className="mt-1 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                    {detalle.detalles.map((d) => (
                      <li key={d.id} className="flex justify-between py-2">
                        <span>
                          {d.producto_descripcion} x{formatQtyMilli(d.cantidad_m)} (acopio #
                          {d.acopio_id})
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatMonedaArs(d.subtotal_con_iva_cts)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detalle.entregas_directas.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                    Entregas directas / excedentes
                  </h3>
                  <ul className="mt-1 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                    {detalle.entregas_directas.map((ed) => (
                      <li key={ed.id} className="flex items-center justify-between gap-2 py-2">
                        <span className="flex items-center gap-2">
                          {ed.producto_descripcion} x{formatQtyMilli(ed.cantidad_m)}
                          <StatusBadge value={ed.origen} />
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatMonedaArs(ed.subtotal_con_iva_cts)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </dialog>
      )}

      {correccionModo !== null && (
        <CorreccionModal
          modo={correccionModo}
          onSaved={(msg) => {
            setCorreccionModo(null);
            notify(msg, "success");
            void cargar();
          }}
          onCancel={() => setCorreccionModo(null)}
        />
      )}

      {pdfPreview !== null && (
        <PdfPreviewModal
          titulo={pdfPreview.titulo}
          path={pdfPreview.path}
          filename={pdfPreview.filename}
          onClose={() => setPdfPreview(null)}
        />
      )}
    </div>
  );
}
