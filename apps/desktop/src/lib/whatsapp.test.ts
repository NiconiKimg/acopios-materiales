import { describe, expect, it } from "vitest";
import {
  buildWhatsAppUrl,
  formatearMensajeEntrega,
  formatearMensajeResumenObra,
  normalizarTelefonoArgentina,
} from "./whatsapp";

describe("whatsapp", () => {
  it("normaliza teléfonos argentinos al formato wa.me", () => {
    expect(normalizarTelefonoArgentina("3415001122")).toBe("5493415001122");
    expect(normalizarTelefonoArgentina("0341 500-1122")).toBe("5493415001122");
    expect(normalizarTelefonoArgentina("+54 341 500 1122")).toBe("5493415001122");
    expect(normalizarTelefonoArgentina("5493415001122")).toBe("5493415001122");
    expect(normalizarTelefonoArgentina("123")).toBeNull();
    expect(normalizarTelefonoArgentina("")).toBeNull();
  });

  it("genera el mensaje exacto de comprobante de entrega", () => {
    const msg = formatearMensajeEntrega({
      fecha_entrega: "2026-07-15",
      obra_nombre: "Casa Funes Carola",
      retirador_nombre: "Maestro Pepito",
      items: [
        { descripcion: "CEMENTO MEDIA BOLSA", cantidad_m: 6000 },
        { descripcion: "ABRAZADERA 50-70", cantidad_m: 1000 },
        { descripcion: "CINTA AISLADORA S 20 M", cantidad_m: 2000 },
      ],
    });

    expect(msg).toBe(
      [
        "*Comprobante de Entrega - Pedemonte Materiales*",
        "",
        "Fecha: *15/07/2026*",
        "Obra: *Casa Funes Carola*",
        "Retiró: *Maestro Pepito*",
        "",
        "*Materiales:*",
        "• CEMENTO MEDIA BOLSA x6",
        "• ABRAZADERA 50-70 x1",
        "• CINTA AISLADORA S 20 M x2",
        "",
        "Gracias por su confianza.",
      ].join("\n"),
    );

    const url = buildWhatsAppUrl("3416660597", msg);
    expect(url).toContain("https://wa.me/5493416660597?text=");
  });

  it("genera mensaje de resumen de obra con saldos separados y acopios pendientes", () => {
    const msg = formatearMensajeResumenObra({
      obra_nombre: "Obra Norte",
      saldo_acopios_cts: 5_000_000,
      saldo_entregas_directas_cts: 1_200_000,
      acopios_pendientes: [
        { descripcion: "CEMENTO PORTLAND 50 KG", cantidad_pendiente_m: 12000 },
        { descripcion: "ARENA COMÚN M3", cantidad_pendiente_m: 2500 },
      ],
    });
    expect(msg).toContain("*Resumen de Cuenta - Pedemonte Materiales*");
    expect(msg).toContain("Obra: *Obra Norte*");
    expect(msg).toContain("Saldo de acopios:");
    expect(msg).toContain("Entregas directas / deuda:");
    expect(msg).toContain("*Acopios pendientes de retiro:*");
    expect(msg).toContain("• CEMENTO PORTLAND 50 KG (pendiente: 12)");
    expect(msg).toContain("• ARENA COMÚN M3 (pendiente: 2,5)");
    expect(msg).not.toContain("Adjuntamos el detalle actualizado en PDF.");
    expect(msg).toContain("Gracias por su confianza.");

    const muchos = Array.from({ length: 14 }, (_, idx) => ({
      descripcion: `MATERIAL ${idx + 1}`,
      cantidad_pendiente_m: 1000,
    }));
    const msgTruncado = formatearMensajeResumenObra({
      obra_nombre: "Obra Grande",
      saldo_acopios_cts: 1_000_000,
      saldo_entregas_directas_cts: 0,
      acopios_pendientes: muchos,
    });
    expect(msgTruncado).toContain("• MATERIAL 12 (pendiente: 1)");
    expect(msgTruncado).not.toContain("• MATERIAL 13 (pendiente: 1)");
    expect(msgTruncado).toContain("• ... y 2 materiales más.");
  });
});
