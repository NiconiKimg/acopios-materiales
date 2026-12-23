import { useCallback, useEffect, useState } from "react";
import { CloseButton } from "../../components/CloseButton";
import { getFeatureFlags } from "../../lib/featureFlags";
import {
  formatMonedaArs,
  formatQtyMilli,
  hoyIso,
  parseDecimalToMilli,
  parsePesosToCents,
} from "../../lib/formatters";
import { type Acopio, type ItemEntregaPayload, registrarEntrega } from "../../lib/operacionesApi";
import { type Producto, listarProductos } from "../../lib/productosApi";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

interface LineaEntrega {
  key: string;
  acopio?: Acopio;
  producto?: Producto;
  cantidad: string;
  usarSaldoACuenta: boolean;
  precioManual: string;
}

interface RegistrarEntregaModalProps {
  obraId: number;
  clienteNombre?: string;
  clienteDni?: string;
  acopiosVigentes: Acopio[];
  acopioInicial?: Acopio;
  onSaved: (mensaje: string, advertencias: string[]) => void;
  onCancel: () => void;
}

export function RegistrarEntregaModal({
  obraId,
  clienteNombre,
  clienteDni,
  acopiosVigentes,
  acopioInicial,
  onSaved,
  onCancel,
}: RegistrarEntregaModalProps) {
  const flags = getFeatureFlags();
  const [fechaEntrega, setFechaEntrega] = useState(hoyIso());
  const [retiraTitular, setRetiraTitular] = useState(false);
  const [retiradorNombre, setRetiradorNombre] = useState("");
  const [retiradorDni, setRetiradorDni] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [busquedaProd, setBusquedaProd] = useState("");
  const debouncedBusquedaProd = useDebouncedValue(busquedaProd, 180);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [lineas, setLineas] = useState<LineaEntrega[]>(() =>
    acopioInicial !== undefined
      ? [
          {
            key: `acopio-${acopioInicial.id}`,
            acopio: acopioInicial,
            cantidad: formatQtyMilli(acopioInicial.cantidad_pendiente_m).replace(/\./g, ""),
            usarSaldoACuenta: false,
            precioManual: "",
          },
        ]
      : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const solicitarCierre = useCallback(() => {
    if (busy) {
      return;
    }
    if (flags.confirmarDescarteCarga && lineas.length > 0) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  }, [busy, flags.confirmarDescarteCarga, lineas.length, onCancel]);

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
    if (debouncedBusquedaProd.trim().length === 0) {
      setProductos([]);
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
  }, [debouncedBusquedaProd]);

  function handleToggleTitular(checked: boolean) {
    setRetiraTitular(checked);
    if (checked) {
      setRetiradorNombre(clienteNombre ?? "");
      setRetiradorDni(clienteDni ?? "");
    }
  }

  function agregarAcopio(acopio: Acopio) {
    const key = `acopio-${acopio.id}`;
    setLineas((prev) =>
      prev.some((l) => l.key === key)
        ? prev
        : [
            ...prev,
            {
              key,
              acopio,
              cantidad: "1",
              usarSaldoACuenta: false,
              precioManual: "",
            },
          ],
    );
    setError(null);
  }

  function agregarDirecto(producto: Producto) {
    const key = `prod-${producto.id}`;
    setLineas((prev) =>
      prev.some((l) => l.key === key)
        ? prev
        : [
            ...prev,
            {
              key,
              producto,
              cantidad: "1",
              usarSaldoACuenta: false,
              precioManual: "",
            },
          ],
    );
    setBusquedaProd("");
    setProductos([]);
    setError(null);
  }

  function actualizarLinea(idx: number, patch: Partial<LineaEntrega>) {
    setLineas((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (retiradorNombre.trim().length === 0 || retiradorDni.trim().length === 0) {
      setError("Completá nombre y DNI de quien retira los materiales.");
      setShakeKey((k) => k + 1);
      return;
    }
    if (lineas.length === 0) {
      setError("Agregá al menos un ítem para registrar la entrega.");
      setShakeKey((k) => k + 1);
      return;
    }

    const items: ItemEntregaPayload[] = [];
    for (const linea of lineas) {
      const qtyMilli = parseDecimalToMilli(linea.cantidad);
      if (qtyMilli === null) {
        setError("Revisá las cantidades ingresadas (deben ser mayores a cero).");
        setShakeKey((k) => k + 1);
        return;
      }

      const payload: ItemEntregaPayload = {
        cantidad_m: qtyMilli,
        usar_saldo_a_cuenta: linea.usarSaldoACuenta,
      };
      if (linea.acopio !== undefined) {
        payload.acopio_id = linea.acopio.id;
      } else if (linea.producto !== undefined) {
        payload.producto_id = linea.producto.id;
      }

      if (linea.precioManual.trim().length > 0) {
        const precioCts = parsePesosToCents(linea.precioManual);
        if (precioCts === null) {
          setError("Precio manual inválido en entrega directa.");
          setShakeKey((k) => k + 1);
          return;
        }
        payload.precio_manual_con_iva_cts = precioCts;
      }
      items.push(payload);
    }

    setBusy(true);
    setError(null);
    const res = await registrarEntrega(obraId, {
      fecha_entrega: fechaEntrega,
      retirador_nombre: retiradorNombre.trim(),
      retirador_dni: retiradorDni.trim(),
      observaciones: observaciones.trim().length > 0 ? observaciones.trim() : null,
      items,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      setShakeKey((k) => k + 1);
      return;
    }

    onSaved(`Entrega #${res.data.entrega.id} registrada correctamente.`, res.data.advertencias);
  }

  const puedeAutocompletar =
    flags.autocompletarTitularEntrega &&
    ((clienteNombre !== undefined && clienteNombre.trim().length > 0) ||
      (clienteDni !== undefined && clienteDni.trim().length > 0));

  return (
    <dialog
      open
      aria-modal="true"
      aria-label="Registrar entrega"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/30 p-4 text-[#1f2937]"
    >
      <div className="anim-pop-in flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg border border-[#d1d5db] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <h2 className="text-base font-semibold">Registrar entrega de materiales</h2>
          <CloseButton onClick={solicitarCierre} disabled={busy} />
        </div>

        {confirmDiscard && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#fed7aa] bg-[#fff7ed] px-6 py-2.5 text-sm text-[#9a3412]">
            <span>Tenés {lineas.length} ítem(s) cargados. ¿Descartar esta entrega?</span>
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
                className="anim-field-shake rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]"
              >
                {error}
              </p>
            )}

            {puedeAutocompletar && (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#374151]">
                <input
                  type="checkbox"
                  checked={retiraTitular}
                  onChange={(e) => handleToggleTitular(e.target.checked)}
                  className="h-4 w-4 accent-[#c5171a]"
                />
                Retira el dueño / titular
              </label>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="font-medium text-[#1f2937]">Fecha</span>
                <input
                  type="date"
                  value={fechaEntrega}
                  onChange={(e) => setFechaEntrega(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1f2937]">Retira (nombre)</span>
                <input
                  type="text"
                  placeholder="Nombre y apellido"
                  value={retiradorNombre}
                  onChange={(e) => setRetiradorNombre(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1f2937]">DNI de quien retira</span>
                <input
                  type="text"
                  value={retiradorDni}
                  onChange={(e) => setRetiradorDni(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm tabular-nums focus:border-[#c5171a] focus:outline-none"
                />
              </label>
            </div>

            {acopiosVigentes.length > 0 && (
              <div>
                <p className="text-sm font-medium text-[#1f2937]">Retirar desde acopios vigentes</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {acopiosVigentes.map((ac) => (
                    <button
                      key={ac.id}
                      type="button"
                      onClick={() => agregarAcopio(ac)}
                      className="btn-tactile rounded-md border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1.5 text-xs text-[#1f2937] hover:border-[#c5171a] hover:bg-[#fef2f2]"
                    >
                      #{ac.id} {ac.producto_descripcion} (disp.{" "}
                      {formatQtyMilli(ac.cantidad_pendiente_m)})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium" htmlFor="buscar-prod-directa">
                Agregar material sin acopio previo (entrega directa)
              </label>
              <input
                id="buscar-prod-directa"
                type="search"
                placeholder="Buscar producto del catálogo..."
                value={busquedaProd}
                onChange={(e) => setBusquedaProd(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
              {productos.length > 0 && (
                <ul className="mt-1 max-h-36 divide-y divide-[#e5e7eb] overflow-y-auto rounded-md border border-[#d1d5db]">
                  {productos.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => agregarDirecto(p)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#f3f4f6]"
                      >
                        <span className="font-medium">
                          {p.codigo} - {p.descripcion}
                        </span>
                        <span className="tabular-nums text-[#4b5563]">
                          {formatMonedaArs(p.precio_con_iva_cts)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {lineas.length > 0 && (
              <div className="divide-y divide-[#e5e7eb] border-t border-b border-[#e5e7eb]">
                {lineas.map((linea, idx) => {
                  const qty = parseDecimalToMilli(linea.cantidad) ?? 0;
                  const excede =
                    linea.acopio !== undefined && qty > linea.acopio.cantidad_pendiente_m;
                  return (
                    <div key={linea.key} className="space-y-2 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">
                          {linea.acopio !== undefined
                            ? `Acopio #${linea.acopio.id} - ${linea.acopio.producto_descripcion}`
                            : `Entrega directa - ${linea.producto?.descripcion ?? ""}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setLineas((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-xs font-medium text-[#b91c1c] hover:underline"
                        >
                          Quitar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <label className="text-xs font-medium text-[#4b5563]">
                          Cantidad
                          <input
                            type="text"
                            inputMode="decimal"
                            value={linea.cantidad}
                            onChange={(e) => actualizarLinea(idx, { cantidad: e.target.value })}
                            className="mt-1 w-full rounded border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1.5 text-sm font-normal tabular-nums text-[#1f2937]"
                          />
                        </label>
                        {linea.producto !== undefined && (
                          <>
                            <label className="text-xs font-medium text-[#4b5563]">
                              Precio manual c/IVA{" "}
                              {linea.producto.es_precio_comodin ? "(obligatorio)" : "(opcional)"}
                              <input
                                type="text"
                                inputMode="decimal"
                                value={linea.precioManual}
                                onChange={(e) =>
                                  actualizarLinea(idx, { precioManual: e.target.value })
                                }
                                className="mt-1 w-full rounded border border-[#d1d5db] bg-[#f9fafb] px-2.5 py-1.5 text-sm font-normal tabular-nums text-[#1f2937]"
                              />
                            </label>
                            <label className="flex items-end gap-2 pb-1.5 text-xs font-medium text-[#1f2937]">
                              <input
                                type="checkbox"
                                checked={linea.usarSaldoACuenta}
                                onChange={(e) =>
                                  actualizarLinea(idx, { usarSaldoACuenta: e.target.checked })
                                }
                                className="accent-[#c5171a]"
                              />
                              Descontar del saldo a favor disponible
                            </label>
                          </>
                        )}
                      </div>

                      {excede && linea.acopio !== undefined && (
                        <p className="rounded border border-[#fed7aa] bg-[#fff7ed] px-2.5 py-1.5 text-xs text-[#c2410c]">
                          La cantidad supera el disponible del acopio (
                          {formatQtyMilli(linea.acopio.cantidad_pendiente_m)}). El excedente (
                          {formatQtyMilli(qty - linea.acopio.cantidad_pendiente_m)}) pasará a
                          entregas directas / deuda.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <label className="block text-sm">
              <span className="font-medium">Observaciones (opcional)</span>
              <input
                type="text"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d1d5db] bg-[#f9fafb] px-3 py-2 text-sm focus:border-[#c5171a] focus:outline-none"
              />
            </label>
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
              {busy ? "Guardando..." : "Confirmar entrega"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
