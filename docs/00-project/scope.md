# Alcance del Proyecto - Pedemonte Materiales

## Índice

- [Propósito del sistema](#propósito-del-sistema)
- [Áreas funcionales cubiertas](#áreas-funcionales-cubiertas)
- [Procesos del negocio cubiertos](#procesos-del-negocio-cubiertos)
- [Características técnicas y operativas](#características-técnicas-y-operativas)
- [Implicancias observadas en la lista de precios](#implicancias-observadas-en-la-lista-de-precios)
- [Identidad visual y datos comerciales](#identidad-visual-y-datos-comerciales)
- [Documentos relacionados](#documentos-relacionados)

---

## Propósito del sistema

Se construirá una aplicación de escritorio para la gestión de acopios y operaciones asociadas de **Pedemonte Materiales**. El sistema centralizará la información de clientes, obras, acopios, pagos, entregas, productos y precios en una única base de datos accesible desde las tres computadoras Windows del establecimiento.

Resolverá las necesidades de organización, cálculo confiable de saldos (separando acopios de entregas directas y aplicando consumo FIFO por tramos en aportes a cuenta), trazabilidad de correcciones y devoluciones, importación validada de listas de precios, generación de comprobantes PDF, exportación Excel por cliente, mensajes para WhatsApp y backups diarios automáticos.

---

## Áreas funcionales cubiertas

El alcance inicial comprende las áreas funcionales confirmadas en [DEC-004](../01-business/decisions-and-open-issues.md#dec-004---áreas-funcionales-del-alcance-inicial) y detalladas en [business-rules.md](../01-business/business-rules.md):

| # | Área funcional | Descripción general |
| :---: | :--- | :--- |
| 1 | **Clientes** | Alta (Nombre/Razón social, Apellido, DNI/CUIT único, Teléfono; apodo y observaciones opcionales), consulta, edición, baja física sin relaciones y baja lógica con opción de reactivación cuando tiene historial. Un cliente puede tener múltiples obras. |
| 2 | **Obras** | Gestión completa de obras asociadas a clientes (Nombre y Dirección obligatorios, observaciones opcionales) y seguimiento independiente por obra. Una obra admite múltiples acopios. |
| 3 | **Acopios** | Modalidad mixta (materiales concretos con precio congelado y dinero libre a cuenta), soporte de descuentos por porcentaje y precio especial acordado, advertencia si supera saldo disponible (saldo negativo permitido) y confirmación opcional para actualizar el catálogo al cambiar un precio. |
| 4 | **Pagos y aportes** | Registro de monto, fecha, medio de pago (efectivo, transferencia, cheque, tarjeta), número de recibo o referencia y observación, con consumo FIFO por tramos de aporte en dinero a cuenta. |
| 5 | **Entregas y retiros** | Registro de entregas contra acopios (con vínculo explícito al lote consumido), retiros excedidos con advertencia registrados como deuda/entrega directa en cuenta separada, carga manual de nombre y DNI del retirador. |
| 6 | **Productos y precios** | Catálogo con ID interno autoincremental, código comercial normalizado, índices optimizados de búsqueda, lista única en v1, manejo explícito de `Precio s/IVA` y `Precio c/IVA` en decimal exacto e ingreso manual de precio en ítems comodín (`\$0,01`). |
| 7 | **Historial de precios** | Conservación de la evolución histórica de precios por producto y preservación del precio aplicado en cada operación. |
| 8 | **Saldos y movimientos** | Cálculo consistente y separado de **saldo de acopios** y **saldo de entregas directas / deuda** desde una única fuente de verdad, con filtros y paginación en base de datos. |
| 9 | **Correcciones, devoluciones y ajustes** | Edición con historial y motivo, anulación con motivo obligatorio, cambios/devoluciones valorizados al precio del acopio original y ajustes manuales con motivo obligatorio. |
| 10 | **Importación de listas de precios** | Lectura, validación, vista previa de nuevos/modificados/ausentes/duplicados/errores y resolución manual caso por caso de códigos repetidos desde archivos Excel, importando todos los conceptos. |
| 11 | **Generación de documentos PDF** | Emisión de 4 documentos: (1) Remito de entrega solo con cantidades, sin precios; (2) Resumen de estado de cuenta de obra; (3) Comprobante de acopio; (4) Comprobante de pago / recibo interno. |
| 12 | **WhatsApp** | Apertura de WhatsApp con mensajes prearmados para resumen de estado de cuenta de obra y comprobante de entrega, facilitando el adjunto manual del PDF. |
| 13 | **Exportación Excel** | Exportación `.xlsx` del historial del cliente con datos del titular, resumen de acopio por obra/producto e historial de movimientos. |
| 14 | **Backups y recuperación** | Respaldo local automático diario (y previo a actualizaciones), selección editable de carpeta destino, verificación de integridad (`SHA-256` y validación estructural) y restauración segura. |
| 15 | **Configuración del negocio** | Edición desde la aplicación de los datos comerciales del corralón utilizados en encabezados y pies de los documentos PDF. |

---

## Procesos del negocio cubiertos

1. **Gestión de clientes y obras:** Alta, consulta, actualización, reactivación y seguimiento de múltiples obras por cliente.
2. **Gestión de acopios y aportes:** Acopios de materiales concretos, depósitos de dinero a cuenta y consumo FIFO por tramos de aporte.
3. **Gestión de entregas y retiros:** Salidas contra acopio, entregas directas en cuenta separada y registro de retirador.
4. **Consulta de saldos, movimientos e historial:** Seguimiento consolidado por obra y por cliente, y exportación a Excel.
5. **Corrección, devolución y ajuste:** Edición, anulación, cambios/devoluciones al precio de acopio y ajustes manuales con trazabilidad.
6. **Actualización del catálogo e importación de precios:** Mantenimiento del catálogo e importación revisada desde Excel con resolución manual de duplicados.
7. **Comunicación y documentación al cliente:** Generación de los 4 PDFs y mensajes preparados para WhatsApp.
8. **Resguardo operativo y mantenimiento:** Backups diarios automáticos, restauración verificada y actualizaciones sencillas en red local.

---

## Características técnicas y operativas

- **Despliegue en red local:** Operación conjunta en tres computadoras Windows dentro del establecimiento ([DEC-001](../01-business/decisions-and-open-issues.md#dec-001---operación-en-red-local-con-tres-equipos-windows)).
- **Servicio central y base de datos única:** Un único proceso gestiona la base de datos centralizada (propuesta de Cargo Workspace `pedemonte-server` + app cliente Tauri en [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md)).
- **Operación local autónoma:** Funcionamiento diario sin depender de conexión a Internet.
- **Concurrencia y atomicidad:** Transacciones atómicas para toda operación compuesta.
- **Consultas optimizadas:** Índices adecuados y filtros/paginación ejecutados en base de datos.
- **Trazabilidad operativa:** Registro automático de fecha, hora y computadora desde la que se ejecutó cada operación, más motivo obligatorio en correcciones, anulaciones y ajustes ([DEC-015](../01-business/decisions-and-open-issues.md#dec-015---identificación-de-operador-frente-a-trazabilidad-y-uso-interno)).
- **Instalación y actualización sencillas:** Procedimientos guiados y auto-actualización sin desinstalar manualmente.
- **Resguardo de datos:** Backups locales automáticos diarios con validación de integridad y exportación a unidad externa.

---

## Implicancias observadas en la lista de precios

El análisis de `LISTA0112.xlsx` (emisión `02/12/2025`, hoja `Hoja1`, 2.174 filas de productos/conceptos y 97 filas separadoras de categoría) se refleja directamente en [DEC-008](../01-business/decisions-and-open-issues.md#dec-008---identificación-y-emparejamiento-de-productos-ante-códigos-duplicados-en-excel) a [DEC-011](../01-business/decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones):

- 16 códigos repetidos (34 filas) tratados con ID autoincremental y resolución manual en vista previa.
- 2.050 códigos numéricos y 124 alfanuméricos tratados como texto normalizado (`trim`).
- 97 filas separadoras de categoría y unidades/presentaciones dentro de la denominación del producto.
- Columnas `Precio s/IVA` y `Precio c/IVA` almacenadas en decimal exacto bajo lista única en v1 (eliminando artefactos de punto flotante observados en 317 filas).
- Importación completa de todos los conceptos, con edición manual de precio al operar ítems comodín (`\$0,01`).

---

## Identidad visual y datos comerciales

Definido en [DEC-014](../01-business/decisions-and-open-issues.md#dec-014---identidad-visual-definitiva):

- **Tema:** Solo modo claro, conservando el estilo visual del diseño anterior con rojo de marca `#c5171a` y escala de grises neutros.
- **Logotipo:** Logotipo completo e isologo vectorizados en formato SVG optimizado (variantes rojo y blanco para encabezados y PDFs).
- **Datos de encabezado de comprobantes PDF:**
  - Dirección: `Silvestre Begnis 1050` (Granadero Baigorria, Santa Fe)
  - Teléfono: `+54 341 271 5050`
  - CUIT: `30-71655456-9`
  - Email: `pedemontemat@gmail.com`

---

## Documentos relacionados

- [Visión del proyecto](./vision.md)
- [Principios del proyecto](./project-principles.md)
- [Glosario](./glossary.md)
- [Reglas de negocio](../01-business/business-rules.md)
- [Decisiones y cuestiones abiertas](../01-business/decisions-and-open-issues.md)
