import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { listarClientes } from "../../lib/clientesApi";
import { getFeatureFlags } from "../../lib/featureFlags";
import { formatFechaCorta, formatMonedaArs, formatQtyMilli } from "../../lib/formatters";
import {
  type AlertasInicioResponse,
  type EntregaListaItem,
  type MovimientoListaItem,
  listarEntregas,
  listarMovimientos,
  obtenerAlertasInicio,
} from "../../lib/operacionesApi";
import { listarProductos } from "../../lib/productosApi";

type InicioTab = "atencion" | "movimientos" | "entregas";

interface InicioViewProps {
  onNavigate: (section: "clientes" | "movimientos" | "entregas" | "productos") => void;
  onOpenObra?: (obraId: number, clienteNombre: string) => void;
}

export function InicioView({ onNavigate, onOpenObra }: InicioViewProps) {
  const showAlertas = getFeatureFlags().panelAlertasInicio;
  const [tab, setTab] = useState<InicioTab>(showAlertas ? "atencion" : "movimientos");
  const [totalClientes, setTotalClientes] = useState<number | null>(null);
  const [totalProductos, setTotalProductos] = useState<number | null>(null);
  const [totalEntregas, setTotalEntregas] = useState<number | null>(null);
  const [ultimosMovs, setUltimosMovs] = useState<MovimientoListaItem[]>([]);
  const [ultimasEntregas, setUltimasEntregas] = useState<EntregaListaItem[]>([]);
  const [alertas, setAlertas] = useState<AlertasInicioResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    const [cli, prod, mov, ent, alertRes] = await Promise.all([
      listarClientes({ page: 1, pageSize: 1 }),
      listarProductos({ page: 1, pageSize: 1 }),
      listarMovimientos({ page: 1, pageSize: 10 }),
      listarEntregas({ page: 1, pageSize: 10 }),
      showAlertas ? obtenerAlertasInicio() : Promise.resolve(null),
    ]);
    if (cli.ok) {
      setTotalClientes(cli.data.total);
    }
    if (prod.ok) {
      setTotalProductos(prod.data.total);
    }
    if (mov.ok) {
      setUltimosMovs(mov.data.items);
    }
    if (ent.ok) {
      setTotalEntregas(ent.data.total);
      setUltimasEntregas(ent.data.items);
    }
    if (alertRes?.ok) {
      setAlertas(alertRes.data);
      const count = alertRes.data.obras_con_deuda.length + alertRes.data.acopios_antiguos.length;
      if (count === 0) {
        setTab("movimientos");
      }
    }
    setLoading(false);
  }, [showAlertas]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const totalAlertas =
    alertas === null ? 0 : alertas.obras_con_deuda.length + alertas.acopios_antiguos.length;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#111827]">Inicio</h1>
        <p className="text-sm text-[#4b5563]">Resumen operativo de Pedemonte Materiales.</p>
      </header>

      <section className="flex flex-wrap divide-y divide-[#d1d5db] border-b border-[#d1d5db] px-6 py-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => onNavigate("clientes")}
          className="pr-8 pb-2 text-left transition-opacity hover:opacity-80 sm:pb-0"
        >
          <p className="text-xs font-medium text-[#4b5563]">Clientes activos</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#111827]">
            {totalClientes ?? "-"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("productos")}
          className="py-2 text-left transition-opacity hover:opacity-80 sm:px-8 sm:py-0"
        >
          <p className="text-xs font-medium text-[#4b5563]">Productos en catálogo</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#111827]">
            {totalProductos ?? "-"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("entregas")}
          className="py-2 text-left transition-opacity hover:opacity-80 sm:px-8 sm:py-0"
        >
          <p className="text-xs font-medium text-[#4b5563]">Entregas registradas</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#111827]">
            {totalEntregas ?? "-"}
          </p>
        </button>

        {showAlertas && (
          <button
            type="button"
            onClick={() => setTab("atencion")}
            className="pt-2 text-left transition-opacity hover:opacity-80 sm:pl-8 sm:pt-0"
          >
            <p className="text-xs font-medium text-[#4b5563]">Pendientes de atención</p>
            <p
              className={`mt-0.5 text-2xl font-semibold tabular-nums ${
                totalAlertas > 0 ? "text-[#b91c1c]" : "text-[#15803d]"
              }`}
            >
              {alertas !== null ? totalAlertas : "-"}
            </p>
          </button>
        )}
      </section>

      <nav
        aria-label="Vistas de inicio"
        className="flex border-b border-[#d1d5db] bg-[#f9fafb] px-6"
      >
        {showAlertas && (
          <button
            type="button"
            onClick={() => setTab("atencion")}
            className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === "atencion" ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
            }`}
          >
            Atención requerida{totalAlertas > 0 ? ` (${totalAlertas})` : ""}
            {tab === "atencion" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("movimientos")}
          className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === "movimientos" ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
          }`}
        >
          Actividad reciente
          {tab === "movimientos" && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("entregas")}
          className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === "entregas" ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
          }`}
        >
          Últimas entregas
          {tab === "entregas" && (
            <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />
          )}
        </button>
      </nav>

      <div className="scroll-stable flex-1 overflow-y-auto px-6 py-5">
        {loading ? (
          <div className="max-w-3xl space-y-2">
            <div className="h-10 animate-pulse rounded bg-[#f3f4f6]" />
            <div className="h-10 animate-pulse rounded bg-[#f3f4f6]" />
            <div className="h-10 animate-pulse rounded bg-[#f3f4f6]" />
          </div>
        ) : tab === "atencion" && showAlertas ? (
          totalAlertas === 0 ? (
            <p className="text-sm text-[#4b5563]">
              Todo al día: no hay obras con deuda pendiente ni acopios sin retiros por más de 90
              días.
            </p>
          ) : (
            <div className="grid max-w-6xl grid-cols-1 gap-8 lg:grid-cols-2">
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#b91c1c]">
                  Obras con deuda o entregas directas pendientes (
                  {alertas?.obras_con_deuda.length ?? 0})
                </h2>
                {alertas === null || alertas.obras_con_deuda.length === 0 ? (
                  <p className="mt-2 border-t border-[#d1d5db] pt-3 text-sm text-[#4b5563]">
                    Sin obras con deuda pendiente.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                    {alertas.obras_con_deuda.map((item) => (
                      <li key={item.obra_id}>
                        <button
                          type="button"
                          onClick={() => onOpenObra?.(item.obra_id, item.cliente_nombre)}
                          className="flex w-full items-center justify-between gap-4 px-2 py-2.5 text-left text-sm transition-colors hover:bg-[#e5e7eb]/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#111827]">
                              {item.obra_nombre}
                            </p>
                            <p className="truncate text-xs text-[#4b5563]">{item.cliente_nombre}</p>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-[#b91c1c]">
                            {formatMonedaArs(item.deuda_total_cts)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#c2410c]">
                  Acopios sin retiros hace +90 días ({alertas?.acopios_antiguos.length ?? 0})
                </h2>
                {alertas === null || alertas.acopios_antiguos.length === 0 ? (
                  <p className="mt-2 border-t border-[#d1d5db] pt-3 text-sm text-[#4b5563]">
                    Todos los acopios tienen movimiento reciente.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                    {alertas.acopios_antiguos.map((item) => (
                      <li key={item.acopio_id}>
                        <button
                          type="button"
                          onClick={() => onOpenObra?.(item.obra_id, item.cliente_nombre)}
                          className="flex w-full items-center justify-between gap-4 px-2 py-2.5 text-left text-sm transition-colors hover:bg-[#e5e7eb]/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#111827]">
                              {item.producto_descripcion} x
                              {formatQtyMilli(item.cantidad_pendiente_m)}
                            </p>
                            <p className="truncate text-xs text-[#4b5563]">
                              {item.obra_nombre} | {item.cliente_nombre}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold tabular-nums text-[#c2410c]">
                            {item.dias_sin_retiro} días
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )
        ) : tab === "movimientos" ? (
          <section className="max-w-4xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-[#4b5563]">Últimos 10 movimientos registrados.</p>
              <button
                type="button"
                onClick={() => onNavigate("movimientos")}
                className="text-xs font-medium text-[#c5171a] hover:underline"
              >
                Ver historial completo
              </button>
            </div>
            {ultimosMovs.length === 0 ? (
              <p className="text-sm text-[#4b5563]">Aún no hay movimientos registrados.</p>
            ) : (
              <ul className="divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                {ultimosMovs.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={m.tipo} />
                        <p className="truncate font-medium text-[#111827]">{m.detalle}</p>
                      </div>
                      <p className="mt-0.5 text-xs text-[#4b5563]">
                        {formatFechaCorta(m.fecha)} | {m.obra_nombre} | {m.cliente_nombre}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums text-[#111827]">
                      {m.monto_cts !== null ? formatMonedaArs(m.monto_cts) : "-"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="max-w-4xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-[#4b5563]">Últimas 10 entregas realizadas.</p>
              <button
                type="button"
                onClick={() => onNavigate("entregas")}
                className="text-xs font-medium text-[#c5171a] hover:underline"
              >
                Ver todas las entregas
              </button>
            </div>
            {ultimasEntregas.length === 0 ? (
              <p className="text-sm text-[#4b5563]">Aún no hay entregas registradas.</p>
            ) : (
              <ul className="divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                {ultimasEntregas.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#111827]">
                        Entrega #{e.id} - {e.obra_nombre}
                      </p>
                      <p className="text-xs text-[#4b5563]">
                        {formatFechaCorta(e.fecha_entrega)} | Retiró: {e.retirador_nombre}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-[#374151]">
                      {e.cantidad_items} {e.cantidad_items === 1 ? "ítem" : "ítems"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
