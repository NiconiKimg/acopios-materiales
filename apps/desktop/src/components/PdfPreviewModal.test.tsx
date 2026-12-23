import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PdfPreviewModal } from "./PdfPreviewModal";
import { ToastProvider } from "./ToastProvider";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PdfPreviewModal", () => {
  it("carga el PDF, renderiza el visor iframe y libera la URL al desmontar", async () => {
    const createUrl = vi.fn(() => "blob:http://localhost/demo-pdf");
    const revokeUrl = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createUrl, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeUrl, configurable: true });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(new Blob(["%PDF-1.4 demo"], { type: "application/pdf" }), { status: 200 }),
    );

    const { unmount } = render(
      <ToastProvider>
        <PdfPreviewModal
          titulo="Remito de entrega #1"
          path="/entregas/1/pdf"
          filename="remito-entrega-000001.pdf"
          onClose={() => undefined}
        />
      </ToastProvider>,
    );

    const iframe = await screen.findByTitle("Remito de entrega #1");
    expect(iframe).toHaveAttribute("src", "blob:http://localhost/demo-pdf");
    expect(screen.getByRole("button", { name: "Imprimir" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Guardar como..." })).toBeEnabled();

    unmount();
    expect(revokeUrl).toHaveBeenCalledWith("blob:http://localhost/demo-pdf");
  });

  it("muestra error y botón Reintentar si falla la carga del PDF", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ error: "Error interno del servidor" }), { status: 500 }),
      );

    render(
      <ToastProvider>
        <PdfPreviewModal
          titulo="Resumen de obra"
          path="/obras/1/resumen/pdf"
          filename="estado-cuenta-obra-1.pdf"
          onClose={() => undefined}
        />
      </ToastProvider>,
    );

    expect(await screen.findByText("Error interno del servidor")).toBeInTheDocument();
    const retry = screen.getByRole("button", { name: "Reintentar" });
    fireEvent.click(retry);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
