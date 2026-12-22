# CUU-022 - Importar lista de precios desde Excel

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Actualizar el catálogo de productos y registrar el historial de precios a partir de una lista Excel, revisando previamente todos los cambios, ausencias, duplicados y errores antes de confirmar.
- **Actor primario:** Operador.
- **Otros actores:** Ninguno.
- **Precondiciones (de negocio):** Se dispone de un archivo Excel con la lista de precios vigente emitida por Pedemonte Materiales (referencia real analizada: `LISTA0112.xlsx`).
- **Precondiciones (de sistema):** El sistema está conectado al servicio central.
- **Disparador:** El Operador inicia la importación de una lista de precios desde la sección de catálogo/productos.

**Camino básico:**

1. El Operador selecciona el archivo Excel a importar.
2. El sistema lee y valida la estructura del archivo (hojas, encabezados, filas separadoras de categoría, códigos como texto normalizado, espacios en blanco y precios en representación decimal exacta).
3. El sistema compara el contenido leído contra el catálogo vigente y genera una vista previa clasificando:
   - Productos nuevos.
   - Productos modificados (mostrando precio anterior, precio nuevo y diferencia).
   - Productos sin cambios.
   - Productos existentes que no aparecen en la nueva lista.
   - Duplicados, conflictos y filas con errores.
4. El Operador revisa la vista previa y confirma la importación de los cambios aprobados.
5. El sistema aplica de manera atómica las altas y actualizaciones confirmadas, registra las entradas correspondientes en el historial de precios y conserva sin eliminar los productos ausentes en la nueva lista.
6. El sistema informa el resumen final de la importación (cantidad creada, actualizada, omitida, con conflicto y conservada).

**Caminos alternativos:**

- `2.a <durante> El archivo no tiene formato válido o no contiene filas importables:`
  - `2.a.1` El sistema informa el problema detectado en lenguaje claro y permite seleccionar otro archivo. No modifica el catálogo.
- `3.a <durante> Se detectan códigos duplicados o ambigüedades de emparejamiento:`
  - `3.a.1` El sistema marca cada fila en conflicto sin sobrescribir silenciosamente registros anteriores y solicita revisión/resolución del Operador antes de habilitar la confirmación de esos ítems.
- `3.b <durante> Se detectan filas con errores o valores inválidos (por ejemplo, precios vacíos, negativos o anomalías):`
  - `3.b.1` El sistema muestra las filas con observación y el motivo, excluyéndolas de la aplicación automática salvo corrección en el archivo origen o decisión explícita.
- `4.a <durante> El Operador decide cancelar la importación:`
  - `4.a.1` El sistema descarta la vista previa sin alterar el catálogo ni el historial de precios.
- `5.a <durante> Ocurre un error técnico o de concurrencia al confirmar:`
  - `5.a.1` El sistema revierte íntegramente la transacción, informa que no se aplicaron cambios y mantiene el catálogo en su estado previo.

**Postcondiciones (de sistema):**

- **Éxito:** Catálogo actualizado con los cambios confirmados, nuevas entradas creadas en el historial de precios, productos ausentes conservados y precios de operaciones históricas intactos.
- **Éxito alternativo:** Importación cancelada sin modificaciones en la base de datos.
- **Fracaso:** Ninguna modificación parcial aplicada ante error de archivo, conflicto no resuelto o fallo transaccional.

**Postcondiciones (de negocio):**

- **Éxito:** El negocio dispone de una lista de precios actualizada y auditable para nuevas operaciones.
- **Éxito alternativo:** El catálogo vigente permanece sin cambios hasta que se revise un archivo corregido.
- **Fracaso:** Se evita corromper el catálogo o sobrescribir precios incorrectamente.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `seleccionArchivo` | `ruta_archivo_excel` |
| 3 | S | `vistaPreviaImportacion` | `resumen_vista_previa + 1{item_preview}n` |
| 4 | E | `confirmacionCambios` | `1{resolucion_item}n + confirma_importar` |
| 6 | S | `resultadoImportacion` | `resumen_resultado + mensaje_exito` |
| 2.a.1 | S | `errorArchivo` | `mensaje_error_archivo` |

**Estructura de datos:**

```text
item_preview = codigo_normalizado + denominacion_normalizada + (categoria) + (presentacion) +
               (precio_sin_iva) + (precio_con_iva) + estado_comparacion + (detalle_conflicto_o_error)
estado_comparacion = [NUEVO | MODIFICADO | SIN_CAMBIOS | AUSENTE | DUPLICADO | ERROR]
resumen_vista_previa = cant_nuevos + cant_modificados + cant_sin_cambios + cant_ausentes + cant_duplicados + cant_errores
```

**Elementos de datos:**

- `codigo_normalizado`: Código tratado siempre como texto con espacios extremos removidos (`trim`).
- `denominacion_normalizada`: Descripción con espacios extremos removidos (`trim`).
- `detalle_conflicto_o_error`: Explicación comprensible de la colisión de código, valor faltante o anomalía detectada.
- `mensaje_exito`: Resumen de los cambios efectivamente aplicados.
- `mensaje_error_archivo`: Descripción del problema que impide leer o validar la planilla seleccionada.

**Aclaraciones:**

- Este flujo contempla los hallazgos reales de `LISTA0112.xlsx`: códigos numéricos y alfanuméricos, espacios finales, filas separadoras de categoría, columna `Presentación` mayormente vacía, precios s/IVA y c/IVA con artefactos de punto flotante y conceptos no materiales o con valor mínimo `\$0,01`.
- Permanecen abiertas las definiciones de:
  - Clave de emparejamiento ante códigos duplicados ([DEC-008](../../01-business/decisions-and-open-issues.md#dec-008---identificación-y-emparejamiento-de-productos-ante-códigos-duplicados-en-excel)).
  - Tratamiento de conceptos no materiales e ítems comodín ([DEC-009](../../01-business/decisions-and-open-issues.md#dec-009---tratamiento-de-conceptos-no-materiales-e-ítems-comodín-en-el-catálogo)).
  - Normalización de categorías similares y presentaciones ([DEC-010](../../01-business/decisions-and-open-issues.md#dec-010---normalización-de-categorías-y-presentaciones-en-listas-de-precios)).
  - Convención de precios e IVA almacenados ([DEC-011](../../01-business/decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones)).

**Referencias:** `RN-001`, `RN-002`, `RN-004`, `RN-015`, `RN-016`, `RN-017`, `DEC-008`, `DEC-009`, `DEC-010`, `DEC-011`.
