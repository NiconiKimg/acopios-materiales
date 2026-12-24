import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { useToast } from "../../components/ToastProvider";
import { CLIENT_VERSION, type ServerStatus, fetchServerHealth, getServerUrl } from "../../lib/api";
import {
  type EstadoActualizacion,
  type ListadoBackupsResponse,
  type RegistroBackup,
  type ServidorLan,
  buscarActualizaciones,
  crearBackupManual,
  descubrirServidoresLan,
  eliminarBackups,
  exportarBackup,
  formatBytes,
  instalarActualizacion,
  listarBackups,
  restaurarBackup,
  seleccionarCarpetaNativa,
} from "../../lib/backupsApi";
import {
  type ConfiguracionNegocio,
  actualizarConfiguracion,
  obtenerConfiguracion,
} from "../../lib/documentosApi";
import { formatFechaHora } from "../../lib/formatters";
import { getMostrarAnimacionInicio, setMostrarAnimacionInicio } from "../../lib/preferences";
import { normalizeServerUrl, setServerUrl } from "../../lib/serverConfig";
import { APP_SHORTCUTS } from "../../lib/shortcuts";
import { ConfirmDialog } from "../clientes/ConfirmDialog";

type ConfigTab = "negocio" | "backups" | "conexion" | "preferencias";

interface ConfiguracionViewProps {
  serverStatus: ServerStatus | null;
  onServerUrlChanged?: () => void;
}

const TABS: ReadonlyArray<{ id: ConfigTab; label: string }> = [
  { id: "negocio", label: "Negocio" },
  { id: "backups", label: "Backups" },
  { id: "conexion", label: "Conexión y actualizaciones" },
  { id: "preferencias", label: "Preferencias y atajos" },
];

const TIPO_BACKUP_LABEL: Record<string, string> = {
  AUTOMATICO_DIARIO: "Diario",
  MANUAL: "Manual",
  PRE_UPDATE: "Pre-actualización",
  PRE_RESTORE: "Pre-restauración",
};

export function ConfiguracionView({ serverStatus, onServerUrlChanged }: ConfiguracionViewProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<ConfigTab>("negocio");

  const [animacionInicio, setAnimacionInicio] = useState<boolean>(() =>
    getMostrarAnimacionInicio(),
  );
  const [negocio, setNegocio] = useState<ConfiguracionNegocio | null>(null);
  const [savingNegocio, setSavingNegocio] = useState(false);

  const [backupsData, setBackupsData] = useState<ListadoBackupsResponse | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [selectedBackupIds, setSelectedBackupIds] = useState<number[]>([]);
  const [confirmDeleteBackups, setConfirmDeleteBackups] = useState(false);
  const [deletingBackups, setDeletingBackups] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<RegistroBackup | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);

  const [editingConn, setEditingConn] = useState<boolean>(serverStatus === null);
  const [serverUrlInput, setServerUrlInput] = useState<string>(() => getServerUrl());
  const [testingConn, setTestingConn] = useState(false);
  const [connFeedback, setConnFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [searchingLan, setSearchingLan] = useState(false);
  const [foundServers, setFoundServers] = useState<ServidorLan[]>([]);

  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateState, setUpdateState] = useState<EstadoActualizacion | null>(null);

  useEffect(() => {
    if (serverStatus === null) {
      setEditingConn(true);
    }
  }, [serverStatus]);

  const cargarBackups = useCallback(async () => {
    const res = await listarBackups();
    if (res.ok) {
      setBackupsData(res.data);
    }
  }, []);

  useEffect(() => {
    let active = true;
    obtenerConfiguracion().then((res) => {
      if (active && res.ok) {
        setNegocio(res.data);
      }
    });
    listarBackups().then((res) => {
      if (active && res.ok) {
        setBackupsData(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleGuardarNegocio(event: React.FormEvent) {
    event.preventDefault();
    if (negocio === null) {
      return;
    }
    setSavingNegocio(true);
    const res = await actualizarConfiguracion({
      nombre_comercial: negocio.nombre_comercial,
      direccion: negocio.direccion,
      telefono: negocio.telefono,
      cuit: negocio.cuit,
      email: negocio.email,
      carpeta_backups: negocio.carpeta_backups,
      frecuencia_backup: negocio.frecuencia_backup,
    });
    setSavingNegocio(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setNegocio(res.data);
    notify("Datos comerciales guardados en el servidor para todas las computadoras.", "success");
    void cargarBackups();
  }

  async function handleElegirCarpetaBackups() {
    if (negocio === null) {
      return;
    }
    const chosen = await seleccionarCarpetaNativa(negocio.carpeta_backups);
    if (chosen !== null) {
      setNegocio({ ...negocio, carpeta_backups: chosen });
    } else {
      notify("Podés escribir la ruta manualmente si estás fuera de Windows.", "info");
    }
  }

  async function handleCrearBackup() {
    setCreatingBackup(true);
    const res = await crearBackupManual();
    setCreatingBackup(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Backup verificado creado (${res.data.nombre_archivo}).`, "success");
    void cargarBackups();
  }

  async function handleExportarBackup(item: RegistroBackup) {
    const res = await exportarBackup(item.id, item.nombre_archivo);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    if (res.data.length > 0) {
      notify(`Copia exportada (${res.data}).`, "success");
    }
  }

  async function handleConfirmarRestauracion() {
    if (restoreTarget === null) {
      return;
    }
    setRestoringBackup(true);
    const res = await restaurarBackup(restoreTarget.id);
    setRestoringBackup(false);
    setRestoreTarget(null);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(res.data.mensaje, "success", 5200);
    onServerUrlChanged?.();
    void cargarBackups();
  }

  function toggleBackupSelection(id: number) {
    setSelectedBackupIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleConfirmarEliminarBackups() {
    if (selectedBackupIds.length === 0) {
      return;
    }
    setDeletingBackups(true);
    const res = await eliminarBackups(selectedBackupIds);
    setDeletingBackups(false);
    setConfirmDeleteBackups(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setSelectedBackupIds([]);
    notify(res.data.mensaje, "success");
    void cargarBackups();
  }

  async function handleProbarConexion() {
    const normalized = normalizeServerUrl(serverUrlInput);
    if (normalized === null) {
      setConnFeedback({
        ok: false,
        text: "Ingresá una dirección válida (ej. http://192.168.1.10:3030).",
      });
      return;
    }
    setTestingConn(true);
    setConnFeedback(null);
    const res = await fetchServerHealth(normalized);
    setTestingConn(false);
    if (!res.ok) {
      setConnFeedback({ ok: false, text: res.error });
      return;
    }
    setServerUrlInput(normalized);
    setConnFeedback({
      ok: true,
      text: `Conexión correcta: servidor v${res.data.app_version} (esquema ${res.data.schema_version}).`,
    });
  }

  function handleGuardarConexion() {
    const saved = setServerUrl(serverUrlInput);
    if (saved === null) {
      notify("Ingresá una dirección de servidor válida.", "error");
      return;
    }
    setServerUrlInput(saved);
    setEditingConn(false);
    setConnFeedback(null);
    notify(`Servidor configurado en ${saved}.`, "success");
    onServerUrlChanged?.();
  }

  async function handleBuscarLan() {
    setSearchingLan(true);
    setFoundServers([]);
    const res = await descubrirServidoresLan();
    setSearchingLan(false);
    if (!res.ok) {
      notify(res.error, "warning");
      return;
    }
    setFoundServers(res.data);
    if (res.data.length === 0) {
      notify("No se encontraron servidores automáticamente en la red local.", "info");
    }
  }

  async function handleBuscarActualizaciones() {
    setCheckingUpdates(true);
    const state = await buscarActualizaciones();
    setCheckingUpdates(false);
    setUpdateState(state);
    notify(state.mensaje, state.hayActualizacion ? "info" : "success");
  }

  async function handleInstalarActualizacion() {
    setInstallingUpdate(true);
    notify("Descargando e instalando la actualización firmada...", "info");
    const res = await instalarActualizacion(getServerUrl());
    setInstallingUpdate(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(res.data, "success");
  }

  function handleToggleAnimacion(checked: boolean) {
    setAnimacionInicio(checked);
    setMostrarAnimacionInicio(checked);
    notify(
      checked
        ? "Animación de inicio activada en este equipo."
        : "Animación de inicio desactivada en este equipo.",
      "info",
    );
  }

  const conectado = serverStatus !== null;
  const activeUrl = getServerUrl();

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#111827]">Configuración</h1>
        <p className="text-sm text-[#4b5563]">
          Administración del negocio, respaldos, conexión en red local y preferencias del equipo.
        </p>
      </header>

      <nav
        aria-label="Secciones de configuración"
        className="flex flex-wrap border-b border-[#d1d5db] bg-[#f9fafb] px-6"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-[#c5171a]" : "text-[#4b5563] hover:text-[#111827]"
              }`}
            >
              {t.label}
              {t.id === "backups" && backupsData?.alerta_sin_backup_reciente && (
                <span className="h-2 w-2 rounded-full bg-[#c2410c]" aria-hidden="true" />
              )}
              {t.id === "conexion" && !conectado && (
                <span className="h-2 w-2 rounded-full bg-[#b91c1c]" aria-hidden="true" />
              )}
              {active && <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#c5171a]" />}
            </button>
          );
        })}
      </nav>

      <div className="scroll-stable flex-1 overflow-y-auto px-6 py-5">
        {tab === "negocio" && (
          <section className="max-w-2xl">
            <h2 className="text-sm font-semibold text-[#111827]">Datos comerciales del negocio</h2>
            <p className="mt-1 text-xs text-[#4b5563]">
              Se guardan en el servidor y se comparten entre todas las computadoras. Se imprimen en
              los 4 comprobantes PDF.
            </p>
            {negocio === null ? (
              <p className="mt-4 text-sm text-[#4b5563]">
                Conectate al servidor local para editar los datos comerciales.
              </p>
            ) : (
              <form onSubmit={(e) => void handleGuardarNegocio(e)} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="text-xs font-medium text-[#374151]">
                    Nombre comercial
                    <input
                      type="text"
                      value={negocio.nombre_comercial}
                      onChange={(e) => setNegocio({ ...negocio, nombre_comercial: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    CUIT
                    <input
                      type="text"
                      value={negocio.cuit}
                      onChange={(e) => setNegocio({ ...negocio, cuit: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Dirección
                    <input
                      type="text"
                      value={negocio.direccion}
                      onChange={(e) => setNegocio({ ...negocio, direccion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Teléfono
                    <input
                      type="text"
                      value={negocio.telefono}
                      onChange={(e) => setNegocio({ ...negocio, telefono: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151] sm:col-span-2">
                    Email
                    <input
                      type="email"
                      value={negocio.email}
                      onChange={(e) => setNegocio({ ...negocio, email: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="carpeta-backups-input"
                      className="text-xs font-medium text-[#374151]"
                    >
                      Carpeta de backups (en la PC Principal)
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="carpeta-backups-input"
                        type="text"
                        value={negocio.carpeta_backups}
                        onChange={(e) =>
                          setNegocio({ ...negocio, carpeta_backups: e.target.value })
                        }
                        className="min-w-0 flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleElegirCarpetaBackups()}
                        className="btn-tactile shrink-0 rounded-md border border-[#d1d5db] bg-white px-3 py-2 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6]"
                      >
                        Elegir carpeta...
                      </button>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingNegocio}
                    className="btn-tactile rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
                  >
                    {savingNegocio ? "Guardando..." : "Guardar datos comerciales"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {tab === "backups" && (
          <section className="max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">Backups y recuperación</h2>
                <p className="mt-0.5 text-xs text-[#4b5563]">
                  Respaldos diarios con rotación automática (conserva los últimos 14 diarios
                  borrando los más antiguos). Siempre se mantiene al menos 1 backup válido.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedBackupIds.length > 0 && (
                  <button
                    type="button"
                    disabled={deletingBackups}
                    onClick={() => setConfirmDeleteBackups(true)}
                    className="btn-tactile rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-medium text-[#b91c1c] hover:bg-[#fee2e2] disabled:opacity-40"
                  >
                    Eliminar seleccionados ({selectedBackupIds.length})
                  </button>
                )}
                <button
                  type="button"
                  disabled={creatingBackup || !conectado}
                  onClick={() => void handleCrearBackup()}
                  className="btn-tactile rounded-md bg-[#c5171a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#a81215] disabled:opacity-40"
                >
                  {creatingBackup ? "Generando..." : "Crear backup ahora"}
                </button>
              </div>
            </div>

            {backupsData?.alerta_sin_backup_reciente && (
              <p className="mt-4 rounded-md border border-[#fed7aa] bg-[#ffedd5] px-3.5 py-2.5 text-xs font-medium text-[#9a3412]">
                No se registró un backup válido en las últimas 24 horas. Generá una copia manual.
              </p>
            )}

            {backupsData !== null && (
              <p className="mt-3 text-xs text-[#4b5563]">
                Carpeta activa:{" "}
                <span className="font-medium text-[#111827]">{backupsData.carpeta_backups}</span>
              </p>
            )}

            {backupsData === null ? (
              <p className="mt-4 text-sm text-[#4b5563]">
                Conectate al servidor para administrar los backups.
              </p>
            ) : backupsData.items.length === 0 ? (
              <p className="mt-4 text-sm text-[#4b5563]">Todavía no hay backups registrados.</p>
            ) : (
              <table className="mt-4 w-full text-left text-sm">
                <thead className="border-b border-[#d1d5db] text-xs font-semibold text-[#374151]">
                  <tr>
                    <th className="w-8 py-2.5 pr-2">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos los backups"
                        checked={
                          backupsData.items.length > 0 &&
                          selectedBackupIds.length === backupsData.items.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBackupIds(backupsData.items.map((item) => item.id));
                          } else {
                            setSelectedBackupIds([]);
                          }
                        }}
                        className="h-3.5 w-3.5 accent-[#c5171a]"
                      />
                    </th>
                    <th className="py-2.5 pr-3">Fecha y hora</th>
                    <th className="py-2.5 pr-3">Tipo</th>
                    <th className="py-2.5 pr-3">Esquema</th>
                    <th className="py-2.5 pr-3 text-right">Tamaño</th>
                    <th className="py-2.5 pr-3">Estado</th>
                    <th className="py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d1d5db]">
                  {backupsData.items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-[#e5e7eb]/60">
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar backup ${item.nombre_archivo}`}
                          checked={selectedBackupIds.includes(item.id)}
                          onChange={() => toggleBackupSelection(item.id)}
                          className="h-3.5 w-3.5 accent-[#c5171a]"
                        />
                      </td>
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#374151]">
                        {formatFechaHora(item.fecha_hora)}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-medium text-[#111827]">
                        {TIPO_BACKUP_LABEL[item.tipo] ?? item.tipo}
                      </td>
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-[#4b5563]">
                        {item.version_esquema}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-xs tabular-nums text-[#374151]">
                        {formatBytes(item.tamano_bytes)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={item.estado === "OK" ? "ACTIVO" : "ANULADO"} />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {item.estado === "OK" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleExportarBackup(item)}
                              className="mr-3 text-xs font-medium text-[#374151] hover:text-[#111827]"
                            >
                              Exportar
                            </button>
                            <button
                              type="button"
                              onClick={() => setRestoreTarget(item)}
                              className="text-xs font-medium text-[#b91c1c] hover:underline"
                            >
                              Restaurar
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-[#b91c1c]">
                            {item.detalle_error ?? "Error"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {tab === "conexion" && (
          <div className="max-w-2xl divide-y divide-[#d1d5db]">
            <section className="pb-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Conexión y red local</h2>
                  <p className="mt-0.5 text-xs text-[#4b5563]">
                    Dirección de la PC Principal que aloja pedemonte-server.
                  </p>
                </div>
                <StatusBadge value={conectado ? "CONFIRMADO" : "ANULADO"} />
              </div>

              <div
                className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm ${
                  conectado
                    ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#14532d]"
                    : "border-[#fecaca] bg-[#fef2f2] text-[#7f1d1d]"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {conectado ? "Conectado al servidor" : "Sin conexión con el servidor"}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums">
                    {activeUrl}
                    {conectado && serverStatus !== null
                      ? ` | Servidor v${serverStatus.app_version} | Esquema ${serverStatus.schema_version} | Cliente v${CLIENT_VERSION}`
                      : ` | Cliente v${CLIENT_VERSION}`}
                  </p>
                </div>
                {conectado && !editingConn && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerUrlInput(activeUrl);
                      setEditingConn(true);
                    }}
                    className="btn-tactile shrink-0 rounded-md border border-[#86efac] bg-white px-3 py-1.5 text-xs font-medium text-[#15803d] hover:bg-[#dcfce7]"
                  >
                    Configurar conexión
                  </button>
                )}
              </div>

              {(editingConn || !conectado) && (
                <div className="mt-4 space-y-3 border-t border-[#e5e7eb] pt-4">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      aria-label="Dirección del servidor"
                      value={serverUrlInput}
                      onChange={(e) => setServerUrlInput(e.target.value)}
                      placeholder="http://192.168.1.10:3030"
                      className="min-w-[220px] flex-1 rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={testingConn}
                      onClick={() => void handleProbarConexion()}
                      className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3 py-2 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-50"
                    >
                      {testingConn ? "Probando..." : "Probar conexión"}
                    </button>
                    <button
                      type="button"
                      onClick={handleGuardarConexion}
                      className="btn-tactile rounded-md bg-[#c5171a] px-3 py-2 text-xs font-medium text-white hover:bg-[#a81215]"
                    >
                      Guardar
                    </button>
                    {conectado && (
                      <button
                        type="button"
                        onClick={() => {
                          setServerUrlInput(activeUrl);
                          setEditingConn(false);
                          setConnFeedback(null);
                        }}
                        className="rounded-md px-3 py-2 text-xs font-medium text-[#4b5563] hover:text-[#111827]"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={searchingLan}
                    onClick={() => void handleBuscarLan()}
                    className="text-xs font-medium text-[#c5171a] hover:underline disabled:opacity-50"
                  >
                    {searchingLan ? "Buscando en red local..." : "Buscar servidor en red local"}
                  </button>

                  {connFeedback !== null && (
                    <p
                      className={`text-xs font-medium ${connFeedback.ok ? "text-[#15803d]" : "text-[#b91c1c]"}`}
                    >
                      {connFeedback.text}
                    </p>
                  )}

                  {foundServers.length > 0 && (
                    <ul className="divide-y divide-[#d1d5db] rounded-md border border-[#d1d5db] bg-[#f9fafb]">
                      {foundServers.map((srv) => (
                        <li
                          key={srv.url}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#111827]">{srv.hostname}</p>
                            <p className="tabular-nums text-[#4b5563]">
                              {srv.url} | v{srv.app_version}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setServerUrlInput(srv.url);
                              const saved = setServerUrl(srv.url);
                              if (saved !== null) {
                                setEditingConn(false);
                                notify(`Conectado a ${srv.hostname} (${saved}).`, "success");
                                onServerUrlChanged?.();
                              }
                            }}
                            className="rounded border border-[#d1d5db] bg-white px-2.5 py-1 font-medium text-[#c5171a] hover:bg-[#fef2f2]"
                          >
                            Usar
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            <section className="pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Actualizaciones</h2>
                  <p className="mt-0.5 text-xs text-[#4b5563]">
                    Consulta el servidor local o GitHub Releases sin bloquear el trabajo sin
                    Internet.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkingUpdates}
                  onClick={() => void handleBuscarActualizaciones()}
                  className="btn-tactile shrink-0 rounded-md border border-[#d1d5db] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-50"
                >
                  {checkingUpdates ? "Consultando..." : "Buscar actualizaciones"}
                </button>
              </div>
              {updateState !== null && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p
                    className={`text-xs font-medium ${updateState.hayActualizacion ? "text-[#1d4ed8]" : "text-[#4b5563]"}`}
                  >
                    {updateState.mensaje}
                  </p>
                  {updateState.hayActualizacion && updateState.versionDisponible !== null && (
                    <button
                      type="button"
                      disabled={installingUpdate}
                      onClick={() => void handleInstalarActualizacion()}
                      className="btn-tactile shrink-0 rounded-md bg-[#c5171a] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
                    >
                      {installingUpdate
                        ? "Descargando e instalando..."
                        : `Descargar e instalar v${updateState.versionDisponible}`}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "preferencias" && (
          <div className="max-w-2xl divide-y divide-[#d1d5db]">
            <section className="pb-6">
              <h2 className="text-sm font-semibold text-[#111827]">Apariencia e inicio</h2>
              <div className="mt-3 flex items-center justify-between gap-4">
                <label htmlFor="toggle-splash" className="cursor-pointer text-sm text-[#111827]">
                  Mostrar animación de inicio al abrir la aplicación
                </label>
                <input
                  id="toggle-splash"
                  type="checkbox"
                  checked={animacionInicio}
                  onChange={(e) => handleToggleAnimacion(e.target.checked)}
                  className="h-4 w-4 accent-[#c5171a]"
                />
              </div>
            </section>

            <section className="pt-6">
              <h2 className="text-sm font-semibold text-[#111827]">Atajos de teclado</h2>
              <p className="mt-1 text-xs text-[#4b5563]">
                Atajos disponibles en toda la aplicación para moverse y operar más rápido.
              </p>
              <ul className="mt-3 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
                {APP_SHORTCUTS.map((shortcut) => (
                  <li
                    key={shortcut.id}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-[#111827]">{shortcut.description}</span>
                    <kbd className="shrink-0 rounded border border-[#d1d5db] bg-[#f3f4f6] px-2 py-0.5 font-sans text-xs font-medium text-[#374151]">
                      {shortcut.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>

      {restoreTarget !== null && (
        <ConfirmDialog
          title="Restaurar base de datos"
          description={`Se reemplazarán los datos actuales por el backup ${restoreTarget.nombre_archivo} (esquema ${restoreTarget.version_esquema}). Antes de restaurar se guardará una copia de emergencia automática.`}
          confirmLabel="Restaurar backup"
          danger
          busy={restoringBackup}
          onConfirm={() => void handleConfirmarRestauracion()}
          onCancel={() => setRestoreTarget(null)}
        />
      )}

      {confirmDeleteBackups && (
        <ConfirmDialog
          title="Eliminar backups seleccionados"
          description={`Se eliminarán permanentemente ${selectedBackupIds.length} ${selectedBackupIds.length === 1 ? "backup" : "backups"} del disco. El servidor conservará siempre al menos 1 copia válida.`}
          confirmLabel="Eliminar"
          danger
          busy={deletingBackups}
          onConfirm={() => void handleConfirmarEliminarBackups()}
          onCancel={() => setConfirmDeleteBackups(false)}
        />
      )}
    </div>
  );
}
