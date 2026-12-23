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

interface InicioViewProps {
  onNavigate: (section: "clientes" | "movimientos" | "entregas" | "productos") => void;
  onOpenObra?: (obraId: number, clienteNombre: string) => void;
}

export function InicioView({ onNavigate, onOpenObra }: InicioViewProps) {
  const showAlertas = getFeatureFlags().panelAlertasInicio;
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
      listarMovimientos({ page: 1, pageSize: 8 }),
      listarEntregas({ page: 1, pageSize: 6 }),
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
    }
    setLoading(false);
  }, [showAlertas]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white">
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
          className="pt-2 text-left transition-opacity hover:opacity-80 sm:pl-8 sm:pt-0"
        >
          <p className="text-xs font-medium text-[#4b5563]">Entregas registradas</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#111827]">
            {totalEntregas ?? "-"}
          </p>
        </button>
      </section>

      {showAlertas &&
        alertas !== null &&
        (alertas.obras_con_deuda.length > 0 || alertas.acopios_antiguos.length > 0) && (
          <div className="grid grid-cols-1 divide-y divide-[#d1d5db] border-b border-[#d1d5db] bg-[#f9fafb] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <section className="px-6 py-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#b91c1c]">
                Obras con deuda o entregas directas pendientes ({alertas.obras_con_deuda.length})
              </h2>
              {alertas.obras_con_deuda.length === 0 ? (
                <p className="mt-2 text-xs text-[#4b5563]">Sin deudas pendientes.</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#d1d5db]">
                  {alertas.obras_con_deuda.map((item) => (
                    <li key={item.obra_id}>
                      <button
                        type="button"
                        onClick={() => onOpenObra?.(item.obra_id, item.cliente_nombre)}
                        className="flex w-full items-center justify-between gap-4 py-2 text-left text-sm transition-colors hover:bg-[#e5e7eb]/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111827]">{item.obra_nombre}</p>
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

            <section className="px-6 py-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#c2410c]">
                Acopios sin retiros hace +90 días ({alertas.acopios_antiguos.length})
              </h2>
              {alertas.acopios_antiguos.length === 0 ? (
                <p className="mt-2 text-xs text-[#4b5563]">
                  Todos los acopios vigentes tienen movimiento reciente.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[#d1d5db]">
                  {alertas.acopios_antiguos.map((item) => (
                    <li key={item.acopio_id}>
                      <button
                        type="button"
                        onClick={() => onOpenObra?.(item.obra_id, item.cliente_nombre)}
                        className="flex w-full items-center justify-between gap-4 py-2 text-left text-sm transition-colors hover:bg-[#e5e7eb]/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111827]">
                            {item.producto_descripcion} x{formatQtyMilli(item.cantidad_pendiente_m)}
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
        )}

      <div className="grid flex-1 grid-cols-1 divide-y divide-[#d1d5db] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <section className="px-6 py-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Últimos movimientos</h2>
            <button
              type="button"
              onClick={() => onNavigate("movimientos")}
              className="text-xs font-medium text-[#c5171a] hover:underline"
            >
              Ver todos
            </button>
          </div>
          {loading ? (
            <div className="mt-4 space-y-2">
              <div className="h-8 animate-pulse rounded bg-[#f3f4f6]" />
              <div className="h-8 animate-pulse rounded bg-[#f3f4f6]" />
            </div>
          ) : ultimosMovs.length === 0 ? (
            <p className="mt-4 text-sm text-[#4b5563]">Aún no hay movimientos registrados.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#d1d5db]">
              {ultimosMovs.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={m.tipo} />
                      <p className="truncate font-medium text-[#111827]">{m.detalle}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-[#4b5563]">
                      {formatFechaCorta(m.fecha)} | {m.obra_nombre}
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

        <section className="px-6 py-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Últimas entregas</h2>
            <button
              type="button"
              onClick={() => onNavigate("entregas")}
              className="text-xs font-medium text-[#c5171a] hover:underline"
            >
              Ver todas
            </button>
          </div>
          {loading ? (
            <div className="mt-4 space-y-2">
              <div className="h-8 animate-pulse rounded bg-[#f3f4f6]" />
              <div className="h-8 animate-pulse rounded bg-[#f3f4f6]" />
            </div>
          ) : ultimasEntregas.length === 0 ? (
            <p className="mt-4 text-sm text-[#4b5563]">Aún no hay entregas registradas.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#d1d5db]">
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
      </div>
    </div>
  );
}
