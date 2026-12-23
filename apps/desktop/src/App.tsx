import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import logoRojo from "./assets/logo-rojo.svg";
import { type ContextMenuItem, ContextMenuProvider } from "./components/ContextMenu";
import { StartupSplash } from "./components/StartupSplash";
import { ToastProvider } from "./components/ToastProvider";
import { ClientesView } from "./features/clientes/ClientesView";
import {
  CLIENT_VERSION,
  type ServerStatus,
  fetchServerHealth,
  getServerUrl,
  isClientCompatible,
} from "./lib/api";
import { buscarActualizaciones } from "./lib/backupsApi";
import { getMostrarAnimacionInicio, prefersReducedMotion } from "./lib/preferences";
import { focusCurrentSearchInput } from "./lib/shortcuts";

const InicioView = lazy(() =>
  import("./features/inicio/InicioView").then((m) => ({ default: m.InicioView })),
);
const MovimientosView = lazy(() =>
  import("./features/movimientos/MovimientosView").then((m) => ({ default: m.MovimientosView })),
);
const EntregasView = lazy(() =>
  import("./features/entregas/EntregasView").then((m) => ({ default: m.EntregasView })),
);
const ProductosView = lazy(() =>
  import("./features/productos/ProductosView").then((m) => ({ default: m.ProductosView })),
);
const ConfiguracionView = lazy(() =>
  import("./features/configuracion/ConfiguracionView").then((m) => ({
    default: m.ConfiguracionView,
  })),
);

function ViewFallback() {
  return (
    <div className="flex h-full items-center justify-center bg-white text-sm text-[#4b5563]">
      Cargando...
    </div>
  );
}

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

const SHORTCUT_SECTIONS: Record<string, Section> = {
  "1": "inicio",
  "2": "clientes",
  "3": "movimientos",
  "4": "entregas",
  "5": "productos",
  "6": "configuracion",
};

export function App() {
  const [section, setSection] = useState<Section>("clientes");
  const [connection, setConnection] = useState<ConnectionState>({ kind: "checking" });
  const [showSplash, setShowSplash] = useState<boolean>(
    () => getMostrarAnimacionInicio() && !prefersReducedMotion(),
  );
  const [logoBounceKey, setLogoBounceKey] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [pendingObra, setPendingObra] = useState<{ id: number; clienteNombre: string } | null>(
    null,
  );
  const [updateAvailableVersion, setUpdateAvailableVersion] = useState<string | null>(null);

  const handleOpenObraFromInicio = useCallback((obraId: number, clienteNombre: string) => {
    setPendingObra({ id: obraId, clienteNombre });
    setSection("clientes");
  }, []);

  const clearPendingObra = useCallback(() => {
    setPendingObra(null);
  }, []);

  const checkHealth = useCallback(() => {
    fetchServerHealth(getServerUrl()).then((result) => {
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
  }, []);

  const refreshView = useCallback(() => {
    setRefreshTick((t) => t + 1);
    checkHealth();
  }, [checkHealth]);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void buscarActualizaciones(getServerUrl()).then((state) => {
        if (active && state.hayActualizacion && state.versionDisponible !== null) {
          setUpdateAvailableVersion(state.versionDisponible);
        }
      });
    }, 2500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        const targetSection = SHORTCUT_SECTIONS[event.key];
        if (targetSection !== undefined) {
          event.preventDefault();
          setSection(targetSection);
          return;
        }
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "k") {
          event.preventDefault();
          focusCurrentSearchInput();
          return;
        }
        if (key === "r") {
          event.preventDefault();
          refreshView();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refreshView]);

  const generalContextItems = useMemo<ContextMenuItem[]>(
    () => [
      { id: "ctx-refresh", label: "Actualizar vista", onSelect: refreshView },
      { id: "ctx-inicio", label: "Ir a Inicio", onSelect: () => setSection("inicio") },
      {
        id: "ctx-clientes",
        label: "Ir a Clientes y Obras",
        onSelect: () => setSection("clientes"),
      },
      {
        id: "ctx-movimientos",
        label: "Ir a Movimientos",
        onSelect: () => setSection("movimientos"),
      },
      {
        id: "ctx-entregas",
        label: "Ir a Entregas",
        onSelect: () => setSection("entregas"),
      },
      {
        id: "ctx-productos",
        label: "Ir a Productos",
        onSelect: () => setSection("productos"),
      },
      {
        id: "ctx-config",
        label: "Ir a Configuración",
        onSelect: () => setSection("configuracion"),
      },
    ],
    [refreshView],
  );

  const serverReady = connection.kind !== "checking";
  const serverStatus = connection.kind === "connected" ? connection.status : null;

  return (
    <ToastProvider>
      <ContextMenuProvider defaultFixedItems={generalContextItems}>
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
                {updateAvailableVersion !== null && (
                  <span
                    title={`Actualización v${updateAvailableVersion} disponible`}
                    aria-label={`Actualización v${updateAvailableVersion} disponible`}
                    className="ml-auto h-2 w-2 rounded-full bg-[#c5171a]"
                  />
                )}
              </button>

              {(connection.kind === "checking" ||
                connection.kind === "offline" ||
                (connection.kind === "connected" && connection.compatible === false)) && (
                <div className="mt-2 px-3 text-xs text-[#4b5563]">
                  {connection.kind === "checking" && <p>Verificando conexión...</p>}
                  {connection.kind === "connected" && connection.compatible === false && (
                    <p className="font-medium text-[#c5171a]">
                      Cliente anterior a la versión mínima (v{connection.status.min_client_version}
                      ).
                    </p>
                  )}
                  {connection.kind === "offline" && <p>{connection.message}</p>}
                </div>
              )}
            </div>
          </aside>

          <main key={`${section}-${refreshTick}`} className="min-w-0 flex-1 overflow-hidden">
            {connection.kind === "connected" &&
            connection.compatible === false &&
            section !== "configuracion" ? (
              <div className="flex h-full flex-col items-center justify-center bg-white px-8 text-center">
                <h1 className="text-lg font-semibold text-[#111827]">Actualización requerida</h1>
                <p className="mt-2 max-w-md text-sm text-[#4b5563]">
                  Esta aplicación cliente (v{CLIENT_VERSION}) es anterior a la versión mínima
                  requerida por el servidor (v{connection.status.min_client_version}). Para evitar
                  inconsistencias, actualizá antes de seguir operando.
                </p>
                <button
                  type="button"
                  onClick={() => setSection("configuracion")}
                  className="btn-tactile mt-5 rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215]"
                >
                  Ir a Configuración para actualizar
                </button>
              </div>
            ) : (
              <Suspense fallback={<ViewFallback />}>
                {section === "inicio" && (
                  <InicioView
                    onNavigate={(target) => setSection(target)}
                    onOpenObra={handleOpenObraFromInicio}
                  />
                )}
                {section === "clientes" && (
                  <ClientesView initialObra={pendingObra} onClearInitialObra={clearPendingObra} />
                )}
                {section === "movimientos" && <MovimientosView />}
                {section === "entregas" && <EntregasView />}
                {section === "productos" && <ProductosView />}
                {section === "configuracion" && (
                  <ConfiguracionView serverStatus={serverStatus} onServerUrlChanged={refreshView} />
                )}
              </Suspense>
            )}
          </main>
        </div>

        {showSplash && <StartupSplash ready={serverReady} onFinish={() => setShowSplash(false)} />}
      </ContextMenuProvider>
    </ToastProvider>
  );
}

export default App;
