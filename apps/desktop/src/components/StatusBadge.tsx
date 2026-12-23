type Tone = "green" | "amber" | "red" | "blue" | "slate";

const TONE_CLASS: Record<Tone, string> = {
  green: "bg-[#dcfce7] text-[#15803d] border-[#bbf7d0]",
  amber: "bg-[#ffedd5] text-[#c2410c] border-[#fed7aa]",
  red: "bg-[#fee2e2] text-[#b91c1c] border-[#fecaca]",
  blue: "bg-[#dbeafe] text-[#1d4ed8] border-[#bfdbfe]",
  slate: "bg-[#f3f4f6] text-[#374151] border-[#d1d5db]",
};

const LABEL_MAP: Record<string, { label: string; tone: Tone }> = {
  ACTIVO: { label: "Activo", tone: "green" },
  ACTIVA: { label: "Activa", tone: "green" },
  CONFIRMADO: { label: "Confirmado", tone: "green" },
  COMPLETADO: { label: "Completado", tone: "green" },
  PAGO: { label: "Pago", tone: "green" },
  ALTA: { label: "Alta", tone: "green" },
  FINALIZADA: { label: "Finalizada", tone: "slate" },
  VIGENTE: { label: "Vigente", tone: "amber" },
  PENDIENTE: { label: "Pendiente", tone: "amber" },
  ENTREGA: { label: "Entrega", tone: "amber" },
  ENTREGA_DIRECTA: { label: "Entrega directa", tone: "amber" },
  EXCEDENTE: { label: "Excedente", tone: "amber" },
  SIN_ACOPIO: { label: "Sin acopio", tone: "amber" },
  ANULADO: { label: "Anulado", tone: "red" },
  ANULACION: { label: "Anulación", tone: "red" },
  REVERTIDO: { label: "Revertido", tone: "red" },
  REVERSION: { label: "Reversión", tone: "red" },
  INACTIVO: { label: "Inactivo", tone: "red" },
  INACTIVA: { label: "Inactiva", tone: "red" },
  ACOPIO: { label: "Acopio", tone: "blue" },
  DEVOLUCION: { label: "Devolución", tone: "blue" },
  CAMBIO: { label: "Cambio", tone: "blue" },
  AJUSTE: { label: "Ajuste", tone: "blue" },
  EDICION: { label: "Edición", tone: "blue" },
  IMPORTACION: { label: "Importación Excel", tone: "blue" },
  EFECTIVO: { label: "Efectivo", tone: "slate" },
  TRANSFERENCIA: { label: "Transferencia", tone: "slate" },
  CHEQUE: { label: "Cheque", tone: "slate" },
  TARJETA: { label: "Tarjeta", tone: "slate" },
};

export function labelEstadoAmigable(value: string): string {
  const mapped = LABEL_MAP[value.trim().toUpperCase()];
  if (mapped !== undefined) {
    return mapped.label;
  }
  const lower = value.replace(/_/g, " ").toLowerCase();
  return lower.length > 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : value;
}

export function StatusBadge({ value }: { value: string }) {
  const key = value.trim().toUpperCase();
  const meta = LABEL_MAP[key] ?? { label: labelEstadoAmigable(value), tone: "slate" as Tone };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}
