import { describe, expect, it } from "vitest";
import { parsePesosToCents, parseProducto, parseVistaPreviaImportacion } from "./productosApi";

describe("parsePesosToCents", () => {
  it("convierte enteros y decimales AR/EN sin desvíos de centavos", () => {
    expect(parsePesosToCents("1500")).toBe(150000);
    expect(parsePesosToCents("1.239,67")).toBe(123967);
    expect(parsePesosToCents("1239.67")).toBe(123967);
    expect(parsePesosToCents("$ 0,01")).toBe(1);
    expect(parsePesosToCents("0")).toBe(0);
    expect(parsePesosToCents("12,5")).toBe(1250);
  });

  it("rechaza negativos, vacíos o más de dos decimales", () => {
    expect(parsePesosToCents("")).toBeNull();
    expect(parsePesosToCents("-10")).toBeNull();
    expect(parsePesosToCents("10,123")).toBeNull();
    expect(parsePesosToCents("abc")).toBeNull();
  });
});

describe("parsers de productos e importación", () => {
  it("valida producto correcto y rechaza nulos o tipos inválidos", () => {
    const valid = {
      id: 1,
      codigo: "80012",
      descripcion: "CEMENTO",
      categoria: null,
      precio_sin_iva_cts: 10000,
      precio_con_iva_cts: 12100,
      activo: true,
      es_precio_comodin: false,
      actualizado_en: "2026-12-22T12:00:00Z",
    };
    expect(parseProducto(valid)).toEqual(valid);
    expect(parseProducto(null)).toBeNull();
    expect(parseProducto({ ...valid, activo: 1 })).toBeNull();
  });

  it("valida vista previa de importación", () => {
    const preview = {
      hoja: "Hoja1",
      categorias_detectadas: 1,
      resumen: {
        nuevos: 1,
        modificados: 0,
        sin_cambios: 0,
        ausentes: 0,
        duplicados: 0,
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
          estado: "NUEVO",
          detalle: null,
          es_precio_comodin: false,
        },
      ],
    };
    expect(parseVistaPreviaImportacion(preview)).toEqual(preview);
    expect(parseVistaPreviaImportacion({ ...preview, items: [null] })).toBeNull();
  });
});
