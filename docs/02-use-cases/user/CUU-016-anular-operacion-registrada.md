# CUU-016 - Anular operación registrada

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Dejar sin efecto una operación errónea (acopio, pago, entrega o entrega directa) conservando su registro histórico, exigiendo motivo obligatorio y recalculando saldos y pendientes.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** La operación existe y se encuentra vigente/confirmada.
- **Disparador:** El Operador selecciona "Anular" desde el detalle o menú contextual de la operación.

**Camino básico:**

1. El Operador solicita anular la operación. El sistema muestra un diálogo de confirmación explicando el impacto sobre saldos y cantidades pendientes, solicitando **motivo obligatorio**.
2. El Operador ingresa el motivo y confirma la anulación.
3. En una única transacción atómica, el sistema marca la operación como `ANULADO`, revierte su impacto en `acopios`/`pagos_aportes`/`imputaciones_aportes`, actualiza `movimientos` y registra el evento en `registros_correccion` con fecha, hora, equipo y motivo.
4. El sistema informa el éxito y muestra la fila marcada como `Anulada`.

**Caminos alternativos:**

- `2.a <durante> Motivo vacío o cancelación:`
  - `2.a.1` No se realiza ningún cambio.

**Postcondiciones (de sistema):**
- **Éxito:** Operación conservada en estado `ANULADO`, saldos recalculados y trazabilidad registrada.
- **Fracaso:** Sin cambios.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `datosAnulacion` | `entidad + entidad_id + motivo` |
| 4 | S | `resultadoAnulacion` | `saldos_actualizados + mensaje_exito` |

**Referencias:** `RN-002`, `RN-003`, `RN-022`, `RF-016`, `RNF-001`, `RNF-007`.
