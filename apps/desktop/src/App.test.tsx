import { render, screen } from "@testing-library/react";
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
          schema_version: "0001",
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 20 }), {
      status: 200,
    });
  });
}

describe("App", () => {
  it("muestra la barra lateral con la marca y el estado del servidor", async () => {
    mockFetch("0.1.0");
    render(<App />);

    expect(screen.getByAltText("Pedemonte Materiales")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clientes y Obras" })).toBeInTheDocument();
    expect(await screen.findByText(/Servidor v0\.1\.0/)).toBeInTheDocument();
  });

  it("advierte cuando la versión del cliente es incompatible", async () => {
    mockFetch("1.0.0");
    render(<App />);

    expect(await screen.findByText(/Cliente anterior a la versión mínima/)).toBeInTheDocument();
  });
});
