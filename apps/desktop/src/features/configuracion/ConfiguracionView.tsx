import { useState } from "react";
import { useToast } from "../../components/ToastProvider";
import { CLIENT_VERSION, DEFAULT_SERVER_URL, type ServerStatus } from "../../lib/api";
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
      <header className="border-b border-[#e5e7eb] px-6 py-4">
        <h1 className="text-xl font-semibold text-[#1f2937]">Configuración</h1>
        <p className="text-sm text-[#6b7280]">
          Preferencias locales de la interfaz y estado de conexión con el servidor.
        </p>
      </header>

      <div className="max-w-2xl divide-y divide-[#e5e7eb] px-6">
        <section className="py-5">
          <h2 className="text-sm font-semibold text-[#1f2937]">Apariencia e inicio</h2>
          <p className="mt-1 text-xs text-[#6b7280]">
            Estas preferencias se guardan únicamente en esta computadora y también respetan la
            configuración de movimiento reducido de Windows.
          </p>

          <div className="mt-4 flex items-center justify-between gap-4">
            <label htmlFor="toggle-splash" className="cursor-pointer text-sm text-[#1f2937]">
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

        <section className="py-5">
          <h2 className="text-sm font-semibold text-[#1f2937]">Atajos de teclado</h2>
          <p className="mt-1 text-xs text-[#6b7280]">
            Atajos disponibles en toda la aplicación para moverse y operar más rápido.
          </p>
          <ul className="mt-3 divide-y divide-[#e5e7eb] border-t border-b border-[#e5e7eb]">
            {APP_SHORTCUTS.map((shortcut) => (
              <li
                key={shortcut.id}
                className="flex items-center justify-between gap-4 py-2 text-sm"
              >
                <span className="text-[#1f2937]">{shortcut.description}</span>
                <kbd className="shrink-0 rounded border border-[#e5e7eb] bg-[#f9fafb] px-2 py-0.5 font-sans text-xs font-medium text-[#6b7280]">
                  {shortcut.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </section>

        <section className="py-5">
          <h2 className="text-sm font-semibold text-[#1f2937]">Servidor local</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#6b7280]">Dirección configurada</dt>
              <dd className="tabular-nums text-[#1f2937]">{DEFAULT_SERVER_URL}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#6b7280]">Versión del cliente</dt>
              <dd className="tabular-nums text-[#1f2937]">v{CLIENT_VERSION}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#6b7280]">Versión del servidor</dt>
              <dd className="tabular-nums text-[#1f2937]">
                {serverStatus !== null ? `v${serverStatus.app_version}` : "Sin conexión"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#6b7280]">Esquema de base de datos</dt>
              <dd className="text-[#1f2937]">
                {serverStatus !== null ? serverStatus.schema_version : "-"}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
