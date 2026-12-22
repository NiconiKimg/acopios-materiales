# CUU-007 - Registrar acopio

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar uno o más materiales acopiados para una obra congelando precio (`s/IVA` y `c/IVA`), aplicando descuentos/precios especiales si corresponde, registrando un pago opcional y actualizando el catálogo solo si el Operador lo confirma.
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de sistema):** La obra y los productos del catálogo existen en el sistema.
- **Disparador:** El Operador selecciona "Nuevo acopio" dentro de una obra.

**Camino básico:**

1. El Operador busca y agrega uno o más productos con sus cantidades (mostrando ambos precios `s/IVA` y `c/IVA`).
2. Si corresponde, el Operador ingresa un descuento porcentual, un precio especial acordado o un precio manual (obligatorio en ítems comodín `\$0,01`).
3. Opcionalmente, el Operador ingresa un pago o aporte asociado en el mismo acto (monto, fecha, medio de pago, recibo/referencia).
4. El Operador solicita confirmar el acopio.
5. El sistema verifica en una misma operación: (a) si se modificó algún precio respecto al catálogo, consulta explícitamente si desea actualizar el catálogo general; (b) si el monto supera el saldo disponible más el pago ingresado, muestra advertencia y permite continuar dejando saldo de acopios en negativo.
6. En una única transacción atómica, el sistema persiste los acopios, el pago opcional, las imputaciones FIFO si corresponde, la actualización opcional de catálogo/`historial_precios` y los asientos en `movimientos`, registrando fecha, hora y equipo.

**Caminos alternativos:**

- `4.a <durante> El Operador cancela la carga:`
  - `4.a.1` El sistema pide confirmación si hay ítems cargados y descarta sin persistir.
- `6.a <durante> Ocurre un error técnico durante el guardado:`
  - `6.a.1` El sistema revierte completamente la transacción sin dejar registros parciales e informa el error.

**Postcondiciones (de sistema):**
- **Éxito:** Acopios, pago opcional, imputaciones, movimientos y eventual actualización de catálogo guardados atómicamente.
- **Fracaso:** Sin cambios parciales.

**Postcondiciones (de negocio):**
- **Éxito:** Los materiales quedan comprometidos al precio congelado para la obra y el saldo actualizado.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1-3 | E | `datosAcopio` | `cod_obra + 1{item_acopio}n + (datos_pago) + (observaciones)` |
| 5 | E | `confirmacionesAcopio` | `1{actualiza_catalogo_bool}n + confirma_saldo_negativo` |
| 6 | S | `confirmacionAcopio` | `1{cod_acopio}n + nuevo_saldo_acopios + mensaje_exito` |

**Estructura de datos:**
```text
item_acopio = producto_id + cantidad + precio_apl_sin_iva + precio_apl_con_iva + (descuento_pct)
datos_pago  = monto + fecha_pago + medio_pago + (numero_recibo) + (observaciones)
```

**Referencias:** `RN-001`, `RN-002`, `RN-007`, `RN-008`, `RN-013`, `RN-014`, `RN-015`, `RN-017`, `RN-019`, `RF-007`, `RF-009`, `RNF-001`, `RNF-002`.
