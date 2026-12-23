import { useCallback, useEffect, useState } from "react";
import { useContextMenu } from "../../components/ContextMenu";
import { useToast } from "../../components/ToastProvider";
import { copyToClipboard } from "../../lib/formatters";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import {
  type Producto,
  type ProductoPayload,
  type ProductosPaginados,
  actualizarProducto,
  crearProducto,
  formatMonedaArs,
  listarCategorias,
  listarProductos,
} from "../../lib/productosApi";
import { HistorialPreciosModal } from "./HistorialPreciosModal";
import { ImportarExcelModal } from "./ImportarExcelModal";
import { ProductoFormModal } from "./ProductoFormModal";

const PAGE_SIZE = 30;

type ListState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: ProductosPaginados };

type ModalState =
  | { kind: "none" }
  | { kind: "nuevo" }
  | { kind: "editar"; producto: Producto }
  | { kind: "historial"; producto: Producto }
  | { kind: "importar" };

function formatUltimaActualizacion(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ProductosView() {
  const { notify } = useToast();
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [categoria, setCategoria] = useState("");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [incluirInactivos, setIncluirInactivos] = useState(false);
  const [page, setPage] = useState(1);
  const [listState, setListState] = useState<ListState>({ kind: "loading" });
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const cargarProductos = useCallback(async () => {
    setListState({ kind: "loading" });
    const res = await listarProductos({
      q: debouncedQuery,
      categoria,
      incluirInactivos,
      page,
      pageSize: PAGE_SIZE,
    });
    if (res.ok) {
      setListState({ kind: "ready", data: res.data });
    } else {
      setListState({ kind: "error", message: res.error });
    }
  }, [debouncedQuery, categoria, incluirInactivos, page]);

  const cargarCategorias = useCallback(async () => {
    const res = await listarCategorias();
    if (res.ok) {
      setCategorias(res.data);
    }
  }, []);

  useEffect(() => {
    void cargarProductos();
  }, [cargarProductos]);

  useEffect(() => {
    void cargarCategorias();
  }, [cargarCategorias]);

  async function handleGuardar(payload: ProductoPayload) {
    setBusy(true);
    setModalError(null);
    const res =
      modal.kind === "editar"
        ? await actualizarProducto(modal.producto.id, payload)
        : await crearProducto(payload);
    setBusy(false);

    if (!res.ok) {
      setModalError(res.error);
      return;
    }

    const isEdit = modal.kind === "editar";
    setModal({ kind: "none" });
    notify(isEdit ? "Producto actualizado." : "Producto registrado correctamente.", "success");
    await cargarProductos();
    await cargarCategorias();
  }

  const totalPages =
    listState.kind === "ready" ? Math.max(1, Math.ceil(listState.data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d1d5db] px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111827]">Productos</h1>
          <p className="text-sm text-[#4b5563]">
            Catálogo de materiales, precios s/IVA y c/IVA e importación desde Excel.
            {listState.kind === "ready" && listState.data.ultima_actualizacion !== null && (
              <span className="ml-2 text-xs text-[#4b5563]">
                (Última actualización:{" "}
                {formatUltimaActualizacion(listState.data.ultima_actualizacion)})
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setModal({ kind: "importar" })}
            className="rounded-md border border-[#d1d5db] bg-white px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f3f4f6]"
          >
            Importar Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setModal({ kind: "nuevo" });
            }}
            className="rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
          >
            Nuevo producto
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 border-b border-[#d1d5db] px-6 py-3">
        <input
          type="search"
          aria-label="Buscar productos"
          placeholder="Buscar por código, descripción o categoría"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          className="min-w-[220px] flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#c5171a] focus:outline-none"
        />

        <select
          aria-label="Filtrar por categoría"
          value={categoria}
          onChange={(e) => {
            setCategoria(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827]"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={incluirInactivos}
            onChange={(e) => {
              setIncluirInactivos(e.target.checked);
              setPage(1);
            }}
          />
          Incluir inactivos
        </label>
      </div>

      <div className="flex-1 overflow-y-auto px-6">
        {listState.kind === "loading" && (
          <p className="py-8 text-sm text-[#4b5563]">Cargando productos...</p>
        )}

        {listState.kind === "error" && (
          <div className="py-8 text-sm">
            <p className="text-[#b91c1c]">{listState.message}</p>
            <button
              type="button"
              onClick={() => void cargarProductos()}
              className="mt-3 rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#1f2937] hover:bg-[#f3f4f6]"
            >
              Reintentar
            </button>
          </div>
        )}

        {listState.kind === "ready" && listState.data.items.length === 0 && (
          <div className="py-10 text-sm text-[#4b5563]">
            <p>No se encontraron productos con los filtros actuales.</p>
          </div>
        )}

        {listState.kind === "ready" && listState.data.items.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#d1d5db] text-xs text-[#374151]">
              <tr>
                <th className="py-3 pr-3 font-semibold">Código</th>
                <th className="py-3 pr-3 font-semibold">Descripción</th>
                <th className="py-3 pr-3 font-semibold">Categoría</th>
                <th className="py-3 pr-3 text-right font-semibold">Precio s/IVA</th>
                <th className="py-3 pr-3 text-right font-semibold">Precio c/IVA</th>
                <th className="py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d1d5db]">
              {listState.data.items.map((prod) => (
                <tr
                  key={prod.id}
                  onContextMenu={(e) =>
                    openMenu(e, [
                      {
                        id: "historial",
                        label: "Ver historial de precios",
                        onSelect: () => setModal({ kind: "historial", producto: prod }),
                      },
                      {
                        id: "editar",
                        label: "Editar producto",
                        onSelect: () => {
                          setModalError(null);
                          setModal({ kind: "editar", producto: prod });
                        },
                      },
                      {
                        id: "copiar-codigo",
                        label: "Copiar código",
                        onSelect: () => {
                          void copyToClipboard(prod.codigo);
                          notify("Código copiado.", "info");
                        },
                      },
                      {
                        id: "copiar-precio",
                        label: "Copiar precio c/IVA",
                        onSelect: () => {
                          void copyToClipboard(formatMonedaArs(prod.precio_con_iva_cts));
                          notify("Precio c/IVA copiado.", "info");
                        },
                      },
                    ])
                  }
                  className={`transition-colors hover:bg-[#e5e7eb]/70 ${prod.activo ? "" : "opacity-65"}`}
                >
                  <td className="py-2.5 pr-3 font-medium text-[#111827]">{prod.codigo}</td>
                  <td className="py-2.5 pr-3 text-[#111827]">
                    {prod.descripcion}
                    {prod.es_precio_comodin && (
                      <span className="ml-2 inline-flex items-center rounded-full border border-[#fed7aa] bg-[#ffedd5] px-2 py-0.5 text-[11px] font-medium text-[#c2410c]">
                        Precio manual
                      </span>
                    )}
                    {!prod.activo && (
                      <span className="ml-2 inline-flex items-center rounded-full border border-[#fecaca] bg-[#fee2e2] px-2 py-0.5 text-[11px] font-medium text-[#b91c1c]">
                        Inactivo
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-[#374151]">{prod.categoria ?? "-"}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums text-[#374151]">
                    {formatMonedaArs(prod.precio_sin_iva_cts)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#111827]">
                    {formatMonedaArs(prod.precio_con_iva_cts)}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setModal({ kind: "historial", producto: prod })}
                      className="mr-3 text-xs font-medium text-[#374151] hover:text-[#111827]"
                    >
                      Historial
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setModal({ kind: "editar", producto: prod });
                      }}
                      className="text-xs font-medium text-[#c5171a] hover:underline"
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {listState.kind === "ready" && listState.data.total > 0 && (
        <div className="flex items-center justify-between border-t border-[#d1d5db] px-6 py-2.5 text-xs text-[#374151]">
          <span className="tabular-nums">
            {listState.data.total} {listState.data.total === 1 ? "producto" : "productos"}
          </span>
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

      {modal.kind === "nuevo" && (
        <ProductoFormModal
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardar(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "editar" && (
        <ProductoFormModal
          producto={modal.producto}
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardar(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "historial" && (
        <HistorialPreciosModal
          producto={modal.producto}
          onClose={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "importar" && (
        <ImportarExcelModal
          onComplete={(resultado) => {
            setModal({ kind: "none" });
            notify(
              `Importación finalizada: ${resultado.creados} creados, ${resultado.actualizados} actualizados, ${resultado.omitidos} omitidos.`,
              "success",
            );
            void cargarProductos();
            void cargarCategorias();
          }}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}
    </div>
  );
}
