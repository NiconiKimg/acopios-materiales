import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("App", () => {
  it("muestra la marca y el estado conectado cuando el servidor responde", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "ok",
          app_version: "0.1.0",
          min_client_version: "0.1.0",
          schema_version: "0001",
        }),
        { status: 200 },
      ),
    );

    render(<App />);

    expect(screen.getByAltText("Pedemonte Materiales")).toBeInTheDocument();
    expect(await screen.findByText(/Servidor conectado/)).toBeInTheDocument();
  });

  it("advierte cuando la version del cliente es incompatible", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "ok",
          app_version: "1.0.0",
          min_client_version: "1.0.0",
          schema_version: "0005",
        }),
        { status: 200 },
      ),
    );

    render(<App />);

    expect(await screen.findByText(/anterior a la mínima requerida/)).toBeInTheDocument();
  });
});
