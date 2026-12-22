# CUU-008 - Registrar pago o aporte

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar un ingreso de dinero a favor de una obra (pago o aporte libre a cuenta consumible en orden cronológico FIFO).
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de sistema):** La obra existe en el sistema.
- **Disparador:** El Operador selecciona "Registrar pago" dentro de una obra.

**Camino básico:**

1. El Operador ingresa monto, fecha, medio de pago (`EFECTIVO`, `TRANSFERENCIA`, `CHEQUE`, `TARJETA`), número de recibo o referencia opcional y observación opcional.
2. El sistema valida monto positivo, fecha y medio de pago.
3. En una única transacción atómica, el sistema crea el registro en `pagos_aportes` (con `monto_remanente_cts = monto_total_cts`), asienta el movimiento en `movimientos` y guarda fecha, hora y equipo.
4. El sistema informa el registro exitoso y muestra el saldo actualizado de la obra.

**Caminos alternativos:**

- `1.a <durante> El Operador cancela:`
  - `1.a.1` No se persiste ningún pago.
- `2.a <durante> Monto inválido (<= 0) o falta medio de pago:`
  - `2.a.1` El sistema informa el error y mantiene el formulario editable.

**Postcondiciones (de sistema):**
- **Éxito:** Pago registrado con remanente disponible para consumo FIFO y movimiento asentado.
- **Fracaso:** Sin modificaciones.

**Postcondiciones (de negocio):**
- **Éxito:** El cliente dispone del importe acreditado en su obra y puede emitir comprobante de pago (`<CUU-013 Generar comprobante PDF>`).

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `datosPago` | `cod_obra + monto + fecha_pago + medio_pago + (numero_recibo) + (observaciones)` |
| 4 | S | `confirmacionPago` | `cod_pago + nuevo_saldo_acopios + mensaje_exito` |

**Referencias:** `RN-002`, `RN-006`, `RN-007`, `RN-008`, `RN-018`, `RF-008`, `RNF-001`.
