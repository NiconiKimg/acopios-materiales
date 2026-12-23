import { type ApiResult, getServerUrl } from "./api";
import { type Obra, parseObra } from "./clientesApi";

export type MedioPago = "EFECTIVO" | "TRANSFERENCIA" | "CHEQUE" | "TARJETA";
export type CuentaAjuste = "ACOPIOS" | "ENTREGAS_DIRECTAS";
export type EntidadOperacion = "pagos" | "acopios" | "entregas" | "entregas_directas" | "ajustes";

export interface Pago {
  id: number;
  obra_id: number;
  monto_total_cts: number;
  monto_remanente_cts: number;
  fecha_pago: string;
  medio_pago: MedioPago;
  numero_recibo: string | null;
  estado: string;
  observaciones: string | null;
  equipo: string;
}

export interface Acopio {
  id: number;
  obra_id: number;
  producto_id: number;
  producto_codigo: string;
  producto_descripcion: string;
  cantidad_comprometida_m: number;
  cantidad_entregada_m: number;
  cantidad_pendiente_m: number;
  precio_ref_sin_iva_cts: number;
  precio_ref_con_iva_cts: number;
  descuento_bps: number;
  precio_apl_sin_iva_cts: number;
  precio_apl_con_iva_cts: number;
  fecha: string;
  estado: string;
  observaciones: string | null;
  equipo: string;
}

export interface MovimientoResumen {
  id: number;
  tipo: string;
  ref_entidad: string;
  ref_id: number;
  monto_cts: number | null;
  detalle: string;
  observaciones: string | null;
  fecha: string;
  estado: string;
  equipo: string;
}

export interface MovimientoListaItem extends MovimientoResumen {
  obra_id: number;
  obra_nombre: string;
  cliente_id: number;
  cliente_nombre: string;
}

export interface ResumenObra {
  obra: Obra;
  saldo_acopios_cts: number;
  saldo_entregas_directas_cts: number;
  acopios: Acopio[];
  pagos: Pago[];
  movimientos: MovimientoResumen[];
}

export interface ResultadoPago {
  pago: Pago;
  saldo_acopios_cts: number;
}

export interface ResultadoAcopio {
  acopios: Acopio[];
  pago_asociado: Pago | null;
  saldo_acopios_cts: number;
  advertencia_saldo_negativo: string | null;
}

export interface Entrega {
  id: number;
  obra_id: number;
  fecha_entrega: string;
  retirador_nombre: string;
  retirador_dni: string;
  estado: string;
  observaciones: string | null;
  equipo: string;
}

export interface DetalleEntrega {
  id: number;
  entrega_id: number;
  acopio_id: number;
  producto_id: number;
  producto_codigo: string;
  producto_descripcion: string;
  cantidad_m: number;
  precio_apl_sin_iva_cts: number;
  precio_apl_con_iva_cts: number;
  subtotal_con_iva_cts: number;
  estado: string;
}

export interface EntregaDirecta {
  id: number;
  obra_id: number;
  entrega_id: number;
  producto_id: number;
  producto_codigo: string;
  producto_descripcion: string;
  acopio_origen_id: number | null;
  cantidad_m: number;
  precio_apl_sin_iva_cts: number;
  precio_apl_con_iva_cts: number;
  subtotal_con_iva_cts: number;
  origen: string;
  estado: string;
  creado_en: string;
}

export interface ResultadoEntrega {
  entrega: Entrega;
  detalles: DetalleEntrega[];
  entregas_directas: EntregaDirecta[];
  advertencias: string[];
  saldo_acopios_cts: number;
  saldo_entregas_directas_cts: number;
}

export interface EntregaListaItem {
  id: number;
  obra_id: number;
  obra_nombre: string;
  cliente_id: number;
  cliente_nombre: string;
  fecha_entrega: string;
  retirador_nombre: string;
  retirador_dni: string;
  estado: string;
  observaciones: string | null;
  equipo: string;
  cantidad_items: number;
}

export interface DetalleCompletoEntrega {
  entrega: Entrega;
  obra_nombre: string;
  cliente_nombre: string;
  cliente_telefono: string;
  detalles: DetalleEntrega[];
  entregas_directas: EntregaDirecta[];
}

export interface RegistroCorreccion {
  id: number;
  movimiento_id: number | null;
  entidad: string;
  entidad_id: number;
  accion: string;
  motivo: string;
  valor_anterior: string;
  valor_nuevo: string;
  fecha_hora: string;
  equipo: string;
}

export interface ResultadoCorreccion {
  registro_correccion: RegistroCorreccion;
  saldo_acopios_cts: number;
  saldo_entregas_directas_cts: number;
}

export interface ResultadoDevolucion extends ResultadoCorreccion {
  valor_devuelto_cts: number;
  nuevo_estado_acopio: string;
}

export interface ResultadoCambio extends ResultadoCorreccion {
  valor_devuelto_cts: number;
  nuevo_acopio_id: number;
  valor_nuevo_acopio_cts: number;
  nuevo_estado_acopio_origen: string;
}

export interface Pagina<T> {
  total: number;
  items: T[];
  page: number;
  page_size: number;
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

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isNumber(value);
}

function isMedioPago(value: unknown): value is MedioPago {
  return (
    value === "EFECTIVO" || value === "TRANSFERENCIA" || value === "CHEQUE" || value === "TARJETA"
  );
}

function parsePago(raw: unknown): Pago | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.obra_id) ||
    !isNumber(raw.monto_total_cts) ||
    !isNumber(raw.monto_remanente_cts) ||
    !isString(raw.fecha_pago) ||
    !isMedioPago(raw.medio_pago) ||
    !isNullableString(raw.numero_recibo) ||
    !isString(raw.estado) ||
    !isNullableString(raw.observaciones) ||
    !isString(raw.equipo)
  ) {
    return null;
  }
  return {
    id: raw.id,
    obra_id: raw.obra_id,
    monto_total_cts: raw.monto_total_cts,
    monto_remanente_cts: raw.monto_remanente_cts,
    fecha_pago: raw.fecha_pago,
    medio_pago: raw.medio_pago,
    numero_recibo: raw.numero_recibo,
    estado: raw.estado,
    observaciones: raw.observaciones,
    equipo: raw.equipo,
  };
}

function parseAcopio(raw: unknown): Acopio | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.obra_id) ||
    !isNumber(raw.producto_id) ||
    !isString(raw.producto_codigo) ||
    !isString(raw.producto_descripcion) ||
    !isNumber(raw.cantidad_comprometida_m) ||
    !isNumber(raw.cantidad_entregada_m) ||
    !isNumber(raw.cantidad_pendiente_m) ||
    !isNumber(raw.precio_ref_sin_iva_cts) ||
    !isNumber(raw.precio_ref_con_iva_cts) ||
    !isNumber(raw.descuento_bps) ||
    !isNumber(raw.precio_apl_sin_iva_cts) ||
    !isNumber(raw.precio_apl_con_iva_cts) ||
    !isString(raw.fecha) ||
    !isString(raw.estado) ||
    !isNullableString(raw.observaciones) ||
    !isString(raw.equipo)
  ) {
    return null;
  }
  return {
    id: raw.id,
    obra_id: raw.obra_id,
    producto_id: raw.producto_id,
    producto_codigo: raw.producto_codigo,
    producto_descripcion: raw.producto_descripcion,
    cantidad_comprometida_m: raw.cantidad_comprometida_m,
    cantidad_entregada_m: raw.cantidad_entregada_m,
    cantidad_pendiente_m: raw.cantidad_pendiente_m,
    precio_ref_sin_iva_cts: raw.precio_ref_sin_iva_cts,
    precio_ref_con_iva_cts: raw.precio_ref_con_iva_cts,
    descuento_bps: raw.descuento_bps,
    precio_apl_sin_iva_cts: raw.precio_apl_sin_iva_cts,
    precio_apl_con_iva_cts: raw.precio_apl_con_iva_cts,
    fecha: raw.fecha,
    estado: raw.estado,
    observaciones: raw.observaciones,
    equipo: raw.equipo,
  };
}

function parseMovimiento(raw: unknown): MovimientoResumen | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isString(raw.tipo) ||
    !isString(raw.ref_entidad) ||
    !isNumber(raw.ref_id) ||
    !isNullableNumber(raw.monto_cts) ||
    !isString(raw.detalle) ||
    !isNullableString(raw.observaciones) ||
    !isString(raw.fecha) ||
    !isString(raw.estado) ||
    !isString(raw.equipo)
  ) {
    return null;
  }
  return {
    id: raw.id,
    tipo: raw.tipo,
    ref_entidad: raw.ref_entidad,
    ref_id: raw.ref_id,
    monto_cts: raw.monto_cts,
    detalle: raw.detalle,
    observaciones: raw.observaciones,
    fecha: raw.fecha,
    estado: raw.estado,
    equipo: raw.equipo,
  };
}

function parseMovimientoLista(raw: unknown): MovimientoListaItem | null {
  const base = parseMovimiento(raw);
  if (base === null || !isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.obra_id) ||
    !isString(raw.obra_nombre) ||
    !isNumber(raw.cliente_id) ||
    !isString(raw.cliente_nombre)
  ) {
    return null;
  }
  return {
    ...base,
    obra_id: raw.obra_id,
    obra_nombre: raw.obra_nombre,
    cliente_id: raw.cliente_id,
    cliente_nombre: raw.cliente_nombre,
  };
}

function parseEntrega(raw: unknown): Entrega | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.obra_id) ||
    !isString(raw.fecha_entrega) ||
    !isString(raw.retirador_nombre) ||
    !isString(raw.retirador_dni) ||
    !isString(raw.estado) ||
    !isNullableString(raw.observaciones) ||
    !isString(raw.equipo)
  ) {
    return null;
  }
  return {
    id: raw.id,
    obra_id: raw.obra_id,
    fecha_entrega: raw.fecha_entrega,
    retirador_nombre: raw.retirador_nombre,
    retirador_dni: raw.retirador_dni,
    estado: raw.estado,
    observaciones: raw.observaciones,
    equipo: raw.equipo,
  };
}

function parseDetalleEntrega(raw: unknown): DetalleEntrega | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.entrega_id) ||
    !isNumber(raw.acopio_id) ||
    !isNumber(raw.producto_id) ||
    !isString(raw.producto_codigo) ||
    !isString(raw.producto_descripcion) ||
    !isNumber(raw.cantidad_m) ||
    !isNumber(raw.precio_apl_sin_iva_cts) ||
    !isNumber(raw.precio_apl_con_iva_cts) ||
    !isNumber(raw.subtotal_con_iva_cts) ||
    !isString(raw.estado)
  ) {
    return null;
  }
  return {
    id: raw.id,
    entrega_id: raw.entrega_id,
    acopio_id: raw.acopio_id,
    producto_id: raw.producto_id,
    producto_codigo: raw.producto_codigo,
    producto_descripcion: raw.producto_descripcion,
    cantidad_m: raw.cantidad_m,
    precio_apl_sin_iva_cts: raw.precio_apl_sin_iva_cts,
    precio_apl_con_iva_cts: raw.precio_apl_con_iva_cts,
    subtotal_con_iva_cts: raw.subtotal_con_iva_cts,
    estado: raw.estado,
  };
}

function parseEntregaDirecta(raw: unknown): EntregaDirecta | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.obra_id) ||
    !isNumber(raw.entrega_id) ||
    !isNumber(raw.producto_id) ||
    !isString(raw.producto_codigo) ||
    !isString(raw.producto_descripcion) ||
    !isNullableNumber(raw.acopio_origen_id) ||
    !isNumber(raw.cantidad_m) ||
    !isNumber(raw.precio_apl_sin_iva_cts) ||
    !isNumber(raw.precio_apl_con_iva_cts) ||
    !isNumber(raw.subtotal_con_iva_cts) ||
    !isString(raw.origen) ||
    !isString(raw.estado) ||
    !isString(raw.creado_en)
  ) {
    return null;
  }
  return {
    id: raw.id,
    obra_id: raw.obra_id,
    entrega_id: raw.entrega_id,
    producto_id: raw.producto_id,
    producto_codigo: raw.producto_codigo,
    producto_descripcion: raw.producto_descripcion,
    acopio_origen_id: raw.acopio_origen_id,
    cantidad_m: raw.cantidad_m,
    precio_apl_sin_iva_cts: raw.precio_apl_sin_iva_cts,
    precio_apl_con_iva_cts: raw.precio_apl_con_iva_cts,
    subtotal_con_iva_cts: raw.subtotal_con_iva_cts,
    origen: raw.origen,
    estado: raw.estado,
    creado_en: raw.creado_en,
  };
}

function parseEntregaListaItem(raw: unknown): EntregaListaItem | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNumber(raw.obra_id) ||
    !isString(raw.obra_nombre) ||
    !isNumber(raw.cliente_id) ||
    !isString(raw.cliente_nombre) ||
    !isString(raw.fecha_entrega) ||
    !isString(raw.retirador_nombre) ||
    !isString(raw.retirador_dni) ||
    !isString(raw.estado) ||
    !isNullableString(raw.observaciones) ||
    !isString(raw.equipo) ||
    !isNumber(raw.cantidad_items)
  ) {
    return null;
  }
  return {
    id: raw.id,
    obra_id: raw.obra_id,
    obra_nombre: raw.obra_nombre,
    cliente_id: raw.cliente_id,
    cliente_nombre: raw.cliente_nombre,
    fecha_entrega: raw.fecha_entrega,
    retirador_nombre: raw.retirador_nombre,
    retirador_dni: raw.retirador_dni,
    estado: raw.estado,
    observaciones: raw.observaciones,
    equipo: raw.equipo,
    cantidad_items: raw.cantidad_items,
  };
}

function parseCorreccion(raw: unknown): RegistroCorreccion | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNumber(raw.id) ||
    !isNullableNumber(raw.movimiento_id) ||
    !isString(raw.entidad) ||
    !isNumber(raw.entidad_id) ||
    !isString(raw.accion) ||
    !isString(raw.motivo) ||
    !isString(raw.valor_anterior) ||
    !isString(raw.valor_nuevo) ||
    !isString(raw.fecha_hora) ||
    !isString(raw.equipo)
  ) {
    return null;
  }
  return {
    id: raw.id,
    movimiento_id: raw.movimiento_id,
    entidad: raw.entidad,
    entidad_id: raw.entidad_id,
    accion: raw.accion,
    motivo: raw.motivo,
    valor_anterior: raw.valor_anterior,
    valor_nuevo: raw.valor_nuevo,
    fecha_hora: raw.fecha_hora,
    equipo: raw.equipo,
  };
}

function parseArray<T>(raw: unknown, itemParser: (v: unknown) => T | null): T[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const out: T[] = [];
  for (const el of raw) {
    const parsed = itemParser(el);
    if (parsed === null) {
      return null;
    }
    out.push(parsed);
  }
  return out;
}

function parsePagina<T>(raw: unknown, itemParser: (v: unknown) => T | null): Pagina<T> | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (!isNumber(raw.total) || !isNumber(raw.page) || !isNumber(raw.page_size)) {
    return null;
  }
  const items = parseArray(raw.items, itemParser);
  if (items === null) {
    return null;
  }
  return { total: raw.total, items, page: raw.page, page_size: raw.page_size };
}

function parseResumenObra(raw: unknown): ResumenObra | null {
  if (!isRecord(raw)) {
    return null;
  }
  const obra = parseObra(raw.obra);
  const acopios = parseArray(raw.acopios, parseAcopio);
  const pagos = parseArray(raw.pagos, parsePago);
  const movimientos = parseArray(raw.movimientos, parseMovimiento);
  if (
    obra === null ||
    acopios === null ||
    pagos === null ||
    movimientos === null ||
    !isNumber(raw.saldo_acopios_cts) ||
    !isNumber(raw.saldo_entregas_directas_cts)
  ) {
    return null;
  }
  return {
    obra,
    saldo_acopios_cts: raw.saldo_acopios_cts,
    saldo_entregas_directas_cts: raw.saldo_entregas_directas_cts,
    acopios,
    pagos,
    movimientos,
  };
}

function parseResultadoCorreccion(raw: unknown): ResultadoCorreccion | null {
  if (!isRecord(raw)) {
    return null;
  }
  const registro_correccion = parseCorreccion(raw.registro_correccion);
  if (
    registro_correccion === null ||
    !isNumber(raw.saldo_acopios_cts) ||
    !isNumber(raw.saldo_entregas_directas_cts)
  ) {
    return null;
  }
  return {
    registro_correccion,
    saldo_acopios_cts: raw.saldo_acopios_cts,
    saldo_entregas_directas_cts: raw.saldo_entregas_directas_cts,
  };
}

async function requestJson<T>(
  path: string,
  parser: (raw: unknown) => T | null,
  options: RequestInit = {},
  baseUrl: string = getServerUrl(),
  timeoutMs = 8000,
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

export function obtenerResumenObra(
  obraId: number,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResumenObra>> {
  return requestJson(`/obras/${obraId}/resumen`, parseResumenObra, {}, baseUrl);
}

export interface RegistrarPagoPayload {
  monto_total_cts: number;
  fecha_pago: string;
  medio_pago: MedioPago;
  numero_recibo: string | null;
  observaciones: string | null;
  equipo?: string;
}

export function registrarPago(
  obraId: number,
  payload: RegistrarPagoPayload,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoPago>> {
  return requestJson(
    `/obras/${obraId}/pagos`,
    (raw) => {
      if (!isRecord(raw)) {
        return null;
      }
      const pago = parsePago(raw.pago);
      if (pago === null || !isNumber(raw.saldo_acopios_cts)) {
        return null;
      }
      return { pago, saldo_acopios_cts: raw.saldo_acopios_cts };
    },
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export interface ItemAcopioPayload {
  producto_id: number;
  cantidad_m: number;
  descuento_bps?: number;
  precio_especial_sin_iva_cts?: number;
  precio_especial_con_iva_cts?: number;
  actualizar_catalogo: boolean;
}

export interface RegistrarAcopioPayload {
  fecha: string;
  observaciones: string | null;
  equipo?: string;
  items: ItemAcopioPayload[];
  pago_asociado?: RegistrarPagoPayload;
  aplicar_fifo: boolean;
}

export function registrarAcopio(
  obraId: number,
  payload: RegistrarAcopioPayload,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoAcopio>> {
  return requestJson(
    `/obras/${obraId}/acopios`,
    (raw) => {
      if (!isRecord(raw)) {
        return null;
      }
      const acopios = parseArray(raw.acopios, parseAcopio);
      const pago_asociado = raw.pago_asociado === null ? null : parsePago(raw.pago_asociado);
      if (
        acopios === null ||
        (raw.pago_asociado !== null && pago_asociado === null) ||
        !isNumber(raw.saldo_acopios_cts) ||
        !isNullableString(raw.advertencia_saldo_negativo)
      ) {
        return null;
      }
      return {
        acopios,
        pago_asociado,
        saldo_acopios_cts: raw.saldo_acopios_cts,
        advertencia_saldo_negativo: raw.advertencia_saldo_negativo,
      };
    },
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export interface ItemEntregaPayload {
  acopio_id?: number;
  producto_id?: number;
  cantidad_m: number;
  usar_saldo_a_cuenta: boolean;
  precio_manual_sin_iva_cts?: number;
  precio_manual_con_iva_cts?: number;
}

export interface RegistrarEntregaPayload {
  fecha_entrega: string;
  retirador_nombre: string;
  retirador_dni: string;
  observaciones: string | null;
  equipo?: string;
  items: ItemEntregaPayload[];
}

export function registrarEntrega(
  obraId: number,
  payload: RegistrarEntregaPayload,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoEntrega>> {
  return requestJson(
    `/obras/${obraId}/entregas`,
    (raw) => {
      if (!isRecord(raw)) {
        return null;
      }
      const entrega = parseEntrega(raw.entrega);
      const detalles = parseArray(raw.detalles, parseDetalleEntrega);
      const entregas_directas = parseArray(raw.entregas_directas, parseEntregaDirecta);
      const advertencias = parseArray(raw.advertencias, (v) => (isString(v) ? v : null));
      if (
        entrega === null ||
        detalles === null ||
        entregas_directas === null ||
        advertencias === null ||
        !isNumber(raw.saldo_acopios_cts) ||
        !isNumber(raw.saldo_entregas_directas_cts)
      ) {
        return null;
      }
      return {
        entrega,
        detalles,
        entregas_directas,
        advertencias,
        saldo_acopios_cts: raw.saldo_acopios_cts,
        saldo_entregas_directas_cts: raw.saldo_entregas_directas_cts,
      };
    },
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export interface FiltroEntregasParams {
  q?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  obraId?: number;
  page?: number;
  pageSize?: number;
}

export function listarEntregas(
  params: FiltroEntregasParams = {},
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<Pagina<EntregaListaItem>>> {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q.trim().length > 0) {
    search.set("q", params.q.trim());
  }
  if (params.fechaDesde !== undefined && params.fechaDesde.length > 0) {
    search.set("fecha_desde", params.fechaDesde);
  }
  if (params.fechaHasta !== undefined && params.fechaHasta.length > 0) {
    search.set("fecha_hasta", params.fechaHasta);
  }
  if (params.obraId !== undefined) {
    search.set("obra_id", String(params.obraId));
  }
  search.set("page", String(params.page ?? 1));
  search.set("page_size", String(params.pageSize ?? 20));
  return requestJson(
    `/entregas?${search.toString()}`,
    (raw) => parsePagina(raw, parseEntregaListaItem),
    {},
    baseUrl,
  );
}

export function obtenerEntrega(
  entregaId: number,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<DetalleCompletoEntrega>> {
  return requestJson(
    `/entregas/${entregaId}`,
    (raw) => {
      if (!isRecord(raw)) {
        return null;
      }
      const entrega = parseEntrega(raw.entrega);
      const detalles = parseArray(raw.detalles, parseDetalleEntrega);
      const entregas_directas = parseArray(raw.entregas_directas, parseEntregaDirecta);
      if (
        entrega === null ||
        detalles === null ||
        entregas_directas === null ||
        !isString(raw.obra_nombre) ||
        !isString(raw.cliente_nombre)
      ) {
        return null;
      }
      return {
        entrega,
        obra_nombre: raw.obra_nombre,
        cliente_nombre: raw.cliente_nombre,
        cliente_telefono: isString(raw.cliente_telefono) ? raw.cliente_telefono : "",
        detalles,
        entregas_directas,
      };
    },
    {},
    baseUrl,
  );
}

export interface FiltroMovimientosParams {
  q?: string;
  tipo?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  obraId?: number;
  page?: number;
  pageSize?: number;
}

export function listarMovimientos(
  params: FiltroMovimientosParams = {},
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<Pagina<MovimientoListaItem>>> {
  const search = new URLSearchParams();
  if (params.q !== undefined && params.q.trim().length > 0) {
    search.set("q", params.q.trim());
  }
  if (params.tipo !== undefined && params.tipo.length > 0) {
    search.set("tipo", params.tipo);
  }
  if (params.fechaDesde !== undefined && params.fechaDesde.length > 0) {
    search.set("fecha_desde", params.fechaDesde);
  }
  if (params.fechaHasta !== undefined && params.fechaHasta.length > 0) {
    search.set("fecha_hasta", params.fechaHasta);
  }
  if (params.obraId !== undefined) {
    search.set("obra_id", String(params.obraId));
  }
  search.set("page", String(params.page ?? 1));
  search.set("page_size", String(params.pageSize ?? 25));
  return requestJson(
    `/movimientos?${search.toString()}`,
    (raw) => parsePagina(raw, parseMovimientoLista),
    {},
    baseUrl,
  );
}

export interface FiltroCorreccionesParams {
  entidad?: string;
  entidadId?: number;
  accion?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  page?: number;
  pageSize?: number;
}

export function listarCorrecciones(
  params: FiltroCorreccionesParams = {},
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<Pagina<RegistroCorreccion>>> {
  const search = new URLSearchParams();
  if (params.entidad !== undefined && params.entidad.length > 0) {
    search.set("entidad", params.entidad);
  }
  if (params.entidadId !== undefined) {
    search.set("entidad_id", String(params.entidadId));
  }
  if (params.accion !== undefined && params.accion.length > 0) {
    search.set("accion", params.accion);
  }
  if (params.fechaDesde !== undefined && params.fechaDesde.length > 0) {
    search.set("fecha_desde", params.fechaDesde);
  }
  if (params.fechaHasta !== undefined && params.fechaHasta.length > 0) {
    search.set("fecha_hasta", params.fechaHasta);
  }
  search.set("page", String(params.page ?? 1));
  search.set("page_size", String(params.pageSize ?? 25));
  return requestJson(
    `/correcciones?${search.toString()}`,
    (raw) => parsePagina(raw, parseCorreccion),
    {},
    baseUrl,
  );
}

export function editarPago(
  pagoId: number,
  payload: RegistrarPagoPayload & { motivo: string },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/pagos/${pagoId}`,
    parseResultadoCorreccion,
    { method: "PUT", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function editarAcopio(
  acopioId: number,
  payload: {
    cantidad_comprometida_m: number;
    descuento_bps?: number;
    precio_especial_sin_iva_cts?: number;
    precio_especial_con_iva_cts?: number;
    fecha: string;
    observaciones: string | null;
    motivo: string;
    equipo?: string;
  },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/acopios/${acopioId}`,
    parseResultadoCorreccion,
    { method: "PUT", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function editarEntrega(
  entregaId: number,
  payload: {
    fecha_entrega: string;
    retirador_nombre: string;
    retirador_dni: string;
    observaciones: string | null;
    motivo: string;
    equipo?: string;
  },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/entregas/${entregaId}`,
    parseResultadoCorreccion,
    { method: "PUT", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function registrarAjusteManual(
  obraId: number,
  payload: {
    cuenta: CuentaAjuste;
    monto_cts: number;
    fecha: string;
    observaciones: string | null;
    motivo: string;
    equipo?: string;
  },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/obras/${obraId}/ajustes`,
    parseResultadoCorreccion,
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function anularOperacion(
  entidad: EntidadOperacion,
  id: number,
  motivo: string,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/operaciones/${entidad}/${id}/anular`,
    parseResultadoCorreccion,
    { method: "POST", body: JSON.stringify({ motivo }) },
    baseUrl,
  );
}

export function revertirOperacion(
  entidad: EntidadOperacion,
  id: number,
  motivo: string,
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCorreccion>> {
  return requestJson(
    `/operaciones/${entidad}/${id}/revertir`,
    parseResultadoCorreccion,
    { method: "POST", body: JSON.stringify({ motivo }) },
    baseUrl,
  );
}

export function registrarDevolucionAcopio(
  acopioId: number,
  payload: {
    cantidad_m: number;
    fecha: string;
    observaciones: string | null;
    motivo: string;
  },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoDevolucion>> {
  return requestJson(
    `/acopios/${acopioId}/devolucion`,
    (raw) => {
      const base = parseResultadoCorreccion(raw);
      if (
        base === null ||
        !isRecord(raw) ||
        !isNumber(raw.valor_devuelto_cts) ||
        !isString(raw.nuevo_estado_acopio)
      ) {
        return null;
      }
      return {
        ...base,
        valor_devuelto_cts: raw.valor_devuelto_cts,
        nuevo_estado_acopio: raw.nuevo_estado_acopio,
      };
    },
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export function registrarCambioAcopio(
  acopioId: number,
  payload: {
    cantidad_devuelta_m: number;
    producto_reemplazo_id: number;
    cantidad_reemplazo_m: number;
    descuento_bps?: number;
    precio_especial_sin_iva_cts?: number;
    precio_especial_con_iva_cts?: number;
    fecha: string;
    observaciones: string | null;
    motivo: string;
  },
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<ResultadoCambio>> {
  return requestJson(
    `/acopios/${acopioId}/cambio`,
    (raw) => {
      const base = parseResultadoCorreccion(raw);
      if (
        base === null ||
        !isRecord(raw) ||
        !isNumber(raw.valor_devuelto_cts) ||
        !isNumber(raw.nuevo_acopio_id) ||
        !isNumber(raw.valor_nuevo_acopio_cts) ||
        !isString(raw.nuevo_estado_acopio_origen)
      ) {
        return null;
      }
      return {
        ...base,
        valor_devuelto_cts: raw.valor_devuelto_cts,
        nuevo_acopio_id: raw.nuevo_acopio_id,
        valor_nuevo_acopio_cts: raw.valor_nuevo_acopio_cts,
        nuevo_estado_acopio_origen: raw.nuevo_estado_acopio_origen,
      };
    },
    { method: "POST", body: JSON.stringify(payload) },
    baseUrl,
  );
}

export interface ObraConDeudaItem {
  obra_id: number;
  obra_nombre: string;
  cliente_id: number;
  cliente_nombre: string;
  saldo_acopios_cts: number;
  saldo_entregas_directas_cts: number;
  deuda_total_cts: number;
}

export interface AcopioAntiguoItem {
  acopio_id: number;
  obra_id: number;
  obra_nombre: string;
  cliente_id: number;
  cliente_nombre: string;
  producto_descripcion: string;
  cantidad_pendiente_m: number;
  fecha_ultima_actividad: string;
  dias_sin_retiro: number;
}

export interface AlertasInicioResponse {
  obras_con_deuda: ObraConDeudaItem[];
  acopios_antiguos: AcopioAntiguoItem[];
}

export function obtenerAlertasInicio(
  baseUrl: string = getServerUrl(),
): Promise<ApiResult<AlertasInicioResponse>> {
  return requestJson(
    "/inicio/alertas",
    (raw) => {
      if (
        !isRecord(raw) ||
        !Array.isArray(raw.obras_con_deuda) ||
        !Array.isArray(raw.acopios_antiguos)
      ) {
        return null;
      }
      const obras_con_deuda: ObraConDeudaItem[] = [];
      for (const item of raw.obras_con_deuda) {
        if (
          !isRecord(item) ||
          !isNumber(item.obra_id) ||
          !isString(item.obra_nombre) ||
          !isNumber(item.cliente_id) ||
          !isString(item.cliente_nombre) ||
          !isNumber(item.saldo_acopios_cts) ||
          !isNumber(item.saldo_entregas_directas_cts) ||
          !isNumber(item.deuda_total_cts)
        ) {
          return null;
        }
        obras_con_deuda.push({
          obra_id: item.obra_id,
          obra_nombre: item.obra_nombre,
          cliente_id: item.cliente_id,
          cliente_nombre: item.cliente_nombre,
          saldo_acopios_cts: item.saldo_acopios_cts,
          saldo_entregas_directas_cts: item.saldo_entregas_directas_cts,
          deuda_total_cts: item.deuda_total_cts,
        });
      }
      const acopios_antiguos: AcopioAntiguoItem[] = [];
      for (const item of raw.acopios_antiguos) {
        if (
          !isRecord(item) ||
          !isNumber(item.acopio_id) ||
          !isNumber(item.obra_id) ||
          !isString(item.obra_nombre) ||
          !isNumber(item.cliente_id) ||
          !isString(item.cliente_nombre) ||
          !isString(item.producto_descripcion) ||
          !isNumber(item.cantidad_pendiente_m) ||
          !isString(item.fecha_ultima_actividad) ||
          !isNumber(item.dias_sin_retiro)
        ) {
          return null;
        }
        acopios_antiguos.push({
          acopio_id: item.acopio_id,
          obra_id: item.obra_id,
          obra_nombre: item.obra_nombre,
          cliente_id: item.cliente_id,
          cliente_nombre: item.cliente_nombre,
          producto_descripcion: item.producto_descripcion,
          cantidad_pendiente_m: item.cantidad_pendiente_m,
          fecha_ultima_actividad: item.fecha_ultima_actividad,
          dias_sin_retiro: item.dias_sin_retiro,
        });
      }
      return { obras_con_deuda, acopios_antiguos };
    },
    {},
    baseUrl,
  );
}
