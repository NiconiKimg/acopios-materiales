import { afterEach, describe, expect, it, vi } from "vitest";
import {
  crearCliente,
  formatClienteNombre,
  parseClienteDetalle,
  parseClienteResumen,
  parseClientesPaginados,
  parseObra,
  parseResultadoBajaCliente,
} from "./clientesApi";

afterEach(() => {
  vi.restoreAllMocks();
});

const clienteBase = {
  id: 1,
  nombre_razon_social: "Ana",
  apellido: "Gómez",
  dni_cuit: "30111222",
  telefono: "3415551111",
  apodo: null,
  observaciones: null,
  activo: true,
  cantidad_obras: 1,
  creado_en: "2026-12-22T12:00:00Z",
  actualizado_en: "2026-12-22T12:00:00Z",
};

const obraBase = {
  id: 10,
  cliente_id: 1,
  nombre: "Casa Norte",
  direccion: "San Martín 1200",
  observaciones: null,
  estado: "ACTIVA",
  creado_en: "2026-12-22T12:00:00Z",
  actualizado_en: "2026-12-22T12:00:00Z",
};

describe("parsers de clientes y obras", () => {
  it("valida payloads correctos y rechaza nulos o estados inválidos", () => {
    expect(parseClienteResumen(clienteBase)).toEqual(clienteBase);
    expect(parseClienteResumen(null)).toBeNull();
    expect(parseClienteResumen({ ...clienteBase, activo: "si" })).toBeNull();

    expect(parseObra(obraBase)).toEqual(obraBase);
    expect(parseObra({ ...obraBase, estado: "OTRA" })).toBeNull();

    expect(
      parseClientesPaginados({ items: [clienteBase], total: 1, page: 1, page_size: 20 }),
    ).not.toBeNull();
    expect(parseClientesPaginados({ items: [null], total: 1, page: 1, page_size: 20 })).toBeNull();

    expect(parseClienteDetalle({ cliente: clienteBase, obras: [obraBase] })).not.toBeNull();
    expect(parseResultadoBajaCliente({ accion: "BAJA_LOGICA", mensaje: "ok" })).not.toBeNull();
    expect(parseResultadoBajaCliente({ accion: "OTRA", mensaje: "ok" })).toBeNull();
  });

  it("formatea persona física y razón social", () => {
    expect(formatClienteNombre({ nombre_razon_social: "Ana", apellido: "Gómez" })).toBe(
      "Gómez, Ana",
    );
    expect(formatClienteNombre({ nombre_razon_social: "Corralón SA", apellido: null })).toBe(
      "Corralón SA",
    );
  });

  it("propaga el mensaje de error devuelto por el servidor", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ error: "Ya existe un cliente registrado con ese DNI o CUIT" }),
        {
          status: 409,
        },
      ),
    );

    const result = await crearCliente({
      nombre_razon_social: "Ana",
      apellido: "Gómez",
      es_persona_juridica: false,
      dni_cuit: "30111222",
      telefono: "3415551111",
      apodo: null,
      observaciones: null,
    });

    expect(result).toEqual({
      ok: false,
      error: "Ya existe un cliente registrado con ese DNI o CUIT",
    });
  });
});
