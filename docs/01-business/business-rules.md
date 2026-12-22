# Reglas de Negocio - Pedemonte Materiales

Catálogo de reglas de negocio (`RN-XXX`). Las 24 reglas de negocio (`RN-001` a `RN-024`) fueron validadas expresamente por el responsable del proyecto y se encuentran en estado `VALIDATED`.

## Índice resumen

| ID | Nombre | Estado | Origen principal |
| :--- | :--- | :---: | :--- |
| [RN-001](#rn-001---preservación-del-precio-aplicado-en-operaciones-históricas) | Preservación del precio aplicado en operaciones históricas | `VALIDATED` | Lineamiento del proyecto |
| [RN-002](#rn-002---única-fuente-de-verdad-y-atomicidad-en-operaciones-económicas) | Única fuente de verdad y atomicidad en operaciones económicas | `VALIDATED` | Lineamiento del proyecto (`DEC-002`) |
| [RN-003](#rn-003---trazabilidad-de-correcciones-anulaciones-y-reversiones) | Trazabilidad de correcciones, anulaciones y reversiones | `VALIDATED` | Relevamiento + `DEC-003`, `DEC-015` |
| [RN-004](#rn-004---conservación-de-productos-ausentes-en-importación-excel) | Conservación de productos ausentes en importación Excel | `VALIDATED` | Lineamiento del proyecto |
| [RN-005](#rn-005---resguardo-local-automático-y-validación-previa-a-la-restauración) | Resguardo local automático diario y validación previa a la restauración | `VALIDATED` | Relevamiento + lineamiento operativo |
| [RN-006](#rn-006---cálculo-de-saldos-separados-de-acopios-y-entregas-directas) | Cálculo de saldos separados de acopios y entregas directas | `VALIDATED` | Relevamiento (`DEC-012`, `DEC-016`) |
| [RN-007](#rn-007---modalidad-mixta-de-acopio-y-congelamiento-de-precio) | Modalidad mixta de acopio y congelamiento de precio | `VALIDATED` | Relevamiento (`DEC-012`) |
| [RN-008](#rn-008---consumo-fifo-por-tramos-de-aporte-en-dinero-a-cuenta) | Consumo FIFO por tramos de aporte en dinero a cuenta | `VALIDATED` | Relevamiento (`DEC-017`) |
| [RN-009](#rn-009---entregas-directas-sin-acopio-previo-en-cuenta-separada) | Entregas directas sin acopio previo en cuenta separada | `VALIDATED` | Relevamiento (`DEC-016`) |
| [RN-010](#rn-010---retiros-que-exceden-la-cantidad-acopiada) | Retiros que exceden la cantidad acopiada | `VALIDATED` | Relevamiento (`DEC-016`) |
| [RN-011](#rn-011---baja-condicional-y-reactivación-de-clientes) | Baja condicional y reactivación de clientes | `VALIDATED` | Responsable (`DEC-012`) |
| [RN-012](#rn-012---unicidad-de-dni-o-cuit-del-cliente) | Unicidad de DNI o CUIT del cliente | `VALIDATED` | Relevamiento (`DEC-012`) |
| [RN-013](#rn-013---acopio-por-monto-superior-al-saldo-disponible) | Acopio por monto superior al saldo disponible | `VALIDATED` | Relevamiento (`DEC-012`) |
| [RN-014](#rn-014---actualización-opcional-del-catálogo-desde-acopio) | Actualización opcional del catálogo desde acopio | `VALIDATED` | Relevamiento (`DEC-019`) |
| [RN-015](#rn-015---manejo-explícito-de-precios-con-y-sin-iva-en-lista-única) | Manejo explícito de precios con y sin IVA en lista única | `VALIDATED` | Relevamiento + responsable (`DEC-011`) |
| [RN-016](#rn-016---identificación-de-productos-y-resolución-manual-de-duplicados-en-excel) | Identificación de productos y resolución manual de duplicados en Excel | `VALIDATED` | Relevamiento + responsable (`DEC-008`) |
| [RN-017](#rn-017---importación-completa-de-conceptos-y-precio-manual-en-ítems-comodín) | Importación completa de conceptos y precio manual en ítems comodín | `VALIDATED` | Relevamiento (`DEC-009`, `DEC-010`) |
| [RN-018](#rn-018---datos-obligatorios-de-clientes-obras-pagos-y-retiradores) | Datos obligatorios de clientes, obras, pagos y retiradores | `VALIDATED` | Relevamiento (`DEC-012`, `DEC-019`) |
| [RN-019](#rn-019---descuentos-por-porcentaje-y-precios-especiales-acordados) | Descuentos por porcentaje y precios especiales acordados | `VALIDATED` | Relevamiento (`DEC-018`) |
| [RN-020](#rn-020---cambios-y-devoluciones-valorizados-al-precio-del-acopio) | Cambios y devoluciones valorizados al precio del acopio | `VALIDATED` | Relevamiento (`DEC-018`) |
| [RN-021](#rn-021---ajustes-manuales-con-motivo-obligatorio) | Ajustes manuales con motivo obligatorio | `VALIDATED` | Relevamiento (`DEC-018`) |
| [RN-022](#rn-022---corrección-de-errores-mediante-edición-o-anulación-trazable) | Corrección de errores mediante edición o anulación trazable | `VALIDATED` | Relevamiento (`DEC-012`) |
| [RN-023](#rn-023---comprobantes-pdf-mensajes-whatsapp-y-exportación-excel) | Comprobantes PDF, mensajes WhatsApp y exportación Excel | `VALIDATED` | Relevamiento + ejemplos (`DEC-012`, `DEC-018`) |
| [RN-024](#rn-024---configuración-editable-del-negocio-y-carpeta-de-backups) | Configuración editable del negocio y carpeta de backups | `VALIDATED` | Responsable (`DEC-014`) |

---

## Detalle de reglas de negocio

### RN-001 - Preservación del precio aplicado en operaciones históricas

- **Descripción:** El precio efectivamente aplicado en un acopio o entrega (incluyendo descuentos o precio especial acordado) debe quedar guardado en la propia operación. Modificar el precio de catálogo o importar una nueva lista nunca altera operaciones ya registradas.
- **Origen:** Requerimiento del proyecto y relevamiento comercial.
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-009`, `CUU-020`, `CUU-022`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-002 - Única fuente de verdad y atomicidad en operaciones económicas

- **Descripción:** Toda operación económica compuesta (acopio con pago y/o actualización de catálogo, entrega con descuento de acopio y eventual excedente, cambio/devolución, edición o anulación) debe ejecutarse de manera atómica: se completa íntegramente o se revierte sin dejar estados parciales. Los saldos derivan siempre de una única fuente de verdad.
- **Origen:** Principios del proyecto y [DEC-002](./decisions-and-open-issues.md#dec-002---servicio-central-y-base-de-datos-centralizada).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007` a `CUU-010`, `CUU-015` a `CUU-017`, `CUU-022`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-003 - Trazabilidad de correcciones, anulaciones y reversiones

- **Descripción:** Toda operación, modificación, anulación, reversión o ajuste manual registra automáticamente **fecha, hora y computadora** desde la que se realizó, junto con el **motivo obligatorio** cuando se trata de una corrección, anulación o ajuste, conservando el rastro histórico sin exigir contraseñas ni roles complejos.
- **Origen:** Relevamiento comercial y [DEC-003](./decisions-and-open-issues.md#dec-003---modelo-de-uso-interno-sin-roles-complejos-con-trazabilidad), [DEC-015](./decisions-and-open-issues.md#dec-015---identificación-de-operador-frente-a-trazabilidad-y-uso-interno).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-015`, `CUU-016`, `CUU-017`, `CUU-018`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-004 - Conservación de productos ausentes en importación Excel

- **Descripción:** Cuando un producto existente en el catálogo no aparezca en una nueva lista de precios importada, el sistema no debe eliminarlo automáticamente; debe informarlo en la vista previa para revisión del operador.
- **Origen:** Lineamiento explícito de importación del proyecto.
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-022`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-005 - Resguardo local automático y validación previa a la restauración

- **Descripción:** El sistema debe generar backups locales automáticos con frecuencia **diaria** (más backup previo a cada actualización) y verificar la integridad del archivo de respaldo (`SHA-256` y validación estructural) antes de restaurar o sobrescribir los datos vigentes.
- **Origen:** Lineamiento operativo y relevamiento comercial (frecuencia diaria).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-023`, `CUU-024`, `CUU-025`, `CUU-026`.
- **Observaciones:** Detallado en [backups-and-recovery.md](../09-operations/backups-and-recovery.md). Validada expresamente por el responsable del proyecto.

### RN-006 - Cálculo de saldos separados de acopios y entregas directas

- **Descripción:** Cada obra mantiene de forma clara y coherente: (a) el **saldo de acopios** (aportes/pagos imputados a acopios menos el valor total de acopios comprometidos y consumos de dinero a cuenta, más/menos ajustes y devoluciones), donde saldo >= 0 es saldo a favor y saldo < 0 es deuda de acopio; y (b) el **saldo de entregas directas / deuda** separado del saldo de acopios. Un cliente puede tener múltiples obras y varios acopios en cada obra; el saldo consolidado del cliente suma sus obras.
- **Origen:** Relevamiento comercial y precisiones del responsable ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas), [DEC-016](./decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-008`, `CUU-009`, `CUU-010`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-007 - Modalidad mixta de acopio y congelamiento de precio

- **Descripción:** El sistema soporta dos modalidades de acopio sobre una misma obra: (1) acopio de materiales y cantidades concretas congelando su precio unitario al momento de la operación (pudiendo existir múltiples acopios del mismo producto a distintos precios), y (2) aportes de dinero libre a cuenta para aplicar posteriormente.
- **Origen:** Relevamiento comercial ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-008`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-008 - Consumo FIFO por tramos de aporte en dinero a cuenta

- **Descripción:** Cuando un cliente realiza múltiples aportes de dinero a cuenta en distintas fechas (por ejemplo `\$100.000` en Fecha 1 y `\$50.000` en Fecha 2) y posteriormente consume ese saldo para retirar o acopiar un material cuyo precio cambió, el descuento se calcula **por orden cronológico de aporte (FIFO por tramos)**: se consume primero el saldo remanente del aporte más antiguo utilizando el precio histórico vigente en la fecha de ese aporte (`PriceHistory`), y el remanente no cubierto se descuenta del siguiente aporte al precio vigente en la fecha de ese segundo aporte.
- **Origen:** Relevamiento comercial ([DEC-017](./decisions-and-open-issues.md#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-008`, `CUU-009`.
- **Observaciones:** Si un producto no tenía historial de precio registrado en la fecha del aporte, se toma el precio más antiguo disponible o el precio vigente según se especifique en la implementación de cálculos. Validada expresamente por el responsable del proyecto.

### RN-009 - Entregas directas sin acopio previo en cuenta separada

- **Descripción:** Cuando un cliente retira un material que no cuenta con un acopio previo, la operación se registra explícitamente como **entrega directa** en una cuenta/saldo separado del saldo de acopios, sin crear acopios ficticios de cantidad `0`.
- **Origen:** Relevamiento comercial ([DEC-016](./decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-009`, `CUU-010`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-010 - Retiros que exceden la cantidad acopiada

- **Descripción:** Si el operador intenta retirar una cantidad mayor a la disponible en un acopio existente, el sistema muestra una advertencia clara y permite continuar: descuenta hasta completar la cantidad disponible del acopio (con vínculo explícito al lote consumido) y registra el **excedente** como deuda / entrega directa en la cuenta separada.
- **Origen:** Relevamiento comercial ([DEC-016](./decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-009`, `CUU-010`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-011 - Baja condicional y reactivación de clientes

- **Descripción:** Si un cliente no tiene obras ni movimientos relacionados, se permite su **eliminación física**. Si posee obras o historial registrado, se aplica **baja lógica** (`activo = false`) preservando toda su historia, y el sistema debe ofrecer una vista o filtro para **volver a darlo de alta (reactivarlo)** cuando sea necesario.
- **Origen:** Definición del responsable del proyecto ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-006`, `CUU-003`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-012 - Unicidad de DNI o CUIT del cliente

- **Descripción:** El DNI o CUIT es obligatorio al dar de alta un cliente y debe ser único en el sistema (no pueden existir dos clientes con el mismo DNI/CUIT).
- **Origen:** Relevamiento comercial ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-001`, `CUU-002`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-013 - Acopio por monto superior al saldo disponible

- **Descripción:** Se permite registrar un acopio cuyo valor supera el saldo disponible (más el pago ingresado en el mismo acto); el sistema muestra una advertencia y deja el saldo de acopios en negativo (deuda).
- **Origen:** Relevamiento comercial ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-014 - Actualización opcional del catálogo desde acopio

- **Descripción:** Cuando durante la carga de un acopio el operador modifica el precio unitario de un producto respecto del catálogo vigente, el sistema pregunta explícitamente si desea actualizar también el precio general del catálogo y registrar la entrada correspondiente en `PriceHistory` dentro de la misma transacción atómica.
- **Origen:** Relevamiento comercial ([DEC-019](./decisions-and-open-issues.md#dec-019---gestión-de-retiradores-y-propagación-de-precios-desde-acopio)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-020`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-015 - Manejo explícito de precios con y sin IVA en lista única

- **Descripción:** El catálogo y las operaciones manejan y permiten visualizar **ambos precios (`Precio s/IVA` y `Precio c/IVA`)** almacenados en representación decimal exacta bajo una única lista de precios vigente en la versión inicial.
- **Origen:** Relevamiento comercial y definición del responsable ([DEC-011](./decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-007`, `CUU-009`, `CUU-013`, `CUU-019` a `CUU-022`.
- **Observaciones:** Si en el futuro se incorporan múltiples listas de precios, se planificará como evolución en una versión posterior (`MINOR`). Validada expresamente por el responsable del proyecto.

### RN-016 - Identificación de productos y resolución manual de duplicados en Excel

- **Descripción:** Cada producto posee un identificador interno autoincremental (`id`) y un código comercial tratado como texto normalizado (`trim`). Al importar una lista Excel, cualquier código repetido en la planilla o conflicto de emparejamiento se señala en la vista previa para resolución manual caso por caso, impidiendo sobrescrituras silenciosas.
- **Origen:** Relevamiento comercial, análisis de `LISTA0112.xlsx` y definición del responsable ([DEC-008](./decisions-and-open-issues.md#dec-008---identificación-y-emparejamiento-de-productos-ante-códigos-duplicados-en-excel)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-019`, `CUU-020`, `CUU-021`, `CUU-022`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-017 - Importación completa de conceptos y precio manual en ítems comodín

- **Descripción:** La importación Excel incluye todos los conceptos presentes en la planilla (materiales, fletes, envíos, señas, pallets y conceptos especiales), conservando las categorías desde las filas separadoras y las unidades dentro de la denominación del producto. Cuando un ítem posee valor comodín (`\$0,01`), el sistema permite ingresar su precio unitario manualmente al utilizarlo en una operación.
- **Origen:** Relevamiento comercial y análisis de `LISTA0112.xlsx` ([DEC-009](./decisions-and-open-issues.md#dec-009---tratamiento-de-conceptos-no-materiales-e-ítems-comodín-en-el-catálogo), [DEC-010](./decisions-and-open-issues.md#dec-010---normalización-de-categorías-y-presentaciones-en-listas-de-precios)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-007`, `CUU-009`, `CUU-019`, `CUU-022`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-018 - Datos obligatorios de clientes, obras, pagos y retiradores

- **Descripción:**
  - **Cliente:** son obligatorios Nombre / Razón social, DNI o CUIT (único) y Teléfono; Apellido es obligatorio solo para persona física (puede quedar vacío en persona jurídica con Razón social + CUIT); observaciones y apodo son opcionales.
  - **Obra:** son obligatorios Nombre de la obra y Dirección de la obra; observaciones son opcionales.
  - **Pago / Aporte:** se registran monto, fecha, medio de pago (`efectivo`, `transferencia`, `cheque`, `tarjeta`), número de recibo o referencia y observación opcional.
  - **Retirador en entrega:** se ingresan manualmente nombre y DNI de quien retira en cada entrega.
- **Origen:** Relevamiento comercial ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas), [DEC-019](./decisions-and-open-issues.md#dec-019---gestión-de-retiradores-y-propagación-de-precios-desde-acopio)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-001`, `CUU-004`, `CUU-008`, `CUU-009`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-019 - Descuentos por porcentaje y precios especiales acordados

- **Descripción:** Al registrar acopios o entregas el operador puede aplicar un descuento porcentual o ingresar un precio unitario especial acordado con el cliente, quedando registrado tanto el precio de referencia como el descuento/precio efectivamente aplicado.
- **Origen:** Relevamiento comercial ([DEC-018](./decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-007`, `CUU-009`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-020 - Cambios y devoluciones valorizados al precio del acopio

- **Descripción:** Cuando un cliente devuelve un material o cambia un material acopiado por otro, la valorización de la devolución o del canje se toma **al precio del acopio original**, dejando trazabilidad explícita del motivo y de la relación con el acopio afectado.
- **Origen:** Relevamiento comercial ([DEC-018](./decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-015`, `CUU-016`, `CUU-017`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-021 - Ajustes manuales con motivo obligatorio

- **Descripción:** El sistema permite registrar movimientos de tipo **Ajuste manual** para corregir diferencias excepcionales de saldo o cantidades, exigiendo siempre un motivo obligatorio y registrando fecha, hora y computadora.
- **Origen:** Relevamiento comercial ([DEC-018](./decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-015`, `CUU-018`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-022 - Corrección de errores mediante edición o anulación trazable

- **Descripción:** Ante un error de carga en un pago, acopio o entrega ya guardada, el operador puede tanto **editar** la operación (conservando el historial del valor anterior, el nuevo y el motivo) como **anularla** (con motivo obligatorio) para registrar la operación correcta, recalculando consistentemente saldos y cantidades pendientes en una sola transacción.
- **Origen:** Relevamiento comercial ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-015`, `CUU-016`, `CUU-017`, `CUU-018`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-023 - Comprobantes PDF, mensajes WhatsApp y exportación Excel

- **Descripción:**
  - **Comprobantes PDF (4):** (1) Remito de entrega **solo con cantidades, sin precios**, con espacios de firma (`Firma Emisor`, `Aclaración / Sello`, `Firma y Aclaración Receptor`); (2) Resumen de estado de cuenta de una obra; (3) Comprobante de acopio; (4) Comprobante de pago / recibo interno. Todos incluyen encabezado con identidad visual de Pedemonte Materiales (`Silvestre Begnis 1050`, Tel `+54 341 271 5050`, CUIT `30-71655456-9`, Email `pedemontemat@gmail.com`).
  - **WhatsApp:** Mensajes prearmados para resumen de estado de cuenta de obra y comprobante de entrega (facilitando adjuntar el PDF manualmente). Formato base de entrega:

```text
*Comprobante de Entrega - Pedemonte Materiales*

Fecha: *<DD/MM/YYYY>*
Obra: *<Nombre de obra>*
Retiró: *<Nombre retirador>*

*Materiales:*
• <PRODUCTO> x<CANTIDAD>

Gracias por su confianza.
```

  - **Exportación Excel:** Exportación `.xlsx` por cliente incluyendo datos del titular (`CLIENTE`, `DNI/CUIL`), bloque `RESUMEN DE ACOPIO` (`Obra`, `Producto`, `Comprado`, `Entregado`, `Pendiente`, `Precio Fijo`) y bloque `HISTORIAL DE MOVIMIENTOS` (`Fecha`, `Obra`, `Tipo`, `Monto ($)`, `Detalles`, `Observaciones`).
- **Origen:** Relevamiento comercial y ejemplos reales provistos por el responsable ([DEC-012](./decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas), [DEC-014](./decisions-and-open-issues.md#dec-014---identidad-visual-definitiva), [DEC-018](./decisions-and-open-issues.md#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel)).
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUR-001`, `CRE-001`, `CUU-013`, `CUU-014`, `CUU-010`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

### RN-024 - Configuración editable del negocio y carpeta de backups

- **Descripción:** Desde la sección de **Configuración** de la aplicación, el operador puede: (a) editar los datos comerciales del negocio que se imprimen en encabezados y pies de los documentos PDF (nombre/razón social, dirección, teléfono, CUIT y email); y (b) seleccionar la carpeta destino donde se almacenan los backups locales automáticos y manuales en la PC Principal.
- **Origen:** Definición del responsable del proyecto a partir del funcionamiento valorado del sistema anterior.
- **Estado:** `VALIDATED`
- **Casos de uso relacionados:** `CUU-013`, `CUU-023`, `CUU-024`, `CUU-027`.
- **Observaciones:** Validada expresamente por el responsable del proyecto.

---

## Documentos relacionados

- [Procesos del negocio e inventario](./business-processes.md)
- [Decisiones y cuestiones abiertas](./decisions-and-open-issues.md)
- [Catálogo de casos de uso](../02-use-cases/README.md)
