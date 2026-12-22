import { useEffect, useState } from "react";
import logoRojo from "./assets/logo-rojo.svg";
import { ContextMenuProvider } from "./components/ContextMenu";
import { StartupSplash } from "./components/StartupSplash";
import { ToastProvider } from "./components/ToastProvider";
import { ClientesView } from "./features/clientes/ClientesView";
import { ConfiguracionView } from "./features/configuracion/ConfiguracionView";
import { EntregasView } from "./features/entregas/EntregasView";
import { InicioView } from "./features/inicio/InicioView";
import { MovimientosView } from "./features/movimientos/MovimientosView";
import { ProductosView } from "./features/productos/ProductosView";
import {
  CLIENT_VERSION,
  DEFAULT_SERVER_URL,
  type ServerStatus,
  fetchServerHealth,
  isClientCompatible,
} from "./lib/api";
import { getMostrarAnimacionInicio, prefersReducedMotion } from "./lib/preferences";

type Section = "inicio" | "clientes" | "movimientos" | "entregas" | "productos" | "configuracion";

type ConnectionState =
  | { kind: "checking" }
  | { kind: "connected"; status: ServerStatus; compatible: boolean | null }
  | { kind: "offline"; message: string };

const NAV_ITEMS: ReadonlyArray<{ id: Section; label: string }> = [
  { id: "inicio", label: "Inicio" },
  { id: "clientes", label: "Clientes y Obras" },
  { id: "movimientos", label: "Movimientos" },
  { id: "entregas", label: "Entregas" },
  { id: "productos", label: "Productos" },
];

export function App() {
  const [section, setSection] = useState<Section>("clientes");
  const [connection, setConnection] = useState<ConnectionState>({ kind: "checking" });
  const [showSplash, setShowSplash] = useState<boolean>(
    () => getMostrarAnimacionInicio() && !prefersReducedMotion(),
  );
  const [logoBounceKey, setLogoBounceKey] = useState(0);

  useEffect(() => {
    let active = true;

    fetchServerHealth(DEFAULT_SERVER_URL).then((result) => {
      if (!active) {
        return;
      }
      if (result.ok) {
        setConnection({
          kind: "connected",
          status: result.data,
          compatible: isClientCompatible(CLIENT_VERSION, result.data.min_client_version),
        });
      } else {
        setConnection({ kind: "offline", message: result.error });
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const serverReady = connection.kind !== "checking";
  const serverStatus = connection.kind === "connected" ? connection.status : null;

  return (
    <ToastProvider>
      <ContextMenuProvider
        defaultFixedItems={[
          { id: "nav-inicio", label: "Ir a Inicio", onSelect: () => setSection("inicio") },
          {
            id: "nav-clientes",
            label: "Ir a Clientes y Obras",
            onSelect: () => setSection("clientes"),
          },
          {
            id: "nav-movimientos",
            label: "Ir a Movimientos",
            onSelect: () => setSection("movimientos"),
          },
        ]}
      >
        <div className="flex h-screen bg-[#f3f4f6] text-[#1f2937]">
          <aside className="flex w-60 shrink-0 flex-col border-r border-[#e5e7eb] bg-white">
            <div className="border-b border-[#e5e7eb] px-5 py-4">
              <button
                type="button"
                onClick={() => setLogoBounceKey((k) => k + 1)}
                title="Pedemonte Materiales"
                className="btn-tactile block cursor-pointer rounded focus:outline-none"
              >
                <img
                  key={logoBounceKey}
                  src={logoRojo}
                  alt="Pedemonte Materiales"
                  className={`h-8 w-auto ${logoBounceKey > 0 ? "anim-pop-in" : ""}`}
                />
              </button>
            </div>

            <nav aria-label="Navegación principal" className="flex-1 space-y-0.5 px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`btn-tactile relative flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      active
                        ? "bg-[#fef2f2] font-medium text-[#c5171a]"
                        : "text-[#1f2937] hover:bg-[#f9fafb]"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r bg-[#c5171a]"
                      />
                    )}
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#e5e7eb] px-3 py-3">
              <button
                type="button"
                onClick={() => setSection("configuracion")}
                className={`btn-tactile relative flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  section === "configuracion"
                    ? "bg-[#fef2f2] font-medium text-[#c5171a]"
                    : "text-[#1f2937] hover:bg-[#f9fafb]"
                }`}
              >
                {section === "configuracion" && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r bg-[#c5171a]"
                  />
                )}
                Configuración
              </button>

              <div className="mt-2 px-3 text-xs text-[#6b7280]">
                {connection.kind === "checking" && <p>Verificando conexión...</p>}
                {connection.kind === "connected" && (
                  <p>
                    Servidor v{connection.status.app_version} (esquema{" "}
                    {connection.status.schema_version})
                  </p>
                )}
                {connection.kind === "connected" && connection.compatible === false && (
                  <p className="mt-1 font-medium text-[#c5171a]">
                    Cliente anterior a la versión mínima (v{connection.status.min_client_version}).
                  </p>
                )}
                {connection.kind === "offline" && <p>{connection.message}</p>}
              </div>
            </div>
          </aside>

          <main className="min-w-0 flex-1 overflow-hidden">
            {section === "inicio" && <InicioView onNavigate={(target) => setSection(target)} />}
            {section === "clientes" && <ClientesView />}
            {section === "movimientos" && <MovimientosView />}
            {section === "entregas" && <EntregasView />}
            {section === "productos" && <ProductosView />}
            {section === "configuracion" && (
              <ConfiguracionView
                serverStatus={serverStatus}
                onReplaySplash={() => setShowSplash(true)}
              />
            )}
          </main>
        </div>

        {showSplash && <StartupSplash ready={serverReady} onFinish={() => setShowSplash(false)} />}
      </ContextMenuProvider>
    </ToastProvider>
  );
}

export default App;
