# Registro de Decisiones y Cuestiones Abiertas

Registro centralizado de decisiones del proyecto **Pedemonte Materiales**.

> **Nota sobre estados:** Las 23 decisiones (`DEC-001` a `DEC-023`) fueron validadas expresamente por el responsable del proyecto y se encuentran en estado `VALIDATED`. Cualquier ajuste futuro se gestionará preservando trazabilidad.

## Índice resumen

| ID | Título | Estado | Impacto principal |
| :--- | :--- | :---: | :--- |
| [DEC-001](#dec-001---operación-en-red-local-con-tres-equipos-windows) | Operación en red local con tres equipos Windows | `VALIDATED` | Arquitectura, despliegue, operación |
| [DEC-002](#dec-002---servicio-central-y-base-de-datos-centralizada) | Servicio central y base de datos centralizada | `VALIDATED` | Arquitectura, persistencia, concurrencia |
| [DEC-003](#dec-003---modelo-de-uso-interno-sin-roles-complejos-con-trazabilidad) | Modelo de uso interno sin roles complejos, con trazabilidad | `VALIDATED` | Negocio, dominio, trazabilidad |
| [DEC-004](#dec-004---áreas-funcionales-del-alcance-inicial) | Áreas funcionales del alcance inicial | `VALIDATED` | Alcance, análisis funcional, requisitos |
| [DEC-005](#dec-005---criterio-de-alcance-documental-positivo) | Criterio de alcance documental positivo | `VALIDATED` | Gobierno documental |
| [DEC-006](#dec-006---incorporación-del-relevamiento-previo-del-sistema-anterior) | Incorporación del relevamiento previo del sistema anterior | `VALIDATED` | Análisis funcional, reglas de negocio |
| [DEC-007](#dec-007---incorporación-de-plantillas-y-documentos-de-ejemplo-de-referencia) | Incorporación de plantillas y documentos de ejemplo de referencia | `VALIDATED` | Formato de `CUR`/`CRE`/`CUU` y matrices |
| [DEC-008](#dec-008---identificación-y-emparejamiento-de-productos-ante-códigos-duplicados-en-excel) | Identificación y emparejamiento de productos ante códigos duplicados en Excel | `VALIDATED` | Catálogo, importación Excel, modelo de datos |
| [DEC-009](#dec-009---tratamiento-de-conceptos-no-materiales-e-ítems-comodín-en-el-catálogo) | Tratamiento de conceptos no materiales e ítems comodín en el catálogo | `VALIDATED` | Catálogo, importación Excel, reglas de negocio |
| [DEC-010](#dec-010---normalización-de-categorías-y-presentaciones-en-listas-de-precios) | Normalización de categorías y presentaciones en listas de precios | `VALIDATED` | Catálogo, importación Excel, UX de búsqueda |
| [DEC-011](#dec-011---criterio-de-precios-e-iva-en-operaciones) | Criterio de precios e IVA en operaciones | `VALIDATED` | Reglas de negocio, cálculos, modelo de datos |
| [DEC-012](#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas) | Definición de reglas de negocio concretas de operaciones económicas | `VALIDATED` | Negocio, casos de uso, dominio, pruebas |
| [DEC-013](#dec-013---selección-del-stack-tecnológico-definitivo) | Selección del stack tecnológico definitivo | `VALIDATED` | Arquitectura, estándares técnicos, operación |
| [DEC-014](#dec-014---identidad-visual-definitiva) | Identidad visual definitiva | `VALIDATED` | UX/UI, sistema visual, PDF |
| [DEC-015](#dec-015---identificación-de-operador-frente-a-trazabilidad-y-uso-interno) | Identificación de operador frente a trazabilidad y uso interno | `VALIDATED` | Seguridad, trazabilidad, UX diaria |
| [DEC-016](#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos) | Modelado contable de entregas directas y retiros excedidos | `VALIDATED` | Reglas de negocio, saldos, modelo de datos |
| [DEC-017](#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte) | Formalización del consumo FIFO por tramos de aporte | `VALIDATED` | Reglas de negocio, cálculos, historial de precios |
| [DEC-018](#dec-018---definición-de-descuentos-devoluciones-ajustes-y-exportación-excel) | Definición de descuentos, devoluciones, ajustes y exportación Excel | `VALIDATED` | Alcance comercial, casos de uso |
| [DEC-019](#dec-019---gestión-de-retiradores-y-propagación-de-precios-desde-acopio) | Gestión de retiradores y propagación de precios desde acopio | `VALIDATED` | Modelo de datos, UX de acopios y entregas |
| [DEC-020](#dec-020---estructura-de-casos-de-uso-con-único-cur-y-único-cre) | Estructura de casos de uso con único `CUR` y único `CRE` | `VALIDATED` | Organización de `02-use-cases/` |
| [DEC-021](#dec-021---estrategia-de-versionado-y-flujo-de-trabajo-en-github) | Estrategia de versionado y flujo de trabajo en GitHub | `VALIDATED` | Releases, CI/CD, compatibilidad |
| [DEC-022](#dec-022---estrategia-de-actualización-automática-y-soporte-lan-offline) | Estrategia de actualización automática y soporte LAN offline | `VALIDATED` | Operación en 3 PCs, actualizaciones |
| [DEC-023](#dec-023---separación-de-servidor-y-cliente-en-un-mismo-cargo-workspace) | Separación de servidor y cliente en un mismo Cargo Workspace | `VALIDATED` | Arquitectura, instalación, concurrencia |

---

## Decisiones validadas (`VALIDATED`)

### DEC-001 - Operación en red local con tres equipos Windows

- **Estado:** `VALIDATED`
- **Descripción:** La aplicación funcionará en tres computadoras con sistema operativo Windows conectadas a la red local del corralón, operando diariamente sin depender de conexión a Internet.
- **Contexto:** Pedemonte Materiales requiere una herramienta de uso interno para el equipo de trabajo dentro del establecimiento.
- **Alternativas analizadas:** No se evalúan otras topologías en esta etapa dado el contexto operativo confirmado.
- **Decisión adoptada o propuesta:** Adoptar operación local en red LAN sobre tres equipos Windows.
- **Justificación:** Responde directamente a la infraestructura existente y asegura continuidad operativa incluso sin acceso a Internet.
- **Documentos afectados:** [vision.md](../00-project/vision.md), [scope.md](../00-project/scope.md), [installation.md](../09-operations/installation.md).
- **Impacto sobre el sistema:** Condiciona instalación, descubrimiento/configuración de red, actualizaciones y backups locales.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-002 - Servicio central y base de datos centralizada

- **Estado:** `VALIDATED`
- **Descripción:** Una computadora del establecimiento actuará como equipo principal ejecutando un servicio central encargado de gestionar todas las operaciones y el acceso a una única base de datos centralizada.
- **Contexto:** Tres equipos deben trabajar sobre los mismos datos soportando operaciones concurrentes con integridad y atomicidad. Compartir directamente un archivo SQLite por carpeta de red (SMB) conlleva riesgo de corrupción y bloqueos ante concurrencia.
- **Alternativas analizadas:** Compartir archivo de base de datos por carpeta de red frente a servicio central único en red local (ver [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md)).
- **Decisión adoptada o propuesta:** Utilizar servicio central y única base de datos (propuesta de Cargo Workspace con binario `pedemonte-server` y app cliente Tauri según [DEC-023](#dec-023---separación-de-servidor-y-cliente-en-un-mismo-cargo-workspace)).
- **Justificación:** Es la condición fundamental para garantizar consistencia, integridad transaccional y manejo correcto de concurrencia.
- **Documentos afectados:** [vision.md](../00-project/vision.md), [scope.md](../00-project/scope.md), [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md).
- **Impacto sobre el sistema:** Define el modelo de comunicación interna, transacciones, despliegue y backups; el motor específico de base de datos sigue en evaluación ([DEC-013](#dec-013---selección-del-stack-tecnológico-definitivo)).
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-003 - Modelo de uso interno sin roles complejos, con trazabilidad

- **Estado:** `VALIDATED`
- **Descripción:** El sistema no incorporará inicialmente un esquema complejo de usuarios, roles y permisos, pero sí registrará trazabilidad de las operaciones y modificaciones relevantes.
- **Contexto:** La aplicación será operada por el equipo de trabajo en un entorno de confianza.
- **Alternativas analizadas:** Esquema completo de RBAC frente a operación simplificada con registro de trazabilidad.
- **Decisión adoptada o propuesta:** Priorizar simplicidad de uso manteniendo mecanismos de trazabilidad (fecha, hora, computadora y motivo de corrección según [DEC-015](#dec-015---identificación-de-operador-frente-a-trazabilidad-y-uso-interno)).
- **Justificación:** Reduce fricción cotidiana sin renunciar a la capacidad de comprender qué ocurrió ante una inconsistencia.
- **Documentos afectados:** [vision.md](../00-project/vision.md), [scope.md](../00-project/scope.md), [project-principles.md](../00-project/project-principles.md).
- **Impacto sobre el sistema:** Influye en el diseño de trazabilidad/historial y en los formularios de corrección y anulación.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-004 - Áreas funcionales del alcance inicial

- **Estado:** `VALIDATED`
- **Descripción:** El alcance inicial abarca clientes, obras, acopios, pagos y aportes, entregas y retiros, productos y precios, historial de precios, saldos y movimientos, modificaciones/anulaciones/correcciones, descuentos, cambios/devoluciones, ajustes manuales, importación de listas de precios, exportación de historial del cliente a Excel, generación de 4 comprobantes PDF, compartir por WhatsApp (con adjunto manual) y backups diarios/recuperación, además de operación en 3 PCs en red local, instalación sencilla, actualizaciones y consistencia de datos.
- **Contexto:** Definido en el cierre de alcance inicial y precisado con las respuestas del relevamiento comercial.
- **Alternativas analizadas:** No corresponde; refleja las definiciones del negocio y del responsable del proyecto.
- **Decisión adoptada o propuesta:** Tomar estas áreas como base completa del sistema a construir.
- **Justificación:** Cubre integralmente la operatoria prioritaria de gestión de acopios del corralón.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-processes.md](./business-processes.md).
- **Impacto sobre el sistema:** Delimita los módulos funcionales, casos de uso y requisitos.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-005 - Criterio de alcance documental positivo

- **Estado:** `VALIDATED`
- **Descripción:** La documentación debe describir exclusivamente las funcionalidades, características y decisiones que forman parte del sistema a construir.
- **Contexto:** Definido para mantener los documentos enfocados y útiles para la futura implementación.
- **Alternativas analizadas:** Documentar únicamente el alcance activo.
- **Decisión adoptada o propuesta:** Redactar todos los documentos con enfoque estrictamente positivo. Si en el futuro se incorpora una funcionalidad nueva, se documentará mediante cambio formal.
- **Justificación:** Evita ruido documental y ambigüedades para futuros implementadores.
- **Documentos afectados:** [README.md](../README.md), [scope.md](../00-project/scope.md), [project-principles.md](../00-project/project-principles.md).
- **Impacto sobre el sistema:** Aplica como regla editorial a toda la carpeta `docs/`.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-006 - Incorporación del relevamiento previo del sistema anterior

- **Estado:** `VALIDATED`
- **Descripción:** El documento de relevamiento previo técnico y funcional del sistema anterior fue incorporado temporalmente, analizado como antecedente y posteriormente retirado del repositorio una vez documentados sus hallazgos.
- **Contexto:** En la inspección inicial el informe no estaba disponible. Se incorporó para relevamiento, se extrajeron los antecedentes relevantes en `docs/` y luego se limpió la carpeta temporal.
- **Alternativas analizadas:** No corresponde; los hallazgos ya fueron integrados y contrastados con las respuestas del negocio.
- **Decisión adoptada o propuesta:** Conservar los hallazgos relevantes como antecedente documentado.
- **Justificación:** Permitió aprovechar el conocimiento del dominio y corregir defectos previos.
- **Documentos afectados:** [README.md](../README.md), [vision.md](../00-project/vision.md), [scope.md](../00-project/scope.md), [glossary.md](../00-project/glossary.md).
- **Impacto sobre el sistema:** Destrabó el análisis funcional y la redacción de reglas de negocio (`RN-XXX`).
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-007 - Incorporación de plantillas y documentos de ejemplo de referencia

- **Estado:** `VALIDATED`
- **Descripción:** Los documentos de ejemplo (`CUR`, `CRE`, `CUU`, `RN`, `VIS` y `Matriz CRUD`) fueron analizados y su estructura se adaptó a las plantillas del proyecto; los archivos de referencia temporales se retiraron posteriormente del repositorio.
- **Contexto:** En la inspección inicial faltaban las referencias de formato. Los archivos se usaron exclusivamente como referencia estructural.
- **Alternativas analizadas:** Adaptar la estructura real de los ejemplos (dimensiones de clasificación, caminos alternativos `<previo|durante|posterior>`, diccionario/estructura/elementos de datos y matriz CRUD).
- **Decisión adoptada o propuesta:** Adoptar la estructura adaptada en [use-case-template.md](../_templates/use-case-template.md) y [crud-matrix-template.md](../_templates/crud-matrix-template.md).
- **Justificación:** Mantiene consistencia estructural sin prefijos académicos ni contenido ajeno a Pedemonte Materiales.
- **Documentos afectados:** [README.md](../README.md), [use-case-template.md](../_templates/use-case-template.md), [crud-matrix-template.md](../_templates/crud-matrix-template.md), [vision.md](../00-project/vision.md).
- **Impacto sobre el sistema:** Define el formato base de los casos de uso y matrices CRUD.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-008 - Identificación y emparejamiento de productos ante códigos duplicados en Excel

- **Estado:** `VALIDATED`
- **Descripción:** Cada producto tiene un identificador interno autoincremental (`id` PK) independiente del código comercial, con índices sobre código, descripción y categoría para búsquedas rápidas. Al importar Excel, los códigos repetidos se informan en la vista previa para resolución manual caso por caso (sin sobrescritura silenciosa).
- **Contexto:** En `LISTA0112.xlsx` se detectaron 16 códigos duplicados entre rubros, códigos numéricos y alfanuméricos y espacios finales. El responsable confirmó uso de ID autoincremental + índices optimizados, y el relevamiento confirmó resolución manual caso por caso en vista previa.
- **Alternativas analizadas:** Clave primaria por código comercial frente a ID interno autoincremental con resolución manual en vista previa.
- **Decisión adoptada o propuesta:** Usar ID interno autoincremental como clave primaria, código comercial como texto normalizado (`trim`) con índices adecuados y vista previa interactiva para resolver colisiones caso por caso.
- **Justificación:** Protege referencias históricas, acelera consultas y evita sobrescribir productos distintos por error.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), [CUU-022](../02-use-cases/user/CUU-022-importar-lista-de-precios.md), futuros modelos de datos.
- **Impacto sobre el sistema:** Define la clave primaria de `Producto`, índices de búsqueda y la UI de conflictos en importación.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-009 - Tratamiento de conceptos no materiales e ítems comodín en el catálogo

- **Estado:** `VALIDATED`
- **Descripción:** Se importan todos los ítems de la lista Excel (incluyendo envíos, fletes, seña bolsón, pallet, cheque rechazado e ítems con precio `\$0,01`), permitiendo ingresar precio manual cuando un ítem tiene valor `\$0,01`.
- **Contexto:** Confirmado en el relevamiento comercial respecto a los conceptos especiales presentes en `LISTA0112.xlsx`.
- **Alternativas analizadas:** Filtrar conceptos no materiales frente a importarlos todos permitiendo precio manual en ítems `\$0,01`.
- **Decisión adoptada o propuesta:** Importar el listado completo y habilitar la carga manual de precio unitario al usar ítems comodín (`\$0,01`) en operaciones.
- **Justificación:** Refleja la operatoria real del corralón sin obligar a mantener listas separadas.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), [CUU-022](../02-use-cases/user/CUU-022-importar-lista-de-precios.md).
- **Impacto sobre el sistema:** La validación de precios al operar debe admitir sobrescritura manual de precio unitario en ítems comodín.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-010 - Normalización de categorías y presentaciones en listas de precios

- **Estado:** `VALIDATED`
- **Descripción:** En la importación de listas Excel se normalizan espacios (`trim`), se leen las categorías desde las filas separadoras y se mantiene la presentación/unidad dentro de la descripción del producto sin requerir un campo obligatorio separado de unidad.
- **Contexto:** Confirmado en el relevamiento comercial sobre `LISTA0112.xlsx` (donde la columna `Presentación` está vacía en 2.173 de 2.174 filas y las unidades figuran en `Denominación`).
- **Alternativas analizadas:** Campo obligatorio estructurado de unidad frente a mantener unidad en la descripción del producto.
- **Decisión adoptada o propuesta:** Mantener la unidad dentro de la denominación del producto y leer rubros desde las filas separadoras.
- **Justificación:** Mantiene simplicidad operativa y compatibilidad directa con las listas emitidas por el corralón.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), [CUU-022](../02-use-cases/user/CUU-022-importar-lista-de-precios.md).
- **Impacto sobre el sistema:** Simplifica el parser de Excel y el formulario de alta/edición de productos.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-011 - Criterio de precios e IVA en operaciones

- **Estado:** `VALIDATED`
- **Descripción:** El sistema almacena y permite ver y manejar **ambos precios (`Precio s/IVA` y `Precio c/IVA`)** en representación decimal exacta, operando en la primera versión con **una sola lista de precios**.
- **Contexto:** El relevamiento comercial confirmó la necesidad de ver y manejar ambos precios (s/IVA y c/IVA) y señaló existencia de más de una lista. El responsable del proyecto definió explícitamente que la versión inicial trabajará con **una única lista de precios** y que, si se requiere incorporar otra lista más adelante, se abordará en una versión futura.
- **Alternativas analizadas:** Almacenar un solo campo ambiguo frente a almacenar explícitamente `precio_sin_iva` y `precio_con_iva` en decimal exacto; múltiples listas en v1 frente a lista única en v1.
- **Decisión adoptada o propuesta:** Guardar y mostrar ambos precios en decimal exacto (centavos enteros o tipo decimal fijo) bajo una única lista vigente en v1.
- **Justificación:** Elimina discrepancias del 21%, evita errores de redondeo de punto flotante observados en 317 filas de `LISTA0112.xlsx` y mantiene acotada la complejidad de la primera versión.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), [CUU-022](../02-use-cases/user/CUU-022-importar-lista-de-precios.md), futuros modelos de datos.
- **Impacto sobre el sistema:** Impacta tablas de `Producto`, `PriceHistory`, `Acopio`, `Entrega` y comprobantes.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-012 - Definición de reglas de negocio concretas de operaciones económicas

- **Estado:** `VALIDATED`
- **Descripción:** Se confirmaron las reglas centrales de operación económica y administración de clientes/obras:
  - **Clientes y obras:** Un cliente puede tener múltiples obras y varios acopios por obra. Datos obligatorios al alta de cliente: Nombre / Razón social, DNI o CUIT (único), Teléfono y Apellido únicamente para persona física (puede quedar vacío cuando se trata de persona jurídica con Razón social + CUIT); observaciones opcionales. Datos obligatorios de obra: Nombre y **Dirección de la obra**. Baja de cliente: **baja lógica** (con opción de reactivación/re-alta) si tiene relaciones/historial; **baja física** si no tiene relaciones.
  - **Acopios y pagos:** Modalidad mixta (acopio de materiales/cantidades concretas y dinero libre a cuenta). En pagos se registran monto, fecha, **medio de pago** (efectivo, transferencia, cheque, tarjeta), **número de recibo o referencia** y observación. Se permite acopiar por encima del saldo disponible mostrando advertencia y dejando saldo negativo (deuda).
  - **Correcciones:** Se permiten tanto la edición (conservando historial y motivo) como la anulación con motivo para recargar la operación correcta.
  - **Comprobantes PDF (4):** Remito de entrega **solo con cantidades, sin precios** (para fletero/albañil), Resumen de estado de cuenta de obra, Comprobante de acopio y Comprobante de pago / recibo interno.
  - **WhatsApp:** Mensajes prearmados para resumen de estado de cuenta de obra y detalle de entrega (formato real provisto).
- **Contexto:** Confirmado mediante las respuestas del formulario comercial y las precisiones del responsable del proyecto.
- **Alternativas analizadas:** Contrastadas en el cuestionario de relevamiento.
- **Decisión adoptada o propuesta:** Incorporar todas estas reglas en [business-rules.md](./business-rules.md) (`RN-006` a `RN-023`).
- **Justificación:** Cierra todas las definiciones funcionales necesarias para completar casos de uso, requisitos y modelos de datos.
- **Documentos afectados:** [business-rules.md](./business-rules.md), [scope.md](../00-project/scope.md), `02-use-cases/`, `03-requirements/`, `04-domain-and-data/`.
- **Impacto sobre el sistema:** Define el núcleo funcional completo de Pedemonte Materiales.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto (incluyendo `apellido` opcional para Razón social + CUIT).

### DEC-014 - Identidad visual definitiva

- **Estado:** `VALIDATED`
- **Descripción:** Mantener el estilo visual del diseño anterior (**solo modo claro**), conservando el rojo de marca `#c5171a`, la escala de neutros/grises y el logotipo e isologo de Pedemonte Materiales vectorizados en formato **SVG optimizado** (variantes roja `#c5171a`, blanca `#ffffff` para encabezados y PDFs, e isologo para íconos).
- **Contexto:** Confirmado en el relevamiento comercial y por el responsable del proyecto, quien adjuntó el logo oficial y un remito PDF de referencia con los datos de encabezado del corralón (`Silvestre Begnis 1050`, Tel `+54 341 271 5050`, CUIT `30-71655456-9`, Email `pedemontemat@gmail.com`).
- **Alternativas analizadas:** Modo claro igual al anterior frente a modo oscuro o tema intercambiable.
- **Decisión adoptada o propuesta:** Solo modo claro con paleta roja `#c5171a`, grises neutros y activos vectoriales SVG optimizados.
- **Justificación:** Respeta la continuidad visual para los operadores y reduce complejidad de diseño y mantenimiento.
- **Documentos afectados:** Futura carpeta `06-ux-ui/` y diseño de plantillas PDF.
- **Impacto sobre el sistema:** Simplifica el sistema de diseño y asegura nitidez en pantallas y PDFs mediante SVG.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-015 - Identificación de operador frente a trazabilidad y uso interno

- **Estado:** `VALIDATED`
- **Descripción:** La trazabilidad de operaciones y correcciones registra automáticamente **fecha, hora y nombre/identificador de la computadora** desde la que se realizó la acción (más el motivo obligatorio en correcciones, anulaciones y ajustes), sin contraseñas ni selector de usuario.
- **Contexto:** Resuelve la tensión con la recomendación del relevamiento previo, priorizando simplicidad operativa según respuesta del relevamiento comercial.
- **Alternativas analizadas:** Solo fecha/hora/PC frente a selector de operador sin clave frente a login con contraseña.
- **Decisión adoptada o propuesta:** Registrar `timestamp`, `equipo` (hostname/ID de puesto) y `motivo` en eventos de trazabilidad y corrección.
- **Justificación:** Cero fricción en el mostrador manteniendo rastro verificable de cuándo, desde qué puesto y por qué se realizó cada acción.
- **Documentos afectados:** [vision.md](../00-project/vision.md), [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md).
- **Impacto sobre el sistema:** Simplifica la interfaz (sin pantalla de login) y define las columnas de trazabilidad en base de datos.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-016 - Modelado contable de entregas directas y retiros excedidos

- **Estado:** `VALIDATED`
- **Descripción:** Se permite retirar más unidades que las acopiadas mostrando una advertencia y registrando el excedente como deuda / entrega directa. Las **entregas directas sin acopio previo** (y los excedentes) se registran **por separado del saldo de acopios**, con su propio saldo/deuda diferenciada y sin crear acopios ficticios de cantidad `0`.
- **Contexto:** Confirmado en el relevamiento comercial; corrige la anomalía contable registrada en el relevamiento previo del sistema anterior y conserva la trazabilidad explícita entrega-acopio.
- **Alternativas analizadas:** Bloquear excedentes frente a permitir con advertencia y cuenta separada de entregas directas.
- **Decisión adoptada o propuesta:** Separar explícitamente en el dominio y en la vista de obra el **Saldo de acopios** del **Saldo de entregas directas / deuda**, vinculando cada retiro contra acopio al lote específico que consume.
- **Justificación:** Aporta claridad contable total y evita distorsionar los saldos de acopio con retiros sin acopio previo.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), [glossary.md](../00-project/glossary.md), futuros modelos de dominio y datos.
- **Impacto sobre el sistema:** Impacta el diseño de `Entrega`, `DetalleEntrega`, cálculo de saldos y la vista de detalle de obra.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-017 - Formalización del consumo FIFO por tramos de aporte

- **Estado:** `VALIDATED`
- **Descripción:** Cuando un cliente deja dinero a cuenta en distintas fechas (por ejemplo `\$100.000` en Fecha 1 y `\$50.000` en Fecha 2) y posteriormente retira o aplica saldo a un material cuyo precio varió, el consumo se realiza **por orden cronológico de aporte (FIFO por tramos)**: primero se consume el remanente del aporte más antiguo al precio histórico vigente en su fecha, y el faltante se cubre con el siguiente aporte al precio histórico de su fecha.
- **Contexto:** Confirmado expresamente en el relevamiento comercial. Mejora y formaliza la regla de precio congelado del sistema anterior.
- **Alternativas analizadas:** Consumo FIFO por tramos de aporte frente a fecha única del aporte más viejo frente a cálculo porcentual frente a precio del día.
- **Decisión adoptada o propuesta:** Modelar cada aporte con su fecha y saldo remanente consumible en orden FIFO utilizando `PriceHistory` para resolver el precio histórico de cada tramo dentro de transacciones atómicas.
- **Justificación:** Es el criterio comercial más justo y exacto cuando existen múltiples depósitos en distintas fechas con cambios de precios.
- **Documentos afectados:** [business-rules.md](./business-rules.md), [glossary.md](../00-project/glossary.md), futuros modelos de dominio, datos y casos de prueba económicos.
- **Impacto sobre el sistema:** Exige registrar consumos por tramo de aporte (`imputaciones`) para permitir verificación exacta y reversiones limpias.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-018 - Definición de descuentos, devoluciones, ajustes y exportación Excel

- **Estado:** `VALIDATED`
- **Descripción:** Se incorporan al alcance inicial:
  - **Descuentos y precios acordados:** soporte para descuento por porcentaje y para precio unitario especial pactado.
  - **Cambios y devoluciones de materiales:** valorizados **al precio del acopio**.
  - **Ajustes manuales:** habilitados con **motivo obligatorio** para corregir diferencias excepcionales de saldo o cantidades.
  - **Exportación a Excel:** exportación del historial del cliente a `.xlsx` (resumen de acopio por obra y tabla de historial de movimientos).
- **Contexto:** Confirmado en el relevamiento comercial y respaldado por el archivo Excel de ejemplo adjuntado por el responsable.
- **Alternativas analizadas:** Evaluadas individualmente en el formulario de relevamiento.
- **Decisión adoptada o propuesta:** Incluir estas cuatro capacidades en el diseño funcional, casos de uso y modelo de datos.
- **Justificación:** Cubre operaciones reales del corralón que faltaban en el sistema anterior o que el cliente utiliza activamente.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-processes.md](./business-processes.md), [business-rules.md](./business-rules.md).
- **Impacto sobre el sistema:** Agrega tipos de movimiento explícitos (`DEVOLUCION`, `CAMBIO`, `AJUSTE`) y soporte de descuentos en acopios/entregas.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-019 - Gestión de retiradores y propagación de precios desde acopio

- **Estado:** `VALIDATED`
- **Descripción:** En cada entrega se ingresan manualmente **nombre y DNI** de quien retira (sin maestro de retiradores frecuentes). Al modificar el precio de un producto durante la carga de un acopio, el sistema mantiene la pregunta de confirmación para actualizar o no el precio general del catálogo (ejecutándolo en la misma transacción atómica).
- **Contexto:** Confirmado en el relevamiento comercial.
- **Alternativas analizadas:** Maestro de retiradores reutilizables frente a carga directa por entrega; propagación opcional frente a edición solo desde catálogo.
- **Decisión adoptada o propuesta:** Guardar `retirador_nombre` y `retirador_dni` directamente asociados a cada entrega (evitando filas duplicadas en una tabla separada innecesaria) y mantener confirmación explícita de actualización de catálogo al guardar acopios.
- **Justificación:** Simplifica el modelo de datos y conserva la agilidad habitual del mostrador.
- **Documentos afectados:** [scope.md](../00-project/scope.md), [business-rules.md](./business-rules.md), futuros modelos de datos.
- **Impacto sobre el sistema:** Simplifica el esquema evitando la tabla `Withdrawer` y garantiza atomicidad al propagar precios desde acopio.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-020 - Estructura de casos de uso con único `CUR` y único `CRE`

- **Estado:** `VALIDATED`
- **Descripción:** El proyecto mantiene un único caso de uso resumen (`CUR-001`) para el flujo principal del negocio y un único caso de uso resumen estructurado (`CRE-001`) derivado de él. Todos los demás casos de uso se modelan como casos de uso usuario (`CUU`), ya sea invocados desde `CRE-001` o independientes/relacionados entre sí.
- **Contexto:** Criterio metodológico indicado por el responsable del proyecto.
- **Alternativas analizadas:** Múltiples pares `CUR`/`CRE` por módulo frente a un único `CUR-001`/`CRE-001` del flujo principal con `CUU` desprendidos o independientes.
- **Decisión adoptada o propuesta:** Adoptar la estructura de único `CUR-001` + único `CRE-001` y catálogo de `CUU`.
- **Justificación:** Mantiene el foco en el flujo principal de valor del corralón y evita multiplicar documentos resumen artificiales para procesos de soporte.
- **Documentos afectados:** [02-use-cases/README.md](../02-use-cases/README.md), [CUR-001](../02-use-cases/summaries/CUR-001-gestionar-acopio-y-entrega-de-materiales.md), [CRE-001](../02-use-cases/structured/CRE-001-gestionar-acopio-y-entrega-de-materiales.md), [business-processes.md](./business-processes.md), [business-rules.md](./business-rules.md).
- **Impacto sobre el sistema:** Solo impacta la organización documental de casos de uso.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

---

### DEC-013 - Selección del stack tecnológico definitivo

- **Estado:** `VALIDATED`
- **Descripción:** Se adopta **Rust (`axum` + `sqlx`) + Tauri v2 (React/TypeScript/Tailwind)** con **SQLite 3 en modo WAL** gestionado exclusivamente por `pedemonte-server`.
- **Contexto:** Evaluado frente a PostgreSQL local y Electron buscando el mejor balance entre confiabilidad transaccional, instaladores livianos, simplicidad de backups y rendimiento para 3 PCs Windows sin administrador de base de datos.
- **Alternativas analizadas:**
  1. Tauri v2 + `pedemonte-server` en Rust (`axum` + `sqlx`) + SQLite en modo WAL.
  2. Tauri v2 + `pedemonte-server` en Rust + PostgreSQL local.
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1 (ver [ADR-002](../05-architecture/decisions/ADR-002-sqlite-wal-en-servidor-central.md) y [ADR-003](../05-architecture/decisions/ADR-003-stack-rust-tauri-v2.md)), manteniendo SQL portable en `sqlx`.
- **Justificación:** Menor complejidad operativa en Windows, backups autocontenidos consistentes (`VACUUM INTO`), rendimiento sobrado para 3 puestos e instaladores cliente livianos.
- **Documentos afectados:** [ADR-002](../05-architecture/decisions/ADR-002-sqlite-wal-en-servidor-central.md), [ADR-003](../05-architecture/decisions/ADR-003-stack-rust-tauri-v2.md), [architecture-overview.md](../05-architecture/architecture-overview.md), [rust-and-tauri-guidelines.md](../07-technical-standards/rust-and-tauri-guidelines.md).
- **Impacto sobre el sistema:** Define empaquetado, instaladores, migraciones, backups y estrategia de testing.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-021 - Estrategia de versionado y flujo de trabajo en GitHub

- **Estado:** `VALIDATED`
- **Descripción:** Se adopta `SemVer 2.0.0`, Conventional Commits, GitHub Flow adaptado a 1 desarrollador (`main` protegida con ruleset `proteger-main`, Squash & Merge y borrado automático de ramas) y workflows `ci.yml` + `release.yml`.
- **Contexto:** El proyecto es desarrollado por una sola persona en el repositorio público `https://github.com/NiconiKimg/acopios-materiales`, ya configurado con estas reglas en GitHub.
- **Alternativas analizadas:**
  1. `SemVer 2.0.0` + GitHub Flow adaptado a 1 desarrollador + Conventional Commits + CI/CD.
  2. Trabajo directo sin ramas ni CI.
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1, detallada en [versioning-and-git-workflow.md](../07-technical-standards/versioning-and-git-workflow.md).
- **Justificación:** Ofrece seguridad y trazabilidad profesional con carga mínima para un desarrollador individual.
- **Documentos afectados:** [versioning-and-git-workflow.md](../07-technical-standards/versioning-and-git-workflow.md), [updates.md](../09-operations/updates.md).
- **Impacto sobre el sistema:** Define workflows de CI/CD, nomenclatura de releases y control de compatibilidad cliente-servidor.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-022 - Estrategia de actualización automática y soporte LAN offline

- **Estado:** `VALIDATED`
- **Descripción:** Se adopta auto-actualización *in-place* con Tauri v2 Updater (`latest.json` público + firma `minisign` + instalador NSIS `.exe` + reinicio automático), con soporte secundario para servir paquetes desde la PC Principal en red local cuando no hay Internet.
- **Contexto:** El sistema opera en red local sin requerir Internet diariamente, pero puede contar con conectividad puntual para descargar directamente desde el repositorio público `https://github.com/NiconiKimg/acopios-materiales` o recibir paquetes en la PC Principal.
- **Alternativas analizadas:**
  1. Auto-actualización *in-place* con Tauri v2 Updater (`minisign` + GitHub Releases público + modo LAN offline), actualizando primero servidor con backup previo obligatorio.
  2. Actualización manual descargando instaladores en cada PC.
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1, detallada en [updates.md](../09-operations/updates.md).
- **Justificación:** Simplifica la actualización cotidiana sin sacrificar seguridad criptográfica ni consistencia de migraciones.
- **Documentos afectados:** [updates.md](../09-operations/updates.md), [installation.md](../09-operations/installation.md), [backups-and-recovery.md](../09-operations/backups-and-recovery.md).
- **Impacto sobre el sistema:** Requiere `tauri-plugin-updater`, claves `minisign` en GitHub Secrets (al implementar) y endpoint `/version` + respaldo pre-migración.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-023 - Separación de servidor y cliente en un mismo Cargo Workspace

- **Estado:** `VALIDATED`
- **Descripción:** El sistema se construirá como un mismo Cargo Workspace en Rust que compila dos artefactos separados en la misma release: `pedemonte-server` (servicio HTTP/JSON sin interfaz, Servicio de Windows en la PC Principal) y la app cliente Tauri liviana (instalada en las 3 PCs), compartiendo `crates/domain`.
- **Contexto:** Confirmado expresamente por el responsable del proyecto tras evaluar simplicidad de codificación, empaquetado, tamaño en clientes y efectividad operativa.
- **Alternativas analizadas:**
  1. **Cargo Workspace en Rust (`pedemonte-server` sin UI + `pedemonte-app` cliente Tauri liviano + `crates/domain` compartido)** compilados y publicados en la misma GitHub Release `vX.Y.Z`.
  2. Aplicación única con dos modos (`--server` + GUI) en un solo instalador `.exe`.
  3. Archivo SQLite compartido directamente por carpeta de red SMB (no viable por corrupción ante concurrencia).
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1 (Cargo Workspace: `pedemonte-server` + app cliente Tauri en la misma release), detallada en [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md).
- **Justificación:** Simplifica código, testing y ciclo de vida del Servicio de Windows en la PC Principal, reduce tamaño y dependencias en PC 2 y PC 3, y mantiene un único repositorio, versión y release.
- **Documentos afectados:** [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md), [installation.md](../09-operations/installation.md), [updates.md](../09-operations/updates.md).
- **Impacto sobre el sistema:** Define la estructura del repositorio Rust y los dos artefactos del workflow `release.yml`.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-024 - Orden de imputación FIFO al retirar múltiples artículos no acopiados contra saldo a cuenta

- **Estado:** `VALIDATED`
- **Descripción:** Definir qué criterio de asignación aplicar cuando un cliente con saldo a cuenta positivo retira en una misma operación dos o más artículos no acopiados, especialmente si uno aumentó de precio desde la fecha de los aportes y el otro no.
- **Contexto:** La imputación FIFO cronológica de aportes (`RN-008`) consume los pagos más antiguos según el orden en que se procesan los ítems. Cuando varios artículos compiten por un mismo saldo remanente distribuido en tramos con precios históricos distintos, el orden en que se asignan los tramos más antiguos altera qué artículo recibe el precio histórico más bajo.
- **Alternativas analizadas:**
  1. **Orden determinista de carga** (comportamiento implementado según `RN-008`): se imputan los ítems en el orden exacto en que fueron agregados en el remito/operación. Es simple, predecible, fácil de auditar y reproducible en el historial de movimientos.
  2. **Optimización favorable al cliente**: priorizar automáticamente la asignación de los tramos más antiguos a los artículos con mayor variación porcentual de precio. Requiere lógica de optimización adicional y puede resultar menos evidente al explicar el desglose línea por línea al cliente.
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1 (orden determinista de carga).
- **Justificación:** Evita complejidad innecesaria, garantiza un cálculo reproducible y fácil de explicar línea por línea en el mostrador.
- **Documentos afectados:** [business-rules.md](business-rules.md), [CUU-009-registrar-entrega-de-materiales.md](../02-use-cases/user/CUU-009-registrar-entrega-de-materiales.md).
- **Impacto sobre el sistema:** Mantiene el orden de procesamiento actual en `registrar_entrega` cuando un remito incluye múltiples ítems con `usar_saldo_a_cuenta = true`.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.

### DEC-025 - Alertas accionables por SQL y feature flags locales de interfaz

- **Estado:** `VALIDATED`
- **Descripción:** Incorporar alertas operativas en Inicio calculadas directamente mediante consultas SQL sobre los datos transaccionales (obras con deuda/entregas directas pendientes y acopios vigentes sin retiros por 90 días o más), junto con índices de rendimiento y feature flags livianos en almacenamiento local del cliente para activar o desactivar mejoras de interfaz (`panelAlertasInicio`, `graficoHistorialPrecios`, `confirmarDescarteCarga`, `autocompletarTitularEntrega`) sin agregar dependencias ni modelos de machine learning.
- **Contexto:** Se evaluaron mejoras de datos y usabilidad previo al cierre de pruebas manuales, priorizando bajo peso, velocidad y utilidad concreta para un corralón de 3 puestos.
- **Alternativas analizadas:**
  1. **Consultas SQL deterministas + gráfico SVG nativo + feature flags locales**: cero dependencias nuevas, respuesta inmediata y fácil activación/desactivación por puesto.
  2. **Módulos de machine learning o librerías pesadas de gráficos**: mayor peso del instalador, mayor costo de mantenimiento y bajo valor para el volumen de datos actual.
- **Decisión adoptada o propuesta:** Adoptar Alternativa 1.
- **Justificación:** Cumple con los principios de simplicidad, buen rendimiento y utilidad real sin sobrecargar la aplicación ni el mantenimiento.
- **Documentos afectados:** [ux-ui-design.md](../06-ux-ui/ux-ui-design.md).
- **Impacto sobre el sistema:** Agrega migración `0003_indices_rendimiento.sql`, `GET /inicio/alertas`, `GET /obras`, `PRAGMA optimize;` en SQLite y módulo `featureFlags.ts` en el cliente.
- **Observaciones pendientes:** Validada expresamente por el responsable del proyecto.
