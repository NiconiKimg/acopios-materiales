import { useCallback, useEffect, useState } from "react";
import { listarClientes } from "../../lib/clientesApi";
import { formatFechaCorta, formatMonedaArs } from "../../lib/formatters";
import {
  type EntregaListaItem,
  type MovimientoListaItem,
  listarEntregas,
  listarMovimientos,
} from "../../lib/operacionesApi";
import { listarProductos } from "../../lib/productosApi";

interface InicioViewProps {
  onNavigate: (section: "clientes" | "movimientos" | "entregas" | "productos") => void;
}

export function InicioView({ onNavigate }: InicioViewProps) {
  const [totalClientes, setTotalClientes] = useState<number | null>(null);
  const [totalProductos, setTotalProductos] = useState<number | null>(null);
  const [totalEntregas, setTotalEntregas] = useState<number | null>(null);
  const [ultimosMovs, setUltimosMovs] = useState<MovimientoListaItem[]>([]);
  const [ultimasEntregas, setUltimasEntregas] = useState<EntregaListaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    const [cli, prod, mov, ent] = await Promise.all([
      listarClientes({ page: 1, pageSize: 1 }),
      listarProductos({ page: 1, pageSize: 1 }),
      listarMovimientos({ page: 1, pageSize: 8 }),
      listarEntregas({ page: 1, pageSize: 6 }),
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
    setLoading(false);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white">
      <header className="border-b border-[#e5e7eb] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#1f2937]">Inicio</h1>
        <p className="text-sm text-[#6b7280]">Resumen operativo de Pedemonte Materiales.</p>
      </header>

      <section className="flex flex-wrap divide-y divide-[#e5e7eb] border-b border-[#e5e7eb] px-6 py-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => onNavigate("clientes")}
          className="pr-8 pb-2 text-left transition-opacity hover:opacity-80 sm:pb-0"
        >
          <p className="text-xs text-[#6b7280]">Clientes activos</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#1f2937]">
            {totalClientes ?? "-"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("productos")}
          className="py-2 text-left transition-opacity hover:opacity-80 sm:px-8 sm:py-0"
        >
          <p className="text-xs text-[#6b7280]">Productos en catálogo</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#1f2937]">
            {totalProductos ?? "-"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("entregas")}
          className="pt-2 text-left transition-opacity hover:opacity-80 sm:pl-8 sm:pt-0"
        >
          <p className="text-xs text-[#6b7280]">Entregas registradas</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#1f2937]">
            {totalEntregas ?? "-"}
          </p>
        </button>
      </section>

      <div className="grid flex-1 grid-cols-1 divide-y divide-[#e5e7eb] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <section className="px-6 py-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1f2937]">Últimos movimientos</h2>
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
            <p className="mt-4 text-sm text-[#6b7280]">Aún no hay movimientos registrados.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#e5e7eb]">
              {ultimosMovs.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#1f2937]">{m.detalle}</p>
                    <p className="text-xs text-[#6b7280]">
                      {formatFechaCorta(m.fecha)} | {m.tipo} | {m.obra_nombre}
                    </p>
                  </div>
                  <span className="shrink-0 tabular-nums text-[#1f2937]">
                    {m.monto_cts !== null ? formatMonedaArs(m.monto_cts) : "-"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="px-6 py-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1f2937]">Últimas entregas</h2>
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
            <p className="mt-4 text-sm text-[#6b7280]">Aún no hay entregas registradas.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#e5e7eb]">
              {ultimasEntregas.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#1f2937]">
                      Entrega #{e.id} - {e.obra_nombre}
                    </p>
                    <p className="text-xs text-[#6b7280]">
                      {formatFechaCorta(e.fecha_entrega)} | Retiró: {e.retirador_nombre}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-[#6b7280]">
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
