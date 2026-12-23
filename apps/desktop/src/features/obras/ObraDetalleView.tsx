import { useCallback, useEffect, useState } from "react";
import { useContextMenu } from "../../components/ContextMenu";
import { PdfPreviewModal } from "../../components/PdfPreviewModal";
import { StatusBadge } from "../../components/StatusBadge";
import { useToast } from "../../components/ToastProvider";
import {
  copyToClipboard,
  formatFechaCorta,
  formatFechaHora,
  formatMonedaArs,
  formatQtyMilli,
} from "../../lib/formatters";
import {
  abrirWhatsAppUrl,
  buildWhatsAppUrl,
  formatearMensajeResumenObra,
} from "../../lib/whatsapp";
import {
  type Acopio,
  type EntidadOperacion,
  type MovimientoResumen,
  type Pago,
  type RegistroCorreccion,
  type ResumenObra,
  listarCorrecciones,
  obtenerResumenObra,
} from "../../lib/operacionesApi";
import { CorreccionModal, type ModoCorreccionModal } from "./CorreccionModal";
import { RegistrarAcopioModal } from "./RegistrarAcopioModal";
import { RegistrarEntregaModal } from "./RegistrarEntregaModal";
import { RegistrarPagoModal } from "./RegistrarPagoModal";

type ObraTab = "acopios" | "pagos" | "movimientos" | "trazabilidad";

type ModalState =
  | { kind: "none" }
  | { kind: "nuevo-acopio" }
  | { kind: "nuevo-pago" }
  | { kind: "editar-pago"; pago: Pago }
  | { kind: "nueva-entrega"; acopio?: Acopio }
  | { kind: "correccion"; modo: ModoCorreccionModal };

interface ObraDetalleViewProps {
  obraId: number;
  clienteNombre: string;
  clienteDni?: string;
  clienteTelefono?: string;
  onBack: () => void;
}

const TABS: ReadonlyArray<{ id: ObraTab; label: string }> = [
  { id: "acopios", label: "Acopios" },
  { id: "pagos", label: "Pagos" },
  { id: "movimientos", label: "Movimientos" },
  { id: "trazabilidad", label: "Trazabilidad" },
];

function mapRefEntidad(mov: MovimientoResumen): EntidadOperacion | null {
  if (mov.tipo === "AJUSTE") {
    return "ajustes";
  }
  if (mov.ref_entidad === "pagos_aportes") {
    return "pagos";
  }
  if (mov.ref_entidad === "acopios") {
    return "acopios";
  }
  if (mov.ref_entidad === "entregas") {
    return "entregas";
  }
  if (mov.ref_entidad === "entregas_directas") {
    return "entregas_directas";
  }
  return null;
}

export function ObraDetalleView({
  obraId,
  clienteNombre,
  clienteDni = "",
  clienteTelefono = "",
  onBack,
}: ObraDetalleViewProps) {
  const { notify } = useToast();
  const { openMenu } = useContextMenu();
  const [resumen, setResumen] = useState<ResumenObra | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ObraTab>("acopios");
  const [correcciones, setCorrecciones] = useState<RegistroCorreccion[]>([]);
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [balancePulseKey, setBalancePulseKey] = useState(0);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{
    titulo: string;
    path: string;
    filename: string;
  } | null>(null);

  const cargarResumen = useCallback(
    async (withPulse = false) => {
      setLoading(true);
      setError(null);
      const res = await obtenerResumenObra(obraId);
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResumen(res.data);
      if (withPulse) {
        setBalancePulseKey((k) => k + 1);
      }
    },
    [obraId],
  );

  const cargarCorrecciones = useCallback(async () => {
    const res = await listarCorrecciones({ page: 1, pageSize: 50 });
    if (res.ok) {
      setCorrecciones(res.data.items);
    }
  }, []);

  useEffect(() => {
    void cargarResumen(false);
  }, [cargarResumen]);

  useEffect(() => {
    if (tab === "trazabilidad") {
      void cargarCorrecciones();
    }
  }, [tab, cargarCorrecciones]);

  function flashRow(key: string) {
    setFlashKey(key);
    window.setTimeout(() => {
      setFlashKey((current) => (current === key ? null : current));
    }, 1250);
  }

  function handleOperacionGuardada(mensaje: string, rowKey?: string) {
    setModal({ kind: "none" });
    notify(mensaje, "success");
    if (rowKey !== undefined) {
      flashRow(rowKey);
    }
    void cargarResumen(true);
    if (tab === "trazabilidad") {
      void cargarCorrecciones();
    }
  }

  function abrirPdf(titulo: string, path: string, filename: string) {
    setPdfPreview({ titulo, path, filename });
  }

  function handleCompartirWhatsApp() {
    if (resumen === null) {
      return;
    }
    const acopiosPendientes = resumen.acopios
      .filter((a) => a.estado === "VIGENTE" && a.cantidad_pendiente_m > 0)
      .map((a) => ({
        descripcion: a.producto_descripcion,
        cantidad_pendiente_m: a.cantidad_pendiente_m,
      }));
    const mensaje = formatearMensajeResumenObra({
      obra_nombre: resumen.obra.nombre,
      saldo_acopios_cts: resumen.saldo_acopios_cts,
      saldo_entregas_directas_cts: resumen.saldo_entregas_directas_cts,
      acopios_pendientes: acopiosPendientes,
    });
    const url = buildWhatsAppUrl(clienteTelefono, mensaje);
    if (url === null) {
      void copyToClipboard(mensaje);
      notify("El cliente no tiene teléfono válido. Mensaje copiado al portapapeles.", "warning");
      return;
    }
    void abrirWhatsAppUrl(url).then((opened) => {
      if (!opened) {
        void copyToClipboard(mensaje);
        notify(
          "No se pudo abrir WhatsApp automáticamente. Mensaje copiado al portapapeles.",
          "warning",
        );
      } else {
        notify("Abriendo WhatsApp con el resumen de cuenta.", "info");
      }
    });
  }

  if (loading && resumen === null) {
    return (
      <div className="flex h-full flex-col bg-white p-6">
        <div className="h-6 w-48 animate-pulse rounded bg-[#f3f4f6]" />
        <div className="mt-4 h-16 w-full animate-pulse rounded bg-[#f3f4f6]" />
        <div className="mt-6 h-48 w-full animate-pulse rounded bg-[#f3f4f6]" />
      </div>
    );
  }

  if (error !== null || resumen === null) {
    return (
      <div className="flex h-full flex-col items-start justify-center bg-white px-8">
        <p className="text-sm text-[#dc2626]">{error ?? "No se pudo cargar la obra."}</p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onBack}
            className="btn-tactile rounded-md border border-[#e5e7eb] px-3 py-1.5 text-sm text-[#1f2937]"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={() => void cargarResumen(false)}
            className="btn-tactile rounded-md bg-[#c5171a] px-3 py-1.5 text-sm text-white"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const acopiosVigentes = resumen.acopios.filter((a) => a.estado === "VIGENTE");
  const saldoAcopiosNegativo = resumen.saldo_acopios_cts < 0;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-1 text-xs font-medium text-[#4b5563] hover:text-[#111827]"
            >
              Volver a {clienteNombre}
            </button>
            <h1 className="text-xl font-semibold text-[#111827]">{resumen.obra.nombre}</h1>
            <p className="text-sm text-[#4b5563]">{resumen.obra.direccion}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModal({ kind: "nuevo-acopio" })}
              className="btn-tactile rounded-md bg-[#c5171a] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
            >
              Nuevo acopio
            </button>
            <button
              type="button"
              onClick={() => setModal({ kind: "nuevo-pago" })}
              className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-[#f3f4f6]"
            >
              Registrar pago
            </button>
            <button
              type="button"
              onClick={() => setModal({ kind: "nueva-entrega" })}
              className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-[#f3f4f6]"
            >
              Registrar entrega
            </button>
            <button
              type="button"
              onClick={() =>
                abrirPdf(
                  `Estado de cuenta - ${resumen.obra.nombre}`,
                  `/obras/${obraId}/resumen/pdf`,
                  `estado-cuenta-obra-${obraId}.pdf`,
                )
              }
              className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-[#f3f4f6]"
            >
              Resumen PDF
            </button>
            <button
              type="button"
              onClick={handleCompartirWhatsApp}
              className="btn-tactile rounded-md border border-[#25d366] bg-white px-3.5 py-2 text-sm font-medium text-[#15803d] hover:bg-[#f0fdf4]"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setModal({ kind: "correccion", modo: { kind: "ajuste", obraId } })}
              className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3.5 py-2 text-sm font-medium text-[#374151] hover:bg-[#f3f4f6] hover:text-[#111827]"
            >
              Ajuste manual
            </button>
          </div>
        </div>

        <div
          key={balancePulseKey}
          className="anim-balance-pulse mt-4 flex flex-wrap divide-y divide-[#d1d5db] border-t border-[#d1d5db] pt-3 sm:divide-x sm:divide-y-0"
        >
          <div className="pr-8 pb-2 sm:pb-0">
            <p className="text-xs font-medium text-[#4b5563]">Saldo de acopios</p>
            <p
              className={`mt-0.5 text-lg font-semibold tabular-nums ${
                saldoAcopiosNegativo ? "text-[#b91c1c]" : "text-[#15803d]"
              }`}
            >
              {formatMonedaArs(resumen.saldo_acopios_cts)}
            </p>
            <p className="text-[11px] text-[#4b5563]">
              {saldoAcopiosNegativo ? "Deuda en cuenta de acopios" : "A favor o al día"}
            </p>
          </div>

          <div className="pt-2 sm:pt-0 sm:pl-8">
            <p className="text-xs font-medium text-[#4b5563]">Entregas directas / deuda</p>
            <p
              className={`mt-0.5 text-lg font-semibold tabular-nums ${
                resumen.saldo_entregas_directas_cts > 0 ? "text-[#c2410c]" : "text-[#111827]"
              }`}
            >
              {formatMonedaArs(resumen.saldo_entregas_directas_cts)}
            </p>
            <p className="text-[11px] text-[#4b5563]">Cuenta separada de acopios</p>
          </div>
        </div>
      </header>

      <nav
        aria-label="Secciones de la obra"
        className="flex border-b border-[#d1d5db] bg-[#f9fafb] px-6"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
              }`}
            >
              {t.label}
              {active && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a] transition-all" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="scroll-stable flex-1 overflow-y-auto px-6 py-4">
        {tab === "acopios" &&
          (resumen.acopios.length === 0 ? (
            <p className="py-8 text-sm text-[#4b5563]">
              Esta obra todavía no tiene acopios registrados.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Fecha</th>
                  <th className="py-2.5 pr-3 font-semibold">Producto</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Comprado</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Entregado</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Pendiente</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Precio fijo c/IVA</th>
                  <th className="py-2.5 pr-3 font-semibold">Estado</th>
                  <th className="py-2.5 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d1d5db]">
                {resumen.acopios.map((ac) => {
                  const rowKey = `ac-${ac.id}`;
                  const anulado = ac.estado === "ANULADO";
                  return (
                    <tr
                      key={ac.id}
                      onContextMenu={(e) =>
                        openMenu(e, [
                          ...(ac.estado === "VIGENTE"
                            ? [
                                {
                                  id: "entregar",
                                  label: "Registrar entrega de este acopio",
                                  onSelect: () => setModal({ kind: "nueva-entrega", acopio: ac }),
                                },
                              ]
                            : []),
                          {
                            id: "pdf-acopio",
                            label: "Generar comprobante PDF",
                            onSelect: () =>
                              abrirPdf(
                                `Comprobante de acopio #${ac.id}`,
                                `/acopios/${ac.id}/pdf`,
                                `comprobante-acopio-${String(ac.id).padStart(6, "0")}.pdf`,
                              ),
                          },
                          ...(!anulado
                            ? [
                                {
                                  id: "devolucion",
                                  label: "Devolver material (precio original)",
                                  onSelect: () =>
                                    setModal({
                                      kind: "correccion",
                                      modo: { kind: "devolucion", acopio: ac },
                                    }),
                                },
                                {
                                  id: "cambio",
                                  label: "Cambiar material",
                                  onSelect: () =>
                                    setModal({
                                      kind: "correccion",
                                      modo: { kind: "cambio", acopio: ac },
                                    }),
                                },
                                {
                                  id: "anular",
                                  label: "Anular acopio",
                                  danger: true,
                                  onSelect: () =>
                                    setModal({
                                      kind: "correccion",
                                      modo: {
                                        kind: "anular",
                                        entidad: "acopios",
                                        id: ac.id,
                                        descripcion: `Acopio #${ac.id} (${ac.producto_descripcion})`,
                                      },
                                    }),
                                },
                              ]
                            : [
                                {
                                  id: "traza",
                                  label: "Ver trazabilidad",
                                  onSelect: () => setTab("trazabilidad"),
                                },
                              ]),
                        ])
                      }
                      className={`transition-colors hover:bg-[#e5e7eb]/70 ${
                        anulado ? "opacity-60" : ""
                      } ${flashKey === rowKey ? "anim-row-flash" : ""}`}
                    >
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaCorta(ac.fecha)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-[#111827]">
                          {ac.producto_descripcion}
                        </span>
                        <span className="ml-2 text-xs text-[#4b5563]">{ac.producto_codigo}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#111827]">
                        {formatQtyMilli(ac.cantidad_comprometida_m)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#374151]">
                        {formatQtyMilli(ac.cantidad_entregada_m)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#c2410c]">
                        {formatQtyMilli(ac.cantidad_pendiente_m)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#111827]">
                        {formatMonedaArs(ac.precio_apl_con_iva_cts)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={ac.estado} />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {!anulado && (
                          <>
                            {ac.estado === "VIGENTE" && (
                              <button
                                type="button"
                                onClick={() => setModal({ kind: "nueva-entrega", acopio: ac })}
                                className="mr-3 text-xs font-medium text-[#c5171a] hover:underline"
                              >
                                Entregar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  kind: "correccion",
                                  modo: { kind: "devolucion", acopio: ac },
                                })
                              }
                              className="mr-3 text-xs font-medium text-[#374151] hover:text-[#111827]"
                            >
                              Devolver
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  kind: "correccion",
                                  modo: {
                                    kind: "anular",
                                    entidad: "acopios",
                                    id: ac.id,
                                    descripcion: `Acopio #${ac.id} (${ac.producto_descripcion})`,
                                  },
                                })
                              }
                              className="text-xs font-medium text-[#b91c1c] hover:underline"
                            >
                              Anular
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {tab === "pagos" &&
          (resumen.pagos.length === 0 ? (
            <p className="py-8 text-sm text-[#4b5563]">
              Esta obra todavía no tiene pagos registrados.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Fecha</th>
                  <th className="py-2.5 pr-3 font-semibold">Medio</th>
                  <th className="py-2.5 pr-3 font-semibold">Recibo</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Monto total</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">
                    Saldo disponible del pago
                  </th>
                  <th className="py-2.5 pr-3 font-semibold">Estado</th>
                  <th className="py-2.5 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d1d5db]">
                {resumen.pagos.map((p) => {
                  const rowKey = `pago-${p.id}`;
                  const activo = p.estado === "CONFIRMADO";
                  return (
                    <tr
                      key={p.id}
                      onContextMenu={(e) =>
                        openMenu(
                          e,
                          activo
                            ? [
                                {
                                  id: "pdf-pago",
                                  label: "Generar recibo PDF",
                                  onSelect: () =>
                                    abrirPdf(
                                      `Recibo de pago #${p.id}`,
                                      `/pagos/${p.id}/pdf`,
                                      `recibo-pago-${String(p.id).padStart(6, "0")}.pdf`,
                                    ),
                                },
                                {
                                  id: "editar",
                                  label: "Modificar pago",
                                  onSelect: () => setModal({ kind: "editar-pago", pago: p }),
                                },
                                {
                                  id: "anular",
                                  label: "Anular pago",
                                  danger: true,
                                  onSelect: () =>
                                    setModal({
                                      kind: "correccion",
                                      modo: {
                                        kind: "anular",
                                        entidad: "pagos",
                                        id: p.id,
                                        descripcion: `Pago #${p.id} (${formatMonedaArs(p.monto_total_cts)})`,
                                      },
                                    }),
                                },
                              ]
                            : [
                                {
                                  id: "traza",
                                  label: "Ver trazabilidad",
                                  onSelect: () => setTab("trazabilidad"),
                                },
                              ],
                        )
                      }
                      className={`transition-colors hover:bg-[#e5e7eb]/70 ${
                        activo ? "" : "opacity-60"
                      } ${flashKey === rowKey ? "anim-row-flash" : ""}`}
                    >
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaCorta(p.fecha_pago)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={p.medio_pago} />
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-[#374151]">
                        {p.numero_recibo ?? "-"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#15803d]">
                        {formatMonedaArs(p.monto_total_cts)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#374151]">
                        {formatMonedaArs(p.monto_remanente_cts)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={p.estado} />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {activo && (
                          <>
                            <button
                              type="button"
                              onClick={() => setModal({ kind: "editar-pago", pago: p })}
                              className="mr-3 text-xs font-medium text-[#374151] hover:text-[#111827]"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  kind: "correccion",
                                  modo: {
                                    kind: "revertir",
                                    entidad: "pagos",
                                    id: p.id,
                                    descripcion: `Pago #${p.id} (${formatMonedaArs(p.monto_total_cts)})`,
                                  },
                                })
                              }
                              className="text-xs font-medium text-[#b91c1c] hover:underline"
                            >
                              Revertir
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {tab === "movimientos" &&
          (resumen.movimientos.length === 0 ? (
            <p className="py-8 text-sm text-[#4b5563]">No hay movimientos en esta obra.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Fecha</th>
                  <th className="py-2.5 pr-3 font-semibold">Tipo</th>
                  <th className="py-2.5 pr-3 font-semibold">Detalle</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Monto</th>
                  <th className="py-2.5 pr-3 font-semibold">Estado</th>
                  <th className="py-2.5 font-semibold">Equipo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d1d5db]">
                {resumen.movimientos.map((mov) => {
                  const entidad = mapRefEntidad(mov);
                  const activo = mov.estado === "ACTIVO";
                  const montoColor =
                    mov.monto_cts === null
                      ? "text-[#4b5563]"
                      : mov.tipo === "PAGO" || mov.tipo === "DEVOLUCION"
                        ? "text-[#15803d]"
                        : mov.tipo === "ENTREGA_DIRECTA" || mov.monto_cts < 0
                          ? "text-[#c2410c]"
                          : "text-[#111827]";
                  return (
                    <tr
                      key={mov.id}
                      onContextMenu={(e) =>
                        openMenu(
                          e,
                          activo && entidad !== null
                            ? [
                                {
                                  id: "anular",
                                  label: "Anular operación",
                                  danger: true,
                                  onSelect: () =>
                                    setModal({
                                      kind: "correccion",
                                      modo: {
                                        kind: "anular",
                                        entidad,
                                        id: mov.tipo === "AJUSTE" ? mov.id : mov.ref_id,
                                        descripcion: `${mov.tipo}: ${mov.detalle}`,
                                      },
                                    }),
                                },
                                {
                                  id: "traza",
                                  label: "Ver trazabilidad",
                                  onSelect: () => setTab("trazabilidad"),
                                },
                              ]
                            : [
                                {
                                  id: "traza",
                                  label: "Ver trazabilidad",
                                  onSelect: () => setTab("trazabilidad"),
                                },
                              ],
                        )
                      }
                      className={`transition-colors hover:bg-[#e5e7eb]/70 ${
                        activo ? "" : "opacity-60"
                      }`}
                    >
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaCorta(mov.fecha)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={mov.tipo} />
                      </td>
                      <td className="py-2.5 pr-3 text-[#111827]">{mov.detalle}</td>
                      <td
                        className={`py-2.5 pr-3 text-right font-medium tabular-nums ${montoColor}`}
                      >
                        {mov.monto_cts !== null ? formatMonedaArs(mov.monto_cts) : "-"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={mov.estado} />
                      </td>
                      <td className="py-2.5 text-xs text-[#4b5563]">{mov.equipo}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {tab === "trazabilidad" &&
          (correcciones.length === 0 ? (
            <p className="py-8 text-sm text-[#4b5563]">No hay correcciones registradas aún.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Fecha y hora</th>
                  <th className="py-2.5 pr-3 font-semibold">Acción</th>
                  <th className="py-2.5 pr-3 font-semibold">Operación</th>
                  <th className="py-2.5 pr-3 font-semibold">Motivo</th>
                  <th className="py-2.5 font-semibold">Equipo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d1d5db]">
                {correcciones.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-[#e5e7eb]/70">
                    <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                      {formatFechaHora(c.fecha_hora)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={c.accion} />
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-[#374151]">
                      {c.entidad} #{c.entidad_id}
                    </td>
                    <td className="py-2.5 pr-3 text-[#111827]">{c.motivo}</td>
                    <td className="py-2.5 text-xs text-[#4b5563]">{c.equipo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </div>

      {modal.kind === "nuevo-acopio" && (
        <RegistrarAcopioModal
          obraId={obraId}
          onSaved={(msg, advertencia) => {
            setModal({ kind: "none" });
            notify(msg, "success");
            if (advertencia !== null) {
              notify(advertencia, "warning", 5200);
            }
            void cargarResumen(true);
          }}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "nuevo-pago" && (
        <RegistrarPagoModal
          obraId={obraId}
          onSaved={(msg, pagoId) => handleOperacionGuardada(msg, `pago-${pagoId}`)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "editar-pago" && (
        <RegistrarPagoModal
          obraId={obraId}
          pagoEditar={modal.pago}
          onSaved={(msg, pagoId) => handleOperacionGuardada(msg, `pago-${pagoId}`)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "nueva-entrega" && (
        <RegistrarEntregaModal
          obraId={obraId}
          clienteNombre={clienteNombre}
          {...(clienteDni.trim().length > 0 ? { clienteDni } : {})}
          acopiosVigentes={acopiosVigentes}
          {...(modal.acopio !== undefined ? { acopioInicial: modal.acopio } : {})}
          onSaved={(msg, advertencias) => {
            setModal({ kind: "none" });
            notify(msg, "success");
            for (const adv of advertencias) {
              notify(adv, "warning", 5200);
            }
            void cargarResumen(true);
          }}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "correccion" && (
        <CorreccionModal
          modo={modal.modo}
          onSaved={(msg) => handleOperacionGuardada(msg)}
          onCancel={() => setModal({ kind: "none" })}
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
