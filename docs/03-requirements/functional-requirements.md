# Requerimientos Funcionales (`RF`)

Especificación de requerimientos funcionales de **Pedemonte Materiales**, redactados con la estructura obligatoria **Verbo en infinitivo + objeto + complemento** y trazados hacia reglas de negocio (`RN-XXX`) y casos de uso (`CUU-XXX`).

> **Nota sobre estados:** Todos los requerimientos se encuentran en estado `CLOSED` (derivados de decisiones adoptadas, pendientes de validación formal).

## Índice resumen

| ID | Requerimiento | Prioridad | `RN` | `CUU` |
| :--- | :--- | :---: | :--- | :--- |
| `RF-001` | Registrar clientes con datos obligatorios y documento único | Alta | `RN-012`, `RN-018` | `CUU-001` |
| `RF-002` | Consultar clientes mediante búsqueda filtrada | Alta | `RN-011` | `CUU-003` |
| `RF-003` | Actualizar datos de clientes existentes | Alta | `RN-012`, `RN-018` | `CUU-002` |
| `RF-004` | Dar de baja o reactivar clientes según su historial | Alta | `RN-011` | `CUU-006` |
| `RF-005` | Registrar obras asociadas a un cliente | Alta | `RN-018` | `CUU-004` |
| `RF-006` | Actualizar datos y estado de obras existentes | Alta | `RN-018` | `CUU-005` |
| `RF-007` | Registrar acopios de materiales con precio congelado | Alta | `RN-001`, `RN-002`, `RN-007`, `RN-013`, `RN-014`, `RN-019` | `CUU-007` |
| `RF-008` | Registrar pagos y aportes de dinero a cuenta | Alta | `RN-002`, `RN-007`, `RN-018` | `CUU-008` |
| `RF-009` | Consumir aportes de dinero en orden cronológico FIFO por tramos | Alta | `RN-002`, `RN-008` | `CUU-007`, `CUU-009` |
| `RF-010` | Registrar entregas de materiales contra acopios existentes | Alta | `RN-001`, `RN-002`, `RN-010`, `RN-018`, `RN-019` | `CUU-009` |
| `RF-011` | Registrar entregas directas y excedentes en cuenta separada | Alta | `RN-002`, `RN-006`, `RN-009`, `RN-010` | `CUU-009` |
| `RF-012` | Consultar detalle de obra con saldos separados y acopios | Alta | `RN-006`, `RN-009`, `RN-010` | `CUU-010` |
| `RF-013` | Consultar historial global de movimientos con filtros y paginación | Media | `RN-002`, `RN-006` | `CUU-011` |
| `RF-014` | Consultar historial de entregas con filtros y paginación | Alta | `RN-002`, `RN-009` | `CUU-012` |
| `RF-015` | Modificar operaciones registradas conservando historial y motivo | Alta | `RN-002`, `RN-003`, `RN-022` | `CUU-015` |
| `RF-016` | Anular o revertir operaciones registradas con motivo obligatorio | Alta | `RN-002`, `RN-003`, `RN-022` | `CUU-016`, `CUU-017` |
| `RF-017` | Registrar cambios y devoluciones valorizados al precio del acopio | Alta | `RN-002`, `RN-003`, `RN-020` | `CUU-015`, `CUU-017` |
| `RF-018` | Registrar ajustes manuales de saldo o cantidades con motivo | Alta | `RN-002`, `RN-003`, `RN-021` | `CUU-015` |
| `RF-019` | Consultar trazabilidad de correcciones y operaciones | Media | `RN-003` | `CUU-018` |
| `RF-020` | Registrar y actualizar productos del catálogo con ambos precios | Alta | `RN-015`, `RN-016`, `RN-017` | `CUU-019`, `CUU-020` |
| `RF-021` | Consultar catálogo e historial de precios con búsqueda optimizada | Alta | `RN-015`, `RN-016` | `CUU-021` |
| `RF-022` | Importar listas de precios desde Excel con vista previa y resolución manual | Alta | `RN-001`, `RN-004`, `RN-015`, `RN-016`, `RN-017` | `CUU-022` |
| `RF-023` | Generar los cuatro comprobantes PDF del negocio | Alta | `RN-023`, `RN-024` | `CUU-013` |
| `RF-024` | Preparar mensajes de WhatsApp para cuenta de obra y entregas | Media | `RN-023` | `CUU-014` |
| `RF-025` | Exportar el historial del cliente a archivo Excel | Media | `RN-023` | `CUU-010` |
| `RF-026` | Configurar datos comerciales del negocio para impresión de PDFs | Alta | `RN-024` | `CUU-027` |
| `RF-027` | Generar backups automáticos diarios y manuales en carpeta configurable | Alta | `RN-005`, `RN-024` | `CUU-023`, `CUU-024`, `CUU-025` |
| `RF-028` | Restaurar datos desde un backup previamente validado | Alta | `RN-005` | `CUU-026` |

---

## Detalle de requerimientos funcionales

### RF-001 - Registrar clientes con datos obligatorios y documento único
- **Descripción:** Permitir el alta de clientes exigiendo Nombre / Razón social, DNI o CUIT único y Teléfono; Apellido obligatorio en persona física y opcional/vacío en persona jurídica (Razón social + CUIT); Apodo y Observaciones opcionales.
- **Justificación:** Identificar de forma inequívoca a los titulares de obras y operaciones.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-012`, `RN-018` | `CUU-001`
- **Criterios de aceptación:**
  - Impide guardar si falta cualquiera de los campos obligatorios.
  - Rechaza un DNI o CUIT ya registrado e informa el conflicto con mensaje claro.
  - Guarda apodo y observaciones cuando se completan.

### RF-002 - Consultar clientes mediante búsqueda filtrada
- **Descripción:** Permitir buscar y listar clientes activos (y opcionalmente inactivos para reactivación) por nombre, apellido, apodo o DNI/CUIT con paginación en base de datos.
- **Justificación:** Agilizar el acceso a fichas de clientes en mostrador.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-011` | `CUU-003`
- **Criterios de aceptación:**
  - Filtra y pagina las consultas directamente en el servidor/base de datos.
  - Permite alternar visualización de clientes inactivos.

### RF-003 - Actualizar datos de clientes existentes
- **Descripción:** Permitir editar datos de contacto, identificación, apodo y observaciones de un cliente manteniendo la unicidad del DNI/CUIT.
- **Justificación:** Mantener actualizada la información de contacto y facturación interna.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-012`, `RN-018` | `CUU-002`
- **Criterios de aceptación:**
  - Valida que el nuevo DNI/CUIT no pertenezca a otro cliente.
  - Refleja los cambios inmediatamente en las 3 PCs.

### RF-004 - Dar de baja o reactivar clientes según su historial
- **Descripción:** Eliminar físicamente un cliente solo cuando no posee obras ni movimientos asociados; aplicar baja lógica cuando tiene relaciones y ofrecer reactivación desde la vista de inactivos.
- **Justificación:** Proteger la integridad histórica sin acumular registros vacíos cargados por error.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-011` | `CUU-006`
- **Criterios de aceptación:**
  - Elimina físicamente con confirmación cuando no existen obras ni movimientos.
  - Desactiva lógicamente cuando existen relaciones, conservando intacto su historial.
  - Permite volver a activar un cliente dado de baja lógica.

### RF-005 - Registrar obras asociadas a un cliente
- **Descripción:** Permitir crear múltiples obras por cliente exigiendo Nombre y Dirección de la obra, con observaciones opcionales.
- **Justificación:** Organizar acopios, pagos, entregas y saldos por proyecto constructivo.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-018` | `CUU-004`
- **Criterios de aceptación:**
  - Requiere cliente existente, nombre de obra y dirección.
  - Permite registrar varias obras bajo el mismo titular.

### RF-006 - Actualizar datos y estado de obras existentes
- **Descripción:** Permitir editar nombre, dirección, observaciones y estado operativo de una obra registrada.
- **Justificación:** Corregir datos o actualizar el estado de obras en curso o finalizadas.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-018` | `CUU-005`
- **Criterios de aceptación:**
  - Actualiza los datos en servidor sin alterar el historial de acopios ni movimientos.

### RF-007 - Registrar acopios de materiales con precio congelado
- **Descripción:** Registrar uno o más materiales con cantidad, precio s/IVA y c/IVA congelados, descuento porcentual o precio especial acordado, pago opcional en el mismo acto, advertencia si supera el saldo disponible y confirmación opcional para propagar precios modificados al catálogo.
- **Justificación:** Formalizar acuerdos de acopio en una única transacción atómica.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-001`, `RN-002`, `RN-007`, `RN-013`, `RN-014`, `RN-019` | `CUU-007`
- **Criterios de aceptación:**
  - Permite múltiples acopios del mismo producto a distintos precios en la misma obra.
  - Ejecuta acopio + pago asociado + actualización opcional de catálogo en una única transacción atómica.
  - Habilita ingreso manual de precio en ítems comodín (`\$0,01`).
  - Advierte y permite continuar cuando el acopio deja el saldo de acopios en negativo.

### RF-008 - Registrar pagos y aportes de dinero a cuenta
- **Descripción:** Registrar ingresos de dinero asociados a una obra con monto, fecha, medio de pago (`efectivo`, `transferencia`, `cheque`, `tarjeta`), número de recibo o referencia y observación opcional.
- **Justificación:** Respaldar tanto pagos de acopios como depósitos libres a cuenta.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-007`, `RN-018` | `CUU-008`
- **Criterios de aceptación:**
  - Exige monto positivo, fecha y medio de pago.
  - Actualiza el saldo de la obra atómicamente y registra fecha, hora y equipo.

### RF-009 - Consumir aportes de dinero en orden cronológico FIFO por tramos
- **Descripción:** Calcular y registrar el consumo del dinero a cuenta en orden cronológico desde el aporte más antiguo al más reciente, aplicando a cada tramo el precio histórico vigente en la fecha del aporte correspondiente.
- **Justificación:** Reflejar fielmente el poder adquisitivo de cada depósito realizado en fechas distintas.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-008` | `CUU-007`, `CUU-009`
- **Criterios de aceptación:**
  - Ante `\$100.000` depositados en Fecha 1 y `\$50.000` en Fecha 2, agota primero el saldo de Fecha 1 al precio de Fecha 1 y cubre el remanente con Fecha 2 al precio de Fecha 2.
  - Persiste el detalle de imputación por tramo para consulta y reversión exacta.

### RF-010 - Registrar entregas de materiales contra acopios existentes
- **Descripción:** Registrar salidas físicas de materiales vinculando explícitamente cada ítem entregado con el lote de acopio consumido, guardando nombre y DNI de quien retira, observaciones, fecha, hora y equipo.
- **Justificación:** Asegurar trazabilidad exacta entre entregas y acopios.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-001`, `RN-002`, `RN-010`, `RN-018`, `RN-019` | `CUU-009`
- **Criterios de aceptación:**
  - Actualiza atómicamente el registro de entrega y el saldo pendiente del acopio específico.
  - Registra nombre y DNI del retirador directamente en la entrega.

### RF-011 - Registrar entregas directas y excedentes en cuenta separada
- **Descripción:** Registrar retiros sin acopio previo y cantidades que excedan el disponible de un acopio en una cuenta/saldo separado del saldo de acopios, advirtiendo previamente al operador en caso de excedente.
- **Justificación:** Evitar mezclar deudas por entregas directas con saldos de acopio ni crear acopios ficticios de cantidad `0`.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-006`, `RN-009`, `RN-010` | `CUU-009`
- **Criterios de aceptación:**
  - Descuenta hasta el disponible del acopio y envía el excedente a la cuenta de entregas directas / deuda.
  - El saldo de acopios permanece separado y consistente frente al saldo de entregas directas.

### RF-012 - Consultar detalle de obra con saldos separados y acopios
- **Descripción:** Mostrar en la vista de obra el saldo de acopios, el saldo de entregas directas / deuda, el listado de acopios con comprado/entregado/pendiente/precio fijo y el historial de movimientos de la obra.
- **Justificación:** Dar visibilidad inmediata del estado real de cada obra.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-006`, `RN-009`, `RN-010` | `CUU-010`
- **Criterios de aceptación:**
  - Coincide exactamente con el saldo consolidado del cliente y los resúmenes PDF/Excel.

### RF-013 - Consultar historial global de movimientos con filtros y paginación
- **Descripción:** Listar cronológicamente acopios, pagos, entregas, devoluciones, cambios, ajustes y anulaciones con filtros por cliente, obra, tipo y rango de fechas, paginando en base de datos.
- **Justificación:** Facilitar seguimiento operativo diario sin degradar rendimiento.
- **Prioridad:** Media | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-006` | `CUU-011`
- **Criterios de aceptación:**
  - El total de resultados y cada página coinciden exactamente al combinar filtro y paginación.

### RF-014 - Consultar historial de entregas con filtros y paginación
- **Descripción:** Listar entregas realizadas con búsqueda por cliente/DNI/obra/retirador y rango de fechas, con paginación ejecutada en SQL y acceso directo a remito PDF y WhatsApp.
- **Justificación:** Encontrar rápidamente entregas previas para reimpresión o consulta.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-009` | `CUU-012`
- **Criterios de aceptación:**
  - Aplica búsqueda y rango de fechas antes de paginar en base de datos.

### RF-015 - Modificar operaciones registradas conservando historial y motivo
- **Descripción:** Permitir editar pagos, acopios o entregas existentes exigiendo motivo obligatorio y guardando los valores previos, nuevos, fecha, hora y equipo dentro de una transacción atómica.
- **Justificación:** Corregir errores de carga sin perder trazabilidad.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-003`, `RN-022` | `CUU-015`
- **Criterios de aceptación:**
  - No permite confirmar sin ingresar motivo.
  - Recalcula automáticamente saldos y pendientes afectados.

### RF-016 - Anular o revertir operaciones registradas con motivo obligatorio
- **Descripción:** Permitir anular o revertir pagos, acopios o entregas exigiendo motivo obligatorio, conservando el registro histórico con estado anulado/revertido y recalculando saldos y pendientes atómicamente.
- **Justificación:** Deshacer operaciones erróneas manteniendo intacto el rastro histórico.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-003`, `RN-022` | `CUU-016`, `CUU-017`
- **Criterios de aceptación:**
  - Exige motivo obligatorio antes de confirmar.
  - Revierte el efecto en saldos, imputaciones FIFO y cantidades entregadas en una única transacción.

### RF-017 - Registrar cambios y devoluciones valorizados al precio del acopio
- **Descripción:** Registrar devoluciones o canjes de materiales referenciando el acopio afectado, valorizando la operación al precio original de dicho acopio y dejando motivo y rastro histórico.
- **Justificación:** Resolver cambios habituales de obra respetando el precio congelado pactado.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-003`, `RN-020` | `CUU-015`, `CUU-017`
- **Criterios de aceptación:**
  - Toma el precio unitario del acopio original y actualiza saldo/cantidades atómicamente.

### RF-018 - Registrar ajustes manuales de saldo o cantidades con motivo
- **Descripción:** Permitir crear movimientos de ajuste manual sobre saldo de obra o cantidades de acopio exigiendo motivo obligatorio, fecha, hora y equipo.
- **Justificación:** Resolver diferencias excepcionales de forma explícita y trazable.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-002`, `RN-003`, `RN-021` | `CUU-015`
- **Criterios de aceptación:**
  - Rechaza guardar ajustes sin motivo.
  - Refleja el ajuste en el historial y cálculo de saldo.

### RF-019 - Consultar trazabilidad de correcciones y operaciones
- **Descripción:** Permitir visualizar fecha, hora, equipo, motivo y detalle de cambios, anulaciones, reversiones y ajustes asociados a una operación o período.
- **Justificación:** Comprender rápidamente qué ocurrió ante cualquier discrepancia.
- **Prioridad:** Media | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-003` | `CUU-018`
- **Criterios de aceptación:**
  - Muestra cronológicamente valor anterior, valor nuevo, motivo, fecha/hora y PC origen.

### RF-020 - Registrar y actualizar productos del catálogo con ambos precios
- **Descripción:** Administrar productos con ID interno autoincremental, código comercial normalizado, descripción (con unidad incluida), categoría opcional, `Precio s/IVA` y `Precio c/IVA` en decimal exacto y estado activo/inactivo.
- **Justificación:** Mantener un catálogo coherente entre carga manual e importación Excel.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-015`, `RN-016`, `RN-017` | `CUU-019`, `CUU-020`
- **Criterios de aceptación:**
  - Guarda ambos precios en representación decimal exacta y registra historial ante cambios de precio.

### RF-021 - Consultar catálogo e historial de precios con búsqueda optimizada
- **Descripción:** Buscar y listar productos por código, descripción o categoría usando índices en base de datos, y visualizar la evolución cronológica de precios de cada producto.
- **Justificación:** Permitir búsquedas ágiles sobre miles de ítems en mostrador.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-015`, `RN-016` | `CUU-021`
- **Criterios de aceptación:**
  - Devuelve coincidencias con paginación e historial ordenado por fecha descendente.

### RF-022 - Importar listas de precios desde Excel con vista previa y resolución manual
- **Descripción:** Leer listas Excel (detectando categorías en filas separadoras, códigos numéricos/alfanuméricos con `trim` y precios s/IVA y c/IVA exactos), mostrar vista previa con nuevos, modificados, sin cambios, ausentes, duplicados y errores, permitir resolver colisiones caso por caso y confirmar en una única transacción.
- **Justificación:** Actualizar miles de precios de forma segura sin sobrescrituras silenciosas ni pérdida de productos ausentes.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-001`, `RN-004`, `RN-015`, `RN-016`, `RN-017` | `CUU-022`
- **Criterios de aceptación:**
  - Importa todos los conceptos, incluidos los ítems `\$0,01`.
  - No elimina productos ausentes en la nueva planilla.
  - Exige resolución explícita para los códigos duplicados antes de aplicarlos.
  - Procesa correctamente archivos reales con la estructura de `LISTA0112.xlsx`.

### RF-023 - Generar los cuatro comprobantes PDF del negocio
- **Descripción:** Emitir con identidad visual de Pedemonte Materiales y datos comerciales configurados: (1) Remito de entrega solo con cantidades, sin precios y con 3 espacios de firma; (2) Resumen de estado de cuenta de una obra; (3) Comprobante de acopio; (4) Comprobante de pago / recibo interno.
- **Justificación:** Cubrir toda la documentación impresa o digital que se entrega a clientes y fleteros.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-023`, `RN-024` | `CUU-013`
- **Criterios de aceptación:**
  - El remito de entrega no muestra precios ni importes.
  - Los 4 PDFs reflejan los datos editados en Configuración y el logotipo SVG optimizado.

### RF-024 - Preparar mensajes de WhatsApp para cuenta de obra y entregas
- **Descripción:** Abrir WhatsApp con mensaje prearmado para el resumen de estado de cuenta de una obra o el detalle de una entrega realizada (fecha, obra, retirador y lista de materiales con cantidades), facilitando adjuntar manualmente el PDF correspondiente.
- **Justificación:** Agilizar la comunicación habitual con clientes.
- **Prioridad:** Media | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-023` | `CUU-014`
- **Criterios de aceptación:**
  - Incluye los datos correctos y permite abrir/localizar el PDF para adjuntarlo.

### RF-025 - Exportar el historial del cliente a archivo Excel
- **Descripción:** Generar un archivo `.xlsx` con datos del cliente (`CLIENTE`, `DNI/CUIL`), resumen de acopio por obra/producto y tabla de historial de movimientos.
- **Justificación:** Compartir o archivar información completa del cliente en formato planilla.
- **Prioridad:** Media | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-023` | `CUU-010`
- **Criterios de aceptación:**
  - Incluye todas las obras del cliente y clasifica correctamente cada tipo de movimiento.

### RF-026 - Configurar datos comerciales del negocio para impresión de PDFs
- **Descripción:** Permitir editar y guardar desde Configuración los datos del negocio utilizados en encabezados y pies de los documentos PDF (nombre/razón social, dirección, teléfono, CUIT y email).
- **Justificación:** Evitar recompilar la aplicación ante cambios de teléfono, dirección o datos de contacto.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-024` | `CUU-027`
- **Criterios de aceptación:**
  - Los cambios se guardan en el servidor y se reflejan en el próximo PDF generado desde cualquiera de las 3 PCs.

### RF-027 - Generar backups automáticos diarios y manuales en carpeta configurable
- **Descripción:** Generar backups consistentes en caliente de forma automática diaria y previa a cada actualización, ofrecer backup manual en un clic y permitir seleccionar la carpeta destino desde Configuración.
- **Justificación:** Proteger los datos ante fallos lógicos o errores operativos.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-005`, `RN-024` | `CUU-023`, `CUU-024`, `CUU-025`
- **Criterios de aceptación:**
  - Cada backup guarda checksum `SHA-256`, verifica integridad estructural y registra resultado.
  - Permite cambiar la carpeta destino desde Configuración y listar los backups disponibles.

### RF-028 - Restaurar datos desde un backup previamente validado
- **Descripción:** Permitir seleccionar un backup, validar su checksum, integridad y compatibilidad antes de confirmar, crear copia de emergencia del estado actual, pausar escrituras, restaurar y revertir automáticamente si falla.
- **Justificación:** Garantizar una recuperación segura sin riesgo de sobrescribir datos con un archivo dañado.
- **Prioridad:** Alta | **Estado:** `CLOSED`
- **Reglas / CUU:** `RN-005` | `CUU-026`
- **Criterios de aceptación:**
  - Rechaza archivos corruptos o incompatibles sin modificar la base activa.
  - Conserva copia `pre-restore` hasta confirmar éxito.

---

## Documentos relacionados

- [Requerimientos no funcionales](./non-functional-requirements.md)
- [Reglas de negocio](../01-business/business-rules.md)
- [Catálogo de casos de uso](../02-use-cases/README.md)
