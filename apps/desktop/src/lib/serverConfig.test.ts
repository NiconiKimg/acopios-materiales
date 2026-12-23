import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SERVER_URL,
  getServerUrl,
  normalizeServerUrl,
  resetServerUrl,
  setServerUrl,
} from "./serverConfig";

afterEach(() => {
  globalThis.localStorage?.clear();
});

describe("serverConfig", () => {
  it("normaliza URLs con o sin esquema y quita barras finales", () => {
    expect(normalizeServerUrl("192.168.1.10:3030")).toBe("http://192.168.1.10:3030");
    expect(normalizeServerUrl("http://PC-MOSTRADOR:3030/")).toBe("http://pc-mostrador:3030");
    expect(normalizeServerUrl("   ")).toBeNull();
  });

  it("persiste y restablece la URL del servidor en localStorage", () => {
    expect(getServerUrl()).toBe(DEFAULT_SERVER_URL);
    expect(setServerUrl("192.168.1.25:3030")).toBe("http://192.168.1.25:3030");
    expect(getServerUrl()).toBe("http://192.168.1.25:3030");
    resetServerUrl();
    expect(getServerUrl()).toBe(DEFAULT_SERVER_URL);
  });
});
