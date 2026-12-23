import { useCallback, useEffect, useState } from "react";
import { useContextMenu } from "../../components/ContextMenu";
import { StatusBadge } from "../../components/StatusBadge";
import { useToast } from "../../components/ToastProvider";
import {
  type ClienteDetalle,
  type ClientePayload,
  type ClienteResumen,
  type ClientesPaginados,
  type Obra,
  type ObraPayload,
  type OrdenClientes,
  actualizarCliente,
  actualizarObra,
  crearCliente,
  crearObra,
  darDeBajaCliente,
  formatClienteNombre,
  listarClientes,
  obtenerCliente,
  reactivarCliente,
} from "../../lib/clientesApi";
import { descargarArchivo } from "../../lib/documentosApi";
import { copyToClipboard } from "../../lib/formatters";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { ObraDetalleView } from "../obras/ObraDetalleView";
import { ClienteFormModal } from "./ClienteFormModal";
import { ConfirmDialog } from "./ConfirmDialog";
import { ObraFormModal } from "./ObraFormModal";

const PAGE_SIZE = 20;

interface ClientesViewProps {
  initialObra?: { id: number; clienteNombre: string } | null;
  onClearInitialObra?: () => void;
}

type ListState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: ClientesPaginados };

type ModalState =
  | { kind: "none" }
  | { kind: "nuevo-cliente" }
  | { kind: "editar-cliente"; cliente: ClienteResumen }
  | { kind: "baja-cliente"; cliente: ClienteResumen }
  | { kind: "nueva-obra"; clienteId: number }
  | { kind: "editar-obra"; obra: Obra };

export function ClientesView({ initialObra = null, onClearInitialObra }: ClientesViewProps) {
  const { notify } = useToast();
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [incluirInactivos, setIncluirInactivos] = useState(false);
  const [sort, setSort] = useState<OrdenClientes>("actividad");
  const [page, setPage] = useState(1);
  const [listState, setListState] = useState<ListState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<ClienteDetalle | null>(null);
  const [detalleLoading, setDetalleLoading] = useState(false);
  const [obraAbierta, setObraAbierta] = useState<{ id: number; clienteNombre: string } | null>(
    initialObra,
  );
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (initialObra !== null) {
      setObraAbierta(initialObra);
      onClearInitialObra?.();
    }
  }, [initialObra, onClearInitialObra]);

  const cargarClientes = useCallback(async () => {
    setListState({ kind: "loading" });
    const res = await listarClientes({
      q: debouncedQuery,
      incluirInactivos,
      sort,
      page,
      pageSize: PAGE_SIZE,
    });
    if (res.ok) {
      setListState({ kind: "ready", data: res.data });
    } else {
      setListState({ kind: "error", message: res.error });
    }
  }, [debouncedQuery, incluirInactivos, sort, page]);

  const cargarDetalle = useCallback(
    async (id: number) => {
      setDetalleLoading(true);
      const res = await obtenerCliente(id);
      if (res.ok) {
        setDetalle(res.data);
      } else {
        setDetalle(null);
        notify(res.error, "error");
      }
      setDetalleLoading(false);
    },
    [notify],
  );

  useEffect(() => {
    void cargarClientes();
  }, [cargarClientes]);

  useEffect(() => {
    if (selectedId === null) {
      setDetalle(null);
      return;
    }
    void cargarDetalle(selectedId);
  }, [selectedId, cargarDetalle]);

  async function handleGuardarCliente(payload: ClientePayload) {
    setBusy(true);
    setModalError(null);

    const res =
      modal.kind === "editar-cliente"
        ? await actualizarCliente(modal.cliente.id, payload)
        : await crearCliente(payload);

    setBusy(false);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }

    const isEdit = modal.kind === "editar-cliente";
    setModal({ kind: "none" });
    setSelectedId(res.data.id);
    notify(
      isEdit ? "Datos del cliente actualizados." : "Cliente registrado correctamente.",
      "success",
    );
    await cargarClientes();
    await cargarDetalle(res.data.id);
  }

  async function handleConfirmarBaja(cliente: ClienteResumen) {
    setBusy(true);
    const res = await darDeBajaCliente(cliente.id);
    setBusy(false);
    setModal({ kind: "none" });

    if (!res.ok) {
      notify(res.error, "error");
      return;
    }

    notify(res.data.mensaje, "success");
    if (res.data.accion === "ELIMINACION_FISICA") {
      setSelectedId(null);
      setDetalle(null);
    } else {
      await cargarDetalle(cliente.id);
    }
    await cargarClientes();
  }

  async function handleReactivar(cliente: ClienteResumen) {
    setBusy(true);
    const res = await reactivarCliente(cliente.id);
    setBusy(false);

    if (!res.ok) {
      notify(res.error, "error");
      return;
    }

    notify("Cliente reactivado.", "success");
    await cargarClientes();
    await cargarDetalle(cliente.id);
  }

  async function handleGuardarObra(payload: ObraPayload) {
    if (modal.kind !== "nueva-obra" && modal.kind !== "editar-obra") {
      return;
    }
    setBusy(true);
    setModalError(null);

    const res =
      modal.kind === "editar-obra"
        ? await actualizarObra(modal.obra.id, payload)
        : await crearObra(modal.clienteId, payload);

    setBusy(false);
    if (!res.ok) {
      setModalError(res.error);
      return;
    }

    const isEdit = modal.kind === "editar-obra";
    const ownerId = res.data.cliente_id;
    setModal({ kind: "none" });
    notify(isEdit ? "Obra actualizada." : "Obra registrada correctamente.", "success");
    await cargarClientes();
    await cargarDetalle(ownerId);
  }

  if (obraAbierta !== null) {
    return (
      <ObraDetalleView
        obraId={obraAbierta.id}
        clienteNombre={obraAbierta.clienteNombre}
        {...(detalle !== null && detalle.cliente.dni_cuit.trim().length > 0
          ? { clienteDni: detalle.cliente.dni_cuit }
          : {})}
        {...(detalle !== null && detalle.cliente.telefono.trim().length > 0
          ? { clienteTelefono: detalle.cliente.telefono }
          : {})}
        onBack={() => setObraAbierta(null)}
      />
    );
  }

  async function handleExportarExcel(cliente: ClienteResumen) {
    const res = await descargarArchivo(
      `/clientes/${cliente.id}/exportar-excel`,
      `historial-cliente-${cliente.id}.xlsx`,
    );
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Excel exportado (${res.data}).`, "success");
  }

  const totalPages =
    listState.kind === "ready" ? Math.max(1, Math.ceil(listState.data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d1d5db] px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111827]">Clientes y Obras</h1>
          <p className="text-sm text-[#4b5563]">
            Consulta de clientes activos o inactivos y sus obras asociadas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setModal({ kind: "nuevo-cliente" });
          }}
          className="btn-tactile rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
        >
          Nuevo cliente
        </button>
      </header>

      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        <section className="flex w-full flex-col border-b border-[#d1d5db] lg:w-1/2 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#d1d5db] px-6 py-3">
            <input
              type="search"
              aria-label="Buscar clientes"
              placeholder="Buscar por nombre, apellido o DNI/CUIT"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="min-w-0 flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#c5171a] focus:outline-none"
            />
            <select
              aria-label="Ordenar clientes"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as OrdenClientes);
                setPage(1);
              }}
              className="rounded-md border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1.5 text-xs font-medium text-[#111827]"
            >
              <option value="actividad">Última actividad</option>
              <option value="reciente">Último registrado</option>
              <option value="alfabetico">Alfabético</option>
              <option value="mas_obras">Más obras</option>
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

          <div className="flex-1 overflow-y-auto">
            {listState.kind === "loading" && (
              <p className="px-6 py-8 text-sm text-[#4b5563]">Cargando clientes...</p>
            )}

            {listState.kind === "error" && (
              <div className="px-6 py-8 text-sm">
                <p className="text-[#b91c1c]">{listState.message}</p>
                <button
                  type="button"
                  onClick={() => void cargarClientes()}
                  className="mt-3 rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6]"
                >
                  Reintentar
                </button>
              </div>
            )}

            {listState.kind === "ready" && listState.data.items.length === 0 && (
              <div className="px-6 py-10 text-sm text-[#4b5563]">
                <p>No se encontraron clientes con los filtros actuales.</p>
                {(query.length > 0 || incluirInactivos) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setIncluirInactivos(false);
                      setPage(1);
                    }}
                    className="mt-3 rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6]"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}

            {listState.kind === "ready" && listState.data.items.length > 0 && (
              <ul className="divide-y divide-[#d1d5db]">
                {listState.data.items.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        onContextMenu={(e) =>
                          openMenu(e, [
                            {
                              id: "ver",
                              label: "Ver ficha y obras",
                              onSelect: () => setSelectedId(item.id),
                            },
                            ...(item.activo
                              ? [
                                  {
                                    id: "nueva-obra",
                                    label: "Registrar obra",
                                    onSelect: () => {
                                      setModalError(null);
                                      setModal({ kind: "nueva-obra", clienteId: item.id });
                                    },
                                  },
                                ]
                              : []),
                            {
                              id: "editar",
                              label: "Editar datos",
                              onSelect: () => {
                                setModalError(null);
                                setModal({ kind: "editar-cliente", cliente: item });
                              },
                            },
                            {
                              id: "exportar-excel",
                              label: "Exportar historial a Excel",
                              onSelect: () => void handleExportarExcel(item),
                            },
                            {
                              id: "copiar-dni",
                              label: "Copiar DNI / CUIT",
                              onSelect: () => {
                                void copyToClipboard(item.dni_cuit);
                                notify("DNI/CUIT copiado.", "info");
                              },
                            },
                            {
                              id: "copiar-tel",
                              label: "Copiar teléfono",
                              onSelect: () => {
                                void copyToClipboard(item.telefono);
                                notify("Teléfono copiado.", "info");
                              },
                            },
                            ...(item.activo
                              ? [
                                  {
                                    id: "baja",
                                    label: "Dar de baja",
                                    danger: true,
                                    onSelect: () =>
                                      setModal({ kind: "baja-cliente", cliente: item }),
                                  },
                                ]
                              : [
                                  {
                                    id: "reactivar",
                                    label: "Reactivar cliente",
                                    onSelect: () => void handleReactivar(item),
                                  },
                                ]),
                          ])
                        }
                        className={`flex w-full items-center justify-between gap-4 px-6 py-3 text-left transition-colors ${
                          isSelected ? "bg-[#e5e7eb]" : "hover:bg-[#e5e7eb]/60"
                        } ${item.activo ? "" : "opacity-65"}`}
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate text-sm font-medium text-[#111827]">
                            <span className="truncate">{formatClienteNombre(item)}</span>
                            {!item.activo && <StatusBadge value="INACTIVO" />}
                          </p>
                          <p className="text-xs text-[#4b5563]">
                            {item.dni_cuit} | {item.telefono}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium tabular-nums text-[#374151]">
                          {item.cantidad_obras} {item.cantidad_obras === 1 ? "obra" : "obras"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {listState.kind === "ready" && listState.data.total > 0 && (
            <div className="flex items-center justify-between border-t border-[#d1d5db] px-6 py-2.5 text-xs text-[#374151]">
              <span className="tabular-nums">
                {listState.data.total} {listState.data.total === 1 ? "cliente" : "clientes"}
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
        </section>

        <section className="flex-1 overflow-y-auto px-6 py-5">
          {selectedId === null && (
            <p className="text-sm text-[#4b5563]">
              Seleccioná un cliente de la lista para ver sus datos y obras.
            </p>
          )}

          {selectedId !== null && detalleLoading && (
            <p className="text-sm text-[#4b5563]">Cargando ficha del cliente...</p>
          )}

          {selectedId !== null && !detalleLoading && detalle !== null && (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d1d5db] pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-[#111827]">
                    {formatClienteNombre(detalle.cliente)}
                    {!detalle.cliente.activo && <StatusBadge value="INACTIVO" />}
                  </h2>
                  <p className="mt-1 text-sm text-[#4b5563]">
                    DNI/CUIT: {detalle.cliente.dni_cuit} | Tel: {detalle.cliente.telefono}
                  </p>
                  {detalle.cliente.observaciones !== null && (
                    <p className="mt-1 text-xs text-[#4b5563]">{detalle.cliente.observaciones}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportarExcel(detalle.cliente)}
                    className="btn-tactile rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6]"
                  >
                    Exportar Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setModal({ kind: "editar-cliente", cliente: detalle.cliente });
                    }}
                    className="rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6]"
                  >
                    Editar
                  </button>
                  {detalle.cliente.activo ? (
                    <button
                      type="button"
                      onClick={() => setModal({ kind: "baja-cliente", cliente: detalle.cliente })}
                      className="rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
                    >
                      Dar de baja
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReactivar(detalle.cliente)}
                      className="rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#15803d] hover:bg-[#f0fdf4] disabled:opacity-50"
                    >
                      Reactivar
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Obras ({detalle.obras.length})
                  </h3>
                  {detalle.cliente.activo && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setModal({ kind: "nueva-obra", clienteId: detalle.cliente.id });
                      }}
                      className="rounded-md border border-[#d1d5db] px-3 py-1.5 text-xs font-medium text-[#c5171a] hover:bg-[#fef2f2]"
                    >
                      Nueva obra
                    </button>
                  )}
                </div>

                {detalle.obras.length === 0 ? (
                  <p className="mt-3 text-sm text-[#4b5563]">
                    Este cliente todavía no tiene obras registradas.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                    {detalle.obras.map((obra) => {
                      const clienteNombre = formatClienteNombre(detalle.cliente);
                      return (
                        <li
                          key={obra.id}
                          onContextMenu={(e) =>
                            openMenu(e, [
                              {
                                id: "abrir-obra",
                                label: "Ver detalle y saldos",
                                onSelect: () => setObraAbierta({ id: obra.id, clienteNombre }),
                              },
                              {
                                id: "editar-obra",
                                label: "Editar obra",
                                onSelect: () => {
                                  setModalError(null);
                                  setModal({ kind: "editar-obra", obra });
                                },
                              },
                            ])
                          }
                          className="flex cursor-pointer items-center justify-between gap-4 px-2 py-3 transition-colors hover:bg-[#e5e7eb]/60"
                        >
                          <button
                            type="button"
                            onClick={() => setObraAbierta({ id: obra.id, clienteNombre })}
                            className="min-w-0 flex-1 text-left focus:outline-none"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[#111827]">
                                {obra.nombre}
                              </span>
                              <StatusBadge value={obra.estado} />
                            </div>
                            <p className="text-xs text-[#4b5563]">{obra.direccion}</p>
                            {obra.observaciones !== null && (
                              <p className="mt-0.5 text-xs text-[#4b5563]">{obra.observaciones}</p>
                            )}
                          </button>
                          <div className="flex shrink-0 items-center gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setObraAbierta({ id: obra.id, clienteNombre });
                              }}
                              className="text-xs font-medium text-[#c5171a] hover:underline"
                            >
                              Abrir cuenta
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setModalError(null);
                                setModal({ kind: "editar-obra", obra });
                              }}
                              className="text-xs font-medium text-[#374151] hover:text-[#111827]"
                            >
                              Editar
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {modal.kind === "nuevo-cliente" && (
        <ClienteFormModal
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardarCliente(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "editar-cliente" && (
        <ClienteFormModal
          cliente={modal.cliente}
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardarCliente(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "baja-cliente" && (
        <ConfirmDialog
          title={
            modal.cliente.cantidad_obras === 0
              ? "Eliminar cliente permanentemente"
              : "Dar de baja cliente"
          }
          description={
            modal.cliente.cantidad_obras === 0
              ? `El cliente ${formatClienteNombre(modal.cliente)} no tiene obras asociadas. Se eliminará de forma permanente.`
              : `El cliente ${formatClienteNombre(modal.cliente)} tiene ${modal.cliente.cantidad_obras} ${modal.cliente.cantidad_obras === 1 ? "obra asociada" : "obras asociadas"}. Se marcará como inactivo conservando todo su historial.`
          }
          confirmLabel={modal.cliente.cantidad_obras === 0 ? "Eliminar" : "Dar de baja"}
          danger
          busy={busy}
          onConfirm={() => void handleConfirmarBaja(modal.cliente)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "nueva-obra" && (
        <ObraFormModal
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardarObra(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}

      {modal.kind === "editar-obra" && (
        <ObraFormModal
          obra={modal.obra}
          busy={busy}
          serverError={modalError}
          onSubmit={(payload) => void handleGuardarObra(payload)}
          onCancel={() => setModal({ kind: "none" })}
        />
      )}
    </div>
  );
}
