# Procesos del Negocio e Inventario de Funcionalidades

Mapa de los procesos principales de **Pedemonte Materiales** e inventario funcional inicial organizado por las áreas del alcance ([DEC-004](./decisions-and-open-issues.md#dec-004---áreas-funcionales-del-alcance-inicial)).

## Índice

- [Mapa de procesos principales](#mapa-de-procesos-principales)
- [Detalle de procesos](#detalle-de-procesos)
- [Inventario de funcionalidades por área](#inventario-de-funcionalidades-por-área)
- [Documentos relacionados](#documentos-relacionados)

---

## Mapa de procesos principales

```mermaid
flowchart LR
    P06["P-06 Catálogo e importación de precios"] --> P02["P-02 Acopios y pagos"]
    P01["P-01 Clientes y obras"] --> P02
    P02 --> P03["P-03 Entregas y retiros"]
    P02 --> P04["P-04 Saldos e historial"]
    P03 --> P04
    P02 --> P05["P-05 Correcciones y anulaciones"]
    P03 --> P05
    P05 --> P04
    P03 --> P07["P-07 Comprobantes PDF y WhatsApp"]
    P04 --> P07
    P08["P-08 Backups y recuperación"] -. protege .-> P04
```

---

## Detalle de procesos

Siguiendo [DEC-020](./decisions-and-open-issues.md#dec-020---estructura-de-casos-de-uso-con-único-cur-y-único-cre), los procesos del flujo principal se integran en `CUR-001` / `CRE-001` y los procesos de soporte se organizan mediante casos de uso usuario (`CUU`) independientes o relacionados entre sí.

| ID | Proceso | Objetivo | Participantes | Casos de uso asociados |
| :--- | :--- | :--- | :--- | :--- |
| `P-01` | Gestión de clientes y obras | Mantener actualizados los titulares y las obras donde se agrupan acopios, pagos y entregas. | Operador | `CUR-001` / `CRE-001` (`CUU-001`, `CUU-003`, `CUU-004`) y soporte (`CUU-002`, `CUU-005`, `CUU-006`) |
| `P-02` | Gestión de acopios y pagos | Registrar acuerdos de acopio y aportes de dinero con integridad transaccional y precios congelados. | Operador, Cliente | `CUR-001` / `CRE-001` (`CUU-007`, `CUU-008`) |
| `P-03` | Gestión de entregas y retiros | Registrar la salida física de materiales contra acopios (o entregas directas según se defina) identificando al retirador. | Operador, Cliente / Retirador | `CUR-001` / `CRE-001` (`CUU-009`) |
| `P-04` | Consulta de saldos, movimientos e historial | Conocer de forma consistente y ágil la situación económica y física de cada obra, cliente y del corralón. | Operador | `CUR-001` / `CRE-001` (`CUU-010`) y soporte (`CUU-011`, `CUU-012`) |
| `P-05` | Corrección, anulación y reversión de operaciones | Corregir errores de carga preservando el rastro histórico, el motivo y la consistencia de saldos y cantidades. | Operador | `CUR-001` / `CRE-001` (`CUU-015`, `CUU-016`, `CUU-017`) y soporte (`CUU-018`) |
| `P-06` | Administración del catálogo e importación de precios | Mantener productos, categorías, historial de precios e importar listas Excel con vista previa y resolución de conflictos. | Operador | `CUU` independientes (`CUU-019` a `CUU-022`) |
| `P-07` | Generación de comprobantes PDF y comunicación por WhatsApp | Emitir documentación comercial en PDF y preparar mensajes para enviar al cliente por WhatsApp (con adjunto manual). | Operador, Cliente | `CUR-001` / `CRE-001` (`CUU-013`, `CUU-014`) |
| `P-08` | Resguardo, recuperación y mantenimiento operativo | Generar backups locales automáticos, validar su integridad, restaurar ante fallos y mantener el sistema actualizado en las 3 PCs. | Operador / Responsable | `CUU` independientes (`CUU-023` a `CUU-026`) |

---

## Inventario de funcionalidades por área

Estados: `CLOSED` indica capacidad confirmada en el alcance (pendiente de validación formal); `OPEN` indica que faltan reglas de negocio o confirmación de alcance específico antes de especificarla en detalle.

| Área | Capacidad funcional | Estado | Casos de uso | Cuestiones asociadas |
| :--- | :--- | :---: | :--- | :--- |
| **Clientes** | Registrar, consultar, actualizar y buscar clientes. | `CLOSED` | `CUU-001`, `CUU-002`, `CUU-003` | `DEC-012` (unicidad DNI y validaciones) |
| **Clientes** | Dar de baja o desactivar clientes preservando historial. | `OPEN` | `CUU-006` | `DEC-012` (`RN-011`) |
| **Obras** | Registrar, consultar, actualizar y administrar estado de obras asociadas a un cliente. | `CLOSED` | `CUU-004`, `CUU-005`, `CUU-010` | `DEC-012` |
| **Acopios** | Registrar acopios de materiales para una obra preservando precio unitario aplicado (con opción de pago asociado atómico). | `CLOSED` | `CRE-001`, `CUU-007` | `DEC-011`, `DEC-012`, `DEC-019` |
| **Acopios** | Consultar acopios y estado de cumplimiento (cantidad acopiada, entregada y pendiente). | `CLOSED` | `CRE-001`, `CUU-010` | `DEC-012` |
| **Pagos y aportes** | Registrar y consultar ingresos de dinero a cuenta de una obra o acopio. | `CLOSED` | `CRE-001`, `CUU-008` | `DEC-012` (medios de pago, recibo) |
| **Entregas y retiros** | Registrar entregas contra acopios existentes con vínculo explícito al lote consumido y datos de retirador. | `CLOSED` | `CRE-001`, `CUU-009` | `DEC-016`, `DEC-019` |
| **Entregas y retiros** | Registrar entregas directas sin acopio previo y aplicar eventual precio histórico congelado. | `OPEN` | `CRE-001`, `CUU-009` | `DEC-016`, `DEC-017` |
| **Productos y precios** | Dar de alta, consultar, editar, buscar y activar/desactivar productos y categorías. | `CLOSED` | `CUU-019`, `CUU-020`, `CUU-021` | `DEC-008`, `DEC-009`, `DEC-010`, `DEC-011` |
| **Historial de precios** | Registrar y consultar la evolución histórica de precios por producto. | `CLOSED` | `CUU-021`, `CUU-022` | `DEC-011`, `DEC-017` |
| **Saldos y movimientos** | Calcular saldos por obra, cliente y consolidado desde una única fuente de verdad. | `CLOSED` | `CRE-001`, `CUU-010` | `DEC-012`, `DEC-016` |
| **Saldos y movimientos** | Consultar historial global y de entregas con filtros, búsqueda y paginación ejecutados en base de datos. | `CLOSED` | `CUU-011`, `CUU-012` | `DEC-018` |
| **Modificaciones, anulaciones y correcciones** | Editar, anular o revertir operaciones registradas dejando historial y motivo. | `CLOSED` | `CRE-001`, `CUU-015` a `CUU-018` | `DEC-012`, `DEC-015`, `DEC-016` |
| **Descuentos, devoluciones, ajustes, reportes y exportación Excel** | Evaluar e incorporar descuentos/bonificaciones, cambios/devoluciones, ajustes manuales, gráficos estadísticos y exportación `.xlsx`. | `OPEN` | Por definir | `DEC-018` |
| **Importación de listas de precios** | Seleccionar archivo Excel, validar estructura, previsualizar nuevos/modificados/ausentes/duplicados/errores y confirmar cambios. | `CLOSED` | `CUU-022` | `DEC-008`, `DEC-009`, `DEC-010`, `DEC-011` |
| **Generación de documentos PDF** | Generar remitos de entrega y resúmenes de cuenta en PDF listos para imprimir o compartir. | `CLOSED` | `CRE-001`, `CUU-013` | `DEC-011`, `DEC-014` |
| **WhatsApp** | Abrir WhatsApp con mensaje prearmado para el cliente facilitando el adjunto manual del PDF. | `CLOSED` | `CRE-001`, `CUU-014` | `DEC-012` (`RN-018`) |
| **Backups y recuperación** | Generar backups locales automáticos diarios, elegir carpeta destino, verificar integridad y restaurar de forma segura. | `CLOSED` | `CUU-023` a `CUU-026` | `DEC-013` |
| **Configuración del negocio** | Editar datos comerciales impresos en documentos PDF (razón social, dirección, teléfono, CUIT, email). | `CLOSED` | `CUU-027` | `DEC-014` |
| **Operación y mantenimiento** | Operar desde 3 PCs Windows en red local con instalación y actualización simples. | `CLOSED` | Transversal | `DEC-001`, `DEC-002`, `DEC-013`, `DEC-023` |

---

## Documentos relacionados

- [Reglas de negocio](./business-rules.md)
- [Decisiones y cuestiones abiertas](./decisions-and-open-issues.md)
- [Catálogo de casos de uso](../02-use-cases/README.md)
- [Alcance del proyecto](../00-project/scope.md)
