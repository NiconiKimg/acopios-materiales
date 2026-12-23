import { useEffect, useMemo, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { StatusBadge } from "../../components/StatusBadge";
import { getFeatureFlags } from "../../lib/featureFlags";
import { formatFechaCorta } from "../../lib/formatters";
import {
  type EntradaHistorialPrecio,
  type Producto,
  formatMonedaArs,
  obtenerHistorialPrecios,
} from "../../lib/productosApi";

interface HistorialPreciosModalProps {
  producto: Producto;
  onClose: () => void;
}

function formatVariacion(actual: number, anterior: number): string {
  if (anterior <= 0) {
    return "-";
  }
  const pct = ((actual - anterior) / anterior) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1).replace(".", ",")}%`;
}

export function HistorialPreciosModal({ producto, onClose }: HistorialPreciosModalProps) {
  const [entries, setEntries] = useState<EntradaHistorialPrecio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const showChart = getFeatureFlags().graficoHistorialPrecios;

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

  // Orden cronológico ascendente para el gráfico y el cálculo de variación.
  const cronologico = useMemo(
    () =>
      [...entries].sort((a, b) => {
        if (a.vigente_desde !== b.vigente_desde) {
          return a.vigente_desde.localeCompare(b.vigente_desde);
        }
        return a.id - b.id;
      }),
    [entries],
  );

  const chart = useMemo(() => {
    if (cronologico.length < 2) {
      return null;
    }
    const width = 560;
    const height = 148;
    const padX = 24;
    const padY = 18;
    const values = cronologico.map((e) => e.precio_con_iva_cts);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(max - min, 1);

    const points = cronologico.map((entry, idx) => {
      const x = padX + (idx / Math.max(cronologico.length - 1, 1)) * (width - padX * 2);
      const y =
        max === min
          ? height / 2
          : padY + (1 - (entry.precio_con_iva_cts - min) / range) * (height - padY * 2);
      return { x, y, entry };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    const first = points[0];
    const last = points[points.length - 1];
    const areaPath =
      first !== undefined && last !== undefined
        ? `${linePath} L ${last.x.toFixed(1)} ${height - padY} L ${first.x.toFixed(1)} ${height - padY} Z`
        : "";
    const variacionTotal =
      first !== undefined && last !== undefined
        ? formatVariacion(last.entry.precio_con_iva_cts, first.entry.precio_con_iva_cts)
        : "-";

    return { width, height, padX, padY, points, linePath, areaPath, min, max, variacionTotal };
  }, [cronologico]);

  const hoveredPoint =
    hoverIdx !== null && chart !== null ? (chart.points[hoverIdx] ?? null) : null;

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="historial-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 px-4"
    >
      <div className="anim-pop-in flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border border-[#d1d5db] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] pb-3">
          <div>
            <h2 id="historial-modal-title" className="text-lg font-semibold text-[#1f2937]">
              Historial de precios
            </h2>
            <p className="text-sm text-[#4b5563]">
              {producto.codigo} | {producto.descripcion}
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <div className="scroll-stable mt-4 flex-1 overflow-y-auto">
          {loading && <p className="py-6 text-sm text-[#4b5563]">Cargando historial...</p>}
          {error !== null && <p className="py-6 text-sm text-[#b91c1c]">{error}</p>}
          {!loading && error === null && entries.length === 0 && (
            <p className="py-6 text-sm text-[#4b5563]">Sin registros de precios anteriores.</p>
          )}

          {!loading && error === null && showChart && chart !== null && (
            <div className="mb-5 rounded-md border border-[#e5e7eb] bg-[#f9fafb] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#374151]">Evolución precio c/IVA</span>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="text-[#4b5563]">
                    Mín: <strong className="text-[#1f2937]">{formatMonedaArs(chart.min)}</strong>
                  </span>
                  <span className="text-[#4b5563]">
                    Máx: <strong className="text-[#1f2937]">{formatMonedaArs(chart.max)}</strong>
                  </span>
                  <span
                    className={`font-semibold ${
                      chart.variacionTotal.startsWith("+")
                        ? "text-[#b91c1c]"
                        : chart.variacionTotal.startsWith("-")
                          ? "text-[#15803d]"
                          : "text-[#374151]"
                    }`}
                  >
                    Total: {chart.variacionTotal}
                  </span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-36 w-full"
                role="img"
                aria-label="Gráfico de evolución de precios"
              >
                <line
                  x1={chart.padX}
                  y1={chart.height - chart.padY}
                  x2={chart.width - chart.padX}
                  y2={chart.height - chart.padY}
                  stroke="#d1d5db"
                  strokeWidth="1"
                />
                <path d={chart.areaPath} fill="#c5171a" fillOpacity="0.1" />
                <path
                  d={chart.linePath}
                  fill="none"
                  stroke="#c5171a"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {chart.points.map((pt, idx) => (
                  <circle
                    key={pt.entry.id}
                    cx={pt.x}
                    cy={pt.y}
                    r={hoverIdx === idx ? 5.5 : 3.8}
                    fill={hoverIdx === idx ? "#c5171a" : "#ffffff"}
                    stroke="#c5171a"
                    strokeWidth="2"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                  />
                ))}
              </svg>

              <p className="mt-1 min-h-[16px] text-center text-xs tabular-nums text-[#374151]">
                {hoveredPoint !== null
                  ? `${formatFechaCorta(hoveredPoint.entry.vigente_desde)}: ${formatMonedaArs(hoveredPoint.entry.precio_con_iva_cts)}`
                  : "Pasá el cursor sobre un punto para ver fecha y precio exacto."}
              </p>
            </div>
          )}

          {!loading && error === null && entries.length > 0 && (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#d1d5db] text-xs font-semibold text-[#374151]">
                <tr>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Origen</th>
                  <th className="py-2 pr-3 text-right">Precio s/IVA</th>
                  <th className="py-2 pr-3 text-right">Precio c/IVA</th>
                  <th className="py-2 text-right">Var. %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {entries.map((entry) => {
                  const cronoIdx = cronologico.findIndex((c) => c.id === entry.id);
                  const prev = cronoIdx > 0 ? cronologico[cronoIdx - 1] : undefined;
                  const varStr =
                    prev !== undefined
                      ? formatVariacion(entry.precio_con_iva_cts, prev.precio_con_iva_cts)
                      : "-";
                  const varClass = varStr.startsWith("+")
                    ? "text-[#b91c1c]"
                    : varStr.startsWith("-")
                      ? "text-[#15803d]"
                      : "text-[#4b5563]";
                  return (
                    <tr key={entry.id} className="transition-colors hover:bg-[#f3f4f6]">
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaCorta(entry.vigente_desde)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={entry.origen} />
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-[#4b5563]">
                        {formatMonedaArs(entry.precio_sin_iva_cts)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium tabular-nums text-[#1f2937]">
                        {formatMonedaArs(entry.precio_con_iva_cts)}
                      </td>
                      <td
                        className={`py-2.5 text-right text-xs font-medium tabular-nums ${varClass}`}
                      >
                        {varStr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </dialog>
  );
}
