import { describe, expect, it } from "vitest";
import {
  formatFechaCorta,
  formatQtyMilli,
  parseDecimalToMilli,
  parsePercentToBps,
} from "./formatters";

describe("formatters", () => {
  it("convierte cantidades decimales a milésimas con límites válidos e inválidos", () => {
    expect(parseDecimalToMilli("1")).toBe(1000);
    expect(parseDecimalToMilli("2,5")).toBe(2500);
    expect(parseDecimalToMilli("0.001")).toBe(1);
    expect(parseDecimalToMilli("0")).toBeNull();
    expect(parseDecimalToMilli("-1")).toBeNull();
    expect(parseDecimalToMilli("1.2345")).toBeNull();
    expect(parseDecimalToMilli("")).toBeNull();
  });

  it("convierte porcentajes a puntos básicos respetando 0..100%", () => {
    expect(parsePercentToBps("")).toBe(0);
    expect(parsePercentToBps("0")).toBe(0);
    expect(parsePercentToBps("12,5")).toBe(1250);
    expect(parsePercentToBps("100")).toBe(10000);
    expect(parsePercentToBps("100.01")).toBeNull();
    expect(parsePercentToBps("-5")).toBeNull();
  });

  it("formatea cantidades y fechas cortas", () => {
    expect(formatQtyMilli(1000)).toBe("1");
    expect(formatQtyMilli(2500)).toBe("2,5");
    expect(formatFechaCorta("2026-07-15")).toBe("15/07/2026");
    expect(formatFechaCorta("2026-07-15T14:30:00Z")).toBe("15/07/2026");
  });
});
