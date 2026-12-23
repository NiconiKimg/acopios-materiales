import { DEFAULT_SERVER_URL, getServerUrl } from "./serverConfig";

export { DEFAULT_SERVER_URL, getServerUrl };
export const CLIENT_VERSION = "0.1.0";

export interface ServerStatus {
  status: string;
  app_version: string;
  min_client_version: string;
  schema_version: string;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function parseServerStatus(payload: unknown): ServerStatus | null {
  if (!isRecord(payload)) {
    return null;
  }

  const { status, app_version, min_client_version, schema_version } = payload;
  if (
    !isNonEmptyString(status) ||
    !isNonEmptyString(app_version) ||
    !isNonEmptyString(min_client_version) ||
    !isNonEmptyString(schema_version)
  ) {
    return null;
  }

  return { status, app_version, min_client_version, schema_version };
}

function parseSemVerCore(version: string): readonly [number, number, number] | null {
  const corePart = version.split("-")[0];
  if (corePart === undefined) {
    return null;
  }
  const parts = corePart.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  const patch = Number(parts[2]);

  if (
    !Number.isInteger(major) ||
    !Number.isInteger(minor) ||
    !Number.isInteger(patch) ||
    major < 0 ||
    minor < 0 ||
    patch < 0
  ) {
    return null;
  }

  return [major, minor, patch];
}

/** Devuelve `null` si alguna de las versiones no respeta el formato `X.Y.Z`. */
export function isClientCompatible(
  clientVersion: string,
  minClientVersion: string,
): boolean | null {
  const client = parseSemVerCore(clientVersion);
  const minimum = parseSemVerCore(minClientVersion);
  if (client === null || minimum === null) {
    return null;
  }

  if (client[0] !== minimum[0]) {
    return client[0] > minimum[0];
  }
  if (client[1] !== minimum[1]) {
    return client[1] > minimum[1];
  }
  return client[2] >= minimum[2];
}

export async function fetchServerHealth(
  baseUrl: string = getServerUrl(),
  timeoutMs = 3000,
): Promise<ApiResult<ServerStatus>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const normalizedUrl = baseUrl.replace(/\/+$/, "");

  try {
    const response = await fetch(`${normalizedUrl}/health`, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `El servidor respondió con código ${response.status}`,
      };
    }

    const raw: unknown = await response.json();
    const parsed = parseServerStatus(raw);
    if (parsed === null) {
      return {
        ok: false,
        error: "La respuesta de estado del servidor no es válida",
      };
    }

    return { ok: true, data: parsed };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: "Tiempo de espera agotado al conectar con el servidor" };
    }
    return { ok: false, error: "No se pudo conectar con el servidor local" };
  } finally {
    clearTimeout(timeoutId);
  }
}
