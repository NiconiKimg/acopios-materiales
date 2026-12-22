# VIS-001 - Visión del Proyecto Pedemonte Materiales

## Índice

- [Contexto del negocio](#contexto-del-negocio)
- [Posicionamiento](#posicionamiento)
- [Antecedentes del sistema anterior](#antecedentes-del-sistema-anterior)
- [Usuarios e interesados](#usuarios-e-interesados)
- [Necesidades clave](#necesidades-clave)
- [Visión de la solución y objetivos](#visión-de-la-solución-y-objetivos)
- [Prioridades fundamentales](#prioridades-fundamentales)
- [Criterios de éxito](#criterios-de-éxito)
- [Documentos relacionados](#documentos-relacionados)

---

## Contexto del negocio

**Pedemonte Materiales** es un corralón de materiales de construcción ubicado en Granadero Baigorria, Santa Fe, Argentina. En su operatoria diaria administra clientes, obras, acopios de materiales, pagos y aportes de dinero, entregas y retiros, listas de precios, saldos, historial de movimientos y documentación comercial para compartir con clientes.

---

## Posicionamiento

### Sentencia que define el problema

| Elemento | Descripción |
| :--- | :--- |
| **El problema de** | Operación monopuesto, falta de atomicidad en operaciones compuestas, brechas de trazabilidad entre acopios y entregas, y ausencia de flujos para corregir o anular movimientos. |
| **afecta a** | El equipo de trabajo que atiende y administra Pedemonte Materiales. |
| **el impacto del mismo es** | Imposibilidad de operar desde tres computadoras sobre los mismos datos, riesgo de saldos o historiales inconsistentes ante fallos intermedios, dificultad para reconstruir qué acopio cubrió cada entrega y tareas manuales de respaldo y actualización. |
| **una solución satisfactoria sería** | Un sistema de escritorio centralizado en red local con transacciones atómicas, única fuente de verdad para saldos y movimientos, trazabilidad explícita de entregas y correcciones, backups locales automáticos y operación simple. |

### Sentencia que define la posición del producto

| Elemento | Descripción |
| :--- | :--- |
| **Para** | Operadores responsables de la atención y administración de Pedemonte Materiales. |
| **Quienes** | Gestionan clientes, obras, acopios, pagos, entregas, precios y comprobantes desde el establecimiento. |
| **El producto** | Sistema de gestión de acopios de Pedemonte Materiales es una aplicación de escritorio para Windows. |
| **Que** | Centraliza la información en red local, registra operaciones de forma atómica y trazable, conserva precios históricos, importa listas de precios Excel y facilita la generación de PDFs y mensajes para WhatsApp. |
| **A diferencia de** | La aplicación anterior monopuesto (descripta en el relevamiento previo del sistema anterior analizado en la etapa inicial), con limitaciones de concurrencia, integridad transaccional y trazabilidad. |
| **Nuestro producto** | Permite trabajar desde tres computadoras Windows sobre una única base de datos centralizada, priorizando confiabilidad de datos, simplicidad de uso y facilidad de mantenimiento. |

---

## Antecedentes del sistema anterior

Los siguientes hechos provienen exclusivamente del relevamiento previo del sistema anterior analizado en la etapa inicial (no se verificó directamente el código fuente de la aplicación anterior):

- **Arquitectura previa:** Aplicación monopuesto Windows desarrollada en Electron, React, TypeScript, Tailwind CSS y SQLite con Prisma ORM, con instalador NSIS de ~95,4 MB y base de datos local en `userData`.
- **Elementos con alto valor conceptual:**
  - Relación **Cliente -> Obra -> Acopios / Movimientos (Pagos y Entregas)** como eje operativo.
  - Congelamiento de precio unitario en el momento del acopio e historial de precios (`PriceHistory`).
  - Mecanismo de fecha congelada FIFO por saldo a favor sin consumir (sujeto a formalización y validación en [DEC-017](../01-business/decisions-and-open-issues.md#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte)).
  - Vista previa antes de confirmar la importación de listas de precios Excel.
  - Generación de remitos PDF y apertura de WhatsApp con mensajes prearmados.
  - Identidad visual basada en rojo de marca `#c5171a` y activos SVG propios (definición final en [DEC-014](../01-business/decisions-and-open-issues.md#dec-014---identidad-visual-definitiva)).
- **Limitaciones y defectos reportados que el nuevo sistema busca superar:**
  - Operación monopuesto no apta para múltiples PCs en red local.
  - Operaciones compuestas sin transacción atómica global (múltiples llamadas IPC independientes desde la interfaz).
  - Ausencia de vínculo directo entre cada ítem entregado y el acopio que consume.
  - Modelado de entregas directas sin acopio previo como acopios de cantidad `0`, sin reflejar su impacto económico en el saldo en pesos ([DEC-016](../01-business/decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)).
  - Falta de edición/anulación de operaciones, edición de obras en interfaz y flujos para correcciones o ajustes.
  - Consultas globales y estadísticas resueltas en memoria en lugar de SQL, más un defecto de paginación combinada con búsqueda en entregas.
  - Respaldos manuales mediante copia directa sin validación de integridad ni actualización automatizada.

---

## Usuarios e interesados

### Interesados que interactúan indirectamente

| Nombre | Descripción | Rol en el negocio |
| :--- | :--- | :--- |
| **Cliente** | Titular de compras, acopios y obras. | Recibe comprobantes PDF, resúmenes por WhatsApp y retiros de materiales. |
| **Retirador** | Persona autorizada (o el propio titular) que retira materiales. | Recibe físicamente la entrega en el corralón. |

### Usuarios del sistema

- **Perfil de uso:** Operadores que atienden el mostrador y administran el corralón.
- **Entorno de trabajo:** Tres computadoras Windows conectadas a la red local del establecimiento, operando diariamente sin depender de conexión a Internet.
- **Esquema operativo:** Uso compartido sin roles ni permisos complejos inicialmente, pero con trazabilidad de operaciones y modificaciones ([DEC-003](../01-business/decisions-and-open-issues.md#dec-003---modelo-de-uso-interno-sin-roles-complejos-con-trazabilidad), tensión registrada en [DEC-015](../01-business/decisions-and-open-issues.md#dec-015---identificación-de-operador-frente-a-trazabilidad-y-uso-interno)).

---

## Necesidades clave

| Necesidad | Prioridad | Situación registrada en relevamiento previo | Propuesta para el nuevo sistema |
| :--- | :---: | :--- | :--- |
| Operar desde 3 PCs Windows sobre los mismos datos | Alta | App monopuesto local | Servicio central y base de datos única en red local |
| Proteger consistencia de saldos y operaciones | Alta | Llamadas compuestas no atómicas | Transacciones ACID centralizadas y única fuente de verdad |
| Trazar qué acopio cubre cada entrega | Alta | `MovementItem` sin referencia a `Stockpile` | Vínculo explícito entre ítem entregado y lote de acopio |
| Corregir, editar o anular operaciones con historial | Alta | Sin edición/anulación ni edición de obras en UI | Flujos trazables de modificación, anulación y reversión |
| Actualizar precios desde Excel de forma segura | Alta | Deduplicación silenciosa y columnas rígidas | Vista previa con detección de duplicados, conflictos y errores |
| Resguardar y recuperar datos con facilidad | Alta | Copia manual sin validación de integridad | Backups locales automáticos con verificación y restauración segura |
| Emitir remitos PDF y compartir por WhatsApp | Media | Disponible con archivos temporales | Flujo simple de remito/resumen PDF y mensaje preparado |

---

## Visión de la solución y objetivos

1. **Garantizar la confiabilidad y consistencia de los datos** en todas las operaciones de clientes, obras, acopios, pagos, entregas, precios y saldos.
2. **Simplificar la operación diaria** con navegación clara, etiquetas fieles al dominio y flujos orientados a las tareas frecuentes.
3. **Asegurar la trazabilidad histórica** de movimientos, vínculos acopio-entrega, precios aplicados, modificaciones, anulaciones y reversiones.
4. **Habilitar el trabajo compartido en red local** desde tres computadoras Windows sobre una única base de datos centralizada.
5. **Agilizar la actualización de precios y la comunicación con clientes** mediante importación asistida de Excel, comprobantes PDF y apertura de WhatsApp con mensaje preparado.
6. **Facilitar instalación, actualización y operación** con backups locales automáticos y procedimientos simples y repetibles.

---

## Prioridades fundamentales

Ordenadas de mayor a menor importancia; orientan toda decisión funcional, arquitectónica y de interfaz:

| Orden | Prioridad | Aplicación práctica |
| :---: | :--- | :--- |
| 1 | **Confiabilidad y consistencia de los datos** | Operaciones atómicas, única fuente de verdad y preservación histórica. |
| 2 | **Facilidad de uso** | Flujos cortos, predecibles y comprensibles para usuarios no técnicos. |
| 3 | **Claridad y simplicidad de la interfaz** | Jerarquía visual limpia, pocas acciones principales y formularios simples. |
| 4 | **Correcto funcionamiento de las reglas de negocio** | Cálculos verificables y centralizados para evitar discrepancias entre pantallas. |
| 5 | **Facilidad de instalación y actualización** | Puesta en marcha y actualización con mínima intervención técnica. |
| 6 | **Buen rendimiento** | Consultas y agregaciones resueltas en base de datos, con respuesta ágil en red local. |
| 7 | **Facilidad de mantenimiento y evolución** | Estructura modular, clara y fácil de modificar incrementalmente. |
| 8 | **Calidad de arquitectura y código** | Separación adecuada de responsabilidades, pruebas automatizadas y documentación útil. |

---

## Criterios de éxito

- Las tres computadoras Windows consultan y actualizan los mismos datos en red local sin pérdida de operaciones ni inconsistencias ante uso concurrente.
- Cada saldo, movimiento y entrega puede reconstruirse y verificarse a partir del historial persistido.
- Cada entrega vincula de forma trazable los ítems entregados con el acopio correspondiente o con la modalidad definida para entregas directas.
- Los precios utilizados en operaciones históricas permanecen preservados al actualizar el catálogo.
- La importación de una lista real con la estructura de `LISTA0112.xlsx` puede revisarse en vista previa, detectando duplicados y anomalías antes de confirmar.
- Los usuarios generan comprobantes PDF y preparan mensajes para WhatsApp en pocos pasos.
- Existen backups locales automáticos verificables y un procedimiento probado de restauración.
- La instalación y la actualización se realizan de forma sencilla y repetible.

---

## Documentos relacionados

- [Alcance del proyecto](./scope.md)
- [Principios del proyecto](./project-principles.md)
- [Glosario](./glossary.md)
- [Decisiones y cuestiones abiertas](../01-business/decisions-and-open-issues.md)
