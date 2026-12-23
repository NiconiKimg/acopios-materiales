export const DEFAULT_SERVER_URL = "http://127.0.0.1:3030";
const STORAGE_KEY = "pedemonte.ui.server_url";

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (trimmed.length === 0) {
    return null;
  }
  const withScheme =
    trimmed.startsWith("http://") || trimmed.startsWith("https://") ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getServerUrl(): string {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (stored === null || stored === undefined) {
      return DEFAULT_SERVER_URL;
    }
    return normalizeServerUrl(stored) ?? DEFAULT_SERVER_URL;
  } catch {
    return DEFAULT_SERVER_URL;
  }
}

export function setServerUrl(raw: string): string | null {
  const normalized = normalizeServerUrl(raw);
  if (normalized === null) {
    return null;
  }
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, normalized);
  } catch {
    // Sin almacenamiento local disponible se devuelve la URL normalizada.
  }
  return normalized;
}

export function resetServerUrl(): void {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento local disponible no se realiza acción.
  }
}
