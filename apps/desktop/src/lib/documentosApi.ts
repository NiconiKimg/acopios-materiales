import { type ApiResult, DEFAULT_SERVER_URL } from "./api";

export interface ConfiguracionNegocio {
  nombre_comercial: string;
  direccion: string;
  telefono: string;
  cuit: string;
  email: string;
  carpeta_backups: string;
  frecuencia_backup: string;
  actualizado_en: string;
}

export type ActualizarConfiguracionPayload = Omit<ConfiguracionNegocio, "actualizado_en">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function parseConfiguracion(raw: unknown): ConfiguracionNegocio | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isString(raw.nombre_comercial) ||
    !isString(raw.direccion) ||
    !isString(raw.telefono) ||
    !isString(raw.cuit) ||
    !isString(raw.email) ||
    !isString(raw.carpeta_backups) ||
    !isString(raw.frecuencia_backup) ||
    !isString(raw.actualizado_en)
  ) {
    return null;
  }
  return {
    nombre_comercial: raw.nombre_comercial,
    direccion: raw.direccion,
    telefono: raw.telefono,
    cuit: raw.cuit,
    email: raw.email,
    carpeta_backups: raw.carpeta_backups,
    frecuencia_backup: raw.frecuencia_backup,
    actualizado_en: raw.actualizado_en,
  };
}

export async function obtenerConfiguracion(
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ConfiguracionNegocio>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/configuracion`);
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `El servidor respondió con código ${response.status}`;
      return { ok: false, error: msg };
    }
    const parsed = parseConfiguracion(raw);
    if (parsed === null) {
      return { ok: false, error: "La configuración recibida no es válida" };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local" };
  }
}

export async function actualizarConfiguracion(
  payload: ActualizarConfiguracionPayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ConfiguracionNegocio>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}/configuracion`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `El servidor respondió con código ${response.status}`;
      return { ok: false, error: msg };
    }
    const parsed = parseConfiguracion(raw);
    if (parsed === null) {
      return { ok: false, error: "La respuesta del servidor no es válida" };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local" };
  }
}

interface WritableFileStream {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface SaveFileHandle {
  createWritable: () => Promise<WritableFileStream>;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: ReadonlyArray<{
    description: string;
    accept: Record<string, ReadonlyArray<string>>;
  }>;
}

interface SaveFilePickerWindow {
  showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<SaveFileHandle>;
}

export async function obtenerBlobDocumento(
  path: string,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<Blob>> {
  const normalizedUrl = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${normalizedUrl}${path}`);
    if (!response.ok) {
      const raw: unknown = await response.json().catch(() => null);
      const msg =
        isRecord(raw) && isString(raw.error)
          ? raw.error
          : `No se pudo generar el documento (código ${response.status})`;
      return { ok: false, error: msg };
    }
    const blob = await response.blob();
    return { ok: true, data: blob };
  } catch {
    return { ok: false, error: "No se pudo conectar con el servidor local" };
  }
}

export async function guardarBlobConDialogo(
  blob: Blob,
  filename: string,
  mime: string,
  extension: string,
  descripcion: string,
): Promise<"guardado" | "cancelado"> {
  const pickerWindow = window as unknown as SaveFilePickerWindow;
  if (typeof pickerWindow.showSaveFilePicker === "function") {
    try {
      const handle = await pickerWindow.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: descripcion,
            accept: { [mime]: [extension] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "guardado";
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelado";
      }
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelado";
      }
      // Si el entorno restringe File System Access API, usar descarga directa como respaldo.
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "guardado";
}

export async function descargarArchivo(
  path: string,
  fallbackFilename: string,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<string>> {
  const res = await obtenerBlobDocumento(path, baseUrl);
  if (!res.ok) {
    return res;
  }
  const isXlsx = fallbackFilename.toLowerCase().endsWith(".xlsx");
  const outcome = await guardarBlobConDialogo(
    res.data,
    fallbackFilename,
    isXlsx
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : "application/pdf",
    isXlsx ? ".xlsx" : ".pdf",
    isXlsx ? "Planilla Excel" : "Documento PDF",
  );
  if (outcome === "cancelado") {
    return { ok: true, data: "" };
  }
  return { ok: true, data: fallbackFilename };
}
