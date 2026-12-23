import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFeatureFlag } from "../../lib/featureFlags";
import type { Producto } from "../../lib/productosApi";
import { HistorialPreciosModal } from "./HistorialPreciosModal";

const PRODUCTO_DEMO: Producto = {
  id: 1,
  codigo: "1001",
  descripcion: "Cemento Avellaneda 50 kg",
  categoria: "Obra gruesa",
  precio_sin_iva_cts: 826400,
  precio_con_iva_cts: 1000000,
  es_precio_comodin: false,
  activo: true,
  actualizado_en: "2026-03-01T00:00:00Z",
};

const HISTORIAL_DEMO = [
  {
    id: 2,
    producto_id: 1,
    precio_sin_iva_cts: 826400,
    precio_con_iva_cts: 1000000,
    origen: "IMPORTACION",
    vigente_desde: "2026-03-01T00:00:00Z",
  },
  {
    id: 1,
    producto_id: 1,
    precio_sin_iva_cts: 661200,
    precio_con_iva_cts: 800000,
    origen: "ALTA",
    vigente_desde: "2026-01-01T00:00:00Z",
  },
];

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.localStorage?.clear();
});

describe("HistorialPreciosModal", () => {
  it("muestra gráfico SVG de evolución y columna de variación porcentual", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(HISTORIAL_DEMO), { status: 200 }),
    );

    render(<HistorialPreciosModal producto={PRODUCTO_DEMO} onClose={() => undefined} />);

    expect(
      await screen.findByRole("img", { name: "Gráfico de evolución de precios" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Total: +25,0%")).toBeInTheDocument();
    expect(screen.getByText("+25,0%")).toBeInTheDocument();
    expect(screen.getByText("Importación Excel")).toBeInTheDocument();

    const circles = document.querySelectorAll("svg circle");
    expect(circles.length).toBe(2);
    const secondCircle = circles.item(1);
    if (secondCircle !== null) {
      fireEvent.mouseEnter(secondCircle);
      expect(screen.getByText(/01\/03\/2026:/)).toBeInTheDocument();
    }
  });

  it("oculta el gráfico cuando la feature flag graficoHistorialPrecios está desactivada", async () => {
    setFeatureFlag("graficoHistorialPrecios", false);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(HISTORIAL_DEMO), { status: 200 }),
    );

    render(<HistorialPreciosModal producto={PRODUCTO_DEMO} onClose={() => undefined} />);

    expect(await screen.findByText("+25,0%")).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Gráfico de evolución de precios" }),
    ).not.toBeInTheDocument();
  });
});
