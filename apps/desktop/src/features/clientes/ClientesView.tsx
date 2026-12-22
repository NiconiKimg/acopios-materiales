import { useCallback, useEffect, useState } from "react";
import {
  type ClienteDetalle,
  type ClientePayload,
  type ClienteResumen,
  type ClientesPaginados,
  type EstadoObra,
  type Obra,
  type ObraPayload,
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
import { ClienteFormModal } from "./ClienteFormModal";
import { ConfirmDialog } from "./ConfirmDialog";
import { ObraFormModal } from "./ObraFormModal";

const PAGE_SIZE = 20;

const ESTADO_OBRA_LABEL: Record<EstadoObra, string> = {
  ACTIVA: "Activa",
  FINALIZADA: "Finalizada",
  INACTIVA: "Inactiva",
};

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

export function ClientesView() {
  const [query, setQuery] = useState("");
  const [incluirInactivos, setIncluirInactivos] = useState(false);
  const [page, setPage] = useState(1);
  const [listState, setListState] = useState<ListState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<ClienteDetalle | null>(null);
  const [detalleLoading, setDetalleLoading] = useState(false);
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const cargarClientes = useCallback(async () => {
    setListState({ kind: "loading" });
    const res = await listarClientes({
      q: query,
      incluirInactivos,
      page,
      pageSize: PAGE_SIZE,
    });
    if (res.ok) {
      setListState({ kind: "ready", data: res.data });
    } else {
      setListState({ kind: "error", message: res.error });
    }
  }, [query, incluirInactivos, page]);

  const cargarDetalle = useCallback(async (id: number) => {
    setDetalleLoading(true);
    const res = await obtenerCliente(id);
    if (res.ok) {
      setDetalle(res.data);
    } else {
      setDetalle(null);
      setNotice(res.error);
    }
    setDetalleLoading(false);
  }, []);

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
    setNotice(isEdit ? "Datos del cliente actualizados." : "Cliente registrado correctamente.");
    await cargarClientes();
    await cargarDetalle(res.data.id);
  }

  async function handleConfirmarBaja(cliente: ClienteResumen) {
    setBusy(true);
    const res = await darDeBajaCliente(cliente.id);
    setBusy(false);
    setModal({ kind: "none" });

    if (!res.ok) {
      setNotice(res.error);
      return;
    }

    setNotice(res.data.mensaje);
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
      setNotice(res.error);
      return;
    }

    setNotice("Cliente reactivado.");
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
    setNotice(isEdit ? "Obra actualizada." : "Obra registrada correctamente.");
    await cargarClientes();
    await cargarDetalle(ownerId);
  }

  const totalPages =
    listState.kind === "ready" ? Math.max(1, Math.ceil(listState.data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e7eb] px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold text-[#1f2937]">Clientes y Obras</h1>
          <p className="text-sm text-[#6b7280]">
            Consulta de clientes activos o inactivos y sus obras asociadas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setModal({ kind: "nuevo-cliente" });
          }}
          className="rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
        >
          Nuevo cliente
        </button>
      </header>

      {notice !== null && (
        <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#f9fafb] px-6 py-2 text-sm text-[#1f2937]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-[#6b7280] hover:text-[#1f2937]"
          >
            Cerrar
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        <section className="flex w-full flex-col border-b border-[#e5e7eb] lg:w-1/2 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#e5e7eb] px-6 py-3">
            <input
              type="search"
              aria-label="Buscar clientes"
              placeholder="Buscar por nombre, apellido, apodo o DNI/CUIT"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="min-w-0 flex-1 rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#1f2937] focus:border-[#c5171a] focus:outline-none"
            />
            <label className="flex items-center gap-2 text-xs text-[#6b7280] cursor-pointer whitespace-nowrap">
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
              <p className="px-6 py-8 text-sm text-[#6b7280]">Cargando clientes...</p>
            )}

            {listState.kind === "error" && (
              <div className="px-6 py-8 text-sm">
                <p className="text-[#dc2626]">{listState.message}</p>
                <button
                  type="button"
                  onClick={() => void cargarClientes()}
                  className="mt-3 rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#1f2937] hover:bg-[#f9fafb]"
                >
                  Reintentar
                </button>
              </div>
            )}

            {listState.kind === "ready" && listState.data.items.length === 0 && (
              <div className="px-6 py-10 text-sm text-[#6b7280]">
                <p>No se encontraron clientes con los filtros actuales.</p>
                {(query.length > 0 || incluirInactivos) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setIncluirInactivos(false);
                      setPage(1);
                    }}
                    className="mt-3 rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#1f2937] hover:bg-[#f9fafb]"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}

            {listState.kind === "ready" && listState.data.items.length > 0 && (
              <ul className="divide-y divide-[#e5e7eb]">
                {listState.data.items.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`flex w-full items-center justify-between gap-4 px-6 py-3 text-left transition-colors ${
                          isSelected ? "bg-[#f9fafb]" : "hover:bg-[#f9fafb]"
                        } ${item.activo ? "" : "opacity-65"}`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1f2937]">
                            {formatClienteNombre(item)}
                            {!item.activo && (
                              <span className="ml-2 text-xs font-normal text-[#dc2626]">
                                Inactivo
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#6b7280]">
                            {item.dni_cuit} | {item.telefono}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-[#6b7280]">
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
            <div className="flex items-center justify-between border-t border-[#e5e7eb] px-6 py-2.5 text-xs text-[#6b7280]">
              <span className="tabular-nums">
                {listState.data.total} {listState.data.total === 1 ? "cliente" : "clientes"}
              </span>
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
        </section>

        <section className="flex-1 overflow-y-auto px-6 py-5">
          {selectedId === null && (
            <p className="text-sm text-[#6b7280]">
              Seleccioná un cliente de la lista para ver sus datos y obras.
            </p>
          )}

          {selectedId !== null && detalleLoading && (
            <p className="text-sm text-[#6b7280]">Cargando ficha del cliente...</p>
          )}

          {selectedId !== null && !detalleLoading && detalle !== null && (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5e7eb] pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#1f2937]">
                    {formatClienteNombre(detalle.cliente)}
                    {!detalle.cliente.activo && (
                      <span className="ml-2 text-xs font-medium text-[#dc2626]">Inactivo</span>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-[#6b7280]">
                    DNI/CUIT: {detalle.cliente.dni_cuit} | Tel: {detalle.cliente.telefono}
                  </p>
                  {detalle.cliente.apodo !== null && (
                    <p className="text-xs text-[#6b7280]">Apodo: {detalle.cliente.apodo}</p>
                  )}
                  {detalle.cliente.observaciones !== null && (
                    <p className="mt-1 text-xs text-[#6b7280]">{detalle.cliente.observaciones}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setModal({ kind: "editar-cliente", cliente: detalle.cliente });
                    }}
                    className="rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#1f2937] hover:bg-[#f9fafb]"
                  >
                    Editar
                  </button>
                  {detalle.cliente.activo ? (
                    <button
                      type="button"
                      onClick={() => setModal({ kind: "baja-cliente", cliente: detalle.cliente })}
                      className="rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#dc2626] hover:bg-[#fef2f2]"
                    >
                      Dar de baja
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReactivar(detalle.cliente)}
                      className="rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#16a34a] hover:bg-[#f0fdf4] disabled:opacity-50"
                    >
                      Reactivar
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1f2937]">
                    Obras ({detalle.obras.length})
                  </h3>
                  {detalle.cliente.activo && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setModal({ kind: "nueva-obra", clienteId: detalle.cliente.id });
                      }}
                      className="rounded-md border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#c5171a] hover:bg-[#fef2f2]"
                    >
                      Nueva obra
                    </button>
                  )}
                </div>

                {detalle.obras.length === 0 ? (
                  <p className="mt-3 text-sm text-[#6b7280]">
                    Este cliente todavía no tiene obras registradas.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#e5e7eb] border-t border-b border-[#e5e7eb]">
                    {detalle.obras.map((obra) => (
                      <li key={obra.id} className="flex items-start justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1f2937]">
                            {obra.nombre}
                            <span className="ml-2 text-xs font-normal text-[#6b7280]">
                              {ESTADO_OBRA_LABEL[obra.estado]}
                            </span>
                          </p>
                          <p className="text-xs text-[#6b7280]">{obra.direccion}</p>
                          {obra.observaciones !== null && (
                            <p className="mt-0.5 text-xs text-[#6b7280]">{obra.observaciones}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setModal({ kind: "editar-obra", obra });
                          }}
                          className="shrink-0 text-xs font-medium text-[#6b7280] hover:text-[#1f2937]"
                        >
                          Editar
                        </button>
                      </li>
                    ))}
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
