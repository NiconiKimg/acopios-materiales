# CUU-013 - Generar comprobante PDF

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Generar cualquiera de los 4 comprobantes PDF oficiales de Pedemonte Materiales con los datos comerciales configurados y el logotipo SVG optimizado.
- **Actor primario:** Operador.
- **Otros actores:** Cliente / Retirador (destinatario del documento).
- **Precondiciones (de sistema):** Existe la operación u obra seleccionada y `configuracion_negocio` está inicializada.
- **Disparador:** El Operador selecciona generar PDF desde una entrega, obra, acopio o pago.

**Camino básico:**

1. El Operador selecciona el tipo de comprobante a emitir:
   - Remito de entrega (**solo cantidades, sin precios** y 3 espacios de firma).
   - Resumen de estado de cuenta de la obra (saldos separados, acopios y movimientos).
   - Comprobante de acopio (detalle, precios aplicados s/IVA y c/IVA, descuentos y pago asociado).
   - Comprobante de pago / recibo interno (monto, fecha, medio de pago, referencia/recibo).
2. El sistema consulta los datos actualizados y la configuración del negocio en `pedemonte-server`.
3. El sistema renderiza el PDF con encabezado rojo `#c5171a` y logotipo blanco SVG, lo guarda y ofrece abrirlo o mostrarlo en el Explorador para imprimir o adjuntar a WhatsApp.

**Caminos alternativos:**

- `3.a <durante> Error al escribir el archivo PDF:`
  - `3.a.1` El sistema informa el motivo en lenguaje claro y permite reintentar o elegir otra carpeta.

**Postcondiciones (de sistema):**
- **Éxito:** Archivo PDF válido generado y disponible localmente.
- **Fracaso:** No se genera archivo incompleto.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `solicitudPdf` | `tipo_comprobante + referencia_id` |
| 3 | S | `archivoPdf` | `ruta_pdf + mensaje_exito` |

**Referencias:** `RN-023`, `RN-024`, `RF-023`, `RNF-005`, `RNF-016`.
