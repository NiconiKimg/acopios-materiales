# CUU-010 - Consultar obra, acopios y saldos

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Visualizar el detalle completo de una obra con ambos saldos separados, acopios, movimientos y permitir exportar el historial del cliente a Excel.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** La obra existe en el sistema.
- **Disparador:** El Operador selecciona una obra desde la ficha del cliente.

**Camino básico:**

1. El Operador selecciona la obra.
2. El sistema consulta en base de datos y muestra:
   - **Saldo de acopios** y **Saldo de entregas directas / deuda** claramente separados.
   - Listado de acopios (producto, comprado, entregado, pendiente, precio fijo s/IVA y c/IVA, estado).
   - Historial cronológico de movimientos de la obra (pagos, acopios, entregas, entregas directas, devoluciones, cambios, ajustes, anulaciones).
3. El Operador dispone de acciones directas para acopiar (`CUU-007`), pagar (`CUU-008`), entregar (`CUU-009`), corregir (`CUU-015` a `CUU-017`), emitir PDF (`CUU-013`) y preparar WhatsApp (`CUU-014`).

**Caminos alternativos:**

- `3.a <posterior> El Operador solicita exportar el historial del cliente a Excel:`
  - `3.a.1` El sistema genera el archivo `.xlsx` con los datos del titular (`CLIENTE`, `DNI/CUIL`), el bloque `RESUMEN DE ACOPIO` (`Obra`, `Producto`, `Comprado`, `Entregado`, `Pendiente`, `Precio Fijo`) y el bloque `HISTORIAL DE MOVIMIENTOS` (`Fecha`, `Obra`, `Tipo`, `Monto ($)`, `Detalles`, `Observaciones`).

**Postcondiciones (de sistema):**
- **Éxito:** Información coherente visualizada desde la única fuente de verdad (o archivo `.xlsx` generado).

**Postcondiciones (de negocio):**
- **Éxito:** El Operador conoce exactamente el estado económico y físico de la obra.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `seleccionObra` | `cod_obra` |
| 2 | S | `detalleObra` | `datos_obra + saldo_acopios + saldo_entregas_directas + 0{acopio}n + 0{movimiento}n` |
| 3.a.1 | S | `exportacionExcel` | `archivo_xlsx` |

**Referencias:** `RN-002`, `RN-006`, `RN-009`, `RN-023`, `RF-012`, `RF-025`.
