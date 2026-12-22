import { useCallback, useEffect, useState } from "react";
import { useContextMenu } from "../../components/ContextMenu";
import { useToast } from "../../components/ToastProvider";
import {
  copyToClipboard,
  formatFechaCorta,
  formatFechaHora,
  formatMonedaArs,
} from "../../lib/formatters";
import {
  type EntidadOperacion,
  type MovimientoListaItem,
  type RegistroCorreccion,
  listarCorrecciones,
  listarMovimientos,
} from "../../lib/operacionesApi";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CorreccionModal, type ModoCorreccionModal } from "../obras/CorreccionModal";

type MovTab = "movimientos" | "trazabilidad";
const PAGE_SIZE = 25;

const TIPOS = [
  "",
  "ACOPIO",
  "PAGO",
  "ENTREGA",
  "ENTREGA_DIRECTA",
  "DEVOLUCION",
  "CAMBIO",
  "AJUSTE",
  "ANULACION",
  "REVERSION",
];

function mapEntidad(mov: MovimientoListaItem): EntidadOperacion | null {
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

export function MovimientosView() {
  const { notify } = useToast();
  const { openMenu } = useContextMenu();
  const [tab, setTab] = useState<MovTab>("movimientos");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [tipo, setTipo] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [page, setPage] = useState(1);
  const [movs, setMovs] = useState<MovimientoListaItem[]>([]);
  const [totalMovs, setTotalMovs] = useState(0);
  const [correcciones, setCorrecciones] = useState<RegistroCorreccion[]>([]);
  const [totalCorr, setTotalCorr] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [correccionModo, setCorreccionModo] = useState<ModoCorreccionModal | null>(null);

  const cargarMovs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await listarMovimientos({
      q: debouncedQuery,
      tipo,
      fechaDesde: desde,
      fechaHasta: hasta,
      page,
      pageSize: PAGE_SIZE,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setMovs(res.data.items);
    setTotalMovs(res.data.total);
  }, [debouncedQuery, tipo, desde, hasta, page]);

  const cargarCorrecciones = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await listarCorrecciones({
      fechaDesde: desde,
      fechaHasta: hasta,
      page,
      pageSize: PAGE_SIZE,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setCorrecciones(res.data.items);
    setTotalCorr(res.data.total);
  }, [desde, hasta, page]);

  useEffect(() => {
    if (tab === "movimientos") {
      void cargarMovs();
    } else {
      void cargarCorrecciones();
    }
  }, [tab, cargarMovs, cargarCorrecciones]);

  const total = tab === "movimientos" ? totalMovs : totalCorr;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-[#e5e7eb] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#1f2937]">Movimientos</h1>
        <p className="text-sm text-[#6b7280]">
          Historial global paginado y trazabilidad de correcciones.
        </p>
      </header>

      <nav className="flex border-b border-[#e5e7eb] bg-[#f9fafb] px-6">
        {(["movimientos", "trazabilidad"] as const).map((id) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setPage(1);
              }}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-[#c5171a]" : "text-[#6b7280] hover:text-[#1f2937]"
              }`}
            >
              {id === "movimientos" ? "Historial global" : "Trazabilidad de correcciones"}
              {active && <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />}
            </button>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#e5e7eb] px-6 py-3">
        {tab === "movimientos" && (
          <>
            <input
              type="search"
              placeholder="Buscar por cliente, obra o detalle"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="min-w-[200px] flex-1 rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-sm focus:border-[#c5171a] focus:outline-none"
            />
            <select
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-sm"
            >
              {TIPOS.map((t) => (
                <option key={t || "todos"} value={t}>
                  {t || "Todos los tipos"}
                </option>
              ))}
            </select>
          </>
        )}
        <input
          type="date"
          aria-label="Fecha desde"
          value={desde}
          onChange={(e) => {
            setDesde(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-sm"
        />
        <input
          type="date"
          aria-label="Fecha hasta"
          value={hasta}
          onChange={(e) => {
            setHasta(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-sm"
        />
      </div>

      <div className="flex-1 overflow-y-auto px-6">
        {loading && <p className="py-8 text-sm text-[#6b7280]">Cargando registros...</p>}
        {!loading && error !== null && <p className="py-8 text-sm text-[#dc2626]">{error}</p>}

        {!loading &&
          error === null &&
          tab === "movimientos" &&
          (movs.length === 0 ? (
            <p className="py-10 text-sm text-[#6b7280]">
              No se encontraron movimientos con los filtros actuales.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280]">
                <tr>
                  <th className="py-3 pr-3 font-medium">Fecha</th>
                  <th className="py-3 pr-3 font-medium">Cliente / Obra</th>
                  <th className="py-3 pr-3 font-medium">Tipo</th>
                  <th className="py-3 pr-3 font-medium">Detalle</th>
                  <th className="py-3 pr-3 text-right font-medium">Monto</th>
                  <th className="py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {movs.map((m) => {
                  const entidad = mapEntidad(m);
                  const activo = m.estado === "ACTIVO";
                  return (
                    <tr
                      key={m.id}
                      onContextMenu={(e) =>
                        openMenu(e, [
                          ...(m.monto_cts !== null
                            ? [
                                {
                                  id: "copiar-monto",
                                  label: "Copiar monto",
                                  onSelect: () => {
                                    void copyToClipboard(formatMonedaArs(m.monto_cts ?? 0));
                                    notify("Monto copiado al portapapeles.", "info");
                                  },
                                },
                              ]
                            : []),
                          ...(activo && entidad !== null
                            ? [
                                {
                                  id: "anular",
                                  label: "Anular operación",
                                  danger: true,
                                  onSelect: () =>
                                    setCorreccionModo({
                                      kind: "anular",
                                      entidad,
                                      id: m.tipo === "AJUSTE" ? m.id : m.ref_id,
                                      descripcion: `${m.tipo}: ${m.detalle}`,
                                    }),
                                },
                              ]
                            : []),
                          {
                            id: "ver-traza",
                            label: "Ver trazabilidad",
                            onSelect: () => setTab("trazabilidad"),
                          },
                        ])
                      }
                      className={`transition-colors hover:bg-[#eceef1] ${activo ? "" : "opacity-55"}`}
                    >
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#6b7280]">
                        {formatFechaCorta(m.fecha)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-[#1f2937]">{m.cliente_nombre}</p>
                        <p className="text-xs text-[#6b7280]">{m.obra_nombre}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-medium">{m.tipo}</td>
                      <td className="py-2.5 pr-3">{m.detalle}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {m.monto_cts !== null ? formatMonedaArs(m.monto_cts) : "-"}
                      </td>
                      <td className="py-2.5 text-xs">{m.estado}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {!loading &&
          error === null &&
          tab === "trazabilidad" &&
          (correcciones.length === 0 ? (
            <p className="py-10 text-sm text-[#6b7280]">No se encontraron correcciones.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280]">
                <tr>
                  <th className="py-3 pr-3 font-medium">Fecha y hora</th>
                  <th className="py-3 pr-3 font-medium">Acción</th>
                  <th className="py-3 pr-3 font-medium">Entidad</th>
                  <th className="py-3 pr-3 font-medium">Motivo</th>
                  <th className="py-3 font-medium">Equipo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {correcciones.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-[#eceef1]">
                    <td className="py-2.5 pr-3 text-xs tabular-nums text-[#6b7280]">
                      {formatFechaHora(c.fecha_hora)}
                    </td>
                    <td className="py-2.5 pr-3 text-xs font-medium">{c.accion}</td>
                    <td className="py-2.5 pr-3 text-xs text-[#6b7280]">
                      {c.entidad} #{c.entidad_id}
                    </td>
                    <td className="py-2.5 pr-3">{c.motivo}</td>
                    <td className="py-2.5 text-xs text-[#6b7280]">{c.equipo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between border-t border-[#e5e7eb] px-6 py-2.5 text-xs text-[#6b7280]">
          <span className="tabular-nums">{total} registros</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#e5e7eb] px-2.5 py-1 text-[#1f2937] disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-[#e5e7eb] px-2.5 py-1 text-[#1f2937] disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {correccionModo !== null && (
        <CorreccionModal
          modo={correccionModo}
          onSaved={(msg) => {
            setCorreccionModo(null);
            notify(msg, "success");
            void cargarMovs();
          }}
          onCancel={() => setCorreccionModo(null)}
        />
      )}
    </div>
  );
}
