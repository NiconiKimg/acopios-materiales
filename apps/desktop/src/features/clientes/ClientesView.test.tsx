import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClientesView } from "./ClientesView";

afterEach(() => {
  vi.restoreAllMocks();
});

const clienteConObra = {
  id: 1,
  nombre_razon_social: "Lucía",
  apellido: "Funes",
  dni_cuit: "27222222",
  telefono: "3415002222",
  apodo: null,
  observaciones: null,
  activo: true,
  cantidad_obras: 1,
  creado_en: "2026-12-22T12:00:00Z",
  actualizado_en: "2026-12-22T12:00:00Z",
};

const obraFunes = {
  id: 5,
  cliente_id: 1,
  nombre: "Casa Funes",
  direccion: "Eva Perón 5500",
  observaciones: null,
  estado: "ACTIVA",
  creado_en: "2026-12-22T12:00:00Z",
  actualizado_en: "2026-12-22T12:00:00Z",
};

function mockFetchClientes() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/clientes/1")) {
      return new Response(JSON.stringify({ cliente: clienteConObra, obras: [obraFunes] }), {
        status: 200,
      });
    }
    return new Response(
      JSON.stringify({ items: [clienteConObra], total: 1, page: 1, page_size: 20 }),
      { status: 200 },
    );
  });
}

describe("ClientesView", () => {
  it("lista clientes y muestra las obras al seleccionar una fila", async () => {
    mockFetchClientes();
    render(<ClientesView />);

    const fila = await screen.findByText("Funes, Lucía");
    fireEvent.click(fila);

    expect(await screen.findByText("Casa Funes")).toBeInTheDocument();
    expect(screen.getByText("Eva Perón 5500")).toBeInTheDocument();
  });

  it("valida apellido obligatorio en persona física y lo omite en razón social", async () => {
    mockFetchClientes();
    render(<ClientesView />);

    fireEvent.click(screen.getByRole("button", { name: "Nuevo cliente" }));
    fireEvent.change(screen.getByLabelText("Nombre *"), { target: { value: "Juan" } });
    fireEvent.change(screen.getByLabelText("DNI / CUIT *"), { target: { value: "30123456" } });
    fireEvent.change(screen.getByLabelText("Teléfono *"), { target: { value: "3415550000" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cliente" }));

    expect(
      await screen.findByText("El apellido es obligatorio para persona física."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Razón social (CUIT)"));
    expect(screen.queryByLabelText("Apellido *")).not.toBeInTheDocument();
  });

  it("muestra diálogo propio de confirmación indicando baja lógica cuando tiene obras", async () => {
    mockFetchClientes();
    render(<ClientesView />);

    fireEvent.click(await screen.findByText("Funes, Lucía"));
    fireEvent.click(await screen.findByRole("button", { name: "Dar de baja" }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText(/conservando todo su historial/)).toBeInTheDocument();
    });
  });
});
