# Diseño UX/UI - Pedemonte Materiales

Lineamientos de experiencia de usuario, navegación, flujos, microinteracciones, menú contextual, estados de pantalla y sistema visual para **Pedemonte Materiales**, siguiendo [DEC-014](../01-business/decisions-and-open-issues.md#dec-014---identidad-visual-definitiva) (`VALIDATED`).

## Índice

- [Principios de UX y composición visual](#principios-de-ux-y-composición-visual)
- [Navegación principal](#navegación-principal)
- [Flujos y pantallas principales](#flujos-y-pantallas-principales)
- [Microinteracciones y movimiento](#microinteracciones-y-movimiento)
- [Menú contextual (clic derecho)](#menú-contextual-clic-derecho)
- [Estados obligatorios de pantalla](#estados-obligatorios-de-pantalla)
- [Sistema visual (solo modo claro)](#sistema-visual-solo-modo-claro)
- [Documentos PDF de salida](#documentos-pdf-de-salida)
- [Documentos relacionados](#documentos-relacionados)

---

## Principios de UX y composición visual

- **Minimalismo funcional:** mostrar únicamente la información necesaria para la tarea actual.
- **Superficies limpias y sin saturación de tarjetas:** evitar encerrar cada bloque o dato dentro de tarjetas (`cards`) anidadas. Priorizar un lienzo continuo con jerarquía tipográfica clara, alineación rigurosa, espacio en blanco intencional y divisores horizontales sutiles de `1px`.
- **Contención ornamental:** evitar gradientes decorativos, sombras pesadas, bordes excesivamente redondeados, etiquetas de color repetitivas o íconos que no cumplan una función operativa concreta. Usar tarjetas únicamente cuando agrupen una unidad realmente independiente (por ejemplo, un diálogo modal o un panel de resumen de acción).
- **Diseño orientado a tareas:** priorizar las acciones frecuentes del mostrador (buscar cliente/obra, acopiar, registrar pago, entregar, emitir PDF/WhatsApp).
- **Claridad de etiquetas:** cada opción del menú describe exactamente lo que abre (por ejemplo, **"Movimientos"** para el historial global). Evitar jerga técnica interna en pantallas y comprobantes PDF (por ejemplo, usar **"Saldo disponible del pago"** y **"Aplicar saldo a favor disponible (pagos anteriores)"** en lugar de referencias técnicas).
- **Prevención de errores:** validaciones claras antes de confirmar, advertencias visibles ante saldos negativos o excedentes, confirmaciones propias de la app (sin `alert()`/`confirm()` nativos) y aviso antes de descartar formularios con ítems cargados (configurable por feature flag).
- **Lenguaje de negocio:** mensajes comprensibles para operadores no técnicos, sin códigos internos ni errores técnicos crudos.
- **Búsqueda y ordenamiento permisivos:** las búsquedas de clientes, productos, entregas y movimientos ignoran tildes y mayúsculas, y permiten buscar clientes por nombre y apellido en cualquier orden. El listado de clientes ofrece ordenamiento por última actividad, último registrado, alfabético y mayor cantidad de obras.
- **Preferencias modulares (feature flags):** las mejoras opcionales de interfaz (`panelAlertasInicio`, `graficoHistorialPrecios`, `confirmarDescarteCarga` y `autocompletarTitularEntrega`) se gestionan mediante flags livianos en almacenamiento local del equipo sin agregar dependencias ni peso a la aplicación.

---

## Navegación principal

Barra lateral izquierda fija (`240px` a `256px`) con logotipo SVG optimizado arriba y **6 secciones claras** (más **Configuración** al pie). El pie de la barra lateral se mantiene limpio y solo muestra avisos cuando la conexión está verificándose, sin conexión o con versión incompatible; los detalles de versión y esquema se consultan en **Configuración**. La barra de título nativa de Windows utiliza tema oscuro con título **"Pedemonte Materiales"** en blanco e ícono del isologo blanco sobre fondo PNG transparente:

| Sección | Propósito principal | `CUU` principales |
| :--- | :--- | :--- |
| **Inicio** | Franja superior de métricas (incluye contador de pendientes) y un único panel con pestañas (**Atención requerida** dividida en dos columnas: obras con deuda o entregas directas pendientes y acopios sin retiros hace más de 90 días; **Actividad reciente**; **Últimas entregas**) para evitar saturar la vista con varias listas simultáneas. | `CUU-011` |
| **Clientes y Obras** | Búsqueda instantánea sin distinción de tildes, ordenamiento (última actividad, último registrado, alfabético, más obras), filtro de inactivos, ficha de cliente con filas de obra clicables completas y acceso a acopios, pagos y entregas. | `CUU-001` a `CUU-010`, `CUU-013`, `CUU-014` |
| **Movimientos** | Historial global paginado con filtro por obra, tipo y fechas, etiquetas semánticas de estado y trazabilidad de correcciones. | `CUU-011`, `CUU-015` a `CUU-018` |
| **Entregas** | Historial paginado de entregas con búsqueda instantánea, filtro por obra y rango de fechas, y acceso rápido a remito PDF y WhatsApp (usando el teléfono del cliente). | `CUU-012`, `CUU-013`, `CUU-014` |
| **Productos** | Catálogo con búsqueda optimizada por código/descripción/rubro, precios `s/IVA` y `c/IVA`, historial de precios con gráfico SVG de evolución y `%` de variación, e importación Excel asistida. | `CUU-019` a `CUU-022` |
| **Configuración** | Organizada en 4 pestañas para evitar desplazamiento innecesario: **Negocio** (datos compartidos en el servidor + selector nativo de carpeta de backups), **Backups** (creación, exportación, restauración y selección/eliminación manual controlada conservando siempre al menos 1 copia válida), **Conexión y actualizaciones** (estado compacto cuando está conectado con botón "Configurar conexión") y **Preferencias y atajos**. | `CUU-023` a `CUU-027` |

---

## Flujos y pantallas principales

1. **Detalle de Obra (`CUU-010`):**
   - Muestra **dos indicadores de saldo claramente diferenciados**: **Saldo de acopios** y **Saldo de entregas directas / deuda** (nunca mezclados).
   - Acciones principales visibles y coherentes: **Nuevo acopio**, **Registrar pago**, **Registrar entrega**, **Exportar Excel**, **PDF / WhatsApp**. El mensaje de resumen por WhatsApp incluye saldos y acopios vigentes pendientes de retiro (sin asumir PDF adjunto obligatorio, para que el operador decida si lo adjunta) y en Windows se abre mediante `ShellExecuteW`.
   - Listado de acopios (producto, comprado, entregado, pendiente, precio fijo) e historial de movimientos de la obra con acciones de editar/anular/revertir/devolver/ajustar.
2. **Carga de Acopio (`CUU-007`):**
   - Buscador instantáneo de productos mostrando ambos precios (`s/IVA` y `c/IVA`).
   - Permite cantidad, descuento porcentual o precio especial acordado (y precio manual en ítems `\$0,01`), más pago opcional en el mismo acto.
   - Si se cambió un precio respecto del catálogo, pregunta explícitamente antes de confirmar si desea actualizar el catálogo general.
3. **Carga de Entrega (`CUU-009`):**
   - Selección de ítems contra acopios existentes (mostrando disponible real) y opción de agregar ítems sin acopio previo (entrega directa).
   - Datos manuales de retirador (**nombre y DNI**) y observaciones visibles.
   - Si la cantidad excede lo disponible, muestra advertencia clara indicando cuánto se descuenta del acopio y cuánto pasa a entregas directas / deuda.
4. **Vista previa de Importación Excel (`CUU-022`):**
   - Resumen superior en línea con conteo por estado: `Nuevos`, `Modificados`, `Sin cambios`, `Ausentes` (conservados), `Duplicados` y `Errores`.
   - Sección específica para resolver manualmente cada código duplicado antes de habilitar la confirmación.

---

## Microinteracciones y movimiento

El movimiento se utiliza con moderación para dar continuidad espacial, confirmar acciones y transmitir fluidez sin retrasar el trabajo del operador.

- **Curvas y duración:** transiciones breves y naturales (entre `120 ms` y `220 ms`) con desaceleración suave al frenar. Animar únicamente propiedades livianas (`transform` y `opacity`) para mantener fluidez constante en cualquier PC Windows.
- **Accesibilidad:** respetar automáticamente la preferencia del sistema `prefers-reduced-motion` reduciendo o desactivando desplazamientos cuando esté activa.
- **Transición de inicio:** al abrir la aplicación, presentar una breve animación limpia del isologo/logotipo SVG (aparición y ajuste sutil de escala, debajo de `600 ms` a `900 ms`) que se integra sin saltos con la pantalla inicial mientras se verifica `/health` contra `pedemonte-server`. Nunca bloquear la apertura con esperas artificiales.
- **Respuesta en acciones cotidianas:**
  - Botones con leve respuesta táctil al presionar y cambio limpio de estado al deshabilitar o cargar.
  - Filas y pestañas activas con indicador de selección deslizante sutil.
  - Diálogos, menús contextuales y paneles laterales con entrada/salida suave (opacidad y mínimo desplazamiento).
  - Resaltado temporal discreto en la fila recién creada, editada o recién afectada tras confirmar un acopio, pago o entrega.
  - Confirmación inmediata y silenciosa al copiar datos (DNI, teléfono, monto), guardar configuración, generar un PDF o completar un backup.

---

## Menú contextual (clic derecho)

El clic derecho funciona en **toda la aplicación** como **atajo rápido de productividad** con estructura **híbrida**: sobre una fila o elemento específico muestra un bloque superior contextual más el bloque general inferior; en cualquier zona vacía o general muestra siempre el bloque general de la página (respetando el menú nativo dentro de campos editables `input`/`textarea`). Nunca reemplaza los botones visibles: toda acción del menú contextual también existe por clic normal.

| Contexto bajo el cursor | Acciones contextuales (bloque superior) |
| :--- | :--- |
| **Fila de Cliente** | Ver ficha y obras, Registrar obra, Editar datos, Exportar historial a Excel, Copiar teléfono / DNI-CUIT, Dar de baja o Reactivar |
| **Fila de Obra** | Ver detalle y saldos, Nuevo acopio, Registrar pago, Registrar entrega, Generar resumen PDF, Enviar resumen por WhatsApp, Editar obra |
| **Fila de Acopio** | Registrar entrega de este acopio, Devolver / cambiar material, Ajuste manual, Modificar, Anular |
| **Fila de Entrega** | Ver detalle, Generar remito PDF (sin precios), Enviar comprobante por WhatsApp, Modificar, Anular / Revertir |
| **Fila de Pago / Movimiento** | Ver detalle / comprobante PDF, Ver trazabilidad de correcciones, Modificar, Anular / Revertir |
| **Fila de Producto** | Ver historial de precios, Editar producto, Copiar código / precio c/IVA, Activar o Desactivar |
| **Zona vacía / general** | *(Solo bloque fijo inferior)* |

**Bloque fijo inferior (general en toda la aplicación):**
- Actualizar vista.
- Navegación directa a Inicio, Clientes y Obras, Movimientos, Entregas, Productos y Configuración.

**Atajos de teclado globales (consultables en Configuración):**
- `Alt + 1` a `Alt + 6`: cambiar entre las secciones principales y Configuración.
- `Ctrl + K`: enfocar el buscador de la vista actual.
- `Ctrl + R`: actualizar los datos de la vista actual.
- `Esc`: cerrar diálogos, menús contextuales o saltear la animación inicial.
- `Flechas / Enter`: recorrer y confirmar opciones en el menú contextual.

**Comportamiento:** navegación completa por teclado (flechas, `Enter`, `Esc`), cierre inmediato al hacer clic fuera y ocultamiento automático de acciones no aplicables al estado del elemento (por ejemplo, en una entrega ya anulada no aparece "Anular" sino "Ver trazabilidad").

---

## Estados obligatorios de pantalla

Toda pantalla y listado debe contemplar:

| Estado | Representación esperada |
| :--- | :--- |
| **Cargando** | Indicador liviano o esqueleto discreto sin bloquear toda la ventana. |
| **Sin resultados** | Mensaje claro + acción contextual (ej. "Limpiar filtros" o "Registrar cliente"). |
| **Datos disponibles** | Tabla o ficha limpia con jerarquía visual clara, aire lateral derecho en la última columna (`scrollbar-gutter: stable`) y paginación en servidor con selector de tamaño (`10`, `20`, `50`, `100`) recordado por equipo. |
| **Error** | Aviso comprensible con motivo y opción de reintentar (incluyendo caída de conexión con `pedemonte-server`). |
| **Confirmación** | Diálogo propio de la app para bajas, anulaciones, reversiones, restauración de backup o descarte de cambios. |
| **Operación exitosa** | Notificación breve no intrusiva que desaparece automáticamente. |
| **Operación pendiente** | Marca visual discreta en acopios con unidades sin retirar. |
| **Operación anulada / revertida** | Fila atenuada con etiqueta explícita (`Anulada` / `Revertida`) y acceso al motivo. |

---

## Sistema visual (solo modo claro)

Se mantiene la identidad visual del diseño anterior ([DEC-014](../01-business/decisions-and-open-issues.md#dec-014---identidad-visual-definitiva)):

| Token | Color | Uso |
| :--- | :---: | :--- |
| **Rojo de marca (primario)** | `#c5171a` | Identidad, acción principal unificada, indicador activo en barra lateral, encabezado PDF |
| **Fondo general** | `#f3f4f6` | Lienzo de separación sutil cuando corresponde |
| **Superficie** | `#ffffff` | Área principal de trabajo, tablas, diálogos, barra lateral |
| **Fondo sutil** | `#f9fafb` | Campos de entrada, encabezados de tabla, hover suave de fila |
| **Bordes** | `#d1d5db` | Divisores finos (`1px`) y contornos con contraste claro |
| **Texto principal** | `#111827` | Títulos, importes, datos principales |
| **Texto secundario** | `#4b5563` / `#374151` | Etiquetas, subtítulos y encabezados de tabla con contraste WCAG AA |
| **Éxito / Saldo a favor / Pago** | `#15803d` (tinte `#dcfce7`, borde `#bbf7d0`) | Confirmaciones, pagos, saldos positivos, estados activos |
| **Alerta / Entrega / Pendiente** | `#c2410c` (tinte `#ffedd5`, borde `#fed7aa`) | Advertencias, retiros excedidos, entregas, vigencias |
| **Error / Deuda / Anulado** | `#b91c1c` (tinte `#fee2e2`, borde `#fecaca`) | Saldos negativos, deudas, errores, anulaciones, inactivos |
| **Operación / Registro** | `#1d4ed8` (tinte `#dbeafe`, borde `#bfdbfe`) | Acopios, devoluciones, cambios, ajustes, importaciones |
| **Neutro / Medio de pago** | `#374151` (tinte `#f3f4f6`, borde `#d1d5db`) | Medios de pago, estados finalizados |
| **WhatsApp** | `#25d366` | Únicamente acción de abrir WhatsApp |

- **Tipografía:** fuente nativa del sistema operativo Windows (Segoe UI), sin depender de fuentes web externas (`RNF-005`). Importes alineados a la derecha con `tabular-nums`.
- **Logotipos:** 3 activos SVG optimizados (logotipo completo rojo `#c5171a`, logotipo completo blanco para encabezado rojo y PDFs, e isologo solo para ícono de ventana e instalador).
- **Radios de borde moderados:** `6px` a `10px` en controles, tablas y diálogos (evitar radios exagerados).

---

## Documentos PDF de salida

Los 4 PDFs comparten encabezado rojo `#c5171a` con logotipo blanco SVG y los datos editables de `configuracion_negocio` (`RN-023`, `RN-024`), y se abren en una **vista previa modal** con visor nativo de PDF que permite **revisar**, **imprimir** directamente y **elegir dónde guardar** el archivo (**Guardar como...** mediante File System Access API con respaldo de descarga directa; el mismo diálogo aplica al exportar Excel por cliente):

1. **Remito de entrega:** **solo cantidades, sin precios ni importes**, datos de cliente/obra/retirador y 3 espacios de firma (`Firma Emisor`, `Aclaración / Sello`, `Firma y Aclaración Receptor`).
2. **Resumen de estado de cuenta de una obra:** saldo de acopios, saldo de entregas directas / deuda, detalle de acopios y movimientos.
3. **Comprobante de acopio:** productos, cantidades, precios aplicados (s/IVA y c/IVA), descuentos y pago asociado si corresponde.
4. **Comprobante de pago / recibo interno:** monto, fecha, medio de pago, número de recibo/referencia y observación.

---

## Documentos relacionados

- [Alcance del proyecto](../00-project/scope.md)
- [Requerimientos no funcionales](../03-requirements/non-functional-requirements.md)
- [Reglas de negocio](../01-business/business-rules.md)
