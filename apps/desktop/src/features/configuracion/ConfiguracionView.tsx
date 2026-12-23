import { useEffect, useState } from "react";
import { useToast } from "../../components/ToastProvider";
import { CLIENT_VERSION, DEFAULT_SERVER_URL, type ServerStatus } from "../../lib/api";
import {
  type ConfiguracionNegocio,
  actualizarConfiguracion,
  obtenerConfiguracion,
} from "../../lib/documentosApi";
import { getMostrarAnimacionInicio, setMostrarAnimacionInicio } from "../../lib/preferences";
import { APP_SHORTCUTS } from "../../lib/shortcuts";

interface ConfiguracionViewProps {
  serverStatus: ServerStatus | null;
}

export function ConfiguracionView({ serverStatus }: ConfiguracionViewProps) {
  const { notify } = useToast();
  const [animacionInicio, setAnimacionInicio] = useState<boolean>(() =>
    getMostrarAnimacionInicio(),
  );
  const [negocio, setNegocio] = useState<ConfiguracionNegocio | null>(null);
  const [savingNegocio, setSavingNegocio] = useState(false);

  useEffect(() => {
    let active = true;
    obtenerConfiguracion().then((res) => {
      if (active && res.ok) {
        setNegocio(res.data);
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
    notify("Datos comerciales guardados. Se aplicarán en los próximos PDFs.", "success");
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

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white">
      <header className="border-b border-[#d1d5db] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#111827]">Configuración</h1>
        <p className="text-sm text-[#4b5563]">
          Preferencias locales de la interfaz y estado de conexión con el servidor.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-x-10 px-6 lg:grid-cols-2">
        <div className="divide-y divide-[#d1d5db]">
          <section className="py-5">
            <h2 className="text-sm font-semibold text-[#111827]">Datos comerciales del negocio</h2>
            <p className="mt-1 text-xs text-[#4b5563]">
              Se imprimen en los encabezados y pies de los 4 comprobantes PDF.
            </p>
            {negocio === null ? (
              <p className="mt-3 text-xs text-[#4b5563]">
                Conectate al servidor local para editar los datos comerciales.
              </p>
            ) : (
              <form onSubmit={(e) => void handleGuardarNegocio(e)} className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-[#374151]">
                    Nombre comercial
                    <input
                      type="text"
                      value={negocio.nombre_comercial}
                      onChange={(e) => setNegocio({ ...negocio, nombre_comercial: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    CUIT
                    <input
                      type="text"
                      value={negocio.cuit}
                      onChange={(e) => setNegocio({ ...negocio, cuit: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Dirección
                    <input
                      type="text"
                      value={negocio.direccion}
                      onChange={(e) => setNegocio({ ...negocio, direccion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Teléfono
                    <input
                      type="text"
                      value={negocio.telefono}
                      onChange={(e) => setNegocio({ ...negocio, telefono: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Email
                    <input
                      type="email"
                      value={negocio.email}
                      onChange={(e) => setNegocio({ ...negocio, email: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#374151]">
                    Carpeta de backups
                    <input
                      type="text"
                      value={negocio.carpeta_backups}
                      onChange={(e) => setNegocio({ ...negocio, carpeta_backups: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-1.5 text-sm text-[#111827] focus:border-[#c5171a] focus:outline-none"
                    />
                  </label>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingNegocio}
                    className="btn-tactile rounded-md bg-[#c5171a] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
                  >
                    {savingNegocio ? "Guardando..." : "Guardar datos comerciales"}
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="py-5">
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
        </div>

        <div className="divide-y divide-[#d1d5db]">
          <section className="py-5">
            <h2 className="text-sm font-semibold text-[#111827]">Atajos de teclado</h2>
            <p className="mt-1 text-xs text-[#4b5563]">
              Atajos disponibles en toda la aplicación para moverse y operar más rápido.
            </p>
            <ul className="mt-3 divide-y divide-[#d1d5db] border-t border-b border-[#d1d5db]">
              {APP_SHORTCUTS.map((shortcut) => (
                <li
                  key={shortcut.id}
                  className="flex items-center justify-between gap-4 py-2 text-sm"
                >
                  <span className="text-[#111827]">{shortcut.description}</span>
                  <kbd className="shrink-0 rounded border border-[#d1d5db] bg-[#f3f4f6] px-2 py-0.5 font-sans text-xs font-medium text-[#374151]">
                    {shortcut.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </section>

          <section className="py-5">
            <h2 className="text-sm font-semibold text-[#111827]">Servidor local</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#4b5563]">Dirección configurada</dt>
                <dd className="tabular-nums text-[#111827]">{DEFAULT_SERVER_URL}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#4b5563]">Versión del cliente</dt>
                <dd className="tabular-nums text-[#111827]">v{CLIENT_VERSION}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#4b5563]">Versión del servidor</dt>
                <dd className="tabular-nums text-[#111827]">
                  {serverStatus !== null ? `v${serverStatus.app_version}` : "Sin conexión"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#4b5563]">Esquema de base de datos</dt>
                <dd className="text-[#111827]">
                  {serverStatus !== null ? serverStatus.schema_version : "-"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
