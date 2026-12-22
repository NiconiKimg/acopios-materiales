import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchServerHealth, isClientCompatible, parseServerStatus } from "./api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseServerStatus", () => {
  it("acepta un payload valido", () => {
    const parsed = parseServerStatus({
      status: "ok",
      app_version: "0.1.0",
      min_client_version: "0.1.0",
      schema_version: "0001",
    });
    expect(parsed).toEqual({
      status: "ok",
      app_version: "0.1.0",
      min_client_version: "0.1.0",
      schema_version: "0001",
    });
  });

  it("rechaza nulos, primitivos y campos vacios o faltantes", () => {
    expect(parseServerStatus(null)).toBeNull();
    expect(parseServerStatus(undefined)).toBeNull();
    expect(parseServerStatus("ok")).toBeNull();
    expect(parseServerStatus({ status: "ok" })).toBeNull();
    expect(
      parseServerStatus({
        status: "   ",
        app_version: "0.1.0",
        min_client_version: "0.1.0",
        schema_version: "0001",
      }),
    ).toBeNull();
  });
});

describe("isClientCompatible", () => {
  it("evalua limites SemVer correctamente", () => {
    expect(isClientCompatible("0.1.0", "0.1.0")).toBe(true);
    expect(isClientCompatible("0.1.1", "0.1.0")).toBe(true);
    expect(isClientCompatible("1.0.0", "0.9.9")).toBe(true);
    expect(isClientCompatible("0.1.0", "0.1.1")).toBe(false);
    expect(isClientCompatible("0.9.9", "1.0.0")).toBe(false);
    expect(isClientCompatible("invalida", "0.1.0")).toBeNull();
  });
});

describe("fetchServerHealth", () => {
  it("devuelve error controlado cuando el servidor falla", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    const result = await fetchServerHealth("http://127.0.0.1:3030");
    expect(result).toEqual({
      ok: false,
      error: "No se pudo conectar con el servidor local",
    });
  });

  it("devuelve error si el JSON no cumple el contrato", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 }),
    );
    const result = await fetchServerHealth("http://127.0.0.1:3030");
    expect(result.ok).toBe(false);
  });
});
