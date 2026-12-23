import { type ApiResult, DEFAULT_SERVER_URL } from "./api";

export type EstadoObra = "ACTIVA" | "FINALIZADA" | "INACTIVA";
export type AccionBajaCliente = "ELIMINACION_FISICA" | "BAJA_LOGICA";

export interface ClienteResumen {
  id: number;
  nombre_razon_social: string;
  apellido: string | null;
  dni_cuit: string;
  telefono: string;
  observaciones: string | null;
  activo: boolean;
  cantidad_obras: number;
  creado_en: string;
  actualizado_en: string;
}

export interface Obra {
  id: number;
  cliente_id: number;
  nombre: string;
  direccion: string;
  observaciones: string | null;
  estado: EstadoObra;
  creado_en: string;
  actualizado_en: string;
}

export interface ClientesPaginados {
  items: ClienteResumen[];
  total: number;
  page: number;
  page_size: number;
}

export interface ClienteDetalle {
  cliente: ClienteResumen;
  obras: Obra[];
}

export interface ResultadoBajaCliente {
  accion: AccionBajaCliente;
  mensaje: string;
}

export interface ClientePayload {
  nombre_razon_social: string;
  apellido: string | null;
  es_persona_juridica: boolean;
  dni_cuit: string;
  telefono: string;
  observaciones: string | null;
}

export interface ObraPayload {
  nombre: string;
  direccion: string;
  observaciones: string | null;
  estado?: EstadoObra;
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

function isEstadoObra(value: unknown): value is EstadoObra {
  return value === "ACTIVA" || value === "FINALIZADA" || value === "INACTIVA";
}

export function parseClienteResumen(value: unknown): ClienteResumen | null {
  if (!isRecord(value)) {
    return null;
  }
  const {
    id,
    nombre_razon_social,
    apellido,
    dni_cuit,
    telefono,
    observaciones,
    activo,
    cantidad_obras,
    creado_en,
    actualizado_en,
  } = value;

  if (
    !isFiniteNumber(id) ||
    !isString(nombre_razon_social) ||
    !isNullableString(apellido) ||
    !isString(dni_cuit) ||
    !isString(telefono) ||
    !isNullableString(observaciones) ||
    typeof activo !== "boolean" ||
    !isFiniteNumber(cantidad_obras) ||
    !isString(creado_en) ||
    !isString(actualizado_en)
  ) {
    return null;
  }

  return {
    id,
    nombre_razon_social,
    apellido,
    dni_cuit,
    telefono,
    observaciones,
    activo,
    cantidad_obras,
    creado_en,
    actualizado_en,
  };
}

export function parseObra(value: unknown): Obra | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, cliente_id, nombre, direccion, observaciones, estado, creado_en, actualizado_en } =
    value;

  if (
    !isFiniteNumber(id) ||
    !isFiniteNumber(cliente_id) ||
    !isString(nombre) ||
    !isString(direccion) ||
    !isNullableString(observaciones) ||
    !isEstadoObra(estado) ||
    !isString(creado_en) ||
    !isString(actualizado_en)
  ) {
    return null;
  }

  return { id, cliente_id, nombre, direccion, observaciones, estado, creado_en, actualizado_en };
}

export function parseClientesPaginados(value: unknown): ClientesPaginados | null {
  if (!isRecord(value)) {
    return null;
  }
  const { items, total, page, page_size } = value;
  if (
    !Array.isArray(items) ||
    !isFiniteNumber(total) ||
    !isFiniteNumber(page) ||
    !isFiniteNumber(page_size)
  ) {
    return null;
  }

  const parsedItems: ClienteResumen[] = [];
  for (const item of items) {
    const parsed = parseClienteResumen(item);
    if (parsed === null) {
      return null;
    }
    parsedItems.push(parsed);
  }

  return { items: parsedItems, total, page, page_size };
}

export function parseClienteDetalle(value: unknown): ClienteDetalle | null {
  if (!isRecord(value)) {
    return null;
  }
  const cliente = parseClienteResumen(value.cliente);
  if (cliente === null || !Array.isArray(value.obras)) {
    return null;
  }

  const obras: Obra[] = [];
  for (const item of value.obras) {
    const parsed = parseObra(item);
    if (parsed === null) {
      return null;
    }
    obras.push(parsed);
  }

  return { cliente, obras };
}

export function parseResultadoBajaCliente(value: unknown): ResultadoBajaCliente | null {
  if (!isRecord(value)) {
    return null;
  }
  const { accion, mensaje } = value;
  if ((accion !== "ELIMINACION_FISICA" && accion !== "BAJA_LOGICA") || !isString(mensaje)) {
    return null;
  }
  return { accion, mensaje };
}

async function requestJson<T>(
  path: string,
  parser: (raw: unknown) => T | null,
  options: RequestInit = {},
  baseUrl: string = DEFAULT_SERVER_URL,
  timeoutMs = 5000,
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const normalizedUrl = baseUrl.replace(/\/+$/, "");

  try {
    const response = await fetch(`${normalizedUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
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

export function formatClienteNombre(
  cliente: Pick<ClienteResumen, "nombre_razon_social" | "apellido">,
): string {
  if (cliente.apellido !== null && cliente.apellido.trim().length > 0) {
    return `${cliente.apellido}, ${cliente.nombre_razon_social}`;
  }
  return cliente.nombre_razon_social;
}

export type OrdenClientes = "actividad" | "reciente" | "alfabetico" | "mas_obras";

export interface ObraSelectorItem {
  id: number;
  cliente_id: number;
  cliente_nombre: string;
  nombre: string;
  estado: EstadoObra;
}

export interface ListarClientesParams {
  q?: string;
  incluirInactivos?: boolean;
  sort?: OrdenClientes;
  page?: number;
  pageSize?: number;
}

export function listarClientes(
  params: ListarClientesParams = {},
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ClientesPaginados>> {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q.trim().length > 0) {
    search.set("q", params.q.trim());
  }
  if (params.incluirInactivos === true) {
    search.set("incluir_inactivos", "true");
  }
  if (params.sort !== undefined) {
    search.set("sort", params.sort);
  }
  search.set("page", String(params.page ?? 1));
  search.set("page_size", String(params.pageSize ?? 20));
  return requestJson(`/clientes?${search.toString()}`, parseClientesPaginados, {}, baseUrl);
}

export function listarObrasSelector(
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ObraSelectorItem[]>> {
  return requestJson(
    "/obras",
    (raw) => {
      if (!Array.isArray(raw)) {
        return null;
      }
      const out: ObraSelectorItem[] = [];
      for (const item of raw) {
        if (
          !isRecord(item) ||
          !isFiniteNumber(item.id) ||
          !isFiniteNumber(item.cliente_id) ||
          !isString(item.cliente_nombre) ||
          !isString(item.nombre) ||
          !isEstadoObra(item.estado)
        ) {
          return null;
        }
        out.push({
          id: item.id,
          cliente_id: item.cliente_id,
          cliente_nombre: item.cliente_nombre,
          nombre: item.nombre,
          estado: item.estado,
        });
      }
      return out;
    },
    {},
    baseUrl,
  );
}

export function obtenerCliente(
  id: number,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ClienteDetalle>> {
  return requestJson(`/clientes/${id}`, parseClienteDetalle, {}, baseUrl);
}

export function crearCliente(
  payload: ClientePayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ClienteResumen>> {
  return requestJson(
    "/clientes",
    parseClienteResumen,
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function actualizarCliente(
  id: number,
  payload: ClientePayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ClienteResumen>> {
  return requestJson(
    `/clientes/${id}`,
    parseClienteResumen,
    { method: "PUT", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function darDeBajaCliente(
  id: number,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ResultadoBajaCliente>> {
  return requestJson(
    `/clientes/${id}/baja`,
    parseResultadoBajaCliente,
    { method: "POST" },
    baseUrl,
  );
}

export function reactivarCliente(
  id: number,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<ClienteResumen>> {
  return requestJson(`/clientes/${id}/reactivar`, parseClienteResumen, { method: "POST" }, baseUrl);
}

export function crearObra(
  clienteId: number,
  payload: ObraPayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<Obra>> {
  return requestJson(
    `/clientes/${clienteId}/obras`,
    parseObra,
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function actualizarObra(
  obraId: number,
  payload: ObraPayload,
  baseUrl: string = DEFAULT_SERVER_URL,
): Promise<ApiResult<Obra>> {
  return requestJson(
    `/obras/${obraId}`,
    parseObra,
    { method: "PUT", body: JSON.stringify(payload) },
    baseUrl,
  );
}
