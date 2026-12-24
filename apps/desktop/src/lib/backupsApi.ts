import { type ApiResult, CLIENT_VERSION, isClientCompatible } from "./api";
import { descargarArchivo } from "./documentosApi";
import { getServerUrl } from "./serverConfig";

export interface RegistroBackup {
  id: number;
  ruta_archivo: string;
  nombre_archivo: string;
  tamano_bytes: number;
  sha256: string;
  version_esquema: string;
  tipo: string;
  estado: string;
  detalle_error: string | null;
  fecha_hora: string;
}

export interface ListadoBackupsResponse {
  items: RegistroBackup[];
  carpeta_backups: string;
  ultimo_backup_ok: string | null;
  alerta_sin_backup_reciente: boolean;
}

export interface ResultadoRestauracion {
  mensaje: string;
  backup_emergencia_id: number;
  schema_version: string;
}

export interface ServidorLan {
  hostname: string;
  ip: string;
  url: string;
  app_version: string;
  schema_version: string;
}

export interface EstadoActualizacion {
  hayActualizacion: boolean;
  versionDisponible: string | null;
  origen: "servidor_local" | "github" | null;
  notas: string | null;
  mensaje: string;
}

const GITHUB_LATEST_URL =
  "https://api.github.com/repos/NiconiKimg/acopios-materiales/releases/latest";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseRegistroBackup(raw: unknown): RegistroBackup | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isString(raw.ruta_archivo) ||
    !isString(raw.nombre_archivo) ||
    !isNumber(raw.tamano_bytes) ||
    !isString(raw.sha256) ||
    !isString(raw.version_esquema) ||
    !isString(raw.tipo) ||
    !isString(raw.estado) ||
    !(raw.detalle_error === null || isString(raw.detalle_error)) ||
    !isString(raw.fecha_hora)
  ) {
    return null;
  }
  return {
    id: raw.id,
    ruta_archivo: raw.ruta_archivo,
    nombre_archivo: raw.nombre_archivo,
    tamano_bytes: raw.tamano_bytes,
    sha256: raw.sha256,
    version_esquema: raw.version_esquema,
    tipo: raw.tipo,
    estado: raw.estado,
    detalle_error: raw.detalle_error,
    fecha_hora: raw.fecha_hora,
  };
}

export async function listarBackups(
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ListadoBackupsResponse>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/backups`);
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `Error al consultar backups (código ${response.status})`;
      return { ok: false, error: msg };
    }
    if (
      !isRecord(raw) ||
      !Array.isArray(raw.items) ||
      !isString(raw.carpeta_backups) ||
      !(raw.ultimo_backup_ok === null || isString(raw.ultimo_backup_ok)) ||
      typeof raw.alerta_sin_backup_reciente !== "boolean"
    ) {
      return { ok: false, error: "Respuesta de backups inválida." };
    }
    const items: RegistroBackup[] = [];
    for (const el of raw.items) {
      const parsed = parseRegistroBackup(el);
      if (parsed === null) {
        return { ok: false, error: "Un registro de backup recibido no es válido." };
      }
      items.push(parsed);
    }
    return {
      ok: true,
      data: {
        items,
        carpeta_backups: raw.carpeta_backups,
        ultimo_backup_ok: raw.ultimo_backup_ok,
        alerta_sin_backup_reciente: raw.alerta_sin_backup_reciente,
      },
    };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local." };
  }
}

export async function crearBackupManual(
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<RegistroBackup>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/backups`, { method: "POST" });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `No se pudo crear el backup (código ${response.status})`;
      return { ok: false, error: msg };
    }
    const parsed = parseRegistroBackup(raw);
    if (parsed === null) {
      return { ok: false, error: "La respuesta del servidor no es válida." };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local." };
  }
}

export async function restaurarBackup(
  id: number,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoRestauracion>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/backups/${id}/restaurar`, { method: "POST" });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `No se pudo restaurar el backup (código ${response.status})`;
      return { ok: false, error: msg };
    }
    if (
      !isRecord(raw) ||
      !isString(raw.mensaje) ||
      !isNumber(raw.backup_emergencia_id) ||
      !isString(raw.schema_version)
    ) {
      return { ok: false, error: "Respuesta de restauración inválida." };
    }
    return {
      ok: true,
      data: {
        mensaje: raw.mensaje,
        backup_emergencia_id: raw.backup_emergencia_id,
        schema_version: raw.schema_version,
      },
    };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local." };
  }
}

export function exportarBackup(
  id: number,
  filename: string,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<string>> {
  return descargarArchivo(`/backups/${id}/descargar`, filename, baseUrl);
}

export async function eliminarBackups(
  ids: number[],
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<{ eliminados: number; mensaje: string }>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/backups/eliminar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `No se pudieron eliminar los backups (código ${response.status})`;
      return { ok: false, error: msg };
    }
    if (!isRecord(raw) || !isNumber(raw.eliminados) || !isString(raw.mensaje)) {
      return { ok: false, error: "Respuesta inválida al eliminar backups." };
    }
    return { ok: true, data: { eliminados: raw.eliminados, mensaje: raw.mensaje } };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local." };
  }
}

interface TauriInternalsWindow {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
  };
}

export async function descubrirServidoresLan(): Promise<ApiResult<ServidorLan[]>> {
  const tauriWin = window as unknown as TauriInternalsWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== "function") {
    return {
      ok: false,
      error: "El descubrimiento automático solo está disponible en la app de escritorio.",
    };
  }
  try {
    const raw = await invoke("descubrir_servidores_lan", { port: 3031 });
    if (!Array.isArray(raw)) {
      return { ok: false, error: "Respuesta de descubrimiento LAN inválida." };
    }
    const items: ServidorLan[] = [];
    for (const el of raw) {
      if (
        isRecord(el) &&
        isString(el.hostname) &&
        isString(el.ip) &&
        isString(el.url) &&
        isString(el.app_version) &&
        isString(el.schema_version)
      ) {
        items.push({
          hostname: el.hostname,
          ip: el.ip,
          url: el.url,
          app_version: el.app_version,
          schema_version: el.schema_version,
        });
      }
    }
    return { ok: true, data: items };
  } catch {
    return { ok: false, error: "No se pudo ejecutar la búsqueda en red local." };
  }
}

export async function seleccionarCarpetaNativa(inicial?: string): Promise<string | null> {
  const tauriWin = window as unknown as TauriInternalsWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== "function") {
    return null;
  }
  try {
    const raw = await invoke("seleccionar_carpeta", { inicial: inicial ?? null });
    return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

type ManifestResult =
  | { kind: "ok"; version: string; notes: string | null }
  | { kind: "not_found" }
  | { kind: "offline" };

async function fetchLatestManifest(url: string, timeoutMs = 3500): Promise<ManifestResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 404) {
      return { kind: "not_found" };
    }
    if (!res.ok) {
      return { kind: "offline" };
    }
    const raw: unknown = await res.json().catch(() => null);
    if (!isRecord(raw)) {
      return { kind: "not_found" };
    }
    const rawVersion = isString(raw.version)
      ? raw.version
      : isString(raw.tag_name)
        ? raw.tag_name
        : null;
    if (rawVersion === null) {
      return { kind: "not_found" };
    }
    const rawNotes = isString(raw.notes) ? raw.notes : isString(raw.body) ? raw.body : null;
    return {
      kind: "ok",
      version: rawVersion.replace(/^v/i, ""),
      notes: rawNotes,
    };
  } catch {
    return { kind: "offline" };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function buscarActualizaciones(
  serverUrl: string = getServerUrl(),
): Promise<EstadoActualizacion> {
  const normalizedUrl = serverUrl.replace(/\/+$/, "");
  const localManifest = await fetchLatestManifest(`${normalizedUrl}/updates/latest.json`, 2500);
  if (localManifest.kind === "ok") {
    const upToDate = isClientCompatible(CLIENT_VERSION, localManifest.version);
    if (upToDate === false) {
      return {
        hayActualizacion: true,
        versionDisponible: localManifest.version,
        origen: "servidor_local",
        notas: localManifest.notes,
        mensaje: `Nueva versión v${localManifest.version} disponible en el servidor local.`,
      };
    }
    return {
      hayActualizacion: false,
      versionDisponible: localManifest.version,
      origen: "servidor_local",
      notas: localManifest.notes,
      mensaje: `El cliente está actualizado (v${CLIENT_VERSION}).`,
    };
  }

  const ghManifest = await fetchLatestManifest(GITHUB_LATEST_URL, 3500);
  if (ghManifest.kind === "ok") {
    const upToDate = isClientCompatible(CLIENT_VERSION, ghManifest.version);
    if (upToDate === false) {
      return {
        hayActualizacion: true,
        versionDisponible: ghManifest.version,
        origen: "github",
        notas: ghManifest.notes,
        mensaje: `Nueva versión v${ghManifest.version} disponible para descargar desde GitHub Releases.`,
      };
    }
    return {
      hayActualizacion: false,
      versionDisponible: ghManifest.version,
      origen: "github",
      notas: ghManifest.notes,
      mensaje: `El cliente está actualizado (v${CLIENT_VERSION}).`,
    };
  }

  if (ghManifest.kind === "not_found") {
    return {
      hayActualizacion: false,
      versionDisponible: null,
      origen: "github",
      notas: null,
      mensaje: `El sistema está al día (v${CLIENT_VERSION}). No hay versiones más nuevas publicadas.`,
    };
  }

  return {
    hayActualizacion: false,
    versionDisponible: null,
    origen: null,
    notas: null,
    mensaje: "Sin conexión a Internet para consultar actualizaciones en este momento.",
  };
}

export async function instalarActualizacion(
  serverUrl: string = getServerUrl(),
): Promise<ApiResult<string>> {
  const tauriWin = window as unknown as TauriInternalsWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke !== "function") {
    return {
      ok: false,
      error:
        "La instalación automática solo está disponible en la aplicación de escritorio instalada.",
    };
  }
  try {
    const raw = await invoke("instalar_actualizacion", { serverUrl });
    if (typeof raw === "string") {
      return { ok: true, data: raw };
    }
    return { ok: true, data: "Actualización iniciada." };
  } catch (err) {
    const msg =
      typeof err === "string" && err.trim().length > 0
        ? err
        : "No se pudo descargar o instalar la actualización.";
    return { ok: false, error: msg };
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(".", ",")} MB`;
}
