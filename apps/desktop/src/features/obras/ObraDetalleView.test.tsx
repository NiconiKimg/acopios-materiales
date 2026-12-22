import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContextMenuProvider } from "../../components/ContextMenu";
import { ToastProvider } from "../../components/ToastProvider";
import { ObraDetalleView } from "./ObraDetalleView";

afterEach(() => {
  vi.restoreAllMocks();
});

const resumenMock = {
  obra: {
    id: 7,
    cliente_id: 1,
    nombre: "Casa Norte",
    direccion: "Mitre 123",
    observaciones: null,
    estado: "ACTIVA",
    creado_en: "2026-07-01T10:00:00Z",
    actualizado_en: "2026-07-01T10:00:00Z",
  },
  saldo_acopios_cts: -500_000,
  saldo_entregas_directas_cts: 250_000,
  acopios: [
    {
      id: 10,
      obra_id: 7,
      producto_id: 2,
      producto_codigo: "CEM1",
      producto_descripcion: "CEMENTO 50 KG",
      cantidad_comprometida_m: 10_000,
      cantidad_entregada_m: 4_000,
      cantidad_pendiente_m: 6_000,
      precio_ref_sin_iva_cts: 826_446,
      precio_ref_con_iva_cts: 1_000_000,
      descuento_bps: 0,
      precio_apl_sin_iva_cts: 826_446,
      precio_apl_con_iva_cts: 1_000_000,
      fecha: "2026-07-01",
      estado: "VIGENTE",
      observaciones: null,
      equipo: "PC-1",
    },
  ],
  pagos: [],
  movimientos: [],
};

describe("ObraDetalleView", () => {
  it("muestra ambos saldos separados y abre menú contextual en fila de acopio", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(resumenMock), { status: 200 }),
    );

    render(
      <ToastProvider>
        <ContextMenuProvider>
          <ObraDetalleView obraId={7} clienteNombre="Funes, Lucía" onBack={() => {}} />
        </ContextMenuProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText("Casa Norte")).toBeInTheDocument();
    expect(screen.getByText("Saldo de acopios")).toBeInTheDocument();
    expect(screen.getByText("Entregas directas / deuda")).toBeInTheDocument();
    expect(screen.getByText("Deuda en cuenta de acopios")).toBeInTheDocument();

    const filaAcopio = screen.getByText("CEMENTO 50 KG").closest("tr");
    expect(filaAcopio).not.toBeNull();
    if (filaAcopio !== null) {
      fireEvent.contextMenu(filaAcopio);
    }

    expect(
      await screen.findByRole("menuitem", { name: "Registrar entrega de este acopio" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Devolver material (precio original)" }),
    ).toBeInTheDocument();
  });
});
