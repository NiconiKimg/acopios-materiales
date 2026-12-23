import { useCallback, useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { getFeatureFlags } from "../../lib/featureFlags";
import {
  formatMonedaArs,
  hoyIso,
  parseDecimalToMilli,
  parsePercentToBps,
  parsePesosToCents,
} from "../../lib/formatters";
import { type ItemAcopioPayload, type MedioPago, registrarAcopio } from "../../lib/operacionesApi";
import { type Producto, listarProductos } from "../../lib/productosApi";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

interface LineaAcopio {
  producto: Producto;
  cantidad: string;
  descuento: string;
  precioEspecialConIva: string;
  actualizarCatalogo: boolean;
}

interface RegistrarAcopioModalProps {
  obraId: number;
  onSaved: (mensaje: string, advertencia: string | null) => void;
  onCancel: () => void;
}

export function RegistrarAcopioModal({ obraId, onSaved, onCancel }: RegistrarAcopioModalProps) {
  const [fecha, setFecha] = useState(hoyIso());
  const [observaciones, setObservaciones] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const debouncedBusqueda = useDebouncedValue(busqueda, 180);
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [lineas, setLineas] = useState<LineaAcopio[]>([]);
  const [incluirPago, setIncluirPago] = useState(false);
  const [montoPago, setMontoPago] = useState("");
  const [medioPago, setMedioPago] = useState<MedioPago>("EFECTIVO");
  const [aplicarFifo, setAplicarFifo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const confirmarDescarte = getFeatureFlags().confirmarDescarteCarga;

  const solicitarCierre = useCallback(() => {
    if (busy) {
      return;
    }
    if (confirmarDescarte && lineas.length > 0) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  }, [busy, confirmarDescarte, lineas.length, onCancel]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        if (confirmDiscard) {
          setConfirmDiscard(false);
        } else {
          solicitarCierre();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, confirmDiscard, solicitarCierre]);

  useEffect(() => {
    let active = true;
    listarProductos({ q: debouncedBusqueda, pageSize: 12 }).then((res) => {
      if (active && res.ok) {
        setResultados(res.data.items);
      }
    });
    return () => {
      active = false;
    };
  }, [debouncedBusqueda]);

  function agregarProducto(producto: Producto) {
    setLineas((prev) => {
      if (prev.some((l) => l.producto.id === producto.id)) {
        return prev;
      }
      return [
        ...prev,
        {
          producto,
          cantidad: "1",
          descuento: "",
          precioEspecialConIva: producto.es_precio_comodin ? "" : "",
          actualizarCatalogo: false,
        },
      ];
    });
    setError(null);
  }

  function actualizarLinea(idx: number, patch: Partial<LineaAcopio>) {
    setLineas((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  function quitarLinea(idx: number) {
    setLineas((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (lineas.length === 0) {
      setError("Agregá al menos un producto para registrar el acopio.");
      setShakeKey((k) => k + 1);
      return;
    }

    const items: ItemAcopioPayload[] = [];
    for (const linea of lineas) {
      const qtyMilli = parseDecimalToMilli(linea.cantidad);
      if (qtyMilli === null) {
        setError(`Cantidad inválida para "${linea.producto.descripcion}".`);
        setShakeKey((k) => k + 1);
        return;
      }
      const descBps = parsePercentToBps(linea.descuento);
      if (descBps === null) {
        setError(`Descuento inválido para "${linea.producto.descripcion}".`);
        setShakeKey((k) => k + 1);
        return;
      }
      const rawEspecial = linea.precioEspecialConIva.trim();
      let precioEspConCts: number | undefined;
      if (rawEspecial.length > 0) {
        const parsed = parsePesosToCents(rawEspecial);
        if (parsed === null) {
          setError(`Precio especial inválido para "${linea.producto.descripcion}".`);
          setShakeKey((k) => k + 1);
          return;
        }
        precioEspConCts = parsed;
      } else if (linea.producto.es_precio_comodin) {
        setError(`"${linea.producto.descripcion}" requiere un precio manual.`);
        setShakeKey((k) => k + 1);
        return;
      }

      const payloadItem: ItemAcopioPayload = {
        producto_id: linea.producto.id,
        cantidad_m: qtyMilli,
        actualizar_catalogo: linea.actualizarCatalogo,
      };
      if (descBps > 0) {
        payloadItem.descuento_bps = descBps;
      }
      if (precioEspConCts !== undefined) {
        payloadItem.precio_especial_con_iva_cts = precioEspConCts;
      }
      items.push(payloadItem);
    }

    let pagoAsociado:
      | {
          monto_total_cts: number;
          fecha_pago: string;
          medio_pago: MedioPago;
          numero_recibo: string | null;
          observaciones: string | null;
        }
      | undefined;
    if (incluirPago) {
      const montoCts = parsePesosToCents(montoPago);
      if (montoCts === null || montoCts <= 0) {
        setError("Ingresá un monto válido para el pago asociado.");
        setShakeKey((k) => k + 1);
        return;
      }
      pagoAsociado = {
        monto_total_cts: montoCts,
        fecha_pago: fecha,
        medio_pago: medioPago,
        numero_recibo: null,
        observaciones: null,
      };
    }

    setBusy(true);
    setError(null);
    const res = await registrarAcopio(obraId, {
      fecha,
      observaciones: observaciones.trim().length > 0 ? observaciones.trim() : null,
      items,
      aplicar_fifo: aplicarFifo,
      ...(pagoAsociado !== undefined ? { pago_asociado: pagoAsociado } : {}),
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      setShakeKey((k) => k + 1);
      return;
    }

    onSaved(
      `Acopio registrado (${res.data.acopios.length} ${res.data.acopios.length === 1 ? "ítem" : "ítems"}).`,
      res.data.advertencia_saldo_negativo,
    );
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-label="Registrar acopio"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 p-4 text-[#1f2937]"
    >
      <div className="anim-pop-in flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg border border-[#d1d5db] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <h2 className="text-base font-semibold">Nuevo acopio</h2>
          <CloseButton onClick={solicitarCierre} disabled={busy} />
        </div>

        {confirmDiscard && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#fed7aa] bg-[#fff7ed] px-6 py-2.5 text-sm text-[#9a3412]">
            <span>Tenés {lineas.length} ítem(s) cargados. ¿Descartar este acopio?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="rounded border border-[#fed7aa] bg-white px-2.5 py-1 text-xs font-medium text-[#1f2937]"
              >
                Seguir editando
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="rounded bg-[#c2410c] px-2.5 py-1 text-xs font-medium text-white"
              >
                Descartar
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error !== null && (
              <p
                key={shakeKey}
                className="anim-field-shake rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm text-[#dc2626]"
              >
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="font-medium">Fecha</span>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
                />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="font-medium">Observaciones (opcional)</span>
                <input
                  type="text"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
                />
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="buscar-prod-acopio">
                Agregar producto del catálogo
              </label>
              <input
                id="buscar-prod-acopio"
                type="search"
                placeholder="Buscar por código o descripción"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
              {resultados.length > 0 && (
                <ul className="mt-1 max-h-40 divide-y divide-[#e5e7eb] overflow-y-auto rounded-md border border-[#e5e7eb]">
                  {resultados.map((prod) => (
                    <li key={prod.id}>
                      <button
                        type="button"
                        onClick={() => agregarProducto(prod)}
                        className="flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-xs transition-colors hover:bg-[#f3f4f6]"
                      >
                        <span className="truncate font-medium text-[#1f2937]">
                          {prod.codigo} - {prod.descripcion}
                          {prod.es_precio_comodin && (
                            <span className="ml-2 text-[#ea580c]">Precio manual</span>
                          )}
                        </span>
                        <span className="shrink-0 tabular-nums text-[#6b7280]">
                          s/IVA {formatMonedaArs(prod.precio_sin_iva_cts)} | c/IVA{" "}
                          {formatMonedaArs(prod.precio_con_iva_cts)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {lineas.length > 0 && (
              <div className="divide-y divide-[#e5e7eb] border-t border-b border-[#e5e7eb]">
                {lineas.map((linea, idx) => (
                  <div key={linea.producto.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-[#1f2937]">
                        {linea.producto.codigo} - {linea.producto.descripcion}
                      </p>
                      <button
                        type="button"
                        onClick={() => quitarLinea(idx)}
                        className="text-xs font-medium text-[#dc2626] hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <label className="text-xs text-[#6b7280]">
                        Cantidad
                        <input
                          type="text"
                          inputMode="decimal"
                          value={linea.cantidad}
                          onChange={(e) => actualizarLinea(idx, { cantidad: e.target.value })}
                          className="mt-1 w-full rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-sm tabular-nums text-[#1f2937]"
                        />
                      </label>
                      <label className="text-xs text-[#6b7280]">
                        Descuento %
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          value={linea.descuento}
                          onChange={(e) => actualizarLinea(idx, { descuento: e.target.value })}
                          className="mt-1 w-full rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-sm tabular-nums text-[#1f2937]"
                        />
                      </label>
                      <label className="text-xs text-[#6b7280]">
                        Precio c/IVA acordado{" "}
                        {linea.producto.es_precio_comodin ? "(obligatorio)" : "(opcional)"}
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={(linea.producto.precio_con_iva_cts / 100)
                            .toFixed(2)
                            .replace(".", ",")}
                          value={linea.precioEspecialConIva}
                          onChange={(e) =>
                            actualizarLinea(idx, { precioEspecialConIva: e.target.value })
                          }
                          className="mt-1 w-full rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-sm tabular-nums text-[#1f2937]"
                        />
                      </label>
                    </div>
                    {linea.precioEspecialConIva.trim().length > 0 && (
                      <label className="flex items-center gap-2 text-xs text-[#6b7280]">
                        <input
                          type="checkbox"
                          checked={linea.actualizarCatalogo}
                          onChange={(e) =>
                            actualizarLinea(idx, { actualizarCatalogo: e.target.checked })
                          }
                        />
                        Actualizar también el precio general del catálogo
                      </label>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 border-t border-[#e5e7eb] pt-4">
              <label className="flex items-center gap-2 text-sm text-[#1f2937]">
                <input
                  type="checkbox"
                  checked={incluirPago}
                  onChange={(e) => setIncluirPago(e.target.checked)}
                />
                Registrar pago asociado en el mismo acto
              </label>

              {incluirPago && (
                <div className="grid grid-cols-2 gap-3 pl-6">
                  <label className="text-xs text-[#6b7280]">
                    Monto (ARS)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={montoPago}
                      onChange={(e) => setMontoPago(e.target.value)}
                      className="mt-1 w-full rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-sm tabular-nums text-[#1f2937]"
                    />
                  </label>
                  <label className="text-xs text-[#6b7280]">
                    Medio de pago
                    <select
                      value={medioPago}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (
                          v === "EFECTIVO" ||
                          v === "TRANSFERENCIA" ||
                          v === "CHEQUE" ||
                          v === "TARJETA"
                        ) {
                          setMedioPago(v);
                        }
                      }}
                      className="mt-1 w-full rounded border border-[#e5e7eb] bg-[#f9fafb] px-2.5 py-1.5 text-sm text-[#1f2937]"
                    >
                      <option value="EFECTIVO">Efectivo</option>
                      <option value="TRANSFERENCIA">Transferencia</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="TARJETA">Tarjeta</option>
                    </select>
                  </label>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm text-[#1f2937]">
                <input
                  type="checkbox"
                  checked={aplicarFifo}
                  onChange={(e) => setAplicarFifo(e.target.checked)}
                />
                Aplicar saldo a favor disponible (pagos anteriores)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#e5e7eb] px-6 py-4">
            <button
              type="button"
              disabled={busy}
              onClick={solicitarCierre}
              className="btn-tactile rounded-md border border-[#d1d5db] px-4 py-2 text-sm font-medium text-[#1f2937] hover:bg-[#f9fafb] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-tactile rounded-md bg-[#c5171a] px-4 py-2 text-sm font-medium text-white hover:bg-[#a81215] disabled:opacity-50"
            >
              {busy ? "Guardando..." : "Confirmar acopio"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
