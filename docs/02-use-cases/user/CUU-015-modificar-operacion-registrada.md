# CUU-015 - Modificar operación registrada o registrar ajuste manual

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Corregir una operación ya registrada (acopio, pago, entrega o entrega directa) o registrar un ajuste manual de saldo/cantidades, exigiendo siempre motivo obligatorio y preservando el rastro histórico.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** La operación u obra existe y (para edición) la operación no se encuentra anulada ni revertida.
- **Disparador:** El Operador selecciona "Modificar" sobre una operación o "Ajuste manual" en la obra.

**Camino básico:**

1. El Operador selecciona la operación a editar (o el tipo de ajuste manual) y el sistema muestra los valores actuales.
2. El Operador ingresa los nuevos valores y el **motivo obligatorio** de la corrección.
3. El sistema valida los campos y exige motivo no vacío.
4. En una única transacción atómica, el sistema actualiza la operación y los saldos/pendientes derivados, inserta el detalle completo (`valor_anterior`, `valor_nuevo`, `motivo`, `fecha_hora`, `equipo`) en `registros_correccion` y actualiza `movimientos`.
5. El sistema informa el éxito y el nuevo saldo recalculado.

**Caminos alternativos:**

- `3.a <durante> Falta el motivo o los valores son inválidos:`
  - `3.a.1` El sistema impide guardar e indica claramente qué falta corregir.
- `4.a <durante> Falla la transacción:`
  - `4.a.1` Se revierte íntegramente sin dejar cambios parciales.

**Postcondiciones (de sistema):**
- **Éxito:** Operación/ajuste aplicado, saldos recalculados y evidencia guardada en `registros_correccion`.
- **Fracaso:** Sin cambios persistidos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `datosCorreccion` | `entidad + entidad_id + accion([EDICION | AJUSTE]) + nuevos_valores + motivo` |
| 5 | S | `resultadoCorreccion` | `saldos_actualizados + mensaje_exito` |

**Referencias:** `RN-002`, `RN-003`, `RN-021`, `RN-022`, `RF-015`, `RF-018`, `RNF-001`, `RNF-007`.
