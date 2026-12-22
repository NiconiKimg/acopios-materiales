# CUU-017 - Revertir operación o registrar cambio/devolución

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar una reversión compensatoria, una devolución o un cambio de materiales valorizado **al precio del acopio original**, conservando trazabilidad y motivo obligatorio.
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de sistema):** La operación o acopio afectado existe y se encuentra vigente/confirmado.
- **Disparador:** El Operador selecciona "Revertir", "Devolver" o "Cambiar material" desde la obra, acopio o movimiento.

**Camino básico:**

1. El Operador selecciona la operación/acopio origen y especifica las cantidades a revertir o devolver (y, en caso de cambio, el material de reemplazo).
2. El sistema valoriza la devolución o el canje automáticamente **al precio unitario del acopio original**.
3. El Operador ingresa el **motivo obligatorio** y confirma.
4. En una única transacción atómica, el sistema actualiza `acopios`, `imputaciones_aportes` / `entregas` / `entregas_directas` según corresponda, inserta el movimiento compensatorio en `movimientos` y guarda el detalle completo en `registros_correccion` (fecha, hora, equipo, motivo).
5. El sistema informa el resultado exitoso y los saldos actualizados.

**Caminos alternativos:**

- `3.a <durante> Motivo vacío o cantidad inválida:`
  - `3.a.1` El sistema impide confirmar e informa el error.

**Postcondiciones (de sistema):**
- **Éxito:** Reversión/devolución/cambio registrado al precio del acopio original con trazabilidad completa y saldos coherentes.
- **Fracaso:** Sin modificaciones parciales.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1-3 | E | `datosReversion` | `entidad + entidad_id + accion([REVERSION | DEVOLUCION | CAMBIO]) + cantidades + (producto_reemplazo) + motivo` |
| 5 | S | `resultadoReversion` | `monto_valorizado + saldos_actualizados + mensaje_exito` |

**Referencias:** `RN-002`, `RN-003`, `RN-020`, `RN-022`, `RF-016`, `RF-017`, `RNF-001`, `RNF-007`.
