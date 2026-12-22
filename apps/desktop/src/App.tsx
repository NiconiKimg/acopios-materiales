import { useEffect, useState } from "react";
import logoRojo from "./assets/logo-rojo.svg";
import { ClientesView } from "./features/clientes/ClientesView";
import { ProductosView } from "./features/productos/ProductosView";
import {
  CLIENT_VERSION,
  DEFAULT_SERVER_URL,
  type ServerStatus,
  fetchServerHealth,
  isClientCompatible,
} from "./lib/api";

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

  return (
    <div className="flex h-screen bg-[#f3f4f6] text-[#1f2937]">
      <aside className="flex w-60 shrink-0 flex-col border-r border-[#e5e7eb] bg-white">
        <div className="border-b border-[#e5e7eb] px-5 py-4">
          <img src={logoRojo} alt="Pedemonte Materiales" className="h-8 w-auto" />
        </div>

        <nav aria-label="Navegación principal" className="flex-1 space-y-0.5 px-3 py-3">
          {NAV_ITEMS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? "bg-[#fef2f2] font-medium text-[#c5171a]"
                    : "text-[#1f2937] hover:bg-[#f9fafb]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#e5e7eb] px-3 py-3">
          <button
            type="button"
            onClick={() => setSection("configuracion")}
            className={`flex w-full items-center rounded-md px-3 py-2 text-left text-sm transition-colors ${
              section === "configuracion"
                ? "bg-[#fef2f2] font-medium text-[#c5171a]"
                : "text-[#1f2937] hover:bg-[#f9fafb]"
            }`}
          >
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
        {section === "clientes" ? (
          <ClientesView />
        ) : section === "productos" ? (
          <ProductosView />
        ) : (
          <div className="flex h-full items-center justify-center bg-white px-8 text-center">
            <p className="text-sm text-[#6b7280]">
              Esta sección se incorporará en los próximos hitos.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
