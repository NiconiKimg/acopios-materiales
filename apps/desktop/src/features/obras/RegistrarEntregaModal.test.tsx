import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFeatureFlag } from "../../lib/featureFlags";
import type { Acopio } from "../../lib/operacionesApi";
import { RegistrarEntregaModal } from "./RegistrarEntregaModal";

const ACOPIO_DEMO: Acopio = {
  id: 10,
  obra_id: 1,
  producto_id: 2,
  producto_codigo: "1001",
  producto_descripcion: "Cemento 50 kg",
  cantidad_comprometida_m: 10000,
  cantidad_entregada_m: 0,
  cantidad_pendiente_m: 10000,
  precio_ref_sin_iva_cts: 826400,
  precio_ref_con_iva_cts: 1000000,
  descuento_bps: 0,
  precio_apl_sin_iva_cts: 826400,
  precio_apl_con_iva_cts: 1000000,
  fecha: "2026-03-01",
  observaciones: null,
  estado: "VIGENTE",
  equipo: "PC-1",
};

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.localStorage?.clear();
});

describe("RegistrarEntregaModal", () => {
  it("autocompleta nombre y DNI cuando se marca que retira el dueño o titular", () => {
    render(
      <RegistrarEntregaModal
        obraId={1}
        clienteNombre="Pérez, Juan"
        clienteDni="30111222"
        acopiosVigentes={[ACOPIO_DEMO]}
        onSaved={() => undefined}
        onCancel={() => undefined}
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: /Retira el dueño \/ titular/i });
    fireEvent.click(checkbox);

    expect(screen.getByLabelText("Retira (nombre)")).toHaveValue("Pérez, Juan");
    expect(screen.getByLabelText("DNI de quien retira")).toHaveValue("30111222");
  });

  it("pide confirmación antes de descartar si ya hay ítems cargados", () => {
    const onCancel = vi.fn();
    render(
      <RegistrarEntregaModal
        obraId={1}
        clienteNombre="Pérez, Juan"
        clienteDni="30111222"
        acopiosVigentes={[ACOPIO_DEMO]}
        acopioInicial={ACOPIO_DEMO}
        onSaved={() => undefined}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByText(/Descartar esta entrega/i)).toBeVisible();
  });

  it("oculta la casilla de titular cuando autocompletarTitularEntrega está desactivada", () => {
    setFeatureFlag("autocompletarTitularEntrega", false);
    render(
      <RegistrarEntregaModal
        obraId={1}
        clienteNombre="Pérez, Juan"
        clienteDni="30111222"
        acopiosVigentes={[ACOPIO_DEMO]}
        onSaved={() => undefined}
        onCancel={() => undefined}
      />,
    );

    expect(
      screen.queryByRole("checkbox", { name: /Retira el dueño \/ titular/i }),
    ).not.toBeInTheDocument();
  });
});
