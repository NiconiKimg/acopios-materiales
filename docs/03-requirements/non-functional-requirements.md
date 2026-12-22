# Requerimientos No Funcionales (`RNF`)

Atributos de calidad, restricciones técnicas y criterios verificables del sistema de **Pedemonte Materiales**.

> **Nota sobre estados:** Los requerimientos con métricas operativas propuestas se mantienen en `CLOSED` (pendientes de validación formal).

## Índice resumen

| ID | Nombre | Categoría | Prioridad |
| :--- | :--- | :--- | :---: |
| `RNF-001` | Transacciones ACID y consistencia de datos | Integridad de datos | Alta |
| `RNF-002` | Precisión decimal exacta para importes y precios | Integridad de datos | Alta |
| `RNF-003` | Concurrencia segura para tres puestos en red local | Fiabilidad | Alta |
| `RNF-004` | Consultas, filtros y paginación resueltos en base de datos | Rendimiento | Alta |
| `RNF-005` | Operación diaria autónoma sin conexión a Internet | Disponibilidad | Alta |
| `RNF-006` | Usabilidad simple y diseño en modo claro consistente | Usabilidad | Alta |
| `RNF-007` | Trazabilidad automática por fecha, hora, equipo y motivo | Seguridad | Alta |
| `RNF-008` | Instalación sencilla en Windows 10/11 x64 | Instalación | Alta |
| `RNF-009` | Actualizaciones in-place verificadas criptográficamente | Actualización | Alta |
| `RNF-010` | Verificación de compatibilidad cliente-servidor | Fiabilidad | Alta |
| `RNF-011` | Backups diarios consistentes y restauración verificada | Recuperación | Alta |
| `RNF-012` | Mantenibilidad modular y pruebas automatizadas de cálculo | Mantenibilidad | Alta |
| `RNF-013` | Compatibilidad con Windows 10/11 x64 | Compatibilidad | Alta |
| `RNF-014` | Respuesta ágil en operaciones cotidianas en LAN | Rendimiento | Media |
| `RNF-015` | Arranque y conexión inicial rápidos en puestos cliente | Velocidad | Alta |
| `RNF-016` | Importación Excel y generación de PDF ágiles | Velocidad | Media |
| `RNF-017` | Continuidad del servicio central en segundo plano | Efectividad | Alta |
| `RNF-018` | Prevención de errores operativos en flujos frecuentes | Efectividad | Alta |
| `RNF-019` | Aislamiento en red local y protección frente a inyección | Seguridad | Alta |
| `RNF-020` | Integridad de actualizaciones firmadas y permisos mínimos Tauri | Seguridad | Alta |

---

## Detalle de requerimientos no funcionales

### RNF-001 - Transacciones ACID y consistencia de datos
- **Categoría:** Integridad de datos | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Toda operación económica compuesta (acopio + pago + actualización opcional de catálogo, entrega + descuento de lote + excedente, consumo FIFO, edición, anulación, devolución, ajuste e importación Excel) se ejecuta en una única transacción atómica del servidor.
- **Criterio de verificación:** Pruebas de integración que fuercen un fallo intermedio y comprueben que no quedan registros parciales ni desbalances en saldos.

### RNF-002 - Precisión decimal exacta para importes y precios
- **Categoría:** Integridad de datos | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Todos los importes monetarios y precios (`s/IVA`, `c/IVA`, pagos, descuentos, saldos y consumos FIFO) se procesan y almacenan con aritmética decimal exacta (enteros en centavos o tipo decimal fijo), evitando punto flotante binario.
- **Criterio de verificación:** Pruebas unitarias de redondeo, IVA 21%, importación de los 317 precios con artefactos IEEE-754 de `LISTA0112.xlsx` y sumatorias de tramos FIFO sin desvíos de centavos.

### RNF-003 - Concurrencia segura para tres puestos en red local
- **Categoría:** Fiabilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Un único servicio central administra la base de datos y serializa o aísla correctamente operaciones simultáneas desde las 3 computadoras Windows sin pérdida de escrituras ni corrupción.
- **Criterio de verificación:** Prueba de integración concurrente con múltiples hilos/clientes ejecutando entregas y pagos simultáneos sobre la misma obra y acopio.

### RNF-004 - Consultas, filtros y paginación resueltos en base de datos
- **Categoría:** Rendimiento | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Los listados, búsquedas de clientes/productos, historiales globales, entregas, totales y agregaciones de saldos se ejecutan en SQL con índices apropiados antes de paginar.
- **Criterio de verificación:** Inspección de consultas y pruebas que verifiquen conteo total exacto al combinar filtro + página sobre catálogos de >= 2.200 productos y miles de movimientos.

### RNF-005 - Operación diaria autónoma sin conexión a Internet
- **Categoría:** Disponibilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Todas las operaciones diarias (clientes, obras, acopios, pagos, entregas, catálogo, importación Excel, exportación Excel, PDFs y backups) funcionan íntegramente dentro de la red local sin depender de Internet ni de fuentes web externas.
- **Criterio de verificación:** Prueba de aceptación con salida a Internet desconectada en las 3 PCs.

### RNF-006 - Usabilidad simple y diseño en modo claro consistente
- **Categoría:** Usabilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Interfaz minimalista en **solo modo claro**, respetando la paleta de Pedemonte Materiales (`#c5171a`, neutros grises, blanco), logotipo SVG optimizado, etiquetas fieles al dominio, mensajes de error comprensibles y confirmaciones explícitas para acciones destructivas.
- **Criterio de verificación:** Revisión visual y pruebas de flujo verificando ausencia de jerga técnica en mensajes al operador y consistencia de botones/diálogos.

### RNF-007 - Trazabilidad automática por fecha, hora, equipo y motivo
- **Categoría:** Seguridad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Toda operación registra automáticamente fecha, hora y equipo (hostname/ID de puesto); las modificaciones, anulaciones, reversiones y ajustes exigen motivo obligatorio.
- **Criterio de verificación:** Pruebas funcionales comprobando que no se pueden guardar correcciones sin motivo y que el historial muestra los tres metadatos.

### RNF-008 - Instalación sencilla en Windows 10/11 x64
- **Categoría:** Instalación | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Instaladores NSIS guiados con mínima intervención técnica, servicio de Windows configurado con inicio automático en la PC Principal y asistente de conexión con prueba `/health` en los puestos cliente.
- **Criterio de verificación:** Instalación limpia en equipos Windows sin herramientas de desarrollo instaladas y verificación tras reinicio del equipo principal.

### RNF-009 - Actualizaciones in-place verificadas criptográficamente
- **Categoría:** Actualización | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Actualizaciones aplicadas sin desinstalar manualmente, verificadas con firma `minisign`, con timeout corto si no hay Internet, soporte para distribución LAN offline desde la PC Principal y backup automático previo a migraciones.
- **Criterio de verificación:** Prueba de actualización entre dos versiones consecutivas validando que un paquete alterado/no firmado es rechazado y que los datos persisten intactos.

### RNF-010 - Verificación de compatibilidad cliente-servidor
- **Categoría:** Fiabilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** El servicio expone `app_version`, `min_client_version` y `schema_version`; si un cliente posee versión menor a `min_client_version`, bloquea escrituras y solicita actualizarse.
- **Criterio de verificación:** Prueba simulando un cliente con versión inferior a `min_client_version` comprobando el bloqueo preventivo.

### RNF-011 - Backups diarios consistentes y restauración verificada
- **Categoría:** Recuperación | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Backups automáticos diarios consistentes en caliente (nunca copia cruda de archivo abierto), con checksum `SHA-256`, validación estructural y restauración con backup de emergencia previo (`pre-restore`).
- **Criterio de verificación:** Simulacro de restauración sobre base limpia comprobando coincidencia de datos y rechazo de archivo corrupto.

### RNF-012 - Mantenibilidad modular y pruebas automatizadas de cálculo
- **Categoría:** Mantenibilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Reglas de negocio centralizadas en un módulo/crate compartido sin duplicarse en la interfaz, acompañadas por pruebas automatizadas y controles de formato/linter (`cargo fmt`, `cargo clippy`).
- **Criterio de verificación:** Ejecución automática en CI (`ci.yml`) con 0 advertencias críticas y tests en verde.

### RNF-013 - Compatibilidad con Windows 10/11 x64
- **Categoría:** Compatibilidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Soporte completo para equipos de escritorio con Windows 10 y Windows 11 (64 bits) en red local privada.
- **Criterio de verificación:** Pruebas de instalación, impresión/apertura de PDF, apertura de WhatsApp y conexión LAN en Windows 10/11 x64.

### RNF-014 - Respuesta ágil en operaciones cotidianas en LAN
- **Categoría:** Rendimiento | **Prioridad:** Media | **Estado:** `CLOSED`
- **Descripción:** Las búsquedas de clientes/productos y consultas de obra/entregas deben responder en tiempos perceptualmente instantáneos en red local (objetivo inicial propuesto: p95 < 300 ms para consultas paginadas con catálogo de ~2.500 productos y 10.000 movimientos).
- **Criterio de verificación:** Medición de latencia en pruebas de integración/benchmark local. *(Métrica propuesta sujeta a validación durante implementación).*

### RNF-015 - Arranque y conexión inicial rápidos en puestos cliente
- **Categoría:** Velocidad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** La aplicación cliente debe abrir su interfaz principal y verificar conexión con `pedemonte-server` (`/health`) en menos de 2 segundos en hardware de escritorio estándar, sin bloquear la apertura esperando Internet externo.
- **Criterio de verificación:** Medición de arranque en frío en equipo Windows 10/11 con Internet desconectado y servicio local activo. *(Métrica propuesta sujeta a validación durante implementación).*

### RNF-016 - Importación Excel y generación de PDF ágiles
- **Categoría:** Velocidad | **Prioridad:** Media | **Estado:** `CLOSED`
- **Descripción:** El análisis y generación de vista previa de una lista de precios de ~2.500 filas (como `LISTA0112.xlsx`) debe completarse en menos de 3 segundos, y la generación de cualquiera de los 4 comprobantes PDF en menos de 1 segundo.
- **Criterio de verificación:** Prueba de rendimiento con copia real de `LISTA0112.xlsx` y comprobante de entrega multi-ítem. *(Métricas propuestas sujetas a validación durante implementación).*

### RNF-017 - Continuidad del servicio central en segundo plano
- **Categoría:** Efectividad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** `pedemonte-server` se ejecuta como Servicio de Windows independiente en la PC Principal con inicio y reinicio automático ante fallos, garantizando que PC 2 y PC 3 operen normalmente aunque la ventana de la app cliente esté cerrada en la PC Principal.
- **Criterio de verificación:** Reiniciar la PC Principal, no abrir la app cliente en ella y verificar que PC 2 y PC 3 consultan y registran operaciones normalmente.

### RNF-018 - Prevención de errores operativos en flujos frecuentes
- **Categoría:** Efectividad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** Los formularios críticos (acopios, entregas, pagos, correcciones e importación Excel) validan datos antes de confirmar, muestran advertencias explícitas ante saldos negativos o retiros excedidos, exigen confirmación en acciones destructivas/anulaciones y evitan pérdida accidental de ítems cargados al cerrar una vista.
- **Criterio de verificación:** Pruebas de interfaz y aceptación verificando que cada situación de riesgo dispara el aviso o confirmación correspondiente sin diálogos nativos inconsistentes.

### RNF-019 - Aislamiento en red local y protección frente a inyección
- **Categoría:** Seguridad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** El servicio `pedemonte-server` escucha exclusivamente en la red local privada (sin exposición a Internet) y utiliza consultas SQL 100% parametrizadas más validación estricta de tipos y rangos en backend para impedir inyección SQL o manipulación de importes/cantidades desde peticiones HTTP.
- **Criterio de verificación:** Revisión de capa de persistencia (cero concatenación de strings en SQL), prueba de firewall en perfil Privado y pruebas de integración enviando entradas inválidas al API local.

### RNF-020 - Integridad de actualizaciones firmadas y permisos mínimos Tauri
- **Categoría:** Seguridad | **Prioridad:** Alta | **Estado:** `CLOSED`
- **Descripción:** La aplicación cliente Tauri v2 aplica Content Security Policy (CSP) restrictiva, capacidades/permisos mínimos declarados (sin acceso libre a sistema de archivos), verificación criptográfica obligatoria `minisign` en cada actualización y resguardo exclusivo de la clave privada en GitHub Secrets.
- **Criterio de verificación:** Revisión de `tauri.conf.json` y capabilities, verificación de que `.gitignore` excluye `*.key` y prueba de rechazo ante paquete de actualización sin firma válida.

---

## Documentos relacionados

- [Requerimientos funcionales](./functional-requirements.md)
- [Principios del proyecto](../00-project/project-principles.md)
- [Estrategia de instalación](../09-operations/installation.md)
- [Estrategia de actualizaciones](../09-operations/updates.md)
- [Backups y recuperación](../09-operations/backups-and-recovery.md)
