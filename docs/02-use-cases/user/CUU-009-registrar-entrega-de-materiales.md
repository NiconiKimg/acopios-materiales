# CUU-009 - Registrar entrega de materiales

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar la salida física de materiales para una obra vinculando cada retiro al acopio correspondiente, enviando excedentes o ítems sin acopio previo a la cuenta separada de entregas directas y aplicando consumo FIFO por tramos cuando corresponda.
- **Actor primario:** Operador.
- **Otros actores:** Cliente / Retirador.
- **Precondiciones (de sistema):** La obra existe y el catálogo está disponible.
- **Disparador:** El Operador selecciona "Registrar entrega" en una obra o desde el menú contextual de un acopio.

**Camino básico:**

1. El Operador selecciona ítems de acopios vigentes de la obra (visualizando cantidad disponible) y/o agrega productos extra del catálogo.
2. El Operador ingresa manualmente **nombre y DNI del retirador** y observaciones opcionales.
3. El Operador solicita confirmar la entrega.
4. En una única transacción atómica (`IMMEDIATE`), el sistema:
   - Crea `entregas` con fecha, hora, equipo y datos del retirador.
   - Registra cada ítem cubierto en `detalles_entrega` vinculado a su `acopio_id` e incrementa `acopios.cantidad_entregada_m` (pasando el acopio a `COMPLETADO` si el pendiente llega a `0`).
   - Para productos sin acopio previo o excedentes, aplica consumo FIFO por tramos si existe dinero a cuenta (`imputaciones_aportes`) o los registra explícitamente en `entregas_directas` (cuenta separada del saldo de acopios).
   - Registra los asientos correspondientes en `movimientos`.
5. El sistema informa el éxito y ofrece generar el remito PDF sin precios (`CUU-013`) o el mensaje de WhatsApp (`CUU-014`).

**Caminos alternativos:**

- `3.a <durante> Alguna cantidad supera el disponible del acopio seleccionado:`
  - `3.a.1` El sistema muestra una advertencia clara detallando cuánto se descuenta del acopio y cuánto pasa como excedente a `entregas_directas` / deuda. Si el Operador confirma, continúa en el paso 4.
- `4.a <durante> Conflicto de concurrencia o error técnico:`
  - `4.a.1` Se revierte toda la transacción y se informa el error sin dejar estados parciales.

**Postcondiciones (de sistema):**
- **Éxito:** Entrega, vínculos explícitos con acopios, eventuales entregas directas/imputaciones FIFO y movimientos guardados atómicamente.
- **Fracaso:** Sin cambios parciales.

**Postcondiciones (de negocio):**
- **Éxito:** Los retiros quedan registrados con trazabilidad exacta y saldos actualizados.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1-2 | E | `datosEntrega` | `cod_obra + retirador_nombre + retirador_dni + (observaciones) + 1{item_entrega}n` |
| 3.a.1 | E | `confirmaExcedente` | `booleano` |
| 5 | S | `confirmacionEntrega` | `cod_entrega + saldos_actualizados + mensaje_exito` |

**Estructura de datos:**
```text
item_entrega = producto_id + cantidad + (acopio_id) + (precio_apl_sin_iva + precio_apl_con_iva)
```

**Referencias:** `RN-001`, `RN-002`, `RN-008`, `RN-009`, `RN-010`, `RN-018`, `RN-019`, `RF-009` a `RF-011`, `RNF-001`, `RNF-003`.
