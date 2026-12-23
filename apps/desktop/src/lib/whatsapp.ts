import { formatFechaCorta, formatMonedaArs, formatQtyMilli } from "./formatters";

export interface ItemMensajeEntrega {
  descripcion: string;
  cantidad_m: number;
}

export interface DatosMensajeEntrega {
  fecha_entrega: string;
  obra_nombre: string;
  retirador_nombre: string;
  items: ReadonlyArray<ItemMensajeEntrega>;
}

export interface AcopioPendienteMensaje {
  descripcion: string;
  cantidad_pendiente_m: number;
}

export interface DatosMensajeResumenObra {
  obra_nombre: string;
  saldo_acopios_cts: number;
  saldo_entregas_directas_cts: number;
  acopios_pendientes?: ReadonlyArray<AcopioPendienteMensaje>;
}

/** Normaliza teléfonos argentinos al formato E.164 sin `+` para `wa.me` (`549...`). */
export function normalizarTelefonoArgentina(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) {
    return null;
  }
  if (digits.startsWith("549") && digits.length >= 12) {
    return digits;
  }
  if (digits.startsWith("54") && digits.length >= 11) {
    return `549${digits.slice(2)}`;
  }
  const sinCero = digits.startsWith("0") ? digits.slice(1) : digits;
  if (sinCero.length < 8) {
    return null;
  }
  return `549${sinCero}`;
}

export function formatearMensajeEntrega(datos: DatosMensajeEntrega): string {
  const lineasMateriales = datos.items
    .map((item) => `• ${item.descripcion} x${formatQtyMilli(item.cantidad_m)}`)
    .join("\n");

  return [
    "*Comprobante de Entrega - Pedemonte Materiales*",
    "",
    `Fecha: *${formatFechaCorta(datos.fecha_entrega)}*`,
    `Obra: *${datos.obra_nombre}*`,
    `Retiró: *${datos.retirador_nombre}*`,
    "",
    "*Materiales:*",
    lineasMateriales,
    "",
    "Gracias por su confianza.",
  ].join("\n");
}

const MAX_ACOPIOS_EN_MENSAJE = 12;

export function formatearMensajeResumenObra(datos: DatosMensajeResumenObra): string {
  const lineas = [
    "*Resumen de Cuenta - Pedemonte Materiales*",
    "",
    `Obra: *${datos.obra_nombre}*`,
    `Saldo de acopios: *${formatMonedaArs(datos.saldo_acopios_cts)}*`,
    `Entregas directas / deuda: *${formatMonedaArs(datos.saldo_entregas_directas_cts)}*`,
  ];

  const pendientes = datos.acopios_pendientes ?? [];
  if (pendientes.length > 0) {
    lineas.push("", "*Acopios pendientes de retiro:*");
    for (const item of pendientes.slice(0, MAX_ACOPIOS_EN_MENSAJE)) {
      lineas.push(
        `• ${item.descripcion} (pendiente: ${formatQtyMilli(item.cantidad_pendiente_m)})`,
      );
    }
    const restantes = pendientes.length - MAX_ACOPIOS_EN_MENSAJE;
    if (restantes > 0) {
      lineas.push(`• ... y ${restantes} materiales más.`);
    }
  }

  lineas.push("", "Gracias por su confianza.");
  return lineas.join("\n");
}

export function buildWhatsAppUrl(telefono: string, mensaje: string): string | null {
  const normalized = normalizarTelefonoArgentina(telefono);
  if (normalized === null) {
    return null;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(mensaje)}`;
}

interface TauriInternalsWindow {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
  };
}

export async function abrirWhatsAppUrl(url: string): Promise<boolean> {
  const tauriWin = window as unknown as TauriInternalsWindow;
  const invoke = tauriWin.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke === "function") {
    try {
      await invoke("abrir_url_externa", { url });
      return true;
    } catch {
      return false;
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}
