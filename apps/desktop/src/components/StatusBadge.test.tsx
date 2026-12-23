import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge, labelEstadoAmigable } from "./StatusBadge";

describe("StatusBadge", () => {
  it("traduce estados conocidos a etiquetas amigables en español", () => {
    expect(labelEstadoAmigable("CONFIRMADO")).toBe("Confirmado");
    expect(labelEstadoAmigable("VIGENTE")).toBe("Vigente");
    expect(labelEstadoAmigable("ENTREGA_DIRECTA")).toBe("Entrega directa");
    expect(labelEstadoAmigable("ANULADO")).toBe("Anulado");
    expect(labelEstadoAmigable("IMPORTACION")).toBe("Importación Excel");
  });

  it("formatea estados desconocidos sin guiones bajos", () => {
    expect(labelEstadoAmigable("ESTADO_DESCONOCIDO")).toBe("Estado desconocido");
  });

  it("aplica el tono semántico correspondiente según el estado", () => {
    const { rerender } = render(<StatusBadge value="CONFIRMADO" />);
    expect(screen.getByText("Confirmado").className).toContain("text-[#15803d]");

    rerender(<StatusBadge value="PENDIENTE" />);
    expect(screen.getByText("Pendiente").className).toContain("text-[#c2410c]");

    rerender(<StatusBadge value="ANULADO" />);
    expect(screen.getByText("Anulado").className).toContain("text-[#b91c1c]");

    rerender(<StatusBadge value="ACOPIO" />);
    expect(screen.getByText("Acopio").className).toContain("text-[#1d4ed8]");

    rerender(<StatusBadge value="FINALIZADA" />);
    expect(screen.getByText("Finalizada").className).toContain("text-[#374151]");
  });
});
