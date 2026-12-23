import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  vi.restoreAllMocks();
});

function mockFetch(minClientVersion: string) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/health")) {
      return new Response(
        JSON.stringify({
          status: "ok",
          app_version: minClientVersion,
          min_client_version: minClientVersion,
          schema_version: "0003",
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/updates/latest.json") || url.endsWith("/releases/latest")) {
      return new Response("", { status: 404 });
    }
    return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 20 }), {
      status: 200,
    });
  });
}

describe("App", () => {
  it("muestra la barra lateral con la marca y oculta la versión del servidor en la barra principal", async () => {
    mockFetch("0.1.0");
    render(<App />);

    expect(screen.getByAltText("Pedemonte Materiales")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clientes y Obras" })).toBeInTheDocument();
    expect(screen.queryByText(/Servidor v0\.1\.0/)).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "6", altKey: true });
    fireEvent.click(await screen.findByRole("button", { name: "Conexión y actualizaciones" }));
    expect(await screen.findByText(/Servidor v0\.1\.0/)).toBeInTheDocument();
  });

  it("bloquea la vista operativa cuando el cliente es incompatible y permite ir a Configuración", async () => {
    mockFetch("1.0.0");
    render(<App />);

    expect(await screen.findByText(/Cliente anterior a la versión mínima/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Actualización requerida" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ir a Configuración para actualizar" }));
    expect(await screen.findByRole("heading", { name: "Configuración" })).toBeInTheDocument();
  });

  it("navega con atajo Alt + 6 hacia Configuración y muestra la lista de atajos", async () => {
    mockFetch("0.1.0");
    render(<App />);

    fireEvent.keyDown(window, { key: "6", altKey: true });
    fireEvent.click(await screen.findByRole("button", { name: "Preferencias y atajos" }));
    expect(await screen.findByRole("heading", { name: "Atajos de teclado" })).toBeInTheDocument();
    expect(screen.getByText("Ctrl + K")).toBeInTheDocument();
    expect(screen.getByText("Ctrl + R")).toBeInTheDocument();
  });
});
