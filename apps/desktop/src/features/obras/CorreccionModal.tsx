import { useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import {
  formatMonedaArs,
  formatQtyMilli,
  hoyIso,
  parseDecimalToMilli,
  parsePesosToCents,
} from "../../lib/formatters";
import {
  type Acopio,
  type CuentaAjuste,
  type EntidadOperacion,
  anularOperacion,
  registrarAjusteManual,
  registrarCambioAcopio,
  registrarDevolucionAcopio,
  revertirOperacion,
} from "../../lib/operacionesApi";
import { type Producto, listarProductos } from "../../lib/productosApi";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

export type ModoCorreccionModal =
  | { kind: "anular"; entidad: EntidadOperacion; id: number; descripcion: string }
  | { kind: "revertir"; entidad: EntidadOperacion; id: number; descripcion: string }
  | { kind: "ajuste"; obraId: number }
  | { kind: "devolucion"; acopio: Acopio }
  | { kind: "cambio"; acopio: Acopio };

interface CorreccionModalProps {
  modo: ModoCorreccionModal;
  onSaved: (mensaje: string) => void;
  onCancel: () => void;
}

export function CorreccionModal({ modo, onSaved, onCancel }: CorreccionModalProps) {
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState(hoyIso());
  const [cuenta, setCuenta] = useState<CuentaAjuste>("ACOPIOS");
  const [signo, setSigno] = useState<"1" | "-1">("1");
  const [monto, setMonto] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [busquedaProd, setBusquedaProd] = useState("");
  const debouncedBusquedaProd = useDebouncedValue(busquedaProd, 180);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [reemplazo, setReemplazo] = useState<Producto | null>(null);
  const [cantidadReemplazo, setCantidadReemplazo] = useState("1");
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

  useEffect(() => {
    if (modo.kind !== "cambio") {
      return;
    }
    let active = true;
    listarProductos({ q: debouncedBusquedaProd, pageSize: 8 }).then((res) => {
      if (active && res.ok) {
        setProductos(res.data.items);
      }
    });
    return () => {
      active = false;
    };
  }, [modo.kind, debouncedBusquedaProd]);

  const title =
    modo.kind === "anular"
      ? "Anular operación"
      : modo.kind === "revertir"
        ? "Revertir operación"
        : modo.kind === "ajuste"
          ? "Ajuste manual de saldo"
          : modo.kind === "devolucion"
            ? `Devolución sobre acopio #${modo.acopio.id}`
            : `Cambio de material sobre acopio #${modo.acopio.id}`;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (motivo.trim().length === 0) {
      setError("El motivo es obligatorio para registrar esta operación.");
      setShakeKey((k) => k + 1);
      return;
    }

    setBusy(true);
    setError(null);

    if (modo.kind === "anular") {
      const res = await anularOperacion(modo.entidad, modo.id, motivo.trim());
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        setShakeKey((k) => k + 1);
        return;
      }
      onSaved("Operación anulada y trazabilidad registrada.");
      return;
    }

    if (modo.kind === "revertir") {
      const res = await revertirOperacion(modo.entidad, modo.id, motivo.trim());
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        setShakeKey((k) => k + 1);
        return;
      }
      onSaved("Operación revertida y saldos recalculados.");
      return;
    }

    if (modo.kind === "ajuste") {
      const absCts = parsePesosToCents(monto);
      if (absCts === null || absCts <= 0) {
        setBusy(false);
        setError("Ingresá un monto mayor a cero.");
        setShakeKey((k) => k + 1);
        return;
      }
      const res = await registrarAjusteManual(modo.obraId, {
        cuenta,
        monto_cts: absCts * Number(signo),
        fecha,
        observaciones: null,
        motivo: motivo.trim(),
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        setShakeKey((k) => k + 1);
        return;
      }
      onSaved("Ajuste manual registrado.");
      return;
    }

    if (modo.kind === "devolucion") {
      const qtyMilli = parseDecimalToMilli(cantidad);
      if (qtyMilli === null) {
        setBusy(false);
        setError("Ingresá una cantidad válida a devolver.");
        setShakeKey((k) => k + 1);
        return;
      }
      const res = await registrarDevolucionAcopio(modo.acopio.id, {
        cantidad_m: qtyMilli,
        fecha,
        observaciones: null,
        motivo: motivo.trim(),
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        setShakeKey((k) => k + 1);
        return;
      }
      onSaved(
        `Devolución registrada al precio original (${formatMonedaArs(res.data.valor_devuelto_cts)}).`,
      );
      return;
    }

    const qtyDev = parseDecimalToMilli(cantidad);
    const qtyRep = parseDecimalToMilli(cantidadReemplazo);
    if (qtyDev === null || qtyRep === null || reemplazo === null) {
      setBusy(false);
      setError("Completá la cantidad devuelta, el material de reemplazo y su cantidad.");
      setShakeKey((k) => k + 1);
      return;
    }
    const res = await registrarCambioAcopio(modo.acopio.id, {
      cantidad_devuelta_m: qtyDev,
      producto_reemplazo_id: reemplazo.id,
      cantidad_reemplazo_m: qtyRep,
      fecha,
      observaciones: null,
      motivo: motivo.trim(),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      setShakeKey((k) => k + 1);
      return;
    }
    onSaved(`Cambio registrado (nuevo acopio #${res.data.nuevo_acopio_id}).`);
  }

  const danger = modo.kind === "anular" || modo.kind === "revertir";

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 p-4 text-[#1f2937]"
    >
      <div className="anim-pop-in w-full max-w-lg rounded-lg border border-[#d1d5db] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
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

          {(modo.kind === "anular" || modo.kind === "revertir") && (
            <p className="text-sm text-[#6b7280]">
              {modo.descripcion}. El registro se conservará en el historial con su estado y se
              recalcularán los saldos y cantidades pendientes.
            </p>
          )}

          {modo.kind === "ajuste" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-sm">
                <span className="font-medium">Cuenta</span>
                <select
                  value={cuenta}
                  onChange={(e) =>
                    setCuenta(
                      e.target.value === "ENTREGAS_DIRECTAS" ? "ENTREGAS_DIRECTAS" : "ACOPIOS",
                    )
                  }
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm"
                >
                  <option value="ACOPIOS">Acopios</option>
                  <option value="ENTREGAS_DIRECTAS">Entregas directas</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="font-medium">Efecto</span>
                <select
                  value={signo}
                  onChange={(e) => setSigno(e.target.value === "-1" ? "-1" : "1")}
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm"
                >
                  <option value="1">Sumar (+)</option>
                  <option value="-1">Restar (-)</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="font-medium">Monto (ARS)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>
          )}

          {(modo.kind === "devolucion" || modo.kind === "cambio") && (
            <div className="space-y-3">
              <p className="text-xs text-[#6b7280]">
                {modo.acopio.producto_descripcion} | comprometido:{" "}
                {formatQtyMilli(modo.acopio.cantidad_comprometida_m)} | precio original:{" "}
                {formatMonedaArs(modo.acopio.precio_apl_con_iva_cts)}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="font-medium">Cantidad a devolver</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums"
                  />
                </label>
                <label className="text-sm">
                  <span className="font-medium">Fecha</span>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>
          )}

          {modo.kind === "cambio" && (
            <div className="space-y-2 border-t border-[#e5e7eb] pt-3">
              <p className="text-sm font-medium">Material de reemplazo</p>
              <input
                type="search"
                placeholder="Buscar producto de reemplazo..."
                value={busquedaProd}
                onChange={(e) => setBusquedaProd(e.target.value)}
                className="w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm"
              />
              {reemplazo === null && productos.length > 0 && (
                <ul className="max-h-32 divide-y divide-[#e5e7eb] overflow-y-auto rounded-md border border-[#e5e7eb]">
                  {productos.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setReemplazo(p);
                          setBusquedaProd("");
                        }}
                        className="flex w-full justify-between px-3 py-1.5 text-left text-xs hover:bg-[#f3f4f6]"
                      >
                        <span>
                          {p.codigo} - {p.descripcion}
                        </span>
                        <span className="tabular-nums text-[#6b7280]">
                          {formatMonedaArs(p.precio_con_iva_cts)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {reemplazo !== null && (
                <div className="flex items-center justify-between gap-3 rounded-md bg-[#f9fafb] px-3 py-2 text-xs">
                  <span className="font-medium">
                    {reemplazo.codigo} - {reemplazo.descripcion} (
                    {formatMonedaArs(reemplazo.precio_con_iva_cts)})
                  </span>
                  <button
                    type="button"
                    onClick={() => setReemplazo(null)}
                    className="text-[#c5171a] hover:underline"
                  >
                    Cambiar
                  </button>
                </div>
              )}
              <label className="block text-sm">
                <span className="font-medium">Cantidad de reemplazo</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={cantidadReemplazo}
                  onChange={(e) => setCantidadReemplazo(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>
          )}

          {modo.kind === "ajuste" && (
            <label className="block text-sm">
              <span className="font-medium">Fecha</span>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm"
              />
            </label>
          )}

          <label className="block text-sm">
            <span className="font-medium">Motivo obligatorio</span>
            <textarea
              rows={2}
              placeholder="Describí la razón para el registro histórico"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
            />
          </label>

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
              className={`btn-tactile rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                danger ? "bg-[#dc2626] hover:bg-[#b91c1c]" : "bg-[#c5171a] hover:bg-[#a81215]"
              }`}
            >
              {busy ? "Aplicando..." : "Confirmar"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
