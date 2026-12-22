export { formatMonedaArs, parsePesosToCents } from "./productosApi";

/** Formatea milésimas de unidad (`1000` -> `1`, `2500` -> `2,5`). */
export function formatQtyMilli(milli: number): string {
  const value = milli / 1000;
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(value);
}

/** Convierte un texto decimal (coma o punto) a milésimas enteras positivas. */
export function parseDecimalToMilli(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) {
    return null;
  }
  const parts = cleaned.split(".");
  const entero = Number(parts[0] ?? "0");
  const dec = (parts[1] ?? "").padEnd(3, "0");
  const total = entero * 1000 + Number(dec);
  if (!Number.isSafeInteger(total) || total <= 0) {
    return null;
  }
  return total;
}

/** Convierte un porcentaje `0..100` (hasta 2 decimales) a puntos básicos `0..10000`. */
export function parsePercentToBps(raw: string): number | null {
  const cleaned = raw.trim().replace("%", "").replace(/\s+/g, "").replace(",", ".");
  if (cleaned.length === 0) {
    return 0;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const parts = cleaned.split(".");
  const entero = Number(parts[0] ?? "0");
  const dec = (parts[1] ?? "").padEnd(2, "0");
  const bps = entero * 100 + Number(dec);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) {
    return null;
  }
  return bps;
}

export function formatFechaCorta(fecha: string): string {
  const isoDate = fecha.slice(0, 10);
  const parts = isoDate.split("-");
  if (parts.length !== 3) {
    return fecha;
  }
  const [year, month, day] = parts;
  if (year === undefined || month === undefined || day === undefined) {
    return fecha;
  }
  return `${day}/${month}/${year}`;
}

export function formatFechaHora(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function hoyIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (globalThis.navigator?.clipboard?.writeText !== undefined) {
      await globalThis.navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
