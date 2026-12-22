import { useEffect, useState } from "react";
import logoBlanco from "./assets/logo-blanco.svg";
import {
  CLIENT_VERSION,
  DEFAULT_SERVER_URL,
  type ServerStatus,
  fetchServerHealth,
  isClientCompatible,
} from "./lib/api";

type ConnectionState =
  | { kind: "checking" }
  | { kind: "connected"; status: ServerStatus; compatible: boolean | null }
  | { kind: "offline"; message: string };

export function App() {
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
    <div className="min-h-screen flex flex-col bg-[#f3f4f6] text-[#1f2937]">
      <header className="bg-[#c5171a] text-white px-6 py-4 flex items-center justify-between border-b border-[#a81215]">
        <img src={logoBlanco} alt="Pedemonte Materiales" className="h-9 w-auto" />
        <span className="text-xs font-medium tracking-wide opacity-90">v{CLIENT_VERSION}</span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <section className="w-full max-w-xl border border-[#e5e7eb] bg-white px-8 py-8">
          <h1 className="text-2xl font-semibold text-[#1f2937]">Sistema de gestión de acopios</h1>
          <p className="mt-2 text-sm text-[#6b7280]">
            Base del cliente de escritorio lista para conectar con el servidor local en{" "}
            <code className="text-[#1f2937]">{DEFAULT_SERVER_URL}</code>.
          </p>

          <div className="mt-6 pt-5 border-t border-[#e5e7eb] text-sm">
            {connection.kind === "checking" && (
              <p className="text-[#6b7280]">Verificando conexión con el servidor...</p>
            )}

            {connection.kind === "connected" && (
              <div className="space-y-1">
                <p className="font-medium text-[#1f2937]">
                  Servidor conectado (v{connection.status.app_version}, esquema{" "}
                  {connection.status.schema_version})
                </p>
                {connection.compatible === false && (
                  <p className="text-[#c5171a] font-medium">
                    Esta versión del cliente es anterior a la mínima requerida (v
                    {connection.status.min_client_version}).
                  </p>
                )}
              </div>
            )}

            {connection.kind === "offline" && (
              <p className="text-[#6b7280]">{connection.message}.</p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
