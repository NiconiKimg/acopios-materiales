# Integridad, Cálculos y Políticas de Corrección

Reglas de consistencia, fórmulas exactas, algoritmo FIFO por tramos de aporte, límites transaccionales y políticas transversales de edición, anulación, reversión y eliminación de **Pedemonte Materiales**.

## Índice

- [Fórmulas de saldo](#fórmulas-de-saldo)
- [Algoritmo de consumo FIFO por tramos de aporte](#algoritmo-de-consumo-fifo-por-tramos-de-aporte)
- [Límites de transacciones atómicas y concurrencia](#límites-de-transacciones-atómicas-y-concurrencia)
- [Política de edición, anulación, reversión y eliminación](#política-de-edición-anulación-reversión-y-eliminación)
- [Documentos relacionados](#documentos-relacionados)

---

## Fórmulas de saldo

Para garantizar una única fuente de verdad (`RN-002`, `RN-006`), los saldos se calculan directamente desde los registros confirmados en base de datos:

1. **Saldo de acopios de una obra:**
   - `Total pagos/aportes confirmados` (`pagos_aportes.monto_total_cts` con `estado = 'CONFIRMADO'`)
   - menos `Total acopios comprometidos vigentes/completados` (`SUM(cantidad_comprometida * precio_aplicado)`)
   - menos `Total imputaciones FIFO de retiros sobre dinero a cuenta` (sin doble contabilizar lo ya cubierto por acopio formal)
   - más/menos `Devoluciones/cambios y ajustes manuales` asociados a acopios.
   - *Interpretación:* `>= 0` saldo a favor del cliente; `< 0` deuda en cuenta de acopios.
2. **Saldo de entregas directas / deuda de una obra (separado):**
   - `SUM(entregas_directas.cantidad * precio_aplicado)` con `estado = 'CONFIRMADO'`, ajustado por devoluciones/anulaciones/pagos aplicados directamente a dicha deuda.
3. **Saldo consolidado de un cliente:** suma de los saldos de acopios y, por separado, suma de los saldos de entregas directas de todas sus obras.

---

## Algoritmo de consumo FIFO por tramos de aporte

Implementación conceptual de [RN-008](../01-business/business-rules.md#rn-008---consumo-fifo-por-tramos-de-aporte-en-dinero-a-cuenta) dentro de una única transacción:

1. Obtener los registros `pagos_aportes` de la obra con `estado = 'CONFIRMADO'` y `monto_remanente_cts > 0`, ordenados por `fecha_pago ASC, id ASC`.
2. Para cada tramo de aporte mientras quede cantidad por cubrir:
   - Resolver en `historial_precios` el último precio del producto con `vigente_desde <= pago.fecha_pago` (si no existe registro previo a esa fecha, tomar el más antiguo disponible).
   - Calcular cuánto dinero del tramo se necesita para cubrir la cantidad pendiente al precio histórico de ese tramo.
   - Consumir `min(monto_necesario, pago.monto_remanente_cts)`:
     - Actualizar `pagos_aportes.monto_remanente_cts`.
     - Insertar una fila en `imputaciones_aportes` guardando `pago_aporte_id`, `monto_imputado_cts`, `fecha_precio_aplicado` y el precio aplicado.
3. Si tras agotar todos los tramos queda cantidad sin cubrir, mostrar advertencia y aplicar la regla correspondiente (saldo negativo en acopio según `RN-013` o excedente en `entregas_directas` según `RN-010`).

### Ejemplo numérico ilustrativo

- **Aporte 1 (01/05):** `\$100.000` (precio cemento en esa fecha: `\$10.000` -> cubre hasta `10` bolsas).
- **Aporte 2 (01/06):** `\$50.000` (precio cemento en esa fecha: `\$12.500` -> cubre hasta `4` bolsas).
- **Retiro posterior de `12` bolsas:**
  - Tramo 1 consume `\$100.000` del Aporte 1 (`10` bolsas a `\$10.000`). Aporte 1 queda con remanente `\$0`.
  - Tramo 2 consume `\$25.000` del Aporte 2 (`2` bolsas a `\$12.500`). Aporte 2 queda con remanente `\$25.000`.
  - Ambos tramos quedan guardados en `imputaciones_aportes` para consulta y reversión exacta.

---

## Límites de transacciones atómicas y concurrencia

Todas las siguientes operaciones se ejecutan en **una única transacción SQL** dentro de `pedemonte-server`:

| Operación | Tablas modificadas en la misma transacción |
| :--- | :--- |
| Registrar acopio (con pago/catálogo opcional) | `acopios`, `pagos_aportes?`, `imputaciones_aportes?`, `productos?`, `historial_precios?`, `movimientos` |
| Registrar entrega (con excedente/directa) | `entregas`, `detalles_entrega`, `acopios`, `entregas_directas?`, `imputaciones_aportes?`, `movimientos` |
| Importar lista de precios Excel | `productos`, `historial_precios` |
| Editar operación | tabla origen, `movimientos`, `registros_correccion`, recálculo de `acopios` / `pagos_aportes` |
| Anular / revertir operación | tabla origen, `imputaciones_aportes`, `acopios`, `movimientos`, `registros_correccion` |
| Cambio / devolución / ajuste | `acopios`, `entregas_directas?`, `movimientos`, `registros_correccion` |

**Concurrencia (3 PCs):** `pedemonte-server` utiliza SQLite en modo `WAL` con `busy_timeout = 5000` y transacciones `IMMEDIATE` en escrituras económicas críticas (o bloqueos equivalentes si se usa PostgreSQL), evitando condiciones de carrera cuando dos puestos retiran del mismo acopio simultáneamente.

---

## Política de edición, anulación, reversión y eliminación

| Entidad | Eliminación física | Baja lógica / Archivo | Edición directa | Anulación / Reversión | Historial preservado |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`Cliente`** | Solo si no tiene obras ni movimientos | Sí (`activo = 0`, reactivable) | Sí | No aplica | Sí |
| **`Obra`** | No (con historial) | Sí (`estado = INACTIVA`) | Sí (nombre, dirección, obs., estado) | No aplica | Sí |
| **`Producto`** | No | Sí (`activo = 0`) | Sí (registra `historial_precios` si cambia precio) | No aplica | Sí |
| **`Acopio`** | No | No | Sí, con **motivo obligatorio** | Sí, con **motivo obligatorio** | Sí (`registros_correccion`) |
| **`PagoAporte`** | No | No | Sí, con **motivo obligatorio** | Sí, con **motivo obligatorio** | Sí (`registros_correccion`) |
| **`Entrega` / `DetalleEntrega`** | No | No | Sí, con **motivo obligatorio** | Sí, con **motivo obligatorio** | Sí (`registros_correccion`) |
| **`EntregaDirecta`** | No | No | Sí, con **motivo obligatorio** | Sí, con **motivo obligatorio** | Sí (`registros_correccion`) |
| **`Ajuste` / `Devolución` / `Cambio`** | No | No | No (se revierte y recarga) | Sí (reversión con motivo) | Sí (`registros_correccion`) |

---

## Documentos relacionados

- [Modelo de dominio](./domain-model.md)
- [Modelo lógico de datos](./logical-data-model.md)
- [Modelo físico de datos](./physical-data-model.md)
- [Reglas de negocio](../01-business/business-rules.md)
