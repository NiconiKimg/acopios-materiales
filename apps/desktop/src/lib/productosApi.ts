import { type ApiResult, DEFAULT_SERVER_URL } from "./api";

export type OrigenPrecio = "ALTA" | "EDICION" | "IMPORTACION" | "ACOPIO";
export type EstadoPreviewImportacion =
  | "NUEVO"
  | "MODIFICADO"
  | "SIN_CAMBIOS"
  | "DUPLICADO"
  | "ERROR";
export type ResolucionImportacion = "CREAR_NUEVO" | "ACTUALIZAR_EXISTENTE" | "OMITIR";

export interface Producto {
  id: number;
  codigo: string;
  descripcion: string;
  categoria: string | null;
  precio_sin_iva_cts: number;
  precio_con_iva_cts: number;
  activo: boolean;
  es_precio_comodin: boolean;
  actualizado_en: string;
}

export interface ProductosPaginados {
  items: Producto[];
  total: number;
  page: number;
  page_size: number;
  ultima_actualizacion: string | null;
}

export interface ProductoPayload {
  codigo: string;
  descripcion: string;
  categoria: string | null;
  precio_sin_iva_cts: number;
  precio_con_iva_cts: number;
  activo?: boolean;
}

export interface EntradaHistorialPrecio {
  id: number;
  producto_id: number;
  precio_sin_iva_cts: number;
  precio_con_iva_cts: number;
  vigente_desde: string;
  origen: OrigenPrecio;
}

export interface ItemPreviewImportacion {
  fila: number;
  codigo: string;
  descripcion: string;
  categoria: string | null;
  precio_sin_iva_cts: number | null;
  precio_con_iva_cts: number | null;
  precio_anterior_sin_iva_cts: number | null;
  precio_anterior_con_iva_cts: number | null;
  producto_existente_id: number | null;
  estado: EstadoPreviewImportacion;
  detalle: string | null;
  es_precio_comodin: boolean;
}

export interface ResumenPreviewImportacion {
  nuevos: number;
  modificados: number;
  sin_cambios: number;
  ausentes: number;
  duplicados: number;
  errores: number;
}

export interface VistaPreviaImportacion {
  hoja: string;
  categorias_detectadas: number;
  resumen: ResumenPreviewImportacion;
  items: ItemPreviewImportacion[];
}

export interface ItemConfirmacionImportacion {
  codigo: string;
  descripcion: string;
  categoria: string | null;
  precio_sin_iva_cts: number;
  precio_con_iva_cts: number;
  producto_existente_id: number | null;
  resolucion: ResolucionImportacion;
}

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
  omitidos: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isOrigenPrecio(value: unknown): value is OrigenPrecio {
  return value === "ALTA" || value === "EDICION" || value === "IMPORTACION" || value === "ACOPIO";
}

function isEstadoPreview(value: unknown): value is EstadoPreviewImportacion {
  return (
    value === "NUEVO" ||
    value === "MODIFICADO" ||
    value === "SIN_CAMBIOS" ||
    value === "DUPLICADO" ||
    value === "ERROR"
  );
}

export function formatMonedaArs(cents: number): string {
  const value = cents / 100;
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Convierte un texto decimal ingresado por el operador a centavos enteros sin usar floats. */
export function parsePesosToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\$/g, "").replace(/\s+/g, "");
  if (cleaned.length === 0 || cleaned.startsWith("-")) {
    return null;
  }

  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    normalized =
      lastComma > lastDot
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
  } else if (lastComma !== -1) {
    normalized = cleaned.replace(",", ".");
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parts = normalized.split(".");
  const entero = Number(parts[0] ?? "0");
  const decRaw = parts[1] ?? "";
  const decPadded = decRaw.padEnd(2, "0");
  const centavos = Number(decPadded);
  const total = entero * 100 + centavos;

  return Number.isSafeInteger(total) ? total : null;
}

export function parseProducto(value: unknown): Producto | null {
  if (!isRecord(value)) {
    return null;
  }
  const {
    id,
    codigo,
    descripcion,
    categoria,
    precio_sin_iva_cts,
    precio_con_iva_cts,
    activo,
    es_precio_comodin,
    actualizado_en,
  } = value;

  if (
    !isFiniteNumber(id) ||
    !isString(codigo) ||
    !isString(descripcion) ||
    !isNullableString(categoria) ||
    !isFiniteNumber(precio_sin_iva_cts) ||
    !isFiniteNumber(precio_con_iva_cts) ||
    typeof activo !== "boolean" ||
    typeof es_precio_comodin !== "boolean" ||
    !isString(actualizado_en)
  ) {
    return null;
  }

  return {
    id,
    codigo,
    descripcion,
    categoria,
    precio_sin_iva_cts,
    precio_con_iva_cts,
    activo,
    es_precio_comodin,
    actualizado_en,
  };
}

function parseProductosPaginados(value: unknown): ProductosPaginados | null {
  if (!isRecord(value)) {
    return null;
  }
  const { items, total, page, page_size, ultima_actualizacion } = value;
  if (
    !Array.isArray(items) ||
    !isFiniteNumber(total) ||
    !isFiniteNumber(page) ||
    !isFiniteNumber(page_size) ||
    !isNullableString(ultima_actualizacion)
  ) {
    return null;
  }
  const parsed: Producto[] = [];
  for (const item of items) {
    const p = parseProducto(item);
    if (p === null) {
      return null;
    }
    parsed.push(p);
  }
  return { items: parsed, total, page, page_size, ultima_actualizacion };
}

function parseStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every(isString)) {
    return null;
  }
  return value;
}

function parseHistorial(value: unknown): EntradaHistorialPrecio[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const parsed: EntradaHistorialPrecio[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      return null;
    }
    const { id, producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen } =
      entry;
    if (
      !isFiniteNumber(id) ||
      !isFiniteNumber(producto_id) ||
      !isFiniteNumber(precio_sin_iva_cts) ||
      !isFiniteNumber(precio_con_iva_cts) ||
      !isString(vigente_desde) ||
      !isOrigenPrecio(origen)
    ) {
      return null;
    }
    parsed.push({
      id,
      producto_id,
      precio_sin_iva_cts,
      precio_con_iva_cts,
      vigente_desde,
      origen,
    });
  }
  return parsed;
}

export function parseVistaPreviaImportacion(value: unknown): VistaPreviaImportacion | null {
  if (!isRecord(value)) {
    return null;
  }
  const { hoja, categorias_detectadas, resumen, items } = value;
  if (
    !isString(hoja) ||
    !isFiniteNumber(categorias_detectadas) ||
    !isRecord(resumen) ||
    !Array.isArray(items)
  ) {
    return null;
  }

  const { nuevos, modificados, sin_cambios, ausentes, duplicados, errores } = resumen;
  if (
    !isFiniteNumber(nuevos) ||
    !isFiniteNumber(modificados) ||
    !isFiniteNumber(sin_cambios) ||
    !isFiniteNumber(ausentes) ||
    !isFiniteNumber(duplicados) ||
    !isFiniteNumber(errores)
  ) {
    return null;
  }

  const parsedItems: ItemPreviewImportacion[] = [];
  for (const raw of items) {
    if (!isRecord(raw)) {
      return null;
    }
    const {
      fila,
      codigo,
      descripcion,
      categoria,
      precio_sin_iva_cts,
      precio_con_iva_cts,
      precio_anterior_sin_iva_cts,
      precio_anterior_con_iva_cts,
      producto_existente_id,
      estado,
      detalle,
      es_precio_comodin,
    } = raw;

    if (
      !isFiniteNumber(fila) ||
      !isString(codigo) ||
      !isString(descripcion) ||
      !isNullableString(categoria) ||
      !isNullableNumber(precio_sin_iva_cts) ||
      !isNullableNumber(precio_con_iva_cts) ||
      !isNullableNumber(precio_anterior_sin_iva_cts) ||
      !isNullableNumber(precio_anterior_con_iva_cts) ||
      !isNullableNumber(producto_existente_id) ||
      !isEstadoPreview(estado) ||
      !isNullableString(detalle) ||
      typeof es_precio_comodin !== "boolean"
    ) {
      return null;
    }

    parsedItems.push({
      fila,
      codigo,
      descripcion,
      categoria,
      precio_sin_iva_cts,
      precio_con_iva_cts,
      precio_anterior_sin_iva_cts,
      precio_anterior_con_iva_cts,
      producto_existente_id,
      estado,
      detalle,
      es_precio_comodin,
    });
  }

  return {
    hoja,
    categorias_detectadas,
    resumen: { nuevos, modificados, sin_cambios, ausentes, duplicados, errores },
    items: parsedItems,
  };
}

function parseResultadoImportacion(value: unknown): ResultadoImportacion | null {
  if (!isRecord(value)) {
    return null;
  }
  const { creados, actualizados, omitidos } = value;
  if (!isFiniteNumber(creados) || !isFiniteNumber(actualizados) || !isFiniteNumber(omitidos)) {
    return null;
  }
  return { creados, actualizados, omitidos };
}

async function request<T>(
  path: string,
  parser: (raw: unknown) => T | null,
  options: RequestInit = {},
  baseUrl: string = DEFAULT_SERVER_URL,
  timeoutMs = 15000,
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const normalizedUrl = baseUrl.replace(/\/+$/, "");

  try {
    const response = await fetch(`${normalizedUrl}${path}`, {
      ...options,
      signal: controller.signal,
    });
    const raw: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const serverMessage =
        isRecord(raw) && isString(raw.error) && raw.error.trim().length > 0
          ? raw.error
          : `El servidor respondió con código ${response.status}`;
      return { ok: false, error: serverMessage };
    }
    const parsed = parser(raw);
    if (parsed === null) {
      return { ok: false, error: "La respuesta del servidor no es válida" };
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

export interface ListarProductosParams {
  q?: string;
  categoria?: string;
  incluirInactivos?: boolean;
  page?: number;
  pageSize?: number;
}

export function listarProductos(
  params: ListarProductosParams = {},
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ProductosPaginados>> {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q.trim().length > 0) {
    search.set("q", params.q.trim());
  }
  if (params.categoria !== undefined && params.categoria.trim().length > 0) {
    search.set("categoria", params.categoria.trim());
  }
  if (params.incluirInactivos === true) {
    search.set("incluir_inactivos", "true");
  }
  search.set("page", String(params.page ?? 1));
  search.set("page_size", String(params.pageSize ?? 30));
  return request(`/productos?${search.toString()}`, parseProductosPaginados, {}, baseUrl);
}

export function listarCategorias(
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<string[]>> {
  return request("/productos/categorias", parseStringArray, {}, baseUrl);
}

export function obtenerHistorialPrecios(
  productoId: number,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<EntradaHistorialPrecio[]>> {
  return request(`/productos/${productoId}/historial`, parseHistorial, {}, baseUrl);
}

export function crearProducto(
  payload: ProductoPayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<Producto>> {
  return request(
    "/productos",
    parseProducto,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    baseUrl,
  );
}

export function actualizarProducto(
  id: number,
  payload: ProductoPayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<Producto>> {
  return request(
    `/productos/${id}`,
    parseProducto,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    baseUrl,
  );
}

export function previsualizarImportacionExcel(
  bytes: ArrayBuffer,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<VistaPreviaImportacion>> {
  return request(
    "/productos/importar/preview",
    parseVistaPreviaImportacion,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
      body: bytes,
    },
    baseUrl,
    30000,
  );
}

export function confirmarImportacionExcel(
  items: ItemConfirmacionImportacion[],
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ResultadoImportacion>> {
  return request(
    "/productos/importar/confirmar",
    parseResultadoImportacion,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    },
    baseUrl,
    30000,
  );
}
