import { useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { hoyIso, parsePesosToCents } from "../../lib/formatters";
import { type MedioPago, type Pago, editarPago, registrarPago } from "../../lib/operacionesApi";

interface RegistrarPagoModalProps {
  obraId: number;
  pagoEditar?: Pago;
  onSaved: (mensaje: string, pagoId: number) => void;
  onCancel: () => void;
}

const MEDIOS: ReadonlyArray<{ value: MedioPago; label: string }> = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "TARJETA", label: "Tarjeta" },
];

export function RegistrarPagoModal({
  obraId,
  pagoEditar,
  onSaved,
  onCancel,
}: RegistrarPagoModalProps) {
  const esEdicion = pagoEditar !== undefined;
  const [monto, setMonto] = useState(
    pagoEditar !== undefined ? (pagoEditar.monto_total_cts / 100).toFixed(2).replace(".", ",") : "",
  );
  const [fechaPago, setFechaPago] = useState(pagoEditar?.fecha_pago ?? hoyIso());
  const [medioPago, setMedioPago] = useState<MedioPago>(pagoEditar?.medio_pago ?? "EFECTIVO");
  const [numeroRecibo, setNumeroRecibo] = useState(pagoEditar?.numero_recibo ?? "");
  const [observaciones, setObservaciones] = useState(pagoEditar?.observaciones ?? "");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onCancel]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const montoCts = parsePesosToCents(monto);
    if (montoCts === null || montoCts <= 0) {
      setError("Ingresá un monto mayor a cero.");
      setShakeKey((k) => k + 1);
      return;
    }
    if (esEdicion && motivo.trim().length === 0) {
      setError("El motivo es obligatorio para modificar un pago.");
      setShakeKey((k) => k + 1);
      return;
    }

    setBusy(true);
    setError(null);
    const basePayload = {
      monto_total_cts: montoCts,
      fecha_pago: fechaPago,
      medio_pago: medioPago,
      numero_recibo: numeroRecibo.trim().length > 0 ? numeroRecibo.trim() : null,
      observaciones: observaciones.trim().length > 0 ? observaciones.trim() : null,
    };

    const res =
      pagoEditar !== undefined
        ? await editarPago(pagoEditar.id, { ...basePayload, motivo: motivo.trim() })
        : await registrarPago(obraId, basePayload);
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      setShakeKey((k) => k + 1);
      return;
    }

    if (pagoEditar !== undefined) {
      onSaved("Pago modificado correctamente.", pagoEditar.id);
    } else if ("pago" in res.data) {
      onSaved("Pago registrado correctamente.", res.data.pago.id);
    }
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={esEdicion ? "Editar pago" : "Registrar pago"}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 p-4 text-[#1f2937]"
    >
      <div className="anim-pop-in w-full max-w-md rounded-lg border border-[#d1d5db] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <h2 className="text-base font-semibold">
            {esEdicion ? `Modificar pago #${pagoEditar.id}` : "Registrar pago o aporte"}
          </h2>
          <CloseButton onClick={onCancel} disabled={busy} />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
          {error !== null && (
            <p
              key={shakeKey}
              className="anim-field-shake rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm text-[#dc2626]"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-[#1f2937]">Monto (ARS)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="100000,00"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums focus:border-[#c5171a] focus:outline-none"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1f2937]">Fecha</span>
              <input
                type="date"
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-medium text-[#1f2937]">Medio de pago</span>
              <select
                value={medioPago}
                onChange={(e) => {
                  const val = e.target.value;
                  if (
                    val === "EFECTIVO" ||
                    val === "TRANSFERENCIA" ||
                    val === "CHEQUE" ||
                    val === "TARJETA"
                  ) {
                    setMedioPago(val);
                  }
                }}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              >
                {MEDIOS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1f2937]">N.° recibo (opcional)</span>
              <input
                type="text"
                value={numeroRecibo}
                onChange={(e) => setNumeroRecibo(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-[#1f2937]">Observaciones (opcional)</span>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
            />
          </label>

          {esEdicion && (
            <label className="block text-sm">
              <span className="font-medium text-[#1f2937]">Motivo de la modificación</span>
              <input
                type="text"
                placeholder="Explicá brevemente qué se corrige"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
            </label>
          )}

          <div className="flex justify-end gap-2 border-t border-[#e5e7eb] pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-tactile rounded-md border border-[#e5e7eb] px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f9fafb] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-tactile rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
            >
              {busy ? "Guardando..." : esEdicion ? "Guardar cambios" : "Registrar pago"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
