import { useCallback, useEffect, useState } from "react";
import { useContextMenu } from "../../components/ContextMenu";
import { StatusBadge, labelEstadoAmigable } from "../../components/StatusBadge";
import { useToast } from "../../components/ToastProvider";
import { type ObraSelectorItem, listarObrasSelector } from "../../lib/clientesApi";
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
  const [obraId, setObraId] = useState<string>("");
  const [obras, setObras] = useState<ObraSelectorItem[]>([]);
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

  const cargarMovs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const parsedObraId = obraId.length > 0 ? Number(obraId) : undefined;
    const res = await listarMovimientos({
      q: debouncedQuery,
      tipo,
      fechaDesde: desde,
      fechaHasta: hasta,
      ...(parsedObraId !== undefined && Number.isFinite(parsedObraId)
        ? { obraId: parsedObraId }
        : {}),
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
  }, [debouncedQuery, tipo, obraId, desde, hasta, page]);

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
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#111827]">Movimientos</h1>
        <p className="text-sm text-[#4b5563]">
          Historial global paginado y trazabilidad de correcciones.
        </p>
      </header>

      <nav className="flex border-b border-[#d1d5db] bg-[#f9fafb] px-6">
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
                active ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
              }`}
            >
              {id === "movimientos" ? "Historial global" : "Trazabilidad de correcciones"}
              {active && <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />}
            </button>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#d1d5db] px-6 py-3">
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
              className="min-w-[200px] flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#c5171a] focus:outline-none"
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
            <select
              aria-label="Filtrar por tipo de movimiento"
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827]"
            >
              {TIPOS.map((t) => (
                <option key={t || "todos"} value={t}>
                  {t ? labelEstadoAmigable(t) : "Todos los tipos"}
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

      <div className="flex-1 overflow-y-auto px-6">
        {loading && <p className="py-8 text-sm text-[#4b5563]">Cargando registros...</p>}
        {!loading && error !== null && <p className="py-8 text-sm text-[#b91c1c]">{error}</p>}

        {!loading &&
          error === null &&
          tab === "movimientos" &&
          (movs.length === 0 ? (
            <p className="py-10 text-sm text-[#4b5563]">
              No se encontraron movimientos con los filtros actuales.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-3 pr-3 font-semibold">Fecha</th>
                  <th className="py-3 pr-3 font-semibold">Cliente / Obra</th>
                  <th className="py-3 pr-3 font-semibold">Tipo</th>
                  <th className="py-3 pr-3 font-semibold">Detalle</th>
                  <th className="py-3 pr-3 text-right font-semibold">Monto</th>
                  <th className="py-3 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d1d5db]">
                {movs.map((m) => {
                  const entidad = mapEntidad(m);
                  const activo = m.estado === "ACTIVO";
                  const montoColor =
                    m.monto_cts === null
                      ? "text-[#4b5563]"
                      : m.tipo === "PAGO" || m.tipo === "DEVOLUCION"
                        ? "text-[#15803d]"
                        : m.tipo === "ENTREGA_DIRECTA" || m.monto_cts < 0
                          ? "text-[#c2410c]"
                          : "text-[#111827]";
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
                                      descripcion: `${labelEstadoAmigable(m.tipo)}: ${m.detalle}`,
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
                      className={`transition-colors hover:bg-[#e5e7eb]/70 ${activo ? "" : "opacity-60"}`}
                    >
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaCorta(m.fecha)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-[#111827]">{m.cliente_nombre}</p>
                        <p className="text-xs text-[#4b5563]">{m.obra_nombre}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={m.tipo} />
                      </td>
                      <td className="py-2.5 pr-3 text-[#111827]">{m.detalle}</td>
                      <td
                        className={`py-2.5 pr-3 text-right font-medium tabular-nums ${montoColor}`}
                      >
                        {m.monto_cts !== null ? formatMonedaArs(m.monto_cts) : "-"}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge value={m.estado} />
                      </td>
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
            <p className="py-10 text-sm text-[#4b5563]">No se encontraron correcciones.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
                <tr>
                  <th className="py-3 pr-3 font-semibold">Fecha y hora</th>
                  <th className="py-3 pr-3 font-semibold">Acción</th>
                  <th className="py-3 pr-3 font-semibold">Entidad</th>
                  <th className="py-3 pr-3 font-semibold">Motivo</th>
                  <th className="py-3 font-semibold">Equipo</th>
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

      {total > 0 && (
        <div className="flex items-center justify-between border-t border-[#d1d5db] px-6 py-2.5 text-xs text-[#374151]">
          <span className="tabular-nums">{total} registros</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#d1d5db] px-2.5 py-1 text-[#111827] disabled:opacity-40"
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
              className="rounded border border-[#d1d5db] px-2.5 py-1 text-[#111827] disabled:opacity-40"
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
