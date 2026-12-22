import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportarExcelModal } from "./ImportarExcelModal";
import { ProductosView } from "./ProductosView";

afterEach(() => {
  vi.restoreAllMocks();
});

const productoBase = {
  id: 1,
  codigo: "80012",
  descripcion: "CEMENTO MEDIA BOLSA",
  categoria: "CEMENTOS",
  precio_sin_iva_cts: 578512,
  precio_con_iva_cts: 700000,
  activo: true,
  es_precio_comodin: false,
  actualizado_en: "2026-12-22T12:00:00Z",
};

describe("ProductosView", () => {
  it("muestra productos con ambos precios y abre historial", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("/categorias")) {
        return new Response(JSON.stringify(["CEMENTOS"]), { status: 200 });
      }
      if (url.includes("/historial")) {
        return new Response(
          JSON.stringify([
            {
              id: 10,
              producto_id: 1,
              precio_sin_iva_cts: 578512,
              precio_con_iva_cts: 700000,
              vigente_desde: "2026-12-22T12:00:00Z",
              origen: "ALTA",
            },
          ]),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ items: [productoBase], total: 1, page: 1, page_size: 30 }),
        { status: 200 },
      );
    });

    render(<ProductosView />);
    expect(await screen.findByText("CEMENTO MEDIA BOLSA")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Historial" }));
    expect(await screen.findByText("Historial de precios")).toBeInTheDocument();
    expect(await screen.findByText("Alta")).toBeInTheDocument();
  });

  it("bloquea confirmar importación mientras queden duplicados sin resolver", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          hoja: "Hoja1",
          categorias_detectadas: 1,
          resumen: {
            nuevos: 0,
            modificados: 0,
            sin_cambios: 0,
            ausentes: 0,
            duplicados: 1,
            errores: 0,
          },
          items: [
            {
              fila: 12,
              codigo: "DUP1",
              descripcion: "PRODUCTO REPETIDO",
              categoria: "VARIOS",
              precio_sin_iva_cts: 1000,
              precio_con_iva_cts: 1210,
              precio_anterior_sin_iva_cts: null,
              precio_anterior_con_iva_cts: null,
              producto_existente_id: null,
              estado: "DUPLICADO",
              detalle: "Código repetido dentro de la planilla",
              es_precio_comodin: false,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    render(<ImportarExcelModal onComplete={() => {}} onCancel={() => {}} />);

    const fileInput = screen.getByLabelText("Seleccionar archivo .xlsx");
    const file = new File([new Uint8Array([1, 2, 3])], "lista.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => new Uint8Array([1, 2, 3]).buffer,
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/Códigos duplicados para resolver/)).toBeInTheDocument();

    const confirmButton = screen.getByRole("button", { name: "Confirmar importación" });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Resolución fila 12"), {
      target: { value: "OMITIR" },
    });

    await waitFor(() => {
      expect(confirmButton).not.toBeDisabled();
    });
  });
});
