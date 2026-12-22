# Glosario - Pedemonte Materiales

Definiciones compartidas para mantener una terminología consistente en toda la documentación, los modelos y la futura implementación.

> **Nota:** Los términos tomados del relevamiento previo del sistema anterior (analizado en la etapa inicial) reflejan cómo operaba la aplicación previa; las reglas vigentes del nuevo sistema se consolidan en [business-rules.md](../01-business/business-rules.md).

## Índice

- [Términos del dominio](#términos-del-dominio)
- [Términos de gestión documental y decisiones](#términos-de-gestión-documental-y-decisiones)

---

## Términos del dominio

| Término | Definición | Referencia / Notas |
| :--- | :--- | :--- |
| **Cliente** | Persona o entidad con la que Pedemonte Materiales mantiene operaciones comerciales, acopios, pagos y entregas. | Reglas de baja y edición a confirmar ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)). |
| **Obra** | Proyecto o dirección de construcción asociado a un cliente, sobre el cual se agrupan acopios, pagos, entregas y saldos. | En el relevamiento previo actúa como unidad contable independiente. |
| **Acopio** | Compra anticipada o compromiso de materiales realizado por un cliente para una obra, congelando el precio unitario al momento de la operación mientras los materiales permanecen en el corralón hasta su retiro. | Reglas definitivas en [DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas). |
| **Pago / Aporte** | Ingreso de dinero registrado a favor de una obra o acopio que impacta en el saldo y el historial de movimientos. | Medios de pago, comprobante e imputación pendientes ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)). |
| **Entrega / Retiro** | Salida física de materiales del corralón hacia una obra, descontando unidades de un acopio previo o registrándose como entrega directa. | Vínculo explícito entrega-acopio requerido; reglas en [DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas) y [DEC-016](../01-business/decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos). |
| **Entrega directa** | Retiro de un material que no cuenta con un acopio previo asociado. En el sistema anterior (según el relevamiento previo) se modelaba como acopio de cantidad `0`. | Cuenta separada definida en [DEC-016](../01-business/decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos). |
| **Retirador** | Persona autorizada (o el propio titular) que retira físicamente los materiales en el corralón. | Normalización y reutilización pendientes ([DEC-019](../01-business/decisions-and-open-issues.md#dec-019---gestión-de-retiradores-y-propagación-de-precios-desde-acopio)). |
| **Fecha congelada** | Según el relevamiento previo, fecha del pago más antiguo de una obra que aún conserva saldo sin consumir por acopios; evolucionó a consumo FIFO por tramos de aporte. | Definido en [DEC-017](../01-business/decisions-and-open-issues.md#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte). |
| **Saldo** | Posición económica o de materiales disponibles de una cuenta (obra, cliente o consolidado global), calculada a partir de una única fuente de verdad. | Fórmula definitiva pendiente ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas), [DEC-016](../01-business/decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)). |
| **Movimiento** | Registro individual que deja constancia de un hecho económico o comercial (acopio, pago, entrega, ajuste, anulación o reversión) y permite reconstruir el saldo e historial. | Taxonomía definitiva pendiente ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas), [DEC-018](../01-business/decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)). |
| **Producto** | Artículo o concepto presente en el catálogo del corralón (materiales de construcción y, según se defina, servicios o conceptos complementarios). | Tratamiento de conceptos no materiales pendiente ([DEC-009](../01-business/decisions-and-open-issues.md#dec-009---tratamiento-de-conceptos-no-materiales-e-ítems-comodín-en-el-catálogo)). |
| **Categoría / Rubro** | Agrupación temática de productos (por ejemplo, `ARENA`, `CEMENTOS`, `FERRETERIA`, `VIGUETAS`). En `LISTA0112.xlsx` aparece representada mediante filas separadoras. | Criterio de normalización pendiente ([DEC-010](../01-business/decisions-and-open-issues.md#dec-010---normalización-de-categorías-y-presentaciones-en-listas-de-precios)). |
| **Lista de precios** | Archivo Excel emitido periódicamente por el negocio con códigos, denominaciones, presentaciones y precios con y sin IVA para actualizar el catálogo. | Estructura real analizada en `LISTA0112.xlsx` ([DEC-008](../01-business/decisions-and-open-issues.md#dec-008---identificación-y-emparejamiento-de-productos-ante-códigos-duplicados-en-excel)). |
| **Precio de catálogo** | Precio vigente de referencia asignado actualmente a un producto dentro del catálogo del sistema. | Criterio s/IVA vs. c/IVA pendiente ([DEC-011](../01-business/decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones)). |
| **Precio histórico** | Registro temporal de precios anteriores de un producto, conservado para consulta, trazabilidad y eventual determinación de precios congelados. | Ver [DEC-017](../01-business/decisions-and-open-issues.md#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte). |
| **Precio aplicado** | Precio efectivo que quedó congelado y guardado dentro de una operación concreta (acopio o entrega), independiente de cambios posteriores en el catálogo. | Criterio de cálculo y descuentos pendiente ([DEC-011](../01-business/decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones), [DEC-018](../01-business/decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)). |
| **Anulación** | Acción controlada que deja sin efecto una operación registrada conservando su existencia, estado, fecha y motivo en el historial. | Alcance por entidad pendiente ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)). |
| **Reversión** | Operación compensatoria registrada en sentido contrario para deshacer el efecto económico de una operación previa sin eliminar su rastro histórico. | Cuándo usar anulación vs. reversión pendiente ([DEC-012](../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)). |
| **Remito de entrega** | Comprobante no fiscal generado en formato PDF que detalla los materiales retirados, la obra, el cliente, el retirador, observaciones y espacios de firma. | Antecedente del relevamiento previo del sistema anterior. |
| **Comprobante PDF** | Documento generado por el sistema en formato PDF (remitos de entrega o resúmenes) listo para imprimir o compartir con el cliente. | Formato y tipos definitivos a detallar en análisis funcional. |

---

## Términos de gestión documental y decisiones

| Término / Sigla | Definición |
| :--- | :--- |
| **`OPEN`** | Estado de una cuestión abierta sobre la que todavía no existe una decisión tomada. |
| **`CLOSED`** | Estado de una decisión ya adoptada por el responsable del proyecto, pendiente de validación formal. |
| **`VALIDATED`** | Estado de una decisión revisada y aprobada expresamente por el responsable del proyecto. |
| **`VIS`** | Documento de visión del proyecto (`VIS-001`). |
| **`RN`** | Regla de negocio identificable y verificable (`RN-XXX`). |
| **`CUR`** | Caso de uso resumen que describe un proceso de negocio completo a alto nivel (`CUR-XXX`). |
| **`CRE`** | Caso de uso resumen estructurado que descompone un proceso en actividades y casos de uso usuario (`CRE-XXX`). |
| **`CUU`** | Caso de uso usuario que detalla la interacción entre un actor y el sistema (`CUU-XXX`). |
| **`RF`** | Requerimiento funcional redactado como verbo en infinitivo + objeto + complemento (`RF-XXX`). |
| **`RNF`** | Requerimiento no funcional verificable (`RNF-XXX`). |
| **`ADR`** | Registro de decisión arquitectónica (`ADR-XXX`). |
| **`DEC`** | Registro de decisión o cuestión del proyecto (`DEC-XXX`). |
| **`TC`** | Caso de prueba verificable (`TC-XXX`). |
| **Fuente de verdad única** | Principio según el cual cada dato o cálculo relevante tiene un único origen autoritativo para evitar discrepancias entre módulos. |
