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
        JSON.stringify({
          items: [productoBase],
          total: 1,
          page: 1,
          page_size: 30,
          ultima_actualizacion: "2026-12-22T15:30:00Z",
        }),
        { status: 200 },
      );
    });

    render(<ProductosView />);
    expect(await screen.findByText("CEMENTO MEDIA BOLSA")).toBeInTheDocument();
    expect(screen.getByText(/Última actualización:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Historial" }));
    expect(await screen.findByText("Historial de precios")).toBeInTheDocument();
    expect(await screen.findByText("Alta")).toBeInTheDocument();
  });

  it("agrupa códigos compartidos, permite acción masiva y cambiar archivo", async () => {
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
            duplicados: 2,
            errores: 0,
          },
          items: [
            {
              fila: 10,
              codigo: "1",
              descripcion: "ENVIO",
              categoria: null,
              precio_sin_iva_cts: 123967,
              precio_con_iva_cts: 150000,
              precio_anterior_sin_iva_cts: null,
              precio_anterior_con_iva_cts: null,
              producto_existente_id: null,
              estado: "DUPLICADO",
              detalle: "Código compartido con otros productos de la planilla (distinta categoría)",
              es_precio_comodin: false,
            },
            {
              fila: 697,
              codigo: "1",
              descripcion: "LINGA N 5",
              categoria: "FERRETERIA",
              precio_sin_iva_cts: 66421,
              precio_con_iva_cts: 80370,
              precio_anterior_sin_iva_cts: null,
              precio_anterior_con_iva_cts: null,
              producto_existente_id: null,
              estado: "DUPLICADO",
              detalle: "Código compartido con otros productos de la planilla (distinta categoría)",
              es_precio_comodin: false,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    render(<ImportarExcelModal onComplete={() => {}} onCancel={() => {}} />);

    const fileInput = screen.getByLabelText("Seleccionar archivo .xlsx");
    const file = new File([new Uint8Array([1, 2, 3])], "LISTA0112-original.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => new Uint8Array([1, 2, 3]).buffer,
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/Códigos compartidos para revisar/)).toBeInTheDocument();
    expect(screen.getByText("LISTA0112-original.xlsx")).toBeInTheDocument();
    expect(screen.getByText("FERRETERIA")).toBeInTheDocument();
    expect(screen.queryByLabelText("Seleccionar archivo .xlsx")).not.toBeInTheDocument();

    const confirmButton = screen.getByRole("button", { name: "Confirmar importación" });
    expect(confirmButton).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Crear todos como productos separados" }));

    await waitFor(() => {
      expect(confirmButton).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Cambiar archivo" }));
    expect(screen.getByLabelText("Seleccionar archivo .xlsx")).toBeInTheDocument();
  });

  it("avisa si quedan errores sin corregir y permite corregirlos en línea", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          hoja: "Hoja1",
          categorias_detectadas: 0,
          resumen: {
            nuevos: 0,
            modificados: 0,
            sin_cambios: 0,
            ausentes: 0,
            duplicados: 0,
            errores: 1,
          },
          items: [
            {
              fila: 50,
              codigo: "ERR01",
              descripcion: "PRODUCTO ERROR",
              categoria: null,
              precio_sin_iva_cts: null,
              precio_con_iva_cts: 12100,
              precio_anterior_sin_iva_cts: null,
              precio_anterior_con_iva_cts: null,
              producto_existente_id: null,
              estado: "ERROR",
              detalle: "Precio s/IVA inválido",
              es_precio_comodin: false,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    render(<ImportarExcelModal onComplete={() => {}} onCancel={() => {}} />);

    const fileInput = screen.getByLabelText("Seleccionar archivo .xlsx");
    const file = new File([new Uint8Array([1, 2, 3])], "errores.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => new Uint8Array([1, 2, 3]).buffer,
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText("PRODUCTO ERROR")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar importación" }));
    expect(await screen.findByText(/Tenés 1 error sin corregir/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Cancelar" })[1] ?? document.body);

    fireEvent.click(screen.getByRole("button", { name: "Corregir" }));
    fireEvent.change(screen.getByLabelText("Precio s/IVA corregido"), {
      target: { value: "100,00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(await screen.findByText("Corregido manualmente", { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Errores (0)" })).toBeInTheDocument();
  });
});
