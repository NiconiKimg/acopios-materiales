# Estrategia de Pruebas (`TC`)

Estrategia de aseguramiento de calidad proporcional al sistema de **Pedemonte Materiales**, con foco prioritario en exactitud económica, transacciones atómicas, concurrencia, importación Excel y recuperación ante fallos.

## Índice

- [Principios rectores de testing](#principios-rectores-de-testing)
- [Técnicas de diseño de casos de prueba](#técnicas-de-diseño-de-casos-de-prueba)
- [Niveles de prueba](#niveles-de-prueba)
- [Catálogo de casos de prueba clave (`TC-001` a `TC-020`)](#catálogo-de-casos-de-prueba-clave-tc-001-a-tc-020)
- [Documentos relacionados](#documentos-relacionados)

---

## Principios rectores de testing

1. **Sin pruebas basura:** no se agregan casos artificiales que no verifiquen un comportamiento, riesgo o regla real del sistema.
2. **Cobertura amplia y significativa:** priorizar las rutas críticas del negocio (cálculos económicos, FIFO, saldos, transacciones, importación Excel, correcciones y backups) junto con sus condiciones de error.
3. **Orientación a encontrar errores:** no limitarse a caminos felices; diseñar pruebas específicamente para descubrir defectos, desvíos de redondeo, condiciones de carrera y estados inválidos.
4. **Integridad de las pruebas ante fallos:** **nunca se modifica ni desactiva una prueba bien codificada que falla** únicamente para dejar `main` en verde; se corrige la causa real del defecto en el código.

---

## Técnicas de diseño de casos de prueba

Este catálogo es un **documento vivo** que crecerá incrementalmente durante el desarrollo. Al diseñar nuevos casos de prueba se combinan:

- **Particiones de equivalencia y análisis de valores límite** (especialmente en pruebas unitarias e integración automatizadas):
  - *Saldos:* negativo (`-1` centavo), cero exacto (`0`), positivo mínimo (`+1` centavo).
  - *Retiros frente a disponible en acopio:* `disponible - 1`, exactamente `disponible` (pasa a `COMPLETADO`) y `disponible + 1` (activa advertencia y genera excedente en `entregas_directas`).
  - *Consumo FIFO por tramos:* importe menor al primer tramo, exactamente igual al primer tramo, primer tramo `+ 1` centavo (salta al segundo tramo) y mayor a la suma de todos los tramos.
  - *Precios e importación:* precio `\$0,01` (comodín editable), `\$0,00`, negativos (rechazados), códigos con espacios extremos y códigos duplicados exactos entre categorías.
  - *Descuentos:* `0%`, `100%`, valores intermedios con redondeo y fuera de rango (`< 0%` o `> 100%`).
- **Casos manuales complementarios:** flujos específicos de extremo a extremo, accesibilidad (navegación por teclado, `prefers-reduced-motion`, contraste), seguridad operativa (firewall en red local, rechazo de paquete sin firma) y pruebas de impresión/visualización real en Windows 10/11.

---

## Niveles de prueba

| Nivel | Qué verifica | Herramienta prevista |
| :--- | :--- | :--- |
| **Unitarias (`crates/domain`)** | Aritmética decimal exacta, IVA, descuentos, consumo FIFO por tramos, fórmulas de saldos, parser de Excel (`LISTA0112.xlsx`) y normalización. | `cargo test` |
| **Integración (`crates/server`)** | Transacciones ACID y rollback ante fallo intermedio, migraciones SQLite, consultas paginadas con índices, concurrencia de 3 clientes simulados y backups/restauración. | `cargo test` + SQLite temporal |
| **Interfaz / Flujos** | Validaciones de formularios, advertencias de saldo negativo/excedente, vista previa de duplicados Excel, generación de 4 PDFs y mensajes WhatsApp. | Pruebas de componente / E2E puntuales |
| **Aceptación operativa** | Operación real en 3 PCs Windows sin Internet, reinicio de PC Principal con servicio automático, actualización firmada `minisign` y simulacro de restauración. | Checklist manual antes de cada release `vX.Y.Z` |

---

## Catálogo de casos de prueba clave (`TC-001` a `TC-020`)

| ID | Título / Escenario | Tipo | Qué verifica |
| :--- | :--- | :--- | :--- |
| `TC-001` | Alta de cliente y unicidad de DNI/CUIT | Integración | Exige Nombre/Razón social, DNI/CUIT y Teléfono (Apellido obligatorio en persona física y opcional/vacío en Razón social + CUIT); guarda Apodo opcional; rechaza DNI/CUIT duplicado. |
| `TC-002` | Baja física vs. baja lógica y reactivación de cliente | Integración | Elimina físicamente si no tiene obras/movimientos; aplica baja lógica si tiene historial y permite reactivar. |
| `TC-003` | Múltiples obras con dirección obligatoria por cliente | Integración | Permite varias obras bajo un mismo cliente exigiendo nombre y dirección. |
| `TC-004` | Acopio mixto con precio congelado e inmutabilidad histórica | Unitaria + Integración | Congela `s/IVA` y `c/IVA` aplicados; cambiar luego el precio del catálogo no altera acopios previos. |
| `TC-005` | Descuento porcentual y precio especial acordado | Unitaria | Calcula y preserva precio de referencia, descuento y precio efectivamente aplicado sin desvíos de centavos. |
| `TC-006` | Consumo FIFO por tramos de aporte en dos fechas | Unitaria + Integración | Aporte 1 `\$100.000` (precio `\$10.000`) + Aporte 2 `\$50.000` (precio `\$12.500`); retiro de `12` uds. consume `10` de Tramo 1 y `2` de Tramo 2, dejando remanente `\$25.000` en Aporte 2. |
| `TC-007` | Acopio mayor al saldo disponible | Integración | Emite advertencia y permite guardar dejando saldo de acopios en negativo (deuda). |
| `TC-008` | Pago con medio de pago y número de recibo | Integración | Persiste monto, fecha, medio de pago (`efectivo`/`transferencia`/`cheque`/`tarjeta`), referencia, fecha/hora y equipo. |
| `TC-009` | Entrega contra acopio con vínculo explícito y retirador | Integración | Descuenta del lote exacto de `acopios`, guarda `retirador_nombre` y `retirador_dni` y actualiza estado a `COMPLETADO` al llegar a 0 pendiente. |
| `TC-010` | Entrega directa y retiro excedido en cuenta separada | Integración | Descuenta hasta disponible del acopio y envía el excedente a `entregas_directas` sin crear acopios ficticios ni alterar el saldo de acopios. |
| `TC-011` | Atomicidad y rollback ante fallo intermedio | Integración | Fuerza error durante acopio + pago + actualización opcional de catálogo y comprueba que ninguna tabla queda parcialmente modificada. |
| `TC-012` | Concurrencia de 3 puestos sobre el mismo acopio | Integración | Ejecuta escrituras simultáneas sobre la misma obra y verifica ausencia de corrupción, bloqueos perdidos o saldos incoherentes. |
| `TC-013` | Paginación combinada con búsqueda en historial y entregas | Integración | Combina filtro de texto + rango de fechas + página 2 verificando total exacto ejecutado en SQL. |
| `TC-014` | Edición, anulación y reversión con motivo obligatorio | Integración | Rechaza corrección sin motivo; registra `valor_anterior`, `valor_nuevo`, fecha/hora y equipo en `registros_correccion`; revierte saldos e imputaciones FIFO correctamente. |
| `TC-015` | Cambio/devolución al precio de acopio y ajuste manual | Integración | Valoriza devolución al precio original del acopio afectado; exige motivo obligatorio en ajuste manual. |
| `TC-016` | Importación real de `LISTA0112.xlsx` | Unitaria + Integración | Lee `s/IVA` y `c/IVA` exactos (sin artefactos IEEE-754 en las 317 filas), detecta 16 códigos duplicados sin sobrescribir, conserva productos ausentes e importa conceptos `\$0,01` permitiendo precio manual. |
| `TC-017` | Propagación opcional de precio desde acopio al catálogo | Integración | Solo actualiza `productos` e `historial_precios` si el operador confirma explícitamente, dentro de la misma transacción. |
| `TC-018` | Generación de 4 PDFs, WhatsApp y exportación Excel | UI / Integración | Verifica remito PDF **sin precios** con 3 firmas, datos editables de `configuracion_negocio`, formato exacto de WhatsApp y estructura `.xlsx` por cliente. |
| `TC-019` | Backup diario verificado y restauración segura | Integración | Genera backup en caliente en carpeta configurada con `SHA-256`, rechaza archivo corrupto sin tocar datos activos y restaura creando copia `pre-restore`. |
| `TC-020` | Actualización firmada y compatibilidad cliente-servidor | Aceptación | Rechaza paquete sin firma `minisign`, bloquea escrituras si `client_version < min_client_version` y actualiza *in-place* preservando datos. |

---

## Documentos relacionados

- [Matriz de trazabilidad](./traceability-matrix.md)
- [Requerimientos funcionales](../03-requirements/functional-requirements.md)
- [Requerimientos no funcionales](../03-requirements/non-functional-requirements.md)
- [Integridad y cálculos](../04-domain-and-data/data-integrity.md)
