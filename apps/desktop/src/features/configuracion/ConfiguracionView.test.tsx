import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ToastProvider";
import { ConfiguracionView } from "./ConfiguracionView";

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.localStorage?.clear();
});

function mockConfigFetch() {
  const backups = [
    {
      id: 1,
      ruta_archivo: "C:/backups/bkp-1.db",
      nombre_archivo: "bkp-1.db",
      tamano_bytes: 2048,
      sha256: "a".repeat(64),
      version_esquema: "0003",
      tipo: "MANUAL",
      estado: "OK",
      detalle_error: null,
      fecha_hora: "2026-12-23T12:00:00Z",
    },
    {
      id: 2,
      ruta_archivo: "C:/backups/bkp-2.db",
      nombre_archivo: "bkp-2.db",
      tamano_bytes: 2048,
      sha256: "b".repeat(64),
      version_esquema: "0003",
      tipo: "AUTOMATICO_DIARIO",
      estado: "OK",
      detalle_error: null,
      fecha_hora: "2026-12-22T12:00:00Z",
    },
  ];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/configuracion")) {
      return new Response(
        JSON.stringify({
          nombre_comercial: "Pedemonte Materiales",
          direccion: "Silvestre Begnis 1050",
          telefono: "3412715050",
          cuit: "30-71655456-9",
          email: "pedemontemat@gmail.com",
          carpeta_backups: "backups",
          frecuencia_backup: "DIARIA",
          actualizado_en: "2026-12-22T00:00:00Z",
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/backups/eliminar") && init?.method === "POST") {
      return new Response(
        JSON.stringify({
          eliminados: 1,
          mensaje: "Se eliminó 1 backup.",
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/backups") && init?.method === "POST") {
      return new Response(
        JSON.stringify({
          id: 3,
          ruta_archivo: "C:/backups/bkp-3.db",
          nombre_archivo: "bkp-3.db",
          tamano_bytes: 2048,
          sha256: "c".repeat(64),
          version_esquema: "0003",
          tipo: "MANUAL",
          estado: "OK",
          detalle_error: null,
          fecha_hora: "2026-12-23T14:00:00Z",
        }),
        { status: 201 },
      );
    }
    if (url.endsWith("/backups")) {
      return new Response(
        JSON.stringify({
          items: backups,
          carpeta_backups: "C:/backups",
          ultimo_backup_ok: null,
          alerta_sin_backup_reciente: true,
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/health")) {
      return new Response(
        JSON.stringify({
          status: "ok",
          app_version: "0.1.0",
          min_client_version: "0.1.0",
          schema_version: "0003",
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/latest.json") || url.endsWith("/releases/latest")) {
      return new Response("", { status: 404 });
    }
    return new Response(JSON.stringify({}), { status: 404 });
  });
}

describe("ConfiguracionView", () => {
  it("organiza en 4 pestañas, permite crear backup y colapsa la conexión cuando está conectada", async () => {
    mockConfigFetch();
    render(
      <ToastProvider>
        <ConfiguracionView
          serverStatus={{
            status: "ok",
            app_version: "0.1.0",
            min_client_version: "0.1.0",
            schema_version: "0003",
          }}
        />
      </ToastProvider>,
    );

    expect(
      await screen.findByText(/se comparten entre todas las computadoras/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Elegir carpeta..." })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Backups" }));
    expect(
      await screen.findByText(/No se registró un backup válido en las últimas 24 horas/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Crear backup ahora" }));
    expect(await screen.findByText(/Backup verificado creado/i)).toBeInTheDocument();

    const checkbox = await screen.findByLabelText("Seleccionar backup bkp-2.db");
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar seleccionados (1)" }));
    fireEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
    expect((await screen.findAllByText(/Se eliminó 1 backup\./i)).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Conexión y actualizaciones" }));
    expect(await screen.findByText("Conectado al servidor")).toBeInTheDocument();
    expect(screen.queryByLabelText("Dirección del servidor")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Configurar conexión" }));
    expect(screen.getByLabelText("Dirección del servidor")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Probar conexión" }));
    expect(await screen.findByText(/Conexión correcta: servidor v0\.1\.0/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Buscar actualizaciones" }));
    expect(
      (await screen.findAllByText(/No hay versiones más nuevas publicadas/i)).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("muestra el botón para descargar e instalar cuando hay una versión más nueva", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith("/configuracion")) {
        return new Response(
          JSON.stringify({
            nombre_comercial: "Pedemonte Materiales",
            direccion: "Silvestre Begnis 1050",
            telefono: "3412715050",
            cuit: "30-71655456-9",
            email: "pedemontemat@gmail.com",
            carpeta_backups: "backups",
            frecuencia_backup: "DIARIA",
            actualizado_en: "2026-12-22T00:00:00Z",
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/backups")) {
        return new Response(
          JSON.stringify({
            items: [],
            carpeta_backups: "C:/backups",
            ultimo_backup_ok: null,
            alerta_sin_backup_reciente: false,
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/updates/latest.json")) {
        return new Response("", { status: 404 });
      }
      if (url.endsWith("/releases/latest")) {
        return new Response(JSON.stringify({ tag_name: "v0.2.0", body: "Mejoras varias" }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    render(
      <ToastProvider>
        <ConfiguracionView
          serverStatus={{
            status: "ok",
            app_version: "0.1.0",
            min_client_version: "0.1.0",
            schema_version: "0003",
          }}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Conexión y actualizaciones" }));
    fireEvent.click(await screen.findByRole("button", { name: "Buscar actualizaciones" }));
    expect(
      await screen.findByRole("button", { name: "Descargar e instalar v0.2.0" }),
    ).toBeInTheDocument();
  });
});
